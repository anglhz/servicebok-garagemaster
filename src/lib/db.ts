// Drop-in replacement for the backend client: real client normally,
// read-only mock data when demo mode is active.
import { supabase as realClient } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { demoTables, demoSpecs, demoProfile, DEMO_USER_ID } from "./demoData";
import { isDemoMode, exitDemo, DEMO_BLOCKED_MESSAGE } from "./demoMode";

const blocked = () => {
  toast.info(DEMO_BLOCKED_MESSAGE);
  return { data: null, error: { message: DEMO_BLOCKED_MESSAGE, code: "DEMO" } };
};

const demoUser = { id: DEMO_USER_ID, email: "demo@servicebok.se", user_metadata: { first_name: demoProfile.first_name } };

class DemoQuery {
  private filters: [string, unknown][] = [];
  private orderBy?: { col: string; asc: boolean };
  private single: "none" | "single" | "maybe" = "none";
  private write = false;
  constructor(private table: string) {}
  select() { return this; }
  insert() { this.write = true; return this; }
  update() { this.write = true; return this; }
  upsert() { this.write = true; return this; }
  delete() { this.write = true; return this; }
  eq(col: string, val: unknown) { this.filters.push([col, val]); return this; }
  order(col: string, opts?: { ascending?: boolean }) { this.orderBy = { col, asc: opts?.ascending ?? true }; return this; }
  limit() { return this; }
  maybeSingle() { this.single = "maybe"; return this; }
  singleRow() { this.single = "single"; return this; }
  private run() {
    if (this.write) return blocked();
    const nested = this.table === "vehicles";
    let rows = (demoTables[this.table] || []).filter((r) => this.filters.every(([c, v]) => r[c] === v));
    if (nested) rows = rows.map((v) => ({ ...v, service_entries: demoTables.service_entries.filter((s) => s.vehicle_id === v.id).map((s) => ({ id: s.id, date: s.date })) }));
    if (this.orderBy) {
      const { col, asc } = this.orderBy;
      rows = [...rows].sort((a, b) => (a[col] > b[col] ? 1 : -1) * (asc ? 1 : -1));
    }
    if (this.single !== "none") return { data: rows[0] ?? null, error: null };
    return { data: rows, error: null };
  }
  then(res: (v: any) => any, rej?: (e: any) => any) { return Promise.resolve(this.run()).then(res, rej); }
}

const demoClient = {
  from: (table: string) => {
    const q = new DemoQuery(table) as any;
    q.single = () => q.singleRow();
    return q;
  },
  auth: {
    getUser: async () => ({ data: { user: demoUser }, error: null }),
    getSession: async () => ({ data: { session: null }, error: null }),
    updateUser: async () => blocked(),
    signOut: async () => { exitDemo(); return { error: null }; },
    onAuthStateChange: (...args: any[]) => (realClient.auth.onAuthStateChange as any)(...args),
  },
  storage: {
    from: (bucket: string) => ({
      createSignedUrl: async (path: string) => {
        if (bucket === "vehicle-specs" && demoSpecs[path]) {
          return { data: { signedUrl: "data:application/json;charset=utf-8," + encodeURIComponent(JSON.stringify(demoSpecs[path])) }, error: null };
        }
        if (bucket === "receipts") {
          toast.info("Exempeldokument – inga riktiga filer finns i demoläget");
        }
        return { data: null, error: { message: "Demo: fil saknas" } };
      },
      upload: async () => blocked(),
      remove: async () => ({ data: null, error: null }),
    }),
  },
  functions: { invoke: async () => blocked() },
};

export const supabase = new Proxy(realClient, {
  get(target, prop) {
    const source: any = isDemoMode() ? demoClient : target;
    const v = source[prop];
    return typeof v === "function" && source === target ? v.bind(target) : v;
  },
}) as typeof realClient;
