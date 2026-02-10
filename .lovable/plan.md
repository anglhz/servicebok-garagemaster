

# Migrate Data from External Supabase to Lovable Cloud

Since Lovable Cloud already has the same database schema and storage buckets (`receipts`, `vehicle-specs`), you only need to transfer the actual data and files. This is a manual process since I cannot access your external Supabase instance directly.

---

## Step 1: Export Database Data

From your local Supabase Studio (`http://127.0.0.1:55323`), run these queries in the SQL Editor and export the results as CSV:

```sql
-- Export vehicles
SELECT * FROM public.vehicles;

-- Export service_entries
SELECT * FROM public.service_entries;

-- Export engine_oils
SELECT * FROM public.engine_oils;

-- Export service_intervals
SELECT * FROM public.service_intervals;

-- Export profiles
SELECT * FROM public.profiles;
```

Save each result as a CSV file (e.g., `vehicles.csv`, `service_entries.csv`, etc.).

## Step 2: Import Database Data into Lovable Cloud

Open the Lovable Cloud backend view and use the SQL editor to insert the data. I will help you write the INSERT statements once you share the CSV files with me in chat (you can attach them using the + button).

**Import order matters** (due to foreign keys):
1. `profiles` first
2. `vehicles` second
3. `service_entries`, `engine_oils`, `service_intervals` last

## Step 3: Export Storage Bucket Files

From your local Supabase Studio, go to **Storage** and download all files from:
- `receipts` bucket (all user folders and files)
- `vehicle-specs` bucket (all JSON files)

## Step 4: Upload Storage Files to Lovable Cloud

For **vehicle-specs** files: Share the JSON files with me or use the `upload-vehicle-spec` edge function we already built to upload them one by one.

For **receipts** files: These are trickier since they're in user-specific folders with RLS. I can create a temporary edge function that accepts file uploads and stores them in the correct path.

## Step 5: Verify

After migration, open the app and verify:
- All vehicles appear in the garage
- Service history shows correctly for each vehicle
- Documents and receipts are accessible
- Vehicle specs display properly

---

## What You Need To Do

1. Export your database tables as CSV from local Supabase Studio
2. Attach the CSV files in this chat
3. Download storage bucket files from local Supabase
4. Share or upload them here

I will handle writing the import queries and creating any helper functions needed.
