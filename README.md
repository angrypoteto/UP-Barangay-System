# Barangay Connect

Community portal for Barangay U.P. Campus, Quezon City. Residents file concerns,
raise suggestions, and follow announcements; moderators triage what comes in;
admins manage users and settings.

## Stack

| Layer    | Choice |
|----------|--------|
| Web      | Next.js 14 (App Router), React 18, TypeScript |
| UI       | MUI 6 with Emotion |
| Backend  | Supabase (Postgres, Auth, Storage, RLS) |
| AI       | Groq, for concern triage and post moderation |
| Monorepo | pnpm workspaces + Turborepo |

```
apps/web        Next.js application
apps/backend    Supabase project: migrations and seed
packages/shared Shared TypeScript types
```

## Getting started

Requires Node 18+ and pnpm 9.

```bash
pnpm install
cp apps/web/.env.local.example apps/web/.env.local   # then fill in the values
pnpm dev
```

The app serves on http://localhost:3000. If that port is taken, Next.js moves to
the next free one -- read the port off the startup banner rather than assuming.

### Environment

`apps/web/.env.local` needs three values, all from
Supabase dashboard -> Project Settings -> API:

| Variable | Scope | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | public | Project endpoint |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | public | Browser client; constrained by RLS |
| `SUPABASE_SERVICE_ROLE_KEY` | **server only** | Privileged API routes; bypasses RLS |

The service role key must never gain a `NEXT_PUBLIC_` prefix. Anything holding
it can read and write every table regardless of policy.

## Commands

| Command | Effect |
|---|---|
| `pnpm dev` | Run every app in dev mode |
| `pnpm build` | Production build |
| `pnpm --filter @barangay/web build:check` | Verification build that does **not** disturb a running dev server |
| `pnpm lint` | ESLint across the workspace |
| `pnpm type-check` | `tsc --noEmit` |
| `pnpm format` | Prettier write |

Never run `pnpm build` while `pnpm dev` is running: both write to `apps/web/.next`,
and the build replaces the chunk files the dev server is still handing out. The
page then hangs on skeleton loaders with 404s for `_next/static/*`. Use
`build:check` (which writes to `.next-check`) to verify a build while developing,
or stop the dev server, delete `.next`, and restart.

To target one app, prefix with the workspace:
`pnpm --filter @barangay/web build`. Note that `pnpm dev -- --port 3005` does
**not** work here -- pnpm 9 forwards the `--` to Next.js, which reads it as a
directory. Use `pnpm exec next dev --port 3005` from `apps/web`.

## Database

Migrations live in `apps/backend/supabase/migrations` and run in filename order.

```bash
pnpm --filter @barangay/backend db:push    # apply to the linked project
pnpm --filter @barangay/backend db:reset   # rebuild locally from migrations
```

Schema changes belong in a migration, never applied by hand in the dashboard.
Nine tables were once created dashboard-only and had to be reconstructed from
the live catalog into `20260901000000_baseline_hosted_tables.sql`; a hand-edit
that never lands in a migration is invisible to everyone else and to CI.

## Authorisation model

Three roles live on `user_profiles.role`: `USER`, `MODERATOR`, `ADMIN`.

Enforcement happens in three places, and all three matter:

1. **Middleware** (`src/middleware.ts`) gates routes by role before a page
   renders, and fails closed when Supabase credentials are absent.
2. **Route handlers** call `requireUser([...roles])` from `src/lib/auth`. They
   derive the caller from the session cookie and never trust a user id in the
   request body.
3. **RLS policies** are the backstop, on the assumption that the first two can
   be bypassed. A `BEFORE UPDATE` trigger on `user_profiles` additionally stops
   a user from editing their own `role` or `is_verified`, which row-level
   policies alone cannot express.

Server-only tables (`api_keys`) carry RLS with **zero** policies: the service
role bypasses RLS, so server routes work while every browser client is denied.

## Security notes for contributors

- Never read `api_keys` with the cookie-scoped client. Use the service-role
  client inside a route handler.
- Uploads go through `/api/upload`, which authenticates the caller, sniffs the
  file's magic number, caps size at 5 MB, and derives the storage path from the
  session -- not from anything the client sent. SVG is rejected on purpose: the
  bucket is public, and SVG can carry script.
- The AI routes spend real credits. They are authenticated and rate limited per
  user; keep both when adding new ones.
