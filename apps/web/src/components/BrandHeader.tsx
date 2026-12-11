import { Link } from 'react-router-dom';
import { webEnv } from '../services/env';

export function BrandHeader() {
  return (
    <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
        <Link to="/" className="flex items-center gap-3 text-slate-100 hover:text-white">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-500 font-bold text-white">
            B
          </span>
          <div>
            <p className="text-base font-semibold tracking-tight">{webEnv.appName}</p>
            <p className="text-xs text-slate-400">Phase 0 • Foundation Shell</p>
          </div>
        </Link>

        <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300">
          Architecture Setup
        </span>
      </div>
    </header>
  );
}
