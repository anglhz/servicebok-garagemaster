

# Fix: Vehicle Spec Data 400 Error

## Problem

The `vehicle-specs` storage bucket in Lovable Cloud is empty. When a vehicle is added, the N8N webhook is triggered successfully, but the N8N workflow is still configured to upload the resulting JSON file to your **old Supabase instance**, not to this Lovable Cloud project.

Additionally, there are two conflicting RLS SELECT policies on `storage.objects` for the `vehicle-specs` bucket (one from an old migration requiring auth, one from the new migration allowing public read). This should be cleaned up.

## Solution

### 1. Clean up duplicate storage policy (database migration)

Remove the old conflicting RLS policy that requires authentication for reading `vehicle-specs`:

```sql
DROP POLICY IF EXISTS "Allow users to read vehicle spec files" ON storage.objects;
```

### 2. Improve error handling in VehicleDetail.tsx

Update `fetchVehicleSpecData` to use `getPublicUrl()` with a fetch instead of `download()`, since the bucket is public. Also handle the "file not found" case gracefully without showing an error.

### 3. Update N8N workflow (user action required)

You need to update your N8N workflow to point to the new Lovable Cloud Supabase project:

- **Supabase URL**: `https://jiqvwxdgyxtdosofqlnb.supabase.co`
- **Service Role Key**: Available in Lovable Cloud settings

The N8N workflow must upload the JSON file to this project's `vehicle-specs` bucket instead of the old one.

## Technical Details

**File changes:**
- `src/pages/VehicleDetail.tsx`: Change `download()` to `getPublicUrl()` + fetch, with graceful handling when file doesn't exist (no error toast, just silently skip).
- Database migration: Drop the duplicate `"Allow users to read vehicle spec files"` policy.

