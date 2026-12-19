# Barangay U.P. Campus — Codebase Feature Reference

---

## 1. All Pages & Routes

### Public Routes

| Route | File | Description |
|---|---|---|
| `/` | `apps/web/src/app/page.tsx` | Landing page. Renders `HeroSection`, `QuickLinksBar`, `AboutSection`, `CommunityShowcase`, `CTASection`. Fully static, no data fetching. |
| `/about` | `apps/web/src/app/about/page.tsx` | Barangay officials page. Hardcoded officials (Captain, 7 councilors, SK Chair). Static. |
| `/contact` | `apps/web/src/app/contact/page.tsx` | Contact form (name, email, requestType, message). `handleSubmit` fires `alert()` after a fake `setTimeout` — no backend. |
| `/faq` | `apps/web/src/app/faq/page.tsx` | Static accordion FAQ by category (Documents, Account, Payments, Blotter) with client-side search. |
| `/services` | `apps/web/src/app/services/page.tsx` | 12 service cards with category filter. Buttons have no `onClick` — placeholder. |
| `/news` | `apps/web/src/app/news/page.tsx` | Hardcoded news listing with category filter chips. No Supabase calls. |
| `/terms-and-privacy` | `apps/web/src/app/terms-and-privacy/page.tsx` | Tabbed legal pages (ToS + Privacy Policy). Static content. |
| `/login` | `apps/web/src/app/login/page.tsx` | Login form. Uses mock credentials (`user/user`, `admin/admin`, `mod/mod`) stored inline. Stores role in `localStorage`. No Supabase call. |
| `/register` | `apps/web/src/app/register/page.tsx` | Full multi-section registration form using `@barangay/shared` constants. `handleSubmit` → `alert('Registration functionality coming soon!')`. No Supabase call. |
| `/forgot-password` | `apps/web/src/app/forgot-password/page.tsx` | Email form. `handleSubmit` sets `isSubmitted = true` only. No Supabase call. |

### User Dashboard Routes (`/user_dashboard`)

| Route | Description |
|---|---|
| `/user_dashboard` | Twitter-style feed. Compose box with toolbar icons (none wired). `handleLike`/`handleRepost`/`handleBookmark` are local state only. 5 mock posts. |
| `/user_dashboard/announcements` | Read-only list of 5 mock announcements. `MoreHorizIcon` per item has no handler. |
| `/user_dashboard/concerns` | Status-tabbed concern list. "Report a Concern" button exists with no dialog/form behind it. |
| `/user_dashboard/suggestions` | Tabbed suggestion list. "Submit a Suggestion" button exists with no dialog/form. `handleUpvote`/`handleDownvote` are local state. |
| `/user_dashboard/notifications` | 10 mock notifications. `markAsRead`/`markAllAsRead` are local state. Settings icon has no handler. |
| `/user_dashboard/profile` | Profile card with cover/avatar/stats. "Edit profile" button exists with no dialog. Likes tab renders nothing. |

### Moderator Dashboard Routes (`/moderator_dashboard`)

| Route | Description |
|---|---|
| `/moderator_dashboard` | Feed with moderation context menu (Hide, Flag, Delete) — all local state only. |
| `/moderator_dashboard/announcements` | Full CRUD UI (create, edit, publish/unpublish, pin, delete) — all local state. |
| `/moderator_dashboard/concerns` | Status update UI via `Select` dialog — local state. "View Details" has no handler. |
| `/moderator_dashboard/suggestions` | Review/vote UI. "View", "Approve", "Flag" menu items have no handlers. |
| `/moderator_dashboard/flagged` | Flagged content queue with Resolve/Dismiss/Hide/Delete actions — local state. |
| `/moderator_dashboard/notifications` | Tabbed notifications. `handleMarkAllRead`/`handleMarkRead` are local state. |
| `/moderator_dashboard/settings` | Notification toggles (local state). "Change password" opens dialog with no submit handler. |

### Admin Dashboard Routes (`/admin_dashboard`)

