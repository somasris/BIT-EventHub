import type { ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';

interface AlertBannerProps {
  variant: 'error' | 'success' | 'info' | 'warning';
  title?: string;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<AlertBannerProps['variant'], string> = {
  error: 'border-rose-500/40 bg-rose-500/10 text-rose-200',
  success: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200',
  info: 'border-indigo-500/40 bg-indigo-500/10 text-indigo-200',
  warning: 'border-amber-500/40 bg-amber-500/10 text-amber-200',
};

export function AlertBanner({ variant, title, children }: AlertBannerProps) {
  const Icon = variant === 'success' ? CheckCircle2 : variant === 'info' ? Info : AlertCircle;

  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${VARIANT_CLASSES[variant]}`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="space-y-1">
        {title ? <p className="font-semibold">{title}</p> : null}
        <div className="text-sm opacity-95">{children}</div>
      </div>
    </div>
  );
}
