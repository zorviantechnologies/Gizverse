# GIZVERSE 2027 — Full-Stack Folder Structure

This project uses **Astro 5 (SSR + React islands)** with **TypeScript**, **Tailwind CSS v4**, and **Supabase / Local JSON Persistence**. Astro enforces file-based routing under `src/pages/` (for both UI pages and backend API routes), so frontend and backend concerns are cleanly separated into dedicated layers without breaking framework conventions.

```text
Gizverse-main/
├── docs/                          # Project documentation (Architecture, API, Folder Structure)
│   ├── ARCHITECTURE.md
│   ├── API_REFERENCE.md
│   └── FOLDER_STRUCTURE.md
├── supabase/                      # Database migrations, RLS policies & seed SQL
│   ├── migrations/
│   │   ├── 0001_gizverse_schema.sql
│   │   └── 0002_storage_and_rls.sql
│   └── seed.sql
├── src/
│   ├── pages/                     # Astro File-Based Routing (UI Pages + Backend APIs)
│   │   ├── index.astro            # Home Page (Hero, Countdown, CTA)
│   │   ├── about.astro            # About & Rules
│   │   ├── problems/              # Problem Statements Explorer & Detail Views
│   │   ├── ppt-submission.astro   # Round 1 PPT Submission Page
│   │   ├── timeline.astro         # Event Timeline
│   │   ├── results.astro          # Shortlist & Final Winners
│   │   ├── contact.astro          # Contact & Coordinators
│   │   ├── register.astro         # Team / Solo Registration
│   │   ├── login.astro            # Password-only Admin Login
│   │   ├── admin/                 # Admin Command Center
│   │   ├── dashboard/             # Participant Dashboard
│   │   ├── judge/                 # Judge Evaluation Portal
│   │   └── api/                   # BACKEND REST API ENDPOINTS
│   │       ├── auth/              # Login, Logout, Register, Me, Password Reset
│   │       ├── public/            # Public Overview, Problems, Results, PPT Submission
│   │       ├── admin/             # Admin Bootstrap, Registrations, Check-in, Rooms, Results, Reports
│   │       ├── participant/       # Team, Problem Selection, Submissions
│   │       ├── judge/             # Assignments & Rubric Evaluation
│   │       ├── files/[id].ts      # Authenticated / Signed File Download
│   │       └── contact.ts         # Contact & Feedback Submission
│   │
│   ├── layouts/                   # FRONTEND LAYOUTS
│   │   └── BaseLayout.astro       # Global shell (Splash, Navbar, Feedback, Venue Map, Footer)
│   │
│   ├── components/                # FRONTEND REACT COMPONENTS
│   │   ├── SplashScreen.tsx       # 3-Stage Splash (PPG Logo -> Tech Titans -> GIZVERSE)
│   │   ├── Navbar.tsx             # Header Navigation + Back Button + GIZVERSE -> /login
│   │   ├── CountdownTimer.tsx     # Single-line 4-column Countdown (Deadline: 28 Jan 2027)
│   │   ├── FeedbackForm.tsx       # Centered Feedback Card + Modal Form
│   │   ├── PptSubmissionForm.tsx  # Round 1 PPT Upload / Link Form
│   │   ├── AuthForms.tsx          # Password-only Admin Login & Team Registration Forms
│   │   ├── ProblemExplorer.tsx    # Searchable Problem Statements Grid
│   │   ├── ResultsView.tsx        # Public Shortlist & Winners View
│   │   ├── ContactForm.tsx        # Contact Inquiry Form
│   │   └── admin/                 # Admin Dashboard Modules
│   │       ├── AdminDashboard.tsx # Main Admin Sidebar & KPI Shell
│   │       ├── AdminOpsTabs.tsx   # Registrations (Payment Verification), Shortlist, Check-in, Rooms
│   │       ├── AdminExtraTabs.tsx # Problem Statements, Refreshments, Food, Feedback
│   │       ├── AdminJudgingTabs.tsx # Submissions, Judges, Evaluation, Final Results
│   │       └── AdminConfigTabs.tsx  # Reports, Announcements, Settings
│   │
│   ├── hooks/                     # FRONTEND CUSTOM HOOKS (for upcoming features)
│   │   └── index.ts
│   ├── constants/                 # SHARED CONSTANTS (Event dates, venue URLs)
│   │   └── event.ts
│   ├── utils/                     # PURE UTILITY HELPERS (Date/address formatting)
│   │   └── format.ts
│   ├── styles/                    # GLOBAL STYLING (Sky Blue & White Theme)
│   │   └── global.css
│   ├── img/                       # STATIC BRAND & MAP ASSETS
│   │   ├── ppg-logo.jpeg
│   │   ├── tech-titans.jpeg
│   │   └── ppg-map.jpg
│   │
│   ├── services/                  # BACKEND SERVICE LAYER (for upcoming integrations)
│   │   └── index.ts
│   ├── lib/                       # BACKEND CORE LIBRARIES & DATA LAYER
│   │   ├── store.ts               # Persistent Store (JSON fallback + Supabase hydration)
│   │   ├── supabase.ts            # Supabase Client & Admin Client
│   │   ├── auth.ts                # Session Cookies & Role Guards
│   │   ├── security.ts            # Password Hashing, Rate Limiting, HMAC Tokens
│   │   ├── validation.ts          # Zod Request Schemas
│   │   ├── storage.ts             # File Upload Validation & Storage
│   │   ├── exports.ts             # CSV / Excel (.xlsx) Report Generation
│   │   ├── seed-data.ts           # Initial Seed Database & Settings
│   │   ├── env.ts                 # Environment Variable Helpers
│   │   └── types.ts               # Shared TypeScript Domain Interfaces
│   └── middleware.ts              # Request Auth Middleware (populates Astro.locals.user)
│
├── astro.config.mjs               # Astro SSR + React + Tailwind + Node/Vercel Adapters
├── package.json
├── tsconfig.json
└── vercel.json
```

## Where to Add Upcoming Features

- **New UI Page**: Add `src/pages/<route>.astro` wrapping `<BaseLayout>`.
- **New Interactive Widget / Form**: Add `src/components/<Feature>.tsx` and reuse hooks from `src/hooks/`.
- **New Backend API Route**: Add `src/pages/api/<scope>/<endpoint>.ts` and place business logic in `src/services/`.
- **New Database Table / Column**: Add a sequential SQL migration in `supabase/migrations/` and update `src/lib/types.ts`.
