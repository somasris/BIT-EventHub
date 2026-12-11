import { Outlet } from 'react-router-dom';
import { BrandHeader } from '../components/BrandHeader';

export function RootLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      <BrandHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">
        <Outlet />
      </main>
      <footer className="border-t border-slate-800/80 py-5 text-center text-xs text-slate-500">
        BIT Event Hub • Phase 1: Authentication &amp; Member Management
      </footer>
    </div>
  );
}
