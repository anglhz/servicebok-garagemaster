

## Dokument-sektion (ersätter Ägarbevis)

### Sammanfattning
Byter ut den nuvarande "Ägarbevis"-rutan mot en ny "Dokument"-sektion som stodjer flera dokumenttyper: **Agarbevis**, **Besiktningsprotokoll** och **Ovrigt**. Varje fordon kan ha flera dokument, var och en med en kategori.

### Hur det fungerar
1. Rubriken "Agarbevis" andras till "Dokument"
2. Nar man laddar upp en fil valjer man forst dokumenttyp fran en dropdown (Agarbevis / Besiktningsprotokoll / Ovrigt)
3. Alla uppladdade dokument visas i en lista, grupperade eller markerade med sin kategori
4. Befintligt agarbevis (fran `vehicles.ownership_document_url`) visas automatiskt som ett legacy-dokument

### Tekniska detaljer

**Ny databastabell: `vehicle_documents`**
```text
id              UUID (PK, default gen_random_uuid())
vehicle_id      UUID (FK -> vehicles.id, ON DELETE CASCADE)
user_id         UUID (NOT NULL)
category        TEXT (NOT NULL) - "agarbevis", "besiktningsprotokoll", "ovrigt"
file_url        TEXT (NOT NULL) - sokvag i receipts-bucket
file_name       TEXT - originalfilnamn
created_at      TIMESTAMPTZ (default now())
```

RLS-policies:
- SELECT/INSERT/UPDATE/DELETE: `auth.uid() = user_id`

**Kodandringar i `VehicleDetail.tsx`:**
- Ny state for `vehicleDocuments` lista och `selectedDocCategory`
- Ny `fetchVehicleDocuments()` som hamtar fran `vehicle_documents`
- Uppdaterad uppladdningslogik som sparar till `vehicle_documents` med vald kategori
- Visa lista med alla dokument, med kategori-badge, visa- och ta bort-knappar
- Backward compatibility: om `vehicles.ownership_document_url` finns, visa den som ett legacy-agarbevis
- Dropdown (Select-komponent) for att valja dokumenttyp vid uppladdning
