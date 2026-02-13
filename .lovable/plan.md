

## Gora om kontaktformularets Edge Function

### Oversikt
Skriva om `send-contact-email` Edge Function fran grunden med enklare, renare logik:
- E-post via Resend till `tommy@fertekz.com`
- n8n webhook (test-URL)
- Ingen ntfy.sh-kod alls (tas bort helt, inte bara kommenteras)

### Steg

**1. Uppdatera RESEND_API_KEY**
Spara den nya API-nyckeln (`re_EWsCRjMo_...`) som backend-hemlighet via secrets-verktyget.

**2. Skriva om `supabase/functions/send-contact-email/index.ts`**
Behall befintlig sakerhet (rate limiting, validering, sanitering) men forenklat e-postflode:

- `from`: `Servicebok <onboarding@resend.dev>` (hardkodat -- fungerar for test; byt till verifierad doman senare)
- `to`: `tommy@fertekz.com` (hardkodat)
- `replyTo`: avsandarens e-post fran formularet
- Ta bort alla ntfy-relaterade kodrader helt
- Behall n8n webhook-anropet till test-URL:en

**3. Deploya funktionen**

### Viktig begransning
Med `onboarding@resend.dev` som avsandare tillater Resend bara att skicka till kontots agares e-post (troligen `tommy.f.andersson@hotmail.com`). Om `tommy@fertekz.com` inte ar samma konto-e-post far du ett 403-fel. Tva alternativ:
- Andra mottagaren till kontots e-post temporart
- Verifiera domanen `fertekz.com` i Resend-dashboarden och anvand t.ex. `noreply@fertekz.com` som avsandare

### Tekniska detaljer

Filen `supabase/functions/send-contact-email/index.ts` skrivs om med:
- Samma CORS-headers, rate limiting, validering och sanitering som idag
- Forenklad `from`/`to`-logik utan miljovariabel-fallbacks
- n8n webhook POST till `https://n8n.fertekz.com/webhook-test/96809f01-6a07-4ae3-8985-7eaf6713ad1d`
- Inga ntfy.sh-anrop eller ntfy-relaterade importer

