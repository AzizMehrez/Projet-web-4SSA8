/** An HTTP error from the platform, with the most useful human-readable message we could find. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly body?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  /** True when the gateway or a service reported that a dependency is down. */
  get isUnavailable(): boolean {
    return this.status === 0 || this.status === 502 || this.status === 503 || this.status === 504;
  }
}

/**
 * Extracts a readable message from the different error formats used by the services:
 * Spring ProblemDetail ({detail}), gateway fallback ({message}), FastAPI ({detail}),
 * Express ({message}) and Spring default errors ({error}).
 */
export function errorMessage(status: number, body: unknown): string {
  if (body && typeof body === 'object') {
    const b = body as Record<string, unknown>;
    if (typeof b.detail === 'string' && b.detail) return b.detail;
    if (Array.isArray(b.detail) && b.detail.length > 0) {
      const first = b.detail[0] as { msg?: string; loc?: unknown[] };
      const field = Array.isArray(first.loc) ? first.loc[first.loc.length - 1] : undefined;
      return field ? `${String(field)}: ${first.msg ?? 'invalid'}` : first.msg ?? 'Invalid request';
    }
    if (typeof b.message === 'string' && b.message) return b.message;
    if (typeof b.error === 'string' && b.error) return b.error;
    if (typeof b.title === 'string' && b.title) return b.title;
  }
  if (typeof body === 'string' && body.trim() && body.length < 200) return body.trim();
  if (status === 0) return 'The API Gateway cannot be reached. Start it on port 8080.';
  if (status === 401) return 'Your session has expired. Sign in again.';
  if (status === 403) return "Your account doesn't have access to this.";
  if (status === 404) return 'Not found.';
  if (status >= 500) return 'The service is unavailable right now.';
  return `Request failed (HTTP ${status}).`;
}

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** Returns a fresh access token for the signed-in user, or undefined for visitors. Set by the AuthProvider. */
type TokenProvider = () => Promise<string | undefined>;
let tokenProvider: TokenProvider = async () => undefined;

export function setTokenProvider(provider: TokenProvider) {
  tokenProvider = provider;
}

export async function request<T>(method: string, url: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = await tokenProvider().catch(() => undefined);
  if (token) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, errorMessage(0, undefined));
  }

  const payload = await readBody(response);
  if (!response.ok) {
    throw new ApiError(response.status, errorMessage(response.status, payload), payload);
  }
  // The gateway's circuit-breaker fallback is a JSON body flagged "degraded".
  if (payload && typeof payload === 'object' && (payload as { degraded?: boolean }).degraded === true) {
    throw new ApiError(503, errorMessage(503, payload), payload);
  }
  return payload as T;
}

export const http = {
  get: <T>(url: string) => request<T>('GET', url),
  post: <T>(url: string, body?: unknown) => request<T>('POST', url, body ?? {}),
  put: <T>(url: string, body: unknown) => request<T>('PUT', url, body),
  patch: <T>(url: string, body?: unknown) => request<T>('PATCH', url, body),
  del: (url: string) => request<void>('DELETE', url),
};
