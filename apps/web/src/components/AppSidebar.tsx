import {
  Activity,
  Award,
  BarChart3,
  BookOpen,
  Bookmark,
  Calendar,
  CalendarRange,
  ClipboardList,
  Compass,
  FileCheck,
  Home,
  LayoutDashboard,
  LayoutGrid,
  Lightbulb,
  Sparkles,
  ShieldCheck,
  User,
  Users,
  UsersRound,
  X,
  type LucideIcon,
} from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../features/auth/useAuth';
import { webEnv } from '../services/env';

interface SidebarItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

const DISCOVER_LINKS: SidebarItem[] = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/events', label: 'Explore Events', icon: Compass },
  { to: '/experiences', label: 'Experiences', icon: BookOpen },
];

const MEMBER_LINKS: SidebarItem[] = [
  { to: '/dashboard', label: 'My Dashboard', icon: LayoutDashboard },
  { to: '/saved-events', label: 'Saved Events', icon: Bookmark },
  { to: '/calendar', label: 'Calendar', icon: Calendar },
  { to: '/suggestions', label: 'My Suggestions', icon: Lightbulb },
  { to: '/teams/discover', label: 'Teams', icon: Users },
  { to: '/participation', label: 'Participation', icon: ClipboardList },
  { to: '/achievements', label: 'Achievements', icon: Award },
  { to: '/profile', label: 'Profile', icon: User },
];

const ADMIN_LINKS: SidebarItem[] = [
  { to: '/admin', label: 'Overview', icon: LayoutGrid, end: true },
  { to: '/admin/events', label: 'Event Management', icon: CalendarRange },
  { to: '/admin/extractions', label: 'Smart Extraction', icon: Sparkles },
  { to: '/admin/suggestions', label: 'Review Suggestions', icon: FileCheck },
  { to: '/admin/participation', label: 'Member Tracking', icon: Activity },
  { to: '/admin/experiences', label: 'Experience Moderation', icon: ShieldCheck },
  { to: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/admin/members', label: 'Member Management', icon: UsersRound },
];

function SidebarSection({
  title,
  items,
  ariaLabel,
  onNavigate,
}: {
  title: string;
  items: SidebarItem[];
  ariaLabel: string;
  onNavigate?: () => void;
}) {
  return (
    <div className="space-y-1">
      <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
        {title}
      </p>
      <nav aria-label={ariaLabel} className="space-y-0.5">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onNavigate}
              className={({ isActive }) =>
                `group flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition ${
                  isActive
                    ? 'bg-slate-100 font-semibold text-slate-950 dark:bg-slate-800 dark:text-white'
                    : 'font-medium text-slate-600 hover:bg-slate-100/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-100'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={`h-4 w-4 shrink-0 transition ${
                      isActive
                        ? 'text-slate-950 dark:text-white'
                        : 'text-slate-400 group-hover:text-slate-700 dark:text-slate-500 dark:group-hover:text-slate-300'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { user, isAuthenticated, isAdmin } = useAuth();

  return (
    <div className="flex h-full flex-col bg-white dark:bg-slate-900">
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 px-4 dark:border-slate-800">
        <Link
          to="/"
          onClick={onNavigate}
          className="flex items-center gap-2.5 text-slate-950 hover:opacity-90 dark:text-white"
        >
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-950 text-sm font-bold text-white dark:bg-slate-100 dark:text-slate-950">
            B
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold tracking-tight">{webEnv.appName}</p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              Event Management Hub
            </p>
          </div>
        </Link>

        {onNavigate ? (
          <button
            type="button"
            onClick={onNavigate}
            aria-label="Close navigation menu"
            className="inline-flex items-center justify-center rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 lg:hidden dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      <div className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
        <SidebarSection
          title="Discover"
          items={DISCOVER_LINKS}
          ariaLabel="Primary navigation"
          onNavigate={onNavigate}
        />

        {isAuthenticated && user ? (
          <SidebarSection
            title="Member Portal"
            items={MEMBER_LINKS}
            ariaLabel="Member navigation"
            onNavigate={onNavigate}
          />
        ) : null}

        {isAuthenticated && isAdmin ? (
          <SidebarSection
            title="Administration"
            items={ADMIN_LINKS}
            ariaLabel="Administrator navigation"
            onNavigate={onNavigate}
          />
        ) : null}
      </div>

      <div className="shrink-0 border-t border-slate-200 px-4 py-3 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
        {isAuthenticated && user ? (
          <div className="flex items-center justify-between gap-2">
            <span className="truncate font-medium text-slate-700 dark:text-slate-300">
              {user.role === 'ADMIN' ? 'Admin Session' : 'Member Session'}
            </span>
            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {user.role}
            </span>
          </div>
        ) : (
          <span>Verified Campus Events</span>
        )}
      </div>
    </div>
  );
}

export function AppSidebar({
  mobileOpen,
  onCloseMobile,
}: {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside
        aria-label="Sidebar navigation"
        className="hidden lg:sticky lg:top-0 lg:block lg:h-screen lg:w-64 lg:shrink-0 lg:border-r lg:border-slate-200 dark:lg:border-slate-800"
      >
        <SidebarContent />
      </aside>

      {/* Mobile / Tablet Navigation Drawer */}
      {mobileOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation drawer"
          className="fixed inset-0 z-40 flex lg:hidden"
        >
          <div
            aria-hidden="true"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] border-r border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <SidebarContent onNavigate={onCloseMobile} />
          </aside>
        </div>
      ) : null}
    </>
  );
}
