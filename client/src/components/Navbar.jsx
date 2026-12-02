import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Calendar,
  LogOut,
  Moon,
  QrCode,
  ShieldCheck,
  Sun,
  Ticket,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

export function Navbar() {
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  const navLinkClass = ({ isActive }) =>
    `inline-flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium transition-all ${
      isActive
        ? 'bg-indigo-50 text-indigo-700 shadow-sm ring-1 ring-indigo-200/60 dark:bg-indigo-950/70 dark:text-indigo-300 dark:ring-indigo-800/60'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-white'
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-lg transition-colors dark:border-slate-800/80 dark:bg-slate-900/85">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <Link
            to={user?.role === 'ORGANIZER' ? '/organizer' : '/'}
            className="group flex items-center gap-2.5 text-lg font-bold tracking-tight text-slate-900 dark:text-white"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/25 transition-transform group-hover:scale-105">
              <Ticket className="h-5 w-5" />
            </span>
            <span>
              Campus<span className="text-indigo-600 dark:text-indigo-400">Pass</span>
            </span>
          </Link>

          {user && (
            <nav className="hidden items-center gap-1.5 md:flex">
              {user.role === 'STUDENT' ? (
                <>
                  <NavLink to="/" end className={navLinkClass}>
                    <Calendar className="h-4 w-4" />
                    Browse Events
                  </NavLink>
                  <NavLink to="/tickets" className={navLinkClass}>
                    <QrCode className="h-4 w-4" />
                    My Tickets
                  </NavLink>
                </>
              ) : (
                <>
                  <NavLink to="/organizer" end className={navLinkClass}>
                    <ShieldCheck className="h-4 w-4" />
                    Organizer Console
                  </NavLink>
                  <NavLink to="/scanner" className={navLinkClass}>
                    <QrCode className="h-4 w-4" />
                    Gate Scanner
                  </NavLink>
                </>
              )}
            </nav>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle dark mode"
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
          >
            {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
          </button>

          {user ? (
            <div className="flex items-center gap-3">
              <div className="hidden text-right sm:block">
                <div className="flex items-center justify-end gap-1.5 text-sm font-semibold text-slate-800 dark:text-slate-100">
                  <UserCheck className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                  {user.name}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                    {user.role}
                  </span>
                  {user.rollNumber ? ` • ${user.rollNumber}` : ''}
                </div>
              </div>
              <button
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="rounded-xl px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="rounded-xl bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
              >
                Register
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Nav */}
      {user && (
        <div className="flex items-center gap-2 border-t border-slate-100 px-4 py-2 dark:border-slate-800 md:hidden">
          {user.role === 'STUDENT' ? (
            <>
              <NavLink to="/" end className={navLinkClass}>
                <Calendar className="h-4 w-4" />
                Events
              </NavLink>
              <NavLink to="/tickets" className={navLinkClass}>
                <QrCode className="h-4 w-4" />
                My Tickets
              </NavLink>
            </>
          ) : (
            <>
              <NavLink to="/organizer" end className={navLinkClass}>
                <ShieldCheck className="h-4 w-4" />
                Console
              </NavLink>
              <NavLink to="/scanner" className={navLinkClass}>
                <QrCode className="h-4 w-4" />
                Gate Scanner
              </NavLink>
            </>
          )}
        </div>
      )}
    </header>
  );
}
