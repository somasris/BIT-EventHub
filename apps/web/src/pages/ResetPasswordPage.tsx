import { resetPasswordSchema } from '@bit-event-hub/shared';
import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertBanner } from '../components/AlertBanner';
import { FormField, INPUT_CLASS } from '../components/FormField';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { ApiClientError } from '../services/apiClient';
import { authApi } from '../services/authApi';
import { webEnv } from '../services/env';

export function ResetPasswordPage() {
  useDocumentTitle(`Choose New Password — ${webEnv.appName}`);
  const [searchParams] = useSearchParams();

  const [token, setToken] = useState(searchParams.get('token') ?? '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setFieldErrors({});
    setFormError(null);
    setSuccessMessage(null);

    const parsed = resetPasswordSchema.safeParse({ token, password, confirmPassword });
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
      const res = await authApi.resetPassword(parsed.data);
      setSuccessMessage(res.message);
      setPassword('');
      setConfirmPassword('');
    } catch (error) {
      setFormError(
        error instanceof ApiClientError ? error.message : 'Unable to reset password right now.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-md py-6">
      <div className="surface-card p-7">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Set a new password</h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
          Use your reset token to set a strong new password for your account.
        </p>

        {successMessage ? (
          <div className="mt-6 space-y-4">
            <AlertBanner variant="success">{successMessage}</AlertBanner>
            <Link
              to="/login"
              className="block w-full rounded-lg bg-slate-950 px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
            >
              Sign in with new password
            </Link>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4" noValidate>
            {formError ? <AlertBanner variant="error">{formError}</AlertBanner> : null}

            <FormField id="reset-token" label="Reset token" error={fieldErrors.token} required>
              <input
                id="reset-token"
                type="text"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste your password reset token"
                className={INPUT_CLASS}
              />
            </FormField>

            <FormField
              id="reset-password"
              label="New password"
              hint="Min 10 chars with uppercase, lowercase, and a number."
              error={fieldErrors.password}
              required
            >
              <input
                id="reset-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={INPUT_CLASS}
              />
            </FormField>

            <FormField
              id="reset-confirm"
              label="Confirm new password"
              error={fieldErrors.confirmPassword}
              required
            >
              <input
                id="reset-confirm"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className={INPUT_CLASS}
              />
            </FormField>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
            >
              {isSubmitting ? 'Updating password...' : 'Reset password'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
