import React from 'react';
import { ArrowUpRight, BarChart3, CheckCircle2, Image, Link2, PlayCircle, Plus, Repeat } from 'lucide-react';
import type { AnalyticsEventRecord, NavSection, SmartLinkRecord } from '../types';
import { shortUrlOf, extractHost } from '../lib/utils';
import { Card, CopyButton, EmptyState, StatusBadge, TypeBadge } from '../components/UI';
import { BreakdownBars } from '../components/Charts';

export function OverviewPage({
  links,
  events,
  defaultDomain,
  onNavigate,
  onCopied,
}: {
  links: SmartLinkRecord[];
  events: AnalyticsEventRecord[];
  defaultDomain: string;
  onNavigate: (s: NavSection) => void;
  onCopied: (msg: string) => void;
}) {
  const todayKey = new Date().toISOString().slice(0, 10);
  const totalClicks = links.reduce((a, b) => a + Number(b.click_count || 0), 0);
  const verifiedClicks = links.reduce((a, b) => a + Number(b.verified_clicks || 0), 0);
  const activeCount = links.filter((l) => l.is_active).length;
  const todayClicks = events.filter((e) => e.day_key === todayKey).length;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-gradient-to-br from-violet-600 via-indigo-600 to-violet-800 p-6 text-white shadow-elevated">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 font-mono text-[11px]">
          {defaultDomain}
        </div>
        <h2 className="mt-3 text-2xl font-bold tracking-tight">Smart Link Command Center</h2>
        <p className="mt-1 text-sm text-white/85">
          {activeCount} active links • Server-rendered Open Graph tags ready for Netlify
        </p>
        <button
          onClick={() => onNavigate('smart')}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-violet-700 transition hover:bg-violet-50"
        >
          <Plus className="h-4 w-4" />
          New Smart Link
        </button>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard label="Total Links" value={links.length} sub={`${activeCount} active`} icon={<Link2 className="h-4 w-4 text-violet-600" />} />
        <KpiCard label="Total Clicks" value={totalClicks} sub="All time" icon={<BarChart3 className="h-4 w-4 text-sky-600" />} />
        <KpiCard label="Today's Hits" value={todayClicks} sub={todayKey} icon={<ArrowUpRight className="h-4 w-4 text-indigo-600" />} />
        <KpiCard label="Verified Clicks" value={verifiedClicks} sub="Confirmed continues" icon={<CheckCircle2 className="h-4 w-4 text-emerald-600" />} />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { id: 'smart' as NavSection, label: 'Smart Link', icon: Link2, color: 'text-violet-600 bg-violet-50' },
          { id: 'video' as NavSection, label: 'Video Page', icon: PlayCircle, color: 'text-rose-600 bg-rose-50' },
          { id: 'image' as NavSection, label: 'Image Page', icon: Image, color: 'text-sky-600 bg-sky-50' },
          { id: 'double' as NavSection, label: 'Double Link', icon: Repeat, color: 'text-amber-600 bg-amber-50' },
        ].map((q) => (
          <button
            key={q.id}
            onClick={() => onNavigate(q.id)}
            className="flex flex-col items-center gap-2 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-violet-300 hover:shadow-card dark:border-slate-800 dark:bg-slate-900"
          >
            <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${q.color}`}>
              <q.icon className="h-5 w-5" />
            </div>
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">{q.label}</span>
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Recent Links</h3>
            {links.length > 0 && (
              <button onClick={() => onNavigate('links')} className="text-xs font-semibold text-violet-600 hover:underline">
                View all
              </button>
            )}
          </div>
          {links.length === 0 ? (
            <EmptyState
              icon={<Link2 className="h-6 w-6" />}
              title="No links created yet"
              message="Generate your first smart redirect, video card, or image preview landing page."
            />
          ) : (
            <div className="space-y-2.5">
              {links.slice(0, 5).map((link) => {
                const url = shortUrlOf(link);
                return (
                  <Card key={link.id} className="p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 mb-1.5">
                        <TypeBadge type={link.link_type} />
                        <StatusBadge active={link.is_active} />
                      </div>
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {link.preview_title || `/${link.slug}${link.extension}`}
                      </p>
                      <p className="truncate font-mono text-xs text-violet-600">{url}</p>
                      <p className="truncate text-xs text-slate-500">
                        → {extractHost(link.destination_url)} • {link.click_count} clicks
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <CopyButton text={url} onCopied={() => onCopied(`Copied ${url}`)} />
                      <a
                        href={`/${link.slug}${link.extension}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                        title="Open"
                      >
                        <ArrowUpRight className="h-4 w-4" />
                      </a>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        <Card className="p-5 h-fit">
          <h3 className="text-base font-bold text-slate-900 dark:text-white mb-4">Link Mix</h3>
          <BreakdownBars
            items={[
              { label: 'Smart Links', value: links.filter((l) => l.link_type === 'SMART').length, color: '#6d28d9' },
              { label: 'Video Pages', value: links.filter((l) => l.link_type === 'VIDEO').length, color: '#e11d48' },
              { label: 'Image Pages', value: links.filter((l) => l.link_type === 'IMAGE').length, color: '#0284c7' },
              { label: 'Double Links', value: links.filter((l) => l.link_type === 'DOUBLE_LINK').length, color: '#d97706' },
            ]}
          />
        </Card>
      </div>
    </div>
  );
}

function KpiCard({ label, value, sub, icon }: { label: string; value: number; sub: string; icon: React.ReactNode }) {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-500">{label}</span>
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-50 dark:bg-slate-800">{icon}</div>
      </div>
      <p className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-white">{value}</p>
      <p className="text-[11px] text-slate-500 mt-0.5">{sub}</p>
    </Card>
  );
}
