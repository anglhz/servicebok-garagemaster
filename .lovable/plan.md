

# Create Vehicle Spec Upload Proxy Function

## Problem
The `SUPABASE_SERVICE_ROLE_KEY` is a system-managed secret only available to backend functions -- it cannot be viewed or copied from the Secrets UI. This means N8N cannot directly authenticate with the storage bucket.

## Solution
Create a new backend function `upload-vehicle-spec` that receives vehicle spec JSON data and uploads it to the `vehicle-specs` storage bucket. N8N calls this function instead of directly accessing storage.

## How it works

1. N8N workflow calls the new function with the registration number and spec data
2. The function authenticates using the internal service role key
3. The function uploads the JSON file to `vehicle-specs/{REG_NUMBER}.json`
4. Returns success/failure response

## N8N Workflow Update

After the function is deployed, update your N8N workflow to:
- **URL**: `https://jiqvwxdgyxtdosofqlnb.supabase.co/functions/v1/upload-vehicle-spec`
- **Method**: POST
- **Headers**: `Content-Type: application/json`
- **Body**: `{ "registrationNumber": "ABC123", "specData": { ... } }`

No API key or Service Role Key needed in N8N -- the function handles authentication internally.

## Technical Details

**New file:** `supabase/functions/upload-vehicle-spec/index.ts`
- Accepts POST with `registrationNumber` (string) and `specData` (object)
- Uses `SUPABASE_SERVICE_ROLE_KEY` env var to create an admin Supabase client
- Uploads `specData` as JSON to `vehicle-specs/{registrationNumber}.json` (upsert)
- Returns success/error response with CORS headers
- Input validation: requires registrationNumber, specData must be an object

