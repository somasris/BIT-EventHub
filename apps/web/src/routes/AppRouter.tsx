import { BrowserRouter, Route, Routes } from 'react-router-dom';
import {
  GuestOnlyRoute,
  ProtectedAdminRoute,
  ProtectedMemberRoute,
} from '../components/RouteGuards';
import { RootLayout } from '../layouts/RootLayout';
import { EventDetailPage } from '../pages/EventDetailPage';
import { ExploreEventsPage } from '../pages/ExploreEventsPage';
import { ForgotPasswordPage } from '../pages/ForgotPasswordPage';
import { HomePage } from '../pages/HomePage';
import { LoginPage } from '../pages/LoginPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { PendingApprovalPage } from '../pages/PendingApprovalPage';
import { RegisterPage } from '../pages/RegisterPage';
import { ResetPasswordPage } from '../pages/ResetPasswordPage';
import { AdminCreateEventPage } from '../pages/admin/AdminCreateEventPage';
import { AdminDashboardPage } from '../pages/admin/AdminDashboardPage';
import { AdminEditEventPage } from '../pages/admin/AdminEditEventPage';
import { AdminEventsPage } from '../pages/admin/AdminEventsPage';
import { AdminExtractionHistoryPage } from '../pages/admin/AdminExtractionHistoryPage';
import { AdminExtractionPage } from '../pages/admin/AdminExtractionPage';
import { AdminExtractionReviewPage } from '../pages/admin/AdminExtractionReviewPage';
import { AdminMemberDetailPage } from '../pages/admin/AdminMemberDetailPage';
import { AdminMembersPage } from '../pages/admin/AdminMembersPage';
import { AdminSuggestionReviewPage } from '../pages/admin/AdminSuggestionReviewPage';
import { AdminSuggestionsPage } from '../pages/admin/AdminSuggestionsPage';
import { EventCalendarPage } from '../pages/member/EventCalendarPage';
import { MemberDashboardPage } from '../pages/member/MemberDashboardPage';
import { MySuggestionsPage } from '../pages/member/MySuggestionsPage';
import { ProfilePage } from '../pages/member/ProfilePage';
import { SavedEventsPage } from '../pages/member/SavedEventsPage';
import { SubmitSuggestionPage } from '../pages/member/SubmitSuggestionPage';

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<RootLayout />}>
          {/* Public routes */}
          <Route path="/" element={<HomePage />} />
          <Route path="/events" element={<ExploreEventsPage />} />
          <Route path="/events/:slug" element={<EventDetailPage />} />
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
            <Route path="/saved-events" element={<SavedEventsPage />} />
            <Route path="/calendar" element={<EventCalendarPage />} />
            <Route path="/suggestions" element={<MySuggestionsPage />} />
            <Route path="/suggestions/new" element={<SubmitSuggestionPage />} />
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
            <Route path="/admin/members" element={<AdminMembersPage />} />
            <Route path="/admin/members/:id" element={<AdminMemberDetailPage />} />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
