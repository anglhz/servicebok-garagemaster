# Servicebok

A digital vehicle service log — keep every car's maintenance history, documents and service intervals in one place.

Servicebok is built for people who own one or several vehicles and want a reliable record of what has been done, when, at what mileage, and at which workshop. Add a car and its registration number, and the vehicle is enriched automatically with specifications and recommended service intervals.

**Live:** https://servicebok.fertekz.com

---

## Features

### Garage
- Register multiple vehicles with registration number, make, model, year and current mileage.
- Automatic enrichment: when a car is added, an external automation workflow scrapes its technical specifications and service recommendations and stores them as a JSON document per registration number.
- Dashboard with usage analytics: service counts, costs and mileage trends with urgency indicators.

### Service & repair log
- Log services and repairs with date, mileage, workshop, cost, free-text notes and a pre-populated checklist of common maintenance items.
- Swipe-to-edit and swipe-to-delete on mobile.
- Export the full service history as PDF or Excel.

### Service intervals
- Per-vehicle recommended intervals for fluids, filters, belts and inspections, expressed in years and/or mileage.
- Upcoming work is surfaced so nothing is missed.

### Documents
- Upload receipts, inspection reports, warranty documents and manuals per vehicle.
- In-app viewer for images and PDFs.

### Demo mode
- A read-only demo is available straight from the login page — three sample cars with full service history, intervals, documents and specifications, no account required.

### Account & security
- Email/password sign-in plus Google OAuth.
- Role-based access control, per-user row-level security, private storage buckets with signed URLs.
- Rate-limited contact form, input validation and hardened response headers.

### Mobile & offline
- Progressive Web App: installable, offline caching, instant update hand-off.
- Native wrapper for Android/iOS with haptic feedback, pull-to-refresh and app lifecycle handling.

---

## Tech stack

| Layer | Technology |
| --- | --- |
| Framework | React 18, TypeScript 5, Vite 5 |
| Styling | Tailwind CSS 3, shadcn/ui (Radix primitives) |
| Routing | React Router 6 |
| Data | TanStack Query 5 |
| Charts | Recharts |
| Forms & validation | react-hook-form, Zod |
| Export | jsPDF, jspdf-autotable, SheetJS (xlsx) |
| Backend | Supabase — Postgres, Auth, Storage, Edge Functions (Deno) |
| Automation | n8n workflows (vehicle data scraping, contact notifications) |
| Mobile | Capacitor 7 (Android/iOS), PWA service worker |

---

## Getting started

### Prerequisites
- Node.js 18 or newer
- npm 9 or newer

### Installation

```sh
# Clone the repository
git clone <YOUR_GIT_URL>
cd servicebok

# Install dependencies
npm install

# Configure environment
cp .env.example .env    # then fill in your values

# Start the dev server on http://localhost:8080
npm run dev
```

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the dev server with hot reload on port 8080 |
| `npm run build` | Production build to `dist/` |
| `npm run build:dev` | Development-mode build |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | Run ESLint over the project |

### Environment variables

**Client (`.env`)**

```sh
VITE_SUPABASE_URL=https://<your-project>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<your-publishable-key>
```

These are publishable values and are safe to expose in the browser bundle.

**Server-side (Edge Function secrets)**

Set these in your Supabase project's function secrets — never in the client bundle:

| Secret | Used by | Purpose |
| --- | --- | --- |
| `SUPABASE_URL` | all functions | API base URL |
| `SUPABASE_ANON_KEY` | all functions | Client key for user-scoped queries |
| `SUPABASE_SERVICE_ROLE_KEY` | `upload-vehicle-spec` | Write to private storage buckets |
| `N8N_WEBHOOK_URL` | `trigger-n8n-workflow` | Automation endpoint called when a car is added |
| `N8N_SHARED_SECRET` | `upload-vehicle-spec` | Shared secret authorising uploads from n8n |

---

## Project structure

```text
.
├── public/                  # PWA assets: manifest, service worker, icons
├── src/
│   ├── components/          # App components (dialogs, uploaders, viewers)
│   │   └── ui/              # shadcn/ui primitives
│   ├── hooks/               # Auth, roles, haptics, offline, pull-to-refresh
│   ├── integrations/supabase/  # Generated client, types, auth storage
│   ├── lib/                 # Data access, demo data, export, validation, security
│   ├── pages/               # Index, Login, Garage, VehicleDetail, Settings, NotFound
│   ├── App.tsx              # Routes and providers
│   └── index.css            # Design tokens and global styles
├── supabase/
│   ├── config.toml          # Function config
│   ├── functions/           # Deno Edge Functions
│   │   ├── trigger-n8n-workflow/
│   │   ├── upload-vehicle-spec/
│   │   └── send-contact-email/
│   └── migrations/          # Schema and RLS history
├── capacitor.config.ts      # Native app configuration
├── vite.config.ts           # Build, aliases, security headers
└── tailwind.config.ts       # Theme tokens
```

---

## Architecture notes

### Data access
Pages import the data layer from `src/lib/db.ts` rather than the backend client directly. When demo mode is active it serves read-only mock data from `src/lib/demoData.ts` and blocks writes with a short notice, so the demo works without touching any query in the pages.

### Vehicle specifications
1. A user adds a vehicle; the app calls the `trigger-n8n-workflow` Edge Function.
2. The function posts the registration number to an n8n webhook.
3. n8n scrapes the vehicle data and posts it back to `upload-vehicle-spec`, authenticated with the `X-N8N-Secret` shared-secret header.
4. The function validates ownership and stores `<registration-number>.json` in the private `vehicle-specs` bucket.
5. The vehicle page polls for the file and renders it once available.

### Storage
Buckets are private. Files are read through short-lived signed URLs, and upload policies enforce that a user can only write documents for vehicles they own.

### Security
- Row-level security on every application table.
- JWT verification handled per function (`verify_jwt = false` in `supabase/config.toml`, with explicit token checks in the function code) so ownership can be validated against the database.
- Zod schemas validate all form input; passwords must meet a strict policy.
- Content Security Policy, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff` and referrer permissions are set in `vite.config.ts`.
- Emails are never stored in profile tables; the authenticated user's identity is resolved from the session.

---

## Deploying

### Web
```sh
npm run build
```
Upload the contents of `dist/` to any static host. The service worker in `public/sw.js` handles offline caching — bump `CACHE_NAME` with each release so clients pick up the new build.

### Mobile
```sh
npm run build
npx cap sync
npx cap open android   # or: npx cap open ios
```
Build and sign the resulting project with Android Studio or Xcode.

---

## Contributing

1. Fork the repository and create a feature branch.
2. Keep changes focused — one concern per pull request.
3. Run `npm run lint` and `npm run build` before opening a pull request.
4. Schema changes belong in a new file under `supabase/migrations/`, never applied by hand.

---

## License

All rights reserved unless otherwise stated.
