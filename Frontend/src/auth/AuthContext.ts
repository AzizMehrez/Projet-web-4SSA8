import { createContext, useContext } from 'react';
import type { User } from './roles';

export interface Auth {
  /** "loading" while checking for an existing session, "unavailable" when Keycloak cannot be reached. */
  status: 'loading' | 'ready' | 'unavailable';
  user: User | null;
  login: (returnTo?: string) => void;
  register: () => void;
  logout: () => void;
}

export const AuthContext = createContext<Auth>({
  status: 'ready',
  user: null,
  login: () => {},
  register: () => {},
  logout: () => {},
});

export const useAuth = () => useContext(AuthContext);
