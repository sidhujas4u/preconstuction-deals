// Preconstruction Deals — lead storage CRM API (Cloudflare Worker)
// POST /api/leads  : store a lead JSON in KV (binding LEADS_KV), key = ISO timestamp + random
// GET  /api/leads  : list leads; requires header  Authorization: Bearer <ADMIN_TOKEN>
// Bindings/secrets needed: KV namespace bound as LEADS_KV, secret ADMIN_TOKEN.
// Deploy as a Worker route on the site domain: preconstructiondeals.ca/api/*
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== "/api/leads") return new Response("Not found", { status: 404 });
    const json = (obj, status = 200) =>
      new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json" } });

    if (request.method === "POST") {
      let lead;
      try { lead = await request.json(); } catch { return json({ error: "bad json" }, 400); }
      if (!lead || !lead.email || !lead.mobilephone) return json({ error: "email and mobilephone required" }, 400);
      const now = new Date().toISOString();
      const key = "lead:" + now + ":" + Math.random().toString(36).slice(2, 8);
      const record = {
        received_at: now,
        firstname: String(lead.firstname || "").slice(0, 100),
        email: String(lead.email).slice(0, 200),
        mobilephone: String(lead.mobilephone).slice(0, 40),
        interest: String(lead.interest || "").slice(0, 200),
        page: String(lead.page || "").slice(0, 500),
        site: String(lead.site || "preconstruction-deals").slice(0, 100),
      };
      await env.LEADS_KV.put(key, JSON.stringify(record));
      return json({ ok: true });
    }

    if (request.method === "GET") {
      const auth = request.headers.get("Authorization") || "";
      if (!env.ADMIN_TOKEN || auth !== "Bearer " + env.ADMIN_TOKEN)
        return json({ error: "unauthorized" }, 401);
      const leads = [];
      let cursor;
      do {
        const page = await env.LEADS_KV.list({ prefix: "lead:", cursor, limit: 1000 });
        for (const k of page.keys) {
          const v = await env.LEADS_KV.get(k.name);
          if (v) { try { leads.push(JSON.parse(v)); } catch {} }
        }
        cursor = page.list_complete ? undefined : page.cursor;
      } while (cursor);
      leads.sort((a, b) => (b.received_at || "").localeCompare(a.received_at || ""));
      return json({ count: leads.length, leads });
    }

    return json({ error: "method not allowed" }, 405);
  },
};