| Route | Description |
|---|---|
| `/admin_dashboard` | Feed with Pin/Hide/Delete controls — local state. |
| `/admin_dashboard/overview` | Stat cards (hardcoded: 2,847 users, 156 concerns, etc.), recent concerns/users lists. "View all" uses `router.push`. All data hardcoded. |
| `/admin_dashboard/analytics` | Stats, resolution metrics, category/district breakdowns, monthly trends. Time range selector changes state but no data reload. All hardcoded. |
| `/admin_dashboard/announcements` | CRUD UI same as moderator version — all local state. |
| `/admin_dashboard/concerns` | Full concern management with ticket numbers (`CON-2025-XXXXXX`). Assign staff dialog, status update — local state. "View Details" and "Flag" have no handlers. |
| `/admin_dashboard/suggestions` | Status management + delete. "View Details" has no handler — local state. |
| `/admin_dashboard/users` | User management table (7 mock users). Change role, verify, activate/deactivate — local state. "Email User" has no handler. Row `onClick` calls `router.push()` with no target. |
| `/admin_dashboard/password-resets` | Password reset request management. Approve/Reject with reason, Copy Link, Delete — local state. "Copy Reset Link" has no handler. |
| `/admin_dashboard/audit-logs` | 15 mock log entries. Export and Refresh buttons have no handlers. |
| `/admin_dashboard/notifications` | "Mark all read" and "Clear all" — local state. |
| `/admin_dashboard/settings` | Full settings form (General, Notifications, Concerns, Security, Announcements). `handleSave` updates local state + snackbar only, no API call. |

---

## 2. Features Per User Role

### Resident (`/user_dashboard`)
- View a mock post feed; compose and "post" (local state only)
- View official announcements (read-only)
- View concern list by status (no real submission yet)
- View suggestions, upvote/downvote (local state only)
- View and dismiss notifications (local state)
- View own profile (no edit functionality)

### Moderator (`/moderator_dashboard`)
- All resident views plus:
- Hide/show/flag/unflag/delete posts (local state)
- Create/edit/publish/pin/delete announcements (local state)
- Update concern status (local state)
- Review and vote on suggestions (local state)
- Manage flagged content queue with resolve/dismiss actions (local state)
- Toggle notification preferences (local state)

### Administrator (`/admin_dashboard`)
- All moderator capabilities plus:
- Overview stats dashboard (hardcoded)
- Analytics with breakdowns by category, district, monthly trends (hardcoded)
- Assign concerns to staff members (local state)
- Manage users: change role, verify account, activate/deactivate (local state)
- Manage password reset requests: approve/reject with reason (local state)
- View audit logs with filter by type/date/search (local state)
- Configure site-wide settings (local state)

---

## 3. Working Backend Features

**There are zero server actions (`'use server'`), zero API routes (`app/api/`), and zero `supabase.from()` queries in the entire frontend.**

The only active backend infrastructure:

| File | What it does |
|---|---|
| `apps/web/src/lib/supabase/client.ts` | `createClient()` — browser Supabase client typed to `Database`. Set up, never called from pages. |
| `apps/web/src/lib/supabase/server.ts` | `createClient()` — server Supabase client with cookie handling. Set up, never called from pages. |
| `apps/web/src/lib/supabase/middleware.ts` | `updateSession()` — calls `supabase.auth.getUser()` to check session. Auth guard logic is **commented out** with `// TODO: Re-enable auth protection`. Only active behavior: redirects authenticated Supabase users away from auth pages to `/user_dashboard`. |
| `apps/web/src/middleware.ts` | Root middleware that delegates to `updateSession()`. |

---

## 4. Database Schema

### Enum Types

| Type | Values |
|---|---|
| `user_role` | `resident`, `moderator`, `administrator` |
| `concern_status` | `open`, `in_progress`, `resolved`, `closed` |
| `concern_priority` | `low`, `medium`, `high`, `critical` |
| `suggestion_status` | `pending`, `under_review`, `approved`, `implemented`, `rejected` |
| `residency_type` | `owner`, `renter`, `boarder`, `family_member` |
| `gender` | `Male`, `Female`, `Other`, `Prefer not to say` |
| `living_situation` | `family`, `non-family`, `alone` |

### Tables

