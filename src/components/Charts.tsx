import React from 'react';

export interface SeriesPoint {
  label: string;
  total: number;
  verified: number;
}

export function AreaChart({ points }: { points: SeriesPoint[] }) {
  const max = Math.max(1, ...points.map((p) => p.total));
  const w = 640;
  const h = 190;
  const padX = 28;
  const padY = 18;
  const innerW = w - padX * 2;
  const innerH = h - padY * 2;

  const coords = points.map((p, idx) => {
    const x = points.length > 1 ? padX + (idx / (points.length - 1)) * innerW : w / 2;
    const y = padY + innerH * (1 - p.total / max);
    return { x, y, ...p };
  });

  const linePath = coords
    .map((c, i) => (i === 0 ? `M ${c.x} ${c.y}` : `L ${c.x} ${c.y}`))
    .join(' ');
  const fillPath = coords.length
    ? `${linePath} L ${coords[coords.length - 1].x} ${padY + innerH} L ${coords[0].x} ${padY + innerH} Z`
    : '';

  return (
    <div className="w-full overflow-hidden">
      <svg viewBox={`0 0 ${w} ${h + 24}`} className="w-full h-auto">
        <defs>
          <linearGradient id="vlArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6d28d9" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#6d28d9" stopOpacity="0.01" />
          </linearGradient>
        </defs>
        {[0, 0.33, 0.66, 1].map((t) => {
          const y = padY + innerH * t;
          return <line key={t} x1={padX} y1={y} x2={w - padX} y2={y} stroke="#e2e8f0" strokeWidth="1" />;
        })}
        {fillPath && <path d={fillPath} fill="url(#vlArea)" />}
        {linePath && <path d={linePath} fill="none" stroke="#6d28d9" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />}
        {coords.map((c, i) => (
          <g key={i}>
            <circle cx={c.x} cy={c.y} r="4" fill="#6d28d9" />
            <circle cx={c.x} cy={c.y} r="2" fill="#ffffff" />
            <text
              x={c.x}
              y={h + 14}
              textAnchor="middle"
              className="fill-slate-500 text-[10px]"
            >
              {c.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

export function BreakdownBars({
  items,
}: {
  items: { label: string; value: number; color: string }[];
}) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <div className="space-y-3">
      {items.map((item) => (
        <div key={item.label}>
          <div className="mb-1 flex items-center justify-between text-xs font-medium">
            <span className="text-slate-700 dark:text-slate-300">{item.label}</span>
            <span className="font-mono text-slate-500">{item.value}</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{ width: `${Math.max(item.value > 0 ? 4 : 0, (item.value / max) * 100)}%`, backgroundColor: item.color }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
