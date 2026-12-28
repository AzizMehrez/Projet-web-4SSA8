const { randomUUID } = require('crypto');
const mongoose = require('mongoose');
const Interview = require('../models/interview');
const { HttpError } = require('../httpError');

function readSlot(body) {
  const startRaw = body.slot && body.slot.start ? body.slot.start : body.slotStart;
  const endRaw = body.slot && body.slot.end ? body.slot.end : body.slotEnd;
  if (!startRaw || !endRaw) {
    throw new HttpError(400, 'slot.start and slot.end are required', 'VALIDATION');
  }
  for (const value of [startRaw, endRaw]) {
    if (typeof value !== 'string' ||
        !/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-]\d\d:\d\d)$/.test(value) ||
        !Number.isFinite(Date.parse(value)) ||
        new Date(value.slice(0, 10)).toISOString().slice(0, 10) !== value.slice(0, 10)) {
      throw new HttpError(400, 'Use ISO-8601 dates with timezone', 'VALIDATION');
    }
  }
  const start = new Date(startRaw);
  const end = new Date(endRaw);
  if (end <= start) {
    throw new HttpError(400, 'slot.end must be after slot.start', 'VALIDATION');
  }
  return { start, end };
}

function toDto(doc) {
  return {
    id: doc.id,
    applicationId: doc.applicationId,
    meetingUrl: doc.meetingUrl || null,
    notes: doc.notes || null,
    slot: {
      start: doc.slot.start.toISOString(),
      end: doc.slot.end.toISOString(),
    },
    status: doc.status,
    cancellationReason: doc.cancellationReason || null,
  };
}

async function findOrThrow(id) {
  if (!mongoose.isValidObjectId(id)) {
    throw new HttpError(404, 'Interview not found', 'NOT_FOUND');
  }
  const interview = await Interview.findById(id);
  if (!interview) throw new HttpError(404, 'Interview not found', 'NOT_FOUND');
  return interview;
}

function createInterviewService({ applicationClient, publisher }) {
  // The document and its events are committed in a single Mongo operation.
  let running;
  let requested = false;
  async function drain() {
    const docs = Interview.find({ 'pending.0': { $exists: true } }).cursor();
    for await (const doc of docs) {
      let recipient;
      try {
        const candidateId = doc.candidateId || await applicationClient.assertExists(doc.applicationId);
        if (!candidateId) throw new Error('Missing candidateId');
        recipient = await applicationClient.recipient(candidateId);
      } catch (error) {
        console.warn('Recipient lookup failed for interview', doc.id, error.message);
        continue;
      }
      for (const event of doc.pending) {
        const result = await publisher.publish(event.key, {
          ...event.payload, ...recipient, interviewId: doc.id, applicationId: doc.applicationId,
        });
        if (!result.published) return;
        await Interview.collection.updateOne({ _id: doc._id }, {
          $pull: { pending: { 'payload.eventId': event.payload.eventId } },
        });
      }
    }
  }

  function flush() {
    requested = true;
    if (!running) running = (async () => {
      while (requested) {
        requested = false;
        await drain();
      }
    })().catch(error => console.warn('Outbox:', error.message))
      .finally(() => { running = null; });
    return running;
  }

  return {
    flush,
    async schedule(body) {
      if (body == null || typeof body !== 'object') {
        throw new HttpError(400, 'JSON body is required', 'VALIDATION');
      }
      if (body.applicationId == null || String(body.applicationId).trim() === '') {
        throw new HttpError(400, 'applicationId is required', 'VALIDATION');
      }
      const applicationId = String(body.applicationId).trim();
      if (!['string', 'number'].includes(typeof body.applicationId) ||
          !/^[1-9]\d*$/.test(applicationId) || !Number.isSafeInteger(Number(applicationId))) {
        throw new HttpError(400, 'Invalid applicationId', 'VALIDATION');
      }
      const slot = readSlot(body);
      const meetingUrl = body.meetingUrl === '' ? null : (body.meetingUrl ?? null);
      if (meetingUrl !== null && (typeof meetingUrl !== 'string' ||
          !/^https?:\/\//i.test(meetingUrl) || !URL.canParse(meetingUrl))) {
        throw new HttpError(400, 'Invalid meeting URL', 'VALIDATION');
      }
      if (body.notes != null && typeof body.notes !== 'string') {
        throw new HttpError(400, 'Invalid notes', 'VALIDATION');
      }
      const candidateId = await applicationClient.assertExists(applicationId);
      const interview = await Interview.create({
        applicationId, candidateId, meetingUrl, notes: body.notes, slot,
        pending: [{ key: 'interview.scheduled', payload: {
          eventId: randomUUID(), eventType: 'InterviewScheduled',
          slot: [slot.start, slot.end].map(date => date.toISOString()).join(' / '),
          meetingUrl, occurredAt: new Date().toISOString(),
        } }],
      });
      void flush();
      return toDto(interview);
    },

    async getById(id) {
      return toDto(await findOrThrow(id));
    },

    async list(query) {
      const page = Number(query.page ?? 0);
      if (!Number.isSafeInteger(page) || page < 0 || page > 10000000 ||
          !Number.isSafeInteger(Number(query.size ?? 20)) || Number(query.size ?? 20) < 1) {
        throw new HttpError(400, 'Invalid pagination', 'VALIDATION');
      }
      const size = Math.min(100, Math.max(1, Number(query.size) || 20));
      const filter = {};
      if (query.applicationId != null && String(query.applicationId).trim() !== '') {
        filter.applicationId = String(query.applicationId).trim();
      }
      const docs = await Interview.find(filter)
        .sort({ 'slot.start': 1, _id: 1 })
        .skip(page * size)
        .limit(size);
      return docs.map(toDto);
    },

    async cancel(id, reason) {
      if (!mongoose.isValidObjectId(id)) throw new HttpError(404, 'Interview not found', 'NOT_FOUND');
      if (reason != null && typeof reason !== 'string') {
        throw new HttpError(400, 'Invalid reason', 'VALIDATION');
      }
      const cancellationReason = reason?.trim() || null;
      const interview = await Interview.findOneAndUpdate({ _id: id, status: 'SCHEDULED' }, {
        $set: { status: 'CANCELLED', cancellationReason },
        $push: { pending: { key: 'interview.cancelled', payload: {
          eventId: randomUUID(), eventType: 'InterviewCancelled',
          reason: cancellationReason, occurredAt: new Date().toISOString(),
        } } },
      }, { new: true });
      if (!interview) return { interview: toDto(await findOrThrow(id)), alreadyCancelled: true };
      void flush();
      return { interview: toDto(interview), alreadyCancelled: false };
    },
  };
}

module.exports = { createInterviewService };
