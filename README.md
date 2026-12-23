# GIZVERSE 2026 — Hackathon Management Platform

A complete, production-ready **8-hour hackathon** management platform built for the **Tech Titans Association**, **Department of Information Technology**, **PPG Institute of Technology** using **Astro.js**, **TypeScript**, **Tailwind CSS**, **React**, **Lucide Icons**, **Framer Motion**, **Recharts**, and **Supabase (PostgreSQL, Auth, RLS, Storage)** with a **Light Golden & Silver** theme.

## Key Modules Implemented

1. **Public Event Website**
   - **Splash Screen** (configurable in Admin Settings, shown once per session)
   - **Home Page (`/`)** with Hero Banner, animated 3D Cyber Globe, live timezone-aware Countdown Timer, dynamic Event Statistics, About Preview, 6 Highlights, CTA & Full Footer
   - **About Page (`/about`)** — Vision/Impact, Online + Offline Format, Evaluation Rubric, Admin-editable Rules & Regulations, Eligibility Criteria
   - **Problem Statements (`/problems`, `/problems/[id]`)** — 10 category cards, search, category/difficulty filters, sorting, pagination, detailed view & deadline-enforced Team Selection
   - **Timeline (`/timeline`)** — Round 1 Online (6 milestones) & Round 2 Offline (10 milestones)
   - **Results (`/results`)** — Shortlisted teams & Winners podium (strictly hidden until explicitly published by an Admin)
   - **Contact (`/contact`)** — Public-only coordinators, map embed, social links, validated Contact Form with honeypot & rate limiting
   - **Auth (`/login`, `/register`, `/forgot-password`, `/reset-password`)** & Legal (`/privacy`, `/terms`)

2. **Participant Dashboard (`/dashboard`)**
   - Overview (Registration ID, status, active problem, submission status, check-in status, room allocation, announcements)
   - Team Profile (create team, add/remove members with min/max & duplicate enforcement)
   - Idea Submission (drafts, preview modal, final submit, version tracking, MIME/size validated file uploads)
   - Event-Day Check-in Pass (real scannable HMAC-signed QR code)

3. **Judge Evaluation Portal (`/judge`)**
   - Strictly scoped to assigned submissions only
   - Structured rubric scoring with live weighted total, criterion notes, draft save & locked finalization

4. **Admin Command Center (`/admin`)**
   - Role-gated 13-item sidebar (`super_admin`, `admin`, `registration_manager`, `check_in_staff`)
   - Live KPIs & 3 Recharts analytics visualizations (Registration Growth, Submission Status, Check-in Analytics)
   - Registration Management (search, filter, view team, approve/reject/request corrections, bulk actions, CSV/XLSX export)
   - Shortlisting, QR/Manual Check-in (duplicate prevention + audit trail), Visual Room Allocation (capacity enforcement)
   - Submission & Judge Management, Configurable Evaluation Criteria (sum = 100% check), Tie-breaker Policy
   - Results Approval & Confirmation-Gated Publishing
   - **Reports Center** — 11 downloadable reports in **CSV**, **Excel (`.xlsx`)**, and **Printable** formats with date filters
   - Announcements, Event Settings, Rules editor, Contact Inquiries, Audit Logs, and Super Admin User Role Manager

## Quick Start (Local Development)

```bash
pnpm install
cp .env.example .env
pnpm dev
```

Open `http://localhost:4321`.

Without Supabase environment variables, the app automatically runs in **local persistent demo mode** (`data/gizverse-store.json`) with pre-seeded data across all modules and role-based accounts (password: `Password@2026`):

| Role | Email |
| :--- | :--- |
| Super Admin | `superadmin@gizverse.edu` |
| Admin | `admin@gizverse.edu` |
| Registration Manager | `registrations@gizverse.edu` |
| Check-in Staff | `checkin@gizverse.edu` |
| Judge | `judge2@gizverse.edu` |
| Participant (Team Leader) | `participant@gizverse.edu` |

## Connecting Supabase (Production)

1. Create a Supabase project.
2. Execute SQL migrations in order in the Supabase SQL Editor:
   - `supabase/migrations/0001_gizverse_schema.sql` (26 normalized tables, UUID PKs, FKs, unique constraints, indexes, triggers)
   - `supabase/migrations/0002_storage_and_rls.sql` (RLS policies across all 26 tables + 5 storage buckets)
   - `supabase/seed.sql` (7 roles, default settings, 10 categories, 5 evaluation criteria)
3. Set `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and a strong `SESSION_SECRET` in `.env` or your hosting provider's environment settings.
   - **Security:** `SUPABASE_SERVICE_ROLE_KEY` is strictly server-only and never exposed to client code.

## Deployment (Vercel / Netlify / Node)

- **Node.js Standalone (default):** `pnpm build` then `pnpm start`.
- **Vercel:** Install `@astrojs/vercel` and swap the adapter in `astro.config.mjs`.
- **Netlify:** Install `@astrojs/netlify` and swap the adapter in `astro.config.mjs`.
