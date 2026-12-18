import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError } from '../api/client';
import { candidatesApi } from '../api/endpoints';
import type { Candidate } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { ErrorNotice, InlineError } from '../components/Notice';
import { useToast } from '../components/Toast';
import { useResource } from '../lib/useResource';

const loadProfile = () =>
  candidatesApi.me().catch((e: ApiError) => {
    if (e.status === 404) return null;
    throw e;
  });

export function ProfilePage() {
  const { user } = useAuth();
  const profile = useResource<Candidate | null>(loadProfile);
  const toast = useToast();
  const navigate = useNavigate();
  const [firstname, setFirstname] = useState('');
  const [lastname, setLastname] = useState('');
  const [street, setStreet] = useState('');
  const [houseNumber, setHouseNumber] = useState('');
  const [zipCode, setZipCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  // Prefill from the saved profile, or from the account for a first visit.
  useEffect(() => {
    if (profile.data === undefined) return;
    const p = profile.data;
    setFirstname(p?.firstname ?? user?.firstName ?? '');
    setLastname(p?.lastname ?? user?.lastName ?? '');
    setStreet(p?.address?.street ?? '');
    setHouseNumber(p?.address?.houseNumber ?? '');
    setZipCode(p?.address?.zipCode ?? '');
  }, [profile.data, user]);

  const isNew = profile.data === null;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const address = [street, houseNumber, zipCode].map((v) => v.trim());
    if (address.some(Boolean) && !address.every(Boolean)) {
      setError('Fill in the street, number and ZIP code, or leave all three empty.');
      return;
    }
    setBusy(true);
    setError(undefined);
    try {
      const saved = await candidatesApi.saveMe({
        firstname: firstname.trim(),
        lastname: lastname.trim(),
        email: user?.email ?? '',
        address: address.every(Boolean) ? { street: address[0], houseNumber: address[1], zipCode: address[2] } : null,
      });
      profile.setData(() => saved);
      toast('Profile saved');
      if (isNew) navigate('/candidate');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <header className="page-head">
        <div>
          <h1>My profile</h1>
          <p className="lede">
            {isNew
              ? 'Tell recruiters who you are. You need a profile before you can apply.'
              : 'Recruiters see these details with each of your applications.'}
          </p>
        </div>
      </header>

      {profile.error && <ErrorNotice error={profile.error} service="ms-candidate" onRetry={profile.reload} />}
      {profile.data === undefined && profile.loading && <p className="loading">Loading your profile…</p>}

      {profile.data !== undefined && (
        <form className="sheet profile-form" onSubmit={submit}>
          <InlineError message={error} />
          <div className="form-grid">
            <label className="field">
              <span>First name</span>
              <input className="input" required maxLength={50} value={firstname} onChange={(e) => setFirstname(e.target.value)} />
            </label>
            <label className="field">
              <span>Last name</span>
              <input className="input" required maxLength={50} value={lastname} onChange={(e) => setLastname(e.target.value)} />
            </label>
          </div>
          <label className="field">
            <span>E-mail</span>
            <input className="input" value={user?.email ?? ''} readOnly aria-describedby="email-hint" />
            <small id="email-hint">This is your sign-in address. Recruiters' e-mails go here.</small>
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
          <div className="toolbar">
            <button className="btn btn-primary" type="submit" disabled={busy}>
              {busy ? 'Saving…' : isNew ? 'Create my profile' : 'Save profile'}
            </button>
          </div>
        </form>
      )}
    </>
  );
}
