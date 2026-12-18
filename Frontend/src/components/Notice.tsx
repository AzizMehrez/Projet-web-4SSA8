import type { ReactNode } from 'react';
import type { ApiError } from '../api/client';
import type { ApplicationStatus } from '../api/types';
import { STATUS_META } from '../lib/pipeline';

/** Explains what failed and what to do, with a retry button. */
export function ErrorNotice({ error, service, onRetry }: { error: ApiError; service?: string; onRetry?: () => void }) {
  const hint = error.isUnavailable
    ? `Check that ${service ?? 'the service'} and the API Gateway (port 8080) are running and registered in Eureka.`
    : undefined;
  return (
    <div className="notice" role="alert">
      <div>
        <strong>{error.message}</strong>
        {hint && <span>{hint}</span>}
      </div>
      {onRetry && (
        <button type="button" className="btn btn-sm" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function InlineError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <div className="notice" role="alert">
      <strong>{message}</strong>
    </div>
  );
}

export function Empty({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <h2>{title}</h2>
      <p>{children}</p>
      {action}
    </div>
  );
}

export function StatusPill({ status }: { status: ApplicationStatus }) {
  const meta = STATUS_META[status];
  return (
    <span className="pill" style={{ ['--tone' as string]: meta.tone }}>
      {meta.label}
    </span>
  );
}
