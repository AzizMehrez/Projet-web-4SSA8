import { useState } from 'react';
import { notificationsApi } from '../api/endpoints';
import { useAuth } from '../auth/AuthContext';
import { Icon } from '../components/Icon';
import { Empty, ErrorNotice } from '../components/Notice';
import { useToast } from '../components/Toast';
import { formatDateTime, timeAgo } from '../lib/format';
import { useResource } from '../lib/useResource';

const loadNotifications = async () => (await notificationsApi.list(100)).notifications;

export function NotificationsPage() {
  const resource = useResource(loadNotifications);
  const toast = useToast();
  const isAdmin = useAuth().user?.role === 'ADMIN';
  const [email, setEmail] = useState('');
  const [sending, setSending] = useState(false);

  const sendTest = async () => {
    setSending(true);
    try {
      await notificationsApi.sendTest(email.trim());
      toast(`Sent a test e-mail to ${email.trim()}`);
      setEmail('');
      await resource.reload();
    } catch (e) {
      toast(`Couldn't send the test e-mail: ${(e as Error).message}`, 'error');
    } finally {
      setSending(false);
    }
  };

  const list = resource.data ?? [];

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Notifications</h1>
          <p className="lede">
            E-mails sent to candidates when their application changes. They come from RabbitMQ events; without SMTP
            settings they are simulated and only logged here.
          </p>
        </div>
        <div className="toolbar">
          {isAdmin && (
            <form
              className="toolbar"
              onSubmit={(e) => {
                e.preventDefault();
                void sendTest();
              }}
            >
              <label className="visually-hidden" htmlFor="test-email">
                Send a test e-mail to
              </label>
              <input
                id="test-email"
                className="input"
                type="email"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <button className="btn" type="submit" disabled={sending}>
                <Icon name="mail" /> {sending ? 'Sending…' : 'Send test e-mail'}
              </button>
            </form>
          )}
          <button className="btn btn-quiet" onClick={() => void resource.reload()} disabled={resource.loading}>
            <Icon name="refresh" /> Refresh
          </button>
        </div>
      </header>

      {resource.error && <ErrorNotice error={resource.error} service="ms-notification" onRetry={resource.reload} />}
      {!resource.data && resource.loading && <p className="loading">Loading notifications…</p>}

      {resource.data && list.length === 0 && (
        <Empty title="No e-mails sent yet">
          Move an application to another column on the Pipeline page. The candidate is notified within a few
          seconds and the e-mail shows up here.
        </Empty>
      )}

      {list.length > 0 && (
        <div className="letters">
          {list.map((n) => (
            <details key={n.id} className="letter">
              <summary>
                <span className="letter-icon">
                  <Icon name="mail" />
                </span>
                <span>
                  <span className="letter-subject">{n.subject}</span>
                  <span className="letter-to">To {n.recipient}</span>
                </span>
                <span className="letter-when" title={formatDateTime(n.sent_at)}>
                  {timeAgo(n.sent_at)}
                  <br />
                  <span className="pill" style={{ ['--tone' as string]: n.status === 'FAILED' ? 'var(--danger)' : 'var(--ok)' }}>
                    {n.status.charAt(0) + n.status.slice(1).toLowerCase()}
                  </span>
                </span>
              </summary>
              <div className="letter-body">
                {n.error_message && <p className="muted">{n.error_message}</p>}
                <dl className="kv">
                  <dt>Template</dt>
                  <dd>{n.template_name}</dd>
                  <dt>Channel</dt>
                  <dd>{n.channel}</dd>
                  <dt>Sent</dt>
                  <dd>{formatDateTime(n.sent_at)}</dd>
                  <dt>Event</dt>
                  <dd>{n.event_id}</dd>
                  {Object.entries(n.payload ?? {}).map(([key, value]) => (
                    <PayloadRow key={key} k={key} v={value} />
                  ))}
                </dl>
              </div>
            </details>
          ))}
        </div>
      )}
    </>
  );
}

function PayloadRow({ k, v }: { k: string; v: unknown }) {
  return (
    <>
      <dt>{k}</dt>
      <dd>{typeof v === 'object' ? JSON.stringify(v) : String(v)}</dd>
    </>
  );
}
