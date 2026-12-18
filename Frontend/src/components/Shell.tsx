import { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { ROLE_LABEL, type Role } from '../auth/roles';
import { Icon, type IconName } from './Icon';

interface NavItem {
  to: string;
  label: string;
  icon: IconName;
}

const DESK: NavItem[] = [
  { to: '/desk', label: 'Pipeline', icon: 'board' },
  { to: '/desk/jobs', label: 'Jobs', icon: 'briefcase' },
  { to: '/desk/candidates', label: 'Candidates', icon: 'people' },
  { to: '/desk/interviews', label: 'Interviews', icon: 'calendar' },
  { to: '/desk/notifications', label: 'Notifications', icon: 'mail' },
];

const NAV: Record<Role | 'VISITOR', NavItem[]> = {
  VISITOR: [{ to: '/', label: 'Open jobs', icon: 'briefcase' }],
  CANDIDATE: [
    { to: '/candidate', label: 'Find a job', icon: 'search' },
    { to: '/candidate/applications', label: 'My applications', icon: 'board' },
    { to: '/candidate/profile', label: 'My profile', icon: 'people' },
  ],
  RECRUITER: DESK,
  ADMIN: [...DESK, { to: '/admin/system', label: 'System', icon: 'pulse' }],
};

const SUBTITLE: Record<Role | 'VISITOR', string> = {
  VISITOR: 'Job board',
  CANDIDATE: 'Candidate space',
  RECRUITER: 'Recruiter desk',
  ADMIN: 'Administration',
};

/** Polls the gateway health so recruiters always see whether the platform is reachable. */
function useGatewayStatus(enabled: boolean): 'up' | 'down' | 'checking' {
  const [state, setState] = useState<'up' | 'down' | 'checking'>('checking');
  useEffect(() => {
    if (!enabled) return;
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
  }, [enabled]);
  return state;
}

export function Shell() {
  const { status, user, login, register, logout } = useAuth();
  const role = user?.role ?? 'VISITOR';
  const onDesk = role === 'RECRUITER' || role === 'ADMIN';
  const gateway = useGatewayStatus(onDesk);
  const tone = gateway === 'up' ? 'var(--ok)' : gateway === 'down' ? 'var(--danger)' : 'var(--rule-strong)';
  const gatewayText = gateway === 'up' ? 'Gateway online' : gateway === 'down' ? 'Gateway offline' : 'Checking gateway…';
  const home = NAV[role][0].to;

  return (
    <div className="shell">
      <aside className="sidebar">
        <NavLink to={home} className="brand" aria-label={`JobBoard, ${SUBTITLE[role]}`}>
          <svg className="brand-logo" viewBox="0 0 32 32" aria-hidden="true">
            <rect width="32" height="32" rx="6" fill="#1C2A35" />
            <rect x="7" y="17" width="18" height="6" rx="1" fill="#F3D64B" />
            <path d="M9 9h14M9 13h10" stroke="#EDF1EA" strokeWidth="2.4" strokeLinecap="round" />
          </svg>
          <span className="brand-name">
            JobBoard
            <span className="brand-sub">{SUBTITLE[role]}</span>
          </span>
        </NavLink>
        <nav className="nav" aria-label="Main">
          {NAV[role].map((item) => (
            <NavLink key={item.to} to={item.to} end={item.to === home}>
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
          {onDesk && (
            <NavLink to={role === 'ADMIN' ? '/admin/system' : '/desk'} className="gateway-status">
              <span className="dot" style={{ ['--tone' as string]: tone }} />
              {gatewayText}
            </NavLink>
          )}
          {user ? (
            <div className="user">
              <span className="avatar" aria-hidden="true">
                {(user.firstName[0] ?? user.email[0] ?? '?').toUpperCase()}
                {(user.lastName[0] ?? '').toUpperCase()}
              </span>
              <span className="user-text">
                <strong>{user.name}</strong>
                <small>{user.role ? ROLE_LABEL[user.role] : 'No role assigned'}</small>
              </span>
              <button type="button" className="btn btn-quiet btn-sm" onClick={logout}>
                Sign out
              </button>
            </div>
          ) : (
            <div className="sign-in">
              <button type="button" className="btn btn-primary" onClick={() => login()} disabled={status !== 'ready'}>
                Sign in
              </button>
              <button type="button" className="btn btn-quiet" onClick={register} disabled={status !== 'ready'}>
                Create an account
              </button>
              {status === 'unavailable' && <small className="muted">Sign-in is offline: start Keycloak (port 8180).</small>}
            </div>
          )}
        </div>
      </aside>
      <main className="main" id="main">
        <Outlet />
      </main>
    </div>
  );
}
