const amqp = require('amqplib');

const EXCHANGE = 'jobboard.exchange';

function createPublisher(config, runtime) {
  let connection;
  let channel;
  let connecting;
  let stopped = false;

  async function open() {
    const client = await amqp.connect(config.rabbitmqUrl, { timeout: 4000 });
    connection = client;
    const reset = () => {
      if (client !== connection) return;
      channel = null;
      connection = null;
      runtime.rabbitmq = 'degraded';
      client.close().catch(() => {});
    };
    client.on('error', reset);
    client.on('close', reset);
    try {
      const ch = await client.createConfirmChannel();
      ch.on('error', reset);
      ch.on('close', reset);
      await ch.assertExchange(EXCHANGE, 'topic', { durable: true });
      // Match ms-notification even if the consumer starts after us.
      for (const key of ['interview.scheduled', 'interview.cancelled']) {
        const queue = 'notification.' + key;
        await ch.assertQueue(queue, { durable: true, arguments: {
          'x-dead-letter-exchange': 'jobboard.dlx',
          'x-dead-letter-routing-key': 'notification.dead_letter',
        } });
        await ch.bindQueue(queue, EXCHANGE, key);
      }
      if (client !== connection) return;
      channel = ch;
      runtime.rabbitmq = 'connected';
    } catch (error) {
      reset();
      throw error;
    }
  }

  function connect() {
    if (channel || stopped) return;
    if (!connecting) connecting = open().catch(error => {
      runtime.rabbitmq = 'degraded';
      console.warn('RabbitMQ unavailable:', error.message);
    }).finally(() => { connecting = null; });
    return connecting;
  }

  async function publish(key, payload) {
    if (!channel) return { published: false };
    try {
      await new Promise((resolve, reject) => {
        channel.publish(EXCHANGE, key, Buffer.from(JSON.stringify(payload)), {
          contentType: 'application/json', persistent: true, messageId: payload.eventId,
        }, error => error ? reject(error) : resolve());
      });
      return { published: true };
    } catch (error) {
      console.warn('RabbitMQ publish failed:', error.message);
      return { published: false };
    }
  }

  async function close() {
    stopped = true;
    await connecting;
    if (connection) await connection.close().catch(() => {});
  }

  return { connect, publish, close };
}

module.exports = { createPublisher };
