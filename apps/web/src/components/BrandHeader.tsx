import { LogOut, Shield, User as UserIcon } from 'lucide-react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../features/auth/useAuth';
import { webEnv } from '../services/env';
import { NotificationBell } from './NotificationBell';

function navLinkClass({ isActive }: { isActive: boolean }): string {
  return `rounded-lg px-3 py-1.5 text-sm font-medium transition ${
    isActive
      ? 'bg-indigo-500/15 text-indigo-300'
      : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
  }`;
}

export function BrandHeader() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  return (
    <header className="sticky top-0 z-20 border-b border-slate-800 bg-slate-900/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-3.5">
        <Link to="/" className="flex items-center gap-3 text-slate-100 hover:text-white">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-500 font-bold text-white shadow-sm">
            B
          </span>
          <div>
            <p className="text-base font-semibold tracking-tight">{webEnv.appName}</p>
            <p className="text-xs text-slate-400">Event Discovery &amp; Member Portal</p>
          </div>
        </Link>

        <nav aria-label="Primary navigation" className="flex flex-wrap items-center gap-2">
          <NavLink to="/" end className={navLinkClass}>
            Home
          </NavLink>
          <NavLink to="/events" className={navLinkClass}>
            Explore Events
          </NavLink>

          {isAuthenticated && user ? (
            <>
              <NavLink to="/dashboard" className={navLinkClass}>
                Dashboard
              </NavLink>
              <NavLink to="/saved-events" className={navLinkClass}>
                Saved
              </NavLink>
              <NavLink to="/calendar" className={navLinkClass}>
                Calendar
              </NavLink>
              <NavLink to="/suggestions" className={navLinkClass}>
                My Suggestions
              </NavLink>
              <NavLink to="/teams/discover" className={navLinkClass}>
                Teams
              </NavLink>
              <NavLink to="/participation" className={navLinkClass}>
                Participation
              </NavLink>
              <NavLink to="/profile" className={navLinkClass}>
                Profile
              </NavLink>
              {isAdmin ? (
                <>
                  <NavLink to="/admin" end className={navLinkClass}>
                    Admin
                  </NavLink>
                  <NavLink to="/admin/events" className={navLinkClass}>
                    Events
                  </NavLink>
                  <NavLink to="/admin/extractions" className={navLinkClass}>
                    Extraction
                  </NavLink>
                  <NavLink to="/admin/suggestions" className={navLinkClass}>
                    Review Suggestions
                  </NavLink>
                  <NavLink to="/admin/participation" className={navLinkClass}>
                    Member Tracking
                  </NavLink>
                  <NavLink to="/admin/members" className={navLinkClass}>
                    Members
                  </NavLink>
                </>
              ) : null}

              <div className="ml-2 flex items-center gap-2 border-l border-slate-800 pl-3">
                <NotificationBell />
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-xs text-slate-200">
                  {isAdmin ? (
                    <Shield className="h-3.5 w-3.5 text-indigo-400" />
                  ) : (
                    <UserIcon className="h-3.5 w-3.5 text-emerald-400" />
                  )}
                  <span className="max-w-[140px] truncate">{user.name}</span>
                </span>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out
                </button>
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <NavLink to="/login" className={navLinkClass}>
                Sign in
              </NavLink>
              <Link
                to="/register"
                className="rounded-lg bg-indigo-500 px-3.5 py-1.5 text-sm font-medium text-white transition hover:bg-indigo-400"
              >
                Register
              </Link>
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}
