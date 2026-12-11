import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { AlertBanner } from './AlertBanner';
import { useAuth } from '../features/auth/useAuth';

function LoadingScreen() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center">
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 px-6 py-4 text-sm text-slate-300">
        Verifying your session...
      </div>
    </div>
  );
}

export function GuestOnlyRoute() {
  const { isAuthenticated, isLoading, user } = useAuth();

  if (isLoading) {
    return <LoadingScreen />;
  }

  if (isAuthenticated && user) {
    return <Navigate to={user.role === 'ADMIN' ? '/admin' : '/dashboard'} replace />;
  }

  return <Outlet />;
}

export function ProtectedMemberRoute() {
  const { isAuthenticated, isLoading, user } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <LoadingScreen />;
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (!isAuthenticated || user.status !== 'ACTIVE') {
    return <Navigate to="/pending-approval" replace />;
  }

  return <Outlet />;
}

export function ProtectedAdminRoute() {
  const { isAuthenticated, isAdmin, isLoading, user } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <LoadingScreen />;
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (!isAuthenticated || user.status !== 'ACTIVE') {
    return <Navigate to="/pending-approval" replace />;
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-xl py-10">
        <AlertBanner variant="error" title="Administrator Access Required">
          You are signed in as a member, so you do not have permission to access administrative
          controls.
        </AlertBanner>
      </div>
    );
  }

  return <Outlet />;
}
