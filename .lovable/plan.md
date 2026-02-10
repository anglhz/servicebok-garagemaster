
# Servicebok -- Complete Project Specification

Use this prompt to rebuild the project from scratch in a new Lovable project.

---

## Project Overview

**Servicebok** is a Swedish-language vehicle service tracking web application. Users can manage multiple vehicles, log service/repair entries, upload receipts, track engine oils, set service intervals, and export service history as PDF/Excel. The app has a dark theme, mobile-first design with Capacitor support, offline caching, swipeable cards, pull-to-refresh, and haptic feedback.

---

## Technology Stack

- React 18, TypeScript, Vite, Tailwind CSS
- Lovable Cloud (Supabase) for database, auth, storage, and edge functions
- Capacitor for optional native mobile builds
- TanStack React Query, React Router DOM v6
- Zod for validation, jsPDF + xlsx for exports
- Lucide React icons, Radix UI primitives (shadcn/ui)

---

## Database Schema

### Tables

**profiles**
- id (UUID, PK, references auth.users(id) ON DELETE CASCADE)
- first_name (text, nullable)
- last_name (text, nullable)
- created_at, updated_at (timestamptz, defaults to now())

**vehicles**
- id (UUID, PK, default gen_random_uuid())
- user_id (UUID, NOT NULL, references auth.users(id) ON DELETE CASCADE)
- registration_number (text, NOT NULL)
- make (text, nullable)
- model (text, nullable)
- year (integer, nullable)
- current_mileage (integer, nullable)
- ownership_document_url (text, nullable)
- created_at, updated_at (timestamptz)

**service_entries**
- id (UUID, PK)
- vehicle_id (UUID, FK to vehicles)
- user_id (UUID, NOT NULL)
- type (text, default 'service') -- values: 'service' or 'repair'
- date (text, NOT NULL)
- mileage (integer, NOT NULL)
- workshop (text, NOT NULL)
- comments (text, nullable)
- receipt_url (text, nullable) -- path in storage bucket
- created_at, updated_at (timestamptz)

**engine_oils**
- id (UUID, PK)
- vehicle_id (UUID, FK to vehicles)
- user_id (UUID, NOT NULL)
- oil_type (text, NOT NULL)
- volume (numeric, nullable)
- brand (text, nullable)
- notes (text, nullable)
- created_at, updated_at (timestamptz)

**service_intervals**
- id (UUID, PK)
- vehicle_id (UUID, FK to vehicles)
- user_id (UUID, NOT NULL)
- name (text, NOT NULL)
- interval_km (integer, nullable)
- interval_years (integer, nullable)
- service_type (text, nullable)
- created_at, updated_at (timestamptz)

### RLS Policies
All tables have RLS enabled. Each table has policies for SELECT, INSERT, UPDATE, DELETE restricted to `auth.uid() = user_id`.

### Triggers
- `update_updated_at_column()` trigger on all tables to auto-set `updated_at = now()`.

### Storage Buckets
- **receipts** -- Private bucket. RLS: users can only access files in their own `{auth.uid()}/` folder path.
- **vehicle-specs** -- Public read bucket. Stores JSON files named `{REGISTRATION_NUMBER}.json` with vehicle spec data from N8N workflows.

---

## Authentication

- Email/password sign-up and sign-in (with email verification required)
- Google OAuth sign-in
- Client-side rate limiting (5 attempts per 15 min for auth)
- Strong password requirements: min 8 chars, uppercase, lowercase, digit, special char
- Security monitoring (tracks auth failures, rate limit violations)
- Auth state cleanup on sign-out (clears all Supabase localStorage/sessionStorage keys)
- After sign-in, redirect to `/garage`

---

## Pages and Routes

### `/` (Index)
Redirects to `/login`.

### `/login`
- Tabs: "Logga in" / "Skapa konto"
- Email + password fields with show/hide toggle
- Google sign-in button
- Input sanitization, Zod validation
- Password requirements displayed on sign-up tab
- Logo displayed above form

### `/garage`
- Header with Servicebok logo, network status indicator (Wifi/WifiOff icon), logout button
- "Mitt Garage" title with "Lagg till fordon" button
- Add vehicle dialog: registration number, make, model, year fields
- On add: inserts vehicle to DB, triggers N8N webhook edge function
- Vehicle cards in responsive grid (1/2/3 columns)
- Each card shows: registration number, make/model, year, service count
- SwipeableCard component: swipe right to edit, swipe left to delete, tap to navigate
- Pull-to-refresh support
- Offline mode: loads cached vehicles from localStorage when offline
- Bottom navigation bar: Garage, Add (floating + button), Settings

