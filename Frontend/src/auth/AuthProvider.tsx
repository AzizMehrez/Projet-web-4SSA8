import Keycloak from 'keycloak-js';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { setTokenProvider } from '../api/client';
import { AuthContext, type Auth } from './AuthContext';
import { userFromToken, type User } from './roles';

const config = {
  url: import.meta.env.VITE_KEYCLOAK_URL || 'http://localhost:8180',
  realm: import.meta.env.VITE_KEYCLOAK_REALM || 'jobboard',
  clientId: import.meta.env.VITE_KEYCLOAK_CLIENT_ID || 'jobboard-frontend',
};

// One adapter for the whole page: React StrictMode mounts effects twice, Keycloak may only be initialised once.
const keycloak = new Keycloak(config);
let initialisation: Promise<boolean> | undefined;

/** Fails fast when Keycloak is not running, instead of waiting for the silent check to time out. */
async function keycloakReachable(): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const res = await fetch(`${config.url}/realms/${config.realm}/.well-known/openid-configuration`, {
      signal: controller.signal,
    });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

function start(): Promise<boolean> {
  initialisation ??= keycloakReachable().then((up) => {
    if (!up) throw new Error('Keycloak is not reachable');
    return keycloak.init({
      onLoad: 'check-sso',
      pkceMethod: 'S256',
      silentCheckSsoRedirectUri: `${window.location.origin}/silent-check-sso.html`,
      checkLoginIframe: false,
    });
  });
  return initialisation;
}

setTokenProvider(async () => {
  if (!keycloak.authenticated) return undefined;
  await keycloak.updateToken(30);
  return keycloak.token;
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Auth['status']>('loading');
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    const refreshUser = () => setUser(keycloak.tokenParsed ? userFromToken(keycloak.tokenParsed) : null);
    keycloak.onAuthSuccess = refreshUser;
    keycloak.onAuthRefreshSuccess = refreshUser;
    keycloak.onAuthLogout = () => setUser(null);
    keycloak.onTokenExpired = () => {
      keycloak.updateToken(30).catch(() => setUser(null));
    };
    start()
      .then(() => {
        refreshUser();
        setStatus('ready');
      })
      .catch(() => setStatus('unavailable'));
  }, []);

  const auth = useMemo<Auth>(
    () => ({
      status,
      user,
      login: (returnTo) =>
        void keycloak.login({ redirectUri: `${window.location.origin}${returnTo ?? window.location.pathname}` }),
      register: () => void keycloak.register({ redirectUri: `${window.location.origin}/` }),
      logout: () => void keycloak.logout({ redirectUri: `${window.location.origin}/` }),
    }),
    [status, user],
  );

  return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>;
}
