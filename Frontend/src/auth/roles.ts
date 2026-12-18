export type Role = 'ADMIN' | 'RECRUITER' | 'CANDIDATE';

export interface User {
  email: string;
  firstName: string;
  lastName: string;
  name: string;
  roles: Role[];
  /** The role that decides the home page and navigation: ADMIN, then RECRUITER, then CANDIDATE. */
  role: Role | null;
}

const PRIORITY: Role[] = ['ADMIN', 'RECRUITER', 'CANDIDATE'];

export const ROLE_LABEL: Record<Role, string> = {
  ADMIN: 'Administrator',
  RECRUITER: 'Recruiter',
  CANDIDATE: 'Candidate',
};

/** Builds the user from the Keycloak access token claims. */
export function userFromToken(claims: Record<string, unknown>): User {
  const realmRoles = (claims.realm_access as { roles?: unknown[] } | undefined)?.roles ?? [];
  const roles = PRIORITY.filter((role) => realmRoles.map(String).includes(role));
  const email = String(claims.email ?? claims.preferred_username ?? '');
  const firstName = String(claims.given_name ?? '');
  const lastName = String(claims.family_name ?? '');
  return {
    email,
    firstName,
    lastName,
    name: String(claims.name ?? (`${firstName} ${lastName}`.trim() || email)),
    roles,
    role: roles[0] ?? null,
  };
}

/** Where each role starts after signing in. */
export function homeFor(user: User | null): string {
  if (!user?.role) return '/';
  return user.role === 'CANDIDATE' ? '/candidate' : '/desk';
}

export function hasAnyRole(user: User | null, roles: Role[]): boolean {
  return !!user && user.roles.some((role) => roles.includes(role));
}
