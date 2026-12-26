# AceTrack Stripe Billing Setup

AceTrack includes a zero-dependency Stripe Checkout serverless route at `api/stripe-checkout.js` and the in-app **AceTrack Membership** card in **Profile**.

## 3 Steps to Activate Live Subscriptions
1. Create recurring Price IDs in your [Stripe Dashboard](https://dashboard.stripe.com/products) for **AceTrack Pro** (and optionally **AceTrack Elite**).
2. Add these Environment Variables in **Vercel → Project Settings → Environment Variables** (`acetrack-skln`):
   - `STRIPE_SECRET_KEY` (`sk_live_...` or `sk_test_...`)
   - `STRIPE_PRO_PRICE_ID` (`price_...`)
   - `STRIPE_ELITE_PRICE_ID` (`price_...`, optional)
3. Redeploy (`vercel --prod`). Tapping **Upgrade to Pro** in Profile will redirect directly to Stripe Checkout and return to `/profile?upgrade=success&plan=pro`.
