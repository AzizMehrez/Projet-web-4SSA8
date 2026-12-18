import { useEffect, useState } from 'react';
import { Icon } from '../components/Icon';

interface ServiceInfo {
  name: string;
  title: string;
  port: number;
  role: string;
}

const SERVICES: ServiceInfo[] = [
  { name: 'api-gateway', title: 'API Gateway', port: 8080, role: 'Single entry point. Routes /api/** and applies circuit breakers.' },
  { name: 'eureka-server', title: 'Eureka', port: 8761, role: 'Service registry. Every service registers here.' },
  { name: 'config-server', title: 'Config Server', port: 8888, role: 'Serves shared configuration from config-repo.' },
  { name: 'ms-candidate', title: 'Candidates', port: 8081, role: 'Spring Boot. Candidates and their addresses.' },
  { name: 'ms-job', title: 'Jobs', port: 8082, role: 'Spring Boot. Jobs and categories.' },
  { name: 'ms-application', title: 'Applications', port: 8083, role: 'Spring Boot. Applications, Feign checks, outbox to RabbitMQ.' },
  { name: 'ms-interview', title: 'Interviews', port: 8084, role: 'Node.js and MongoDB. Interview slots.' },
  { name: 'ms-notification', title: 'Notifications', port: 8085, role: 'FastAPI. Consumes events and sends e-mails.' },
];

interface Health {
  state: 'up' | 'down' | 'unreachable' | 'checking';
  latency?: number;
  detail?: string;
}

async function probe(name: string): Promise<Health> {
  const started = performance.now();
  try {
    const res = await fetch(`/svc/health/${name}`, { cache: 'no-store' });
    const latency = Math.round(performance.now() - started);
    const body = await res.json().catch(() => null);
    if (body?.status === 'UP') return { state: 'up', latency };
    if (res.status === 502 || res.status === 504 || body === null) return { state: 'unreachable' };
    const mongo = body?.mongo === 'disconnected' ? 'MongoDB is not connected.' : undefined;
    return { state: 'down', latency, detail: mongo };
  } catch {
    return { state: 'unreachable' };
  }
}

interface Instance {
  app: string;
  instanceId: string;
  status: string;
  homePageUrl: string;
}

async function loadRegistry(): Promise<Instance[]> {
  const res = await fetch('/svc/eureka', { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`Eureka answered ${res.status}`);
  const body = await res.json();
  const apps = body?.applications?.application ?? [];
  return (Array.isArray(apps) ? apps : [apps]).flatMap((app: { instance: Instance | Instance[] }) =>
    Array.isArray(app.instance) ? app.instance : [app.instance],
  );
}

const TONE: Record<Health['state'], string> = {
  up: 'var(--ok)',
  down: 'var(--danger)',
  unreachable: 'var(--rule-strong)',
  checking: 'var(--rule-strong)',
};
const LABEL: Record<Health['state'], string> = { up: 'Up', down: 'Down', unreachable: 'Not running', checking: 'Checking…' };

export function SystemPage() {
  const [health, setHealth] = useState<Record<string, Health>>({});
  const [registry, setRegistry] = useState<Instance[]>();
  const [registryError, setRegistryError] = useState<string>();
  const [checkedAt, setCheckedAt] = useState<Date>();

  const refresh = async () => {
    const results = await Promise.all(SERVICES.map(async (s) => [s.name, await probe(s.name)] as const));
    setHealth(Object.fromEntries(results));
    setCheckedAt(new Date());
    try {
      setRegistry(await loadRegistry());
      setRegistryError(undefined);
    } catch (e) {
      setRegistryError((e as Error).message);
    }
  };

  useEffect(() => {
    void refresh();
    const timer = setInterval(refresh, 10000);
    return () => clearInterval(timer);
  }, []);

  const up = Object.values(health).filter((h) => h.state === 'up').length;

  return (
    <>
      <header className="page-head">
        <div>
          <h1>System</h1>
          <p className="lede">
            {checkedAt
              ? `${up} of ${SERVICES.length} services answer their health check. Checked again every 10 seconds.`
              : 'Checking every service…'}
          </p>
        </div>
        <div className="toolbar">
          <button className="btn btn-quiet" onClick={() => void refresh()}>
            <Icon name="refresh" /> Check now
          </button>
        </div>
      </header>

      <div className="services">
        {SERVICES.map((s) => {
          const h = health[s.name] ?? { state: 'checking' };
          return (
            <article key={s.name} className="service" style={{ ['--tone' as string]: TONE[h.state] }}>
              <h3>
                {s.title}
                <span className="state">{LABEL[h.state]}</span>
              </h3>
              <p>{s.role}</p>
              <p className="muted">
                {s.name} on port {s.port}
                {h.latency !== undefined && `, ${h.latency} ms`}
              </p>
              {h.detail && <p>{h.detail}</p>}
            </article>
          );
        })}
      </div>

      <h2>Registered in Eureka</h2>
      {registryError && <p className="muted">The registry is unavailable: {registryError}. Start eureka-server on port 8761.</p>}
      {registry && registry.length === 0 && <p className="muted">No service has registered yet.</p>}
      {registry && registry.length > 0 && (
        <div className="sheet">
          <table className="table">
            <thead>
              <tr>
                <th>Application</th>
                <th>Instance</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {registry.map((i) => (
                <tr key={i.instanceId}>
                  <td>{i.app}</td>
                  <td className="muted">{i.instanceId}</td>
                  <td>
                    <span className="pill" style={{ ['--tone' as string]: i.status === 'UP' ? 'var(--ok)' : 'var(--danger)' }}>
                      {i.status === 'UP' ? 'Up' : i.status.charAt(0) + i.status.slice(1).toLowerCase()}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