**`user_profiles`** — core identity table
| Column | Type | Notes |
|---|---|---|
| `id` | UUID | PK, FK → `auth.users` ON DELETE CASCADE |
| `email` | TEXT | NOT NULL UNIQUE |
| `full_name` | TEXT | Auto-generated via trigger |
| `first_name` | TEXT | — |
| `last_name` | TEXT | — |
| `middle_name` | TEXT | — |
| `suffix` | TEXT | Jr., Sr., etc. |
| `gender` | `gender` enum | — |
| `birthdate` | DATE | — |
| `contact_number` | TEXT | — |
| `occupation` | TEXT | — |
| `occupation_other` | TEXT | — |
| `sectoral_group` | TEXT | — |
| `sectoral_group_other` | TEXT | — |
| `address_area` | TEXT | District (Area 1–18) |
| `address_block` | TEXT | Street/block address |
| `address_unit` | TEXT | Unit/room |
| `residency_type` | `residency_type` enum | DEFAULT `owner` |
| `living_with` | `living_situation` enum | — |
| `household_count` | INTEGER | DEFAULT 0, CHECK 0–50 |
| `role` | `user_role` enum | DEFAULT `resident` |
| `is_verified` | BOOLEAN | DEFAULT FALSE |
| `email_notifications` | BOOLEAN | DEFAULT TRUE |
| `avatar_url` | TEXT | — |
| `valid_id_url` | TEXT | — |
| `last_address_change` | TIMESTAMPTZ | — |
| `created_at` | TIMESTAMPTZ | DEFAULT NOW() |
| `updated_at` | TIMESTAMPTZ | DEFAULT NOW() |

**`household_members`** (renamed from `family_members`)
| Column | Type | Notes |
|---|---|---|
| `id` | UUID | PK |
| `user_id` | UUID | FK → `user_profiles` ON DELETE CASCADE |
| `full_name` | TEXT | NOT NULL |
| `relationship` | TEXT | NOT NULL |
| `birthdate` | DATE | — |
| `occupation` | TEXT | — |
| `is_dependent` | BOOLEAN | DEFAULT FALSE |
| `created_at` | TIMESTAMPTZ | — |
| `updated_at` | TIMESTAMPTZ | — |
| `last_edit_at` | TIMESTAMPTZ | For 12-day edit cooldown |

**`announcements`**
| Column | Type | Notes |
|---|---|---|
| `id` | UUID | PK |
| `title` | TEXT | NOT NULL |
| `content` | TEXT | NOT NULL |
| `category` | TEXT | DEFAULT `general` |
| `priority` | TEXT | DEFAULT `normal` |
| `target_districts` | TEXT[] | — |
| `attachment_urls` | TEXT[] | — |
| `author_id` | UUID | FK → `user_profiles` ON DELETE SET NULL |
| `is_pinned` | BOOLEAN | DEFAULT FALSE |
| `is_published` | BOOLEAN | DEFAULT FALSE |
| `published_at` | TIMESTAMPTZ | — |
| `expires_at` | TIMESTAMPTZ | — |
| `view_count` | INTEGER | DEFAULT 0 |
| `created_at` | TIMESTAMPTZ | — |
| `updated_at` | TIMESTAMPTZ | — |

**`concern_categories`**
| Column | Type | Notes |
|---|---|---|
| `id` | UUID | PK |
| `name` | TEXT | NOT NULL UNIQUE |
| `description` | TEXT | — |
| `icon` | TEXT | — |
| `is_active` | BOOLEAN | DEFAULT TRUE |
| `created_at` | TIMESTAMPTZ | — |

**`concern_templates`**
| Column | Type | Notes |
|---|---|---|
| `id` | UUID | PK |
| `category_id` | UUID | FK → `concern_categories` ON DELETE CASCADE |
| `title` | TEXT | NOT NULL |
| `description_template` | TEXT | NOT NULL |
| `required_fields` | TEXT[] | — |
| `is_active` | BOOLEAN | DEFAULT TRUE |
| `created_at` | TIMESTAMPTZ | — |

**`concerns`**
| Column | Type | Notes |
|---|---|---|
| `id` | UUID | PK |
| `ticket_number` | TEXT | UNIQUE, format `BRG-YYYY-NNNNNN` |
| `category_id` | UUID | FK → `concern_categories` |
| `template_id` | UUID | FK → `concern_templates` |
| `submitter_id` | UUID | FK → `user_profiles` ON DELETE SET NULL |
| `title` | TEXT | NOT NULL |
| `description` | TEXT | NOT NULL |
| `location` | TEXT | — |
| `district` | TEXT | NOT NULL |
| `status` | `concern_status` enum | DEFAULT `open` |
| `priority` | `concern_priority` enum | DEFAULT `medium` |
| `is_anonymous` | BOOLEAN | DEFAULT FALSE |
| `attachment_urls` | TEXT[] | — |
| `assigned_to` | UUID | FK → `user_profiles` |
| `resolution_notes` | TEXT | — |
| `resolved_at` | TIMESTAMPTZ | — |
| `created_at` | TIMESTAMPTZ | — |
| `updated_at` | TIMESTAMPTZ | — |

