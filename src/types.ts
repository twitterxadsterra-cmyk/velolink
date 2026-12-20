export type LinkType = 'SMART' | 'VIDEO' | 'IMAGE' | 'DOUBLE_LINK';
export type LinkExtension = '' | '.mp4' | '.mov' | '.mp3' | '.pdf';
export type AspectRatio = '16:9' | '4:3' | '1:1' | '9:16';
export type ThemeMode = 'LIGHT' | 'DARK' | 'SYSTEM';

export type NavSection =
  | 'overview'
  | 'smart'
  | 'video'
  | 'image'
  | 'double'
  | 'links'
  | 'analytics'
  | 'settings'
  | 'pwa';

export interface SmartLinkRecord {
  id: string;
  owner_id: string;
  slug: string;
  destination_url: string;
  secondary_url: string;
  primary_label: string;
  secondary_label: string;
  domain: string;
  link_type: LinkType;
  extension: LinkExtension;
  preview_enabled: boolean;
  preview_title: string;
  preview_description: string;
  preview_image: string;
  video_url: string;
  aspect_ratio: AspectRatio;
  timer_seconds: number;
  auto_continue: boolean;
  is_active: boolean;
  click_count: number;
  estimated_clicks: number;
  verified_clicks: number;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AnalyticsEventRecord {
  id: string;
  owner_id: string;
  link_id: string;
  slug: string;
  link_type: LinkType;
  day_key: string;
  verified: boolean;
  source: string;
  created_at: string;
}

export interface AppSettingsRecord {
  owner_id?: string;
  site_name: string;
  site_description: string;
  default_domain: string;
  configured_domains: string[];
  default_extension: LinkExtension;
  default_timer_seconds: number;
  default_preview_image: string;
  theme_mode: ThemeMode;
  analytics_enabled: boolean;
  bot_filter_enabled: boolean;
}

export interface BulkResultItem {
  originalUrl: string;
  shortUrl?: string;
  slug?: string;
  success: boolean;
  message: string;
}

export const TIMER_OPTIONS = [
  { value: 0, label: 'Off' },
  { value: 30, label: '30 sec' },
  { value: 60, label: '1 min' },
  { value: 120, label: '2 min' },
  { value: 180, label: '3 min' },
  { value: 300, label: '5 min' },
];

export const EXT_OPTIONS: { value: LinkExtension; label: string }[] = [
  { value: '', label: 'None' },
  { value: '.mp4', label: '.mp4' },
  { value: '.mov', label: '.mov' },
  { value: '.mp3', label: '.mp3' },
  { value: '.pdf', label: '.pdf' },
];
