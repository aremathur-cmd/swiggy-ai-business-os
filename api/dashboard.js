
export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({
      success: false,
      error: "Method not allowed"
    });
  }

  // Demo endpoint only: protect with user authentication
  // and restaurant-level authorization before real data.
  const url = process.env.N8N_ANALYTICS_WEBHOOK_URL;
  const secret = process.env.N8N_ANALYTICS_SECRET || process.env.N8N_WEBHOOK_SECRET;

  if (!url || !secret) {
    return res.status(503).json({
      success: false,
      error: "Analytics integration not configured"
    });
  }

  try {
    const response = await fetch(url, {
      method: "GET",
      headers: {
        "X-Swiggy-API-Key": secret,
        "Accept": "application/json"
      },
      signal: AbortSignal.timeout(15000)
    });

    if (!response.ok) {
      console.error("n8n analytics HTTP error:", response.status, (await response.text()).slice(0, 300));
      return res.status(502).json({
        success: false,
        error: "Analytics service unavailable"
      });
    }

    const data = await response.json();

    if (
      data.success !== true ||
      data.dataSource !== "demo" ||
      !Number.isFinite(data.grossSales) ||
      !Number.isFinite(data.totalOrders) ||
      !Array.isArray(data.salesTrend)
    ) {
      return res.status(502).json({
        success: false,
        error: "Invalid analytics response"
      });
    }

    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json(data);

  } catch (error) {
    console.error("n8n analytics request failed:", error.name, error.message);
    return res.status(502).json({
      success: false,
      error: "Unable to reach analytics workflow"
    });
  }
}
