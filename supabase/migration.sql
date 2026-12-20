-- ============================================================
-- VeloLink Database Schema (Supabase PostgreSQL)
-- Run in Supabase Dashboard -> SQL Editor -> New query
-- ============================================================

create extension if not exists "pgcrypto";

-- 1. Administrator allowlist (no public admin registration)
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  created_at timestamptz not null default now()
);

-- 2. Links table
create table if not exists public.links (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-zA-Z0-9_-]{3,64}$'),
  destination_url text not null check (length(destination_url) between 8 and 1000),
  secondary_url text not null default '',
  primary_label text not null default '',
  secondary_label text not null default '',
  domain text not null,
  link_type text not null check (link_type in ('SMART', 'VIDEO', 'IMAGE', 'DOUBLE_LINK')),
  extension text not null default '' check (extension in ('', '.mp4', '.mov', '.mp3', '.pdf')),
  preview_enabled boolean not null default true,
  preview_title text not null default '',
  preview_description text not null default '',
  preview_image text not null default '',
  video_url text not null default '',
  aspect_ratio text not null default '16:9' check (aspect_ratio in ('16:9', '4:3', '1:1', '9:16')),
  timer_seconds integer not null default 0 check (timer_seconds in (0, 30, 60, 120, 180, 300)),
  auto_continue boolean not null default false,
  is_active boolean not null default true,
  click_count bigint not null default 0 check (click_count >= 0),
  estimated_clicks bigint not null default 0 check (estimated_clicks >= 0),
  verified_clicks bigint not null default 0 check (verified_clicks >= 0),
  expires_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_links_owner_created on public.links(owner_id, created_at desc);
create index if not exists idx_links_slug on public.links(slug);

-- 3. Privacy-conscious analytics events (no IP, no cookies, no PII)
create table if not exists public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  link_id uuid not null references public.links(id) on delete cascade,
  slug text not null,
  link_type text not null check (link_type in ('SMART', 'VIDEO', 'IMAGE', 'DOUBLE_LINK')),
  day_key text not null check (day_key ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
  verified boolean not null default false,
  source text not null default 'preview' check (source in ('preview', 'continue', 'redirect', 'double_step_1', 'double_step_2')),
  created_at timestamptz not null default now()
);

create index if not exists idx_analytics_owner_day on public.analytics_events(owner_id, day_key desc);
create index if not exists idx_analytics_link_id on public.analytics_events(link_id);

-- 4. Workspace settings (one row per admin)
create table if not exists public.app_settings (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  site_name text not null default 'VeloLink',
  site_description text not null default 'Smart Link, Image & Video Preview Platform',
  default_domain text not null default 'yourbrand.netlify.app',
  configured_domains text[] not null default array['yourbrand.netlify.app'],
  default_extension text not null default '' check (default_extension in ('', '.mp4', '.mov', '.mp3', '.pdf')),
  default_timer_seconds integer not null default 0 check (default_timer_seconds in (0, 30, 60, 120, 180, 300)),
  default_preview_image text not null default '',
  theme_mode text not null default 'LIGHT' check (theme_mode in ('LIGHT', 'DARK', 'SYSTEM')),
  analytics_enabled boolean not null default true,
  bot_filter_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

-- Updated-at trigger
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_links_updated_at on public.links;
create trigger trg_links_updated_at before update on public.links
  for each row execute function public.set_updated_at();

drop trigger if exists trg_settings_updated_at on public.app_settings;
create trigger trg_settings_updated_at before update on public.app_settings
  for each row execute function public.set_updated_at();

-- Atomic click counter RPC (called server-side by Netlify Function)
create or replace function public.increment_link_click(p_link_id uuid, p_verified boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.links
  set
    click_count = click_count + 1,
    verified_clicks = verified_clicks + case when p_verified then 1 else 0 end,
    estimated_clicks = estimated_clicks + case when p_verified then 0 else 1 end
  where id = p_link_id;
end;
$$;

-- Enable Row Level Security everywhere
alter table public.admin_users enable row level security;
alter table public.links enable row level security;
alter table public.analytics_events enable row level security;
alter table public.app_settings enable row level security;

-- Owner-only RLS policies (service_role bypasses RLS inside Netlify Functions)
drop policy if exists "admin_read_own" on public.admin_users;
create policy "admin_read_own" on public.admin_users
  for select using (auth.uid() = user_id);

drop policy if exists "links_owner_all" on public.links;
create policy "links_owner_all" on public.links
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

drop policy if exists "analytics_owner_select" on public.analytics_events;
create policy "analytics_owner_select" on public.analytics_events
  for select using (auth.uid() = owner_id);

drop policy if exists "analytics_owner_delete" on public.analytics_events;
create policy "analytics_owner_delete" on public.analytics_events
  for delete using (auth.uid() = owner_id);

drop policy if exists "settings_owner_all" on public.app_settings;
create policy "settings_owner_all" on public.app_settings
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
