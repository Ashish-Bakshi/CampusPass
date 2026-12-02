import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CalendarCheck2,
  Clock,
  Loader2,
  LogIn,
  Shield,
  Smartphone,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PageSplashLoader } from '../components/BrandLoader';

const DEMO_ACCOUNTS = [
  {
    label: 'Priya Sharma',
    subtitle: 'Club Organizer',
    email: 'organizer@campuspass.edu',
    pass: 'Organizer@123',
    icon: Shield,
    badge: 'ORGANIZER',
  },
  {
    label: 'Aarav Mehta',
    subtitle: 'CS23B1001',
    email: 'aarav@campuspass.edu',
    pass: 'Student@123',
    icon: User,
    badge: 'STUDENT',
  },
  {
    label: 'Diya Nair',
    subtitle: 'EC23B1042',
    email: 'diya@campuspass.edu',
    pass: 'Student@123',
    icon: User,
    badge: 'STUDENT',
  },
];

const CAMPUS_BENEFITS = [
  {
    icon: CalendarCheck2,
    title: 'Your personal campus schedule',
    desc: 'See what is coming up across clubs, catch overlapping timings early, and save events to your calendar.',
  },
  {
    icon: Clock,
    title: 'Fair waitlist that works for you',
    desc: 'If a workshop fills up, join the waitlist and get your seat automatically if someone cancels.',
  },
  {
    icon: Smartphone,
    title: 'Pass ready on your phone',
    desc: 'Share a direct pass link to your phone or save an image copy for smooth check-in at the venue door.',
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
    return <PageSplashLoader label="Checking your session..." />;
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
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div className="grid items-start gap-12 lg:grid-cols-12 lg:gap-16">
        {/* Left Personalized Campus Editorial Column */}
        <div className="space-y-8 lg:col-span-7 lg:pt-4">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 rounded-md border border-[#E4E4E7] bg-white px-3 py-1 text-xs font-medium text-[#52525B]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#2563EB]" />
              Campus Event &amp; Club Pass Portal
            </div>

            <h1 className="text-3xl font-bold tracking-tight text-[#18181B] sm:text-4xl lg:text-[42px] lg:leading-[1.12]">
              Every campus fest, workshop, and club meetup in one place.
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-[#52525B]">
              Reserve your spot in seconds, keep all your QR passes organized on your phone, and
              skip the long check-in lines at the auditorium door.
            </p>
          </div>

          <div className="divide-y divide-[#E4E4E7] border-y border-[#E4E4E7]">
            {CAMPUS_BENEFITS.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="flex items-start gap-4 py-5">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#E4E4E7] bg-white text-[#0F172A]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-[#18181B]">{item.title}</h2>
                    <p className="mt-1 text-sm leading-relaxed text-[#52525B]">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#52525B]">
            <span className="font-medium text-[#18181B]">Participating Campus Clubs:</span>
            <span>ACM Student Chapter</span>
            <span>Cultural &amp; Music Society</span>
            <span>Robotics Club</span>
            <span>IEEE Computer Society</span>
          </div>
        </div>

        {/* Right Sign-In Panel */}
        <div className="lg:col-span-5">
          <div className="rounded-lg border border-[#E4E4E7] bg-white p-6 sm:p-8">
            <div className="mb-6">
              <h2 className="text-xl font-bold tracking-tight text-[#18181B]">
                Welcome back
              </h2>
              <p className="mt-1 text-sm text-[#52525B]">
                Sign in with your college account to view events and passes.
              </p>
            </div>

            {error && (
              <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#52525B]">
                  College Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@campuspass.edu"
                  className="w-full rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-sm text-[#18181B] placeholder:text-[#A1A1AA] focus:border-[#0F172A] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#52525B]">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-sm text-[#18181B] placeholder:text-[#A1A1AA] focus:border-[#0F172A] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#0F172A] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1E293B] disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <LogIn className="h-4 w-4" />
                )}
                {submitting ? 'Signing in...' : 'Sign in'}
              </button>
            </form>

            <div className="mt-6 border-t border-[#E4E4E7] pt-5">
              <div className="mb-3 text-xs font-medium text-[#52525B]">
                Quick Demo Accounts
              </div>
              <div className="divide-y divide-[#E4E4E7] rounded-md border border-[#E4E4E7]">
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
                      className="flex w-full items-center justify-between px-3.5 py-2.5 text-left transition-colors hover:bg-[#FAFAFA] disabled:opacity-60"
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="h-4 w-4 text-[#52525B]" />
                        <span>
                          <span className="block text-xs font-semibold text-[#18181B]">
                            {acc.label}
                          </span>
                          <span className="block font-mono text-[11px] text-[#52525B]">
                            {acc.subtitle}
                          </span>
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="rounded border border-[#E4E4E7] bg-[#FAFAFA] px-2 py-0.5 font-mono text-[10px] font-medium text-[#2563EB]">
                          {acc.badge}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 text-[#A1A1AA]" />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <p className="mt-6 text-center text-sm text-[#52525B]">
              New to CampusPass?{' '}
              <Link to="/register" className="font-medium text-[#2563EB] hover:underline">
                Create an account
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
