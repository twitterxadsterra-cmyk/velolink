import type { BulkResultItem, SmartLinkRecord } from '../types';

export function validateUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return 'Destination URL is required.';
  if (trimmed.length > 1000) return 'URL must be under 1,000 characters.';
  try {
    const u = new URL(trimmed);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return 'Use https:// or http:// URLs.';
    if (!u.hostname.includes('.')) return 'Enter a valid domain.';
    return null;
  } catch {
    return 'Enter a valid URL (e.g. https://example.com).';
  }
}

export function sanitizeSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 64);
}

export function generateSlug(len = 4): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let out = '';
  for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export function shortUrlOf(link: Pick<SmartLinkRecord, 'domain' | 'slug' | 'extension'>): string {
  return `https://${link.domain}/${link.slug}${link.extension || ''}`;
}

export function extractHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export function buildCsv(items: BulkResultItem[]): string {
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const lines = ['original_url,slug,short_url,status,message'];
  for (const r of items) {
    lines.push([esc(r.originalUrl), esc(r.slug || ''), esc(r.shortUrl || ''), esc(r.success ? 'SUCCESS' : 'FAILED'), esc(r.message)].join(','));
  }
  return lines.join('\n');
}

export function downloadTextFile(filename: string, content: string, mime = 'text/csv;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function buildOgTags(link: SmartLinkRecord, siteName: string): string {
  const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const title = esc(link.preview_title || `${siteName} • ${link.slug}`);
  const desc = esc(link.preview_description || `Opens destination ${extractHost(link.destination_url)}`);
  const img = esc(link.preview_image || '');
  const tags = [
    `<meta property="og:site_name" content="${esc(siteName)}" />`,
    `<meta property="og:type" content="${link.link_type === 'VIDEO' ? 'video.other' : 'website'}" />`,
    `<meta property="og:url" content="${esc(shortUrlOf(link))}" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${desc}" />`,
  ];
  if (img) tags.push(`<meta property="og:image" content="${img}" />`);
  tags.push(
    `<meta name="twitter:card" content="${img ? 'summary_large_image' : 'summary'}" />`,
    `<meta name="twitter:title" content="${title}" />`,
    `<meta name="twitter:description" content="${desc}" />`
  );
  if (img) tags.push(`<meta name="twitter:image" content="${img}" />`);
  return tags.join('\n');
}

export function defaultSiteDomain(): string {
  const envUrl = import.meta.env.VITE_SITE_URL;
  if (envUrl) {
    try {
      return new URL(envUrl).hostname;
    } catch {
      return envUrl.replace(/^https?:\/\//, '').replace(/\/+$/, '');
    }
  }
  if (typeof window !== 'undefined' && window.location.hostname) {
    return window.location.hostname;
  }
  return 'yourbrand.netlify.app';
}

export interface VideoUrlMeta {
  provider: 'youtube' | 'vimeo' | 'direct' | 'web';
  id?: string;
  thumbnailUrl?: string;
  embedUrl?: string;
  isDirectVideo: boolean;
}

export function extractVideoMeta(raw: string): VideoUrlMeta {
  const trimmed = raw.trim();
  const yt = trimmed.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  if (yt) {
    return {
      provider: 'youtube',
      id: yt[1],
      thumbnailUrl: `https://i.ytimg.com/vi/${yt[1]}/hqdefault.jpg`,
      embedUrl: `https://www.youtube.com/embed/${yt[1]}?autoplay=1&mute=1&loop=1&playlist=${yt[1]}&playsinline=1&rel=0&modestbranding=1`,
      isDirectVideo: false,
    };
  }
  const vm = trimmed.match(/vimeo\.com\/(?:video\/)?(\d{6,12})/);
  if (vm) {
    return {
      provider: 'vimeo',
      id: vm[1],
      embedUrl: `https://player.vimeo.com/video/${vm[1]}?autoplay=1&muted=1&loop=1&playsinline=1`,
      isDirectVideo: false,
    };
  }
  if (/\.(mp4|webm|mov|m4v|ogg)(\?|#|$)/i.test(trimmed)) {
    return { provider: 'direct', isDirectVideo: true };
  }
  return { provider: 'web', isDirectVideo: false };
}
