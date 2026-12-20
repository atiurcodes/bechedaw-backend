# Deployment Configuration (`api/`)

Deployment guide for hosting the independent `api/` Express.js repository on **Vercel**.

---

## 1. Independent Vercel Project Setup

- Deploy `api/` as its own Vercel project connected to the `api/` GitHub repository.
- Build/output uses TypeScript compilation (`tsc`) and Vercel's Node.js serverless runtime via `vercel.json` routing all `/api/*` and `/` requests to the Express entry point.

---

## 2. Required Environment Variables

Configure all secrets in Vercel Project Settings → Environment Variables:

| Variable | Purpose |
| :--- | :--- |
| `NODE_ENV` | `production` |
| `MONGODB_URI` | MongoDB Atlas connection string |
| `CLIENT_URL` | Deployed `web/` Vercel URL (used for CORS & redirects) |
| `BETTER_AUTH_SECRET` | Secret key for Better Auth session/JWT signing |
| `BETTER_AUTH_URL` | Deployed `api/` Vercel URL |
| `STRIPE_SECRET_KEY` | Stripe secret key |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret for production endpoint |
| `STRIPE_CURRENCY` | Checkout currency code (defaults to `bdt`) |
| `GEMINI_API_KEY` | Google Gemini API key |

*(Media storage environment variables will be added once the `OPEN DECISION` in [`ARCHITECTURE.md`](./ARCHITECTURE.md) is resolved.)*

---

## 3. Production Verification Checklist

- [ ] **No CORS Errors:** `CLIENT_URL` matches the exact deployed `web/` origin (no trailing slash mismatch).
- [ ] **No 404 Errors:** `vercel.json` routes all incoming paths to the Express app handler.
- [ ] **No 504 Timeouts:** Mongoose connection caching is active and MongoDB indexes exist for search/aggregations.
- [ ] **Stripe Webhook Live:** Production webhook URL (`https://<api-domain>/api/payments/webhook`) registered in Stripe Dashboard with `checkout.session.completed` enabled.
- [ ] **Better Auth Production Check:** `REQUIRES VERIFICATION` items (`trustedOrigins`, `BETTER_AUTH_URL`, JWKS endpoint) verified in production.
