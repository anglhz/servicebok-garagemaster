
# Dokument-sektion med kategorier

Byter ut den nuvarande "Agarbevis"-sektionen mot en ny "Dokument"-sektion dar man kan ladda upp flera dokument med kategori: **Agarbevis**, **Besiktningsprotokoll**, eller **Ovrigt**.

## Oversikt

- Sektionsrubriken andras fran "Agarbevis" till "Dokument"
- Vid uppladdning valjer man dokumenttyp via en dropdown/radio-grupp
- Varje uppladdat dokument visas i en lista med sin typ, med knappar for att visa och ta bort
- Det befintliga agarbeviset (`ownership_document_url`) fortsatter fungera som bakatkompabilitet

## Tekniska detaljer

### 1. Ny databastabell: `vehicle_documents`

Skapar en ny migration med tabellen:

```text
vehicle_documents
- id (uuid, primary key)
- vehicle_id (uuid, foreign key -> vehicles.id)
- user_id (uuid, foreign key -> auth.users.id)
- document_type (text: 'agarbevis', 'besiktningsprotokoll', 'ovrigt')
- document_url (text, path i storage)
- document_name (text, originalfilnamn)
- created_at (timestamptz)
```

RLS-policies for att bara agaren kan lasa/skriva sina dokument.

### 2. Uppdatera VehicleDetail.tsx

- **Ny state**: `documents` (lista fran `vehicle_documents`), `selectedDocType` (dropdown-val), `selectedDocFile` (vald fil).
- **Hamta dokument**: Ladda alla dokument for fordonet vid sidladdning.
- **Ladda upp**: Ladda upp fil till `receipts`-bucketen, spara rad i `vehicle_documents` med vald typ.
- **Visa/Ta bort**: Samma logik som idag, men per dokument i listan.
- **Bakatkompabilitet**: Om `ownership_document_url` finns pa fordonet men inget agarbevis finns i nya tabellen, visas det gamla som vanligt (eller migreras vid forsta laddning).

### 3. UI-andringar i Dokument-kortet

- Rubrik: "Dokument" med `FolderOpen`-ikon
- Lista over uppladdade dokument, grupperade eller taggade med typ (badge)
- Uppladdningsomrade med:
  - Dropdown/Select for dokumenttyp (Agarbevis / Besiktningsprotokoll / Ovrigt)
  - FileUpload-komponent (befintlig)
  - Spara-knapp

### 4. Filer som andras

| Fil | Andring |
|-----|---------|
| `supabase/migrations/[ny].sql` | Skapa `vehicle_documents`-tabell + RLS |
| `src/integrations/supabase/types.ts` | Lagg till typer for nya tabellen |
| `src/pages/VehicleDetail.tsx` | Byt ut Agarbevis-sektionen mot Dokument-sektionen med kategori-val och dokumentlista |
