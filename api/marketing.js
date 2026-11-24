export const config = { maxDuration: 60 };

// AI Marketing Studio: POST a campaign brief, n8n (Phase 6) returns a campaign draft.
const OPTIONS = {
  objective: ["Increase orders", "Promote a new menu item", "Improve repeat orders", "Boost weekday lunch orders", "Increase average order value"],
  channel: ["Instagram", "Facebook", "WhatsApp", "Swiggy in-app"],
  language: ["English", "Hindi", "Hinglish"]
};

function webhookUrl() {
  if (process.env.N8N_MARKETING_WEBHOOK_URL) return process.env.N8N_MARKETING_WEBHOOK_URL;
  // Same n8n instance as the other phases; path is fixed in the Phase 6 workflow.
  const base = process.env.N8N_INSIGHTS_WEBHOOK_URL || process.env.N8N_CHAT_WEBHOOK_URL;
  try { return base ? new URL("/webhook/swiggy-marketing", base).toString() : null; } catch { return null; }
}

const text = (v, max) => (typeof v === "string" ? v.replace(/[\r\n<>{}]/g, " ").trim().slice(0, max) : "");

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
  const brief = {
    restaurant: text(b.restaurant, 80) || "Sample Biryani Kitchen",
    objective: OPTIONS.objective.includes(b.objective) ? b.objective : "Increase orders",
    channel: OPTIONS.channel.includes(b.channel) ? b.channel : "Instagram",
    menuItem: text(b.menuItem, 60),
    audience: text(b.audience, 80),
    offer: text(b.offer, 60),
    language: OPTIONS.language.includes(b.language) ? b.language : "English",
    durationDays: Math.min(14, Math.max(3, Math.round(Number(b.durationDays) || 7)))
  };
  if (!brief.menuItem || !brief.audience || !brief.offer) {
    return res.status(400).json({ success: false, error: "Menu item, audience and offer are required" });
  }

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "X-Swiggy-API-Key": secret, "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify(brief),
      signal: AbortSignal.timeout(45000)
    });

    if (!response.ok) {
      console.error("n8n marketing HTTP error:", response.status, (await response.text()).slice(0, 300));
      return res.status(502).json({ success: false, error: "Marketing service unavailable" });
    }

    let data = await response.json();
    if (typeof data === "string") { try { data = JSON.parse(data); } catch { data = null; } }

    const c = data && data.campaign;
    const isStr = v => typeof v === "string";
    if (!data || data.success !== true || data.dataSource !== "demo" || !c ||
        !isStr(c.headline) || !c.headline.trim() || !isStr(c.caption) || !c.caption.trim() ||
        !Array.isArray(c.calendar) || !c.strategy || typeof c.strategy !== "object") {
      console.error("n8n marketing invalid response:", JSON.stringify(data).slice(0, 300));
      return res.status(502).json({ success: false, error: (data && data.error) || "Invalid campaign response" });
    }

    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({
      success: true,
      dataSource: "demo",
      status: "draft",
      generatedAt: data.generatedAt,
      brief: data.brief,
      facts: data.facts,
      campaign: c
    });
  } catch (error) {
    console.error("n8n marketing request failed:", error.name, error.message);
    return res.status(502).json({ success: false, error: "Unable to reach marketing workflow" });
  }
}
