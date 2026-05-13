## Mål

Låt n8n ladda upp `<REG>.json` till `vehicle-specs`-bucketen utan att exponera `service_role`-nyckeln. n8n autentiserar sig istället med en delad hemlighet i en HTTP-header. Edge-funktionen `upload-vehicle-spec` gör själva uppladdningen internt med service_role.

## Steg 1 — Skapa delad hemlighet

Lägg till en ny runtime-secret i Lovable Cloud:

- **Namn:** `N8N_SHARED_SECRET`
- **Värde:** en lång slumpmässig sträng (minst 32 tecken, t.ex. genererad med en lösenordshanterare)

Samma värde sparas också i n8n (i Credentials eller direkt i HTTP-noden).

## Steg 2 — Uppdatera `upload-vehicle-spec` edge function

Funktionen ska acceptera **två** autentiseringsvägar:

1. **Användar-JWT** (som idag) — om `Authorization: Bearer <jwt>` skickas, valideras användaren och `vehicles`-raden måste tillhöra hen.
2. **Delad hemlighet** — om header `X-N8N-Secret` matchar `N8N_SHARED_SECRET`:
   - Ingen JWT behövs.
   - Funktionen slår upp `vehicles`-raden via `registrationNumber` (med service_role) bara för att verifiera att fordonet existerar. Ingen ägar­kontroll mot user_id i detta läge — n8n litar vi på via secret.
   - Om fordonet inte finns: returnera `404`.

Övrig logik (validera `registrationNumber` + `specData`, ladda upp som `<REG>.json` med upsert) är oförändrad.

Returnera tydliga felkoder: `401` om varken giltig JWT eller giltig secret, `400` vid ogiltig body, `404` om fordonet saknas.

## Steg 3 — Uppdatera n8n-workflowet

I noden **`HTTP Request1`**, ersätt nuvarande inställningar:

- **Method:** `POST`
- **URL:** `https://jiqvwxdgyxtdosofqlnb.supabase.co/functions/v1/upload-vehicle-spec`
- **Headers:**
  - `Content-Type: application/json`
  - `X-N8N-Secret: <samma värde som N8N_SHARED_SECRET>`
- **Body (JSON, inte binary):**
  ```json
  {
    "registrationNumber": "{{ $('Edit Fields').item.json.body.registrationNumber }}",
    "specData": {
      "plate": "{{ $json.plate }}",
      "serviceintervaller": {{ JSON.stringify($json.serviceintervaller) }},
      "motorvätskor": {{ JSON.stringify($json['motorvätskor']) }}
    }
  }
  ```
  (Exakt syntax beror på n8n-version; alternativt: lägg en **Set/Edit Fields**-nod före som bygger ett `specData`-objekt och skicka hela `$json` som body.)

Ta bort:
- `Convert to File` (behövs inte — vi skickar JSON, inte binär fil)
- `HTTP Request2` (signering — onödig)
- `Edit Fields1` (använder ovan)
- `Respond to Webhook` kan stå kvar med `{ "ok": true }`

I `Code`-noden, ändra `WH_NODE = 'Webhook Trigger'` → `'Webhook'` (annars blir `plate` tomt).

Nytt nodflöde:
```text
Webhook → Edit Fields → HTTP Request (scrape) → Code → HTTP Request1 (POST till edge function) → Respond to Webhook
```

## Steg 4 — Verifiering

1. Testa edge-funktionen direkt (utan n8n) med rätt secret-header och en känd `registrationNumber` → förvänta `200` och att filen finns i `vehicle-specs`.
2. Testa med fel/ingen secret → förvänta `401`.
3. Lägg till ett nytt fordon i appen → n8n körs → kontrollera att `HTTP Request1` returnerar `200` och att `<REG>.json` ligger i bucketen.
4. Gå direkt in på fordonet i appen → pollingen i `VehicleDetail` hittar filen inom några sekunder.

## Säkerhetsnoter

- `N8N_SHARED_SECRET` får aldrig hamna i frontend-koden eller commitas. Den lever bara som secret i Lovable Cloud + i n8n.
- Vid läcka: rotera värdet på båda ställena.
- Användar-JWT-vägen lämnas kvar så frontend kan fortsätta anropa funktionen vid behov.

## Vad kommer att ändras

- `supabase/functions/upload-vehicle-spec/index.ts` — lägg till secret-baserad auth-väg.
- Ny secret `N8N_SHARED_SECRET` läggs till i Lovable Cloud.
- Inga databas- eller storage-policy-ändringar.
- Inga ändringar i frontend.
- n8n-workflowet justeras manuellt av dig enligt steg 3.
