import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { KeyRound, LogIn, Shield, Ticket, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const DEMO_ACCOUNTS = [
  {
    label: 'Demo Organizer',
    email: 'organizer@campuspass.edu',
    pass: 'Organizer@123',
    icon: Shield,
    badge: 'ORGANIZER',
  },
  {
    label: 'Demo Student 1 (Aarav)',
    email: 'aarav@campuspass.edu',
    pass: 'Student@123',
    icon: User,
    badge: 'STUDENT',
  },
  {
    label: 'Demo Student 2 (Diya)',
    email: 'diya@campuspass.edu',
    pass: 'Student@123',
    icon: User,
    badge: 'STUDENT',
  },
];

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function performLogin(loginEmail, loginPassword) {
    setError('');
    setSubmitting(true);
    try {
      const loggedUser = await login({ email: loginEmail, password: loginPassword });
      navigate(loggedUser.role === 'ORGANIZER' ? '/organizer' : '/');
    } catch (err) {
      setError(err.message || 'Login failed');
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    performLogin(email, password);
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4.5rem)] max-w-md flex-col justify-center px-4 py-10">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-sm">
            <Ticket className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Sign in to CampusPass</h1>
          <p className="mt-1 text-sm text-slate-500">
            Access campus fest passes, registrations, and gate check-in
          </p>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@college.edu"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
          >
            <LogIn className="h-4 w-4" />
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="mt-6 border-t border-slate-200 pt-5">
          <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <KeyRound className="h-3.5 w-3.5" />
            Quick Demo Login (after npm run seed)
          </div>
          <div className="space-y-2">
            {DEMO_ACCOUNTS.map((acc) => {
              const Icon = acc.icon;
              return (
                <button
                  key={acc.email}
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword(acc.pass);
                    performLogin(acc.email, acc.pass);
                  }}
                  className="flex w-full items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs font-medium text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50/50"
                >
                  <span className="flex items-center gap-2">
                    <Icon className="h-3.5 w-3.5 text-indigo-600" />
                    <span>{acc.label}</span>
                  </span>
                  <span className="rounded bg-white px-2 py-0.5 text-[10px] font-semibold text-indigo-600 ring-1 ring-slate-200">
                    {acc.badge}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <p className="mt-6 text-center text-sm text-slate-600">
          New to CampusPass?{' '}
          <Link to="/register" className="font-semibold text-indigo-600 hover:text-indigo-700">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
