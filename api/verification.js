export const config = { maxDuration: 60 };

// Phase 11: AI Partner Verification. One n8n webhook, three actions:
//   list   - applications and their verification reports (VERIFICATIONS sheet)
//   submit - application + up to 5 document images. n8n answers at once ("Verifying"),
//            then runs Bright Data (listing) + OpenAI Vision (extraction) + the rules engine.
//            Images are passed through only; they are never stored.
//   decide - approve | escalate | corrections (human decision). Approval adds the partner to
//            RESTAURANT_PARTNERS and this route then runs the Phase 9 HubSpot sync.
const ACTIONS = ["list", "submit", "decide"];
const DOCS = ["fssai", "registration", "gst", "bank", "address"];
const MAX_DOC = 1_500_000;   // chars of data URL per document (~1.1 MB image)
const MAX_TOTAL = 4_000_000; // keep under Vercel's 4.5 MB request limit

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
  if (action === "decide") {
    const applicationId = text(b.applicationId, 20);
    if (!/^APP-\d{8}-[0-9A-Z]{4}$/.test(applicationId)) return { error: "Valid applicationId is required" };
    if (!["approve", "escalate", "corrections"].includes(b.decision)) return { error: "Decision must be approve, escalate or corrections" };
    const note = text(b.note, 400);
    if (b.decision !== "approve" && !note) return { error: "Please add a note explaining what is needed" };
    return { action, applicationId, decision: b.decision, note };
  }
  const a = b.app && typeof b.app === "object" ? b.app : {};
  const app = {
    restaurantName: text(a.restaurantName, 80), legalName: text(a.legalName, 120), ownerName: text(a.ownerName, 80),
    ownerEmail: text(a.ownerEmail, 120), ownerPhone: text(a.ownerPhone, 20), city: text(a.city, 40),
    address: text(a.address, 240), pincode: text(a.pincode, 6), website: url(a.website), cuisine: text(a.cuisine, 60),
    gstApplicable: a.gstApplicable !== false
  };
  const missing = ["restaurantName", "legalName", "ownerName", "ownerEmail", "ownerPhone", "city", "address"].filter(k => !app[k]);
  if (missing.length) return { error: "Missing required fields: " + missing.join(", ") };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(app.ownerEmail)) return { error: "Owner email is not valid" };
  if (app.pincode && !/^[1-9]\d{5}$/.test(app.pincode)) return { error: "PIN code must be 6 digits" };
  const docs = {};
  let total = 0;
  const d = b.docs && typeof b.docs === "object" ? b.docs : {};
  for (const k of DOCS) {
    const v = d[k];
    if (v === undefined || v === null || v === "") continue;
    if (typeof v !== "string" || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v)) return { error: "Document '" + k + "' must be a JPEG, PNG or WebP image" };
    if (v.length > MAX_DOC) return { error: "Document '" + k + "' is too large" };
    total += v.length;
    docs[k] = v;
  }
  if (total > MAX_TOTAL) return { error: "Documents are too large in total; use smaller photos" };
  return { action, app, docs };
}

const check = c => ({
  key: str(c.key, 20), label: str(c.label, 60), weight: num(c.weight) || 0, score: num(c.score) || 0,
  status: ["pass", "warn", "fail", "n/a"].includes(c.status) ? c.status : "warn", evidence: str(c.evidence, 500), method: str(c.method, 120)
});

function report(r) {
  if (!r || typeof r !== "object" || !Array.isArray(r.checks)) return null;
  const L = r.listing && typeof r.listing === "object" ? r.listing : null;
  return {
    generatedAt: str(r.generatedAt, 40),
    checks: r.checks.slice(0, 10).map(check),
    overrides: Array.isArray(r.overrides) ? r.overrides.slice(0, 6).map(x => str(x, 160)) : [],
    issues: Array.isArray(r.issues) ? r.issues.slice(0, 8).map(x => str(x, 200)) : [],
    listing: L ? { name: str(L.name, 120), address: str(L.address, 200), rating: num(L.rating), reviews: num(L.reviews), mapsUrl: url(L.mapsUrl), category: str(L.category, 120) } : null
  };
}

function shape(d) {
  if (!d || typeof d !== "object" || d.action !== "done" || typeof d.success !== "boolean") return null;
  return {
    success: d.success,
    op: str(d.op, 20),
    message: str(d.message, 200),
    errors: Array.isArray(d.errors) ? d.errors.slice(0, 5).map(e => str(e, 240)) : [],
    applicationId: str(d.applicationId || d.target, 20),
    status: str(d.status, 30),
    approved: d.approved === true,
    restaurantId: str(d.restaurantId, 30),
    applications: Array.isArray(d.applications) ? d.applications.slice(0, 100).map(a => ({
      id: str(a.id, 20), submittedAt: str(a.submittedAt, 40), restaurantName: str(a.restaurantName, 80), legalName: str(a.legalName, 120),
      ownerName: str(a.ownerName, 80), ownerEmail: str(a.ownerEmail, 120), city: str(a.city, 40), address: str(a.address, 240),
      website: url(a.website), status: str(a.status, 30), score: num(a.score), readiness: str(a.readiness, 20),
      overrides: Array.isArray(a.overrides) ? a.overrides.slice(0, 6).map(x => str(x, 160)) : [],
      decisionNote: str(a.decisionNote, 400), decidedAt: str(a.decidedAt, 40), restaurantId: str(a.restaurantId, 30), report: report(a.report)
    })) : null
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
  const target = n8nUrl("swiggy-verification", "N8N_VERIFICATION_WEBHOOK_URL");
  const secret = process.env.N8N_WEBHOOK_SECRET;
  if (!target || !secret) return res.status(503).json({ success: false, error: "Verification integration not configured" });

  const b = req.body && typeof req.body === "object" ? req.body : {};
  const action = ACTIONS.includes(b.action) ? b.action : "list";
  const payload = buildPayload(action, b);
  if (payload.error) return res.status(400).json({ success: false, error: payload.error });

  const started = Date.now();
  let out;
  try {
    out = shape(await post(target, secret, payload, action === "decide" ? 40000 : 30000));
  } catch (e) {
    console.error("n8n verification failed:", action, e.name, e.message, e.detail || "");
    return res.status(502).json({ success: false, error: e.name === "TimeoutError" ? "Verification workflow timed out" : "Verification service unavailable" });
  }
  if (!out) return res.status(502).json({ success: false, error: "Invalid verification response" });

  // Approved -> push to HubSpot through the Phase 9 sync (create-once, so safe to repeat).
  if (out.approved) {
    const crmUrl = n8nUrl("swiggy-crm", "N8N_CRM_WEBHOOK_URL");
    const left = 57000 - (Date.now() - started);
    if (crmUrl && left > 15000) {
      try {
        const c = await post(crmUrl, secret, { action: "sync" }, left - 2000);
        const partner = c && Array.isArray(c.partners) ? c.partners.find(p => p.restaurantId === out.restaurantId) : null;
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
