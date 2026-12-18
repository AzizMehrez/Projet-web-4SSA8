import { Link } from 'react-router-dom';
import { ApiError } from '../api/client';
import { applicationsApi, jobsApi } from '../api/endpoints';
import type { Application, ApplicationStatus, Job } from '../api/types';
import { Empty, ErrorNotice, StatusPill } from '../components/Notice';
import { useToast } from '../components/Toast';
import { formatDate } from '../lib/format';
import { isActive, STATUS_META } from '../lib/pipeline';
import { useResource } from '../lib/useResource';

const STEPS: { status: ApplicationStatus; label: string }[] = [
  { status: 'SUBMITTED', label: 'Submitted' },
  { status: 'UNDER_REVIEW', label: 'In review' },
  { status: 'SHORTLISTED', label: 'Shortlisted' },
  { status: 'INTERVIEW', label: 'Interview' },
];

const loadMine = async () => {
  const [applications, jobs] = await Promise.all([applicationsApi.mine(), jobsApi.list()]);
  return { applications, jobs: new Map(jobs.map((j) => [j.id, j])) };
};

/** Where the application stands, as a row of steps ending with the decision. */
export function Tracker({ status }: { status: ApplicationStatus }) {
  const reached = STEPS.findIndex((s) => s.status === status);
  const decided = !isActive(status);
  return (
    <ol className="tracker" aria-label={`Progress: ${STATUS_META[status].label}`}>
      {STEPS.map((step, index) => {
        // Only a hire proves every step was passed; for other decisions the path is unknown.
        const state = status === 'ACCEPTED' || index < reached ? 'is-done' : index === reached ? 'is-current' : '';
        return (
          <li key={step.status} className={state}>
            {step.label}
          </li>
        );
      })}
      <li
        className={decided ? 'is-current is-decision' : ''}
        style={decided ? { ['--tone' as string]: STATUS_META[status].tone } : undefined}
      >
        {decided ? STATUS_META[status].label : 'Decision'}
      </li>
    </ol>
  );
}

export function MyApplicationsPage() {
  const resource = useResource(loadMine);
  const toast = useToast();

  const withdraw = async (application: Application, job?: Job) => {
    const name = job?.name ?? `job #${application.jobId}`;
    if (!confirm(`Withdraw your application to ${name}? The recruiter will see it as withdrawn.`)) return;
    try {
      const updated = await applicationsApi.withdrawMine(application.id);
      resource.setData(
        (d) => d && { ...d, applications: d.applications.map((a) => (a.id === updated.id ? updated : a)) },
      );
      toast(`Withdrew your application to ${name}`);
    } catch (e) {
      toast(`Couldn't withdraw: ${(e as ApiError).message}`, 'error');
    }
  };

  const applications = [...(resource.data?.applications ?? [])].sort(
    (a, b) => b.applicationDate.localeCompare(a.applicationDate) || b.id - a.id,
  );

  return (
    <>
      <header className="page-head">
        <div>
          <h1>My applications</h1>
          <p className="lede">Each step a recruiter takes shows up here, and you get an e-mail about it too.</p>
        </div>
      </header>

      {resource.error && <ErrorNotice error={resource.error} service="ms-application" onRetry={resource.reload} />}
      {!resource.data && resource.loading && <p className="loading">Loading your applications…</p>}

      {resource.data && applications.length === 0 && (
        <Empty
          title="You haven't applied yet"
          action={
            <Link className="btn btn-primary" to="/candidate">
              Find a job
            </Link>
          }
        >
          Pick an open job and send a short message. You can follow every application from this page.
        </Empty>
      )}

      {applications.length > 0 && (
        <div className="postings">
          {applications.map((application) => {
            const job = resource.data?.jobs.get(application.jobId);
            return (
              <article key={application.id} className="posting">
                <div>
                  <h3>{job?.name ?? `Job #${application.jobId}`}</h3>
                  <p className="posting-meta">
                    {job?.category && <span>{job.category.name}</span>}
                    <span>Applied {formatDate(application.applicationDate)}</span>
                  </p>
                  {application.motivation && <p className="card-quote">“{application.motivation}”</p>}
                  <Tracker status={application.status} />
                </div>
                <div className="posting-side">
                  <StatusPill status={application.status} />
                  {isActive(application.status) && (
                    <button className="btn btn-quiet btn-sm" onClick={() => void withdraw(application, job)}>
                      Withdraw
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
