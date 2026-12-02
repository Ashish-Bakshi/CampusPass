import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  Activity,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  QrCode,
  Shield,
  Sparkles,
  Ticket,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PageSplashLoader } from '../components/BrandLoader';

const DEMO_ACCOUNTS = [
  {
    label: 'Demo Organizer (Priya Sharma)',
    email: 'organizer@campuspass.edu',
    pass: 'Organizer@123',
    icon: Shield,
    badge: 'ORGANIZER',
  },
  {
    label: 'Demo Student 1 (Aarav Mehta)',
    email: 'aarav@campuspass.edu',
    pass: 'Student@123',
    icon: User,
    badge: 'STUDENT',
  },
  {
    label: 'Demo Student 2 (Diya Nair)',
    email: 'diya@campuspass.edu',
    pass: 'Student@123',
    icon: User,
    badge: 'STUDENT',
  },
];

const HIGHLIGHTS = [
  {
    icon: Lock,
    title: 'PostgreSQL Row-Level Locking',
    desc: 'SELECT ... FOR UPDATE transactions prevent overselling even under simultaneous rush clicks.',
  },
  {
    icon: QrCode,
    title: 'HMAC-SHA256 Signed Passes',
    desc: 'Constant-time signature verification stops forged or tampered QR tickets at the gate.',
  },
  {
    icon: Activity,
    title: 'Real-Time SSE & FIFO Waitlist',
    desc: 'Live seat telemetry and atomic waitlist auto-promotion when registered students cancel.',
  },
];

export function LoginPage() {
  const { user, loading, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (loading) {
    return <PageSplashLoader label="Checking active CampusPass session..." />;
  }

  if (user) {
    return <Navigate to={user.role === 'ORGANIZER' ? '/organizer' : '/'} replace />;
  }

  async function performLogin(loginEmail, loginPassword) {
    setError('');
    setSubmitting(true);
    try {
      const loggedUser = await login({ email: loginEmail, password: loginPassword });
      navigate(loggedUser.role === 'ORGANIZER' ? '/organizer' : '/', { replace: true });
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
    <div className="relative overflow-hidden">
      <div className="bg-grid-pattern pointer-events-none absolute inset-0 opacity-60 dark:opacity-30" />
      <div className="relative mx-auto grid min-h-[calc(100vh-4.5rem)] max-w-6xl items-center gap-10 px-4 py-10 sm:px-6 lg:grid-cols-12 lg:px-8">
        {/* Left Feature Showcase */}
        <div className="hidden space-y-6 lg:col-span-6 lg:block animate-fadeSlideUp">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1.5 text-xs font-semibold text-indigo-700 dark:border-indigo-800/60 dark:bg-indigo-950/70 dark:text-indigo-300">
            <Sparkles className="h-3.5 w-3.5" />
            Next-Gen Campus Event &amp; Gate Verification
          </div>

          <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Seamless Fest Passes,{' '}
            <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent dark:from-indigo-400 dark:to-violet-400">
              Zero Double-Bookings.
            </span>
          </h1>

          <p className="max-w-lg text-base leading-relaxed text-slate-600 dark:text-slate-300">
            Built for high-concurrency college fests with cryptographic QR passes, real-time seat
            synchronization, and instant mobile gate scanning.
          </p>

          <div className="space-y-3 pt-2">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3.5 rounded-2xl border border-slate-200/80 bg-white/80 p-4 shadow-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/80"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-400">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      {item.title}
                    </h3>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                      {item.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Auth Card */}
        <div className="mx-auto w-full max-w-md lg:col-span-6">
          <div className="rounded-3xl border border-slate-200 bg-white/95 p-8 shadow-xl backdrop-blur animate-fadeSlideUp dark:border-slate-800 dark:bg-slate-900/95">
            <div className="mb-6 text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-500/30">
                <Ticket className="h-6 w-6" />
              </div>
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
                Sign in to CampusPass
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Access campus fest passes, waitlists, and gate check-in
              </p>
            </div>

            {error && (
              <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@college.edu"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 transition hover:brightness-110 disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <LogIn className="h-4 w-4" />
                )}
                {submitting ? 'Signing in...' : 'Sign In'}
              </button>
            </form>

            <div className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-800">
              <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <KeyRound className="h-3.5 w-3.5 text-indigo-500" />
                One-Click Demo Login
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
                      className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left text-xs font-medium text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50/60 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-200 dark:hover:border-indigo-700 dark:hover:bg-indigo-950/40"
                    >
                      <span className="flex items-center gap-2">
                        <Icon className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                        <span>{acc.label}</span>
                      </span>
                      <span className="rounded-md bg-white px-2 py-0.5 text-[10px] font-bold text-indigo-600 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-indigo-400 dark:ring-slate-700">
                        {acc.badge}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">
              New to CampusPass?{' '}
              <Link
                to="/register"
                className="font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
              >
                Create an account
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
