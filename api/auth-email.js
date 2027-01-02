import crypto from "node:crypto";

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

const RATE_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const MAX_PER_IP = 5;
const MAX_PER_EMAIL = 3;
const EMAIL_REGEX = /^[^\s@<>;"'\\]+@[^\s@<>;"'\\]+\.[^\s@<>;"'\\]{2,}$/;

function getRateMap() {
  if (!globalThis.__acetrackAuthEmailRates) {
    globalThis.__acetrackAuthEmailRates = new Map();
  }
  return globalThis.__acetrackAuthEmailRates;
}

function consumeRateBucket(key, limit, now) {
  const store = getRateMap();
  if (store.size > 2000) {
    for (const [k, v] of store.entries()) {
      if (now - v.windowStart > RATE_WINDOW_MS) store.delete(k);
    }
  }
  const entry = store.get(key);
  if (!entry || now - entry.windowStart > RATE_WINDOW_MS) {
    store.set(key, { windowStart: now, count: 1 });
    return true;
  }
  if (entry.count >= limit) return false;
  entry.count += 1;
  return true;
}

export function resolveTrustedAppOrigin(rawOrigin) {
  const isProd = process.env.VERCEL_ENV === "production" || process.env.NODE_ENV === "production";
  try {
    const parsed = new URL(String(rawOrigin || PRODUCTION_ORIGIN));
    if (ALLOWED_ORIGINS.has(parsed.origin)) return parsed.origin;
    if (!isProd && DEV_ORIGINS.has(parsed.origin)) return parsed.origin;
  } catch {
    // Fall back to canonical production origin
  }
  return PRODUCTION_ORIGIN;
}

export function escapeHtml(raw) {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function base64UrlEncode(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(String(input), "utf8");
  return buf.toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

async function getGoogleAccessToken(serviceAccount) {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const payload = base64UrlEncode(
    JSON.stringify({
      iss: serviceAccount.client_email,
      scope: "https://www.googleapis.com/auth/identitytoolkit https://www.googleapis.com/auth/cloud-platform",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600
    })
  );
  const unsigned = `${header}.${payload}`;
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(unsigned);
  const signature = base64UrlEncode(signer.sign(serviceAccount.private_key));

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${unsigned}.${signature}`
    })
  });
  if (!res.ok) throw new Error(`OAuth token exchange failed (${res.status})`);
  const data = await res.json();
  return data.access_token;
}

async function verifyCallerMatchesEmail({ accessToken, projectId, idToken, expectedEmail }) {
  if (!idToken) return false;
  const endpoint = `https://identitytoolkit.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/accounts:lookup`;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ idToken })
  });
  if (!res.ok) return false;
  const data = await res.json();
  const accountEmail = String(data?.users?.[0]?.email || "").trim().toLowerCase();
  return Boolean(accountEmail && accountEmail === expectedEmail);
}

async function mintFirebaseActionLink({ accessToken, projectId, email, requestType, continueUrl }) {
  const endpoint = `https://identitytoolkit.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/accounts:sendOobCode`;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      requestType,
      email,
      continueUrl,
      returnOobLink: true
    })
  });
  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`Firebase action link mint failed: ${detail}`);
  }
  const data = await res.json();
  return data.oobLink;
}

function buildDirectAppLink(oobLink, trustedOrigin, mode) {
  try {
    const parsed = new URL(oobLink);
    const oobCode = parsed.searchParams.get("oobCode");
    if (!oobCode) return `${trustedOrigin}/account`;
    const direct = new URL("/account", trustedOrigin);
    direct.searchParams.set("mode", mode);
    direct.searchParams.set("oobCode", oobCode);
    return direct.toString();
  } catch {
    return `${trustedOrigin}/account`;
  }
}

