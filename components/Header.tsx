'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { useSession } from './Session';

export function Brand() {
  return <Link className="brand" href="/"><span className="brand-mark" aria-hidden="true">✳</span> Fieldwork</Link>;
}

export default function Header() {
  const { user, sessionEnded, signOut } = useSession();
  const path = usePathname();
  const [notice, setNotice] = useState('');
  const studio = user?.roles?.some(role => role === 'ROLE_ADMIN' || role === 'ROLE_INSTRUCTOR');
  return <header className="site-header">
    <div className="container header-inner">
      <Brand />
      <nav aria-label="Main navigation">
        <Link href="/" aria-current={path === '/' || path.startsWith('/courses/') ? 'page' : undefined}>Explore</Link>
        <Link href="/learning" aria-current={path === '/learning' ? 'page' : undefined}>My learning</Link>
        {studio && <Link href="/studio" aria-current={path === '/studio' ? 'page' : undefined}>Studio</Link>}
      </nav>
      <div className="account">
        {user ? <>
          <Link href="/account" className="user-avatar" title="My account" aria-label="My account" aria-current={path === "/account" ? "page" : undefined}>{(user.name || user.email).slice(0, 1).toUpperCase()}</Link>
          <button className="text-button" onClick={() => signOut().catch(err => setNotice(err instanceof Error && err.message ? err.message : 'Sign out failed.'))}>Sign out</button>
        </> : <>
          <Link className="text-button sign-in" href="/login">Sign in</Link>
          <Link className="button primary compact" href="/register">Join Fieldwork <span aria-hidden="true">↗</span></Link>
        </>}
      </div>
      {notice && <p role="alert" className="header-notice">{notice}</p>}
    </div>
    {sessionEnded && <p role="status" className="container header-notice">Your session ended. Sign in again to continue.</p>}
  </header>;
}
