import React, { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BarChart3,
  Image as ImageIcon,
  LayoutDashboard,
  Link2,
  List,
  LogOut,
  Menu,
  PlayCircle,
  Repeat,
  Settings,
  Smartphone,
  X,
} from 'lucide-react';
import type { AnalyticsEventRecord, AppSettingsRecord, NavSection, SmartLinkRecord } from './types';
import { supabase } from './lib/supabase';
import { api } from './lib/api';
import { defaultSiteDomain, shortUrlOf } from './lib/utils';
import { LoginPage } from './pages/LoginPage';
import { OverviewPage } from './pages/OverviewPage';
import { SmartLinkPage } from './pages/SmartLinkPage';
import { DoubleLinkPage, ImagePagesPage, VideoPagesPage } from './pages/MediaPages';
import { AllLinksPage } from './pages/AllLinksPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { PwaInfoPage, SettingsPage } from './pages/SettingsAndPwaPages';
import { CopyButton, Modal } from './components/UI';

const NAV_ITEMS: { id: NavSection; label: string; icon: React.ElementType }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'smart', label: 'Smart Link', icon: Link2 },
  { id: 'video', label: 'Video Pages', icon: PlayCircle },
  { id: 'image', label: 'Image Pages', icon: ImageIcon },
  { id: 'double', label: 'Double Google Link', icon: Repeat },
  { id: 'links', label: 'All Links', icon: List },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'pwa', label: 'PWA Info', icon: Smartphone },
];

const DEFAULT_SETTINGS: AppSettingsRecord = {
  site_name: 'VeloLink',
  site_description: 'Smart Link, Image & Video Preview Platform',
  default_domain: defaultSiteDomain(),
  configured_domains: [defaultSiteDomain()],
  default_extension: '',
  default_timer_seconds: 0,
  default_preview_image: '',
  theme_mode: 'LIGHT',
  analytics_enabled: true,
  bot_filter_enabled: true,
};

