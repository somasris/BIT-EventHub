import { Clock } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { webEnv } from '../services/env';

export function PendingApprovalPage() {
  useDocumentTitle(`Pending Approval — ${webEnv.appName}`);
  const location = useLocation();
  const state = location.state as {
    email?: string;
    name?: string;
    justRegistered?: boolean;
  } | null;

  return (
    <div className="mx-auto max-w-lg py-10">
      <div className="rounded-xl border border-amber-300 bg-white p-8 text-center shadow-xs dark:border-amber-500/30 dark:bg-slate-900 dark:shadow-none">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
          <Clock className="h-6 w-6" />
        </div>

        <h1 className="mt-4 text-2xl font-bold text-slate-900 dark:text-white">
          Account Pending Approval
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          {state?.justRegistered
            ? `Thank you${state.name ? `, ${state.name}` : ''}. Your registration has been received.`
            : 'Your BIT Event Hub account is currently awaiting administrator review.'}
        </p>

        {state?.email ? (
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Registered email:{' '}
            <span className="font-medium text-slate-800 dark:text-slate-200">{state.email}</span>
          </p>
        ) : null}

        <div className="surface-subtle mt-5 space-y-1.5 p-4 text-left text-xs text-slate-600 dark:text-slate-300">
          <p className="font-semibold text-slate-800 dark:text-slate-200">What happens next?</p>
          <p>1. A BIT group administrator reviews your registration request.</p>
          <p>2. Once your status becomes ACTIVE, you can sign in to access the member portal.</p>
          <p>3. Pending accounts cannot access member dashboards or protected resources.</p>
        </div>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            to="/login"
            className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
          >
            Back to Sign In
          </Link>
          <Link
            to="/"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Return Home
          </Link>
        </div>
      </div>
    </div>
  );
}
