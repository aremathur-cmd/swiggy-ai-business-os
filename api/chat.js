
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

    if (!response.ok) {
      console.error(
        "n8n HTTP error:",
        response.status,
        await response.text()
      );

      return res.status(502).json({
        error: "Automation service unavailable"
      });
    }

    // n8n may return an object or a JSON string (if the response body was stringified)
    let data = await response.json().catch(() => ({}));
    if (typeof data === "string") {
      try { data = JSON.parse(data); } catch { data = { reply: data }; }
    }

    if (!data || typeof data.reply !== "string" || !data.reply.trim()) {
      console.error("n8n returned no reply:", JSON.stringify(data).slice(0, 300));
      return res.status(502).json({ error: "AI returned an empty reply" });
    }

    return res.status(200).json({
      success: true,
      reply: data.reply,
      mode: data.mode || "demo"
    });

  } catch (error) {
    console.error(
      "n8n request failed:",
      error.name,
      error.message
    );

    return res.status(502).json({
      error: "Unable to reach AI workflow"
    });
  }
}
