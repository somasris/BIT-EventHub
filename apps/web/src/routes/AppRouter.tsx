import { BrowserRouter, Route, Routes } from 'react-router-dom';
import {
  GuestOnlyRoute,
  ProtectedAdminRoute,
  ProtectedMemberRoute,
} from '../components/RouteGuards';
import { RootLayout } from '../layouts/RootLayout';
import { EventDetailPage } from '../pages/EventDetailPage';
import { ExperienceDetailPage } from '../pages/ExperienceDetailPage';
import { ExperiencesPage } from '../pages/ExperiencesPage';
import { ExploreEventsPage } from '../pages/ExploreEventsPage';
import { ForgotPasswordPage } from '../pages/ForgotPasswordPage';
import { HomePage } from '../pages/HomePage';
import { LoginPage } from '../pages/LoginPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { PendingApprovalPage } from '../pages/PendingApprovalPage';
import { PublicMemberProfilePage } from '../pages/PublicMemberProfilePage';
import { RegisterPage } from '../pages/RegisterPage';
import { ResetPasswordPage } from '../pages/ResetPasswordPage';
import { AdminAnalyticsPage } from '../pages/admin/AdminAnalyticsPage';
import { AdminCreateEventPage } from '../pages/admin/AdminCreateEventPage';
import { AdminDashboardPage } from '../pages/admin/AdminDashboardPage';
import { AdminEditEventPage } from '../pages/admin/AdminEditEventPage';
import { AdminEventsPage } from '../pages/admin/AdminEventsPage';
import { AdminExperiencesPage } from '../pages/admin/AdminExperiencesPage';
import { AdminExtractionHistoryPage } from '../pages/admin/AdminExtractionHistoryPage';
import { AdminExtractionPage } from '../pages/admin/AdminExtractionPage';
import { AdminExtractionReviewPage } from '../pages/admin/AdminExtractionReviewPage';
import { AdminMemberDetailPage } from '../pages/admin/AdminMemberDetailPage';
import { AdminMembersPage } from '../pages/admin/AdminMembersPage';
import { AdminParticipationPage } from '../pages/admin/AdminParticipationPage';
import { AdminParticipationRecordsPage } from '../pages/admin/AdminParticipationRecordsPage';
import { AdminSuggestionReviewPage } from '../pages/admin/AdminSuggestionReviewPage';
import { AdminSuggestionsPage } from '../pages/admin/AdminSuggestionsPage';
import { AchievementFormPage } from '../pages/member/AchievementFormPage';
import { CreateTeamPage } from '../pages/member/CreateTeamPage';
import { EventCalendarPage } from '../pages/member/EventCalendarPage';
import { ExperienceFormPage } from '../pages/member/ExperienceFormPage';
import { JoinRequestsPage } from '../pages/member/JoinRequestsPage';
import { MemberDashboardPage } from '../pages/member/MemberDashboardPage';
import { MyAchievementsPage } from '../pages/member/MyAchievementsPage';
import { MyExperiencesPage } from '../pages/member/MyExperiencesPage';
import { MyParticipationPage } from '../pages/member/MyParticipationPage';
import { MySuggestionsPage } from '../pages/member/MySuggestionsPage';
import { MyTeamsPage } from '../pages/member/MyTeamsPage';
import { NotificationsPage } from '../pages/member/NotificationsPage';
import { ParticipationFormPage } from '../pages/member/ParticipationFormPage';
import { ProfilePage } from '../pages/member/ProfilePage';
import { SavedEventsPage } from '../pages/member/SavedEventsPage';
import { SubmitSuggestionPage } from '../pages/member/SubmitSuggestionPage';
import { TeamDetailPage } from '../pages/member/TeamDetailPage';
import { TeamDiscoverPage } from '../pages/member/TeamDiscoverPage';

export function AppRouter() {
  return (
    <BrowserRouter>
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
    </BrowserRouter>
  );
}
