import { Suspense, lazy, type ComponentType } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import {
  GuestOnlyRoute,
  ProtectedAdminRoute,
  ProtectedMemberRoute,
} from '../components/RouteGuards';
import { RootLayout } from '../layouts/RootLayout';
import { HomePage } from '../pages/HomePage';

function lazyNamed<T extends Record<string, unknown>, K extends keyof T>(
  loader: () => Promise<T>,
  exportName: K,
) {
  return lazy(async () => {
    const mod = await loader();
    return { default: mod[exportName] as ComponentType<object> };
  });
}

// Public & Auth Pages (lazy-loaded per route)
const ExploreEventsPage = lazyNamed(
  () => import('../pages/ExploreEventsPage'),
  'ExploreEventsPage',
);
const EventDetailPage = lazyNamed(() => import('../pages/EventDetailPage'), 'EventDetailPage');
const ExperiencesPage = lazyNamed(() => import('../pages/ExperiencesPage'), 'ExperiencesPage');
const ExperienceDetailPage = lazyNamed(
  () => import('../pages/ExperienceDetailPage'),
  'ExperienceDetailPage',
);
const PublicMemberProfilePage = lazyNamed(
  () => import('../pages/PublicMemberProfilePage'),
  'PublicMemberProfilePage',
);
const PendingApprovalPage = lazyNamed(
  () => import('../pages/PendingApprovalPage'),
  'PendingApprovalPage',
);
const LoginPage = lazyNamed(() => import('../pages/LoginPage'), 'LoginPage');
const RegisterPage = lazyNamed(() => import('../pages/RegisterPage'), 'RegisterPage');
const ForgotPasswordPage = lazyNamed(
  () => import('../pages/ForgotPasswordPage'),
  'ForgotPasswordPage',
);
const ResetPasswordPage = lazyNamed(
  () => import('../pages/ResetPasswordPage'),
  'ResetPasswordPage',
);
const NotFoundPage = lazyNamed(() => import('../pages/NotFoundPage'), 'NotFoundPage');

// Member Portal Pages
const MemberDashboardPage = lazyNamed(
  () => import('../pages/member/MemberDashboardPage'),
  'MemberDashboardPage',
);
const NotificationsPage = lazyNamed(
  () => import('../pages/member/NotificationsPage'),
  'NotificationsPage',
);
const SavedEventsPage = lazyNamed(
  () => import('../pages/member/SavedEventsPage'),
  'SavedEventsPage',
);
const EventCalendarPage = lazyNamed(
  () => import('../pages/member/EventCalendarPage'),
  'EventCalendarPage',
);
const MySuggestionsPage = lazyNamed(
  () => import('../pages/member/MySuggestionsPage'),
  'MySuggestionsPage',
);
const SubmitSuggestionPage = lazyNamed(
  () => import('../pages/member/SubmitSuggestionPage'),
  'SubmitSuggestionPage',
);
const MyTeamsPage = lazyNamed(() => import('../pages/member/MyTeamsPage'), 'MyTeamsPage');
const TeamDiscoverPage = lazyNamed(
  () => import('../pages/member/TeamDiscoverPage'),
  'TeamDiscoverPage',
);
const CreateTeamPage = lazyNamed(() => import('../pages/member/CreateTeamPage'), 'CreateTeamPage');
const JoinRequestsPage = lazyNamed(
  () => import('../pages/member/JoinRequestsPage'),
  'JoinRequestsPage',
);
const TeamDetailPage = lazyNamed(() => import('../pages/member/TeamDetailPage'), 'TeamDetailPage');
const MyParticipationPage = lazyNamed(
  () => import('../pages/member/MyParticipationPage'),
  'MyParticipationPage',
);
const ParticipationFormPage = lazyNamed(
  () => import('../pages/member/ParticipationFormPage'),
  'ParticipationFormPage',
);
const MyAchievementsPage = lazyNamed(
  () => import('../pages/member/MyAchievementsPage'),
  'MyAchievementsPage',
);
const AchievementFormPage = lazyNamed(
  () => import('../pages/member/AchievementFormPage'),
  'AchievementFormPage',
);
const MyExperiencesPage = lazyNamed(
  () => import('../pages/member/MyExperiencesPage'),
  'MyExperiencesPage',
);
const ExperienceFormPage = lazyNamed(
  () => import('../pages/member/ExperienceFormPage'),
  'ExperienceFormPage',
);
const ProfilePage = lazyNamed(() => import('../pages/member/ProfilePage'), 'ProfilePage');

