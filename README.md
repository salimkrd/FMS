# FESTIO — Festival Management Suite

> **One Platform. Every Festival. Seamlessly Managed.**  
> Production URL: [https://www.festio.site](https://www.festio.site) · Repository: `salimkrd/FMS`

**FESTIO** is a multi-festival SaaS platform built with Next.js App Router, Firebase (Authentication & Firestore), Cloudflare R2, and Vercel. It powers end-to-end operations for school, college, and cultural festivals — from branded public sites and Theme Builder customization to team onboarding, Green Room QR check-in, blind judging, automated result publication, and printable accreditation/certificates.

---

## Core Architecture & Features

### 1. Multi-Festival Isolation & Scoped Portals
- **Super Admin Control Tower (`/super-admin`)**: Provision isolated festivals under `festivals/{festivalId}/...`, toggle Theme Builder access, clone festival setups, inspect fleet stats, and manage festival lifecycle (`DRAFT`, `ACTIVE`, `ARCHIVED`).
- **Per-Festival Scoped Routes (`/{festSlug}`)**:
  - **Public Festival Website**: `/{festSlug}` (`Results`, `Championship / Team Points`, `Schedule`, `Gallery`, `Posters`)
  - **Staff & Team Login**: `/{festSlug}/login` (Festival-themed unified sign-in routing Festival Admins and Team Managers to their workspace; `/login` serves platform/Super Admin sign-in)
  - **Admin Portal**: `/{festSlug}/admin` (Categories, Teams, Competitions with per-team limits & registration lock, Participants, Registrations, Green Room, Mark Entry, Results, Stages, Schedule, Theme Builder, Media, Export, Top Scorers)
  - **Team Manager Portal**: `/{festSlug}/team` & `/{festSlug}/team/activate`
  - **Judge Portal**: `/{festSlug}/judge/login` (Juror Access Code + PIN)
  - **Participant Portal**: `/{festSlug}/participant` & `/{festSlug}/participant/login` (Chest No + DOB)

### 2. Security-Hardened Operations
- **Dynamic Team Onboarding**: Cryptographic invitation tokens with SHA-256 hash storage (`/teams/{teamId}/private/managerInfo`), single-use activation, and WhatsApp invite links.
- **Green Room & Compact Cryptographic QR (`F1:...`)**:
  - Server-signed HMAC-SHA256 accreditation QR payloads (`QR_SIGNING_SECRET`) supporting both compact v4 (`F1:<id>:<bib>:<sig16>`) and legacy JSON v3 formats for fast camera/file scanning.
  - Transactional random or manual Code Letter assignment with Fortune Wheel reveal and competition marking locks.
- **Anonymous Blind Judging**: Judges score exclusively by Code Letter; participant/team identities remain hidden until official publication.
- **Firestore Read/Write Efficiency**: Cached public snapshot endpoint (`/api/public/snapshot`), server-side TTL caches, and targeted document lookups.

### 3. Public Design, Media, Print & Demo Sandbox
- **Theme Builder**: Live customization of hero/section/page visibility, global colors, typography, header/footer branding, and 74×105 mm Digital ID Card palettes — synced across public pages, Participant Login, and `/{festSlug}/login`.
- **Cloudflare R2 Storage**: Direct media & gallery storage with client-side image compression.
- **Print & Export Suite**: Branded PDFs (`jspdf`), Excel exports (`exceljs`), ID Badges (SVG/PNG/Print), Code Slips, and editable Result Posters.
- **Participant Portal Visibility**: Shows official points, schedules, Digital ID Card, and assigned Code Letters for completed/published competitions.
- **Live Demo Sandbox (`/demo`)**: Isolated `demo-showcase` festival with automated daily reset via Vercel Cron (`/api/cron/reset-demo`).

---

## Tech Stack

- **Framework**: Next.js `16.5.0` (App Router, Turbopack), React `19.3.0`, TypeScript `5`
- **Styling**: Tailwind CSS `4` + Scoped Editorial CSS
- **Auth & Database**: Firebase Authentication + Cloud Firestore (`firebase` / `firebase-admin`)
- **Object Storage**: Cloudflare R2 (S3-compatible signed requests)
- **Email**: Resend (`/api/enquiry`)
- **Testing & Tooling**: Vitest `5`, ESLint `9`, `tsx`
- **Hosting**: Vercel (Node.js `24.x`)

---

## Local Development

### Prerequisites
- **Node.js** `24.x` (declared in `package.json` `engines`)
- **npm** `10.x` or higher
- **Java Runtime Environment (JRE)** 11+ (for Firebase Local Emulator Suite)

### 1. Clone & Install
```bash
git clone https://github.com/salimkrd/FMS.git
cd FMS
npm install
```

### 2. Configure Environment Variables
Switch to the local emulator profile (or configure `.env.local` using the template keys listed below):
```bash
npm run env:emulator
```

Essential local emulator keys in `.env.local`:
```env
NEXT_PUBLIC_FIREBASE_PROJECT_ID="demo-sahithyolsav-2025"
NEXT_PUBLIC_FIREBASE_API_KEY="demo-api-key"
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN="demo-sahithyolsav-2025.firebaseapp.com"
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET="demo-sahithyolsav-2025.firebasestorage.app"
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID="000000000000"
NEXT_PUBLIC_FIREBASE_APP_ID="1:000000000000:web:demowebapp"

NEXT_PUBLIC_USE_FIREBASE_EMULATOR="true"
NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST="127.0.0.1:8080"
NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST="127.0.0.1:9099"
NEXT_PUBLIC_FIREBASE_STORAGE_EMULATOR_HOST="127.0.0.1:9199"

FIRESTORE_EMULATOR_HOST="127.0.0.1:8080"
FIREBASE_AUTH_EMULATOR_HOST="127.0.0.1:9099"
FIREBASE_STORAGE_EMULATOR_HOST="127.0.0.1:9199"
FIREBASE_ADMIN_PROJECT_ID="demo-sahithyolsav-2025"

QR_SIGNING_SECRET="<32+ char local secret>"
PARTICIPANT_SESSION_SECRET="<32+ char local secret>"
```

> **Security Note:** Never commit `.env.local`, `.env.production`, `.env.preview`, or any real secrets to Git.

### 3. Start Firebase Emulators & Next.js Dev Server
In terminal 1:
```bash
npm run emulators
```
- **Emulator UI**: [http://127.0.0.1:4000](http://127.0.0.1:4000)
- **Firestore**: `127.0.0.1:8080` · **Auth**: `127.0.0.1:9099` · **Storage**: `127.0.0.1:9199`

In terminal 2:
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

---

## Available Scripts

| Script | Description |
| :--- | :--- |
| `npm run dev` | Start Next.js development server (`scripts/startDevServer.mjs`) |
| `npm run build` | Build production app and prepare standalone output |
| `npm run start` | Run built standalone server |
| `npm run emulators` | Start persistent Firebase Local Emulators |
| `npm test` | Run Vitest suite |
| `npm run lint` | Run ESLint |
| `npm run seed` / `npm run seed:demo` | Seed local/demo festival fixtures |
| `npm run simulate:fest` | Run end-to-end scale simulation against emulator |
| `npm run check:live-readiness` | Verify production secrets and ensure emulator flags are off |

---

## Production Deployment (Vercel)

Required Production Environment Variables on Vercel:
- **App URLs**: `APP_URL`, `NEXT_PUBLIC_APP_URL` (`https://www.festio.site`)
- **Firebase Client (`NEXT_PUBLIC_FIREBASE_*`)**: `API_KEY`, `AUTH_DOMAIN`, `PROJECT_ID`, `STORAGE_BUCKET`, `MESSAGING_SENDER_ID`, `APP_ID`
- **Firebase Admin**: `FIREBASE_ADMIN_PROJECT_ID`, `FIREBASE_ADMIN_CLIENT_EMAIL`, `FIREBASE_ADMIN_PRIVATE_KEY`
- **Cloudflare R2**: `R2_ACCOUNT_ID`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`
- **Resend Email**: `RESEND_API_KEY`, `FESTIO_ENQUIRY_FROM_EMAIL`, `FESTIO_ENQUIRY_TO_EMAIL`
- **Security Secrets (32+ chars)**: `QR_SIGNING_SECRET`, `PARTICIPANT_SESSION_SECRET`, `ERP_ENCRYPTION_SECRET`, `SUPER_ADMIN_BOOTSTRAP_SECRET`, `CRON_SECRET`
- **Analytics (optional)**: `NEXT_PUBLIC_GA_MEASUREMENT_ID`

### Operational Notes
- **Vercel Cron**: `vercel.json` schedules `/api/cron/reset-demo` daily (`30 21 * * *`) authenticated via `CRON_SECRET`.
- **Firebase Rules & Indexes**: Deploy Firestore rules, Storage rules, and indexes explicitly against the live Firebase project (`firebase deploy --only firestore:rules,firestore:indexes`).
- **Emulator Flags**: Keep `NEXT_PUBLIC_USE_FIREBASE_EMULATOR`, `FIRESTORE_EMULATOR_HOST`, `FIREBASE_AUTH_EMULATOR_HOST`, and `FIREBASE_STORAGE_EMULATOR_HOST` unset in Production.

---

## License

Private repository — All rights reserved © **FESTIO** (`festio.site`).
