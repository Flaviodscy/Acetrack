// Zero-dependency Stripe Checkout Session creator for AceTrack Pro / Elite upgrades.
// Configure STRIPE_SECRET_KEY, STRIPE_PRO_PRICE_ID (and optional STRIPE_ELITE_PRICE_ID)
// in Vercel Project Settings -> Environment Variables.

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.method !== "POST") {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: "Method not allowed" }));
    return;
  }

  try {
    const body = await readJsonBody(req);
    const plan = body?.plan === "elite" ? "elite" : "pro";
    const userId = String(body?.userId || "").trim().slice(0, 128);
    const email = String(body?.email || "").trim().slice(0, 160);
    const origin = sanitizeOrigin(body?.origin || req.headers?.origin || "https://acetrack-skln.vercel.app");

    const secretKey = String(process.env.STRIPE_SECRET_KEY || "").trim();
    const priceId = String(
      plan === "elite"
        ? process.env.STRIPE_ELITE_PRICE_ID || process.env.STRIPE_PRO_PRICE_ID || ""
        : process.env.STRIPE_PRO_PRICE_ID || ""
    ).trim();

    if (!secretKey || !priceId) {
      res.statusCode = 200;
      res.end(
        JSON.stringify({
          configured: false,
          message:
            "Stripe billing is ready to activate: add STRIPE_SECRET_KEY and STRIPE_PRO_PRICE_ID in Vercel Environment Variables."
        })
      );
      return;
    }

    const form = new URLSearchParams();
    form.set("mode", "subscription");
    form.set("line_items[0][price]", priceId);
    form.set("line_items[0][quantity]", "1");
    form.set("success_url", `${origin}/profile?upgrade=success&plan=${plan}`);
    form.set("cancel_url", `${origin}/profile?upgrade=canceled`);
    if (userId) {
      form.set("client_reference_id", userId);
      form.set("metadata[userId]", userId);
      form.set("metadata[plan]", plan);
    }
    if (email && email.includes("@")) {
      form.set("customer_email", email);
    }

    const upstream = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secretKey}`,
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body: form.toString()
    });

    const data = await upstream.json();
    if (!upstream.ok || !data?.url) {
      res.statusCode = 200;
      res.end(
        JSON.stringify({
          configured: true,
          error: data?.error?.message || "Could not create Stripe Checkout session"
        })
      );
      return;
    }

    res.statusCode = 200;
    res.end(JSON.stringify({ configured: true, url: data.url, sessionId: data.id }));
  } catch (error) {
    res.statusCode = 200;
    res.end(
      JSON.stringify({
        configured: false,
        error: error instanceof Error ? error.message : "Checkout temporarily unavailable"
      })
    );
  }
}

function sanitizeOrigin(raw) {
  try {
    const parsed = new URL(String(raw));
    if (parsed.protocol === "https:" || parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1") {
      return parsed.origin;
    }
  } catch {
    // Fall through
  }
  return "https://acetrack-skln.vercel.app";
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") return JSON.parse(req.body || "{}");
  const raw = await new Promise((resolve) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 16_000) req.destroy();
    });
    req.on("end", () => resolve(body));
    req.on("error", () => resolve("{}"));
  });
  return JSON.parse(String(raw || "{}"));
}
