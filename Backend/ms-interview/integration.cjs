const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server-core');
const { buildApp } = require('./src/app');
const Interview = require('./src/models/interview');
const { createInterviewService } = require('./src/services/interviewService');
const { createApplicationClient } = require('./src/clients/applicationClient');

test('HTTP + MongoDB: schedule, cancel concurrently and recover queued messages', async t => {
  const demo = (...args) => { if (process.env.INTERVIEW_DEMO) console.log(...args); };
  const mongo = await MongoMemoryServer.create({ binary: { downloadDir: require('node:path').resolve('node_modules/.cache/mongodb') } });
  t.after(async () => {
    await mongoose.disconnect();
    await mongo.stop();
  });
  await mongoose.connect(mongo.getUri());
  let available = false;
  const upstream = http.createServer((req, res) => {
    res.setHeader('content-type', 'application/json');
    if (req.url === '/api/applications/1') return res.end('{"candidateId":42}');
    if (req.url === '/api/candidates/42' && available) return res.end('{"email":"test@example.org"}');
    res.writeHead(404).end();
  });
  async function listen(server) {
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    t.after(() => server.close());
    return 'http://127.0.0.1:' + server.address().port;
  }
  const url = await listen(upstream);
  const applicationClient = createApplicationClient({ applicationServiceUrl: url, candidateServiceUrl: url });
  const publisher = { publish: async () => ({ published: false }) };
  const service = createInterviewService({ applicationClient, publisher });
  const base = await listen(http.createServer(buildApp({}, applicationClient, service, {})));
  const call = (path, method = 'GET', body) => fetch(base + '/api/interviews' + path, {
    method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  });
  const input = { applicationId: 1, slot: { start: '2027-01-10T09:00:00Z', end: '2027-01-10T10:00:00Z' }, meetingUrl: 'https://meet.example.com/abc' };
  assert.equal((await fetch(base + '/health')).status, 200);
  assert.equal((await call('', 'POST', { ...input, applicationId: 9 })).status, 404);
  assert.equal(await Interview.countDocuments(), 0);
  demo('1. Candidature inconnue : HTTP 404, aucune insertion');
  demo('2. POST /api/interviews', input);
  const res = await call('', 'POST', input);
  assert.equal(res.status, 201);
  const doc = await res.json();
  assert.equal(doc.status, 'SCHEDULED');
  demo('HTTP 201', doc);
  assert.equal((await (await call('/' + doc.id)).json()).id, doc.id);
  assert.deepEqual(await (await call('?applicationId=2')).json(), []);
  assert.equal((await (await call('?applicationId=1')).json()).length, 1);
  demo('3. GET /api/interviews?applicationId=1 : un entretien trouve');
  demo('4. Deux PATCH concurrents vers /api/interviews/' + doc.id + '/status');
  await service.flush();
  assert.equal((await Interview.findById(doc.id)).pending.length, 1);
  available = true;
  const cancel = () => call('/' + doc.id + '/status', 'PATCH', { status: 'CANCELLED', reason: 'Unavailable' });
  for (const response of await Promise.all([cancel(), cancel()])) {
    const result = await response.json();
    assert.equal(result.status, 'CANCELLED');
    assert.equal(result.cancellationReason, 'Unavailable');
  }
  assert.equal((await call('/' + doc.id, 'DELETE')).status, 204);
  await service.flush();
  const queued = (await Interview.findById(doc.id)).pending;
  assert.equal(queued.length, 2);
  demo('Etat MongoDB :', (await Interview.findById(doc.id)).status);
  demo('5. Courtier simule indisponible :', queued.length, 'evenements en attente. Reprise...');
  const broker = process.env.INTERVIEW_BROKER_TEST === '1' ? await require('./isolatedBroker.cjs')(t) : null;
  const sent = broker?.sent ?? [];
  publisher.publish = broker?.publish ?? (async (key, payload) => {
    sent.push({ key, ...payload });
    return { published: true };
  });
  const restarted = createInterviewService({ applicationClient, publisher });
  await restarted.flush();
  await restarted.flush();
  assert.deepEqual(sent.map(e => e.key), ['interview.scheduled', 'interview.cancelled']);
  assert.deepEqual(sent.map(e => e.eventId), queued.map(e => e.payload.eventId));
  assert.equal(sent[0].email, 'test@example.org');
  assert.equal(typeof sent[0].slot, 'string');
  for (const event of sent) demo(event.key, event.eventId);
  broker?.verify();
  assert.equal(sent[1].reason, 'Unavailable');
  assert.equal((await Interview.findById(doc.id)).pending.length, 0);
});
