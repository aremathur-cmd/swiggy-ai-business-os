export const config = { maxDuration: 60 };

// Phase 9 CRM sync. Runs the n8n "swiggy-crm" workflow, which pushes
// RESTAURANT_PARTNERS (companies, owner contacts, onboarding deals) and
// COMPLAINTS (tickets) into the demo HubSpot account. Create-once: rows that
// already have HubSpot IDs are skipped, so repeated clicks never duplicate.
function webhookUrl() {
  if (process.env.N8N_CRM_WEBHOOK_URL) return process.env.N8N_CRM_WEBHOOK_URL;
  const base = process.env.N8N_INSIGHTS_WEBHOOK_URL || process.env.N8N_CHAT_WEBHOOK_URL;
  try { return base ? new URL("/webhook/swiggy-crm", base).toString() : null; } catch { return null; }
}

const str = (v, max = 120) => (typeof v === "string" ? v.slice(0, max) : "");
const num = v => (Number.isFinite(Number(v)) ? Number(v) : 0);
const hubspotUrl = v => (typeof v === "string" && /^https:\/\/app\.hubspot\.com\//.test(v) ? v : "");

// Only pass through the fields the page needs, with safe types.
function shape(d) {
  if (!d || typeof d !== "object" || d.action !== "done" || typeof d.success !== "boolean") return null;
  const c = d.created || {};
  return {
    success: d.success,
    dataSource: "demo",
    syncedAt: str(d.syncedAt, 40),
    created: { contacts: num(c.contacts), companies: num(c.companies), deals: num(c.deals), tickets: num(c.tickets) },
    errors: Array.isArray(d.errors) ? d.errors.slice(0, 5).map(e => str(e, 200)) : [],
    partners: (Array.isArray(d.partners) ? d.partners : []).slice(0, 100).map(p => ({
      restaurantId: str(p.restaurantId, 40), name: str(p.name, 80), city: str(p.city, 40), owner: str(p.owner, 80),
      stage: str(p.stage, 40), gmv: num(p.gmv), synced: Boolean(p.companyId), newThisRun: Boolean(p.newThisRun),
      companyUrl: hubspotUrl(p.companyUrl), dealUrl: hubspotUrl(p.dealUrl)
    })),
    tickets: (Array.isArray(d.tickets) ? d.tickets : []).slice(0, 100).map(t => ({
      ticketId: str(t.ticketId, 40), orderId: str(t.orderId, 40), issue: str(t.issue, 80), status: str(t.status, 40),
      restaurantId: str(t.restaurantId, 40), synced: Boolean(t.hubspotId), newThisRun: Boolean(t.newThisRun), url: hubspotUrl(t.url)
    }))
  };
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ success: false, error: "Method not allowed" });
  }

  const url = webhookUrl();
  const secret = process.env.N8N_CRM_SECRET || process.env.N8N_WEBHOOK_SECRET;
  if (!url || !secret) return res.status(503).json({ success: false, error: "CRM integration not configured" });

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "X-Swiggy-API-Key": secret, "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({ action: "sync" }),
      signal: AbortSignal.timeout(55000)
    });

    if (!response.ok) {
      console.error("n8n crm HTTP error:", response.status, (await response.text()).slice(0, 300));
      return res.status(502).json({ success: false, error: "CRM service unavailable" });
    }

    let data = await response.json();
    if (typeof data === "string") { try { data = JSON.parse(data); } catch { data = null; } }
    const out = shape(data);
    if (!out) {
      console.error("n8n crm invalid response:", JSON.stringify(data).slice(0, 300));
      return res.status(502).json({ success: false, error: "Invalid CRM response" });
    }

    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json(out);
  } catch (error) {
    console.error("n8n crm request failed:", error.name, error.message);
    return res.status(502).json({ success: false, error: "Unable to reach CRM workflow" });
  }
}
