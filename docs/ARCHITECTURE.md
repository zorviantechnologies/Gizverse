# GIZVERSE 2027 — System Architecture

## 1. Tech Stack
- **Frontend**: Astro 5 SSR, React 19 Islands, Tailwind CSS v4, Framer Motion, Lucide React, Recharts.
- **Backend**: Astro Server Endpoints (`src/pages/api/**`), Zod validation (`src/lib/validation.ts`), Node/Vercel adapter.
- **Database & Storage**: Supabase (PostgreSQL + RLS + Storage) with automatic local JSON persistence fallback (`data/gizverse-store.json`) when Supabase env vars are not configured.
- **Theme**: Sky Blue (`#38BDF8`, `#7DD3FC`, `#BAE6FD`, `#0EA5E9`) and White (`#FFFFFF`, `#F0F9FF`, `#E0F2FE`) on `#060B14`.

## 2. Authentication & Access Flow
- **Public Registration & PPT Submission**: Participants register (`/register`) and submit Round 1 presentations (`/ppt-submission`) without needing a user login.
- **Admin Login (`/login`)**: Accessed by clicking the **GIZVERSE** brand in the header. Uses a password-only flow (`POST /api/auth/login`) verified against the active administrator profile (`super_admin` / `admin`) and sets an HTTP-only signed session cookie.
- **Middleware (`src/middleware.ts`)**: Reads the session cookie on every request and attaches `Astro.locals.user`.

## 3. Data Layer & Persistence
- `src/lib/store.ts` manages in-memory + disk JSON persistence (`data/gizverse-store.json`) for zero-config local development.
- When `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are configured, `src/lib/supabase.ts` and API routes hydrate live data from PostgreSQL.

## 4. Upcoming Integration Points
- **Payment Gateway Integration**: Hook into `/api/admin/registrations` and `src/services/` to persist verified payment transaction IDs and webhook callbacks.
- **Email / Notification Service**: Add transactional email/WhatsApp triggers in `src/services/` upon registration approval, PPT submission, and shortlist publication.
- **Persistent Refreshments & Food Tracking**: Back `RefreshmentsTab` and `FoodTab` in `src/components/admin/AdminExtraTabs.tsx` with dedicated Supabase tables/API endpoints when moving beyond local state.
