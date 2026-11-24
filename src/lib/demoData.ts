// Mock data for the demo mode (no account needed). All text in Swedish.
export const DEMO_USER_ID = "00000000-0000-4000-8000-000000000000";

const daysAgo = (d: number) => {
  const t = new Date();
  t.setDate(t.getDate() - d);
  return t.toISOString();
};
const dateOnly = (d: number) => daysAgo(d).slice(0, 10);

export const demoVehicles = [
  { id: "demo-v1", user_id: DEMO_USER_ID, registration_number: "ABC123", make: "Volvo", model: "V60", year: 2019, current_mileage: 9850, ownership_document_url: null, created_at: daysAgo(10), updated_at: daysAgo(10) },
  { id: "demo-v2", user_id: DEMO_USER_ID, registration_number: "DEF456", make: "Volkswagen", model: "Golf", year: 2016, current_mileage: 15420, ownership_document_url: null, created_at: daysAgo(20), updated_at: daysAgo(20) },
  { id: "demo-v3", user_id: DEMO_USER_ID, registration_number: "GHI789", make: "Tesla", model: "Model 3", year: 2022, current_mileage: 4210, ownership_document_url: null, created_at: daysAgo(30), updated_at: daysAgo(30) },
];

const entry = (id: string, vehicle_id: string, type: string, days: number, mileage: number, workshop: string, comments: string) => ({
  id, vehicle_id, user_id: DEMO_USER_ID, type, date: dateOnly(days), mileage, workshop, comments,
  receipt_url: null, created_at: daysAgo(days), updated_at: daysAgo(days),
});

export const demoServiceEntries = [
  entry("demo-s1", "demo-v1", "service", 40, 9800, "Volvo Bilia Göteborg", "Utfört: Oljebyte, Oljefilter, Kupéfilter. Årlig service enligt serviceprogram."),
  entry("demo-s2", "demo-v1", "repair", 210, 9100, "Mekonomen Göteborg", "Bytt bromsbelägg och bromsskivor fram."),
  entry("demo-s3", "demo-v1", "service", 400, 8300, "Volvo Bilia Göteborg", "Utfört: Oljebyte, Oljefilter, Luftfilter."),
  entry("demo-s4", "demo-v1", "service", 780, 6600, "Volvo Bilia Göteborg", "Utfört: Oljebyte, Oljefilter, Bromsvätska."),
  entry("demo-s5", "demo-v2", "service", 300, 14100, "Vianor Mölndal", "Utfört: Oljebyte, Oljefilter, Tändstift."),
  entry("demo-s6", "demo-v2", "repair", 520, 13500, "Bosch Car Service", "Bytt batteri och kontrollerat laddsystem."),
  entry("demo-s7", "demo-v2", "service", 700, 12800, "Vianor Mölndal", "Utfört: Oljebyte, Oljefilter, Kamrem/Kedja."),
  entry("demo-s8", "demo-v2", "service", 1100, 11200, "Vianor Mölndal", "Utfört: Oljebyte, Luftfilter, Kupéfilter."),
  entry("demo-s9", "demo-v3", "service", 90, 4000, "Tesla Service Göteborg", "Utfört: Kupéfilter, Bromsvätska. Kontroll av däck."),
  entry("demo-s10", "demo-v3", "repair", 380, 2600, "Tesla Service Göteborg", "Bytt vindrutetorkare och åtgärdat skallerljud i dörr."),
  entry("demo-s11", "demo-v3", "service", 650, 1500, "Tesla Service Göteborg", "Första service. Hjulinställning."),
];

const interval = (id: string, vehicle_id: string, name: string, km: number | null, yrs: number | null, t: string) => ({
  id, vehicle_id, user_id: DEMO_USER_ID, name, interval_km: km, interval_years: yrs, service_type: t, created_at: daysAgo(5), updated_at: daysAgo(5),
});

export const demoServiceIntervals = [
  interval("demo-i1", "demo-v1", "Oljebyte", 1500, 1, "service"),
  interval("demo-i2", "demo-v1", "Kamrem", 12000, 10, "service"),
  interval("demo-i3", "demo-v2", "Oljebyte", 1500, 1, "service"),
  interval("demo-i4", "demo-v2", "Bromsvätska", null, 2, "service"),
  interval("demo-i5", "demo-v3", "Kupéfilter", null, 2, "service"),
];

const oil = (id: string, vehicle_id: string, oil_type: string, volume: number, brand: string, notes: string) => ({
  id, vehicle_id, user_id: DEMO_USER_ID, oil_type, volume, brand, notes, created_at: daysAgo(5), updated_at: daysAgo(5),
});

export const demoEngineOils = [
  oil("demo-o1", "demo-v1", "0W-20", 5.9, "Castrol", "Volvo VCC RBS0-2AE"),
  oil("demo-o2", "demo-v2", "5W-30", 4.3, "Mobil 1", "VW 504 00 / 507 00"),
];

export const demoDocuments = [
  { id: "demo-d1", vehicle_id: "demo-v1", user_id: DEMO_USER_ID, category: "agarbevis", file_url: "demo/agarbevis.pdf", file_name: "Ägarbevis ABC123.pdf", created_at: daysAgo(10) },
  { id: "demo-d2", vehicle_id: "demo-v1", user_id: DEMO_USER_ID, category: "besiktningsprotokoll", file_url: "demo/besiktning.pdf", file_name: "Besiktningsprotokoll 2026.pdf", created_at: daysAgo(60) },
  { id: "demo-d3", vehicle_id: "demo-v2", user_id: DEMO_USER_ID, category: "ovrigt", file_url: "demo/forsakring.pdf", file_name: "Försäkringsbrev.pdf", created_at: daysAgo(100) },
];

export const demoProfile = { id: DEMO_USER_ID, first_name: "Demo", last_name: "Användare", created_at: daysAgo(30), updated_at: daysAgo(30) };

// car.info-style spec JSON, same format n8n uploads
const spec = (intervals: [string, string][], volume: string, oils: string) => ({
  serviceintervaller: intervals.map(([etikett, värde]) => ({ etikett, värde })),
  motorvätskor: [
    { etikett: "Oljevolym", värde: volume },
    { etikett: "Viskositet", värde: oils },
  ],
});

export const demoSpecs: Record<string, unknown> = {
  "ABC123.json": spec([["Service", "3 000 mil eller 1 år"], ["Kamrem", "12 000 mil eller 10 år"], ["Bromsvätska", "2 år"]], "5,9 liter", "0W-20"),
  "DEF456.json": spec([["Service", "1 500 mil eller 1 år"], ["Kamrem", "21 000 mil"], ["Bromsvätska", "2 år"]], "4,3 liter", "5W-30 | 5W-40"),
  "GHI789.json": spec([["Kupéfilter", "2 år"], ["Bromsvätska", "4 år"], ["Däckrotation", "1 000 mil"]], "0 liter", "Ingen motorolja"),
};

export const demoTables: Record<string, any[]> = {
  vehicles: demoVehicles,
  service_entries: demoServiceEntries,
  service_intervals: demoServiceIntervals,
  engine_oils: demoEngineOils,
  vehicle_documents: demoDocuments,
  profiles: [demoProfile],
};
