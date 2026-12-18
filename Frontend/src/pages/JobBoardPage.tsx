import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError } from '../api/client';
import { applicationsApi, candidatesApi, categoriesApi, jobsApi } from '../api/endpoints';
import type { Application, Candidate, Job } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { Drawer } from '../components/Drawer';
import { Empty, ErrorNotice, InlineError, StatusPill } from '../components/Notice';
import { useToast } from '../components/Toast';
import { formatDate } from '../lib/format';
import { useResource } from '../lib/useResource';

interface CandidateState {
  profile: Candidate | null;
  applications: Application[];
}

const loadBoard = async () => {
  const [jobs, categories] = await Promise.all([jobsApi.list(), categoriesApi.list()]);
  return { jobs: jobs.filter((j) => j.available), categories };
};

const loadCandidate = async (): Promise<CandidateState> => {
  const profile = await candidatesApi.me().catch((e: ApiError) => {
    if (e.status === 404) return null;
    throw e;
  });
  return { profile, applications: profile ? await applicationsApi.mine() : [] };
};

/** Open jobs. Visitors are invited to sign in; signed-in candidates apply directly. */
export function JobBoardPage({ mode }: { mode: 'visitor' | 'candidate' }) {
  const board = useResource(loadBoard);
  const me = useResource(mode === 'candidate' ? loadCandidate : async () => undefined);
  const { login, register, status } = useAuth();
  const toast = useToast();
  const [category, setCategory] = useState<number | 'all'>('all');
  const [applyingTo, setApplyingTo] = useState<Job>();

  const appliedTo = useMemo(
    () => new Map((me.data?.applications ?? []).map((a) => [a.jobId, a])),
    [me.data],
  );
  const jobs = (board.data?.jobs ?? [])
    .filter((j) => category === 'all' || j.category?.id === category)
    .sort((a, b) => b.date.localeCompare(a.date));
  const hasProfile = !!me.data?.profile;

  return (
    <>
      <header className="page-head">
        <div>
          <h1>{mode === 'candidate' ? 'Find a job' : 'Open positions'}</h1>
          <p className="lede">
            {mode === 'candidate'
              ? 'Every job below is open for applications. Apply once per job, then follow it under My applications.'
              : 'Browse the jobs that are open right now. Sign in or create a candidate account to apply.'}
          </p>
        </div>
        {mode === 'visitor' && (
          <div className="toolbar">
            <button className="btn btn-quiet" onClick={register} disabled={status !== 'ready'}>
              Create an account
            </button>
            <button className="btn btn-primary" onClick={() => login('/candidate')} disabled={status !== 'ready'}>
              Sign in
            </button>
          </div>
        )}
      </header>

      {mode === 'candidate' && me.data && !hasProfile && (
        <div className="notice notice-info">
          <span>Recruiters need your name and contact details before you can apply.</span>
          <Link className="btn btn-sm btn-primary" to="/candidate/profile">
            Complete my profile
          </Link>
        </div>
      )}
      {me.error && <ErrorNotice error={me.error} service="ms-candidate and ms-application" onRetry={me.reload} />}
      {board.error && <ErrorNotice error={board.error} service="ms-job" onRetry={board.reload} />}
      {!board.data && board.loading && <p className="loading">Loading open jobs…</p>}

      {board.data && (
        <div className="jobs-layout">
          <aside className="categories" aria-label="Categories">
            <h2>Categories</h2>
            <button className="category-btn" aria-pressed={category === 'all'} onClick={() => setCategory('all')}>
              <span>All open jobs</span>
              <span>{board.data.jobs.length}</span>
            </button>
            {board.data.categories.map((c) => (
              <button key={c.id} className="category-btn" aria-pressed={category === c.id} onClick={() => setCategory(c.id)}>
                <span>{c.name}</span>
                <span>{board.data!.jobs.filter((j) => j.category?.id === c.id).length}</span>
              </button>
            ))}
          </aside>

          <div className="postings">
            {jobs.length === 0 && (
              <Empty title="No open jobs here right now">
                New postings appear as soon as a recruiter publishes them. Check another category or come back later.
              </Empty>
            )}
            {jobs.map((job) => {
              const application = appliedTo.get(job.id);
              return (
                <article key={job.id} className="posting">
                  <div>
                    <h3>{job.name}</h3>
                    <p className="posting-meta">
                      <span>{job.category?.name}</span>
                      <span>Posted {formatDate(job.date)}</span>
                    </p>
                    {job.description && <p>{job.description}</p>}
                  </div>
                  <div className="posting-side">
                    {mode === 'visitor' && (
                      <button className="btn" onClick={() => login('/candidate')} disabled={status !== 'ready'}>
                        Sign in to apply
                      </button>
                    )}
                    {mode === 'candidate' && application && (
                      <>
                        <StatusPill status={application.status} />
                        <Link className="btn btn-quiet btn-sm" to="/candidate/applications">
                          Follow my application
                        </Link>
                      </>
                    )}
                    {mode === 'candidate' && !application && (
                      <button className="btn btn-primary" onClick={() => setApplyingTo(job)} disabled={!hasProfile}>
                        Apply
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {applyingTo && (
        <ApplyDrawer
          job={applyingTo}
          onClose={() => setApplyingTo(undefined)}
          onApplied={(application) => {
            me.setData((d) => d && { ...d, applications: [...d.applications, application] });
            setApplyingTo(undefined);
            toast(`Applied to ${applyingTo.name}`);
          }}
        />
      )}
    </>
  );
}

function ApplyDrawer({
  job,
  onClose,
  onApplied,
}: {
  job: Job;
  onClose: () => void;
  onApplied: (application: Application) => void;
}) {
  const [motivation, setMotivation] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const submit = async () => {
    setBusy(true);
    setError(undefined);
    try {
      onApplied(await applicationsApi.applyAsMe(job.id, motivation.trim()));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Drawer
      title={`Apply to ${job.name}`}
      description="The recruiter sees your profile and this message. You'll get an e-mail each time your application moves."
      onClose={onClose}
      onSubmit={submit}
      submitLabel="Send application"
      busy={busy}
    >
      <InlineError message={error} />
      <label className="field">
        <span>Why you</span>
        <textarea
          className="textarea"
          rows={7}
          maxLength={2000}
          value={motivation}
          onChange={(e) => setMotivation(e.target.value)}
          placeholder="A few lines about your experience with this kind of role"
        />
        <small>Optional, up to 2000 characters.</small>
      </label>
    </Drawer>
  );
}
