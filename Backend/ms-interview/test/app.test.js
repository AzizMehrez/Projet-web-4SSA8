// HTTP-level tests for ms-interview. They exercise routing, validation, role checks and
// error handling without MongoDB, RabbitMQ or Eureka (run with: npm test).
const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { buildApp } = require('../src/app');
const { createInterviewService } = require('../src/services/interviewService');
const { HttpError } = require('../src/httpError');

const runtime = { rabbitmq: 'down', eureka: 'down' };
const applicationClient = { state: () => 'CLOSED', assertExists: async () => {} };

function fakeService(overrides = {}) {
  return {
    list: async () => [],
    getById: async () => { throw new HttpError(404, 'Interview not found', 'NOT_FOUND'); },
    schedule: async (body) => ({ id: 'abc', applicationId: String(body.applicationId), status: 'SCHEDULED' }),
    cancel: async (id) => ({ interview: { id, status: 'CANCELLED' } }),
    ...overrides,
  };
}

async function serve(service, config = { enforceRecruiter: false }) {
  const server = buildApp(runtime, applicationClient, service, config).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = (path, init = {}) => fetch(base + path, {
    ...init,
    headers: { 'content-type': 'application/json', ...(init.headers || {}) },
  });
  return { server, call };
}

describe('ms-interview HTTP API', () => {
  let open;
  let strict;
  before(async () => {
    open = await serve(fakeService());
    strict = await serve(fakeService(), { enforceRecruiter: true });
  });
  after(() => { open.server.close(); strict.server.close(); });

  test('health reports DOWN (503) while MongoDB is disconnected', async () => {
    const res = await open.call('/health');
    assert.equal(res.status, 503);
    const body = await res.json();
    assert.equal(body.service, 'ms-interview');
    assert.equal(body.mongo, 'disconnected');
  });

  test('schedules an interview', async () => {
    const res = await open.call('/api/interviews', {
      method: 'POST',
      body: JSON.stringify({ applicationId: 1, slot: { start: '2027-01-10T09:00:00Z', end: '2027-01-10T10:00:00Z' } }),
    });
    assert.equal(res.status, 201);
    assert.equal((await res.json()).status, 'SCHEDULED');
  });

  test('unknown interview returns 404 JSON error', async () => {
    const res = await open.call('/api/interviews/unknown');
    assert.equal(res.status, 404);
    assert.equal((await res.json()).error, 'NOT_FOUND');
  });

  test('invalid JSON body returns 400', async () => {
    const res = await open.call('/api/interviews', { method: 'POST', body: '{not json' });
    assert.equal(res.status, 400);
    assert.equal((await res.json()).message, 'Invalid JSON body');
  });

  test('status patch only accepts CANCELLED', async () => {
    const res = await open.call('/api/interviews/abc/status', { method: 'PATCH', body: JSON.stringify({ status: 'DONE' }) });
    assert.equal(res.status, 400);
  });

  test('unknown route returns 404', async () => {
    const res = await open.call('/nope');
    assert.equal(res.status, 404);
  });

  test('ENFORCE_RECRUITER=true refuses requests without ROLE_RECRUITER', async () => {
    const body = JSON.stringify({ applicationId: 1, slotStart: '2027-01-10T09:00:00Z', slotEnd: '2027-01-10T10:00:00Z' });
    const denied = await strict.call('/api/interviews', { method: 'POST', body });
    assert.equal(denied.status, 403);
    const allowed = await strict.call('/api/interviews', { method: 'POST', body, headers: { 'x-roles': 'ROLE_RECRUITER' } });
    assert.equal(allowed.status, 201);
    const candidate = await strict.call('/api/interviews', { method: 'POST', body, headers: { 'x-roles': 'CANDIDATE' } });
    assert.equal(candidate.status, 403);
  });

  test('administrators may manage interviews too', async () => {
    const body = JSON.stringify({ applicationId: 1, slotStart: '2027-01-10T09:00:00Z', slotEnd: '2027-01-10T10:00:00Z' });
    const admin = await strict.call('/api/interviews', { method: 'POST', body, headers: { 'x-roles': 'ADMIN' } });
    assert.equal(admin.status, 201);
  });

  test('internal errors are not leaked to clients', async () => {
    const failing = await serve(fakeService({ list: async () => { throw new Error('db exploded'); } }));
    const originalError = console.error;
    console.error = () => {};
    try {
      const res = await failing.call('/api/interviews');
      assert.equal(res.status, 500);
      assert.equal((await res.json()).message, 'Internal error');
    } finally {
      console.error = originalError;
      failing.server.close();
    }
  });
});

