import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { login, setToken, apiError } from '../api.js';

export default function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const data = await login(email.trim(), password);
      if (!['admin', 'healer'].includes(data.user?.role)) {
        setError('This account does not have admin portal access.');
        return;
      }
      setToken(data.token);
      navigate('/');
    } catch (err) {
      setError(apiError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-forest px-4">
      <div className="w-full max-w-md bg-sand rounded-2xl p-8 shadow-xl">
        <div className="text-center mb-8">
          <div className="mx-auto mb-4 h-16 w-16 rounded-2xl bg-forest flex items-center justify-center">
            <svg viewBox="0 0 64 64" className="h-10 w-10">
              <path d="M32 14c8 6 14 13 14 21 0 9-6 15-14 15s-14-6-14-15c0-8 6-15 14-21z" fill="#7A9A82" />
              <path d="M32 20v28" stroke="#F5F2EB" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </div>
          <h1 className="text-2xl">Mucusless Healing</h1>
          <p className="text-sm text-muted mt-1">Healer's Admin Portal - sign in to continue</p>
        </div>

        {error && <div className="rounded-lg bg-terracotta-soft border border-terracotta/40 text-terracotta px-4 py-3 text-sm mb-4">{error}</div>}

        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="label" htmlFor="email">Email</label>
            <input id="email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="admin@mucusless.app" required />
          </div>
          <div>
            <label className="label" htmlFor="password">Password</label>
            <input id="password" type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required />
          </div>
          <button type="submit" className="btn-primary w-full" disabled={busy}>
            {busy ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p className="mt-6 text-xs text-muted text-center leading-relaxed">
          Seeded development login:<br />
          <span className="font-mono">admin@mucusless.app / Healer#2026</span>
        </p>
      </div>
    </div>
  );
}
