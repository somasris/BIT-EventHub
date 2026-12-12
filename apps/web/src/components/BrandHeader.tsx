import { LogOut, Shield, User as UserIcon } from 'lucide-react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../features/auth/useAuth';
import { webEnv } from '../services/env';
import { NotificationBell } from './NotificationBell';
import { ThemeToggle } from './ThemeToggle';

function navLinkClass({ isActive }: { isActive: boolean }): string {
  return `rounded-lg px-2.5 py-1.5 text-sm font-medium transition ${
    isActive
      ? 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300'
      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-white'
  }`;
}

function adminNavLinkClass({ isActive }: { isActive: boolean }): string {
  return `rounded-md px-2.5 py-1 text-xs font-medium transition ${
    isActive
      ? 'bg-slate-900 text-white dark:bg-blue-500/20 dark:text-blue-200'
      : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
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
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link
          to="/"
          className="flex items-center gap-3 text-slate-900 hover:text-slate-700 dark:text-slate-100 dark:hover:text-white"
        >
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-blue-700 text-sm font-bold text-white shadow-xs dark:bg-blue-600">
            B
          </span>
          <div>
            <p className="text-sm font-semibold tracking-tight sm:text-base">{webEnv.appName}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Event Discovery &amp; Member Portal
            </p>
          </div>
        </Link>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <nav aria-label="Primary navigation" className="flex flex-wrap items-center gap-1">
            <NavLink to="/" end className={navLinkClass}>
              Home
            </NavLink>
            <NavLink to="/events" className={navLinkClass}>
              Explore Events
            </NavLink>
            <NavLink to="/experiences" className={navLinkClass}>
              Experiences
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
                <NavLink to="/achievements" className={navLinkClass}>
                  Achievements
                </NavLink>
                <NavLink to="/profile" className={navLinkClass}>
                  Profile
                </NavLink>
              </>
            ) : null}
          </nav>

          <div className="flex items-center gap-2 border-l border-slate-200 pl-2 sm:pl-3 dark:border-slate-800">
            <ThemeToggle />

            {isAuthenticated && user ? (
              <>
                <NotificationBell />
                <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200">
                  {isAdmin ? (
                    <Shield className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                  ) : (
                    <UserIcon className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  )}
                  <span className="max-w-[130px] truncate">{user.name}</span>
                </span>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Sign out</span>
                </button>
              </>
            ) : (
              <div className="flex items-center gap-1.5">
                <NavLink to="/login" className={navLinkClass}>
                  Sign in
                </NavLink>
                <Link
                  to="/register"
                  className="rounded-lg bg-blue-700 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>

      {isAuthenticated && isAdmin ? (
        <div className="border-t border-slate-200/80 bg-slate-50/90 dark:border-slate-800/80 dark:bg-slate-950/60">
          <nav
            aria-label="Administrator navigation"
            className="mx-auto flex max-w-6xl flex-wrap items-center gap-1.5 px-4 py-1.5 sm:px-6"
          >
            <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Admin Console
            </span>
            <NavLink to="/admin" end className={adminNavLinkClass}>
              Admin
            </NavLink>
            <NavLink to="/admin/events" className={adminNavLinkClass}>
              Events
            </NavLink>
            <NavLink to="/admin/extractions" className={adminNavLinkClass}>
              Extraction
            </NavLink>
            <NavLink to="/admin/suggestions" className={adminNavLinkClass}>
              Review Suggestions
            </NavLink>
            <NavLink to="/admin/participation" className={adminNavLinkClass}>
              Member Tracking
            </NavLink>
            <NavLink to="/admin/experiences" className={adminNavLinkClass}>
              Moderate Experiences
            </NavLink>
            <NavLink to="/admin/analytics" className={adminNavLinkClass}>
              Analytics
            </NavLink>
            <NavLink to="/admin/members" className={adminNavLinkClass}>
              Members
            </NavLink>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
