# FESTIO Live Demo & AI Sales Agent Setup Guide

## 1. Quick Overview

FESTIO provides a dedicated, isolated live demo sandbox at `/demo` (`festivals/demo-showcase`) paired with a single-link interactive launcher at `/try-demo`.

- **One-Link Interactive Demo Hub (best for AI agents & WhatsApp):**
  - `https://www.festio.site/try-demo`
- **Public Festival Website Showcase (no login required):**
  - `https://www.festio.site/demo`
  - Subpages: `/demo/championship`, `/demo/directory`, `/demo/schedule`, `/demo/gallery`

---

## 2. One-Time Initialization on Live (`festio-live`)

1. Sign in as Super Admin at `https://www.festio.site/super-admin`.
2. In the **Client & AI Agent Live Demo Sandbox** card at the top, click **Setup Live Demo Now** (or run `npm run seed:demo` with production Admin credentials).
3. *(Recommended on Vercel)* Set `CRON_SECRET` in **Vercel -> Settings -> Environment Variables** so `vercel.json` (`/api/cron/reset-demo`) resets the demo sandbox automatically every night at 3:00 AM IST.

---

## 3. Sandbox Protection Rules

- **Isolated Scope:** Demo Admin & Team Manager accounts have custom claims strictly bound to `festivalId = "demo-showcase"`.
- **Protected Demo Team:** Disabling, replacing, or revoking the primary demo team (`demo-team-aurora`) is blocked in API routes so concurrent visitors never break Team Manager demo access.
- **No Exposed Admin Passwords:** `/try-demo` uses `/api/demo/session` (same-origin POST) to issue ephemeral demo sessions cleanly without embedding admin passwords in client bundles.

---

## 4. AI Sales Agent / Chatbot Prompt Instructions

Paste this into your WhatsApp / Web AI Sales Agent system prompt:

```text
When a user asks for a demo, preview, trial, or wants to see how FESTIO works:
1. Share BOTH links immediately so they can try right away:
   - Interactive Demo Hub (1-click Admin, Team Manager, Judge & Participant portals): https://www.festio.site/try-demo
   - Live Public Festival Website (results, points table, schedule & winner posters): https://www.festio.site/demo
2. Mention that no sign-up or password typing is needed on /try-demo.
3. Ask two short qualifying questions to convert the lead:
   - Institution type (School, College, or Cultural organization)?
   - Approximate number of teams and participants?
4. Offer a personalized branded trial URL (e.g., https://www.festio.site/your-college) with their institution name and logo if they share their details.
```

---

## 5. Manual Demo Role Credentials (Fallback)

- **Participant Portal (`/demo/participant/login`):** Chest `#1001`, DOB `2006-05-15` (`15-05-2006`)
- **Judge Panel (`/demo/judge/login`):** Access Code `JRY-DEMO`, PIN `2026`
- **Admin & Team Manager (`/demo/login`):** Use the 1-click buttons on `/try-demo` (`Admin Control Center` / `Team Manager Portal`).
