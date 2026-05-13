## Problem

När du lägger till ett nytt fordon triggar appen n8n-workflowet, som asynkront laddar upp `EFO173.json` till `vehicle-specs`-bucketen via `upload-vehicle-spec`. Du navigerar omedelbart till fordonet och `VehicleDetail` försöker skapa en signed URL för filen — men filen finns ännu inte, så Storage svarar `400 Object not found`.

Det är alltså inte en RLS- eller säkerhetsbugg, utan en timing-bugg: vi frågar för tidigt och försöker bara en gång.

## Lösning

Lägg till en enkel polling i `fetchVehicleSpecData` i `src/pages/VehicleDetail.tsx`:

1. Försök skapa signed URL + ladda JSON som idag.
2. Om filen saknas (`signedUrlError` eller `response.status === 400/404`), vänta och försök igen.
3. Polla i upp till ~30 sekunder (t.ex. 10 försök med 3 s mellanrum) endast vid första laddning av sidan.
4. Visa en diskret laddningsindikator ("Hämtar fordonsdata från n8n…") medan vi väntar.
5. Om det fortfarande inte finns efter timeout: behåll nuvarande tysta beteende (sätt `null`, ingen felruta), men logga en informativ konsolrad.
6. Lägg till en "Försök igen"-knapp i specifikations-sektionen så användaren manuellt kan trigga `fetchVehicleSpecData()` om n8n tar längre tid än timeout.

## Tekniska detaljer

- Gör om `fetchVehicleSpecData` så den tar en valfri `{ poll?: boolean }`-parameter.
- När `poll=true`: loopa max 10 ggr, `await new Promise(r => setTimeout(r, 3000))` mellan försöken, bryt så fort vi får giltig JSON.
- Anropa med `poll: true` från `useEffect` som triggas av `vehicle.registration_number`.
- "Försök igen"-knappen anropar utan polling (engångsförsök).
- Inga ändringar i edge functions, storage policies eller databas.

## Resultat

Användaren kan lägga till ett fordon, gå direkt in på det, och fordonsdata dyker upp av sig själv så fort n8n är klar — utan att man behöver ladda om sidan.
