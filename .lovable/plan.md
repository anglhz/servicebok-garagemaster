

## Fix: Resend "Invalid from field" (502-fel)

### Problem
Edge-funktionen `send-contact-email` returnerar 502 eftersom Resend avvisar `from`-fältet. Hemligheten `RESEND_FROM_EMAIL` innehaller troligen ett ogiltigt varde som, nar det wrappas i formatet `Name <address>`, ger en ogiltig strang.

### Losning
Gorr `from`-konstruktionen mer robust i `supabase/functions/send-contact-email/index.ts`:

1. **Validera `RESEND_FROM_EMAIL`** - kontrollera att vardet ar en giltig e-postadress innan det anvands
2. **Hantera edge cases** - om vardet redan innehaller `<` och `>` (dvs redan ar i "Name email" format), anvand det som det ar istallet for att wrappa det igen
3. **Fallback** - om vardet ar ogiltigt, anvand `onboarding@resend.dev` som standard

### Teknisk andring

**Fil:** `supabase/functions/send-contact-email/index.ts`

Byt ut den nuvarande `from`-konstruktionen (rad ~173-176):
```
const fromDisplay = Deno.env.get('RESEND_FROM_NAME') || 'Servicebok';
const fromAddress = Deno.env.get('RESEND_FROM_EMAIL') || 'onboarding@resend.dev';
const from = `${fromDisplay} <${fromAddress}>`;
```

Med en robustare version som:
- Kontrollerar om `RESEND_FROM_EMAIL` redan ar i "Name email" format
- Validerar att adressen ser ut som en e-postadress
- Faller tillbaka till `onboarding@resend.dev` vid ogiltigt varde

### Alternativ
Om du vet vilket varde `RESEND_FROM_EMAIL` har kan vi ocksa bara uppdatera hemligheten till en giltig e-postadress direkt. Observera att Resend kraver att avsandardomanen ar verifierad -- `onboarding@resend.dev` fungerar bara for test.

