export const state: any = { tx: new Map(), profiles: new Map(), smsLog: new Map(), rpc: [] as any[], secret: "whsec", secretCalls: 0, failSecretAfter: Infinity };
export function createClient() {
  const from = (t: string) => {
    let filt: any = {};
    const q: any = {
      select: () => q, eq: (k: string, v: any) => { filt[k] = v; return q; },
      maybeSingle: async () => {
        if (t === "transactions") return { data: state.tx.get(filt.id) ?? null };
        if (t === "profiles") return { data: state.profiles.get(filt.id) ?? null };
        if (t === "sms_log") { const r = filt.event_id !== undefined ? state.smsLog.get(filt.event_id) : [...state.smsLog.values()].find((x: any) => x.provider_message_id === filt.provider_message_id); return { data: r ? { ...r } : null }; }
        return { data: null };
      },
      insert: async (row: any) => { if (t !== "sms_log") return { error: null }; if (state.smsLog.has(row.event_id)) return { error: { message: "duplicate key" } }; state.smsLog.set(row.event_id, { id: "row:" + row.event_id, ...row }); return { error: null }; },
      update: (patch: any) => ({ eq: async (k: string, v: any) => { if (t === "sms_log") Object.assign(k === "id" ? [...state.smsLog.values()].find((x: any) => x.id === v) : state.smsLog.get(v), patch); return { error: null }; } }),
    };
    return q;
  };
  return { from, auth: { getUser: async () => ({ data: { user: null } }) },
    rpc: async (fn: string, a: any) => { state.rpc.push([fn, a]); if (fn === "get_webhook_secret") { state.secretCalls++; return state.secretCalls > state.failSecretAfter ? { data: null, error: null } : { data: state.secret }; } return { data: null, error: null }; } };
}
