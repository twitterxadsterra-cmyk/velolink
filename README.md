# VeloLink — Netlify Smart Link, Image Preview & Video Preview Platform

Production-ready React + Vite + TypeScript + Tailwind + Netlify Functions + Supabase + PWA application.

## 1. Quick Deployment Steps (Netlify + Supabase Free Tier)

### Step A: Set up Supabase (Free Plan)
1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor → New Query**, paste the full contents of `supabase/migration.sql`, and click **Run**.
3. Open **Authentication → Users → Add User** and create your single administrator email/password account (disable public sign-ups under Authentication → Providers → Email).
4. Copy these 3 values from **Project Settings → API**:
   - Project URL (`SUPABASE_URL` & `VITE_SUPABASE_URL`)
   - `anon` public key (`VITE_SUPABASE_ANON_KEY`)
   - `service_role` secret key (`SUPABASE_SERVICE_ROLE_KEY`) — **server-only!**

### Step B: Deploy to Netlify
1. Upload this folder to a **GitHub repository** (or run `netlify deploy` via Netlify CLI).
   - **Important:** Because this project includes serverless `netlify/functions/`, use GitHub import or Netlify CLI (drag-and-drop only deploys static files without functions).
2. In **Netlify → Site settings → Build & deploy**:
   - Build command: `npm run build`
   - Publish directory: `dist`
   - Functions directory: `netlify/functions`
3. In **Netlify → Site settings → Environment variables**, add every variable listed in `.env.example`:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_SITE_URL` (e.g. `https://yourbrand.netlify.app`)
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `ADMIN_ALLOWED_EMAILS` (your admin email)
4. Trigger **Deploy site**.

## 2. How Routing & Open Graph Work
- `/admin` → Admin Dashboard (React SPA)
- `/:slug` or `/:slug.mp4` or `/r/:slug` → Handled server-side by `netlify/functions/redirect.ts`
  - **Social Crawlers** (Facebook, WhatsApp, X, Telegram, LinkedIn, Discord) receive **initial HTML** with accurate `og:*` and `twitter:*` tags.
  - **Video / Image / Double Google Link** pages serve a responsive landing page with countdown timer, optional video play link, explicit destination disclosure, and beacon click tracking.
  - **Smart Links without preview cards** perform a fast `302` redirect and record an estimated click.
- `/api/*` → Protected Netlify Function (`netlify/functions/api.ts`) requiring a valid Supabase JWT matching `ADMIN_ALLOWED_EMAILS`.

## 3. Free-Tier Quotas & Notes
- **Netlify Free:** Includes generous static bandwidth and monthly function invocations for personal use.
- **Supabase Free:** Projects may pause after 7 days of inactivity on the free tier; visit your dashboard or add a lightweight cron ping to keep active.
- **Social Previews:** Facebook, WhatsApp, and X control their own crawler caching and display rules; test live URLs using each platform's sharing debugger.

## 4. Local Development
```bash
npm install
cp .env.example .env
npm run dev
```
For local testing with Netlify Functions:
```bash
npm install -g netlify-cli
netlify dev
```