// Admin Console Pages
const AdminDashboardPage = lazyNamed(
  () => import('../pages/admin/AdminDashboardPage'),
  'AdminDashboardPage',
);
const AdminEventsPage = lazyNamed(
  () => import('../pages/admin/AdminEventsPage'),
  'AdminEventsPage',
);
const AdminCreateEventPage = lazyNamed(
  () => import('../pages/admin/AdminCreateEventPage'),
  'AdminCreateEventPage',
);
const AdminEditEventPage = lazyNamed(
  () => import('../pages/admin/AdminEditEventPage'),
  'AdminEditEventPage',
);
const AdminExtractionPage = lazyNamed(
  () => import('../pages/admin/AdminExtractionPage'),
  'AdminExtractionPage',
);
const AdminExtractionHistoryPage = lazyNamed(
  () => import('../pages/admin/AdminExtractionHistoryPage'),
  'AdminExtractionHistoryPage',
);
const AdminExtractionReviewPage = lazyNamed(
  () => import('../pages/admin/AdminExtractionReviewPage'),
  'AdminExtractionReviewPage',
);
const AdminSuggestionsPage = lazyNamed(
  () => import('../pages/admin/AdminSuggestionsPage'),
  'AdminSuggestionsPage',
);
const AdminSuggestionReviewPage = lazyNamed(
  () => import('../pages/admin/AdminSuggestionReviewPage'),
  'AdminSuggestionReviewPage',
);
const AdminParticipationPage = lazyNamed(
  () => import('../pages/admin/AdminParticipationPage'),
  'AdminParticipationPage',
);
const AdminParticipationRecordsPage = lazyNamed(
  () => import('../pages/admin/AdminParticipationRecordsPage'),
  'AdminParticipationRecordsPage',
);
const AdminExperiencesPage = lazyNamed(
  () => import('../pages/admin/AdminExperiencesPage'),
  'AdminExperiencesPage',
);
const AdminAnalyticsPage = lazyNamed(
  () => import('../pages/admin/AdminAnalyticsPage'),
  'AdminAnalyticsPage',
);
const AdminMembersPage = lazyNamed(
  () => import('../pages/admin/AdminMembersPage'),
  'AdminMembersPage',
);
const AdminMemberDetailPage = lazyNamed(
  () => import('../pages/admin/AdminMemberDetailPage'),
  'AdminMemberDetailPage',
);

function RouteLoadingFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="surface-card flex min-h-48 items-center justify-center p-8 text-sm text-slate-600 dark:text-slate-300"
    >
      Loading view...
    </div>
  );
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Suspense fallback={<RouteLoadingFallback />}>
        <Routes>
          <Route element={<RootLayout />}>
            {/* Public routes */}
            <Route path="/" element={<HomePage />} />
            <Route path="/events" element={<ExploreEventsPage />} />
            <Route path="/events/:slug" element={<EventDetailPage />} />
            <Route path="/experiences" element={<ExperiencesPage />} />
            <Route path="/experiences/:id" element={<ExperienceDetailPage />} />
            <Route path="/members/:id" element={<PublicMemberProfilePage />} />
            <Route path="/pending-approval" element={<PendingApprovalPage />} />

            <Route element={<GuestOnlyRoute />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
            </Route>

            {/* Active Member routes */}
            <Route element={<ProtectedMemberRoute />}>
              <Route path="/dashboard" element={<MemberDashboardPage />} />
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/saved-events" element={<SavedEventsPage />} />
              <Route path="/calendar" element={<EventCalendarPage />} />
              <Route path="/suggestions" element={<MySuggestionsPage />} />
              <Route path="/suggestions/new" element={<SubmitSuggestionPage />} />
              <Route path="/teams" element={<MyTeamsPage />} />
              <Route path="/teams/discover" element={<TeamDiscoverPage />} />
              <Route path="/teams/new" element={<CreateTeamPage />} />
              <Route path="/teams/requests" element={<JoinRequestsPage />} />
              <Route path="/teams/:id" element={<TeamDetailPage />} />
              <Route path="/participation" element={<MyParticipationPage />} />
              <Route path="/participation/new" element={<ParticipationFormPage />} />
              <Route path="/participation/:id/edit" element={<ParticipationFormPage />} />
              <Route path="/achievements" element={<MyAchievementsPage />} />
              <Route path="/achievements/new" element={<AchievementFormPage />} />
              <Route path="/achievements/:id/edit" element={<AchievementFormPage />} />
              <Route path="/experiences/mine" element={<MyExperiencesPage />} />
              <Route path="/experiences/new" element={<ExperienceFormPage />} />
              <Route path="/experiences/:id/edit" element={<ExperienceFormPage />} />
              <Route path="/profile" element={<ProfilePage />} />
            </Route>

            {/* Active Admin routes */}
            <Route element={<ProtectedAdminRoute />}>
              <Route path="/admin" element={<AdminDashboardPage />} />
              <Route path="/admin/events" element={<AdminEventsPage />} />
              <Route path="/admin/events/new" element={<AdminCreateEventPage />} />
              <Route path="/admin/events/:id/edit" element={<AdminEditEventPage />} />
              <Route path="/admin/extractions" element={<AdminExtractionPage />} />
              <Route path="/admin/extractions/history" element={<AdminExtractionHistoryPage />} />
              <Route path="/admin/extractions/:id" element={<AdminExtractionReviewPage />} />
              <Route path="/admin/suggestions" element={<AdminSuggestionsPage />} />
              <Route path="/admin/suggestions/:id" element={<AdminSuggestionReviewPage />} />
              <Route path="/admin/participation" element={<AdminParticipationPage />} />
              <Route
                path="/admin/participation/records"
                element={<AdminParticipationRecordsPage />}
              />
              <Route path="/admin/experiences" element={<AdminExperiencesPage />} />
              <Route path="/admin/analytics" element={<AdminAnalyticsPage />} />
              <Route path="/admin/members" element={<AdminMembersPage />} />
              <Route path="/admin/members/:id" element={<AdminMemberDetailPage />} />
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
