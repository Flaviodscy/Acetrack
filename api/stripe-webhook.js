// Verified Stripe Webhook receiver for AceTrack Pro / Elite plan fulfillment.
// Validates HMAC-SHA256 `Stripe-Signature` using STRIPE_WEBHOOK_SECRET and updates
// `users/{userId}/profile/main` (`plan`, `subscriptionStatus`) via FIREBASE_SERVICE_ACCOUNT_JSON.

import crypto from "node:crypto";

export const config = {
  api: {
    bodyParser: false
  }
};

const TOLERANCE_SECONDS = 300; // 5 minutes replay protection

function base64UrlEncode(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(String(input), "utf8");
  return buf.toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

export function verifyStripeSignature(rawBody, sigHeader, secret, nowSeconds = Math.floor(Date.now() / 1000)) {
  if (!rawBody || !sigHeader || !secret) return false;
  const parts = String(sigHeader).split(",");
  let timestamp = 0;
  const signatures = [];

  for (const part of parts) {
    const [k, v] = part.trim().split("=");
    if (k === "t") timestamp = Number(v);
    if (k === "v1" && v) signatures.push(v);
  }

  if (!Number.isFinite(timestamp) || timestamp <= 0 || signatures.length === 0) return false;
  if (Math.abs(nowSeconds - timestamp) > TOLERANCE_SECONDS) return false;

  const signedPayload = `${timestamp}.${rawBody}`;
  const expectedHex = crypto.createHmac("sha256", secret).update(signedPayload, "utf8").digest("hex");
  const expectedBuf = Buffer.from(expectedHex, "hex");

  return signatures.some((candidateHex) => {
    if (candidateHex.length !== expectedHex.length) return false;
    try {
      const candidateBuf = Buffer.from(candidateHex, "hex");
      return candidateBuf.length === expectedBuf.length && crypto.timingSafeEqual(candidateBuf, expectedBuf);
    } catch {
      return false;
    }
  });
}

async function getFirestoreAccessToken(serviceAccount) {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const payload = base64UrlEncode(
    JSON.stringify({
      iss: serviceAccount.client_email,
      scope: "https://www.googleapis.com/auth/datastore",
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
  if (!res.ok) throw new Error(`Google OAuth failed (${res.status})`);
  const data = await res.json();
  return data.access_token;
}

async function updateFirestoreUserPlan({ serviceAccount, userId, plan, subscriptionStatus }) {
  const accessToken = await getFirestoreAccessToken(serviceAccount);
  const projectId = encodeURIComponent(serviceAccount.project_id);
  const safeUid = encodeURIComponent(userId);
  const docUrl =
    `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/users/${safeUid}/profile/main` +
    `?updateMask.fieldPaths=plan&updateMask.fieldPaths=subscriptionStatus&updateMask.fieldPaths=updatedAt`;

  const res = await fetch(docUrl, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      fields: {
        plan: { stringValue: plan },
        subscriptionStatus: { stringValue: subscriptionStatus },
        updatedAt: { stringValue: new Date().toISOString() }
      }
    })
  });

  if (!res.ok) {
    throw new Error(`Firestore plan update failed (${res.status})`);
  }
}

// Reads the exact raw bytes Stripe signed. The stream is read FIRST (before touching
// req.body, whose lazy parser on some runtimes would consume it). If a runtime already
// buffered the body, fall back to a raw string/Buffer; a pre-parsed object cannot be
// verified and is rejected (set NODEJS_HELPERS=0 on Vercel if that ever happens).
async function readRawBody(req) {
  if (req.readableEnded) {
    const pre = req.rawBody ?? req.body;
    if (typeof pre === "string") return pre;
    if (Buffer.isBuffer(pre)) return pre.toString("utf8");
    return "";
  }
  const streamed = await new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > 256_000) {
        req.destroy();
        reject(new Error("Webhook payload too large"));
        return;
      }
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
  if (streamed) return streamed;
  const pre = req.rawBody ?? req.body;
  if (typeof pre === "string") return pre;
  if (Buffer.isBuffer(pre)) return pre.toString("utf8");
  return "";
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.method !== "POST") {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: "Method not allowed" }));
    return;
  }

  const webhookSecret = String(process.env.STRIPE_WEBHOOK_SECRET || "").trim();
  const rawServiceAccount = String(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || "").trim();
  if (!webhookSecret || !rawServiceAccount) {
    res.statusCode = 503;
    res.end(JSON.stringify({ error: "Stripe webhook is not configured" }));
    return;
  }

  try {
    const rawBody = await readRawBody(req);
    const sigHeader = req.headers?.["stripe-signature"];
    if (!verifyStripeSignature(rawBody, sigHeader, webhookSecret)) {
      res.statusCode = 400;
      res.end(JSON.stringify({ error: "Invalid Stripe signature" }));
      return;
    }

    const event = JSON.parse(rawBody);
    const obj = event?.data?.object || {};
    const serviceAccount = JSON.parse(rawServiceAccount);

    if (event.type === "checkout.session.completed") {
      const userId = String(obj.metadata?.userId || obj.client_reference_id || "").trim();
      const plan = obj.metadata?.plan === "elite" ? "elite" : "pro";
      if (userId) {
        await updateFirestoreUserPlan({
          serviceAccount,
          userId,
          plan,
          subscriptionStatus: "active"
        });
      }
    } else if (event.type === "customer.subscription.deleted") {
      const userId = String(obj.metadata?.userId || "").trim();
      if (userId) {
        await updateFirestoreUserPlan({
          serviceAccount,
          userId,
          plan: "free",
          subscriptionStatus: "canceled"
        });
      }
    } else if (event.type === "customer.subscription.updated") {
      const userId = String(obj.metadata?.userId || "").trim();
      const status = String(obj.status || "active");
      const plan =
        status === "canceled" || status === "unpaid"
          ? "free"
          : obj.metadata?.plan === "elite"
            ? "elite"
            : "pro";
      if (userId) {
        await updateFirestoreUserPlan({
          serviceAccount,
          userId,
          plan,
          subscriptionStatus: status
        });
      }
    }

    res.statusCode = 200;
    res.end(JSON.stringify({ received: true }));
  } catch (error) {
    res.statusCode = 400;
    res.end(JSON.stringify({ error: error instanceof Error ? error.message : "Webhook processing failed" }));
  }
}
