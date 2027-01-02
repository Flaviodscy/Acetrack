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

async function callOpenAiCompatible({ url, apiKey, model, systemPrompt, recent, timeoutMs = 4000 }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const upstream = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify({
        model,
        messages: [{ role: "system", content: systemPrompt }, ...recent],
        temperature: 0.6,
        max_tokens: 320,
        stream: false
      }),
      signal: controller.signal
    });
    if (!upstream.ok) return null;
    const data = await upstream.json();
    return data?.choices?.[0]?.message?.content?.trim() || null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function callGeminiFree({ apiKey, systemPrompt, recent, timeoutMs = 4000 }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const model = String(process.env.GEMINI_COACH_MODEL || "gemini-2.5-flash").trim();
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const contents = recent.length
      ? recent.map((m) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.content }]
        }))
      : [{ role: "user", parts: [{ text: "Give me a quick tactical tennis tip based on my stats." }] }];

    const upstream = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents,
        generationConfig: {
          temperature: 0.6,
          maxOutputTokens: 320
        }
      }),
      signal: controller.signal
    });
    if (!upstream.ok) return null;
    const data = await upstream.json();
    const parts = data?.candidates?.[0]?.content?.parts;
    if (!Array.isArray(parts)) return null;
    const text = parts
      .map((p) => (typeof p?.text === "string" ? p.text : ""))
      .join("")
      .trim();
    return text || null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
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

  // Server-only environment variables (never read VITE_* or EXPO_PUBLIC_* for secret keys)
  // Priority: 1) Groq (free Meta Llama 3.3 70B), 2) Google Gemini Flash (free tier), 3) NVIDIA Build
  const groqKey = String(process.env.GROQ_API_KEY || "").trim();
  const geminiKey = String(process.env.GEMINI_API_KEY || "").trim();
  const nvidiaKey = String(process.env.NVIDIA_API_KEY || "").trim();

  if (!groqKey && !geminiKey && !nvidiaKey) {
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
    const mascotName = String(parsed?.mascot?.name || "Ace").trim().slice(0, 24) || "Ace";
    const mascotDirective = String(parsed?.mascot?.personalityDirective || "")
      .trim()
      .slice(0, 260);
    const proBenchmark = String(parsed?.proBenchmark || "").trim().slice(0, 600);
    const systemPromptLines = [
      `You are ${mascotName}, the user's customizable AceTrack tennis mascot and AI Coach.`,
      mascotDirective || "Speak as a warm, concise, practical, encouraging tennis companion.",
      "Ground every statistic strictly in the player telemetry below. NEVER invent match scores, stats, or players.",
      "If the user asks for human support, wants to contact the app owner/admin, or wants to report a bug/feature idea, let them know they can tap 'Message Admin Support' right below to message the admin directly.",
      "Reply in the same language the player wrote in (Portuguese or English).",
      "Keep replies to 2–4 crisp sentences or short bullets.",
      "",
      "PLAYER TELEMETRY:",
      String(parsed?.telemetry || "No saved matches yet.").slice(0, 4000)
    ];
    if (proBenchmark) {
      systemPromptLines.push(
        "",
        "CACHED PRO BENCHMARK (fun reference only — when relevant, you may cite 1 concrete comparison, never invent other pro numbers):",
        proBenchmark
      );
    }
    const systemPrompt = systemPromptLines.join("\n");

    let reply = null;
    let provider = "";

    // 1. Groq (recommended free tier — fast Meta Llama 3.3 70B)
    if (!reply && groqKey) {
      reply = await callOpenAiCompatible({
        url: "https://api.groq.com/openai/v1/chat/completions",
        apiKey: groqKey,
        model: String(process.env.GROQ_COACH_MODEL || "llama-3.3-70b-versatile").trim(),
        systemPrompt,
        recent
      });
      if (reply) provider = "groq";
    }

    // 2. Google Gemini Flash (generous free tier)
    if (!reply && geminiKey) {
      reply = await callGeminiFree({
        apiKey: geminiKey,
        systemPrompt,
        recent
      });
      if (reply) provider = "gemini";
    }

    // 3. NVIDIA Build (prototyping fallback)
    if (!reply && nvidiaKey) {
      reply = await callOpenAiCompatible({
        url: "https://integrate.api.nvidia.com/v1/chat/completions",
        apiKey: nvidiaKey,
        model: "meta/llama-3.1-8b-instruct",
        systemPrompt,
        recent
      });
      if (reply) provider = "nvidia";
    }

    if (!reply) {
      res.statusCode = 200;
      res.end(JSON.stringify({ fallback: true }));
      return;
    }

    res.statusCode = 200;
    res.end(JSON.stringify({ reply, provider }));
  } catch {
    res.statusCode = 200;
    res.end(JSON.stringify({ fallback: true }));
  }
}
