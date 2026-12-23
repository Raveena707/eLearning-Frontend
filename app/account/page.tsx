'use client';

import Link from 'next/link';
import { useSession } from '../../components/Session';

const roleNames: Record<string, string> = { ROLE_ADMIN: 'Administrator', ROLE_INSTRUCTOR: 'Instructor', ROLE_TRAINEE: 'Trainee' };

export default function AccountPage() {
  const { user, expiresAt, loading, openAuth } = useSession();

  return <div className="container account-page">
    <nav aria-label="Breadcrumb" className="account-breadcrumb"><Link href="/">Course library</Link><span aria-hidden="true">/</span> Account</nav>
    <h1>My account</h1>
    {loading ? <p className="loading" role="status">Checking your session…</p> : user ? <>
      <section className="account-panel" aria-labelledby="account-heading">
        <h2 id="account-heading">Account details</h2>
        <dl>
          {user.name && <div><dt>Name</dt><dd>{user.name}</dd></div>}
          <div><dt>Email</dt><dd>{user.email}</dd></div>
          <div><dt>Roles</dt><dd>{user.roles.map(role => roleNames[role] || role).join(', ') || 'None'}</dd></div>
          <div><dt>Status</dt><dd>{user.enabled ? 'Active' : 'Disabled'}</dd></div>
          <div><dt>Account ID</dt><dd><code>{user.id}</code></dd></div>
          {expiresAt && <div><dt>Session expires</dt><dd>{new Date(expiresAt).toLocaleString()}</dd></div>}
        </dl>
        <p>Access is checked with a signed session token. Your roles are refreshed from your account when this page loads.</p>
      </section>
      <section className="account-panel" aria-labelledby="profile-heading">
        <h2 id="profile-heading">Profile details</h2>
        <p>Bio, personal details, and role-specific profiles require a profile API. Your sign-in account is already connected.</p>
      </section>
    </> : <section className="account-panel">
      <h2>Sign in to see your account</h2>
      <button className="button primary" onClick={() => openAuth('login')}>Sign in</button>
    </section>}
  </div>;
}
