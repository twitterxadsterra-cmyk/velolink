import React, { useMemo, useState } from 'react';
import type { AnalyticsEventRecord, SmartLinkRecord } from '../types';
import { Card } from '../components/UI';
import { AreaChart, BreakdownBars, type SeriesPoint } from '../components/Charts';

export function AnalyticsPage({
  links,
  events,
}: {
  links: SmartLinkRecord[];
  events: AnalyticsEventRecord[];
}) {
  const [range, setRange] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const todayKey = new Date().toISOString().slice(0, 10);

  const totalClicks = links.reduce((a, b) => a + Number(b.click_count || 0), 0);
  const verified = links.reduce((a, b) => a + Number(b.verified_clicks || 0), 0);
  const estimated = links.reduce((a, b) => a + Number(b.estimated_clicks || 0), 0);
  const todayClicks = events.filter((e) => e.day_key === todayKey).length;

  const points: SeriesPoint[] = useMemo(() => {
    const now = new Date();
    if (range === 'daily') {
      return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(now);
        d.setDate(now.getDate() - (6 - i));
        const key = d.toISOString().slice(0, 10);
        const rows = events.filter((e) => e.day_key === key);
        return { label: key.slice(5), total: rows.length, verified: rows.filter((r) => r.verified).length };
      });
    }
    if (range === 'weekly') {
      return Array.from({ length: 4 }, (_, i) => {
        const end = new Date(now);
        end.setDate(now.getDate() - (3 - i) * 7);
        const start = new Date(end);
        start.setDate(end.getDate() - 6);
        const sKey = start.toISOString().slice(0, 10);
        const eKey = end.toISOString().slice(0, 10);
        const rows = events.filter((e) => e.day_key >= sKey && e.day_key <= eKey);
        return { label: `W${i + 1}`, total: rows.length, verified: rows.filter((r) => r.verified).length };
      });
    }
    return Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
      const prefix = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const rows = events.filter((e) => e.day_key.startsWith(prefix));
      return {
        label: d.toLocaleString('en-US', { month: 'short' }),
        total: rows.length,
        verified: rows.filter((r) => r.verified).length,
      };
    });
  }, [events, range]);

  const byType = [
    { label: 'Smart Links', value: links.filter((l) => l.link_type === 'SMART').reduce((a, b) => a + Number(b.click_count), 0), color: '#6d28d9' },
    { label: 'Video Pages', value: links.filter((l) => l.link_type === 'VIDEO').reduce((a, b) => a + Number(b.click_count), 0), color: '#e11d48' },
    { label: 'Image Pages', value: links.filter((l) => l.link_type === 'IMAGE').reduce((a, b) => a + Number(b.click_count), 0), color: '#0284c7' },
    { label: 'Double Links', value: links.filter((l) => l.link_type === 'DOUBLE_LINK').reduce((a, b) => a + Number(b.click_count), 0), color: '#d97706' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Analytics</h2>
        <p className="text-sm text-slate-500">Privacy-conscious metrics distinguishing verified human continues from estimated hits.</p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Total Clicks" value={String(totalClicks)} />
        <Stat label="Today's Clicks" value={String(todayClicks)} />
        <Stat label="Verified Continues" value={String(verified)} />
        <Stat label="Estimated Hits" value={String(estimated)} />
      </div>

      <Card className="p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-base font-bold">Click Trend</h3>
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-800">
            {(['daily', 'weekly', 'monthly'] as const).map((r) => (
              <button
                key={r}
                onClick={() => setRange(r)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize ${
                  range === r ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white' : 'text-slate-600'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>
        <AreaChart points={points} />
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <h3 className="text-base font-bold mb-4">Clicks by Link Type</h3>
          <BreakdownBars items={byType} />
        </Card>

        <Card className="p-6">
          <h3 className="text-base font-bold mb-4">Recent Activity</h3>
          {events.length === 0 ? (
            <p className="text-sm text-slate-500">No events recorded yet.</p>
          ) : (
            <div className="space-y-2.5 max-h-64 overflow-y-auto">
              {events.slice(0, 12).map((ev) => (
                <div key={ev.id} className="flex items-center justify-between text-xs border-b border-slate-100 pb-2 dark:border-slate-800">
                  <div>
                    <p className="font-mono font-semibold text-slate-800 dark:text-slate-200">/{ev.slug}</p>
                    <p className="text-slate-500">{ev.source.replace('_', ' ')} • {ev.day_key}</p>
                  </div>
                  <span className={`font-semibold ${ev.verified ? 'text-emerald-600' : 'text-slate-500'}`}>
                    {ev.verified ? 'Verified' : 'Estimated'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card className="p-4">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white">{value}</p>
    </Card>
  );
}
