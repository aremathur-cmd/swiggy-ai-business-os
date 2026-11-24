export const config = { maxDuration: 60 };

// AI Marketing Studio (Phase 7). One n8n webhook, four actions:
//   generate  - campaign draft from a brief (saved to MARKETING_CAMPAIGNS + CONTENT_CALENDAR)
//   recommend - 3 data-driven campaign ideas from SALES + MENU
//   list      - campaign library
//   approve   - set a campaign's status (approve | reject | draft)
const OPTIONS = {
  objective: ["Increase orders", "Promote a menu item", "Win back customers", "Boost weekday sales", "Festival campaign", "Increase average order value"],
  channel: ["Instagram", "Facebook", "WhatsApp", "Swiggy in-app"],
  language: ["English", "Hindi", "Hinglish"]
};
const ACTIONS = ["generate", "recommend", "list", "approve"];

function webhookUrl() {
  if (process.env.N8N_MARKETING_WEBHOOK_URL) return process.env.N8N_MARKETING_WEBHOOK_URL;
  // Same n8n instance as the other phases; path is fixed in the Phase 7 workflow.
  const base = process.env.N8N_INSIGHTS_WEBHOOK_URL || process.env.N8N_CHAT_WEBHOOK_URL;
  try { return base ? new URL("/webhook/swiggy-marketing", base).toString() : null; } catch { return null; }
}

const text = (v, max) => (typeof v === "string" ? v.replace(/[\r\n<>{}]/g, " ").trim().slice(0, max) : "");

function buildPayload(action, b) {
  if (action === "recommend" || action === "list") return { action };
  if (action === "approve") {
    const campaignId = text(b.campaignId, 48);
    const decision = ["approve", "reject", "draft"].includes(b.decision) ? b.decision : null;
    if (!/^CMP-[0-9A-Z-]{8,40}$/.test(campaignId) || !decision) return { error: "Valid campaignId and decision are required" };
    return { action, campaignId, decision };
  }
  const brief = {
    action: "generate",
    restaurant: text(b.restaurant, 80) || "Sample Biryani Kitchen",
    objective: OPTIONS.objective.includes(b.objective) ? b.objective : "Increase orders",
    festival: text(b.festival, 40),
    channel: OPTIONS.channel.includes(b.channel) ? b.channel : "Instagram",
    menuItem: text(b.menuItem, 60),
    audience: text(b.audience, 80),
    offer: text(b.offer, 60),
    language: OPTIONS.language.includes(b.language) ? b.language : "English",
    durationDays: Math.min(14, Math.max(3, Math.round(Number(b.durationDays) || 7))),
    dailyBudget: Math.max(0, Math.round(Number(b.dailyBudget) || 0))
  };
  if (!brief.menuItem || !brief.audience || !brief.offer) return { error: "Menu item, audience and offer are required" };
  return brief;
}

function validate(action, d) {
  if (!d || d.success !== true) return false;
  const isStr = v => typeof v === "string";
  if (action === "generate") {
    const c = d.campaign;
    return d.dataSource === "demo" && c && isStr(c.headline) && c.headline.trim() && isStr(c.caption) && c.caption.trim() &&
      Array.isArray(c.calendar) && c.strategy && typeof c.strategy === "object";
  }
  if (action === "recommend") return Array.isArray(d.recommendations) && d.recommendations.length > 0;
  if (action === "list") return Array.isArray(d.campaigns);
  if (action === "approve") return isStr(d.campaignId) && isStr(d.status);
  return false;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ success: false, error: "Method not allowed" });
  }

  const url = webhookUrl();
  const secret = process.env.N8N_MARKETING_SECRET || process.env.N8N_WEBHOOK_SECRET;
  if (!url || !secret) {
    return res.status(503).json({ success: false, error: "Marketing integration not configured" });
  }

  const b = req.body && typeof req.body === "object" ? req.body : {};
  const action = ACTIONS.includes(b.action) ? b.action : "generate";
  const payload = buildPayload(action, b);
  if (payload.error) return res.status(400).json({ success: false, error: payload.error });

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "X-Swiggy-API-Key": secret, "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(action === "generate" ? 55000 : 40000)
    });

    if (!response.ok) {
      console.error("n8n marketing HTTP error:", action, response.status, (await response.text()).slice(0, 300));
      return res.status(502).json({ success: false, error: "Marketing service unavailable" });
    }

    let data = await response.json();
    if (typeof data === "string") { try { data = JSON.parse(data); } catch { data = null; } }

    if (!validate(action, data)) {
      console.error("n8n marketing invalid response:", action, JSON.stringify(data).slice(0, 300));
      return res.status(502).json({ success: false, error: (data && data.error) || "Invalid marketing response" });
    }

    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json(data);
  } catch (error) {
    console.error("n8n marketing request failed:", action, error.name, error.message);
    return res.status(502).json({ success: false, error: "Unable to reach marketing workflow" });
  }
}
