# Barangay U.P. Campus — Monthly Development Plan

**Period:** March 26 – April 25, 2026  
**Goal:** Transform the static prototype into a fully functional, deployed application

---

## Week 1 (Mar 26 – Apr 1): Authentication & User Flow

**Sprint Goal:** Users can register, log in, and access role-appropriate dashboards.

| # | Task | Priority | Est. |
|---|------|----------|------|
| 1.1 | Connect Register form → Supabase Auth (create user + user_profile row) | 🔴 High | 4h |
| 1.2 | Connect Login form → Supabase Auth (session handling) | 🔴 High | 3h |
| 1.3 | Implement Google OAuth login flow | 🟡 Medium | 3h |
| 1.4 | Implement Forgot Password flow (Supabase reset email) | 🟡 Medium | 2h |
| 1.5 | Enforce role-based route protection in middleware (redirect residents from `/admin_dashboard`, etc.) | 🔴 High | 3h |
| 1.6 | Email verification flow (verify email before dashboard access) | 🔴 High | 2h |
| 1.7 | Create auth context/provider for client-side session state | 🔴 High | 2h |
| 1.8 | Populate Profile page with real user data | 🟡 Medium | 2h |

**Deliverable:** Fully working auth system — register, login, logout, password reset, role-based routing.

---

## Week 2 (Apr 2 – Apr 8): Core Feature Integration (Concerns & Announcements)

**Sprint Goal:** Residents can submit real concerns; admins can manage announcements with live data.

| # | Task | Priority | Est. |
|---|------|----------|------|
| 2.1 | Build Concern Submission modal/form (connected to Supabase `concerns` table) | 🔴 High | 4h |
| 2.2 | Implement image upload to Supabase Storage (max 3, 5MB each) | 🔴 High | 3h |
| 2.3 | Replace mock data in User Dashboard Concerns page with real queries | 🔴 High | 3h |
| 2.4 | Replace mock data in Admin Dashboard Concerns page with real queries | 🔴 High | 3h |
| 2.5 | Implement concern status updates (admin/moderator → Supabase) with audit logging | 🔴 High | 3h |
| 2.6 | Connect Announcements CRUD for admins (create, edit, delete, publish) | 🔴 High | 4h |
| 2.7 | Replace mock announcements in User/Moderator dashboards with real data | 🔴 High | 2h |
| 2.8 | Implement announcement expiration logic | 🟡 Medium | 1h |
| 2.9 | Add rate limiting for concern submissions (5/day) | 🟡 Medium | 1h |

**Deliverable:** Working concern lifecycle (submit → review → resolve) and announcement management.

---

## Week 3 (Apr 9 – Apr 15): Remaining Features & Email Notifications

**Sprint Goal:** Suggestions, admin tools, and email notifications go live.

| # | Task | Priority | Est. |
|---|------|----------|------|
| 3.1 | Connect Suggestions/Idea Board to Supabase (create, vote, admin respond) | 🟡 Medium | 3h |
| 3.2 | Replace mock data in all Suggestions pages (user/admin/moderator) | 🟡 Medium | 2h |
| 3.3 | Connect Admin User Management page to real user data (list, filter, role changes) | 🔴 High | 3h |
| 3.4 | Connect Audit Logs page to real `audit_logs` table | 🟡 Medium | 2h |
| 3.5 | Connect Admin Analytics/Overview pages to real query aggregations | 🟡 Medium | 3h |
| 3.6 | Set up Gmail SMTP email service (Supabase Edge Function or API route) | 🔴 High | 3h |
| 3.7 | Implement email notifications on concern status changes | 🔴 High | 3h |
| 3.8 | Connect Notifications pages to real notification data | 🟡 Medium | 2h |
| 3.9 | Connect Moderator Flagged Content page to real flagging system | 🟡 Medium | 2h |
| 3.10 | Implement address change cooldown (30 days) and family member edit cooldown (12 days) | 🟢 Low | 2h |

**Deliverable:** All features integrated with live data; email alerts working.

---

## Week 4 (Apr 16 – Apr 25): Testing, Polish & Deployment

**Sprint Goal:** Production-ready deployment with all bugs fixed.

| # | Task | Priority | Est. |
|---|------|----------|------|
| 4.1 | End-to-end testing: full registration → login → submit concern → admin resolves → email sent | 🔴 High | 4h |
| 4.2 | Test all role-based access (resident, moderator, admin) — verify restrictions work | 🔴 High | 2h |
| 4.3 | Test file uploads, rate limiting, cooldowns | 🟡 Medium | 2h |
| 4.4 | Responsive design review (mobile, tablet, desktop) for all dashboards | 🟡 Medium | 3h |
| 4.5 | Fix any UI bugs found during testing | 🟡 Medium | 4h |
| 4.6 | Loading states, error handling, and empty states for all data-driven pages | 🟡 Medium | 3h |
| 4.7 | Deploy frontend to Vercel | 🔴 High | 2h |
| 4.8 | Set up Supabase Cloud project (migrate schema, seed data) | 🔴 High | 2h |
| 4.9 | Configure environment variables, CORS, production URLs | 🔴 High | 1h |
| 4.10 | Update PRD to reflect all completed work (v3.0) | 🟢 Low | 1h |
| 4.11 | Write deployment documentation | 🟢 Low | 1h |

**Deliverable:** Live, deployed application at a public URL. Updated documentation.

---

## Summary Timeline

```
Week 1: 🔐 Authentication & User Flow
Week 2: 📋 Concerns & Announcements Integration  
Week 3: 💡 Suggestions, Admin Tools & Email
Week 4: 🧪 Testing, Polish & Deployment
```

## Risk Items

| Risk | Mitigation |
|------|------------|
| Supabase free tier pausing (1 week inactivity) | Keep active during dev; plan paid upgrade if needed |
| Gmail SMTP rate limits | Use App Password; monitor send volume |
| Week 3 scope too large | Defer low-priority items (cooldowns, flagging) to post-launch |
| RLS policy issues in production | Test thoroughly in Week 4 with all 3 roles |