**`concern_comments`**
| Column | Type | Notes |
|---|---|---|
| `id` | UUID | PK |
| `concern_id` | UUID | FK → `concerns` ON DELETE CASCADE |
| `author_id` | UUID | FK → `user_profiles` ON DELETE SET NULL |
| `content` | TEXT | NOT NULL |
| `is_internal` | BOOLEAN | DEFAULT FALSE |
| `created_at` | TIMESTAMPTZ | — |
| `updated_at` | TIMESTAMPTZ | — |

**`suggestions`**
| Column | Type | Notes |
|---|---|---|
| `id` | UUID | PK |
| `submitter_id` | UUID | FK → `user_profiles` ON DELETE SET NULL |
| `title` | TEXT | NOT NULL |
| `description` | TEXT | NOT NULL |
| `category` | TEXT | DEFAULT `general` |
| `status` | `suggestion_status` enum | DEFAULT `pending` |
| `is_anonymous` | BOOLEAN | DEFAULT FALSE |
| `upvote_count` | INTEGER | DEFAULT 0 |
| `downvote_count` | INTEGER | DEFAULT 0 |
| `admin_response` | TEXT | — |
| `responded_by` | UUID | FK → `user_profiles` |
| `responded_at` | TIMESTAMPTZ | — |
| `created_at` | TIMESTAMPTZ | — |
| `updated_at` | TIMESTAMPTZ | — |

**`suggestion_votes`**
| Column | Type | Notes |
|---|---|---|
| `id` | UUID | PK |
| `suggestion_id` | UUID | FK → `suggestions` ON DELETE CASCADE |
| `user_id` | UUID | FK → `user_profiles` ON DELETE CASCADE |
| `vote_type` | TEXT | CHECK `IN ('up', 'down')` |
| `created_at` | TIMESTAMPTZ | — |
| — | — | UNIQUE(`suggestion_id`, `user_id`) |

**`audit_logs`**
| Column | Type | Notes |
|---|---|---|
| `id` | UUID | PK |
| `actor_id` | UUID | FK → `user_profiles` ON DELETE SET NULL |
| `action` | TEXT | NOT NULL |
| `resource_type` | TEXT | NOT NULL |
| `resource_id` | UUID | — |
| `old_values` | JSONB | — |
| `new_values` | JSONB | — |
| `ip_address` | INET | — |
| `user_agent` | TEXT | — |
| `created_at` | TIMESTAMPTZ | — |

### DB Functions & Triggers

| Name | Type | Description |
|---|---|---|
| `update_updated_at_column()` | Trigger function | Fires BEFORE UPDATE on all tables to keep `updated_at` current |
| `generate_ticket_number()` | Trigger function | Fires BEFORE INSERT on `concerns`, generates `BRG-YYYY-NNNNNN` |
| `update_suggestion_votes()` | Trigger function | Fires AFTER INSERT/UPDATE/DELETE on `suggestion_votes`, syncs `upvote_count`/`downvote_count` on `suggestions` |
| `generate_full_name(first, middle, last, suffix)` | IMMUTABLE function | Concatenates name parts |
| `trigger_update_full_name` | Trigger | Fires BEFORE INSERT OR UPDATE on `user_profiles`, auto-sets `full_name` |

### Row-Level Security Policies

| Table | Rules |
|---|---|
| `user_profiles` | Anyone SELECT all; owner INSERT/UPDATE own row |
| `household_members` | Owner ALL on own rows; staff SELECT all |
| `announcements` | Anyone SELECT published; staff ALL |
| `concerns` | Submitter SELECT/INSERT/UPDATE own; staff SELECT/UPDATE all |
| `concern_comments` | Authenticated SELECT non-internal; own INSERT; staff SELECT all |
| `suggestions` | Authenticated SELECT; own INSERT/UPDATE; staff ALL |
| `suggestion_votes` | Own INSERT/DELETE/SELECT |
| `audit_logs` | Staff SELECT only |

