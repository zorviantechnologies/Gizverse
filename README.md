# GIZVERSE 2027 — PPG Hackathon Registration & Management Platform

A full-stack hackathon registration and event management platform for **PPG Institute of Technology (Department of Information Technology, Coimbatore)**, built with **Astro 5**, **TypeScript**, **Tailwind CSS v4**, **React 19**, **Framer Motion**, **Recharts**, and **Supabase** using a **Sky Blue & White** theme.

## Key Features

1. **3-Stage Animated Splash Screen**
   - Stage 1: **PPG Institute of Technology** logo (transparent background with shield-shaped sky-blue glow)
   - Stage 2: **Tech Titans** logo animation
   - Stage 3: **GIZVERSE 2027** kinetic **Audiowide** text reveal transitioning into the Home Page (with **Skip Intro →**)

2. **Public Event Website**
   - **Home (`/`)**: Hero banner, single-line 4-column **Registration Closed** countdown (`28 Jan 2027`), About preview, Event Highlights, and CTA.
   - **PPT Submission (`/ppt-submission`)**: Round 1 presentation deck upload (`.pdf`, `.ppt`, `.pptx`) or link submission.
   - **Problem Statements (`/problems`, `/problems/[id]`)**: Filterable problem statements and details.
   - **About (`/about`), Timeline (`/timeline`), Results (`/results`), Contact (`/contact`), Register (`/register`)**.
   - **Feedback & Venue Map**: Centered **Feedback** card with modal form and **Venue Location** map ([ppg-map.jpg](src/img/ppg-map.jpg)) with top-right **Open in Maps →** button above the footer.

3. **Password-Only Admin Login (`/login`) & Dashboard (`/admin`)**
   - Clicking the **GIZVERSE** header brand opens `/login` (password-only authentication).
   - Admin Dashboard includes:
     - **Registration & Payment Verification**
     - **Problem Statements**
     - **Shortlisting Results**
     - **Check-in**
     - **Refreshments**
     - **Room Allocation**
     - **Food**
     - **Final Results**
     - **Feedback**
     - Plus Dashboard Overview, Submissions, Judge Management, Evaluation, Reports (CSV/XLSX), Announcements, and Event Settings.

## Quick Start (Local Development)

```powershell
cd Gizverse-main
npm install
npm run dev
```

Open **http://localhost:4321** in your browser.

## Documentation & Folder Structure

- [Folder Structure Guide](docs/FOLDER_STRUCTURE.md)
- [System Architecture](docs/ARCHITECTURE.md)
- [API Reference](docs/API_REFERENCE.md)

## Git Branch

- Active development branch: `poovarasan` (branched from `main`).
