import React, { useRef, useState } from 'react';
import { Image as ImageIcon, Play, PlayCircle, Repeat, Volume2, VolumeX } from 'lucide-react';
import {
  TIMER_OPTIONS,
  type AppSettingsRecord,
  type AspectRatio,
  type SmartLinkRecord,
} from '../types';
import { api } from '../lib/api';
import { extractHost, extractVideoMeta, sanitizeSlug, validateUrl } from '../lib/utils';
import { Card, Input, PrimaryButton } from '../components/UI';

export function VideoPagesPage({
  settings,
  onCreated,
  onToast,
}: {
  settings: AppSettingsRecord;
  onCreated: (link: SmartLinkRecord) => void;
  onToast: (msg: string, error?: boolean) => void;
}) {
  const [videoUrl, setVideoUrl] = useState('');
  const [dest, setDest] = useState('');
  const [image, setImage] = useState(settings.default_preview_image || '');
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [ratio, setRatio] = useState<AspectRatio>('16:9');
  const [timer, setTimer] = useState(settings.default_timer_seconds);
  const [autoContinue, setAutoContinue] = useState(false);
  const [showCardPage, setShowCardPage] = useState(true);
  const [muted, setMuted] = useState(true);
  const [slug, setSlug] = useState('');
  const [saving, setSaving] = useState(false);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);

  const meta = extractVideoMeta(videoUrl);

  function handleVideoUrlChange(raw: string) {
    setVideoUrl(raw);
    const parsed = extractVideoMeta(raw);
    if (parsed.thumbnailUrl && !image) {
      setImage(parsed.thumbnailUrl);
    }
    if (!dest && raw.trim() && !validateUrl(raw.trim())) {
      setDest(raw.trim());
    }
  }

  function autoFillFromVideoUrl() {
    const trimmed = videoUrl.trim();
    if (!trimmed || validateUrl(trimmed)) {
      onToast('Paste a valid Video URL first.', true);
      return;
    }
    const parsed = extractVideoMeta(trimmed);
    if (parsed.thumbnailUrl) setImage(parsed.thumbnailUrl);
    if (!dest.trim()) setDest(trimmed);
    if (!title.trim()) {
      setTitle(
        parsed.provider === 'youtube'
          ? 'Watch Video on YouTube'
          : parsed.provider === 'vimeo'
            ? 'Watch Video on Vimeo'
            : 'Watch Video Preview'
      );
    }
    onToast(
      parsed.provider === 'youtube'
        ? 'YouTube thumbnail & card auto-filled!'
        : parsed.isDirectVideo
          ? 'Direct video preview ready!'
          : 'Video URL applied to card!'
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const targetDest = dest.trim() || videoUrl.trim();
    const err = validateUrl(targetDest);
    if (err) { onToast(err, true); return; }
    if (image.trim() && validateUrl(image.trim())) { onToast('Enter a valid HTTP/HTTPS thumbnail URL.', true); return; }
    if (videoUrl.trim() && validateUrl(videoUrl.trim())) { onToast('Enter a valid HTTP/HTTPS video URL.', true); return; }
    setSaving(true);
    try {
      const autoThumb = image.trim() || meta.thumbnailUrl || '';
      const { link } = await api.createLink({
        destination_url: targetDest,
        domain: settings.default_domain,
        slug: slug || undefined,
        link_type: 'VIDEO',
        extension: settings.default_extension,
        preview_enabled: showCardPage,
        preview_title: title.trim() || 'Video Preview',
        preview_description: desc.trim(),
        preview_image: autoThumb,
        video_url: videoUrl.trim(),
        aspect_ratio: ratio,
        timer_seconds: showCardPage ? timer : 0,
        auto_continue: showCardPage && timer > 0 ? autoContinue : false,
      });
      setDest(''); setTitle(''); setDesc(''); setVideoUrl(''); setSlug('');
      onCreated(link);
    } catch (err: any) {
      onToast(err.message || 'Failed to save video page', true);
    } finally {
      setSaving(false);
    }
  }

  const previewThumb = image.trim() || meta.thumbnailUrl || '';

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <div className="space-y-4 lg:col-span-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Video URL → Preview Card</h2>
          <p className="text-sm text-slate-500">Paste any YouTube, Vimeo, or direct .mp4/.webm URL to auto-build a fast Video Preview Card.</p>
        </div>
        <Card className="p-6">
          <form onSubmit={submit} className="space-y-4">
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <Input
                  label="Video URL (YouTube, Vimeo, or .mp4/.webm)"
                  value={videoUrl}
                  onChange={(e) => handleVideoUrlChange(e.target.value)}
                  placeholder="https://youtu.be/... or https://cdn.example.com/clip.mp4"
                />
              </div>
              <button
                type="button"
                onClick={autoFillFromVideoUrl}
                className="mb-0.5 shrink-0 rounded-xl border border-violet-200 bg-violet-50 px-3.5 py-2.5 text-xs font-semibold text-violet-700 hover:bg-violet-100"
              >
                Auto-Fill
              </button>
            </div>
            <Input
              label="Destination Link (defaults to Video URL if empty)"
              value={dest}
              onChange={(e) => setDest(e.target.value)}
              placeholder="https://example.com/watch"
            />
            <Input
              label="Custom Thumbnail URL (auto-filled for YouTube)"
              value={image}
              onChange={(e) => setImage(e.target.value)}
              placeholder="https://cdn.example.com/thumb.jpg"
            />
            <Input label="Preview Title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Product Demo 2026" />
            <Input label="Preview Description" value={desc} onChange={(e) => setDesc(e.target.value)} />

            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Video Card Ratio</span>
              <div className="flex flex-wrap gap-2">
                {(['16:9', '4:3', '1:1', '9:16'] as AspectRatio[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRatio(r)}
                    className={`rounded-lg border px-3 py-1.5 font-mono text-xs font-semibold transition ${
                      ratio === r
                        ? 'border-violet-600 bg-violet-50 text-violet-700'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {r === '9:16' ? '9:16 (Short)' : r}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 px-3.5 py-2.5 text-xs text-emerald-900">
              <span className="font-semibold">Auto-Play Loop Enabled:</span> Direct MP4/WebM/MOV, YouTube &amp; Vimeo cards automatically play muted on load and repeat continuously.
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">When a Visitor Clicks</span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setShowCardPage(false)}
                  className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                    !showCardPage
                      ? 'border-violet-600 bg-violet-50 text-violet-700'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Direct Redirect (302)
                </button>
                <button
                  type="button"
                  onClick={() => setShowCardPage(true)}
                  className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                    showCardPage
                      ? 'border-violet-600 bg-violet-50 text-violet-700'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Show Video Card Page
                </button>
              </div>
              <p className="text-[11px] text-slate-500">
                {showCardPage
                  ? 'Visitors see the playable Video Preview Card before clicking Continue.'
                  : 'Visitors jump straight to the destination URL via instant HTTP 302 (crawlers still receive OG card tags).'}
              </p>
            </div>

            {showCardPage && (
              <>
                <div className="space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Preview Timer</span>
                  <div className="flex flex-wrap gap-2">
                    {TIMER_OPTIONS.map((t) => (
                      <button
                        key={t.value}
                        type="button"
                        onClick={() => setTimer(t.value)}
                        className={`rounded-lg border px-3 py-1.5 font-mono text-xs font-semibold transition ${
                          timer === t.value
                            ? 'border-violet-600 bg-violet-50 text-violet-700'
                            : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>
                {timer > 0 && (
                  <label className="flex items-center justify-between rounded-xl bg-slate-50 p-3 text-xs font-medium text-slate-700">
                    <span>Disclosed auto-continue when countdown ends</span>
                    <input type="checkbox" checked={autoContinue} onChange={(e) => setAutoContinue(e.target.checked)} className="h-4 w-4 accent-violet-600" />
                  </label>
                )}
              </>
            )}

            <Input label="Custom Short Slug (optional, 2+ chars)" value={slug} onChange={(e) => setSlug(sanitizeSlug(e.target.value))} className="font-mono" placeholder="auto 4-char slug" />
            <PrimaryButton type="submit" loading={saving} className="w-full py-3">
              <PlayCircle className="h-4 w-4" /> Create Video Card Link
            </PrimaryButton>
          </form>
        </Card>
      </div>

      <div className="lg:col-span-2">
        <Card className="overflow-hidden p-4 sticky top-6">
          <div className="flex items-center justify-between gap-2 mb-3">
            <p className="text-xs font-semibold text-slate-500">
              Live Video Card {meta.provider !== 'web' ? `(${meta.provider.toUpperCase()})` : ''}
            </p>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-emerald-700">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              AUTO-LOOP
            </span>
          </div>
          <div
            className={`relative w-full overflow-hidden rounded-xl bg-gradient-to-br from-indigo-600 via-violet-700 to-slate-900 ${
              ratio === '16:9'
                ? 'aspect-video'
                : ratio === '1:1'
                  ? 'aspect-square'
                  : ratio === '9:16'
                    ? 'aspect-[9/16] max-h-96 mx-auto'
                    : 'aspect-[4/3]'
            }`}
          >
            {meta.isDirectVideo && videoUrl.trim() && !validateUrl(videoUrl.trim()) ? (
              <>
                <video
                  ref={previewVideoRef}
                  src={videoUrl.trim()}
                  poster={previewThumb || undefined}
                  autoPlay
                  loop
                  muted={muted}
                  playsInline
                  preload="auto"
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => {
                    const next = !muted;
                    setMuted(next);
                    if (previewVideoRef.current) {
                      previewVideoRef.current.muted = next;
                      previewVideoRef.current.play().catch(() => {});
                    }
                  }}
                  aria-label={muted ? 'Unmute preview video' : 'Mute preview video'}
                  className="absolute bottom-2.5 right-2.5 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-sm transition hover:bg-black/80"
                >
                  {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </button>
              </>
            ) : meta.embedUrl ? (
              <iframe
                key={meta.embedUrl}
                src={meta.embedUrl}
                title={title || 'Video Preview'}
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                allowFullScreen
                className="h-full w-full border-0"
              />
            ) : (
              <>
                {previewThumb && (
                  <img
                    src={previewThumb}
                    alt="preview"
                    className="h-full w-full object-cover"
                    onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
                  />
                )}
                <div className="absolute inset-0 flex items-center justify-center bg-black/25">
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white/95 shadow-lg">
                    <Play className="h-6 w-6 fill-slate-900 text-slate-900 ml-0.5" />
                  </div>
                </div>
              </>
            )}
          </div>
          <h4 className="mt-3 text-base font-bold text-slate-900 dark:text-white truncate">{title || 'Video Title Preview'}</h4>
          <p className="text-xs text-slate-500 line-clamp-2 mt-1">{desc || 'Your video preview description appears here.'}</p>
          <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 font-mono text-[11px] text-slate-600 dark:bg-slate-800">
            {showCardPage ? (timer > 0 ? `Card (${timer}s timer)` : 'Auto-Loop Card Page') : 'Direct 302 Redirect'} • → {dest ? extractHost(dest) : videoUrl ? extractHost(videoUrl) : 'destination.com'}
          </p>
        </Card>
      </div>
    </div>
  );
}

export function ImagePagesPage({
  settings,
  onCreated,
  onToast,
}: {
  settings: AppSettingsRecord;
  onCreated: (link: SmartLinkRecord) => void;
  onToast: (msg: string, error?: boolean) => void;
}) {
  const [dest, setDest] = useState('');
  const [image, setImage] = useState(settings.default_preview_image || '');
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [ratio, setRatio] = useState<AspectRatio>('4:3');
  const [timer, setTimer] = useState(0);
  const [autoContinue, setAutoContinue] = useState(false);
  const [showCardPage, setShowCardPage] = useState(false);
  const [slug, setSlug] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const err = validateUrl(dest);
    if (err) { onToast(err, true); return; }
    if (image.trim() && validateUrl(image.trim())) { onToast('Enter a valid HTTP/HTTPS image URL.', true); return; }
    setSaving(true);
    try {
      const { link } = await api.createLink({
        destination_url: dest.trim(),
        domain: settings.default_domain,
        slug: slug || undefined,
        link_type: 'IMAGE',
        extension: settings.default_extension,
        preview_enabled: showCardPage,
        preview_title: title.trim() || 'Image Preview',
        preview_description: desc.trim(),
        preview_image: image.trim(),
        aspect_ratio: ratio,
        timer_seconds: showCardPage ? timer : 0,
        auto_continue: showCardPage && timer > 0 ? autoContinue : false,
      });
      setDest(''); setTitle(''); setDesc(''); setSlug('');
      onCreated(link);
    } catch (err: any) {
      onToast(err.message || 'Failed to save image page', true);
    } finally {
      setSaving(false);
    }
  }

  const ratioCls = ratio === '16:9' ? 'aspect-video' : ratio === '1:1' ? 'aspect-square' : ratio === '9:16' ? 'aspect-[9/16] max-h-80 mx-auto' : 'aspect-[4/3]';

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <div className="space-y-4 lg:col-span-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Image Preview Page</h2>
          <p className="text-sm text-slate-500">Responsive JPG, PNG, or WebP preview card with transparent destination link.</p>
        </div>
        <Card className="p-6">
          <form onSubmit={submit} className="space-y-4">
            <Input label="Destination URL *" value={dest} onChange={(e) => setDest(e.target.value)} placeholder="https://example.com/gallery" />
            <Input label="Public Image URL" value={image} onChange={(e) => setImage(e.target.value)} placeholder="https://cdn.example.com/image.webp" />
            <Input label="Preview Title" value={title} onChange={(e) => setTitle(e.target.value)} />
            <Input label="Description" value={desc} onChange={(e) => setDesc(e.target.value)} />
            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Aspect Ratio</span>
              <div className="flex gap-2">
                {(['16:9', '4:3', '1:1', '9:16'] as AspectRatio[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRatio(r)}
                    className={`rounded-lg border px-3 py-1.5 font-mono text-xs font-semibold ${
                      ratio === r ? 'border-violet-600 bg-violet-50 text-violet-700' : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">When a Visitor Clicks</span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setShowCardPage(false)}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                    !showCardPage ? 'border-violet-600 bg-violet-50 text-violet-700' : 'border-slate-200 text-slate-600'
                  }`}
                >
                  Direct Redirect (302)
                </button>
                <button
                  type="button"
                  onClick={() => setShowCardPage(true)}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                    showCardPage ? 'border-violet-600 bg-violet-50 text-violet-700' : 'border-slate-200 text-slate-600'
                  }`}
                >
                  Show Image Card Page
                </button>
              </div>
            </div>
            {showCardPage && (
              <>
                <div className="space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Optional Timer</span>
                  <div className="flex flex-wrap gap-2">
                    {TIMER_OPTIONS.map((t) => (
                      <button
                        key={t.value}
                        type="button"
                        onClick={() => setTimer(t.value)}
                        className={`rounded-lg border px-3 py-1.5 font-mono text-xs font-semibold ${
                          timer === t.value ? 'border-violet-600 bg-violet-50 text-violet-700' : 'border-slate-200 text-slate-600'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>
                {timer > 0 && (
                  <label className="flex items-center justify-between rounded-xl bg-slate-50 p-3 text-xs font-medium text-slate-700">
                    <span>Disclosed auto-continue when countdown ends</span>
                    <input type="checkbox" checked={autoContinue} onChange={(e) => setAutoContinue(e.target.checked)} className="h-4 w-4 accent-violet-600" />
                  </label>
                )}
              </>
            )}
            <Input label="Custom Short Slug (optional, 2+ chars)" value={slug} onChange={(e) => setSlug(sanitizeSlug(e.target.value))} className="font-mono" placeholder="auto 4-char slug" />
            <PrimaryButton type="submit" loading={saving} className="w-full py-3">
              <ImageIcon className="h-4 w-4" /> Create Image Page
            </PrimaryButton>
          </form>
        </Card>
      </div>
      <div className="lg:col-span-2">
        <Card className="p-4 sticky top-6">
          <p className="text-xs font-semibold text-slate-500 mb-3">Live Image Card</p>
          <div className={`w-full overflow-hidden rounded-xl bg-gradient-to-br from-violet-100 via-indigo-100 to-slate-100 ${ratioCls}`}>
            {image && (
              <img
                src={image}
                alt="preview"
                className="h-full w-full object-cover"
                onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
              />
            )}
          </div>
          <h4 className="mt-3 text-base font-bold text-slate-900 dark:text-white truncate">{title || 'Image Title'}</h4>
          <p className="text-xs text-slate-500 mt-1">{desc || 'Your image description preview.'}</p>
        </Card>
      </div>
    </div>
  );
}

