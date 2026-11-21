 
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Method not allowed"
    });
  }

  const message = req.body?.message;

  if (
    typeof message !== "string" ||
    !message.trim() ||
    message.length > 2000
  ) {
    return res.status(400).json({
      error: "Invalid message"
    });
  }

  const url = process.env.N8N_CHAT_WEBHOOK_URL;
  const apiKey = process.env.N8N_WEBHOOK_SECRET;

  if (!url || !apiKey) {
    return res.status(503).json({
      error: "Chat integration not configured"
    });
  }

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Swiggy-API-Key": apiKey
      },
      body: JSON.stringify({
        message: message.trim(),
        restaurant_id: "DEMO-1024",
        source: "swiggy-ai-business-os"
      }),
      signal: AbortSignal.timeout(15000)
    });

    const contentType =
      response.headers.get("content-type") || "";

    const rawResponse = await response.text();

    console.log("n8n HTTP status:", response.status);
    console.log("n8n Content-Type:", contentType);
    console.log("n8n Response length:", rawResponse.length);

    if (!response.ok) {
      console.error("n8n upstream HTTP error:", response.status);

      return res.status(502).json({
        error: "Automation service unavailable",
        upstreamStatus: response.status
      });
    }

    let data;

    try {
      data = JSON.parse(rawResponse);
    } catch {
      console.error("n8n returned invalid JSON");

      return res.status(502).json({
        error: "Invalid JSON response from n8n"
      });
    }

    if (
      !data ||
      typeof data !== "object" ||
      typeof data.reply !== "string"
    ) {
      return res.status(502).json({
        error: "Unexpected n8n response format"
      });
    }

    return res.status(200).json({
      success: true,
      reply: data.reply,
      mode: data.mode || "demo"
    });

  } catch (error) {
    console.error("n8n request failed:", error.name, error.message);

    return res.status(502).json({
      error: "Unable to reach AI workflow"
    });
  }
}
