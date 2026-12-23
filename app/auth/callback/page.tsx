'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useSession } from '../../../components/Session';

export default function OAuthCallbackPage() {
  const router = useRouter();
  const { completeOAuth } = useSession();
  const [error, setError] = useState('');
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    if (!code) {
      setError('No sign-in code was returned by the provider.');
      return;
    }
    completeOAuth(code)
      .then(() => router.replace('/account'))
      .catch(err => setError(err instanceof Error && err.message ? err.message : 'Provider sign-in could not be completed.'));
  }, [completeOAuth, router]);

  return <section className="auth-page">
    <div className="auth-card">
      <h1>Completing sign-in</h1>
      {error ? <>
        <p role="alert" className="form-error">{error}</p>
        <p><Link href="/login">Return to sign in</Link></p>
      </> : <p className="loading" role="status">Finishing your provider sign-in…</p>}
    </div>
  </section>;
}
