import { useMemo, useState, type DragEvent } from 'react';
import { ApiError } from '../api/client';
import { applicationsApi, candidatesApi, jobsApi } from '../api/endpoints';
import { APPLICATION_STATUSES, type Application, type ApplicationStatus, type Candidate, type Job } from '../api/types';
import { Drawer } from '../components/Drawer';
import { Icon } from '../components/Icon';
import { Empty, ErrorNotice, InlineError } from '../components/Notice';
import { useToast } from '../components/Toast';
import { loadDemoData } from '../lib/demoData';
import { formatDate, formatShortDate, fullName } from '../lib/format';
import { groupByColumn, PIPELINE_COLUMNS, STATUS_META } from '../lib/pipeline';
import { useResource } from '../lib/useResource';

interface BoardData {
  applications: Application[];
  candidates: Candidate[];
  jobs: Job[];
}

const loadBoard = async (): Promise<BoardData> => {
  const [applications, candidates, jobs] = await Promise.all([
    applicationsApi.list(),
    candidatesApi.list(),
    jobsApi.list(),
  ]);
  return { applications, candidates, jobs };
};

export function PipelinePage() {
  const board = useResource(loadBoard);
  const toast = useToast();
  const [jobFilter, setJobFilter] = useState('all');
  const [dragId, setDragId] = useState<number>();
  const [targetColumn, setTargetColumn] = useState<string>();
  const [movedId, setMovedId] = useState<number>();
  const [creating, setCreating] = useState(false);
  const [seeding, setSeeding] = useState<string>();

  const candidates = useMemo(() => new Map(board.data?.candidates.map((c) => [c.id, c])), [board.data]);
  const jobs = useMemo(() => new Map(board.data?.jobs.map((j) => [j.id, j])), [board.data]);

  const visible = useMemo(() => {
    const all = board.data?.applications ?? [];
    return jobFilter === 'all' ? all : all.filter((a) => String(a.jobId) === jobFilter);
  }, [board.data, jobFilter]);
  const columns = useMemo(() => groupByColumn(visible), [visible]);

  const move = async (application: Application, status: ApplicationStatus) => {
    if (application.status === status) return;
    const previous = application.status;
    const patch = (s: ApplicationStatus) =>
      board.setData((d) =>
        d && { ...d, applications: d.applications.map((a) => (a.id === application.id ? { ...a, status: s } : a)) },
      );
    patch(status);
    setMovedId(application.id);
    try {
      await applicationsApi.changeStatus(application.id, status);
      toast(`Moved to ${STATUS_META[status].label}`);
    } catch (e) {
      patch(previous);
      toast(`Couldn't move the application: ${(e as Error).message}`, 'error');
    }
  };

  const onDrop = (e: DragEvent, status: ApplicationStatus) => {
    e.preventDefault();
    setTargetColumn(undefined);
    const id = Number(e.dataTransfer.getData('text/plain'));
    const application = board.data?.applications.find((a) => a.id === id);
    if (application) void move(application, status);
  };

  const seed = async () => {
    try {
      await loadDemoData(setSeeding);
      toast('Demo data loaded');
      await board.reload();
    } catch (e) {
      toast(`Couldn't load demo data: ${(e as Error).message}`, 'error');
    } finally {
      setSeeding(undefined);
    }
  };

  const all = board.data?.applications ?? [];
  const inProgress = all.filter((a) => ['UNDER_REVIEW', 'SHORTLISTED', 'INTERVIEW'].includes(a.status)).length;
  const hired = all.filter((a) => a.status === 'ACCEPTED').length;

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Pipeline</h1>
          <p className="lede">Drag a card to the next column, or pick a status on the card, to move an application.</p>
        </div>
        <div className="toolbar">
          {board.data && board.data.jobs.length > 0 && (
            <label className="field">
              <span className="visually-hidden">Show applications for</span>
              <select className="select" value={jobFilter} onChange={(e) => setJobFilter(e.target.value)}>
                <option value="all">All jobs</option>
                {board.data.jobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button className="btn btn-quiet" onClick={() => void board.reload()} disabled={board.loading}>
            <Icon name="refresh" /> Refresh
          </button>
          <button className="btn btn-primary" onClick={() => setCreating(true)} disabled={!board.data}>
            <Icon name="plus" /> New application
          </button>
        </div>
      </header>

      {board.error && <ErrorNotice error={board.error} service="ms-application, ms-candidate and ms-job" onRetry={board.reload} />}
      {!board.data && board.loading && <p className="loading">Loading the pipeline…</p>}

      {board.data && all.length === 0 && (
        <Empty
          title="No applications yet"
          action={
            <button className="btn btn-primary" onClick={() => void seed()} disabled={!!seeding}>
              {seeding ?? 'Load demo data'}
            </button>
          }
        >
          Add candidates and jobs, then create an application. Or load a small demo set (6 candidates, 5 jobs,
          8 applications) through the API to see the board in use.
        </Empty>
      )}

      {board.data && all.length > 0 && (
        <>
          <p className="board-summary">
            <span>
              <b>{all.length}</b> {all.length === 1 ? 'application' : 'applications'}
            </span>
            <span>
              <b>{inProgress}</b> in progress
            </span>
            <span>
              <b>{hired}</b> hired
            </span>
          </p>
          <div className="board">
            {PIPELINE_COLUMNS.map((column) => {
              const cards = columns[column.id];
              return (
                <section
                  key={column.id}
                  className={`column${targetColumn === column.id ? ' is-target' : ''}`}
                  aria-labelledby={`col-${column.id}`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setTargetColumn(column.id);
                  }}
                  onDragLeave={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node)) setTargetColumn(undefined);
                  }}
                  onDrop={(e) => onDrop(e, column.dropStatus)}
                >
                  <header className="column-head" style={{ ['--tone' as string]: STATUS_META[column.dropStatus].tone }}>
                    <h2 id={`col-${column.id}`}>
                      {column.title} <span>{cards.length}</span>
                    </h2>
                    <p>{column.hint}</p>
                  </header>
                  <div className="column-cards">
                    {cards.length === 0 && <p className="column-empty">Drop a card here</p>}
                    {cards.map((application) => (
                      <ApplicationCard
                        key={application.id}
                        application={application}
                        candidate={candidates.get(application.candidateId)}
                        job={jobs.get(application.jobId)}
                        dragging={dragId === application.id}
                        moved={movedId === application.id}
                        onDragStart={() => setDragId(application.id)}
                        onDragEnd={() => {
                          setDragId(undefined);
                          setTargetColumn(undefined);
                        }}
                        onMove={(status) => void move(application, status)}
                      />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        </>
      )}

      {creating && board.data && (
        <NewApplicationDrawer
          candidates={board.data.candidates}
          jobs={board.data.jobs}
          onClose={() => setCreating(false)}
          onCreated={(application) => {
            board.setData((d) => d && { ...d, applications: [...d.applications, application] });
            setMovedId(application.id);
            setCreating(false);
            toast('Application created');
          }}
        />
      )}
    </>
  );
}

interface CardProps {
  application: Application;
  candidate?: Candidate;
  job?: Job;
  dragging: boolean;
  moved: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  onMove: (status: ApplicationStatus) => void;
}

function ApplicationCard({ application, candidate, job, dragging, moved, onDragStart, onDragEnd, onMove }: CardProps) {
  const meta = STATUS_META[application.status];
  const name = candidate ? fullName(candidate) : `Candidate #${application.candidateId}`;
  return (
    <article
      className={`card${dragging ? ' is-dragging' : ''}${moved ? ' is-moved' : ''}${meta.stamp ? ' is-final' : ''}`}
      style={{ ['--tone' as string]: meta.tone }}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', String(application.id));
        e.dataTransfer.effectAllowed = 'move';
        onDragStart();
      }}
      onDragEnd={onDragEnd}
      aria-label={`${name}, ${job?.name ?? 'unknown job'}, ${meta.label}`}
    >
      <h3 className="card-name">{name}</h3>
      <p className="card-job">{job?.name ?? `Job #${application.jobId}`}</p>
      {application.motivation && <p className="card-quote">“{application.motivation}”</p>}
      <div className="card-foot">
        {meta.stamp ? (
          <span className="stamp" title={`Applied ${formatDate(application.applicationDate)}`}>
            {meta.stamp}
          </span>
        ) : (
          <span title={`Applied ${formatDate(application.applicationDate)}`}>
            {formatShortDate(application.applicationDate)}
          </span>
        )}
        <label>
          <span className="visually-hidden">Move {name} to</span>
          <select
            className="select"
            value={application.status}
            onChange={(e) => onMove(e.target.value as ApplicationStatus)}
          >
            {APPLICATION_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_META[s].label}
              </option>
            ))}
          </select>
        </label>
      </div>
    </article>
  );
}

