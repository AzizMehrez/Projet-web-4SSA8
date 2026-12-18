import { useMemo, useState } from 'react';
import { ApiError } from '../api/client';
import { applicationsApi, candidatesApi } from '../api/endpoints';
import type { Application, Candidate, CandidateInput } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { Drawer } from '../components/Drawer';
import { Icon } from '../components/Icon';
import { Empty, ErrorNotice, InlineError, StatusPill } from '../components/Notice';
import { useToast } from '../components/Toast';
import { fullName, initials } from '../lib/format';
import { useResource } from '../lib/useResource';

const loadCandidates = async () => {
  const [candidates, applications] = await Promise.all([
    candidatesApi.list(),
    applicationsApi.list().catch(() => [] as Application[]),
  ]);
  return { candidates, applications };
};

export function CandidatesPage() {
  const resource = useResource(loadCandidates);
  const toast = useToast();
  const isAdmin = useAuth().user?.role === 'ADMIN';
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Candidate | 'new'>();

  const latest = useMemo(() => {
    const map = new Map<number, Application>();
    for (const a of resource.data?.applications ?? []) {
      const current = map.get(a.candidateId);
      if (!current || a.applicationDate > current.applicationDate || (a.applicationDate === current.applicationDate && a.id > current.id)) {
        map.set(a.candidateId, a);
      }
    }
    return map;
  }, [resource.data]);
  const applicationCount = (id: number) => resource.data?.applications.filter((a) => a.candidateId === id).length ?? 0;

  const needle = query.trim().toLowerCase();
  const shown = (resource.data?.candidates ?? [])
    .filter((c) => !needle || `${fullName(c)} ${c.email}`.toLowerCase().includes(needle))
    .sort((a, b) => a.lastname.localeCompare(b.lastname));

  const remove = async (candidate: Candidate) => {
    if (!confirm(`Delete ${fullName(candidate)}? Their applications stay in the application service.`)) return;
    try {
      await candidatesApi.remove(candidate.id);
      resource.setData((d) => d && { ...d, candidates: d.candidates.filter((c) => c.id !== candidate.id) });
      toast(`Deleted ${fullName(candidate)}`);
    } catch (e) {
      toast(`Couldn't delete ${fullName(candidate)}: ${(e as Error).message}`, 'error');
    }
  };

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Candidates</h1>
          <p className="lede">People who can apply to your jobs. E-mail addresses must be unique.</p>
        </div>
        <div className="toolbar">
          <label className="search">
            <Icon name="search" />
            <span className="visually-hidden">Search candidates</span>
            <input
              className="input"
              type="search"
              placeholder="Search by name or e-mail"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <button className="btn btn-primary" onClick={() => setEditing('new')} disabled={!resource.data}>
            <Icon name="plus" /> New candidate
          </button>
        </div>
      </header>

      {resource.error && <ErrorNotice error={resource.error} service="ms-candidate" onRetry={resource.reload} />}
      {!resource.data && resource.loading && <p className="loading">Loading candidates…</p>}

      {resource.data && shown.length === 0 && (
        <Empty
          title={needle ? 'No one matches that search' : 'No candidates yet'}
          action={
            !needle && (
              <button className="btn btn-primary" onClick={() => setEditing('new')}>
                New candidate
              </button>
            )
          }
        >
          {needle ? 'Try part of a first name, last name or e-mail address.' : 'Add a candidate to start receiving applications.'}
        </Empty>
      )}

      {shown.length > 0 && (
        <div className="sheet">
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th className="hide-sm">Address</th>
                <th className="num hide-sm">Applications</th>
                <th>Latest status</th>
                <th>
                  <span className="visually-hidden">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.map((c) => {
                const last = latest.get(c.id);
                return (
                  <tr key={c.id}>
                    <td>
                      <div className="person">
                        <span className="avatar" aria-hidden="true">
                          {initials(c)}
                        </span>
                        <div>
                          {fullName(c)}
                          <small>{c.email}</small>
                        </div>
                      </div>
                    </td>
                    <td className="muted hide-sm">
                      {c.address ? `${c.address.houseNumber} ${c.address.street}, ${c.address.zipCode}` : 'Not given'}
                    </td>
                    <td className="num hide-sm">{applicationCount(c.id)}</td>
                    <td>{last ? <StatusPill status={last.status} /> : <span className="muted">None</span>}</td>
                    <td className="actions">
                      <button className="btn btn-quiet btn-sm" onClick={() => setEditing(c)}>
                        <Icon name="edit" /> Edit
                      </button>
                      {isAdmin && (
                        <button className="btn btn-quiet btn-sm" onClick={() => void remove(c)}>
                          <Icon name="trash" /> Delete
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <CandidateDrawer
          candidate={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(undefined)}
          onSaved={(saved, isNew) => {
            resource.setData(
              (d) =>
                d && {
                  ...d,
                  candidates: isNew ? [...d.candidates, saved] : d.candidates.map((c) => (c.id === saved.id ? saved : c)),
                },
            );
            setEditing(undefined);
            toast(isNew ? `Added ${fullName(saved)}` : `Saved ${fullName(saved)}`);
          }}
        />
      )}
    </>
  );
}

function CandidateDrawer({
  candidate,
  onClose,
  onSaved,
}: {
  candidate?: Candidate;
  onClose: () => void;
  onSaved: (candidate: Candidate, isNew: boolean) => void;
}) {
  const [firstname, setFirstname] = useState(candidate?.firstname ?? '');
  const [lastname, setLastname] = useState(candidate?.lastname ?? '');
  const [email, setEmail] = useState(candidate?.email ?? '');
  const [street, setStreet] = useState(candidate?.address?.street ?? '');
  const [houseNumber, setHouseNumber] = useState(candidate?.address?.houseNumber ?? '');
  const [zipCode, setZipCode] = useState(candidate?.address?.zipCode ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const submit = async () => {
    const hasAddress = [street, houseNumber, zipCode].some((v) => v.trim());
    if (hasAddress && ![street, houseNumber, zipCode].every((v) => v.trim())) {
      setError('Fill in the street, number and ZIP code, or leave all three empty.');
      return;
    }
    const input: CandidateInput = {
      firstname: firstname.trim(),
      lastname: lastname.trim(),
      email: email.trim(),
      address: hasAddress ? { street: street.trim(), houseNumber: houseNumber.trim(), zipCode: zipCode.trim() } : null,
    };
    setBusy(true);
    setError(undefined);
    try {
      const saved = candidate ? await candidatesApi.update(candidate.id, input) : await candidatesApi.create(input);
      onSaved(saved, !candidate);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Drawer
      title={candidate ? `Edit ${fullName(candidate)}` : 'New candidate'}
      onClose={onClose}
      onSubmit={submit}
      submitLabel={candidate ? 'Save candidate' : 'Add candidate'}
      busy={busy}
    >
      <InlineError message={error} />
      <div className="form-grid">
        <label className="field">
          <span>First name</span>
          <input className="input" required maxLength={100} value={firstname} onChange={(e) => setFirstname(e.target.value)} />
        </label>
        <label className="field">
          <span>Last name</span>
          <input className="input" required maxLength={100} value={lastname} onChange={(e) => setLastname(e.target.value)} />
        </label>
      </div>
      <label className="field">
        <span>E-mail</span>
        <input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <fieldset>
        <legend>Address (optional)</legend>
        <div className="form-row">
          <label className="field">
            <span>Number</span>
            <input className="input" value={houseNumber} onChange={(e) => setHouseNumber(e.target.value)} />
          </label>
          <label className="field">
            <span>Street</span>
            <input className="input" value={street} onChange={(e) => setStreet(e.target.value)} />
          </label>
          <label className="field">
            <span>ZIP code</span>
            <input className="input" value={zipCode} onChange={(e) => setZipCode(e.target.value)} />
          </label>
        </div>
      </fieldset>
    </Drawer>
  );
}
