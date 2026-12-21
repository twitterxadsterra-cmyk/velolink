import type { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const ALLOWED_EMAILS = (process.env.ADMIN_ALLOWED_EMAILS || '')
  .split(',')
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);

const SLUG_RE = /^[a-zA-Z0-9_-]{2,64}$/;
const ALLOWED_TYPES = new Set(['SMART', 'VIDEO', 'IMAGE', 'DOUBLE_LINK']);
const ALLOWED_EXT = new Set(['', '.mp4', '.mov', '.mp3', '.pdf']);
const ALLOWED_TIMERS = new Set([0, 30, 60, 120, 180, 300]);
const ALLOWED_RATIOS = new Set(['16:9', '4:3', '1:1', '9:16']);

function json(statusCode: number, body: unknown) {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
    body: JSON.stringify(body),
  };
}

function isSafeUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    return (u.protocol === 'https:' || u.protocol === 'http:') && u.hostname.includes('.');
  } catch {
    return false;
  }
}

function randomSlug(len = 4): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let out = '';
  for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export const handler: Handler = async (event) => {
  if (!SUPABASE_URL || !SERVICE_KEY) {
    return json(500, { error: 'Server missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.' });
  }
  const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
  const subPath = (event.path || '').replace(/^\/(\.netlify\/functions\/api|api)\/?/, '');
  const method = (event.httpMethod || 'GET').toUpperCase();

  // Public beacon endpoint for verified Continue clicks from server-rendered landing pages
  if (subPath === 'track' && method === 'POST') {
    try {
      const payload = JSON.parse(event.body || '{}');
      const slug = String(payload.slug || '');
      if (!SLUG_RE.test(slug)) return json(400, { error: 'Invalid slug' });
      const { data: link } = await admin
        .from('links')
        .select('id, owner_id, slug, link_type, is_active')
        .eq('slug', slug)
        .maybeSingle();
      if (!link || !link.is_active) return json(404, { error: 'Not found' });
      const allowedSources = new Set(['continue', 'double_step_1', 'double_step_2']);
      const source = allowedSources.has(payload.source) ? payload.source : 'continue';
      await Promise.all([
        admin.rpc('increment_link_click', { p_link_id: link.id, p_verified: true }),
        admin.from('analytics_events').insert({
          owner_id: link.owner_id,
          link_id: link.id,
          slug: link.slug,
          link_type: link.link_type,
          day_key: new Date().toISOString().slice(0, 10),
          verified: true,
          source,
        }),
      ]);
      return json(200, { ok: true });
    } catch {
      return json(400, { error: 'Malformed payload' });
    }
  }

  // Everything below requires verified Supabase JWT matching admin allowlist
  const authHeader = event.headers.authorization || event.headers.Authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) return json(401, { error: 'Authentication required' });

  const { data: userData, error: userErr } = await admin.auth.getUser(token);
  if (userErr || !userData?.user) return json(401, { error: 'Invalid session' });
  const user = userData.user;
  const email = (user.email || '').toLowerCase();
  if (ALLOWED_EMAILS.length > 0 && !ALLOWED_EMAILS.includes(email)) {
    return json(403, { error: 'This account is not authorized as an administrator.' });
  }

  // Slug availability check
  if (subPath === 'check-slug' && method === 'GET') {
    const slug = String(event.queryStringParameters?.slug || '').trim().toLowerCase();
    if (!SLUG_RE.test(slug)) return json(400, { available: false, error: 'Use 2-64 letters, digits, hyphens, or underscores.' });
    const { data } = await admin.from('links').select('id').eq('slug', slug).maybeSingle();
    return json(200, { slug, available: !data });
  }

  // List / Create links
  if (subPath === 'links' && method === 'GET') {
    const { data, error } = await admin
      .from('links')
      .select('*')
      .eq('owner_id', user.id)
      .order('created_at', { ascending: false });
    if (error) return json(500, { error: error.message });
    return json(200, { links: data || [] });
  }

  if (subPath === 'links' && method === 'POST') {
    try {
      const body = JSON.parse(event.body || '{}');
      const destinationUrl = String(body.destination_url || '').trim();
      if (!isSafeUrl(destinationUrl)) return json(400, { error: 'Enter a valid HTTP/HTTPS destination URL.' });
      const linkType = ALLOWED_TYPES.has(body.link_type) ? body.link_type : 'SMART';
      const secondaryUrl = String(body.secondary_url || '').trim();
      if (linkType === 'DOUBLE_LINK' && !isSafeUrl(secondaryUrl)) {
        return json(400, { error: 'Enter a valid second destination URL.' });
      }
      const previewImage = String(body.preview_image || '').trim();
      if (previewImage && !isSafeUrl(previewImage)) {
        return json(400, { error: 'Enter a valid HTTP/HTTPS preview image URL.' });
      }
      const videoUrl = String(body.video_url || '').trim();
      if (videoUrl && !isSafeUrl(videoUrl)) {
        return json(400, { error: 'Enter a valid HTTP/HTTPS video URL.' });
      }
      const extension = ALLOWED_EXT.has(body.extension) ? body.extension : '';
      const timerSeconds = ALLOWED_TIMERS.has(Number(body.timer_seconds)) ? Number(body.timer_seconds) : 0;
      const aspectRatio = ALLOWED_RATIOS.has(body.aspect_ratio) ? body.aspect_ratio : '16:9';
      let slug = String(body.slug || '').trim().toLowerCase();
      if (!slug) {
        slug = randomSlug(4);
        const { data: ex } = await admin.from('links').select('id').eq('slug', slug).maybeSingle();
        if (ex) {
          slug = randomSlug(4);
          const { data: ex2 } = await admin.from('links').select('id').eq('slug', slug).maybeSingle();
          if (ex2) slug = randomSlug(5);
        }
      } else if (!SLUG_RE.test(slug)) {
        return json(400, { error: 'Invalid custom alias (use 2-64 letters, numbers, - or _).' });
      }
      const { data: created, error } = await admin
        .from('links')
        .insert({
          owner_id: user.id,
          slug,
          destination_url: destinationUrl.slice(0, 1000),
          secondary_url: secondaryUrl.slice(0, 1000),
          primary_label: String(body.primary_label || '').slice(0, 100),
          secondary_label: String(body.secondary_label || '').slice(0, 100),
          domain: String(body.domain || 'yourbrand.netlify.app').slice(0, 120),
          link_type: linkType,
          extension,
          preview_enabled: Boolean(body.preview_enabled ?? true),
          preview_title: String(body.preview_title || '').slice(0, 160),
          preview_description: String(body.preview_description || '').slice(0, 500),
          preview_image: previewImage.slice(0, 1000),
          video_url: videoUrl.slice(0, 1000),
          aspect_ratio: aspectRatio,
          timer_seconds: timerSeconds,
          auto_continue: Boolean(body.auto_continue && timerSeconds > 0),
          is_active: true,
        })
        .select('*')
        .single();
      if (error) {
        if (error.code === '23505') return json(409, { error: 'That slug is already taken.' });
        return json(500, { error: error.message });
      }
      return json(201, { link: created });
    } catch {
      return json(400, { error: 'Invalid request body' });
    }
  }

  // Update / Delete single link
  const linkMatch = subPath.match(/^links\/([a-f0-9-]{8,64})$/i);
  if (linkMatch && method === 'PATCH') {
    const id = linkMatch[1];
    try {
      const body = JSON.parse(event.body || '{}');
      const updates: Record<string, unknown> = {};
      if ('destination_url' in body) {
        if (!isSafeUrl(String(body.destination_url))) return json(400, { error: 'Invalid destination URL.' });
        updates.destination_url = String(body.destination_url).slice(0, 1000);
      }
      if ('secondary_url' in body) {
        const val = String(body.secondary_url || '').trim();
        if (val && !isSafeUrl(val)) return json(400, { error: 'Invalid secondary URL.' });
        updates.secondary_url = val.slice(0, 1000);
      }
      if ('primary_label' in body) updates.primary_label = String(body.primary_label || '').slice(0, 100);
      if ('secondary_label' in body) updates.secondary_label = String(body.secondary_label || '').slice(0, 100);
      if ('preview_title' in body) updates.preview_title = String(body.preview_title || '').slice(0, 160);
      if ('preview_description' in body) updates.preview_description = String(body.preview_description || '').slice(0, 500);
      if ('preview_image' in body) {
        const val = String(body.preview_image || '').trim();
        if (val && !isSafeUrl(val)) return json(400, { error: 'Invalid preview image URL.' });
        updates.preview_image = val.slice(0, 1000);
      }
      if ('video_url' in body) {
        const val = String(body.video_url || '').trim();
        if (val && !isSafeUrl(val)) return json(400, { error: 'Invalid video URL.' });
        updates.video_url = val.slice(0, 1000);
      }
      if ('preview_enabled' in body) updates.preview_enabled = Boolean(body.preview_enabled);
      if ('is_active' in body) updates.is_active = Boolean(body.is_active);
      if ('auto_continue' in body) updates.auto_continue = Boolean(body.auto_continue);
      if ('extension' in body && ALLOWED_EXT.has(body.extension)) updates.extension = body.extension;
      if ('timer_seconds' in body && ALLOWED_TIMERS.has(Number(body.timer_seconds))) {
        updates.timer_seconds = Number(body.timer_seconds);
        if (Number(body.timer_seconds) === 0) updates.auto_continue = false;
      }
      const { data, error } = await admin
        .from('links')
        .update(updates)
        .eq('id', id)
        .eq('owner_id', user.id)
        .select('*')
        .single();
      if (error) return json(500, { error: error.message });
      return json(200, { link: data });
    } catch {
      return json(400, { error: 'Invalid request body' });
    }
  }

  if (linkMatch && method === 'DELETE') {
    const id = linkMatch[1];
    const { error } = await admin.from('links').delete().eq('id', id).eq('owner_id', user.id);
    if (error) return json(500, { error: error.message });
    return json(200, { ok: true });
  }

  // Analytics
  if (subPath === 'analytics' && method === 'GET') {
    const { data, error } = await admin
      .from('analytics_events')
      .select('*')
      .eq('owner_id', user.id)
      .order('created_at', { ascending: false })
      .limit(300);
    if (error) return json(500, { error: error.message });
    return json(200, { events: data || [] });
  }

  // Settings
  if (subPath === 'settings' && method === 'GET') {
    const { data } = await admin.from('app_settings').select('*').eq('owner_id', user.id).maybeSingle();
    return json(200, { settings: data || null });
  }

  if (subPath === 'settings' && method === 'PUT') {
    try {
      const b = JSON.parse(event.body || '{}');
      const { data, error } = await admin
        .from('app_settings')
        .upsert({
          owner_id: user.id,
          site_name: String(b.site_name || 'VeloLink').slice(0, 60),
          site_description: String(b.site_description || '').slice(0, 240),
          default_domain: String(b.default_domain || 'yourbrand.netlify.app').slice(0, 120),
          configured_domains: Array.isArray(b.configured_domains) && b.configured_domains.length > 0
            ? b.configured_domains.slice(0, 10).map((d: unknown) => String(d).trim()).filter(Boolean)
            : ['yourbrand.netlify.app'],
          default_extension: ALLOWED_EXT.has(b.default_extension) ? b.default_extension : '',
          default_timer_seconds: ALLOWED_TIMERS.has(Number(b.default_timer_seconds)) ? Number(b.default_timer_seconds) : 0,
          default_preview_image: String(b.default_preview_image || '').slice(0, 1000),
          theme_mode: ['LIGHT', 'DARK', 'SYSTEM'].includes(b.theme_mode) ? b.theme_mode : 'LIGHT',
          analytics_enabled: Boolean(b.analytics_enabled ?? true),
          bot_filter_enabled: Boolean(b.bot_filter_enabled ?? true),
        })
        .select('*')
        .single();
      if (error) return json(500, { error: error.message });
      return json(200, { settings: data });
    } catch {
      return json(400, { error: 'Invalid settings payload' });
    }
  }

  return json(404, { error: 'Endpoint not found' });
};
