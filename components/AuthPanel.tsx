'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../lib/client';
import { useSession } from './Session';

type Mode = 'login' | 'register';

const providers = [
  { id: 'google', label: 'Google', mark: 'G' },
  { id: 'github', label: 'GitHub', mark: '⌘' },
  { id: 'facebook', label: 'Facebook', mark: 'f' },
] as const;

function messageOf(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

function queryMessage(value: string | null) {
  if (value === 'oauth_email') return 'That provider did not supply a verified email address.';
  if (value === 'oauth') return 'Provider sign-in was cancelled or failed. Try again.';
  if (value === 'oauth_disabled') return 'This account is disabled. Contact an administrator.';
  return '';
}

export default function AuthPanel({ mode }: { mode: Mode }) {
  const router = useRouter();
  const { signIn } = useSession();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const other = mode === 'login' ? 'register' : 'login';

  useEffect(() => {
    setError(queryMessage(new URLSearchParams(window.location.search).get('error')));
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget));
    const email = typeof form.email === 'string' ? form.email : '';
    const password = typeof form.password === 'string' ? form.password : '';
    const name = typeof form.name === 'string' ? form.name.trim() : undefined;
    setBusy(true);
    setError('');
    try {
      if (mode === 'register') {
        await api('/auth/register', { method: 'POST', body: { name, email, password } });
        try {
          await signIn({ email, password });
        } catch {
          setError('Your account was created. Sign in to continue.');
          router.push('/login');
          return;
        }
      } else {
        await signIn({ email, password });
      }
      router.push('/account');
    } catch (err) {
      setError(messageOf(err, 'The request could not be completed.'));
    } finally {
      setBusy(false);
    }
  }

  return <section className="auth-page">
    <div className="auth-card">
      <nav aria-label="Breadcrumb" className="auth-breadcrumb"><Link href="/">Course library</Link><span aria-hidden="true">/</span> {mode === 'login' ? 'Sign in' : 'Join'}</nav>
      <h1>{mode === 'login' ? 'Welcome back' : 'Join Fieldwork'}</h1>
      <p className="auth-intro">{mode === 'login'
        ? 'Sign in to continue your courses and track lesson progress.'
        : 'Create a trainee account or continue with a provider below.'}</p>

      <div className="auth-providers" aria-label="Continue with a provider">
        {providers.map(provider => <a
          key={provider.id}
          className={`auth-provider auth-provider-${provider.id}`}
          href={`/api/session/oauth/${provider.id}`}
        >
          <span aria-hidden="true">{provider.mark}</span> Continue with {provider.label}
        </a>)}
      </div>

      <div className="auth-divider"><span>or use email</span></div>

      <form className="auth-form" onSubmit={submit}>
        {mode === 'register' && <label>Name
          <input name="name" type="text" autoComplete="name" maxLength={100} required />
        </label>}
        <label>Email
          <input name="email" type="email" autoComplete="email" required />
        </label>
        <label>Password
          <input name="password" type="password" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} minLength={mode === 'register' ? 8 : undefined} maxLength={72} required />
        </label>
        {error && <p role="alert" className="form-error">{error}</p>}
        <button className="button primary" disabled={busy} type="submit">
          {busy ? 'Please wait…' : mode === 'register' ? 'Create account' : 'Sign in'}
        </button>
      </form>

      <p className="auth-switch">
        {mode === 'login' ? 'New here?' : 'Already have an account?'}{' '}
        <Link href={`/${other}`}>{mode === 'login' ? 'Create an account' : 'Sign in'}</Link>
      </p>
    </div>
  </section>;
}
