

## Uppdatera kontaktformulär: Byt ntfy mot n8n

### Ändringar i `supabase/functions/send-contact-email/index.ts`

1. **Kommentera bort ntfy-blocket** (rad ~188-217) - hela try/catch-blocket som skickar till ntfy.sh
2. **Lägg till n8n webhook-anrop** på samma plats, som skickar kontaktformulärsdata till:
   `https://n8n.fertekz.com/webhook-test/96809f01-6a07-4ae3-8985-7eaf6713ad1d`

Payload till n8n:
- `website`: "servicebok.fertekz.com"
- `type`: "contact_form"
- `name`, `email`, `subject`, `message` (saniterade värden)
- `timestamp`: ISO-timestamp

n8n-anropet wrappas i try/catch precis som ntfy var, så att ett eventuellt fel inte stoppar hela kontaktformuläret från att returnera success.

