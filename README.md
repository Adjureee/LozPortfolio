# LozPortfolio

The portfolio of John Lyold Lozada: projects, experience and contact details, managed through a private dashboard.

**Live:** [johnlozada.is-a.dev](https://johnlozada.is-a.dev)

## What's inside

- **Public site**: a portfolio drawn with points of light in WebGL2. In an opened project, the source files and commits of its repository are lights that link to GitHub. Every project in the CMS also has a case-study page.
- **Dashboard** (`/dashboard`): sign in to edit projects, experience, achievements, site settings and messages, and to see visitor analytics.
- **Numbers from GitHub**: commits and files of the linked public repositories, read once a day, plus original repositories that others have starred. If GitHub does not answer, the page uses the dated copy in `src/data/evidence.json`.
- **mcp-bench in the browser**: the checks of [mcp-bench](https://github.com/Adjureee/mcp-bench) run on the page, on text the visitor can edit.
- **Command menu**: press Ctrl K (or ⌘K) to jump to any section or project.
- **Accessibility**: works with a keyboard, stands still when the visitor's system asks for reduced motion, and becomes a full text page without WebGL2 or JavaScript.

## Stack

| Area | Tools |
|---|---|
| Framework | Next.js 15 (App Router), React 19, TypeScript |
| Styling | Tailwind CSS |
| Motion | GSAP ScrollTrigger, Framer Motion, Lenis, WebGL2 |
| Content and auth | Supabase (Postgres, Auth, Row Level Security) |
| Images | Cloudinary |
| Analytics map | Mapbox GL JS |

## How it works

- Public pages read content with a cookie-free Supabase client (`src/lib/supabase/public.ts`), so they can be cached. They refresh every 5 minutes, and saving in the dashboard refreshes them immediately.
- If Supabase is unreachable during a refresh, visitors keep seeing the last good version of the page.
- Dashboard pages are never cached. Access requires a Supabase Auth user listed in `admin_profiles`.

```text
src/app/                  Routes, metadata, server actions
src/components/signal/    The home page: engine, scenes, panels, mcp-bench checks
src/components/public/    Contact form, command menu, case-study parts
src/components/dashboard/ Dashboard UI
src/lib/                  Data loading, GitHub evidence, Supabase clients, types
verify/                   Tests of the rules behind the page
supabase/schema.sql       Database setup (see the note below)
```

## Run it locally

```bash
git clone https://github.com/Adjureee/LozPortfolio.git
cd LozPortfolio
npm install
cp .env.example .env.local   # then fill in the values
npm run dev
```

| Variable | Used for |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public content and sign-in. Required to run and to build |
| `SUPABASE_SERVICE_ROLE_KEY` | Dashboard writes and contact messages. Server only |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Image uploads |
| `NEXT_PUBLIC_SITE_URL` | Canonical links and sitemap |
| `NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN` | Visitor map in the dashboard |

**Database note:** `supabase/schema.sql` is behind the live database. It does not yet create the `achievements`, `messages` or `visitors` tables, or some newer columns.

## Checks

```bash
npm run typecheck
npm run lint
npm run build
node --test verify/*.test.mjs
```

Refresh the saved GitHub copy (needs no key):

```bash
node scripts/save-evidence.mjs Adjureee <owner/name> [owner/name ...]
```

## Deployment

The site runs on Vercel. Set the same variables in the project settings and make them available at build time.
