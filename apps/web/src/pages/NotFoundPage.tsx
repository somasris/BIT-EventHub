import { Link } from 'react-router-dom';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { webEnv } from '../services/env';

export function NotFoundPage() {
  useDocumentTitle(`Page Not Found — ${webEnv.appName}`);

  return (
    <div className="surface-card mx-auto max-w-lg p-8 text-center">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Page Not Found</h1>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
        The requested route does not exist in BIT Event Hub.
      </p>
      <Link
        to="/"
        className="mt-5 inline-block rounded-lg bg-slate-950 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
      >
        Return Home
      </Link>
    </div>
  );
}
