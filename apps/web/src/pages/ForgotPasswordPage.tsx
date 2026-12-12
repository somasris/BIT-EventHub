import { forgotPasswordSchema } from '@bit-event-hub/shared';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AlertBanner } from '../components/AlertBanner';
import { FormField, INPUT_CLASS } from '../components/FormField';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { ApiClientError } from '../services/apiClient';
import { authApi, type EmailDeliveryInfo } from '../services/authApi';
import { webEnv } from '../services/env';

export function ForgotPasswordPage() {
  useDocumentTitle(`Forgot Password — ${webEnv.appName}`);

  const [email, setEmail] = useState('');
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    message: string;
    emailDelivery: EmailDeliveryInfo;
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setFieldError(undefined);
    setSubmitError(null);

    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message ?? 'Invalid email address.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await authApi.forgotPassword(parsed.data);
      setResult(response);
    } catch (error) {
      setSubmitError(
        error instanceof ApiClientError
          ? error.message
          : 'Unable to process password reset request.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-md py-6">
      <div className="surface-card p-7">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Reset your password</h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
          Enter your registered email address to request a time-limited password reset token.
        </p>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4" noValidate>
          {submitError ? <AlertBanner variant="error">{submitError}</AlertBanner> : null}

          {result ? (
            <div className="space-y-3">
              <AlertBanner variant="info">{result.message}</AlertBanner>
              {result.emailDelivery.mode === 'unconfigured' ? (
                <AlertBanner variant="warning" title="SMTP Not Configured">
                  Outgoing email delivery is disabled in this environment (SMTP_HOST / SMTP_FROM are
                  not configured), so no email was transmitted. Configure local SMTP (such as
                  Mailpit) to deliver reset links in development.
                </AlertBanner>
              ) : null}
            </div>
          ) : null}

          <FormField id="forgot-email" label="Email address" error={fieldError} required>
            <input
              id="forgot-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@college.edu"
              className={INPUT_CLASS}
            />
          </FormField>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
          >
            {isSubmitting ? 'Submitting request...' : 'Request password reset'}
          </button>
        </form>

        <div className="mt-6 flex items-center justify-between border-t border-slate-200 pt-4 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
          <Link
            to="/login"
            className="text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
          >
            Back to Sign in
          </Link>
          <Link
            to="/reset-password"
            className="text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
          >
            Have a reset token?
          </Link>
        </div>
      </div>
    </div>
  );
}
