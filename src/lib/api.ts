import { supabase } from './supabase';
import type { AnalyticsEventRecord, AppSettingsRecord, SmartLinkRecord } from '../types';

async function getAccessToken(): Promise<string> {
  if (!supabase) throw new Error('Supabase is not configured. Add env variables in Netlify.');
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('Authentication required.');
  return token;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await getAccessToken();
  const res = await fetch(`/api/${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(init.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  checkSlug: (slug: string) =>
    request<{ slug: string; available: boolean; error?: string }>(
      `check-slug?slug=${encodeURIComponent(slug)}`
    ),
  listLinks: () => request<{ links: SmartLinkRecord[] }>('links'),
  createLink: (payload: Partial<SmartLinkRecord>) =>
    request<{ link: SmartLinkRecord }>('links', { method: 'POST', body: JSON.stringify(payload) }),
  updateLink: (id: string, payload: Partial<SmartLinkRecord>) =>
    request<{ link: SmartLinkRecord }>(`links/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteLink: (id: string) => request<{ ok: boolean }>(`links/${id}`, { method: 'DELETE' }),
  listAnalytics: () => request<{ events: AnalyticsEventRecord[] }>('analytics'),
  getSettings: () => request<{ settings: AppSettingsRecord | null }>('settings'),
  saveSettings: (settings: AppSettingsRecord) =>
    request<{ settings: AppSettingsRecord }>('settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    }),
};
