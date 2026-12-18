import { useMemo, useState } from 'react';
import { ApiError } from '../api/client';
import { applicationsApi, categoriesApi, jobsApi } from '../api/endpoints';
import type { Application, Category, Job, JobInput } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { Drawer } from '../components/Drawer';
import { Icon } from '../components/Icon';
import { Empty, ErrorNotice, InlineError } from '../components/Notice';
import { useToast } from '../components/Toast';
import { formatDate, todayIso } from '../lib/format';
import { useResource } from '../lib/useResource';

interface JobsData {
  jobs: Job[];
  categories: Category[];
  applications: Application[];
}

const loadJobs = async (): Promise<JobsData> => {
  const [jobs, categories, applications] = await Promise.all([
    jobsApi.list(),
    categoriesApi.list(),
    // Application counts are a bonus: the page still works if ms-application is down.
    applicationsApi.list().catch(() => [] as Application[]),
  ]);
  return { jobs, categories, applications };
};

export function JobsPage() {
  const resource = useResource(loadJobs);
  const toast = useToast();
  const isAdmin = useAuth().user?.role === 'ADMIN';
  const [category, setCategory] = useState<number | 'all'>('all');
  const [editing, setEditing] = useState<Job | 'new'>();
  const [newCategory, setNewCategory] = useState('');

  const data = resource.data;
  const counts = useMemo(() => {
    const map = new Map<number, number>();
    data?.applications.forEach((a) => map.set(a.jobId, (map.get(a.jobId) ?? 0) + 1));
    return map;
  }, [data]);
  const shown = (data?.jobs ?? [])
    .filter((j) => category === 'all' || j.category?.id === category)
    .sort((a, b) => Number(b.available) - Number(a.available) || b.date.localeCompare(a.date));

  const replaceJob = (job: Job) =>
    resource.setData((d) => d && { ...d, jobs: d.jobs.some((j) => j.id === job.id) ? d.jobs.map((j) => (j.id === job.id ? job : j)) : [...d.jobs, job] });

  const toggle = async (job: Job) => {
    try {
      replaceJob(await jobsApi.setAvailability(job.id, !job.available));
      toast(job.available ? `Closed ${job.name}` : `Reopened ${job.name}`);
    } catch (e) {
      toast(`Couldn't change ${job.name}: ${(e as Error).message}`, 'error');
    }
  };

  const remove = async (job: Job) => {
    if (!confirm(`Delete the job "${job.name}"? This can't be undone.`)) return;
    try {
      await jobsApi.remove(job.id);
      resource.setData((d) => d && { ...d, jobs: d.jobs.filter((j) => j.id !== job.id) });
      toast(`Deleted ${job.name}`);
    } catch (e) {
      toast(`Couldn't delete ${job.name}: ${(e as Error).message}`, 'error');
    }
  };

  const addCategory = async () => {
    const name = newCategory.trim();
    if (!name) return;
    try {
      const created = await categoriesApi.create(name, '');
      resource.setData((d) => d && { ...d, categories: [...d.categories, created] });
      setNewCategory('');
      toast(`Added the ${created.name} category`);
    } catch (e) {
      toast(`Couldn't add the category: ${(e as Error).message}`, 'error');
    }
  };

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Jobs</h1>
          <p className="lede">Open postings accept applications. Close a job to stop new ones without losing its history.</p>
        </div>
        <div className="toolbar">
          <button className="btn btn-primary" onClick={() => setEditing('new')} disabled={!data}>
            <Icon name="plus" /> New job
          </button>
        </div>
      </header>

      {resource.error && <ErrorNotice error={resource.error} service="ms-job" onRetry={resource.reload} />}
      {!data && resource.loading && <p className="loading">Loading jobs…</p>}

      {data && (
        <div className="jobs-layout">
          <aside className="categories" aria-label="Categories">
            <h2>Categories</h2>
            <button className="category-btn" aria-pressed={category === 'all'} onClick={() => setCategory('all')}>
              <span>All jobs</span>
              <span>{data.jobs.length}</span>
            </button>
            {data.categories.map((c) => (
              <button key={c.id} className="category-btn" aria-pressed={category === c.id} onClick={() => setCategory(c.id)}>
                <span>{c.name}</span>
                <span>{data.jobs.filter((j) => j.category?.id === c.id).length}</span>
              </button>
            ))}
            <form
              className="category-add"
              onSubmit={(e) => {
                e.preventDefault();
                void addCategory();
              }}
            >
              <label className="visually-hidden" htmlFor="new-category">
                New category name
              </label>
              <input
                id="new-category"
                className="input"
                placeholder="New category"
                value={newCategory}
                maxLength={100}
                onChange={(e) => setNewCategory(e.target.value)}
              />
              <button className="btn" type="submit" disabled={!newCategory.trim()}>
                Add
              </button>
            </form>
          </aside>

          <div className="postings">
            {shown.length === 0 && (
              <Empty
                title={data.categories.length === 0 ? 'Start with a category' : 'No jobs here yet'}
                action={
                  data.categories.length > 0 && (
                    <button className="btn btn-primary" onClick={() => setEditing('new')}>
                      New job
                    </button>
                  )
                }
              >
                {data.categories.length === 0
                  ? 'Every job belongs to a category. Add one on the left, then post your first job.'
                  : 'Post a job and it will appear here, ready for applications.'}
              </Empty>
            )}
            {shown.map((job) => (
              <article key={job.id} className={`posting${job.available ? '' : ' is-closed'}`}>
                <div>
                  <h3>{job.name}</h3>
                  <p className="posting-meta">
                    <span>{job.category?.name}</span>
                    <span>Posted {formatDate(job.date)}</span>
                    <span>{job.available ? 'Open' : 'Closed'}</span>
                  </p>
                  {job.description && <p>{job.description}</p>}
                </div>
                <div className="posting-side">
                  <p className="posting-count">
                    {counts.get(job.id) ?? 0}
                    <small>{counts.get(job.id) === 1 ? 'application' : 'applications'}</small>
                  </p>
                  <button
                    type="button"
                    role="switch"
                    className="switch"
                    aria-checked={job.available}
                    onClick={() => void toggle(job)}
                  >
                    <span className="switch-track" />
                    {job.available ? 'Open' : 'Closed'}
                  </button>
                  <div className="toolbar">
                    <button className="btn btn-quiet btn-sm" onClick={() => setEditing(job)}>
                      <Icon name="edit" /> Edit
                    </button>
                    {isAdmin && (
                      <button className="btn btn-quiet btn-sm" onClick={() => void remove(job)}>
                        <Icon name="trash" /> Delete
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {editing && data && (
        <JobDrawer
          job={editing === 'new' ? undefined : editing}
          categories={data.categories}
          defaultCategory={category === 'all' ? undefined : category}
          onClose={() => setEditing(undefined)}
          onSaved={(job, isNew) => {
            replaceJob(job);
            setEditing(undefined);
            toast(isNew ? `Posted ${job.name}` : `Saved ${job.name}`);
          }}
        />
      )}
    </>
  );
}

function JobDrawer({
  job,
  categories,
  defaultCategory,
  onClose,
  onSaved,
}: {
  job?: Job;
  categories: Category[];
  defaultCategory?: number;
  onClose: () => void;
  onSaved: (job: Job, isNew: boolean) => void;
}) {
  const [form, setForm] = useState<JobInput>({
    name: job?.name ?? '',
    description: job?.description ?? '',
    available: job?.available ?? true,
    date: job?.date ?? todayIso(),
    categoryId: job?.category?.id ?? defaultCategory ?? categories[0]?.id ?? 0,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const set = <K extends keyof JobInput>(key: K, value: JobInput[K]) => setForm((f) => ({ ...f, [key]: value }));

  const submit = async () => {
    if (!form.categoryId) {
      setError('Add a category first: every job needs one.');
      return;
    }
    setBusy(true);
    setError(undefined);
    try {
      const saved = job ? await jobsApi.update(job.id, form) : await jobsApi.create(form);
      onSaved(saved, !job);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Drawer
      title={job ? `Edit ${job.name}` : 'New job'}
      onClose={onClose}
      onSubmit={submit}
      submitLabel={job ? 'Save job' : 'Post job'}
      busy={busy}
    >
      <InlineError message={error} />
      <label className="field">
        <span>Title</span>
        <input className="input" required maxLength={150} value={form.name} onChange={(e) => set('name', e.target.value)} />
      </label>
      <div className="form-grid">
        <label className="field">
          <span>Category</span>
          <select className="select" value={form.categoryId} onChange={(e) => set('categoryId', Number(e.target.value))}>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Posting date</span>
          <input className="input" type="date" required value={form.date} onChange={(e) => set('date', e.target.value)} />
        </label>
      </div>
      <label className="field">
        <span>Description</span>
        <textarea
          className="textarea"
          rows={6}
          maxLength={2000}
          value={form.description}
          onChange={(e) => set('description', e.target.value)}
        />
      </label>
      <label className="check">
        <input type="checkbox" checked={form.available} onChange={(e) => set('available', e.target.checked)} />
        Open for applications
      </label>
    </Drawer>
  );
}
