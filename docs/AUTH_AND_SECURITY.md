# Authentication, Authorization & Security (`api/`)

This document covers the proposed **Better Auth + JWT** architecture, Role-Based Access Control (RBAC), security rules, and items requiring official Better Auth documentation verification.

---

## 1. Proposed Authentication Architecture

Under the approved architecture, **Better Auth** runs inside `api/` (Express.js) using the **MongoDB Adapter** and the **JWT Plugin**. The independent `web/` frontend interacts with Better Auth over HTTPS and attaches a signed JWT (`Authorization: Bearer <jwt>`) to protected API requests.

```mermaid
sequenceDiagram
    participant Web as web/ (Next.js)
    participant Auth as api/ Better Auth (/api/auth/*)
    participant MW as api/ authenticate & authorize
    participant DB as MongoDB Atlas

    Web->>Auth: POST /api/auth/sign-in/email
    Auth->>DB: Verify credentials & load user
    Auth-->>Web: Session / Auth response
    Web->>Auth: Request JWT (Better Auth JWT Plugin)
    Auth-->>Web: Signed JWT
    Web->>MW: GET /api/orders/my-orders (Authorization: Bearer JWT)
    MW->>MW: Verify JWT via JWKS / Public Key
    MW->>DB: Fetch fresh user (role, sellerStatus, isBanned)
    MW-->>Web: 200 OK (or 401/403 if invalid/banned/unauthorized)
```

---

## 2. `REQUIRES VERIFICATION`: Better Auth Official Docs Checklist

Before writing authentication code, the following integration details **must be verified against the official Better Auth documentation** (`https://www.better-auth.com/docs/plugins/jwt` and Express adapter docs):

1. **Express Route Mounting (`toNodeHandler`):**
   - Verify the exact Express mounting syntax (`/api/auth/*` vs `*splat` in Express 4/5) and confirm Better Auth routes are mounted **before** `express.json()` so request bodies are not consumed prematurely.
2. **MongoDB Adapter Configuration:**
   - Verify `mongodbAdapter(db)` compatibility with Mongoose's underlying `MongoClient` / `mongoose.connection.getClient()` in a serverless Vercel environment.
3. **JWT Plugin & JWKS Verification:**
   - Verify how Better Auth's `jwt()` plugin exposes `/api/auth/token` and `/api/auth/jwks`, and the exact `jose` / `jwtVerify` pattern used in Express middleware to validate tokens issued by Better Auth.
   - Verify how custom user fields (`role`, `sellerStatus`, `isBanned`, `profileImage`) are configured in `user.additionalFields` during registration (especially Buy vs Sell role selection).
4. **Cross-Origin Session & CORS Behavior on Vercel:**
   - `web/` and `api/` deploy to separate Vercel domains. Verify `trustedOrigins`, `cors({ origin: CLIENT_URL, credentials: true })`, and `advanced.crossSubDomainCookies` / `defaultCookieAttributes` (`SameSite=None; Secure`) if cookies are used during `authClient.token()` retrieval.

---

## 3. Registration & Password Rules (Mandatory)

- **Role Selection at Registration:**
  - Visitor selects **Buy** → `role = "user"`, account active immediately.
  - Visitor selects **Sell** → `role = "seller"`, `sellerStatus = "pending"`. Can log in, **cannot** create listings or access seller-only APIs until Admin approves.
- **Validation:**
  - Unique `email`.
  - Password: minimum **6 characters**, at least **one uppercase** letter and **one lowercase** letter.
- **Optional:** Google social login.

---

## 4. Role-Based Access Control (RBAC)

Middleware chain on protected endpoints:
1. **`authenticate`:**
   - Extracts `Bearer <jwt>` from `Authorization` header.
   - Verifies JWT signature and expiration.
   - Loads user from MongoDB to check current `isBanned`, `role`, and `sellerStatus` (prevents stale token privilege escalation).
   - Rejects banned users (`403 Forbidden`).
2. **`authorize(...roles)`:**
   - Checks `req.user.role` against allowed roles (`admin`, `user`, `seller`).
3. **`requireApprovedSeller`:**
   - Applied to all seller-only endpoints (`POST /api/listings`, `GET /api/orders/my-sales`, `GET /api/analytics/seller`, etc.).
   - Rejects `sellerStatus !== "approved"` with `403 Forbidden`.
4. **Ownership / IDOR Guard:**
   - Enforces `resource.buyerId === req.user._id` or `resource.sellerId === req.user._id` in service/controller queries so users cannot access or mutate other users' records by altering IDs or request payloads.

---

## 5. Mandatory Security Rules

- **No Frontend Trust for Prices/Amounts:** Order amounts and Stripe checkout amounts are always read from `listings.price` in MongoDB.
- **Input Validation:** All request bodies and query parameters validated server-side (e.g., Zod) before reaching services.
- **Secret Isolation:** `MONGODB_URI`, `BETTER_AUTH_SECRET`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, and `GEMINI_API_KEY` exist only in `api/` environment variables.
- **Category & Listing Integrity:**
  - Block category deletion if listings reference the category.
  - Deleting a listing with existing orders must preserve historical order/payment/review records.
- **Review Integrity:** Enforce `order.status === "delivered"`, `order.buyerId === req.user._id`, and unique `reviews.orderId`.
