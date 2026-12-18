import { useMemo, useState } from 'react';
import { ApiError } from '../api/client';
import { applicationsApi, candidatesApi, interviewsApi, jobsApi } from '../api/endpoints';
import type { Application, Candidate, Interview, Job } from '../api/types';
import { Drawer } from '../components/Drawer';
import { Icon } from '../components/Icon';
import { Empty, ErrorNotice, InlineError } from '../components/Notice';
import { useToast } from '../components/Toast';
import { formatDay, formatTime, fullName, todayIso } from '../lib/format';
import { isActive } from '../lib/pipeline';
import { useResource } from '../lib/useResource';

interface Context {
  applications: Application[];
  candidates: Candidate[];
  jobs: Job[];
}

const loadContext = async (): Promise<Context> => {
  const [applications, candidates, jobs] = await Promise.all([
    applicationsApi.list(),
    candidatesApi.list(),
    jobsApi.list(),
  ]);
  return { applications, candidates, jobs };
};

const dayKey = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function InterviewsPage() {
  // Interviews live in a separate service (Node + MongoDB): load them on their own so one outage doesn't hide the other.
  const interviews = useResource(interviewsApi.list);
  const context = useResource(loadContext);
  const toast = useToast();
  const [scheduling, setScheduling] = useState(false);
  const [showCancelled, setShowCancelled] = useState(false);

  const describe = useMemo(() => {
    const candidates = new Map(context.data?.candidates.map((c) => [c.id, c]));
    const jobs = new Map(context.data?.jobs.map((j) => [j.id, j]));
    const applications = new Map(context.data?.applications.map((a) => [String(a.id), a]));
    return (applicationId: string) => {
      const application = applications.get(applicationId);
      if (!application) return { who: `Application #${applicationId}`, what: '' };
      const candidate = candidates.get(application.candidateId);
      return {
        who: candidate ? fullName(candidate) : `Candidate #${application.candidateId}`,
        what: jobs.get(application.jobId)?.name ?? `Job #${application.jobId}`,
      };
    };
  }, [context.data]);

  const days = useMemo(() => {
    const list = (interviews.data ?? [])
      .filter((i) => showCancelled || i.status === 'SCHEDULED')
      .sort((a, b) => a.slot.start.localeCompare(b.slot.start));
    const groups = new Map<string, Interview[]>();
    for (const interview of list) {
      const key = dayKey(interview.slot.start);
      groups.set(key, [...(groups.get(key) ?? []), interview]);
    }
    return [...groups.entries()];
  }, [interviews.data, showCancelled]);

  const cancel = async (interview: Interview) => {
    const reason = prompt('Why is this interview cancelled? (optional)');
    if (reason === null) return;
    try {
      const updated = await interviewsApi.cancel(interview.id, reason.trim());
      interviews.setData((list) => list?.map((i) => (i.id === updated.id ? updated : i)));
      toast('Interview cancelled');
    } catch (e) {
      toast(`Couldn't cancel the interview: ${(e as Error).message}`, 'error');
    }
  };

  const cancelledCount = interviews.data?.filter((i) => i.status === 'CANCELLED').length ?? 0;

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Interviews</h1>
          <p className="lede">Meetings planned with candidates, day by day. Times are shown in your time zone.</p>
        </div>
        <div className="toolbar">
          {cancelledCount > 0 && (
            <label className="check">
              <input type="checkbox" checked={showCancelled} onChange={(e) => setShowCancelled(e.target.checked)} />
              Show cancelled ({cancelledCount})
            </label>
          )}
          <button className="btn btn-primary" onClick={() => setScheduling(true)} disabled={!context.data || !!interviews.error}>
            <Icon name="plus" /> Schedule interview
          </button>
        </div>
      </header>

      {interviews.error && (
        <ErrorNotice error={interviews.error} service="ms-interview (with MongoDB)" onRetry={interviews.reload} />
      )}
      {context.error && !interviews.error && (
        <div className="notice notice-info">
          <span>Names and job titles are hidden because the application, candidate or job service didn't answer.</span>
        </div>
      )}
      {!interviews.data && interviews.loading && <p className="loading">Loading interviews…</p>}

      {interviews.data && days.length === 0 && (
        <Empty
          title="Nothing scheduled"
          action={
            context.data && (
              <button className="btn btn-primary" onClick={() => setScheduling(true)}>
                Schedule interview
              </button>
            )
          }
        >
          Schedule an interview for an application that is still in progress. It will appear here, grouped by day.
        </Empty>
      )}

      {days.length > 0 && (
        <div className="agenda">
          {days.map(([key, list]) => (
            <section key={key} className="agenda-day">
              <h2>{formatDay(new Date(list[0].slot.start))}</h2>
              {list.map((interview) => {
                const { who, what } = describe(interview.applicationId);
                const cancelled = interview.status === 'CANCELLED';
                return (
                  <article key={interview.id} className={`slot${cancelled ? ' is-cancelled' : ''}`}>
                    <p className="slot-time">
                      {formatTime(interview.slot.start)}
                      <small>until {formatTime(interview.slot.end)}</small>
                    </p>
                    <div className="slot-body">
                      <h3>{who}</h3>
                      {what && <p>{what}</p>}
                      {interview.notes && <p>{interview.notes}</p>}
                      {cancelled && <p>Cancelled</p>}
                    </div>
                    <div className="toolbar">
                      {interview.meetingUrl && !cancelled && (
                        <a className="btn btn-sm" href={interview.meetingUrl} target="_blank" rel="noreferrer">
                          <Icon name="link" /> Join
                        </a>
                      )}
                      {!cancelled && (
                        <button className="btn btn-quiet btn-sm" onClick={() => void cancel(interview)}>
                          Cancel
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </section>
          ))}
        </div>
      )}

      {scheduling && context.data && (
        <ScheduleDrawer
          context={context.data}
          onClose={() => setScheduling(false)}
          onScheduled={(interview) => {
            interviews.setData((list) => [...(list ?? []), interview]);
            setScheduling(false);
            toast('Interview scheduled');
          }}
        />
      )}
    </>
  );
}

function ScheduleDrawer({
  context,
  onClose,
  onScheduled,
}: {
  context: Context;
  onClose: () => void;
  onScheduled: (interview: Interview) => void;
}) {
  const candidates = new Map(context.candidates.map((c) => [c.id, c]));
  const jobs = new Map(context.jobs.map((j) => [j.id, j]));
  const active = context.applications.filter((a) => isActive(a.status));
  const label = (a: Application) => {
    const c = candidates.get(a.candidateId);
    return `${c ? fullName(c) : `Candidate #${a.candidateId}`} for ${jobs.get(a.jobId)?.name ?? `job #${a.jobId}`}`;
  };

  const [applicationId, setApplicationId] = useState(active[0]?.id ?? 0);
  const [day, setDay] = useState(todayIso());
  const [start, setStart] = useState('10:00');
  const [end, setEnd] = useState('10:45');
  const [meetingUrl, setMeetingUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const submit = async () => {
    if (!applicationId) {
      setError('There is no application in progress to interview. Create one on the Pipeline page.');
      return;
    }
    const startAt = new Date(`${day}T${start}`);
    const endAt = new Date(`${day}T${end}`);
    if (endAt <= startAt) {
      setError('The end time must be after the start time.');
      return;
    }
    setBusy(true);
    setError(undefined);
    try {
      onScheduled(
        await interviewsApi.schedule({
          applicationId,
          slot: { start: startAt.toISOString(), end: endAt.toISOString() },
          meetingUrl: meetingUrl.trim() || undefined,
          notes: notes.trim() || undefined,
        }),
      );
    } catch (e) {
      setError(e instanceof ApiError ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Drawer
      title="Schedule interview"
      description="The interview service checks with the application service that the application exists."
      onClose={onClose}
      onSubmit={submit}
      submitLabel="Schedule interview"
      busy={busy}
    >
      <InlineError message={error} />
      <label className="field">
        <span>Application</span>
        <select className="select" value={applicationId} onChange={(e) => setApplicationId(Number(e.target.value))}>
          {active.length === 0 && <option value={0}>No applications in progress</option>}
          {active.map((a) => (
            <option key={a.id} value={a.id}>
              {label(a)}
            </option>
          ))}
        </select>
      </label>
      <div className="form-row">
        <label className="field">
          <span>Day</span>
          <input className="input" type="date" required value={day} onChange={(e) => setDay(e.target.value)} />
        </label>
        <label className="field">
          <span>From</span>
          <input className="input" type="time" required value={start} onChange={(e) => setStart(e.target.value)} />
        </label>
        <label className="field">
          <span>Until</span>
          <input className="input" type="time" required value={end} onChange={(e) => setEnd(e.target.value)} />
        </label>
      </div>
      <label className="field">
        <span>Meeting link</span>
        <input
          className="input"
          type="url"
          placeholder="https://meet.example.com/…"
          value={meetingUrl}
          onChange={(e) => setMeetingUrl(e.target.value)}
        />
        <small>Optional. Leave empty for an on-site interview.</small>
      </label>
      <label className="field">
        <span>Notes</span>
        <textarea className="textarea" rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </label>
    </Drawer>
  );
}
