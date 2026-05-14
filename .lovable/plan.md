## Problem

I `src/pages/VehicleDetail.tsx` `handleAddEntry` (rad 399–487) finns en tyst guard:

```ts
if (formData.date && formData.mileage && formData.workshop && id) { ... }
```

Saknas något fält händer ingenting — inget toast, inget felmeddelande, knappen är inte disabled. Användaren klickar "Lägg till" och inget syns.

Samma mönster finns i `handleUpdateEntry` (redigera-dialogen).

## Åtgärd

Endast UI/feedback — ingen ändring av affärslogik.

1. **Default datum**: sätt `date` i initialtillståndet (rad ~191–199) till dagens datum (`new Date().toISOString().slice(0,10)`) så att fältet sällan är tomt.

2. **Validering med toast i `handleAddEntry`**: ersätt den tysta if-guardea med explicit kontroll som visar ett tydligt toast på svenska om datum / miltal / verkstad saknas, och fokuserar inte/avbryter inte tyst.

3. **Disable knappen när fält saknas**: i dialogen (rad 1336) sätt `disabled={uploadingFile || !formData.date || !formData.mileage || !formData.workshop}` så att användaren ser visuellt att knappen inte är aktiv.

4. **Samma fix för `handleUpdateEntry`** och Uppdatera-knappen (rad 1452).

5. **Markera obligatoriska fält** med `*` i etiketterna (Datum, Miltal, Verkstad) i båda dialogerna.

Ingen ändring i databas, RLS, edge functions eller n8n-flödet.
