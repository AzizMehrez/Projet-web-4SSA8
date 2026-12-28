const assert = require('node:assert/strict');
const amqp = require('amqplib');
const { randomUUID } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { createPublisher } = require('./src/messaging/publisher');

// Use a private exchange and exclusive queues. Never publish to the shared exchange.
module.exports = async function isolatedBroker(t) {
  const connection = await amqp.connect('amqp://guest:guest@127.0.0.1:5672', { timeout: 5000 });
  t.after(() => connection.close());
  const ch = await connection.createConfirmChannel();
  const exchange = 'test.interview.' + randomUUID();
  const queues = new Map();
  const adapter = {
    on: ch.on.bind(ch),
    assertExchange(name, type) {
      assert.equal(name, 'jobboard.exchange');
      return ch.assertExchange(exchange, type, { durable: false, autoDelete: true });
    },
    async assertQueue(name) {
      const q = await ch.assertQueue('', { exclusive: true, durable: false });
      queues.set(name, q.queue);
    },
    bindQueue(name, original, key) {
      assert.equal(name, 'notification.' + key);
      return ch.bindQueue(queues.get(name), exchange, key);
    },
    publish(original, ...args) {
      assert.equal(original, 'jobboard.exchange');
      return ch.publish(exchange, ...args);
    },
  };
  t.mock.method(amqp, 'connect', async () => ({
    on: connection.on.bind(connection),
    createConfirmChannel: async () => adapter,
    close: async () => {},
  }));
  const runtime = {};
  const publisher = createPublisher({}, runtime);
  await publisher.connect();
  assert.equal(runtime.rabbitmq, 'connected');
  const sent = [];
  return {
    sent,
    async publish(key, payload) {
      const result = await publisher.publish(key, payload);
      assert.ok(result.published);
      const message = await ch.get(queues.get('notification.' + key), { noAck: true });
      assert.equal(message.properties.messageId, payload.eventId);
      sent.push({ key: message.fields.routingKey, ...JSON.parse(message.content) });
      return result;
    },
    verify() {
      const result = spawnSync(process.env.PYTHON || 'python', ['-B', 'verify_notifications.py'], {
        input: JSON.stringify(sent), encoding: 'utf8', timeout: 20000,
      });
      assert.equal(result.status, 0, result.stderr || String(result.error));
      console.log(result.stdout.trim());
    },
  };
};
