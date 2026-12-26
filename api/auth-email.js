import crypto from "node:crypto";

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

async function mintFirebaseActionLink({ serviceAccount, email, requestType, continueUrl }) {
  const accessToken = await getGoogleAccessToken(serviceAccount);
  const endpoint = `https://identitytoolkit.googleapis.com/v1/projects/${encodeURIComponent(serviceAccount.project_id)}/accounts:sendOobCode`;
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

function buildDirectAppLink(oobLink, appOrigin, mode) {
  try {
    const parsed = new URL(oobLink);
    const oobCode = parsed.searchParams.get("oobCode");
    if (!oobCode) return oobLink;
    const direct = new URL("/account", appOrigin);
    direct.searchParams.set("mode", mode);
    direct.searchParams.set("oobCode", oobCode);
    return direct.toString();
  } catch {
    return oobLink;
  }
}

export function renderBrandedEmail({ type, actionUrl, email }) {
  const isReset = type === "reset";
  const subject = isReset ? "Reset your AceTrack password" : "Confirm your AceTrack email address";
  const preheader = isReset
    ? "Use this secure link to choose a new password for your AceTrack tennis account."
    : "Confirm your email address so your AceTrack matches and stats stay recoverable.";
  const heading = isReset ? "Reset your password" : "Confirm your email";
  const intro = isReset
    ? `We received a request to reset the password for your AceTrack account (${email}). Tap the button below to choose a new password.`
    : `Welcome to AceTrack! Confirm ${email} so you can recover your password anytime and keep your match history synced across devices.`;
  const ctaLabel = isReset ? "Choose New Password" : "Confirm Email Address";
  const safetyNote = isReset
    ? "If you didn't request a password reset, you can safely ignore this email—your password won't change."
    : "If you didn't create an AceTrack account, you can safely ignore this message.";

  const text = [
    `AceTrack — ${heading}`,
    "",
    intro,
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
  <title>${subject}</title>
</head>
<body style="margin:0;padding:0;background-color:#eef3e7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#182019;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${preheader}</div>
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
              ${heading}
            </td>
          </tr>
          <tr>
            <td style="font-size:16px;line-height:1.6;color:#4a5446;padding-bottom:28px;">
              ${intro}
            </td>
          </tr>
          <tr>
            <td style="padding-bottom:28px;">
              <a href="${actionUrl}" style="display:inline-block;background-color:#cdea5f;color:#16220a;text-decoration:none;font-size:16px;font-weight:800;padding:15px 28px;border-radius:999px;border:1px solid #b5d645;">
                ${ctaLabel} &rarr;
              </a>
            </td>
          </tr>
          <tr>
            <td style="font-size:13px;line-height:1.55;color:#6c7567;padding-top:20px;border-top:1px solid #e8eedc;">
              ${safetyNote}<br /><br />
              Button not working? Copy and paste this link into your browser:<br />
              <a href="${actionUrl}" style="color:#4d6b14;word-break:break-all;">${actionUrl}</a>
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
  res.setHeader("Content-Type", "application/json");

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
  }

  const email = String(body?.email || "").trim().toLowerCase();
  const type = body?.type === "verify" ? "verify" : "reset";
  const appOrigin = String(body?.appOrigin || "https://acetrack-skln.vercel.app").replace(/\/+$/, "");

  if (!email || !email.includes("@")) {
    res.statusCode = 400;
    res.end(JSON.stringify({ delivered: false, error: "Valid email required" }));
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
    const requestType = type === "verify" ? "VERIFY_EMAIL" : "PASSWORD_RESET";
    const mode = type === "verify" ? "verifyEmail" : "resetPassword";
    const oobLink = await mintFirebaseActionLink({
      serviceAccount,
      email,
      requestType,
      continueUrl: `${appOrigin}/account`
    });
    const actionUrl = buildDirectAppLink(oobLink, appOrigin, mode);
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
    console.warn("Branded auth email fallback:", err);
    res.statusCode = 200;
    res.end(JSON.stringify({ delivered: false, fallback: "firebase-client" }));
  }
}