export default function App() {
  const [sessionReady, setSessionReady] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [section, setSection] = useState<NavSection>('overview');
  const [mobileMenu, setMobileMenu] = useState(false);
  const [links, setLinks] = useState<SmartLinkRecord[]>([]);
  const [events, setEvents] = useState<AnalyticsEventRecord[]>([]);
  const [settings, setSettings] = useState<AppSettingsRecord>(DEFAULT_SETTINGS);
  const [createdModal, setCreatedModal] = useState<SmartLinkRecord | null>(null);
  const [toast, setToast] = useState<{ msg: string; error?: boolean } | null>(null);
  const [swUpdate, setSwUpdate] = useState<ServiceWorker | null>(null);

  const showToast = useCallback((msg: string, error = false) => {
    setToast({ msg, error });
    setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => {
    const onUpdate = (e: Event) => setSwUpdate((e as CustomEvent).detail);
    window.addEventListener('velolink:sw-update', onUpdate);
    return () => window.removeEventListener('velolink:sw-update', onUpdate);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const isDark =
      settings.theme_mode === 'DARK' ||
      (settings.theme_mode === 'SYSTEM' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    root.classList.toggle('dark', isDark);
  }, [settings.theme_mode]);

  const loadData = useCallback(async () => {
    try {
      const [linksRes, analyticsRes, settingsRes] = await Promise.all([
        api.listLinks(),
        api.listAnalytics(),
        api.getSettings(),
      ]);
      setLinks(linksRes.links);
      setEvents(analyticsRes.events);
      if (settingsRes.settings) setSettings(settingsRes.settings);
    } catch (err: any) {
      showToast(err.message || 'Failed to sync dashboard data', true);
    }
  }, [showToast]);

  useEffect(() => {
    if (!supabase) {
      setSessionReady(true);
      return;
    }
    supabase.auth.getSession().then(({ data }) => {
      const ok = Boolean(data.session);
      setAuthenticated(ok);
      setSessionReady(true);
      if (ok) loadData();
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_ev, session) => {
      const ok = Boolean(session);
      setAuthenticated(ok);
      if (ok) loadData();
    });
    return () => sub.subscription.unsubscribe();
  }, [loadData]);

  if (!sessionReady) {
    return (
      <div className="min-h-screen grid place-items-center bg-[#f7f7fb]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-violet-200 border-t-violet-600" />
      </div>
    );
  }

  if (!authenticated) {
    return <LoginPage onSuccess={() => loadData()} />;
  }

  const handleCreated = (link: SmartLinkRecord) => {
    setLinks((prev) => [link, ...prev]);
    setCreatedModal(link);
    showToast(`Created /${link.slug}${link.extension}`);
  };

  return (
    <div className="min-h-screen bg-[#f7f7fb] text-slate-900 dark:bg-[#0b0e14] dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:flex lg:w-64 lg:flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3 px-5 py-5 border-b border-slate-100 dark:border-slate-800">
          <img src="/icon.svg" alt="VeloLink" className="h-9 w-9 rounded-xl" />
          <div>
            <p className="font-display text-base font-bold leading-tight">{settings.site_name}</p>
            <p className="text-[11px] text-slate-500">Smart Link Platform</p>
          </div>
        </div>
        <nav className="flex-1 space-y-1 p-3 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setSection(item.id)}
                className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  active
                    ? 'bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300'
                    : 'text-slate-600 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
        <div className="p-3 border-t border-slate-100 dark:border-slate-800">
          <button
            onClick={() => supabase?.auth.signOut()}
            className="w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-rose-600 hover:bg-rose-50"
          >
            <LogOut className="h-4 w-4" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur lg:hidden dark:border-slate-800 dark:bg-slate-900/95">
        <div className="flex items-center gap-2.5">
          <img src="/icon.svg" alt="VeloLink" className="h-8 w-8 rounded-lg" />
          <span className="font-display font-bold">{settings.site_name}</span>
        </div>
        <button onClick={() => setMobileMenu(true)} className="rounded-lg p-2 hover:bg-slate-100" aria-label="Menu">
          <Menu className="h-5 w-5" />
        </button>
      </header>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileMenu && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div className="fixed inset-0 bg-black/40" onClick={() => setMobileMenu(false)} />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              className="fixed inset-y-0 left-0 flex w-72 flex-col bg-white p-4 shadow-xl dark:bg-slate-900"
            >
              <div className="flex items-center justify-between mb-4">
                <span className="font-display font-bold">{settings.site_name}</span>
                <button onClick={() => setMobileMenu(false)} className="p-1.5"><X className="h-5 w-5" /></button>
              </div>
              <nav className="flex-1 space-y-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      onClick={() => { setSection(item.id); setMobileMenu(false); }}
                      className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                        section === item.id ? 'bg-violet-50 text-violet-700' : 'text-slate-600'
                      }`}
                    >
                      <Icon className="h-4 w-4" /> {item.label}
                    </button>
                  );
                })}
              </nav>
              <div className="pt-3 mt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  onClick={() => {
                    setMobileMenu(false);
                    supabase?.auth.signOut();
                  }}
                  className="w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-rose-600 hover:bg-rose-50"
                >
                  <LogOut className="h-4 w-4" /> Sign Out
                </button>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="lg:pl-64">
        <div className="mx-auto max-w-6xl p-4 sm:p-6 lg:p-8">
          {swUpdate && (
            <div className="mb-4 flex items-center justify-between rounded-xl border border-violet-200 bg-violet-50 px-4 py-2.5 text-xs text-violet-900">
              <span>A new version of VeloLink is available.</span>
              <button
                onClick={() => {
                  swUpdate.postMessage('SKIP_WAITING');
                  window.location.reload();
                }}
                className="font-bold underline"
              >
                Update now
              </button>
            </div>
          )}

          <AnimatePresence mode="wait">
            <motion.div
              key={section}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
            >
              {section === 'overview' && (
                <OverviewPage
                  links={links}
                  events={events}
                  defaultDomain={settings.default_domain}
                  onNavigate={setSection}
                  onCopied={(m) => showToast(m)}
                />
              )}
              {section === 'smart' && (
                <SmartLinkPage settings={settings} onCreated={handleCreated} onToast={showToast} />
              )}
              {section === 'video' && (
                <VideoPagesPage settings={settings} onCreated={handleCreated} onToast={showToast} />
              )}
              {section === 'image' && (
                <ImagePagesPage settings={settings} onCreated={handleCreated} onToast={showToast} />
              )}
              {section === 'double' && (
                <DoubleLinkPage settings={settings} onCreated={handleCreated} onToast={showToast} />
              )}
              {section === 'links' && (
                <AllLinksPage
                  links={links}
                  siteName={settings.site_name}
                  onToast={showToast}
                  onToggle={async (link) => {
                    try {
                      const res = await api.updateLink(link.id, { is_active: !link.is_active });
                      setLinks((prev) => prev.map((l) => (l.id === link.id ? res.link : l)));
                      showToast(res.link.is_active ? 'Link enabled' : 'Link paused');
                    } catch (err: any) {
                      showToast(err.message || 'Failed to update status', true);
                    }
                  }}
                  onUpdate={async (id, patch) => {
                    try {
                      const res = await api.updateLink(id, patch);
                      setLinks((prev) => prev.map((l) => (l.id === id ? res.link : l)));
                      showToast('Link updated');
                    } catch (err: any) {
                      showToast(err.message || 'Failed to update link', true);
                      throw err;
                    }
                  }}
                  onDelete={async (link) => {
                    try {
                      await api.deleteLink(link.id);
                      setLinks((prev) => prev.filter((l) => l.id !== link.id));
                      showToast(`Deleted /${link.slug}`);
                    } catch (err: any) {
                      showToast(err.message || 'Failed to delete link', true);
                    }
                  }}
                />
              )}
              {section === 'analytics' && <AnalyticsPage links={links} events={events} />}
              {section === 'settings' && (
                <SettingsPage
                  settings={settings}
                  onSave={async (next) => {
                    try {
                      const res = await api.saveSettings(next);
                      setSettings(res.settings);
                      showToast('Settings saved');
                    } catch (err: any) {
                      showToast(err.message || 'Failed to save settings', true);
                    }
                  }}
                />
              )}
              {section === 'pwa' && <PwaInfoPage />}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      <Modal open={Boolean(createdModal)} title="Link Created!" onClose={() => setCreatedModal(null)}>
        {createdModal && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <span className="truncate font-mono text-sm font-semibold text-violet-700">{shortUrlOf(createdModal)}</span>
              <CopyButton text={shortUrlOf(createdModal)} onCopied={() => showToast('Copied short URL')} />
            </div>
            <a
              href={`/${createdModal.slug}${createdModal.extension}`}
              target="_blank"
              rel="noopener noreferrer"
              className="block w-full rounded-xl bg-violet-600 py-2.5 text-center text-sm font-semibold text-white hover:bg-violet-700"
            >
              Open Generated Link
            </a>
          </div>
        )}
      </Modal>

      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className={`fixed bottom-5 right-5 z-50 rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-lg ${
              toast.error ? 'bg-rose-600' : 'bg-slate-900'
            }`}
          >
            {toast.msg}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
