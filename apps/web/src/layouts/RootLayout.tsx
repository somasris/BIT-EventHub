import { Outlet } from 'react-router-dom';
import { BrandHeader } from '../components/BrandHeader';

export function RootLayout() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <BrandHeader />
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-10">
        <Outlet />
      </main>
      <footer className="border-t border-slate-800/80 py-5 text-center text-xs text-slate-500">
        BIT Event Hub • Phase 0 Foundation • Application features begin in Phase 1
      </footer>
    </div>
  );
}
