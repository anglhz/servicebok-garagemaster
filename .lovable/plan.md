

## Kommentera ut Resend, behall bara n8n

### Andring
I `supabase/functions/send-contact-email/index.ts`:

1. Kommentera ut Resend-importen och initialiseringen (rad 2, 4)
2. Kommentera ut hela Resend e-postblocket (rad 110-135) -- allt fran `resend.emails.send()` till felhanteringen och loggningen
3. Flytta n8n webhook-anropet sa det inte langre ar "fire-and-forget" utan istallet ar det huvudsakliga anropet som avgur om svaret blir success eller error
4. Deploya funktionen

### Resultat
Kontaktformuläret skickar data till n8n-webhooken och returnerar success. Resend-koden finns kvar som kommentarer for att enkelt kunna aktiveras senare.
