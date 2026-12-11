import { Link } from 'react-router-dom';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { webEnv } from '../services/env';

export function NotFoundPage() {
  useDocumentTitle(`Page Not Found — ${webEnv.appName}`);

  return (
    <div className="mx-auto max-w-lg rounded-xl border border-slate-800 bg-slate-900/50 p-8 text-center">
      <h1 className="text-2xl font-bold text-white">Page Not Found</h1>
      <p className="mt-2 text-sm text-slate-400">
        The requested route does not exist in BIT Event Hub.
      </p>
      <Link
        to="/"
        className="mt-5 inline-block rounded-lg bg-indigo-500 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-400"
      >
        Return Home
      </Link>
    </div>
  );
}
