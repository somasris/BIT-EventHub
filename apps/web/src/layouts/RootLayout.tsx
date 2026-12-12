import { Outlet } from 'react-router-dom';
import { BrandHeader } from '../components/BrandHeader';

export function RootLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <BrandHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-7 sm:px-6 lg:py-8">
        <Outlet />
      </main>
      <footer className="border-t border-slate-200 bg-white/70 py-5 text-center text-xs text-slate-500 dark:border-slate-800/80 dark:bg-slate-950 dark:text-slate-400">
        BIT Event Hub • Verified Event Discovery &amp; Member Portal
      </footer>
    </div>
  );
}