### `/vehicle/:id`
- Tabs: "Service" (service history), "Intervall" (service intervals), "Motor" (engine oils), "Dokument" (ownership docs)
- **Service tab:**
  - Add service/repair entry dialog with: type toggle, date, mileage, workshop, service item checkboxes (12 common items like Oljebyte, Oljefilter, etc.), comments, file upload for receipt
  - Service entries list with edit/delete actions via dropdown menu
  - Receipt viewing via ImageViewerDialog (supports images and PDFs)
  - Export buttons: PDF and Excel
- **Intervall tab:**
  - Display custom service intervals + intervals from vehicle-specs JSON
  - Add/delete custom intervals (name, km, years)
- **Motor tab:**
  - Display engine oils + data from vehicle-specs JSON
  - Add/delete engine oil entries (type, volume, brand, notes)
- **Dokument tab:**
  - Upload/view/delete ownership document (agarbevis)
- Vehicle spec data auto-loaded from `vehicle-specs` storage bucket (`{REG_NUMBER}.json`)
- Delete vehicle with confirmation dialog

### `/settings`
- Mobile: hamburger menu drawer; Desktop: sidebar tabs
- **Profil tab:** Edit first name, last name (with validation)
- **Losenord tab:** Change password (current + new + confirm, strong password validation)
- **Kontakt tab:** Contact form (name, email, subject, message) -- sends via edge function
- **Stod tab:** Support actions (rate app, share app, donation placeholders)
- **Om tab:** App info, version

---

## Edge Functions

### `trigger-n8n-workflow`
- Called when a new vehicle is added
- Posts registration number + vehicle data to N8N_WEBHOOK_URL secret
- Supports dry-run mode for diagnostics
- Retry logic (2 attempts, 15s timeout)
- Returns success/failure with diagnostics

### `send-contact-email`
- Sends contact form messages via Resend API
- Rate limiting: 5 requests per 15 min per IP
- Input validation and sanitization
- Sends email to configured recipients
- Also sends push notification to ntfy.sh/servicebok-fertekz-com
- Required secrets: RESEND_API_KEY, RESEND_FROM_EMAIL

---

## Required Secrets
- N8N_WEBHOOK_URL
- RESEND_API_KEY
- RESEND_FROM_EMAIL

---

## Key Components

### SwipeableCard
Touch-based swipeable card with left/right actions and tap. Shows edit (right swipe) and delete (left swipe) indicators with opacity based on drag distance. Haptic feedback at threshold.

### BottomNavigation
Fixed bottom nav bar with Garage, floating Add button (gradient, rounded), and Settings.

### AnimatedPage
Wrapper with entrance animations: fade, slide-up, slide-down, scale, bounce.

### PullToRefreshIndicator
Visual indicator for pull-to-refresh gesture.

### FileUpload
Drag-and-drop file upload with validation (max 10MB, allowed types: JPEG, PNG, WebP, PDF, TXT, DOC, DOCX).

### ImageViewerDialog
Full-screen dialog for viewing images and PDFs with download and open-in-new-tab options.

### SEO
React Helmet Async component for page-specific meta tags.

---

## Design System (Dark Theme)

- Background: `222 24% 8%` (very dark blue-grey)
- Card: `222 20% 10%`
- Primary: `217 91% 60%` (bright blue)
- Foreground: `210 40% 98%` (near white)
- Border: `222 20% 15%`
- Custom CSS tokens: `--gradient-primary`, `--shadow-glow`, `--shadow-card`
- Animations: `cardSlideIn`, `fadeInUp`, `swipeOutLeft/Right`
- Utility classes: `.hover-lift`, `.button-press`, `.safe-area-bottom/top`
- Button variants: default (with glow shadow), gradient (primary gradient + glow), card, ghost, etc.

---

## Mobile Features

- Capacitor integration for iOS/Android builds
- Haptic feedback (impact light/medium, notification success/error) via `@capacitor/haptics`
- Network status monitoring via `@capacitor/network`
- Offline vehicle caching in localStorage
- Safe area padding for notched devices
- Pull-to-refresh gesture
- Swipeable card interactions

---

## Export Features

### PDF Export (jsPDF + jspdf-autotable)
- Header with Servicebok logo
- Vehicle info section
- Separate tables for services (green) and repairs (red)
- Page numbers and export date footer

### Excel Export (xlsx)
- Two sheets: Vehicle info + Service history
- Formatted column widths

---

## Language
All user-facing text is in **Swedish**. Key terms:
- Garage = Garage, Fordon = Vehicle, Service = Service, Reparation = Repair
- Lagg till = Add, Ta bort = Delete, Redigera = Edit
- Installningar = Settings, Profil = Profile, Losenord = Password
- Verkstad = Workshop, Matarstallning = Mileage, Kvitto = Receipt
