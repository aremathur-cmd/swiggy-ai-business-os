 export const config = { maxDuration: 60 };

// Gemini ad image: POST {menuItem, channel, style}, n8n (Phase 6b, Kling Image 4.0) returns a link to the food photo (no text).
const CHANNELS = ["Instagram", "Facebook", "WhatsApp", "Swiggy in-app"];
const STYLES = ["vibrant", "premium", "homestyle"];

function webhookUrl() {
  if (process.env.N8N_AD_IMAGE_WEBHOOK_URL) return process.env.N8N_AD_IMAGE_WEBHOOK_URL;
  const base = process.env.N8N_INSIGHTS_WEBHOOK_URL || process.env.N8N_CHAT_WEBHOOK_URL;
  try { return base ? new URL("/webhook/swiggy-ad-image", base).toString() : null; } catch { return null; }
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ success: false, error: "Method not allowed" });
  }
  const url = webhookUrl();
  const secret = process.env.N8N_MARKETING_SECRET || process.env.N8N_WEBHOOK_SECRET;
  if (!url || !secret) return res.status(503).json({ success: false, error: "Image integration not configured" });

  const b = req.body && typeof req.body === "object" ? req.body : {};
  const menuItem = typeof b.menuItem === "string" ? b.menuItem.replace(/[\r\n<>{}]/g, " ").trim().slice(0, 60) : "";
  if (!menuItem) return res.status(400).json({ success: false, error: "Menu item is required" });
  // Async mode: the first call starts a Kling task and returns its id; later calls pass taskId to check status.
  // Kling Image 4.0 can take 60-100 s, longer than one serverless request, so the browser polls instead.
  const taskId = typeof b.taskId === "string" && /^\d{1,30}$/.test(b.taskId) ? b.taskId : "";
  const payload = {
    menuItem,
    channel: CHANNELS.includes(b.channel) ? b.channel : "Instagram",
    style: STYLES.includes(b.style) ? b.style : "vibrant",
    mode: "async",
    ...(taskId ? { taskId } : {})
  };

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "X-Swiggy-API-Key": secret, "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(25000)
    });
    if (!response.ok) {
      console.error("n8n ad-image HTTP error:", response.status, (await response.text()).slice(0, 300));
      return res.status(502).json({ success: false, error: "Image service unavailable" });
    }
    const data = await response.json();
    res.setHeader("Cache-Control", "no-store");
    if (data && data.success === true && data.status === "processing" && /^\d{1,30}$/.test(String(data.taskId || ""))) {
      return res.status(202).json({ success: true, status: "processing", taskId: String(data.taskId) });
    }
    let host = "";
    try { host = new URL(data && data.imageUrl).hostname; } catch { host = ""; }
    if (!data || data.success !== true || !/(^|\.)klingai\.com$/.test(host) || !/^https:/.test(data.imageUrl)) {
      console.error("n8n ad-image invalid response:", JSON.stringify(data).slice(0, 200));
      return res.status(502).json({ success: false, error: (data && data.error) || "Invalid image response" });
    }
    return res.status(200).json({
      success: true,
      status: "succeeded",
      model: data.model,
      aspect: data.aspect,
      generatedAt: data.generatedAt,
      imageUrl: data.imageUrl
    });
  } catch (error) {
    console.error("n8n ad-image request failed:", error.name, error.message);
    return res.status(502).json({ success: false, error: "Unable to reach image workflow" });
  }
}
