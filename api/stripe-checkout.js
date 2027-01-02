// Zero-dependency Stripe Checkout Session creator for AceTrack Pro / Elite upgrades.
// Configure STRIPE_SECRET_KEY, STRIPE_PRO_PRICE_ID (and optional STRIPE_ELITE_PRICE_ID)
// in Vercel Project Settings -> Environment Variables.

const PRODUCTION_ORIGIN = "https://acetrack-skln.vercel.app";
const ALLOWED_ORIGINS = new Set([
  "https://acetrack-skln.vercel.app",
  "https://acetrack-flavio.firebaseapp.com",
  "https://acetrack-flavio.web.app"
]);
const DEV_ORIGINS = new Set([
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:4173",
  "http://127.0.0.1:4173"
]);

const RATE_WINDOW_MS = 5 * 60 * 1000;
const MAX_CHECKOUTS_PER_IP = 10;

function checkCheckoutRateLimit(req) {
  if (!globalThis.__acetrackCheckoutRates) {
    globalThis.__acetrackCheckoutRates = new Map();
  }
  const store = globalThis.__acetrackCheckoutRates;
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
  if (entry.count >= MAX_CHECKOUTS_PER_IP) return false;
  entry.count += 1;
  return true;
}

// Returns the verified Firebase user, or null. Fails CLOSED: without a server-side
// Firebase Web API key the token cannot be verified, so checkout is refused.
async function verifyFirebaseIdToken(req) {
  const webApiKey = String(
    process.env.FIREBASE_WEB_API_KEY || process.env.VITE_FIREBASE_API_KEY || ""
  ).trim();
  const authHeader = String(req.headers?.authorization || "");
  const idToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";

  if (!webApiKey || !idToken) {
    return { verified: false, missingKey: !webApiKey };
  }

  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(webApiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken })
    }
  );
  if (!res.ok) {
    return { verified: false };
  }
  const data = await res.json();
  const user = data?.users?.[0];
  if (!user?.localId) {
    return { verified: false };
  }
  return {
    verified: true,
    uid: String(user.localId),
    email: typeof user.email === "string" ? user.email.trim() : ""
  };
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.method !== "POST") {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: "Method not allowed" }));
    return;
  }

  if (!checkCheckoutRateLimit(req)) {
    res.statusCode = 429;
    res.end(JSON.stringify({ configured: false, error: "Too many checkout requests. Try again shortly." }));
    return;
  }

  try {
    const body = await readJsonBody(req);
    const plan = body?.plan === "elite" ? "elite" : "pro";
    const origin = sanitizeOrigin(req.headers?.origin || body?.origin);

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

    const authCheck = await verifyFirebaseIdToken(req);
    if (!authCheck.verified) {
      res.statusCode = authCheck.missingKey ? 503 : 401;
      res.end(
        JSON.stringify({
          configured: !authCheck.missingKey,
          error: authCheck.missingKey
            ? "Billing needs FIREBASE_WEB_API_KEY configured on the server."
            : "Sign in to your AceTrack account before upgrading."
        })
      );
      return;
    }

    // Identity always comes from the verified token, never from the request body
    const userId = authCheck.uid;
    const email = authCheck.email;

    const form = new URLSearchParams();
    form.set("mode", "subscription");
    form.set("line_items[0][price]", priceId);
    form.set("line_items[0][quantity]", "1");
    form.set("success_url", `${origin}/profile?upgrade=success&plan=${plan}`);
    form.set("cancel_url", `${origin}/profile?upgrade=canceled`);
    form.set("client_reference_id", userId);
    form.set("metadata[userId]", userId);
    form.set("metadata[plan]", plan);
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

export function sanitizeOrigin(raw) {
  const isProd = process.env.VERCEL_ENV === "production" || process.env.NODE_ENV === "production";
  try {
    const parsed = new URL(String(raw || PRODUCTION_ORIGIN));
    if (ALLOWED_ORIGINS.has(parsed.origin)) return parsed.origin;
    if (!isProd && DEV_ORIGINS.has(parsed.origin)) return parsed.origin;
  } catch {
    // Fall through
  }
  return PRODUCTION_ORIGIN;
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
