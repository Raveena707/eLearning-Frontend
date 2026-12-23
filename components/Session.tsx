'use client';

import Link from 'next/link';
import { createContext, useContext, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { api, request, sessionRejectedEvent } from '../lib/client';

export type AuthMode = 'login' | 'register';

export interface SessionUser {
  id: string;
  email: string;
  name?: string | null;
  roles: string[];
  enabled: boolean;
}

interface SessionValue {
  user: SessionUser | null;
  expiresAt: string | null;
  loading: boolean;
  sessionEnded: boolean;
  openAuth: (mode: AuthMode) => void;
  signIn: (credentials: { email: string; password: string }) => Promise<void>;
  completeOAuth: (code: string) => Promise<void>;
  signOut: () => Promise<void>;
}

interface SessionResponse {
  user?: SessionUser;
  expiresAt?: string | null;
}

const Session = createContext<SessionValue | null>(null);
export const useSession = (): SessionValue => useContext(Session) as SessionValue;

function messageOf(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

export default function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<AuthMode | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const refreshVersion = useRef(0);
  const hasSession = useRef(false);
  const [sessionEnded, setSessionEnded] = useState(false);

  useEffect(() => {
    let pending: AbortController | undefined;

    function refresh() {
      pending?.abort();
      const controller = new AbortController();
      pending = controller;
      const version = ++refreshVersion.current;
      const isCurrent = () => version === refreshVersion.current && !controller.signal.aborted;
      request('/api/session', { signal: controller.signal }).then(
        (result: SessionResponse) => {
          if (!isCurrent()) return;
          if (hasSession.current && !result.user) setSessionEnded(true);
          if (result.user) setSessionEnded(false);
          hasSession.current = Boolean(result.user);
          setUser(result.user ?? null);
          setExpiresAt(result.expiresAt ?? null);
        },
        () => {},
      ).finally(() => { if (isCurrent()) setLoading(false); });
    }

    function refreshActiveSession() {
      if (hasSession.current && document.visibilityState === 'visible') refresh();
    }

    refresh();
    window.addEventListener(sessionRejectedEvent, refresh);
    window.addEventListener('focus', refreshActiveSession);
    return () => {
      pending?.abort();
      window.removeEventListener(sessionRejectedEvent, refresh);
      window.removeEventListener('focus', refreshActiveSession);
    };
  }, []);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (mode && !element.open) element.showModal();
    if (!mode && element.open) element.close();
  }, [mode]);

  function openAuth(nextMode: AuthMode) {
    setError('');
    setMode(nextMode);
  }

  function applySession(result: SessionResponse) {
    ++refreshVersion.current;
    hasSession.current = Boolean(result.user);
    setSessionEnded(false);
    setUser(result.user ?? null);
    setExpiresAt(result.expiresAt ?? null);
    setLoading(false);
  }

  async function signIn(credentials: { email: string; password: string }) {
    const result: SessionResponse = await request('/api/session', { method: 'POST', body: credentials });
    applySession(result);
  }

  async function completeOAuth(code: string) {
    const result: SessionResponse = await request('/api/session/oauth', { method: 'POST', body: { code } });
    applySession(result);
  }

  async function signOut() {
    await request('/api/session', { method: 'DELETE' });
    applySession({});
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget));
    const email = typeof form.email === 'string' ? form.email : '';
    const password = typeof form.password === 'string' ? form.password : '';
    const name = typeof form.name === 'string' ? form.name.trim() : undefined;
    const credentials = { email, password };
    setBusy(true);
    setError('');
    try {
      if (mode === 'register') {
        await api('/auth/register', {
          method: 'POST',
          body: { name, email: credentials.email, password: credentials.password },
        });
        try {
          await signIn(credentials);
        } catch {
          setMode('login');
          setError('Your account was created. Sign in to continue.');
          return;
        }
      } else {
        await signIn(credentials);
      }
      setMode(null);
    } catch (err) {
      setError(messageOf(err, 'Sign in could not be completed.'));
    } finally {
      setBusy(false);
    }
  }

  return <Session.Provider value={{ user, expiresAt, loading, sessionEnded, openAuth, signIn, completeOAuth, signOut }}>
    {children}
    <dialog ref={dialog} className="auth-dialog" aria-labelledby="auth-title" onCancel={event => {
      event.preventDefault();
      if (!busy) setMode(null);
    }}>
      {mode && <>
        <button className="dialog-close" aria-label="Close" disabled={busy} onClick={() => setMode(null)}>×</button>
        <h2 id="auth-title">{mode === 'register' ? 'Create your account' : 'Welcome back'}</h2>
        <form key={mode} onSubmit={submit}>
          {mode === 'register' && <label>Name<input name="name" type="text" autoComplete="name" maxLength={100} required /></label>}
          <label>Email<input name="email" type="email" autoComplete="email" required /></label>
          <label>Password<input name="password" type="password" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} minLength={mode === 'register' ? 8 : undefined} maxLength={72} required /></label>
          {error && <p role="alert" className="form-error">{error}</p>}
          <button className="button primary" disabled={busy}>{busy ? 'Please wait…' : mode === 'register' ? 'Create account' : 'Sign in'}</button>
        </form>
        <button className="text-button" disabled={busy} onClick={() => openAuth(mode === 'register' ? 'login' : 'register')}>
          {mode === 'register' ? 'Already have an account? Sign in' : 'New here? Create an account'}
        </button>
        <Link className="text-button" href={mode === 'register' ? '/login' : '/register'}>
          {mode === 'register' ? 'Sign in with Google, GitHub or Facebook' : 'Sign up with Google, GitHub or Facebook'}
        </Link>
      </>}
    </dialog>
  </Session.Provider>;
}
