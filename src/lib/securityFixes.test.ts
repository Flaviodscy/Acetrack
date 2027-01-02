import crypto from "node:crypto";
import { Readable } from "node:stream";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getNvidiaApiKey } from "../config/nvidiaEnv";
// @ts-expect-error serverless JS modules tested directly
import { escapeHtml, renderBrandedEmail, resolveTrustedAppOrigin } from "../../api/auth-email.js";
// @ts-expect-error serverless JS modules tested directly
import stripeCheckoutHandler, { sanitizeOrigin } from "../../api/stripe-checkout.js";
// @ts-expect-error serverless JS modules tested directly
import stripeWebhookHandler, { verifyStripeSignature } from "../../api/stripe-webhook.js";

type MockRes = { statusCode: number; body: string; setHeader: () => void; end: (b: string) => void };

function mockRes(): MockRes {
  return {
    statusCode: 200,
    body: "",
    setHeader: () => undefined,
    end(b: string) {
      this.body = b;
    }
  };
}

function mockReq(method: string, rawBody: string, headers: Record<string, string> = {}) {
  const stream = Readable.from([Buffer.from(rawBody, "utf8")]) as Readable & {
    method: string;
    headers: Record<string, string>;
    socket: { remoteAddress: string };
  };
  stream.method = method;
  stream.headers = headers;
  stream.socket = { remoteAddress: `10.0.0.${Math.floor(Math.random() * 200)}` };
  return stream;
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("Security audit fixes (P0 / P1 regressions)", () => {
  it("P0-1: blocks untrusted appOrigin open redirects in auth-email", () => {
    expect(resolveTrustedAppOrigin("https://evil.attacker.example")).toBe("https://acetrack-skln.vercel.app");
    expect(resolveTrustedAppOrigin("javascript:alert(1)")).toBe("https://acetrack-skln.vercel.app");
    expect(resolveTrustedAppOrigin("https://acetrack-skln.vercel.app")).toBe("https://acetrack-skln.vercel.app");
    expect(resolveTrustedAppOrigin("https://acetrack-flavio.firebaseapp.com")).toBe(
      "https://acetrack-flavio.firebaseapp.com"
    );
  });

  it("P0-1: escapes HTML in transactional email templates", () => {
    expect(escapeHtml('<script>alert("xss")</script>')).toBe(
      "&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;"
    );
    const mail = renderBrandedEmail({
      type: "reset",
      actionUrl: 'https://acetrack-skln.vercel.app/account?oobCode=abc"&onload="alert(1)',
      email: 'victim"<img src=x onerror=alert(1)>@example.com'
    });
    expect(mail.html).not.toContain("<img src=x");
    expect(mail.html).toContain("&lt;img src=x onerror=alert(1)&gt;");
    expect(mail.html).toContain("&quot;&amp;onload=&quot;");
  });

  it("P0-2: never exposes NVIDIA API keys in client-side bundle code", () => {
    expect(getNvidiaApiKey()).toBe("");
  });

  it("P1-3: blocks arbitrary external https:// origins in Stripe Checkout redirect URLs", () => {
    expect(sanitizeOrigin("https://phishing.example.com")).toBe("https://acetrack-skln.vercel.app");
    expect(sanitizeOrigin("https://acetrack-skln.vercel.app/profile")).toBe("https://acetrack-skln.vercel.app");
  });

  it("P1-3: verifies Stripe webhook HMAC-SHA256 signatures and rejects forged or stale payloads", () => {
    const secret = "whsec_unit_test_dummy_secret";
    const payload = JSON.stringify({ id: "evt_1", type: "checkout.session.completed" });
    const now = 1_750_000_000;
    const validSig = crypto.createHmac("sha256", secret).update(`${now}.${payload}`, "utf8").digest("hex");

    expect(verifyStripeSignature(payload, `t=${now},v1=${validSig}`, secret, now + 30)).toBe(true);
    expect(verifyStripeSignature(payload, `t=${now},v1=deadbeef`, secret, now + 30)).toBe(false);
    expect(verifyStripeSignature(payload, `t=${now - 600},v1=${validSig}`, secret, now)).toBe(false);
  });

  it("P1-3: Stripe Checkout fails closed without a verifiable Firebase ID token (no body userId trust)", async () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_dummy_not_real");
    vi.stubEnv("STRIPE_PRO_PRICE_ID", "price_dummy");
    vi.stubEnv("FIREBASE_WEB_API_KEY", "");
    vi.stubEnv("VITE_FIREBASE_API_KEY", "");
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    const res = mockRes();
    const req = mockReq("POST", "", { authorization: "Bearer forged-token" });
    (req as unknown as { body: unknown }).body = { plan: "pro", userId: "victim-uid", email: "v@example.com" };
    await stripeCheckoutHandler(req, res);

    expect(res.statusCode).toBe(503);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("P1-3: Stripe webhook verifies the raw streamed body and rejects tampered payloads", async () => {
    const secret = "whsec_unit_test_dummy_secret";
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", secret);
    vi.stubEnv("FIREBASE_SERVICE_ACCOUNT_JSON", JSON.stringify({ project_id: "demo" }));

    const payload = JSON.stringify({ id: "evt_2", type: "ping.unhandled", data: { object: {} } });
    const ts = Math.floor(Date.now() / 1000);
    const sig = crypto.createHmac("sha256", secret).update(`${ts}.${payload}`, "utf8").digest("hex");

    const okRes = mockRes();
    await stripeWebhookHandler(mockReq("POST", payload, { "stripe-signature": `t=${ts},v1=${sig}` }), okRes);
    expect(okRes.statusCode).toBe(200);

    const badRes = mockRes();
    await stripeWebhookHandler(
      mockReq("POST", payload.replace("evt_2", "evt_X"), { "stripe-signature": `t=${ts},v1=${sig}` }),
      badRes
    );
    expect(badRes.statusCode).toBe(400);
  });
});
