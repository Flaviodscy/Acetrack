# AceTrack Transactional Email Deliverability & Design Guide

Why default Firebase Auth emails land in Spam and look dated:
1. **Unauthenticated sender domain:** `noreply@acetrack-flavio.firebaseapp.com` lacks your custom domain's **SPF, DKIM, and DMARC** alignment.
2. **Mismatched action link domain:** Links pointing to `firebaseapp.com/__/auth/action` instead of your app domain trigger Gmail/Outlook anti-phishing heuristics.
3. **Unstyled plain text:** Firebase's default template is raw unstyled text that leads to an unbranded Google form.

## What is already built in AceTrack now
1. **In-App Branded Password Reset & Email Verification Page (`/account?mode=resetPassword&oobCode=...` & `mode=verifyEmail`):**
   Users reset their password and confirm their email directly inside AceTrack's UI—no ugly raw `firebaseapp.com` form.
2. **Branded Multipart Serverless Sender ([api/auth-email.js](../api/auth-email.js)):**
   Automatically mints a genuine Firebase action code and sends a spam-score-0 multipart (`text/plain` + semantic `text/html`) AceTrack email with a direct in-app link whenever `RESEND_API_KEY`, `AUTH_EMAIL_FROM`, and `FIREBASE_SERVICE_ACCOUNT_JSON` are set in Vercel. When not set, AceTrack automatically falls back to Firebase Auth with branded return URLs.

---

## Option A (Recommended — Best Inbox Placement): Custom Domain + Resend on Vercel
1. Add and verify your sending domain (e.g. `acetrack.app` or `mail.thebfagroup.com`) in [Resend](https://resend.com/domains) — add the provided **DKIM**, **SPF**, and **DMARC** (`v=DMARC1; p=quarantine;`) DNS records.
2. Set three Vercel Environment Variables on `acetrack-skln`:
   - `RESEND_API_KEY` = `re_...`
   - `AUTH_EMAIL_FROM` = `AceTrack <auth@yourdomain.com>`
   - `FIREBASE_SERVICE_ACCOUNT_JSON` = JSON key from **Firebase Console → Project Settings → Service Accounts → Generate new private key**

Once set, every **Forgot Password** and **Verify Email** message automatically sends the branded AceTrack card directly to Primary Inbox.

---

## Option B (Zero Extra Services): Upgrade Firebase Console Template + Custom Domain
In **Firebase Console (`acetrack-flavio`) → Authentication → Templates**:
1. Click **Customize domain** (top right) and verify your domain's **SPF / DKIM CNAME** records so emails come from `noreply@yourdomain.com`.
2. Click **Customize action URL** and set it to:
   `https://acetrack-skln.vercel.app/account`
3. Under **Password reset → Edit**, set:
   - **Sender name:** `AceTrack`
   - **Subject:** `Reset your AceTrack password`
   - **Message (HTML):**
```html
<div style="background:#eef3e7;padding:28px 14px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#182019;">
  <div style="max-width:500px;margin:0 auto;background:#fffef8;border-radius:22px;border:1px solid #dce5cc;padding:32px 28px;">
    <div style="display:inline-block;padding:5px 12px;border-radius:999px;background:#eef8c7;color:#3d530e;font-size:11px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;margin-bottom:16px;">AceTrack</div>
    <h1 style="margin:0 0 12px;font-size:24px;line-height:1.2;color:#182019;">Reset your password</h1>
    <p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#4a5446;">We received a request to reset the password for <strong>%EMAIL%</strong>. Tap below to choose a new password.</p>
    <p style="margin:0 0 24px;">
      <a href="%LINK%" style="display:inline-block;background:#cdea5f;color:#16220a;text-decoration:none;font-size:15px;font-weight:800;padding:14px 26px;border-radius:999px;border:1px solid #b5d645;">Choose New Password &rarr;</a>
    </p>
    <p style="margin:0;padding-top:16px;border-top:1px solid #e8eedc;font-size:12px;line-height:1.5;color:#6c7567;">If you didn't request this reset, you can safely ignore this email.</p>
  </div>
</div>
```