function NewApplicationDrawer({
  candidates,
  jobs,
  onClose,
  onCreated,
}: {
  candidates: Candidate[];
  jobs: Job[];
  onClose: () => void;
  onCreated: (application: Application) => void;
}) {
  const openJobs = jobs.filter((j) => j.available);
  const [candidateId, setCandidateId] = useState(candidates[0]?.id ?? 0);
  const [jobId, setJobId] = useState(openJobs[0]?.id ?? 0);
  const [motivation, setMotivation] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const submit = async () => {
    if (!candidateId || !jobId) {
      setError('Pick a candidate and an open job. Add them on the Candidates and Jobs pages first.');
      return;
    }
    setBusy(true);
    setError(undefined);
    try {
      onCreated(await applicationsApi.create(candidateId, jobId, motivation.trim()));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Drawer
      title="New application"
      description="The application service checks that the candidate exists and the job is still open."
      onClose={onClose}
      onSubmit={submit}
      submitLabel="Create application"
      busy={busy}
    >
      <InlineError message={error} />
      <label className="field">
        <span>Candidate</span>
        <select className="select" value={candidateId} onChange={(e) => setCandidateId(Number(e.target.value))}>
          {candidates.length === 0 && <option value={0}>No candidates yet</option>}
          {candidates.map((c) => (
            <option key={c.id} value={c.id}>
              {fullName(c)} ({c.email})
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Job</span>
        <select className="select" value={jobId} onChange={(e) => setJobId(Number(e.target.value))}>
          {openJobs.length === 0 && <option value={0}>No open jobs</option>}
          {openJobs.map((j) => (
            <option key={j.id} value={j.id}>
              {j.name}
            </option>
          ))}
        </select>
        <small>Only open jobs accept applications.</small>
      </label>
      <label className="field">
        <span>Motivation</span>
        <textarea
          className="textarea"
          rows={5}
          maxLength={2000}
          value={motivation}
          onChange={(e) => setMotivation(e.target.value)}
          placeholder="Why this candidate fits the role"
        />
      </label>
    </Drawer>
  );
}
