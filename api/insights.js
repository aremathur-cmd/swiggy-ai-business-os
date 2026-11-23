export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ success: false, error: "Method not allowed" });
  }

  // Demo endpoint only: protect with user authentication
  // and restaurant-level authorization before real data.
  const url = process.env.N8N_INSIGHTS_WEBHOOK_URL;
  const secret = process.env.N8N_INSIGHTS_SECRET || process.env.N8N_WEBHOOK_SECRET;

  if (!url || !secret) {
    return res.status(503).json({ success: false, error: "Insights integration not configured" });
  }

  try {
    const response = await fetch(url, {
      method: "GET",
      headers: { "X-Swiggy-API-Key": secret, "Accept": "application/json" },
      // AI generation takes ~5-10 s
      signal: AbortSignal.timeout(30000)
    });

    if (!response.ok) {
      console.error("n8n insights HTTP error:", response.status, (await response.text()).slice(0, 300));
      return res.status(502).json({ success: false, error: "Insights service unavailable" });
    }

    let data = await response.json();
    if (typeof data === "string") {
      try { data = JSON.parse(data); } catch { data = null; }
    }

    const ins = data && data.insights;
    const isStr = v => typeof v === "string";
    if (
      !data || data.success !== true || data.dataSource !== "demo" || !ins ||
      !isStr(ins.summary) || !ins.summary.trim() ||
      !isStr(ins.salesInsights) || !isStr(ins.operationalInsights) || !isStr(ins.risks) ||
      !Array.isArray(ins.recommendations) || !ins.recommendations.every(isStr)
    ) {
      console.error("n8n insights invalid response:", JSON.stringify(data).slice(0, 300));
      return res.status(502).json({ success: false, error: "Invalid insights response" });
    }

    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({
      success: true,
      dataSource: "demo",
      date: data.date,
      generatedAt: data.generatedAt,
      insights: {
        summary: ins.summary,
        salesInsights: ins.salesInsights,
        operationalInsights: ins.operationalInsights,
        recommendations: ins.recommendations.slice(0, 3),
        risks: ins.risks
      }
    });
  } catch (error) {
    console.error("n8n insights request failed:", error.name, error.message);
    return res.status(502).json({ success: false, error: "Unable to reach insights workflow" });
  }
}
