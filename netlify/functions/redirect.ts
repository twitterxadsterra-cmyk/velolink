import type { Handler } from '@netlify/functions';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const VALID_EXT = new Set(['.mp4', '.mov', '.mp3', '.pdf']);
const CRAWLER_RE =
  /(facebookexternalhit|facebot|twitterbot|whatsapp|telegrambot|slackbot|linkedinbot|discordbot|pinterest|googlebot|bingbot|preview|crawler|spider|vkshare|embedly)/i;
const DIRECT_VIDEO_RE = /\.(mp4|webm|mov|m4v|ogg)(\?|#|$)/i;
const YOUTUBE_RE =
  /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/;
const VIMEO_RE = /vimeo\.com\/(?:video\/)?(\d{6,12})/;

// Module-scope client reuse + lightweight in-memory cache for ultra-fast warm redirects
let cachedClient: SupabaseClient | null = null;
function getClient(): SupabaseClient {
  if (!cachedClient) {
    cachedClient = createClient(SUPABASE_URL, SERVICE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return cachedClient;
}

interface LinkRow {
  id: string;
  owner_id: string;
  slug: string;
  destination_url: string;
  secondary_url: string;
  primary_label: string;
  secondary_label: string;
  domain: string;
  link_type: 'SMART' | 'VIDEO' | 'IMAGE' | 'DOUBLE_LINK';
  extension: string;
  preview_enabled: boolean;
  preview_title: string;
  preview_description: string;
  preview_image: string;
  video_url: string;
  aspect_ratio: string;
  timer_seconds: number;
  auto_continue: boolean;
  is_active: boolean;
  expires_at: string | null;
}

const LINK_COLUMNS =
  'id,owner_id,slug,destination_url,secondary_url,primary_label,secondary_label,domain,link_type,extension,preview_enabled,preview_title,preview_description,preview_image,video_url,aspect_ratio,timer_seconds,auto_continue,is_active,expires_at';

const CACHE_TTL_MS = 30_000;
const CACHE_MAX = 500;
const linkCache = new Map<string, { data: LinkRow | null; exp: number }>();

function getCachedLink(slug: string): { hit: boolean; data: LinkRow | null } {
  const entry = linkCache.get(slug);
  if (!entry) return { hit: false, data: null };
  if (entry.exp < Date.now()) {
    linkCache.delete(slug);
    return { hit: false, data: null };
  }
  return { hit: true, data: entry.data };
}

function setCachedLink(slug: string, data: LinkRow | null) {
  if (linkCache.size >= CACHE_MAX) {
    const firstKey = linkCache.keys().next().value;
    if (firstKey) linkCache.delete(firstKey);
  }
  linkCache.set(slug, { data, exp: Date.now() + CACHE_TTL_MS });
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function safeJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function extractSlug(pathname: string): string {
  let clean = pathname.replace(/^\/r\//, '/').replace(/^\/+/, '').replace(/\/+$/, '');
  if (!clean) return '';
  for (const ext of VALID_EXT) {
    if (clean.toLowerCase().endsWith(ext)) {
      clean = clean.slice(0, -ext.length);
      break;
    }
  }
  return /^[a-zA-Z0-9_-]{2,64}$/.test(clean) ? clean.toLowerCase() : '';
}

function extractYouTubeId(url: string): string | null {
  const m = url.match(YOUTUBE_RE);
  return m ? m[1] : null;
}

function extractVimeoId(url: string): string | null {
  const m = url.match(VIMEO_RE);
  return m ? m[1] : null;
}

function guessVideoMime(url: string): string {
  const lower = url.toLowerCase();
  if (lower.includes('.webm')) return 'video/webm';
  if (lower.includes('.mov')) return 'video/quicktime';
  if (lower.includes('.ogg')) return 'video/ogg';
  return 'video/mp4';
}

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function errorHtml(code: string, title: string, message: string, statusCode: number) {
  return {
    statusCode,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
    body: `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(title)} • VeloLink</title>
  <style>
    body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f7f7fb;color:#0f172a;font-family:Inter,system-ui,-apple-system,sans-serif;padding:24px}
    .card{max-width:440px;width:100%;background:#fff;border:1px solid #e5e7eb;border-radius:18px;padding:32px;text-align:center;box-shadow:0 8px 28px rgba(15,23,42,.05)}
    .code{display:inline-block;font:600 11px/1 ui-monospace,monospace;letter-spacing:.08em;color:#dc2626;background:#fef2f2;padding:6px 10px;border-radius:999px;margin-bottom:14px}
    h1{margin:0 0 8px;font-size:22px}
    p{margin:0 0 22px;color:#64748b;font-size:14px;line-height:1.6}
    a{display:inline-block;background:#6d28d9;color:#fff;text-decoration:none;font-weight:600;font-size:14px;padding:11px 18px;border-radius:10px}
  </style>
</head>
<body>
  <main class="card">
    <span class="code">${escapeHtml(code)}</span>
    <h1>${escapeHtml(title)}</h1>
    <p>${escapeHtml(message)}</p>
    <a href="/admin">Open Dashboard</a>
  </main>
</body>
</html>`,
  };
}

function renderLandingPage(link: LinkRow, siteUrl: string) {
  const destHostRaw = new URL(link.destination_url).hostname;
  const destHost = escapeHtml(destHostRaw);
  const destUrlEsc = escapeHtml(link.destination_url);
  const title = escapeHtml(link.preview_title || `Open ${destHostRaw}`);
  const desc = escapeHtml(link.preview_description || `Opens destination ${destHostRaw}`);
  const videoUrlRaw = link.video_url && isSafeHttpUrl(link.video_url) ? link.video_url : '';
  const ytId = videoUrlRaw ? extractYouTubeId(videoUrlRaw) : null;
  const vimeoId = videoUrlRaw ? extractVimeoId(videoUrlRaw) : null;
  const isDirectVideo = Boolean(videoUrlRaw && DIRECT_VIDEO_RE.test(videoUrlRaw));

  const fallbackYtThumb = ytId ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg` : '';
  const imageRaw =
    link.preview_image && isSafeHttpUrl(link.preview_image) ? link.preview_image : fallbackYtThumb;
  const image = imageRaw ? escapeHtml(imageRaw) : '';
  const ogUrl = escapeHtml(`${siteUrl}/${link.slug}${link.extension || ''}`);
  const ogType = link.link_type === 'VIDEO' ? 'video.other' : 'website';
  const twitterCard = image ? 'summary_large_image' : 'summary';

  const timer = Number(link.timer_seconds || 0);
  const autoContinue = Boolean(link.auto_continue && timer > 0);
  const isVideo = link.link_type === 'VIDEO';
  const isDouble = link.link_type === 'DOUBLE_LINK';
  const ratioCss =
    link.aspect_ratio === '4:3'
      ? '4/3'
      : link.aspect_ratio === '1:1'
        ? '1/1'
        : link.aspect_ratio === '9:16'
          ? '9/16'
          : '16/9';
  const trackEndpoint = `/api/track`;

  let mediaBlock = '';
  if (isVideo && isDirectVideo) {
    mediaBlock = `<div class="media" style="aspect-ratio:${ratioCss}">
      <video id="vlVideo" autoplay loop muted playsinline preload="auto" ${image ? `poster="${image}"` : ''} style="width:100%;height:100%;object-fit:cover;display:block;background:#000">
        <source src="${escapeHtml(videoUrlRaw)}" type="${guessVideoMime(videoUrlRaw)}" />
      </video>
      <span class="loop-pill"><i class="dot"></i>AUTO-LOOP</span>
      <button type="button" id="vlMuteBtn" class="sound-btn" aria-label="Toggle sound">🔇</button>
    </div>`;
  } else if (isVideo && ytId) {
    mediaBlock = `<div class="media" style="aspect-ratio:${ratioCss}">
      <iframe src="https://www.youtube.com/embed/${ytId}?autoplay=1&amp;mute=1&amp;loop=1&amp;playlist=${ytId}&amp;playsinline=1&amp;rel=0&amp;modestbranding=1" title="${title}" loading="eager" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen style="width:100%;height:100%;border:0;display:block"></iframe>
      <span class="loop-pill"><i class="dot"></i>AUTO-LOOP</span>
    </div>`;
  } else if (isVideo && vimeoId) {
    mediaBlock = `<div class="media" style="aspect-ratio:${ratioCss}">
      <iframe src="https://player.vimeo.com/video/${vimeoId}?autoplay=1&amp;muted=1&amp;loop=1&amp;playsinline=1" title="${title}" loading="eager" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen style="width:100%;height:100%;border:0;display:block"></iframe>
      <span class="loop-pill"><i class="dot"></i>AUTO-LOOP</span>
    </div>`;
  } else if (image || isVideo) {
    mediaBlock = `<div class="media" style="aspect-ratio:${isVideo ? ratioCss : ratioCss}">
      ${image ? `<img src="${image}" alt="${title}" loading="eager" />` : `<div class="media-fallback"></div>`}
      ${
        videoUrlRaw
          ? `<a class="play" href="${escapeHtml(videoUrlRaw)}" target="_blank" rel="noopener noreferrer" aria-label="Play video">&#9654;</a>`
          : isVideo
            ? `<div class="play" aria-hidden="true">&#9654;</div>`
            : ''
      }
    </div>`;
  }

  const ogVideoTags =
    isVideo && isDirectVideo
      ? `<meta property="og:video" content="${escapeHtml(videoUrlRaw)}" />
  <meta property="og:video:secure_url" content="${escapeHtml(videoUrlRaw)}" />
  <meta property="og:video:type" content="${guessVideoMime(videoUrlRaw)}" />`
      : isVideo && ytId
        ? `<meta property="og:video" content="https://www.youtube.com/embed/${ytId}" />
  <meta property="og:video:secure_url" content="https://www.youtube.com/embed/${ytId}" />
  <meta property="og:video:type" content="text/html" />`
        : '';

  const doubleSection =
    isDouble && link.secondary_url && isSafeHttpUrl(link.secondary_url)
      ? `<div class="dest-box">
          <span>${escapeHtml(link.primary_label || 'Destination 1')}</span>
          <code>${destUrlEsc}</code>
        </div>
        <button id="continueBtn" class="btn" ${timer > 0 ? 'disabled' : ''} data-url="${destUrlEsc}" data-source="double_step_1">
          ${timer > 0 ? `Unlocks in ${timer}s` : `Open ${escapeHtml(link.primary_label || 'Destination 1')} →`}
        </button>
        <div class="dest-box" style="margin-top:12px">
          <span>${escapeHtml(link.secondary_label || 'Destination 2')}</span>
          <code>${escapeHtml(link.secondary_url)}</code>
        </div>
        <button id="secondaryBtn" class="btn btn-outline" ${timer > 0 ? 'disabled' : ''} data-url="${escapeHtml(link.secondary_url)}" data-source="double_step_2">
          Open ${escapeHtml(link.secondary_label || 'Destination 2')} →
        </button>`
      : `<div class="dest-box">
          <span>Where this link leads</span>
          <code>${destUrlEsc}</code>
        </div>
        <button id="continueBtn" class="btn" ${timer > 0 ? 'disabled' : ''} data-url="${destUrlEsc}" data-source="continue">
          ${timer > 0 ? `Unlocks in ${timer}s` : `Continue to ${destHost} →`}
        </button>`;

  return {
    statusCode: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, max-age=60, s-maxage=120',
      'Referrer-Policy': 'no-referrer',
    },
    body: `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${title}</title>
  <meta name="description" content="${desc}" />
  <link rel="canonical" href="${ogUrl}" />
  <meta property="og:type" content="${ogType}" />
  <meta property="og:url" content="${ogUrl}" />
  <meta property="og:title" content="${title}" />
  <meta property="og:description" content="${desc}" />
  ${image ? `<meta property="og:image" content="${image}" />` : ''}
  ${ogVideoTags}
  <meta name="twitter:card" content="${twitterCard}" />
  <meta name="twitter:title" content="${title}" />
  <meta name="twitter:description" content="${desc}" />
  ${image ? `<meta name="twitter:image" content="${image}" />` : ''}
  <style>
    *{box-sizing:border-box}
    body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f7f7fb;color:#0f172a;font-family:Inter,system-ui,-apple-system,sans-serif;padding:20px}
    .card{width:100%;max-width:560px;background:#fff;border:1px solid #e5e7eb;border-radius:22px;padding:22px;box-shadow:0 12px 36px rgba(15,23,42,.06)}
    .top{display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;font-size:12px;color:#64748b}
    .badge{background:#f3eeff;color:#5b21b6;font-weight:600;padding:4px 10px;border-radius:999px}
    .media{position:relative;width:100%;max-height:70vh;border-radius:14px;overflow:hidden;background:#0f172a;margin-bottom:16px}
    .media img{width:100%;height:100%;object-fit:cover;display:block}
    .media-fallback{width:100%;height:100%;background:linear-gradient(135deg,#4f46e5,#6d28d9,#0f172a)}
    .play{position:absolute;inset:0;margin:auto;width:62px;height:62px;border-radius:999px;background:rgba(255,255,255,.94);color:#0f172a;display:grid;place-items:center;font-size:24px;text-decoration:none;box-shadow:0 10px 25px rgba(0,0,0,.25)}
    .loop-pill{position:absolute;top:10px;left:10px;display:inline-flex;align-items:center;gap:5px;padding:4px 9px;border-radius:999px;background:rgba(15,23,42,.72);color:#fff;font:700 10px/1 ui-monospace,monospace;letter-spacing:.06em;backdrop-filter:blur(6px);pointer-events:none}
    .loop-pill .dot{width:6px;height:6px;border-radius:999px;background:#34d399;display:inline-block}
    .sound-btn{position:absolute;bottom:10px;right:10px;width:40px;height:40px;border:0;border-radius:999px;background:rgba(15,23,42,.72);color:#fff;font-size:16px;cursor:pointer;display:grid;place-items:center;backdrop-filter:blur(6px)}
    h1{margin:0 0 8px;font-size:22px;letter-spacing:-.02em}
    .desc{margin:0 0 16px;color:#475569;font-size:14px;line-height:1.6}
    .timer{display:flex;align-items:center;justify-content:space-between;background:#f5f3ff;border:1px solid #ddd6fe;border-radius:12px;padding:12px 14px;margin-bottom:14px;font-size:13px;color:#4c1d95}
    .timer strong{font-family:ui-monospace,monospace;font-size:16px}
    .dest-box{background:#f8fafc;border:1px solid #e5e7eb;border-radius:12px;padding:11px 13px;margin-bottom:12px}
    .dest-box span{display:block;font-size:11px;font-weight:600;color:#64748b;margin-bottom:4px;text-transform:uppercase;letter-spacing:.04em}
    .dest-box code{display:block;font:500 12px/1.4 ui-monospace,monospace;color:#0f172a;word-break:break-all}
    .btn{width:100%;border:0;border-radius:12px;padding:14px 18px;font-size:15px;font-weight:600;cursor:pointer;color:#fff;background:linear-gradient(90deg,#6d28d9,#4f46e5);transition:transform .12s,opacity .15s}
    .btn:disabled{opacity:.55;cursor:not-allowed;background:#94a3b8}
    .btn:active:not(:disabled){transform:scale(.99)}
    .btn-outline{background:#fff;color:#4f46e5;border:1px solid #c7d2fe}
    .foot{margin-top:14px;text-align:center;font-size:11px;color:#94a3b8}
  </style>
</head>
<body>
  <main class="card">
    <div class="top">
      <span class="badge">${escapeHtml(String(link.link_type).replace('_', ' '))}</span>
      <span>${escapeHtml(link.domain || '')}</span>
    </div>
    ${mediaBlock}
    <h1>${title}</h1>
    <p class="desc">${desc}</p>
    ${
      timer > 0
        ? `<div class="timer" id="timerBox">
            <span>${autoContinue ? 'Auto-continue enabled (disclosed)' : 'Continue unlocks when countdown ends'}</span>
            <strong id="countdown">${timer}s</strong>
          </div>`
        : ''
    }
    ${doubleSection}
    <div class="foot">Powered by VeloLink</div>
  </main>
  <script>
    (function(){
      var slug = ${safeJson(link.slug)};
      var left = ${timer};
      var auto = ${autoContinue ? 'true' : 'false'};
      var btn = document.getElementById('continueBtn');
      var secBtn = document.getElementById('secondaryBtn');
      var cd = document.getElementById('countdown');
      var labelReady = ${safeJson(isDouble ? `Open ${link.primary_label || 'Destination 1'} →` : `Continue to ${destHostRaw} →`)};

      function trackAndGo(url, source){
        try {
          navigator.sendBeacon('${trackEndpoint}', JSON.stringify({ slug: slug, verified: true, source: source }));
        } catch(e){}
        window.location.href = url;
      }

      if (btn) btn.addEventListener('click', function(){ if(!btn.disabled) trackAndGo(btn.dataset.url, btn.dataset.source); });
      if (secBtn) secBtn.addEventListener('click', function(){ if(!secBtn.disabled) trackAndGo(secBtn.dataset.url, secBtn.dataset.source); });

      var vid = document.getElementById('vlVideo');
      var muteBtn = document.getElementById('vlMuteBtn');
      if (vid) {
        vid.muted = true;
        vid.loop = true;
        var ensurePlay = function(){ vid.play().catch(function(){}); };
        ensurePlay();
        vid.addEventListener('loadedmetadata', ensurePlay);
        vid.addEventListener('ended', function(){ vid.currentTime = 0; ensurePlay(); });
        if (muteBtn) {
          muteBtn.addEventListener('click', function(){
            vid.muted = !vid.muted;
            muteBtn.textContent = vid.muted ? '🔇' : '🔊';
            ensurePlay();
          });
        }
      }

      if (left > 0) {
        var iv = setInterval(function(){
          left -= 1;
          if (left <= 0) {
            clearInterval(iv);
            if (cd) cd.textContent = 'Ready';
            if (btn) { btn.disabled = false; btn.textContent = labelReady; }
            if (secBtn) secBtn.disabled = false;
            if (auto && btn) { trackAndGo(btn.dataset.url, 'continue'); }
          } else {
            var m = Math.floor(left / 60), s = left % 60;
            var txt = m > 0 ? m + ':' + String(s).padStart(2,'0') : s + 's';
            if (cd) cd.textContent = txt;
            if (btn) btn.textContent = 'Unlocks in ' + txt;
          }
        }, 1000);
      }
    })();
  </script>
</body>
</html>`,
  };
}

async function recordHitFast(admin: SupabaseClient, link: LinkRow, source: string) {
  const write = Promise.allSettled([
    admin.rpc('increment_link_click', { p_link_id: link.id, p_verified: false }),
    admin.from('analytics_events').insert({
      owner_id: link.owner_id,
      link_id: link.id,
      slug: link.slug,
      link_type: link.link_type,
      day_key: todayKey(),
      verified: false,
      source,
    }),
  ]);
  // Never let analytics latency slow down a redirect beyond 350ms
  await Promise.race([write, new Promise((resolve) => setTimeout(resolve, 350))]);
}

export const handler: Handler = async (event) => {
  const path = event.path || '/';
  const slug = extractSlug(path);

  if (!slug) {
    return errorHtml('404 NOT FOUND', 'Link not found', 'That short link does not exist or has an invalid format.', 404);
  }
  if (!SUPABASE_URL || !SERVICE_KEY) {
    return errorHtml('CONFIG ERROR', 'Server not configured', 'Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Netlify environment variables.', 500);
  }

  const admin = getClient();
  let link: LinkRow | null = null;
  const cached = getCachedLink(slug);

  if (cached.hit) {
    link = cached.data;
  } else {
    const { data, error } = await admin
      .from('links')
      .select(LINK_COLUMNS)
      .eq('slug', slug)
      .maybeSingle();

    if (error) {
      return errorHtml('SERVER ERROR', 'Preview unavailable', 'Unable to resolve this link right now. Please try again shortly.', 500);
    }
    link = (data as LinkRow | null) || null;
    if (link) setCachedLink(slug, link);
  }

  if (!link) {
    return errorHtml('404 NOT FOUND', 'Link not found', `The short link /${slug} does not exist or was removed.`, 404);
  }
  if (!link.is_active) {
    return errorHtml('LINK DISABLED', 'Link paused', 'This link has been temporarily disabled by its administrator.', 410);
  }
  if (link.expires_at && new Date(link.expires_at).getTime() < Date.now()) {
    return errorHtml('LINK EXPIRED', 'Link expired', 'This link is past its expiration date.', 410);
  }
  if (!isSafeHttpUrl(link.destination_url)) {
    return errorHtml('INVALID URL', 'Destination blocked', 'The target URL is invalid or uses an unsupported scheme.', 400);
  }

  // Prevent redirect loop back to self
  const host = event.headers.host || '';
  try {
    const dest = new URL(link.destination_url);
    if (host && dest.host === host && extractSlug(dest.pathname) === slug) {
      return errorHtml('INVALID URL', 'Redirect loop detected', 'This link points back to itself and cannot be followed.', 400);
    }
  } catch {
    return errorHtml('INVALID URL', 'Invalid destination', 'The target URL could not be parsed.', 400);
  }

  const userAgent = event.headers['user-agent'] || '';
  const isCrawler = CRAWLER_RE.test(userAgent);
  const siteUrl = process.env.VITE_SITE_URL || (host ? `https://${host}` : `https://${link.domain}`);
  const timer = Number(link.timer_seconds || 0);

  // SMART links ALWAYS redirect real human browsers directly via HTTP 302 (no interstitial page!)
  // unless an explicit countdown timer > 0 was configured.
  // VIDEO/IMAGE links redirect directly when preview_enabled is false (Direct Redirect mode) and timer === 0,
  // or show the sleek preview card when preview_enabled is true.
  // Social crawlers always receive clean Open Graph HTML metadata.
  const shouldRenderHtml =
    isCrawler ||
    link.link_type === 'DOUBLE_LINK' ||
    timer > 0 ||
    (link.link_type !== 'SMART' && Boolean(link.preview_enabled));

  if (!isCrawler) {
    await recordHitFast(admin, link, shouldRenderHtml ? 'preview' : 'redirect');
  }

  if (shouldRenderHtml) {
    return renderLandingPage(link, siteUrl);
  }

  return {
    statusCode: 302,
    headers: {
      Location: link.destination_url,
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
    },
    body: '',
  };
};
