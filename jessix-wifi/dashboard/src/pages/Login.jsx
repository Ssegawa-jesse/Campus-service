import { useState } from 'react';
import { useAuth } from '../auth';
import { useSubmit } from '../components/ui';

export default function Login() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { busy, error, submit } = useSubmit(() => login(email, password));

  return (
    <div className="login-page">
      <form className="login-card" onSubmit={submit}>
        <div className="login-brand">
          <span className="brand-logo" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="M12 18.5a1.75 1.75 0 1 1 0 3.5 1.75 1.75 0 0 1 0-3.5Zm-4.6-3.3a6.5 6.5 0 0 1 9.2 0l-1.4 1.4a4.5 4.5 0 0 0-6.4 0l-1.4-1.4Zm-3.2-3.2a11 11 0 0 1 15.6 0l-1.4 1.4a9 9 0 0 0-12.8 0L4.2 12Zm-3.2-3.2a15.5 15.5 0 0 1 22 0l-1.4 1.4a13.5 13.5 0 0 0-19.2 0L1 8.8Z" /></svg>
          </span>
          <div>
            <h1>Jessix WiFi</h1>
            <p className="muted">Admin &amp; vendor dashboard</p>
          </div>
        </div>
        <label className="field">
          <span className="label">Email</span>
          <input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
        </label>
        <label className="field">
          <span className="label">Password</span>
          <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        {error && <div className="notice error">{error}</div>}
        <button className="btn primary block" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
      </form>
    </div>
  );
}