describe('interview scheduling validation', () => {
  const service = createInterviewService({ applicationClient, publisher: { publish: async () => {} } });

  test('applicationId is required', async () => {
    await assert.rejects(service.schedule({ slotStart: 'x', slotEnd: 'y' }), { status: 400, message: 'applicationId is required' });
  });

  test('slot must be valid ISO-8601 dates', async () => {
    await assert.rejects(service.schedule({ applicationId: 1, slotStart: 'nope', slotEnd: 'nope' }), { status: 400 });
  });

  test('slot end must be after start', async () => {
    await assert.rejects(
      service.schedule({ applicationId: 1, slotStart: '2027-01-10T10:00:00Z', slotEnd: '2027-01-10T09:00:00Z' }),
      { status: 400, message: 'slot.end must be after slot.start' },
    );
  });

  test('missing application is reported by the application client', async () => {
    const strictService = createInterviewService({
      applicationClient: { assertExists: async () => { throw new HttpError(404, 'Application 9 was not found', 'NOT_FOUND'); } },
      publisher: { publish: async () => {} },
    });
    await assert.rejects(
      strictService.schedule({ applicationId: 9, slotStart: '2027-01-10T09:00:00Z', slotEnd: '2027-01-10T10:00:00Z' }),
      { status: 404 },
    );
  });
});

test('rejects malformed input before contacting any service', async () => {
  const service = createInterviewService({});
  const valid = { applicationId: 1, slotStart: '2027-02-01T09:00Z', slotEnd: '2027-03-02T11:00Z' };
  for (const change of [
    { applicationId: {} }, { applicationId: 0 }, { slotStart: '2027-02-30T09:00Z' },
    { slotStart: '2027-02-01T09:00' }, { meetingUrl: 'javascript:void(0)' }, { notes: [] },
  ]) await assert.rejects(service.schedule({ ...valid, ...change }), { status: 400 });
  await assert.rejects(service.list({ page: 0.5 }), { status: 400 });
  await assert.rejects(service.list({ size: 'NaN' }), { status: 400 });
});

test('publisher binds notification queues and requires RabbitMQ confirmation', async t => {
  const { EventEmitter } = require('node:events');
  const bindings = [];
  let nack = true;
  const channel = Object.assign(new EventEmitter(), {
    assertExchange: async () => {},
    assertQueue: async () => {},
    bindQueue: async (...args) => bindings.push(args),
    publish(exchange, key, data, options, confirm) {
      confirm(nack ? new Error('nack') : null);
    },
  });
  t.mock.method(require('amqplib'), 'connect', async () => Object.assign(new EventEmitter(), {
    createConfirmChannel: async () => channel, close: async () => {},
  }));
  const publisher = require('../src/messaging/publisher').createPublisher({}, {});
  await publisher.connect();
  assert.deepEqual(bindings, ['interview.scheduled', 'interview.cancelled'].map(key =>
    ['notification.' + key, 'jobboard.exchange', key]));
  assert.equal((await publisher.publish('interview.scheduled', {})).published, false);
  nack = false;
  assert.equal((await publisher.publish('interview.scheduled', {})).published, true);
  await publisher.close();
});

test('Interview retries when Eureka starts late', async t => {
  const { Eureka } = require('eureka-js-client');
  const { registerWithEureka } = require('../src/eureka');
  let attempts = 0;
  t.mock.method(Eureka.prototype, 'start', done => {
    done(++attempts === 1 ? new Error('offline') : null);
  });
  t.mock.method(Eureka.prototype, 'stop', () => {});
  let retry;
  t.mock.method(global, 'setTimeout', (fn, delay) => {
    assert.equal(delay, 10000);
    retry = fn;
    return { unref() {} };
  });
  const state = {};
  const client = registerWithEureka({
    instanceHost: 'localhost', port: 8084, eurekaHost: 'localhost', eurekaPort: 8761,
  }, state);
  assert.equal(state.eureka, 'degraded');
  retry();
  assert.equal(state.eureka, 'registered');
  client.stop();
});