export function DoubleLinkPage({
  settings,
  onCreated,
  onToast,
}: {
  settings: AppSettingsRecord;
  onCreated: (link: SmartLinkRecord) => void;
  onToast: (msg: string, error?: boolean) => void;
}) {
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [pLabel, setPLabel] = useState('Step 1 Destination');
  const [pUrl, setPUrl] = useState('');
  const [sLabel, setSLabel] = useState('Step 2 Destination');
  const [sUrl, setSUrl] = useState('');
  const [timer, setTimer] = useState(0);
  const [slug, setSlug] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const e1 = validateUrl(pUrl);
    const e2 = validateUrl(sUrl);
    if (e1 || e2) { onToast(e1 || e2 || 'Invalid URL', true); return; }
    setSaving(true);
    try {
      const { link } = await api.createLink({
        destination_url: pUrl.trim(),
        secondary_url: sUrl.trim(),
        primary_label: pLabel.trim() || 'Destination 1',
        secondary_label: sLabel.trim() || 'Destination 2',
        domain: settings.default_domain,
        slug: slug || undefined,
        link_type: 'DOUBLE_LINK',
        preview_enabled: true,
        preview_title: title.trim() || 'Two-Step Link Sequence',
        preview_description: desc.trim(),
        timer_seconds: timer,
      });
      setPUrl(''); setSUrl(''); setTitle(''); setDesc(''); setSlug('');
      onCreated(link);
    } catch (err: any) {
      onToast(err.message || 'Failed to create double link', true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-2xl space-y-4">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Double Google Link</h2>
        <p className="text-sm text-slate-500">Transparent two-destination workflow with explicit labels shown to every visitor.</p>
      </div>
      <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-4 text-xs text-indigo-900">
        Both destination URLs are clearly displayed before clicking. Does not impersonate Google or hide targets.
      </div>
      <Card className="p-6">
        <form onSubmit={submit} className="space-y-4">
          <Input label="Sequence Title" value={title} onChange={(e) => setTitle(e.target.value)} />
          <Input label="Visitor Description" value={desc} onChange={(e) => setDesc(e.target.value)} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Destination 1 Label" value={pLabel} onChange={(e) => setPLabel(e.target.value)} />
            <Input label="Destination 1 URL *" value={pUrl} onChange={(e) => setPUrl(e.target.value)} placeholder="https://example.com/1" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Destination 2 Label" value={sLabel} onChange={(e) => setSLabel(e.target.value)} />
            <Input label="Destination 2 URL *" value={sUrl} onChange={(e) => setSUrl(e.target.value)} placeholder="https://example.com/2" />
          </div>
          <div className="flex flex-wrap gap-2">
            {TIMER_OPTIONS.map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => setTimer(t.value)}
                className={`rounded-lg border px-3 py-1.5 font-mono text-xs font-semibold ${
                  timer === t.value ? 'border-violet-600 bg-violet-50 text-violet-700' : 'border-slate-200 text-slate-600'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <Input label="Custom Slug (optional)" value={slug} onChange={(e) => setSlug(sanitizeSlug(e.target.value))} className="font-mono" />
          <PrimaryButton type="submit" loading={saving} className="w-full py-3">
            <Repeat className="h-4 w-4" /> Create Double Link
          </PrimaryButton>
        </form>
      </Card>
    </div>
  );
}
