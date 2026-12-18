import { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { Icon, type IconName } from './Icon';

const NAV: { to: string; label: string; icon: IconName }[] = [
  { to: '/', label: 'Pipeline', icon: 'board' },
  { to: '/jobs', label: 'Jobs', icon: 'briefcase' },
  { to: '/candidates', label: 'Candidates', icon: 'people' },
  { to: '/interviews', label: 'Interviews', icon: 'calendar' },
  { to: '/notifications', label: 'Notifications', icon: 'mail' },
  { to: '/system', label: 'System', icon: 'pulse' },
];

/** Polls the gateway health so the sidebar always says whether the platform is reachable. */
function useGatewayStatus(): 'up' | 'down' | 'checking' {
  const [state, setState] = useState<'up' | 'down' | 'checking'>('checking');
  useEffect(() => {
    let alive = true;
    const check = async () => {
      try {
        const res = await fetch('/svc/health/api-gateway');
        const body = res.ok ? await res.json() : null;
        if (alive) setState(body?.status === 'UP' ? 'up' : 'down');
      } catch {
        if (alive) setState('down');
      }
    };
    void check();
    const timer = setInterval(check, 15000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);
  return state;
}

export function Shell() {
  const gateway = useGatewayStatus();
  const tone = gateway === 'up' ? 'var(--ok)' : gateway === 'down' ? 'var(--danger)' : 'var(--rule-strong)';
  const text = gateway === 'up' ? 'Gateway online' : gateway === 'down' ? 'Gateway offline' : 'Checking gateway…';

  return (
    <div className="shell">
      <aside className="sidebar">
        <NavLink to="/" className="brand" aria-label="JobBoard, recruiter desk">
          <svg className="brand-logo" viewBox="0 0 32 32" aria-hidden="true">
            <rect width="32" height="32" rx="6" fill="#1C2A35" />
            <rect x="7" y="17" width="18" height="6" rx="1" fill="#F3D64B" />
            <path d="M9 9h14M9 13h10" stroke="#EDF1EA" strokeWidth="2.4" strokeLinecap="round" />
          </svg>
          <span className="brand-name">
            JobBoard
            <span className="brand-sub">Recruiter desk</span>
          </span>
        </NavLink>
        <nav className="nav" aria-label="Main">
          {NAV.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.to === '/'}>
              {({ isActive }) => (
                <>
                  <Icon name={item.icon} />
                  <span className={isActive ? 'mark' : undefined}>{item.label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-foot">
          <NavLink to="/system">
            <span className="dot" style={{ ['--tone' as string]: tone }} />
            {text}
          </NavLink>
        </div>
      </aside>
      <main className="main" id="main">
        <Outlet />
      </main>
    </div>
  );
}
