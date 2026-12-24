# GIZVERSE 2027 — API Reference

## Public Endpoints
- `GET /api/public/overview` — Public event metadata and configuration.
- `GET /api/public/problems` — Active problem statements and categories.
- `GET /api/public/results` — Published shortlist and winners (gated by admin publish flags).
- `POST /api/public/ppt-submission` — Multipart/form-data Round 1 PPT/PDF file or link submission.
- `POST /api/contact` — Contact inquiries and **Event Feedback** modal submissions.

## Authentication Endpoints
- `POST /api/auth/login` — Password-only admin login (`{ password }`, defaults `username` to `'admin'`).
- `POST /api/auth/logout` — Clears session cookie.
- `GET /api/auth/me` — Returns current authenticated session user.
- `POST /api/auth/register` — Solo / Team hackathon registration (generates QR pass token).

## Admin Endpoints (Session + Admin Role Required)
- `GET /api/admin/bootstrap` — Hydrates all dashboard data (registrations, teams, problems, shortlist, check-ins, rooms, submissions, judges, results, feedback/contact messages, settings).
- `POST /api/admin/registrations` — Approve, reject, request corrections, or bulk-update registrations.
- `POST /api/admin/shortlist` — Update team shortlisting status.
- `POST /api/admin/check-in` — QR / manual event-day check-in.
- `POST /api/admin/rooms` — Create/manage rooms and assign teams.
- `POST /api/admin/submissions` — Manage submissions and assign judges.
- `POST /api/admin/judges` — Manage judge profiles.
- `POST /api/admin/criteria` — Configure evaluation rubric weights.
- `POST /api/admin/results` — Approve and publish shortlist or final winners.
- `GET /api/admin/reports` — Export CSV / Excel (`.xlsx`) reports.
- `POST /api/admin/announcements` — Publish announcements.
- `POST /api/admin/settings` — Update event settings.
