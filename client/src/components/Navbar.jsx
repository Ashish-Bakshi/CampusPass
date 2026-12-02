import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Calendar, LogOut, QrCode, ShieldCheck, Ticket } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  const navLinkClass = ({ isActive }) =>
    `inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
      isActive
        ? 'bg-[#0F172A] text-white'
        : 'text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#18181B]'
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-[#E4E4E7] bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-7">
          <Link
            to={user?.role === 'ORGANIZER' ? '/organizer' : '/'}
            className="flex items-center gap-2.5 text-base font-bold tracking-tight text-[#18181B]"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#0F172A] text-white">
              <Ticket className="h-4 w-4" />
            </span>
            <span>CampusPass</span>
          </Link>

          {user && (
            <nav className="hidden items-center gap-1 md:flex">
              {user.role === 'STUDENT' ? (
                <>
                  <NavLink to="/" end className={navLinkClass}>
                    <Calendar className="h-4 w-4" />
                    Events
                  </NavLink>
                  <NavLink to="/tickets" className={navLinkClass}>
                    <QrCode className="h-4 w-4" />
                    My Passes
                  </NavLink>
                </>
              ) : (
                <>
                  <NavLink to="/organizer" end className={navLinkClass}>
                    <ShieldCheck className="h-4 w-4" />
                    Events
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

        <div className="flex items-center gap-3">
          {user ? (
            <div className="flex items-center gap-3">
              <div className="hidden text-right sm:block">
                <div className="text-sm font-semibold text-[#18181B]">{user.name}</div>
                <div className="font-mono text-[11px] text-[#52525B]">
                  {user.role}
                  {user.rollNumber ? ` · ${user.rollNumber}` : ''}
                </div>
              </div>
              <button
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E4E7] bg-white px-3 py-1.5 text-sm font-medium text-[#18181B] transition-colors hover:bg-[#F4F4F5]"
              >
                <LogOut className="h-3.5 w-3.5 text-[#52525B]" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="rounded-md px-3 py-1.5 text-sm font-medium text-[#52525B] transition-colors hover:bg-[#F4F4F5] hover:text-[#18181B]"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="rounded-md bg-[#0F172A] px-3.5 py-1.5 text-sm font-medium text-white transition-colors hover:bg-[#1E293B]"
              >
                Create account
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Nav */}
      {user && (
        <div className="flex items-center gap-1.5 border-t border-[#E4E4E7] px-4 py-2 md:hidden">
          {user.role === 'STUDENT' ? (
            <>
              <NavLink to="/" end className={navLinkClass}>
                <Calendar className="h-4 w-4" />
                Events
              </NavLink>
              <NavLink to="/tickets" className={navLinkClass}>
                <QrCode className="h-4 w-4" />
                My Passes
              </NavLink>
            </>
          ) : (
            <>
              <NavLink to="/organizer" end className={navLinkClass}>
                <ShieldCheck className="h-4 w-4" />
                Events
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
