import React, { useEffect, useState } from 'react';
import { CheckCircle2, Copy, Download, RefreshCw, Sparkles, XCircle } from 'lucide-react';
import { EXT_OPTIONS, type AppSettingsRecord, type BulkResultItem, type LinkExtension, type SmartLinkRecord } from '../types';
import { api } from '../lib/api';
import { buildCsv, downloadTextFile, generateSlug, sanitizeSlug, shortUrlOf, validateUrl } from '../lib/utils';
import { Card, Input, PrimaryButton } from '../components/UI';

export function SmartLinkPage({
  settings,
  onCreated,
  onToast,
}: {
  settings: AppSettingsRecord;
  onCreated: (link: SmartLinkRecord) => void;
  onToast: (msg: string, error?: boolean) => void;
}) {
  const [mode, setMode] = useState<'single' | 'bulk'>('single');
  const [destination, setDestination] = useState('');
  const [bulkText, setBulkText] = useState('');
  const [domain, setDomain] = useState(settings.default_domain);
  const [extension, setExtension] = useState<LinkExtension>(settings.default_extension);
  const [slug, setSlug] = useState('');
  const [slugStatus, setSlugStatus] = useState<'idle' | 'checking' | 'ok' | 'taken'>('idle');
  const [previewEnabled, setPreviewEnabled] = useState(true);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [image, setImage] = useState(settings.default_preview_image || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bulkProgress, setBulkProgress] = useState<{ done: number; total: number } | null>(null);
  const [bulkResults, setBulkResults] = useState<BulkResultItem[]>([]);

  useEffect(() => {
    if (!settings.configured_domains.includes(domain)) {
      setDomain(settings.default_domain);
    }
  }, [settings.configured_domains, settings.default_domain, domain]);

  async function checkAlias(raw: string) {
    const clean = sanitizeSlug(raw);
    setSlug(clean);
    if (clean.length < 2) {
      setSlugStatus('idle');
      return;
    }
    setSlugStatus('checking');
    try {
      const res = await api.checkSlug(clean);
      setSlugStatus(res.available ? 'ok' : 'taken');
    } catch {
      setSlugStatus('idle');
    }
  }

  async function handleSingleCreate(e: React.FormEvent) {
    e.preventDefault();
    const err = validateUrl(destination);
    if (err) {
      setError(err);
      return;
    }
    if (image.trim() && validateUrl(image.trim())) {
      onToast('Enter a valid HTTP/HTTPS preview image URL.', true);
      return;
    }
    if (slugStatus === 'taken') {
      onToast('That custom alias is already taken. Choose another.', true);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const { link } = await api.createLink({
        destination_url: destination.trim(),
        domain,
        slug: slug || undefined,
        link_type: 'SMART',
        extension,
        preview_enabled: previewEnabled,
        preview_title: title.trim(),
        preview_description: description.trim(),
        preview_image: image.trim(),
      });
      setDestination('');
      setSlug('');
      setSlugStatus('idle');
      setTitle('');
      setDescription('');
      onCreated(link);
    } catch (err: any) {
      onToast(err.message || 'Failed to create link', true);
    } finally {
      setSaving(false);
    }
  }

  async function handleBulkCreate() {
    const urls = bulkText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (!urls.length) {
      onToast('Paste at least one URL.', true);
      return;
    }
    setSaving(true);
    setBulkResults([]);
    setBulkProgress({ done: 0, total: urls.length });
    const out: BulkResultItem[] = [];
    for (let i = 0; i < urls.length; i++) {
      const url = urls[i];
      const vErr = validateUrl(url);
      if (vErr) {
        out.push({ originalUrl: url, success: false, message: vErr });
      } else {
        try {
          const { link } = await api.createLink({
            destination_url: url,
            domain,
            slug: generateSlug(4),
            link_type: 'SMART',
            extension,
            preview_enabled: previewEnabled,
            preview_title: title ? `${title} #${i + 1}` : '',
            preview_description: description,
            preview_image: image,
          });
          onCreated(link);
          out.push({ originalUrl: url, slug: link.slug, shortUrl: shortUrlOf(link), success: true, message: 'Created' });
        } catch (err: any) {
          out.push({ originalUrl: url, success: false, message: err.message || 'Failed' });
        }
      }
      setBulkProgress({ done: i + 1, total: urls.length });
    }
    setBulkResults(out);
    setBulkProgress(null);
    setSaving(false);
    const ok = out.filter((r) => r.success).length;
    onToast(`Generated ${ok} of ${out.length} links`);
  }

  const succeededBulk = bulkResults.filter((r) => r.success && r.shortUrl);

  return (
    <div className="max-w-3xl space-y-5">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Smart Link Generator</h2>
        <p className="text-sm text-slate-500">Create single custom links or bulk-generate short URLs with CSV export.</p>
      </div>

      <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-800">
        {(['single', 'bulk'] as const).map((m) => (
          <button
            key={m}
            onClick={() => setMode(m)}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
              mode === m ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {m === 'single' ? 'Single Link' : 'Multiple Links'}
          </button>
        ))}
      </div>

      <Card className="p-6 space-y-4">
        {mode === 'single' ? (
          <form onSubmit={handleSingleCreate} className="space-y-4">
            <Input
              label="Destination URL *"
              placeholder="https://example.com/your-target"
              value={destination}
              onChange={(e) => {
                setDestination(e.target.value);
                setError(null);
              }}
              error={error}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Domain</span>
                <select
                  value={domain}
                  onChange={(e) => setDomain(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-sm dark:border-slate-700 dark:bg-slate-800"
                >
                  {settings.configured_domains.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Extension</span>
                <select
                  value={extension}
                  onChange={(e) => setExtension(e.target.value as LinkExtension)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-sm dark:border-slate-700 dark:bg-slate-800"
                >
                  {EXT_OPTIONS.map((ex) => (
                    <option key={ex.label} value={ex.value}>{ex.label}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <Input
                  label="Custom Alias (optional)"
                  placeholder="auto-generated"
                  value={slug}
                  onChange={(e) => checkAlias(e.target.value)}
                  className="font-mono"
                  hint={
                    slugStatus === 'ok'
                      ? `Available: https://${domain}/${slug}${extension}`
                      : slugStatus === 'taken'
                        ? 'This alias is already taken.'
                        : slugStatus === 'checking'
                          ? 'Checking availability…'
                          : 'Leave blank for a unique random alias.'
                  }
                />
              </div>
              <button
                type="button"
                onClick={() => checkAlias(generateSlug(4))}
                className="mb-6 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
                title="Random short alias (4 chars)"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3 dark:border-slate-800 dark:bg-slate-800/50">
              <label className="flex items-start justify-between gap-3 text-sm font-semibold text-slate-800 dark:text-slate-200">
                <span>
                  Social Preview Metadata (OG Tags)
                  <span className="block text-[11px] font-normal text-slate-500">
                    Real visitors jump directly to the destination URL via instant HTTP 302 redirect (no waiting card).
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={previewEnabled}
                  onChange={(e) => setPreviewEnabled(e.target.checked)}
                  className="mt-1 h-4 w-4 shrink-0 accent-violet-600"
                />
              </label>
              {previewEnabled && (
                <div className="space-y-3 pt-1">
                  <Input label="Preview Title" value={title} onChange={(e) => setTitle(e.target.value)} />
                  <Input label="Preview Description" value={description} onChange={(e) => setDescription(e.target.value)} />
                  <Input label="Preview Image URL" value={image} onChange={(e) => setImage(e.target.value)} placeholder="https://cdn.example.com/cover.jpg" />
                </div>
              )}
            </div>

            <PrimaryButton type="submit" loading={saving} className="w-full py-3">
              <Sparkles className="h-4 w-4" />
              Generate Smart Link
            </PrimaryButton>
          </form>
        ) : (
          <div className="space-y-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Destination URLs (one per line)
              </span>
              <textarea
                rows={6}
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                placeholder={'https://example.com/one\nhttps://example.com/two'}
                className="w-full rounded-xl border border-slate-200 bg-white p-3.5 font-mono text-xs outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-100 dark:border-slate-700 dark:bg-slate-800"
              />
            </label>
            {bulkProgress && (
              <div className="space-y-1">
                <p className="text-xs font-semibold text-violet-700">
                  Creating {bulkProgress.done} of {bulkProgress.total}…
                </p>
                <div className="h-2 w-full overflow-hidden rounded-full bg-violet-100">
                  <div
                    className="h-full bg-violet-600 transition-all"
                    style={{ width: `${(bulkProgress.done / bulkProgress.total) * 100}%` }}
                  />
                </div>
              </div>
            )}
            <PrimaryButton type="button" loading={saving} onClick={handleBulkCreate} className="w-full py-3">
              Generate Multiple Links
            </PrimaryButton>
          </div>
        )}
      </Card>

      {mode === 'bulk' && bulkResults.length > 0 && (
        <Card className="p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold">
              Results ({succeededBulk.length}/{bulkResults.length} created)
            </h3>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  navigator.clipboard.writeText(succeededBulk.map((r) => r.shortUrl).join('\n'));
                  onToast('Copied all successful links');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50"
              >
                <Copy className="h-3.5 w-3.5" /> Copy All
              </button>
              <button
                onClick={() => downloadTextFile('velolink-bulk.csv', buildCsv(bulkResults))}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" /> Export CSV
              </button>
            </div>
          </div>
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {bulkResults.map((r, i) => (
              <div key={i} className="flex items-center gap-2.5 rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800">
                {r.success ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                ) : (
                  <XCircle className="h-4 w-4 shrink-0 text-rose-600" />
                )}
                <div className="min-w-0 flex-1">
                  <p className={`truncate font-mono font-semibold ${r.success ? 'text-violet-700' : 'text-rose-600'}`}>
                    {r.shortUrl || r.originalUrl}
                  </p>
                  <p className="truncate text-slate-500">{r.success ? r.originalUrl : r.message}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
