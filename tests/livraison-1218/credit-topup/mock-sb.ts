export const state: any = { tx: new Map(), profiles: new Map(), smsLog: new Map(), rpc: [] as any[] };
export function createClient() {
  const from = (t: string) => {
    let filt: any = {};
    const q: any = {
      select: () => q, eq: (k: string, v: any) => { filt[k] = v; return q; },
      maybeSingle: async () => {
        if (t === "transactions") return { data: state.tx.get(filt.id) ?? null };
        if (t === "profiles") return { data: state.profiles.get(filt.id) ?? null };
        return { data: null };
      },
      insert: async (row: any) => { if (t !== "sms_log") return { error: null }; if (state.smsLog.has(row.event_id)) return { error: { message: "duplicate key" } }; state.smsLog.set(row.event_id, { ...row }); return { error: null }; },
      update: (patch: any) => ({ eq: async (_k: string, v: any) => { if (t === "sms_log") Object.assign(state.smsLog.get(v), patch); return { error: null }; } }),
    };
    return q;
  };
  return { from, auth: { getUser: async () => ({ data: { user: null } }) },
    rpc: async (fn: string, a: any) => { state.rpc.push([fn, a]); if (fn === "get_webhook_secret") return { data: "whsec" }; return { data: null, error: null }; } };
}
