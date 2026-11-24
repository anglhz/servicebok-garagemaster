## Demo mode from the login page

### What the user sees
- A new button on the login page: "Testa demoversionen" (below the Google button).
- Clicking it opens the Garage without an account, with a banner at the top: "Du testar demoversionen – inget sparas" plus a "Skapa konto" button that goes back to login.
- Everything can be browsed: vehicles, service history, intervals, engine oil, documents, dashboard charts and export.
- Actions that would save (add/edit/delete vehicle, service, upload files, contact form) show a toast: "Inte tillgängligt i demoläget – skapa ett konto för att spara". Nothing is written to the backend.
- Leaving demo (banner button or sign-out) clears demo state.

### Mock data (Swedish)
- 3 vehicles: Volvo V60 2019 (ABC123), Volkswagen Golf 2016 (DEF456), Tesla Model 3 2022 (GHI789), with mileage.
- 4–6 service entries per vehicle over the last few years (service, reparation, besiktning) with workshops like "Mekonomen Göteborg", "Volvo Bilia", comments and checked service items.
- Service intervals (e.g. Oljebyte 1500 mil / 1 år, Kamrem 12000 mil / 10 år) so urgency badges show green/yellow/red.
- Engine oil info per vehicle and a sample vehicle spec (car.info-style data) so the spec section is filled.
- Document list with example entries (no real files; "Visa" shows a placeholder notice).

### Technical details
- `src/lib/demoData.ts`: typed mock vehicles, service_entries, service_intervals, engine_oils, vehicle_documents, specs.
- `src/hooks/useDemoMode.ts`: flag in `sessionStorage` (`servicebok_demo`), `enterDemo()`, `exitDemo()`, `isDemo`.
- Login: demo button calls `enterDemo()` and navigates to `/garage`.
- Garage, VehicleDetail, Settings: skip the auth redirect when `isDemo`; data fetchers return mock data instead of querying; all mutation handlers early-return with the demo toast (one `guardDemo()` helper).
- `DemoBanner` component shown on demo pages; uses existing design tokens.
- Sign-out / exit clears the demo flag along with existing localStorage cleanup.
- Bump service worker `CACHE_NAME`.
- No database or backend changes.
