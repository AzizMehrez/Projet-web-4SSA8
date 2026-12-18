import { useEffect, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Empty } from '../components/Notice';
import { useAuth } from './AuthContext';
import { hasAnyRole, homeFor, ROLE_LABEL, type Role } from './roles';

/** Shows its children only to signed-in users with one of the roles; sends visitors to the sign-in page. */
export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { status, user, login } = useAuth();
  const location = useLocation();
  const needsLogin = status === 'ready' && !user;

  useEffect(() => {
    if (needsLogin) login(location.pathname);
  }, [needsLogin, login, location.pathname]);

  if (status === 'loading' || needsLogin) return <p className="loading">Checking your session…</p>;
  if (status === 'unavailable') {
    return (
      <Empty title="Sign-in is unavailable">
        Keycloak doesn't answer on port 8180. Start it with <code>docker compose up -d keycloak</code> in the
        Backend folder, then reload this page.
      </Empty>
    );
  }
  if (!hasAnyRole(user, roles)) {
    return (
      <Empty
        title="This page isn't for your account"
        action={
          <Link className="btn btn-primary" to={homeFor(user)}>
            Go to my space
          </Link>
        }
      >
        It needs the {roles.map((r) => ROLE_LABEL[r].toLowerCase()).join(' or ')} role. You are signed in as{' '}
        {user?.email}
        {user?.role ? ` (${ROLE_LABEL[user.role].toLowerCase()})` : ''}.
      </Empty>
    );
  }
  return <>{children}</>;
}
