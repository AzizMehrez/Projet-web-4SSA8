import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { request, setTokenProvider } from '../api/client';
import { AuthContext, type Auth } from '../auth/AuthContext';
import { RequireRole } from '../auth/RequireRole';
import { homeFor, userFromToken } from '../auth/roles';
import { Shell } from '../components/Shell';

const token = (roles: string[]) => ({
  email: 'rania@jobboard.local',
  given_name: 'Rania',
  family_name: 'Recruiter',
  name: 'Rania Recruiter',
  realm_access: { roles: ['offline_access', ...roles] },
});

const auth = (roles: string[] | null, overrides: Partial<Auth> = {}): Auth => ({
  status: 'ready',
  user: roles ? userFromToken(token(roles)) : null,
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
  ...overrides,
});

const future = { v7_startTransition: true, v7_relativeSplatPath: true };

afterEach(() => {
  vi.restoreAllMocks();
  setTokenProvider(async () => undefined);
});

describe('userFromToken', () => {
  it('keeps the known realm roles and picks the strongest one', () => {
    const user = userFromToken(token(['CANDIDATE', 'ADMIN']));
    expect(user.roles).toEqual(['ADMIN', 'CANDIDATE']);
    expect(user.role).toBe('ADMIN');
    expect(user.name).toBe('Rania Recruiter');
  });

  it('sends each role to its own space', () => {
    expect(homeFor(userFromToken(token(['CANDIDATE'])))).toBe('/candidate');
    expect(homeFor(userFromToken(token(['RECRUITER'])))).toBe('/desk');
    expect(homeFor(userFromToken(token(['ADMIN'])))).toBe('/desk');
    expect(homeFor(null)).toBe('/');
  });
});

describe('RequireRole', () => {
  const renderGuard = (value: Auth) =>
    render(
      <AuthContext.Provider value={value}>
        <MemoryRouter initialEntries={['/desk']} future={future}>
          <RequireRole roles={['RECRUITER', 'ADMIN']}>
            <p>Pipeline content</p>
          </RequireRole>
        </MemoryRouter>
      </AuthContext.Provider>,
    );

  it('shows the page to an allowed role', () => {
    renderGuard(auth(['RECRUITER']));
    expect(screen.getByText('Pipeline content')).toBeInTheDocument();
  });

  it('refuses another role and points to its own space', () => {
    renderGuard(auth(['CANDIDATE']));
    expect(screen.queryByText('Pipeline content')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: "This page isn't for your account" })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to my space' })).toHaveAttribute('href', '/candidate');
  });

  it('sends visitors to the sign-in page, back to where they were going', () => {
    const value = auth(null);
    renderGuard(value);
    expect(value.login).toHaveBeenCalledWith('/desk');
    expect(screen.queryByText('Pipeline content')).not.toBeInTheDocument();
  });

  it('explains how to start Keycloak when it is down', () => {
    renderGuard(auth(null, { status: 'unavailable' }));
    expect(screen.getByRole('heading', { name: 'Sign-in is unavailable' })).toBeInTheDocument();
  });
});

describe('Shell navigation', () => {
  const navFor = (value: Auth) => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{"status":"UP"}'));
    render(
      <AuthContext.Provider value={value}>
        <MemoryRouter future={future}>
          <Routes>
            <Route path="*" element={<Shell />} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>,
    );
    return screen.getAllByRole('link').map((link) => link.textContent?.trim());
  };

  it('gives candidates their own pages only', () => {
    const links = navFor(auth(['CANDIDATE']));
    expect(links).toEqual(expect.arrayContaining(['Find a job', 'My applications', 'My profile']));
    expect(links).not.toContain('Pipeline');
  });

  it('gives recruiters the desk without the system page', () => {
    const links = navFor(auth(['RECRUITER']));
    expect(links).toEqual(expect.arrayContaining(['Pipeline', 'Jobs', 'Candidates', 'Interviews', 'Notifications']));
    expect(links).not.toContain('System');
  });

  it('gives administrators the system page too', () => {
    expect(navFor(auth(['ADMIN']))).toContain('System');
  });

  it('offers visitors to sign in or register', () => {
    navFor(auth(null));
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create an account' })).toBeInTheDocument();
  });
});

describe('API client authentication', () => {
  it('sends the access token as a bearer header', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('[]'));
    setTokenProvider(async () => 'abc.def.ghi');
    await request('GET', '/api/candidates');
    const headers = fetchMock.mock.calls[0][1]?.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer abc.def.ghi');
  });

  it('explains a refused request', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 403 }));
    await expect(request('GET', '/api/candidates')).rejects.toThrow("Your account doesn't have access to this.");
  });
});
