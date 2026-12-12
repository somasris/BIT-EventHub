import type { AdminAnalyticsDto } from '@bit-event-hub/shared';

export interface BarDatum {
  label: string;
  value: number;
  sublabel?: string;
}

export function HorizontalBarChart({
  title,
  items,
  emptyMessage = 'No records available in this breakdown.',
  barClassName = 'bg-blue-600 dark:bg-blue-500',
}: {
  title: string;
  items: BarDatum[];
  emptyMessage?: string;
  barClassName?: string;
}) {
  if (items.length === 0) {
    return (
      <div className="surface-card p-5">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h3>
        <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">{emptyMessage}</p>
      </div>
    );
  }

  const maxVal = Math.max(1, ...items.map((item) => item.value));
  const totalSum = items.reduce((acc, item) => acc + item.value, 0);

  return (
    <div className="surface-card p-5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h3>
        <span className="text-xs text-slate-500 dark:text-slate-400">Total: {totalSum}</span>
      </div>

      <div className="mt-4 space-y-3" role="list" aria-label={title}>
        {items.map((item) => {
          const widthPct =
            item.value === 0 ? 0 : Math.max(4, Math.round((item.value / maxVal) * 100));
          return (
            <div key={item.label} className="space-y-1" role="listitem">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-medium text-slate-700 dark:text-slate-200">
                  {item.label}
                </span>
                <span className="shrink-0 font-semibold text-slate-900 dark:text-white">
                  {item.value}
                  {item.sublabel ? (
                    <span className="ml-1 font-normal text-slate-500 dark:text-slate-400">
                      ({item.sublabel})
                    </span>
                  ) : null}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className={`h-full rounded-full transition-all ${barClassName}`}
                  style={{ width: `${widthPct}%` }}
                  aria-label={`${item.label}: ${item.value}`}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const SERIES = [
  {
    key: 'registrations' as const,
    label: 'Members Joined',
    fillClass: 'fill-blue-600 dark:fill-blue-400',
    dotClass: 'bg-blue-600 dark:bg-blue-400',
  },
  {
    key: 'eventsCreated' as const,
    label: 'Events Created',
    fillClass: 'fill-emerald-600 dark:fill-emerald-400',
    dotClass: 'bg-emerald-600 dark:bg-emerald-400',
  },
  {
    key: 'participations' as const,
    label: 'Participations',
    fillClass: 'fill-amber-500 dark:fill-amber-400',
    dotClass: 'bg-amber-500 dark:bg-amber-400',
  },
  {
    key: 'achievements' as const,
    label: 'Achievements',
    fillClass: 'fill-violet-600 dark:fill-violet-400',
    dotClass: 'bg-violet-600 dark:bg-violet-400',
  },
];

export function MonthlyTrendsChart({ trends }: { trends: AdminAnalyticsDto['monthlyTrends'] }) {
  if (trends.length === 0) {
    return (
      <div className="surface-card p-5">
        <h3 className="text-base font-semibold text-slate-900 dark:text-white">
          Monthly Activity Trends
        </h3>
        <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
          No monthly trend buckets available for the selected range.
        </p>
      </div>
    );
  }

  const maxValue = Math.max(
    1,
    ...trends.flatMap((t) => [t.registrations, t.eventsCreated, t.participations, t.achievements]),
  );

  const chartHeight = 170;
  const groupWidth = 96;
  const svgWidth = Math.max(480, trends.length * groupWidth + 40);
  const barWidth = 14;
  const barGap = 4;

  return (
    <div className="surface-card space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Monthly Activity Trends
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Zero values reflect 0 recorded items in that calendar month.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
          {SERIES.map((s) => (
            <span key={s.key} className="inline-flex items-center gap-1.5">
              <span className={`h-2.5 w-2.5 rounded-xs ${s.dotClass}`} />
              {s.label}
            </span>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${svgWidth} ${chartHeight + 36}`}
          className="h-56 w-full min-w-[480px]"
          role="img"
          aria-label="Monthly trends for registrations, events, participation, and achievements"
        >
          {[0, 0.5, 1].map((ratio) => {
            const y = chartHeight - ratio * (chartHeight - 20) + 10;
            const labelVal = Math.round(ratio * maxValue);
            return (
              <g key={ratio}>
                <line
                  x1={32}
                  y1={y}
                  x2={svgWidth - 8}
                  y2={y}
                  className="stroke-slate-200 dark:stroke-slate-800"
                  strokeDasharray="3 3"
                />
                <text
                  x={26}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-500 text-[10px] dark:fill-slate-400"
                >
                  {labelVal}
                </text>
              </g>
            );
          })}

          {trends.map((bucket, idx) => {
            const groupX = 44 + idx * groupWidth;
            return (
              <g key={bucket.month}>
                {SERIES.map((s, sIdx) => {
                  const val = bucket[s.key];
                  const usableHeight = chartHeight - 20;
                  const h = val === 0 ? 2 : Math.max(4, (val / maxValue) * usableHeight);
                  const x = groupX + sIdx * (barWidth + barGap);
                  const y = chartHeight + 10 - h;
                  return (
                    <rect
                      key={s.key}
                      x={x}
                      y={y}
                      width={barWidth}
                      height={h}
                      rx={3}
                      className={val === 0 ? 'fill-slate-200 dark:fill-slate-800' : s.fillClass}
                    >
                      <title>{`${bucket.label} — ${s.label}: ${val}`}</title>
                    </rect>
                  );
                })}
                <text
                  x={groupX + 32}
                  y={chartHeight + 28}
                  textAnchor="middle"
                  className="fill-slate-600 text-[11px] font-medium dark:fill-slate-300"
                >
                  {bucket.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
