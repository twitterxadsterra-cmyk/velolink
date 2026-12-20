import React, { useState } from 'react';
import { Lock, ShieldCheck, AlertCircle } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { Card, Input, PrimaryButton } from '../components/UI';

export function LoginPage({ onSuccess }: { onSuccess: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setError(null);
    setLoading(true);
    const { error: err } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (err) {
      setError(err.message);
      return;
    }
    onSuccess();
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f7f7fb] p-6">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center">
          <img src="/icon.svg" alt="VeloLink" className="h-14 w-14 rounded-2xl shadow-elevated mb-4" />
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">VeloLink Admin</h1>
          <p className="mt-1 text-sm text-slate-500">
            Personal Smart Link, Image &amp; Video Preview Platform
          </p>
        </div>

        <Card className="p-6">
          {!isSupabaseConfigured ? (
            <div className="space-y-3 text-sm text-slate-600">
              <div className="flex items-start gap-2.5 rounded-xl bg-amber-50 p-3 text-amber-800 border border-amber-200">
                <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Environment variables needed</p>
                  <p className="text-xs mt-1">
                    Add <code className="font-mono">VITE_SUPABASE_URL</code>, <code className="font-mono">VITE_SUPABASE_ANON_KEY</code>, <code className="font-mono">SUPABASE_URL</code>, and <code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code> in Netlify Site Settings → Environment Variables, then redeploy.
                  </p>
                </div>
              </div>
              <p className="text-xs text-slate-500">
                See <code className="font-mono">README.md</code> inside this project for the complete 5-minute Supabase + Netlify setup guide.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 border border-rose-200">
                  {error}
                </div>
              )}
              <Input
                label="Administrator Email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
              <Input
                label="Password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
              <PrimaryButton type="submit" loading={loading} className="w-full py-3">
                <Lock className="h-4 w-4" />
                Sign In to Dashboard
              </PrimaryButton>
            </form>
          )}
        </Card>

        <div className="flex items-center justify-center gap-1.5 text-xs text-slate-500">
          <ShieldCheck className="h-4 w-4 text-violet-600" />
          No public registration • Create your admin user in Supabase Auth
        </div>
      </div>
    </div>
  );
}