export function renderBrandedEmail({ type, actionUrl, email }) {
  const isReset = type === "reset";
  const safeEmailText = String(email || "").trim();
  const safeEmailHtml = escapeHtml(safeEmailText);
  const safeActionUrlHtml = escapeHtml(actionUrl);

  const subject = isReset ? "Reset your AceTrack password" : "Confirm your AceTrack email address";
  const preheader = isReset
    ? "Use this secure link to choose a new password for your AceTrack tennis account."
    : "Confirm your email address so your AceTrack matches and stats stay recoverable.";
  const heading = isReset ? "Reset your password" : "Confirm your email";
  const introText = isReset
    ? `We received a request to reset the password for your AceTrack account (${safeEmailText}). Tap the button below to choose a new password.`
    : `Welcome to AceTrack! Confirm ${safeEmailText} so you can recover your password anytime and keep your match history synced across devices.`;
  const introHtml = isReset
    ? `We received a request to reset the password for your AceTrack account (${safeEmailHtml}). Tap the button below to choose a new password.`
    : `Welcome to AceTrack! Confirm ${safeEmailHtml} so you can recover your password anytime and keep your match history synced across devices.`;
  const ctaLabel = isReset ? "Choose New Password" : "Confirm Email Address";
  const safetyNote = isReset
    ? "If you didn't request a password reset, you can safely ignore this email—your password won't change."
    : "If you didn't create an AceTrack account, you can safely ignore this message.";

  const text = [
    `AceTrack — ${heading}`,
    "",
    introText,
    "",
    `${ctaLabel}: ${actionUrl}`,
    "",
    safetyNote,
    "",
    "— AceTrack Tennis Scoring & Analytics"
  ].join("\n");

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta name="color-scheme" content="light" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#eef3e7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#182019;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#eef3e7;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background-color:#fffef8;border-radius:24px;border:1px solid #dce5cc;padding:36px 32px;">
          <tr>
            <td style="padding-bottom:20px;">
              <span style="display:inline-block;padding:6px 12px;border-radius:999px;background-color:#eef8c7;color:#3d530e;font-size:12px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;">AceTrack</span>
            </td>
          </tr>
          <tr>
            <td style="font-size:28px;line-height:1.15;font-weight:800;color:#182019;padding-bottom:14px;">
              ${escapeHtml(heading)}
            </td>
          </tr>
          <tr>
            <td style="font-size:16px;line-height:1.6;color:#4a5446;padding-bottom:28px;">
              ${introHtml}
            </td>
          </tr>
          <tr>
            <td style="padding-bottom:28px;">
              <a href="${safeActionUrlHtml}" style="display:inline-block;background-color:#cdea5f;color:#16220a;text-decoration:none;font-size:16px;font-weight:800;padding:15px 28px;border-radius:999px;border:1px solid #b5d645;">
                ${escapeHtml(ctaLabel)} &rarr;
              </a>
            </td>
          </tr>
          <tr>
            <td style="font-size:13px;line-height:1.55;color:#6c7567;padding-top:20px;border-top:1px solid #e8eedc;">
              ${escapeHtml(safetyNote)}<br /><br />
              Button not working? Copy and paste this link into your browser:<br />
              <a href="${safeActionUrlHtml}" style="color:#4d6b14;word-break:break-all;">${safeActionUrlHtml}</a>
            </td>
          </tr>
        </table>
        <p style="margin:18px 0 0;font-size:12px;color:#70786b;">
          AceTrack &middot; Smart Courtside Tennis Scoring
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject, text, html };
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.method !== "POST") {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: "Method not allowed" }));
    return;
  }

  let body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      body = {};
    }
  } else if (!body || typeof body !== "object") {
    const raw = await new Promise((resolve) => {
      let buf = "";
      req.on("data", (chunk) => {
        buf += chunk;
        if (buf.length > 16_000) req.destroy();
      });
      req.on("end", () => resolve(buf));
      req.on("error", () => resolve("{}"));
    });
    try {
      body = JSON.parse(String(raw || "{}"));
    } catch {
      body = {};
    }
  }

  const email = String(body?.email || "").trim().toLowerCase();
  const type = body?.type === "verify" ? "verify" : "reset";
  const trustedOrigin = resolveTrustedAppOrigin(req.headers?.origin || body?.appOrigin);

  if (!email || email.length > 254 || !EMAIL_REGEX.test(email)) {
    res.statusCode = 400;
    res.end(JSON.stringify({ delivered: false, error: "Valid email required" }));
    return;
  }

  const ip =
    (req.headers?.["x-forwarded-for"] || "").toString().split(",")[0].trim() ||
    req.socket?.remoteAddress ||
    "unknown";
  const now = Date.now();
  if (!consumeRateBucket(`ip:${ip}`, MAX_PER_IP, now) || !consumeRateBucket(`email:${email}`, MAX_PER_EMAIL, now)) {
    res.statusCode = 429;
    res.end(JSON.stringify({ delivered: false, error: "Too many email requests. Please wait a few minutes." }));
    return;
  }

  const resendKey = (process.env.RESEND_API_KEY || "").trim();
  const fromEmail = (process.env.AUTH_EMAIL_FROM || "").trim();
  const rawServiceAccount = (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || "").trim();

  if (!resendKey || !fromEmail || !rawServiceAccount) {
    res.statusCode = 200;
    res.end(JSON.stringify({ delivered: false, fallback: "firebase-client" }));
    return;
  }

  try {
    const serviceAccount = JSON.parse(rawServiceAccount);
    const accessToken = await getGoogleAccessToken(serviceAccount);

    // Require a valid Firebase ID token matching the target email when requesting an email verification link
    if (type === "verify") {
      const authHeader = String(req.headers?.authorization || "");
      const idToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
      const verifiedCaller = await verifyCallerMatchesEmail({
        accessToken,
        projectId: serviceAccount.project_id,
        idToken,
        expectedEmail: email
      });
      if (!verifiedCaller) {
        res.statusCode = 401;
        res.end(JSON.stringify({ delivered: false, fallback: "firebase-client" }));
        return;
      }
    }

    const requestType = type === "verify" ? "VERIFY_EMAIL" : "PASSWORD_RESET";
    const mode = type === "verify" ? "verifyEmail" : "resetPassword";
    const oobLink = await mintFirebaseActionLink({
      accessToken,
      projectId: serviceAccount.project_id,
      email,
      requestType,
      continueUrl: `${trustedOrigin}/account`
    });
    const actionUrl = buildDirectAppLink(oobLink, trustedOrigin, mode);
    const { subject, text, html } = renderBrandedEmail({ type, actionUrl, email });

    const mailRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [email],
        subject,
        text,
        html
      })
    });

    if (!mailRes.ok) {
      res.statusCode = 200;
      res.end(JSON.stringify({ delivered: false, fallback: "firebase-client" }));
      return;
    }

    res.statusCode = 200;
    res.end(JSON.stringify({ delivered: true, provider: "resend" }));
  } catch (err) {
    console.warn("Branded auth email fallback:", err instanceof Error ? err.message : "unknown");
    res.statusCode = 200;
    res.end(JSON.stringify({ delivered: false, fallback: "firebase-client" }));
  }
}
