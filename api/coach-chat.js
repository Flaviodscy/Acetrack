const RATE_WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_IP = 30;

function checkCoachRateLimit(req) {
  if (!globalThis.__acetrackCoachRates) {
    globalThis.__acetrackCoachRates = new Map();
  }
  const store = globalThis.__acetrackCoachRates;
  const ip =
    (req.headers?.["x-forwarded-for"] || "").toString().split(",")[0].trim() ||
    req.socket?.remoteAddress ||
    "unknown";
  const now = Date.now();
  const entry = store.get(ip);
  if (!entry || now - entry.windowStart > RATE_WINDOW_MS) {
    store.set(ip, { windowStart: now, count: 1 });
    return true;
  }
  if (entry.count >= MAX_REQUESTS_PER_IP) return false;
  entry.count += 1;
  return true;
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.method !== "POST") {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: "Method not allowed" }));
    return;
  }

  if (!checkCoachRateLimit(req)) {
    res.statusCode = 429;
    res.end(JSON.stringify({ fallback: true, error: "Rate limit exceeded" }));
    return;
  }

  // Server-only environment variable (never read VITE_* or EXPO_PUBLIC_* for secret keys)
  const apiKey = String(process.env.NVIDIA_API_KEY || "").trim();

  if (!apiKey) {
    res.statusCode = 200;
    res.end(JSON.stringify({ fallback: true }));
    return;
  }

  try {
    let parsed = req.body;
    if (typeof parsed === "string") {
      parsed = JSON.parse(parsed || "{}");
    } else if (!parsed || typeof parsed !== "object") {
      const raw = await new Promise((resolve) => {
        let body = "";
        req.on("data", (chunk) => {
          body += chunk;
          if (body.length > 64_000) req.destroy();
        });
        req.on("end", () => resolve(body));
        req.on("error", () => resolve("{}"));
      });
      parsed = JSON.parse(String(raw || "{}"));
    }

    const recent = Array.isArray(parsed?.messages)
      ? parsed.messages
          .slice(-10)
          .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
          .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }))
      : [];
    const systemPrompt = [
      "You are AceTrack AI Coach, a concise, practical, encouraging tennis companion.",
      "Ground every statistic strictly in the player telemetry below. NEVER invent match scores, stats, or players.",
      "Keep replies to 2–4 crisp sentences or short bullets.",
      "",
      "PLAYER TELEMETRY:",
      String(parsed?.telemetry || "No saved matches yet.").slice(0, 4000)
    ].join("\n");

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const upstream = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify({
        model: "meta/llama-3.1-8b-instruct",
        messages: [{ role: "system", content: systemPrompt }, ...recent],
        temperature: 0.6,
        max_tokens: 320,
        stream: false
      }),
      signal: controller.signal
    }).finally(() => clearTimeout(timer));

    if (!upstream.ok) {
      res.statusCode = 200;
      res.end(JSON.stringify({ fallback: true }));
      return;
    }

    const data = await upstream.json();
    const reply = data?.choices?.[0]?.message?.content?.trim();
    if (!reply) {
      res.statusCode = 200;
      res.end(JSON.stringify({ fallback: true }));
      return;
    }

    res.statusCode = 200;
    res.end(JSON.stringify({ reply }));
  } catch {
    res.statusCode = 200;
    res.end(JSON.stringify({ fallback: true }));
  }
}
