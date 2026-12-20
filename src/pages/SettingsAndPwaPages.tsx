import React, { useEffect, useState } from 'react';
import { Download, Plus, Save, Smartphone, X } from 'lucide-react';
import { EXT_OPTIONS, TIMER_OPTIONS, type AppSettingsRecord, type LinkExtension, type ThemeMode } from '../types';
import { Card, Input, PrimaryButton } from '../components/UI';

export function SettingsPage({
  settings,
  onSave,
}: {
  settings: AppSettingsRecord;
  onSave: (s: AppSettingsRecord) => Promise<void>;
}) {
  const [form, setForm] = useState<AppSettingsRecord>(settings);
  const [newDomain, setNewDomain] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  return (
    <div className="max-w-2xl space-y-5">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Settings</h2>
        <p className="text-sm text-slate-500">Persisted in Supabase PostgreSQL via authenticated Netlify Function.</p>
      </div>
      <Card className="p-6 space-y-4">
        <Input label="Site Name" value={form.site_name} onChange={(e) => setForm({ ...form, site_name: e.target.value })} />
        <Input label="Site Description" value={form.site_description} onChange={(e) => setForm({ ...form, site_description: e.target.value })} />
        <Input label="Default Preview Image URL" value={form.default_preview_image} onChange={(e) => setForm({ ...form, default_preview_image: e.target.value })} />

        <div className="grid gap-4 sm:grid-cols-3">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Default Extension</span>
            <select
              value={form.default_extension}
              onChange={(e) => setForm({ ...form, default_extension: e.target.value as LinkExtension })}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              {EXT_OPTIONS.map((o) => <option key={o.label} value={o.value}>{o.label}</option>)}
            </select>
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Default Timer</span>
            <select
              value={form.default_timer_seconds}
              onChange={(e) => setForm({ ...form, default_timer_seconds: Number(e.target.value) })}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              {TIMER_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Theme</span>
            <select
              value={form.theme_mode}
              onChange={(e) => setForm({ ...form, theme_mode: e.target.value as ThemeMode })}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="LIGHT">Light</option>
              <option value="DARK">Dark</option>
              <option value="SYSTEM">System</option>
            </select>
          </label>
        </div>

        <div className="space-y-2">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Default Domain</span>
            <select
              value={form.default_domain}
              onChange={(e) => setForm({ ...form, default_domain: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              {form.configured_domains.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </label>
          <span className="block pt-1 text-xs font-semibold text-slate-700 dark:text-slate-300">Configured Domains</span>
          <div className="flex flex-wrap gap-2">
            {form.configured_domains.map((d) => (
              <span key={d} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 font-mono text-xs dark:border-slate-700 dark:bg-slate-800">
                {d}
                {form.configured_domains.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Remove ${d}`}
                    onClick={() => {
                      const next = form.configured_domains.filter((x) => x !== d);
                      setForm({ ...form, configured_domains: next, default_domain: form.default_domain === d ? next[0] : form.default_domain });
                    }}
                  >
                    <X className="h-3.5 w-3.5 text-slate-400" />
                  </button>
                )}
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              value={newDomain}
              onChange={(e) => setNewDomain(e.target.value)}
              placeholder="links.yourdomain.com"
              className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-800"
            />
            <button
              type="button"
              onClick={() => {
                const clean = newDomain.trim().replace(/^https?:\/\//, '').replace(/\/+$/, '').toLowerCase();
                if (!clean || !clean.includes('.') || form.configured_domains.includes(clean)) return;
                setForm({ ...form, configured_domains: [...form.configured_domains, clean] });
                setNewDomain('');
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-50"
            >
              <Plus className="h-4 w-4" /> Add
            </button>
          </div>
        </div>

        <div className="space-y-2.5 rounded-xl bg-slate-50 p-4 text-xs dark:bg-slate-800">
          <label className="flex items-center justify-between font-medium text-slate-700 dark:text-slate-200">
            <span>Enable Analytics Recording</span>
            <input
              type="checkbox"
              checked={form.analytics_enabled}
              onChange={(e) => setForm({ ...form, analytics_enabled: e.target.checked })}
              className="h-4 w-4 accent-violet-600"
            />
          </label>
          <label className="flex items-center justify-between font-medium text-slate-700 dark:text-slate-200">
            <span>Filter Social Crawler Hits</span>
            <input
              type="checkbox"
              checked={form.bot_filter_enabled}
              onChange={(e) => setForm({ ...form, bot_filter_enabled: e.target.checked })}
              className="h-4 w-4 accent-violet-600"
            />
          </label>
        </div>

        <PrimaryButton
          loading={saving}
          onClick={async () => {
            setSaving(true);
            try {
              await onSave(form);
            } finally {
              setSaving(false);
            }
          }}
          className="w-full py-3"
        >
          <Save className="h-4 w-4" /> Save Settings
        </PrimaryButton>
      </Card>
    </div>
  );
}

export function PwaInfoPage() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    if (window.matchMedia('(display-mode: standalone)').matches) setInstalled(true);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  return (
    <div className="max-w-2xl space-y-5">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white">PWA &amp; Hosting Guide</h2>
        <p className="text-sm text-slate-500">Install VeloLink like a native app on Android or desktop.</p>
      </div>
      <Card className="p-6 space-y-4">
        <div className="flex items-center gap-3">
          <img src="/icon.svg" alt="VeloLink" className="h-12 w-12 rounded-xl" />
          <div>
            <h3 className="font-bold text-slate-900 dark:text-white">VeloLink Standalone App</h3>
            <p className="text-xs text-slate-500">manifest.webmanifest + service-worker.js active</p>
          </div>
        </div>
        {installed ? (
          <p className="text-xs font-semibold text-emerald-600">Already running as an installed app.</p>
        ) : deferredPrompt ? (
          <PrimaryButton
            onClick={async () => {
              deferredPrompt.prompt();
              await deferredPrompt.userChoice;
              setDeferredPrompt(null);
            }}
          >
            <Download className="h-4 w-4" /> Install App Now
          </PrimaryButton>
        ) : (
          <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3.5 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            <Smartphone className="h-4 w-4 shrink-0 mt-0.5 text-violet-600" />
            <span>Open in Chrome on Android or Edge/Chrome on Desktop and tap <strong>Add to Home screen / Install app</strong>.</span>
          </div>
        )}
      </Card>
      <Card className="p-6 space-y-3 text-sm text-slate-600 dark:text-slate-300">
        <h3 className="font-bold text-slate-900 dark:text-white">Free-Tier Quotas &amp; Architecture</h3>
        <ul className="list-disc pl-5 space-y-1.5 text-xs leading-relaxed">
          <li><strong>Netlify Free:</strong> Static React build + serverless Netlify Functions for dynamic redirects and crawler-readable Open Graph HTML.</li>
          <li><strong>Supabase Free:</strong> PostgreSQL database with RLS policies, Auth, and atomic click RPCs.</li>
          <li><strong>Security:</strong> Service Worker caches only static UI shell assets—never API responses or admin tokens.</li>
          <li><strong>Social Previews:</strong> Third-party platforms (Facebook, WhatsApp, X) control their own crawler caching policies.</li>
        </ul>
      </Card>
    </div>
  );
}
