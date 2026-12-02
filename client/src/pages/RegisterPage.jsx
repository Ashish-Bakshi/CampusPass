import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Loader2, Shield, User, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PageSplashLoader } from '../components/BrandLoader';

export function RegisterPage() {
  const { user, loading, register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('STUDENT');
  const [rollNumber, setRollNumber] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (loading) {
    return <PageSplashLoader label="Checking your session..." />;
  }

  if (user) {
    return <Navigate to={user.role === 'ORGANIZER' ? '/organizer' : '/'} replace />;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const created = await register({
        name,
        email,
        password,
        role,
        rollNumber: role === 'STUDENT' ? rollNumber : undefined,
      });
      navigate(created.role === 'ORGANIZER' ? '/organizer' : '/', { replace: true });
    } catch (err) {
      setError(err.message || 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  }

  const inputClass =
    'w-full rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-sm text-[#18181B] placeholder:text-[#A1A1AA] focus:border-[#0F172A] focus:outline-none';

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md flex-col justify-center px-4 py-12">
      <div className="rounded-lg border border-[#E4E4E7] bg-white p-6 sm:p-8">
        <div className="mb-6 border-b border-[#E4E4E7] pb-5">
          <h1 className="text-xl font-bold tracking-tight text-[#18181B]">
            Create your account
          </h1>
          <p className="mt-1 text-sm text-[#52525B]">
            Join CampusPass as a student or club organizer.
          </p>
        </div>

        {error && (
          <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#52525B]">Account Role</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRole('STUDENT')}
                className={`flex items-center justify-center gap-2 rounded-md border px-3 py-2 text-sm font-medium transition-colors ${
                  role === 'STUDENT'
                    ? 'border-[#0F172A] bg-[#0F172A] text-white'
                    : 'border-[#E4E4E7] bg-white text-[#52525B] hover:bg-[#FAFAFA] hover:text-[#18181B]'
                }`}
              >
                <User className="h-4 w-4" />
                Student
              </button>
              <button
                type="button"
                onClick={() => setRole('ORGANIZER')}
                className={`flex items-center justify-center gap-2 rounded-md border px-3 py-2 text-sm font-medium transition-colors ${
                  role === 'ORGANIZER'
                    ? 'border-[#0F172A] bg-[#0F172A] text-white'
                    : 'border-[#E4E4E7] bg-white text-[#52525B] hover:bg-[#FAFAFA] hover:text-[#18181B]'
                }`}
              >
                <Shield className="h-4 w-4" />
                Organizer
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#52525B]">Full Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Rohan Verma"
              className={inputClass}
            />
          </div>

          {role === 'STUDENT' && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#52525B]">
                College Roll Number
              </label>
              <input
                type="text"
                required
                value={rollNumber}
                onChange={(e) => setRollNumber(e.target.value)}
                placeholder="e.g. CS23B1088"
                className={`${inputClass} font-mono uppercase`}
              />
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#52525B]">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@college.edu"
              className={inputClass}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#52525B]">
              Password <span className="text-[#A1A1AA]">(min 6 characters)</span>
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className={inputClass}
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
              <UserPlus className="h-4 w-4" />
            )}
            {submitting ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[#52525B]">
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-[#2563EB] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
