import { webEnv } from '../services/env';

const ROUTE_PAGE_TITLES: Array<{
  match: (path: string) => boolean;
  title: string;
  section: string;
}> = [
  { match: (p) => p === '/', title: 'Home', section: 'Discover' },
  { match: (p) => p.startsWith('/events'), title: 'Explore Events', section: 'Discover' },
  { match: (p) => p === '/experiences/mine', title: 'My Experiences', section: 'Member Portal' },
  { match: (p) => p === '/experiences/new', title: 'Share Experience', section: 'Member Portal' },
  {
    match: (p) => /^\/experiences\/[^/]+\/edit/.test(p),
    title: 'Edit Experience',
    section: 'Member Portal',
  },
  { match: (p) => p.startsWith('/experiences'), title: 'Experiences', section: 'Discover' },
  { match: (p) => p.startsWith('/members/'), title: 'Member Showcase', section: 'Discover' },
  { match: (p) => p === '/dashboard', title: 'My Dashboard', section: 'Member Portal' },
  { match: (p) => p === '/saved-events', title: 'Saved Events', section: 'Member Portal' },
  { match: (p) => p === '/calendar', title: 'Event Calendar', section: 'Member Portal' },
  { match: (p) => p.startsWith('/suggestions'), title: 'My Suggestions', section: 'Member Portal' },
  { match: (p) => p.startsWith('/teams'), title: 'Teams', section: 'Member Portal' },
  {
    match: (p) => p.startsWith('/participation'),
    title: 'Participation',
    section: 'Member Portal',
  },
  { match: (p) => p.startsWith('/achievements'), title: 'Achievements', section: 'Member Portal' },
  { match: (p) => p === '/notifications', title: 'Notifications', section: 'Member Portal' },
  { match: (p) => p === '/profile', title: 'Profile', section: 'Member Portal' },
  { match: (p) => p === '/admin', title: 'Overview', section: 'Admin Console' },
  {
    match: (p) => p.startsWith('/admin/events'),
    title: 'Event Management',
    section: 'Admin Console',
  },
  {
    match: (p) => p.startsWith('/admin/extractions'),
    title: 'Smart Extraction',
    section: 'Admin Console',
  },
  {
    match: (p) => p.startsWith('/admin/suggestions'),
    title: 'Review Suggestions',
    section: 'Admin Console',
  },
  {
    match: (p) => p.startsWith('/admin/participation'),
    title: 'Member Tracking',
    section: 'Admin Console',
  },
  {
    match: (p) => p.startsWith('/admin/experiences'),
    title: 'Experience Moderation',
    section: 'Admin Console',
  },
  { match: (p) => p.startsWith('/admin/analytics'), title: 'Analytics', section: 'Admin Console' },
  {
    match: (p) => p.startsWith('/admin/members'),
    title: 'Member Management',
    section: 'Admin Console',
  },
  { match: (p) => p === '/login', title: 'Sign In', section: 'Account' },
  { match: (p) => p === '/register', title: 'Create Account', section: 'Account' },
  { match: (p) => p === '/forgot-password', title: 'Forgot Password', section: 'Account' },
  { match: (p) => p === '/reset-password', title: 'Reset Password', section: 'Account' },
  { match: (p) => p === '/pending-approval', title: 'Account Status', section: 'Account' },
];

export function getPageHeaderMeta(pathname: string): { title: string; section: string } {
  const found = ROUTE_PAGE_TITLES.find((entry) => entry.match(pathname));
  return found ?? { title: webEnv.appName, section: 'Portal' };
}
