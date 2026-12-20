import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Code2, Edit3, Link2, PauseCircle, PlayCircle, Search, Trash2 } from 'lucide-react';
import { EXT_OPTIONS, TIMER_OPTIONS, type LinkExtension, type LinkType, type SmartLinkRecord } from '../types';
import { buildOgTags, shortUrlOf, validateUrl } from '../lib/utils';
import { Card, CopyButton, EmptyState, Input, Modal, PrimaryButton, StatusBadge, TypeBadge } from '../components/UI';

export function AllLinksPage({
  links,
  siteName,
  onToggle,
  onDelete,
  onUpdate,
  onToast,
}: {
  links: SmartLinkRecord[];
  siteName: string;
  onToggle: (link: SmartLinkRecord) => Promise<void>;
  onDelete: (link: SmartLinkRecord) => Promise<void>;
  onUpdate: (id: string, patch: Partial<SmartLinkRecord>) => Promise<void>;
  onToast: (msg: string, error?: boolean) => void;
}) {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<LinkType | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'PAUSED'>('ALL');
  const [sort, setSort] = useState<'NEWEST' | 'CLICKS' | 'ALPHA'>('NEWEST');
  const [pageSize, setPageSize] = useState(12);
  const [ogLink, setOgLink] = useState<SmartLinkRecord | null>(null);
  const [editing, setEditing] = useState<SmartLinkRecord | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<SmartLinkRecord | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = links.filter((l) => {
      const mQ =
        !q ||
        l.slug.toLowerCase().includes(q) ||
        l.destination_url.toLowerCase().includes(q) ||
        l.preview_title.toLowerCase().includes(q);
      const mT = typeFilter === 'ALL' || l.link_type === typeFilter;
      const mS =
        statusFilter === 'ALL' ||
        (statusFilter === 'ACTIVE' ? l.is_active : !l.is_active);
      return mQ && mT && mS;
    });
    if (sort === 'CLICKS') return [...list].sort((a, b) => Number(b.click_count) - Number(a.click_count));
    if (sort === 'ALPHA') return [...list].sort((a, b) => a.slug.localeCompare(b.slug));
    return list;
  }, [links, query, typeFilter, statusFilter, sort]);

  const shown = filtered.slice(0, pageSize);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">All Links</h2>
          <p className="text-sm text-slate-500">{filtered.length} of {links.length} links</p>
        </div>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as typeof sort)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="NEWEST">Newest</option>
          <option value="CLICKS">Most Clicked</option>
          <option value="ALPHA">A → Z</option>
        </select>
      </div>

      <Card className="p-4 flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search slug, title, or destination…"
            className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm outline-none focus:border-violet-500 dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as typeof typeFilter)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="ALL">All Types</option>
            <option value="SMART">Smart Link</option>
            <option value="VIDEO">Video Page</option>
            <option value="IMAGE">Image Page</option>
            <option value="DOUBLE_LINK">Double Link</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="ALL">All Status</option>
            <option value="ACTIVE">Active</option>
            <option value="PAUSED">Paused</option>
          </select>
        </div>
      </Card>

      {shown.length === 0 ? (
        <EmptyState
          icon={<Link2 className="h-6 w-6" />}
          title="No links found"
          message="Try adjusting your filters or create a new smart link."
        />
      ) : (
        <div className="space-y-3">
          {shown.map((link) => {
            const url = shortUrlOf(link);
            const expired = Boolean(link.expires_at && new Date(link.expires_at).getTime() < Date.now());
            return (
              <Card key={link.id} className="p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                      <TypeBadge type={link.link_type} />
                      <StatusBadge active={link.is_active} expired={expired} />
                      <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-300">
                        {link.click_count} clicks ({link.verified_clicks} verified)
                      </span>
                    </div>
                    <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                      {link.preview_title || `/${link.slug}${link.extension}`}
                    </p>
                    <p className="truncate font-mono text-xs text-violet-600">{url}</p>
                    <p className="truncate text-xs text-slate-500">→ {link.destination_url}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <CopyButton text={url} onCopied={() => onToast(`Copied ${url}`)} />
                    <a
                      href={`/${link.slug}${link.extension}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700"
                      title="Open"
                    >
                      <ArrowUpRight className="h-4 w-4" />
                    </a>
                    <button
                      onClick={() => setOgLink(link)}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700"
                      title="Inspect OG tags"
                    >
                      <Code2 className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => setEditing(link)}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700"
                      title="Edit"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => onToggle(link)}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700"
                      title={link.is_active ? 'Pause' : 'Enable'}
                    >
                      {link.is_active ? <PauseCircle className="h-4 w-4" /> : <PlayCircle className="h-4 w-4" />}
                    </button>
                    <button
                      onClick={() => setConfirmDelete(link)}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                      title="Delete"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </Card>
            );
          })}
          {filtered.length > shown.length && (
            <button
              onClick={() => setPageSize((s) => s + 12)}
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Load More ({filtered.length - shown.length} remaining)
            </button>
          )}
        </div>
      )}

      <Modal open={Boolean(ogLink)} title="Open Graph HTML Tags" onClose={() => setOgLink(null)}>
        {ogLink && (
          <div className="space-y-3">
            <p className="text-xs text-slate-500">
              Served automatically in initial HTML by <code className="font-mono">netlify/functions/redirect.ts</code> for social crawlers.
            </p>
            <pre className="overflow-x-auto rounded-xl bg-slate-950 p-4 font-mono text-[11px] leading-relaxed text-violet-200">
              {buildOgTags(ogLink, siteName)}
            </pre>
            <PrimaryButton
              className="w-full"
              onClick={() => {
                navigator.clipboard.writeText(buildOgTags(ogLink, siteName));
                onToast('Copied Open Graph HTML');
              }}
            >
              Copy HTML Tags
            </PrimaryButton>
          </div>
        )}
      </Modal>

      <EditModal
        link={editing}
        onClose={() => setEditing(null)}
        onSave={async (patch) => {
          if (!editing) return;
          await onUpdate(editing.id, patch);
          setEditing(null);
        }}
      />

      <Modal open={Boolean(confirmDelete)} title="Delete link?" onClose={() => setConfirmDelete(null)}>
        {confirmDelete && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              Permanently delete <strong className="font-mono">/{confirmDelete.slug}</strong> and its analytics events?
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setConfirmDelete(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  await onDelete(confirmDelete);
                  setConfirmDelete(null);
                }}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                Delete Permanently
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function EditModal({
  link,
  onClose,
  onSave,
}: {
  link: SmartLinkRecord | null;
  onClose: () => void;
  onSave: (patch: Partial<SmartLinkRecord>) => Promise<void>;
}) {
  const [dest, setDest] = useState(link?.destination_url || '');
  const [secondaryUrl, setSecondaryUrl] = useState(link?.secondary_url || '');
  const [title, setTitle] = useState(link?.preview_title || '');
  const [desc, setDesc] = useState(link?.preview_description || '');
  const [image, setImage] = useState(link?.preview_image || '');
  const [videoUrl, setVideoUrl] = useState(link?.video_url || '');
  const [extension, setExtension] = useState<LinkExtension>(link?.extension || '');
  const [timerSeconds, setTimerSeconds] = useState<number>(link?.timer_seconds || 0);
  const [autoContinue, setAutoContinue] = useState<boolean>(link?.auto_continue || false);
  const [previewEnabled, setPreviewEnabled] = useState<boolean>(link?.preview_enabled ?? true);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  React.useEffect(() => {
    setDest(link?.destination_url || '');
    setSecondaryUrl(link?.secondary_url || '');
    setTitle(link?.preview_title || '');
    setDesc(link?.preview_description || '');
    setImage(link?.preview_image || '');
    setVideoUrl(link?.video_url || '');
    setExtension(link?.extension || '');
    setTimerSeconds(link?.timer_seconds || 0);
    setAutoContinue(link?.auto_continue || false);
    setPreviewEnabled(link?.preview_enabled ?? true);
    setFormError(null);
  }, [link]);

  return (
    <Modal open={Boolean(link)} title={`Edit /${link?.slug || ''}`} onClose={onClose}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const dErr = validateUrl(dest);
          if (dErr) { setFormError(dErr); return; }
          if (link?.link_type === 'DOUBLE_LINK' && validateUrl(secondaryUrl)) {
            setFormError('Enter a valid second destination URL.');
            return;
          }
          if (image.trim() && validateUrl(image.trim())) {
            setFormError('Enter a valid HTTP/HTTPS preview image URL.');
            return;
          }
          if (videoUrl.trim() && validateUrl(videoUrl.trim())) {
            setFormError('Enter a valid HTTP/HTTPS video URL.');
            return;
          }
          setFormError(null);
          setSaving(true);
          try {
            await onSave({
              destination_url: dest.trim(),
              secondary_url: secondaryUrl.trim(),
              preview_title: title.trim(),
              preview_description: desc.trim(),
              preview_image: image.trim(),
              video_url: videoUrl.trim(),
              extension,
              timer_seconds: timerSeconds,
              auto_continue: timerSeconds > 0 ? autoContinue : false,
              preview_enabled: previewEnabled,
            });
          } catch (err: any) {
            setFormError(err?.message || 'Failed to save changes.');
          } finally {
            setSaving(false);
          }
        }}
        className="space-y-3"
      >
        {formError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            {formError}
          </div>
        )}
        <Input label="Destination URL" value={dest} onChange={(e) => setDest(e.target.value)} required />
        {link?.link_type === 'DOUBLE_LINK' && (
          <Input label="Second Destination URL" value={secondaryUrl} onChange={(e) => setSecondaryUrl(e.target.value)} required />
        )}
        <Input label="Preview Title" value={title} onChange={(e) => setTitle(e.target.value)} />
        <Input label="Description" value={desc} onChange={(e) => setDesc(e.target.value)} />
        <Input label="Preview Image URL" value={image} onChange={(e) => setImage(e.target.value)} />
        {link?.link_type === 'VIDEO' && (
          <Input label="Playable Video URL (MP4)" value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} />
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Extension</span>
            <select
              value={extension}
              onChange={(e) => setExtension(e.target.value as LinkExtension)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              {EXT_OPTIONS.map((ex) => <option key={ex.label} value={ex.value}>{ex.label}</option>)}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Timer</span>
            <select
              value={timerSeconds}
              onChange={(e) => setTimerSeconds(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              {TIMER_OPTIONS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </label>
        </div>
        <div className="flex flex-col gap-2 rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-800">
          <label className="flex items-center justify-between font-medium text-slate-700 dark:text-slate-200">
            <span>Enable Preview Card</span>
            <input type="checkbox" checked={previewEnabled} onChange={(e) => setPreviewEnabled(e.target.checked)} className="h-4 w-4 accent-violet-600" />
          </label>
          {timerSeconds > 0 && (
            <label className="flex items-center justify-between font-medium text-slate-700 dark:text-slate-200">
              <span>Disclosed Auto-Continue</span>
              <input type="checkbox" checked={autoContinue} onChange={(e) => setAutoContinue(e.target.checked)} className="h-4 w-4 accent-violet-600" />
            </label>
          )}
        </div>
        <PrimaryButton type="submit" loading={saving} className="w-full">Save Changes</PrimaryButton>
      </form>
    </Modal>
  );
}
