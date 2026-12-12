import { loginSchema } from '@bit-event-hub/shared';
import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertBanner } from '../components/AlertBanner';
import { FormField, INPUT_CLASS } from '../components/FormField';
import { useAuth } from '../features/auth/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { ApiClientError } from '../services/apiClient';
import { authApi } from '../services/authApi';
import { webEnv } from '../services/env';

export function LoginPage() {
  useDocumentTitle(`Sign In — ${webEnv.appName}`);
  const navigate = useNavigate();
  const location = useLocation();
  const { setAuthenticatedUser } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const redirectTo = (location.state as { from?: string } | null)?.from;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setFieldErrors({});
    setFormError(null);

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? '');
        if (key && !nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await authApi.login(parsed.data);
      setAuthenticatedUser(res.user);
      const target = redirectTo || (res.user.role === 'ADMIN' ? '/admin' : '/dashboard');
      navigate(target, { replace: true });
    } catch (error) {
      if (error instanceof ApiClientError) {
        if (error.code === 'ACCOUNT_PENDING_APPROVAL') {
          navigate('/pending-approval', { state: { email: parsed.data.email } });
          return;
        }
        setFormError(error.message);
      } else {
        setFormError('Unable to sign in right now. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-md py-6">
      <div className="surface-card p-7">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Sign in to {webEnv.appName}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Access your BIT member portal or administrator console.
          </p>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4" noValidate>
          {formError ? <AlertBanner variant="error">{formError}</AlertBanner> : null}

          <FormField id="login-email" label="Email address" error={fieldErrors.email} required>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@college.edu"
              className={INPUT_CLASS}
            />
          </FormField>

          <FormField id="login-password" label="Password" error={fieldErrors.password} required>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className={INPUT_CLASS}
            />
          </FormField>

          <div className="flex items-center justify-end">
            <Link
              to="/forgot-password"
              className="text-xs font-medium text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
            >
              Forgot your password?
            </Link>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
          >
            {isSubmitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <p className="mt-6 border-t border-slate-200 pt-4 text-center text-sm text-slate-600 dark:border-slate-800 dark:text-slate-400">
          New to the BIT group?{' '}
          <Link
            to="/register"
            className="font-medium text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
          >
            Create a member account
          </Link>
        </p>
      </div>
    </div>
  );
}