---

## 5. Authentication System

### Middleware Flow
- `apps/web/src/middleware.ts` → delegates entirely to `updateSession()` from `apps/web/src/lib/supabase/middleware.ts`
- Matcher excludes `_next/static`, `_next/image`, `favicon.ico`, and image file extensions

### `updateSession()` Behavior
1. Skips Supabase entirely if env vars (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`) are not set
2. Creates a `createServerClient` with cookie forwarding
3. Calls `supabase.auth.getUser()` to check session
4. Protected routes defined: `/user_dashboard`, `/admin_dashboard`, `/moderator_dashboard`, `/profile`, `/concerns`, `/suggestions`, `/admin`
5. Auth routes defined: `/login`, `/register`, `/forgot-password`, `/reset-password`
6. **Auth guard is commented out**: `// TODO: Re-enable auth protection when Supabase auth is fully implemented`
7. Only active rule: authenticated Supabase users on auth pages → redirect to `/user_dashboard`

### Login (`apps/web/src/app/login/page.tsx`)
- Mock-only: hardcoded `MOCK_USERS` array with `user/user`, `admin/admin`, `mod/mod`
- Stores `{ role, name }` in `localStorage` under `mockUser` key
- Routes by role: `user` → `/user_dashboard`, `admin` → `/admin_dashboard`, `mod` → `/moderator_dashboard`
- **No `supabase.auth.signInWithPassword()` call**

### Registration (`apps/web/src/app/register/page.tsx`)
- Full form using `@barangay/shared` constants for all dropdowns
- Validated by `userRegistrationSchema` (Zod) from `@barangay/shared`
- `handleSubmit` → `// TODO: Implement actual registration` → fires `alert()`
- **No `supabase.auth.signUp()` call**

### Forgot Password (`apps/web/src/app/forgot-password/page.tsx`)
- `handleSubmit` → `// TODO` → sets `isSubmitted = true` state only
- **No `supabase.auth.resetPasswordForEmail()` call**

### Supabase Client Files
| File | Client Type |
|---|---|
| `apps/web/src/lib/supabase/client.ts` | `createBrowserClient<Database>` — for use in client components |
| `apps/web/src/lib/supabase/server.ts` | `createServerClient<Database>` with `next/headers` cookie handling — for RSC/actions |

---

## 6. Incomplete / Placeholder Features

| Location | What Exists in UI | What's Missing |
|---|---|---|
| `apps/web/src/app/login/page.tsx` | Full login form | Real Supabase auth — uses mock localStorage |
| `apps/web/src/app/register/page.tsx` | Complete multi-step form | `supabase.auth.signUp()` + profile insert — fires `alert()` instead |
| `apps/web/src/app/forgot-password/page.tsx` | Email input | `supabase.auth.resetPasswordForEmail()` |
| `apps/web/src/app/contact/page.tsx` | Contact form | Real email/backend submission — does `setTimeout` + `alert()` |
| `apps/web/src/lib/supabase/middleware.ts` | Route protection logic written | Auth guard commented out with `// TODO` |
| `apps/web/src/app/user_dashboard/concerns/page.tsx` | "Report a Concern" button | No dialog, no form, no DB insert |
| `apps/web/src/app/user_dashboard/suggestions/page.tsx` | "Submit a Suggestion" button | No dialog, no form, no DB insert |
| `apps/web/src/app/user_dashboard/profile/page.tsx` | "Edit profile" button | No dialog or form; Likes tab empty |
| `apps/web/src/app/user_dashboard/page.tsx` | Compose toolbar icons (Image, GIF, Poll, Emoji, Location) | No `onClick` handlers |
| `apps/web/src/app/user_dashboard/notifications/page.tsx` | Settings icon in header | No `onClick` handler |
| `apps/web/src/app/user_dashboard/announcements/page.tsx` | `MoreHorizIcon` per item | No handler |
| `apps/web/src/app/moderator_dashboard/concerns/page.tsx` | "View Details" menu item | No handler |
| `apps/web/src/app/moderator_dashboard/suggestions/page.tsx` | "View", "Approve", "Flag" menu items | No handlers |
| `apps/web/src/app/moderator_dashboard/settings/page.tsx` | "Change password" dialog opens | No submit handler in dialog |
| `apps/web/src/app/admin_dashboard/users/page.tsx` | "Email User" menu item; row click | No handlers; `router.push()` has no target |
| `apps/web/src/app/admin_dashboard/concerns/page.tsx` | "View Details", "Flag" | No handlers |
| `apps/web/src/app/admin_dashboard/announcements/page.tsx` | Edit announcement | Dialog opens but edit function incomplete |
| `apps/web/src/app/admin_dashboard/audit-logs/page.tsx` | "Export" and "Refresh" buttons | No handlers |
| `apps/web/src/app/admin_dashboard/settings/page.tsx` | Full settings form with Save/Reset | `handleSave` only updates local state + snackbar |
| `apps/web/src/app/admin_dashboard/analytics/page.tsx` | Time range selector | No data refresh on change; all data hardcoded |
| `apps/web/src/app/services/page.tsx` | Service cards with buttons | No `onClick` on any button |
| **All dashboard pages** | Full data tables and feeds | 100% hardcoded mock data — zero Supabase queries anywhere |

---

## 7. Shared Package (`packages/shared/src/`)

### Constants (`packages/shared/src/constants/index.ts`)

| Export | Values |
|---|---|
| `DISTRICTS` | `'Area 1'` through `'Area 18'` (18 items) |
| `SECTORAL_GROUPS` | Student, Solo Parent, Mother, Senior Citizen, PWD, Worker/Employee, Business Owner, Unemployed, OFW Dependent, Others |
| `PARENT_SECTORAL_GROUPS` | Solo Parent, Mother |
| `OCCUPATIONS` | 12 options (Student through Others) |
| `RELATIONSHIPS` | Spouse/Partner, Child, Parent, Sibling, Grandparent, Grandchild, In-law, Other Relative, Non-relative |
| `RESIDENCY_TYPES` | Owner, Renter, Boarder, Family Member |
| `USER_ROLES` | USER, MODERATOR, ADMIN |
| `GENDERS` | Male, Female, Other, Prefer not to say |
| `LIVING_SITUATIONS` | family, non-family, alone |
| `SUFFIXES` | Jr., Sr., II, III, IV, V |
| `CONCERN_PRIORITIES` | Low, Medium, High, Urgent |
| `CONCERN_STATUSES` | Submitted, Under Review, Resolved |
| `AUDIT_ACTION_TYPES` | 12 action types (user_registered through household_member_updated) |
| `AUDIT_RESOURCE_TYPES` | user, concern, announcement, suggestion, household_member, category, template |
| `BUSINESS_RULES` | `MAX_IMAGES_PER_CONCERN: 3`, `MAX_IMAGE_SIZE_BYTES: 5MB`, `ALLOWED_IMAGE_FORMATS: [jpeg, png, webp]`, `MAX_CONCERNS_PER_DAY: 5`, `ADDRESS_CHANGE_COOLDOWN_DAYS: 30`, `HOUSEHOLD_MEMBER_EDIT_COOLDOWN_DAYS: 12`, `MAX_HOUSEHOLD_MEMBERS: 50`, `MIN_PASSWORD_LENGTH: 8` |

### Types (`packages/shared/src/types/index.ts`)

| Interface | Key Fields |
|---|---|
| `UserProfile` | id (UUID), email, first_name, last_name, middle_name, suffix, full_name (auto), birthdate, gender, contact_number, occupation, occupation_other, sectoral_group, sectoral_group_other, address_area, address_block, address_unit, residency_type, living_with, household_count, valid_id_url, role (UserRole), is_verified, email_notifications, avatar_url, last_address_change, created_at, updated_at |
| `HouseholdMember` | id, user_id, full_name, relationship, birthdate, occupation, is_dependent, created_at, updated_at, last_edit_at |
| `Announcement` | id (number), title, content, author_id, expires_at, is_archived, created_at, updated_at |
| `Concern` | id (number), title, description, category, priority (ConcernPriority), template_used, status (ConcernStatus), image_urls, admin_notes, submitter_id, created_at, updated_at |
| `Suggestion` | id (number), title, description, author_id, created_at |
| `ConcernCategory` | id (number), name, description, is_active, created_at |
| `ConcernTemplate` | id (number), name, title_template, description_template, default_category, default_priority, is_active, created_at |
| `AuditLog` | id (number), user_id, action_type, resource_type, resource_id, old_value, new_value, ip_address, user_agent, created_at |
| `Database` | Full Supabase schema type covering: user_profiles, family_members, announcements, concerns, suggestions, concern_categories, concern_templates, audit_logs |

Deprecated aliases: `FamilyMember = HouseholdMember`, `FamilyMemberInsert`, `FamilyMemberUpdate`

### Schemas (`packages/shared/src/schemas/index.ts`)

| Schema | Shape |
|---|---|
| `passwordSchema` | min 8 chars, requires uppercase `/[A-Z]/`, requires number `/[0-9]/` |
| `emailSchema` | `z.string().email()` |
| `phoneSchema` | min 10, regex `/^(\+63\|0)?[0-9]{10,11}$/` |
| `userRegistrationSchema` | email, password, confirmPassword (match refine), first_name, last_name, middle_name?, suffix?, birthdate, gender, contact_number, occupation, occupation_other?, sectoral_group, sectoral_group_other?, address_area, address_block, address_unit?, residency_type, agree_terms (literal true) |
| `userLoginSchema` | email, password |
| `familyMemberSchema` | full_name, relationship, birthdate, occupation?, is_dependent |
| `familyMembersSchema` | array of `familyMemberSchema` |
| `concernSchema` | title (5–200 chars), description (20–5000 chars), category (min 1), priority (enum, default Medium), template_used? |
| `concernStatusUpdateSchema` | status (enum CONCERN_STATUSES), admin_notes? |
| `announcementSchema` | title (5–200), content (10–10000), expires_at? |
| `suggestionSchema` | title (5–200), description (20–5000) |
| `concernCategorySchema` | name (min 2), description? |
| `concernTemplateSchema` | name, title_template, description_template, default_category, default_priority |
| `userProfileUpdateSchema` | contact_number?, occupation?, occupation_other?, address_area?, address_block?, address_unit?, residency_type? |

---

## 8. Schema Mismatches (Known Issues)

| Issue | DB Value | `@barangay/shared` Value |
|---|---|---|
| `concern_status` values | `open`, `in_progress`, `resolved`, `closed` | `Submitted`, `Under Review`, `Resolved` |
| `concern_priority` values | `low`, `medium`, `high`, `critical` | `Low`, `Medium`, `High`, `Urgent` |
| `Announcement`/`Concern`/`Suggestion` ID type | UUID | `number` |
| Table name in `Database` type | `household_members` (DB) | Still references `family_members` (not updated) |

---

## 9. Tech Stack

| Category | Technology | Version |
|---|---|---|
| Monorepo | Turborepo | v2.8.20 |
| Package manager | pnpm | v9.12.0 |
| Frontend framework | Next.js (App Router) | ^14.2.0 |
| UI library | React | ^18.3.0 |
| Component library | MUI (`@mui/material`, `@mui/icons-material`, `@mui/material-nextjs`) | ^6.1.0 |
| Styling engine | Emotion (`@emotion/react`, `@emotion/cache`, `@emotion/styled`) | ^11.13.0 |
| Backend/Auth/DB | Supabase (`@supabase/supabase-js`, `@supabase/ssr`) | ^2.45.0, ^0.5.0 |
| Database | PostgreSQL (via Supabase, local via Supabase CLI) | — |
| Validation | Zod | ^3.23.8 |
| Language | TypeScript | 5.3.0 |
| Shared package | `@barangay/shared` (types, Zod schemas, constants) | workspace:* |
| Linting | ESLint + `eslint-config-next` | ^8.57.0 / ^14.2.0 |
| Formatting | Prettier | 3.1.0 |
| Node requirement | Node.js | ≥18.0.0 |

---

## Summary

The codebase has a fully designed and comprehensive UI across 3 role dashboards (resident, moderator, administrator), a complete PostgreSQL schema with RLS policies, and all the Supabase client infrastructure in place.

**However, zero live data connections exist.** Every page uses hardcoded mock data, authentication is mocked with `localStorage`, and the route guard is explicitly disabled via a `// TODO` comment.

The entire Supabase integration layer — real auth flows, database reads/writes, server actions, route protection — is the next major implementation milestone.
