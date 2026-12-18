import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, errorMessage, request } from '../api/client';

const respond = (status: number, body: unknown) =>
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(body === undefined ? null : JSON.stringify(body), { status }),
  );

const failure = (url: string, method = 'GET') =>
  request<never>(method, url).then(
    () => {
      throw new Error('expected the request to fail');
    },
    (e: ApiError) => e,
  );

afterEach(() => vi.restoreAllMocks());

describe('errorMessage', () => {
  it('reads Spring ProblemDetail', () => {
    expect(errorMessage(409, { title: 'Conflict', detail: 'Email already used' })).toBe('Email already used');
  });

  it('reads FastAPI validation arrays', () => {
    expect(errorMessage(422, { detail: [{ loc: ['body', 'to_email'], msg: 'invalid email' }] })).toBe(
      'to_email: invalid email',
    );
  });

  it('reads Express errors', () => {
    expect(errorMessage(400, { status: 400, error: 'VALIDATION', message: 'slot.start is required' })).toBe(
      'slot.start is required',
    );
  });

  it('explains an unreachable gateway', () => {
    expect(errorMessage(0, undefined)).toMatch(/port 8080/);
  });
});

describe('request', () => {
  it('returns parsed JSON on success', async () => {
    respond(200, [{ id: 1 }]);
    await expect(request('GET', '/api/jobs')).resolves.toEqual([{ id: 1 }]);
  });

  it('returns undefined for 204', async () => {
    respond(204, undefined);
    await expect(request('DELETE', '/api/jobs/1')).resolves.toBeUndefined();
  });

  it('throws ApiError with the server message', async () => {
    respond(404, { detail: 'Job 9 not found' });
    const error = await failure('/api/jobs/9');
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(404);
    expect(error.message).toBe('Job 9 not found');
    expect(error.isUnavailable).toBe(false);
  });

  it('treats a gateway fallback as unavailable even with a 200', async () => {
    respond(200, { message: 'Job service is unavailable', degraded: true });
    const error = await failure('/api/jobs');
    expect(error.status).toBe(503);
    expect(error.isUnavailable).toBe(true);
  });

  it('turns network failures into status 0', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
    const error = await failure('/api/jobs');
    expect(error.status).toBe(0);
    expect(error.isUnavailable).toBe(true);
  });
});
