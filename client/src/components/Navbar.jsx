import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Calendar, LogOut, QrCode, ShieldCheck, Ticket, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  const navLinkClass = ({ isActive }) =>
    `inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
      isActive
        ? 'bg-indigo-50 text-indigo-700'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <Link
            to={user?.role === 'ORGANIZER' ? '/organizer' : '/'}
            className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-slate-900"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <Ticket className="h-5 w-5" />
            </span>
            <span>
              Campus<span className="text-indigo-600">Pass</span>
            </span>
          </Link>

          {user && (
            <nav className="hidden items-center gap-1 md:flex">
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
                    Organizer Dashboard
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

        {user ? (
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <div className="flex items-center justify-end gap-1.5 text-sm font-semibold text-slate-800">
                <UserCheck className="h-3.5 w-3.5 text-indigo-600" />
                {user.name}
              </div>
              <div className="text-xs text-slate-500">
                <span className="font-medium text-indigo-600">{user.role}</span>
                {user.rollNumber ? ` • ${user.rollNumber}` : ''}
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <Link
              to="/login"
              className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className="rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-700"
            >
              Register
            </Link>
          </div>
        )}
      </div>

      {/* Mobile Nav */}
      {user && (
        <div className="flex items-center gap-2 border-t border-slate-100 px-4 py-2 md:hidden">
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
                Dashboard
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
