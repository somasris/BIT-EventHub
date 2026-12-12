import { useApiHealth } from '../features/health/useApiHealth';
import { webEnv } from '../services/env';

export function ApiStatusCard() {
  const { data, error, isLoading, isFetching, refetch } = useApiHealth();

  return (
    <section aria-labelledby="api-status-heading" className="surface-card p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2
            id="api-status-heading"
            className="text-base font-semibold text-slate-900 dark:text-white"
          >
            API Connectivity Check
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Target endpoint:{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-800 dark:bg-slate-800 dark:text-slate-200">
              {webEnv.apiBaseUrl}/health
            </code>
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refetch()}
          disabled={isFetching}
          className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
        >
          {isFetching ? 'Checking...' : 'Re-check Connection'}
        </button>
      </div>

      <div className="surface-subtle mt-5 p-4">
        {isLoading ? (
          <p className="text-sm text-slate-600 dark:text-slate-300">Connecting to backend API...</p>
        ) : error ? (
          <div className="space-y-1">
            <p className="text-sm font-medium text-rose-600 dark:text-rose-400">API Unreachable</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {error instanceof Error ? error.message : 'Unable to reach backend API.'}
            </p>
          </div>
        ) : data ? (
          <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                API Status
              </dt>
              <dd className="mt-1 font-medium text-emerald-700 dark:text-emerald-400">
                {data.status.toUpperCase()}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Environment
              </dt>
              <dd className="mt-1 font-medium text-slate-800 dark:text-slate-200">
                {data.environment}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Database
              </dt>
              <dd className="mt-1 font-medium text-slate-800 dark:text-slate-200">
                {data.database.status}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Service Version
              </dt>
              <dd className="mt-1 font-medium text-slate-800 dark:text-slate-200">
                {data.version}
              </dd>
            </div>
          </dl>
        ) : null}
      </div>
    </section>
  );
}
