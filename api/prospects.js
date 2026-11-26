export const config = { maxDuration: 60 };

// Phase 10: AI Partner Acquisition Studio. One n8n webhook, four actions:
//   list     - prospects from the PROSPECTS sheet
//   discover - Bright Data (Google Maps) search + OpenAI qualification (max 10 per search)
//   enrich   - Hunter.io owner lookup (by website domain) for one prospect
//   decide   - approve / reject. Approved prospects are added to RESTAURANT_PARTNERS
//              and this route then runs the Phase 9 CRM sync so they reach HubSpot.
const ACTIONS = ["list", "discover", "enrich", "decide"];
const CATEGORIES = ["restaurant", "cloud kitchen", "cafe", "bakery", "sweet shop", "quick service restaurant", "dhaba"];

function n8nUrl(path, override) {
  if (process.env[override]) return process.env[override];
  const base = process.env.N8N_INSIGHTS_WEBHOOK_URL || process.env.N8N_CHAT_WEBHOOK_URL;
  try { return base ? new URL("/webhook/" + path, base).toString() : null; } catch { return null; }
}

const text = (v, max) => (typeof v === "string" ? v.replace(/[\r\n<>{}]/g, " ").trim().slice(0, max) : "");
const str = (v, max = 160) => (typeof v === "string" ? v.slice(0, max) : "");
const num = v => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const url = v => (typeof v === "string" && /^https?:\/\/[^\s"'<>]+$/i.test(v) ? v.slice(0, 300) : "");

function buildPayload(action, b) {
  if (action === "list") return { action };
  if (action === "discover") {
    const city = text(b.city, 40);
    if (!city) return { error: "City is required" };
    const category = CATEGORIES.includes(b.category) ? b.category : "restaurant";
    return { action, city, cuisine: text(b.cuisine, 40), category };
  }
  const prospectId = text(b.prospectId, 20);
  if (!/^PR-[0-9A-Z]{3,12}$/.test(prospectId)) return { error: "Valid prospectId is required" };
  if (action === "enrich") return { action, prospectId };
  if (!["approve", "reject"].includes(b.decision)) return { error: "Decision must be approve or reject" };
  return { action, prospectId, decision: b.decision };
}

function shape(d) {
  if (!d || typeof d !== "object" || d.action !== "done" || typeof d.success !== "boolean" || !Array.isArray(d.prospects)) return null;
  return {
    success: d.success,
    op: str(d.op, 20),
    message: str(d.message, 200),
    errors: Array.isArray(d.errors) ? d.errors.slice(0, 5).map(e => str(e, 240)) : [],
    newCount: num(d.newCount) || 0,
    approved: d.approved === true,
    target: str(d.target, 20),
    prospects: d.prospects.slice(0, 200).map(p => ({
      id: str(p.id, 20), name: str(p.name, 120), category: str(p.category, 120), city: str(p.city, 60), address: str(p.address, 200),
      phone: str(p.phone, 40), website: url(p.website), rating: num(p.rating), reviews: num(p.reviews), priceLevel: str(p.priceLevel, 20),
      mapsUrl: url(p.mapsUrl), search: str(p.search, 120), discoveredAt: str(p.discoveredAt, 40), score: num(p.score), tier: str(p.tier, 2),
      reason: str(p.reason, 300), ownerName: str(p.ownerName, 100), ownerTitle: str(p.ownerTitle, 100), ownerEmail: str(p.ownerEmail, 120),
      ownerLinkedIn: url(p.ownerLinkedIn), enrichment: str(p.enrichment, 140), status: str(p.status, 20), restaurantId: str(p.restaurantId, 20),
      isNew: p.isNew === true
    }))
  };
}

async function post(target, secret, body, ms) {
  const r = await fetch(target, {
    method: "POST",
    headers: { "X-Swiggy-API-Key": secret, "Content-Type": "application/json", "Accept": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(ms)
  });
  if (!r.ok) throw Object.assign(new Error("HTTP " + r.status), { status: r.status, detail: (await r.text()).slice(0, 300) });
  let d = await r.json();
  if (typeof d === "string") { try { d = JSON.parse(d); } catch { d = null; } }
  return d;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ success: false, error: "Method not allowed" });
  }
  const target = n8nUrl("swiggy-prospects", "N8N_PROSPECTS_WEBHOOK_URL");
  const secret = process.env.N8N_WEBHOOK_SECRET;
  if (!target || !secret) return res.status(503).json({ success: false, error: "Acquisition integration not configured" });

  const b = req.body && typeof req.body === "object" ? req.body : {};
  const action = ACTIONS.includes(b.action) ? b.action : "list";
  const payload = buildPayload(action, b);
  if (payload.error) return res.status(400).json({ success: false, error: payload.error });

  const started = Date.now();
  let out;
  try {
    out = shape(await post(target, secret, payload, action === "list" ? 30000 : 55000));
  } catch (e) {
    console.error("n8n prospects failed:", action, e.name, e.message, e.detail || "");
    return res.status(502).json({ success: false, error: e.name === "TimeoutError" ? "Acquisition workflow timed out" : "Acquisition service unavailable" });
  }
  if (!out) return res.status(502).json({ success: false, error: "Invalid acquisition response" });

  // Approved -> push to HubSpot through the Phase 9 sync (create-once, so safe to repeat).
  if (out.approved) {
    const crmUrl = n8nUrl("swiggy-crm", "N8N_CRM_WEBHOOK_URL");
    const left = 57000 - (Date.now() - started);
    if (crmUrl && left > 15000) {
      try {
        const c = await post(crmUrl, secret, { action: "sync" }, left - 2000);
        const restaurantId = (out.prospects.find(p => p.id === out.target) || {}).restaurantId;
        const partner = c && Array.isArray(c.partners) ? c.partners.find(p => p.restaurantId === restaurantId) : null;
        out.crm = {
          synced: !!(partner && partner.companyId),
          companyUrl: partner && /^https:\/\/app\.hubspot\.com\//.test(partner.companyUrl || "") ? partner.companyUrl : "",
          dealUrl: partner && /^https:\/\/app\.hubspot\.com\//.test(partner.dealUrl || "") ? partner.dealUrl : "",
          errors: c && Array.isArray(c.errors) ? c.errors.slice(0, 3).map(e => str(e, 200)) : []
        };
      } catch (e) {
        console.error("crm sync after approval failed:", e.name, e.message);
        out.crm = { synced: false, companyUrl: "", dealUrl: "", errors: ["HubSpot sync did not finish; use Sync to HubSpot on the Partner CRM page."] };
      }
    } else {
      out.crm = { synced: false, companyUrl: "", dealUrl: "", errors: ["Use Sync to HubSpot on the Partner CRM page to finish."] };
    }
  }

  res.setHeader("Cache-Control", "no-store");
  return res.status(200).json(out);
}
