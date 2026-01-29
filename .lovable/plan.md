

## Plan: Switch to Local Supabase Instance

This plan will configure the project to use your local Supabase instance accessible via `https://api.intuitive-gaming.com`.

---

### Summary of Changes

| File | Action |
|------|--------|
| `src/integrations/supabase/client.ts` | Update URL and publishable key |
| `.env` | Update environment variables |
| `vite.config.ts` | Update CSP connect-src to allow new Supabase URL |
| `index.html` | Update preconnect/prefetch URLs |
| `src/lib/security.ts` | Update CSP directives |
| `supabase/config.toml` | Update project_id (optional, for local CLI) |

---

### 1. Update Supabase Client (`src/integrations/supabase/client.ts`)

**Current:**
```typescript
const SUPABASE_URL = "https://befukejwmhzglkjswnts.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "eyJhbGciOiJIUzI1NiIs...";
```

**New:**
```typescript
const SUPABASE_URL = "https://api.intuitive-gaming.com";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";
```

---

### 2. Update Environment Variables (`.env`)

**Current:**
```env
VITE_SUPABASE_PROJECT_ID="befukejwmhzglkjswnts"
VITE_SUPABASE_PUBLISHABLE_KEY="eyJhbGciOiJIUzI1NiIs..."
VITE_SUPABASE_URL="https://befukejwmhzglkjswnts.supabase.co"
```

**New:**
```env
VITE_SUPABASE_PROJECT_ID="local"
VITE_SUPABASE_PUBLISHABLE_KEY="sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH"
VITE_SUPABASE_URL="https://api.intuitive-gaming.com"
```

---

### 3. Update Vite Config CSP Headers (`vite.config.ts`)

Update the Content-Security-Policy `connect-src` directive to allow connections to your local Supabase:

**Current connect-src:**
```
https://befukejwmhzglkjswnts.supabase.co wss://befukejwmhzglkjswnts.supabase.co
```

**New connect-src:**
```
https://api.intuitive-gaming.com wss://api.intuitive-gaming.com
```

---

### 4. Update Performance Preconnect (`index.html`)

**Current:**
```html
<link rel="preconnect" href="https://befukejwmhzglkjswnts.supabase.co" crossorigin />
<link rel="dns-prefetch" href="https://befukejwmhzglkjswnts.supabase.co" />
```

**New:**
```html
<link rel="preconnect" href="https://api.intuitive-gaming.com" crossorigin />
<link rel="dns-prefetch" href="https://api.intuitive-gaming.com" />
```

---

### 5. Update Security CSP Directives (`src/lib/security.ts`)

**Current (line 282):**
```typescript
"connect-src": ["'self'", "https://befukejwmhzglkjswnts.supabase.co"],
```

**New:**
```typescript
"connect-src": ["'self'", "https://api.intuitive-gaming.com"],
```

---

### 6. Update Supabase Config (`supabase/config.toml`)

**Current:**
```toml
project_id = "befukejwmhzglkjswnts"
```

**New:**
```toml
project_id = "local"
```

---

### Important Notes

#### Database Schema Sync
Your local Supabase database needs to have the same schema as the cloud version. You have two options:

1. **Run the existing migrations** - Copy the migration files from `supabase/migrations/` to your local project and run:
   ```bash
   supabase db reset
   ```

2. **Export from cloud and import locally** - If you want to preserve existing data, export the cloud schema and import it to your local instance.

#### Edge Functions
Edge functions (`send-contact-email`, `trigger-n8n-workflow`) need to be deployed to your local Supabase:
```bash
supabase functions deploy send-contact-email
supabase functions deploy trigger-n8n-workflow
```

#### Edge Function Secrets
Your local Supabase needs the same secrets configured. Set them via:
```bash
supabase secrets set N8N_WEBHOOK_URL=your_value
supabase secrets set RESEND_API_KEY=your_value
supabase secrets set RESEND_FROM_EMAIL=your_value
```

#### Storage Buckets
Create the required storage buckets in your local Supabase:
- `receipts` (private)
- `vehicle-specs` (private)

You can do this via Supabase Studio at `http://127.0.0.1:54323` under Storage.

#### Google OAuth
If you want Google OAuth to work with your local setup, you'll need to:
1. Update the authorized redirect URI in Google Cloud Console to include your public URL
2. Configure the Google provider in your local Supabase Studio under Authentication > Providers

---

### Configuration Reference

Here's your local Supabase configuration for reference:

| Setting | Value |
|---------|-------|
| **Project URL** | `https://api.intuitive-gaming.com` |
| **Publishable Key** | `sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH` |
| **Secret Key** | `sb_secret_N7UND0UgjKTVK-Uodkm0Hg_xSvEMPvz` (keep private!) |
| **Studio URL** | `http://127.0.0.1:54323` |
| **Mailpit** | `http://127.0.0.1:54324` |
| **Database** | `postgresql://postgres:postgres@127.0.0.1:54322/postgres` |

