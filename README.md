# Bechedaw.com — Backend REST API (`api/`)

Backend REST API repository for **Bechedaw.com**, a full-stack, role-based community marketplace for pre-owned goods.

> **Repository Boundary:** This directory (`api/`) is an **independent Git repository** with its own `package.json`, environment variables, and Vercel serverless deployment. It shares no code, dependencies, or configuration with `web/`.

---

## Project Overview

The `api/` server powers:
- **Authentication & RBAC:** Better Auth with MongoDB Adapter (`bechedawDB`) and JWT plugin (`Authorization: Bearer <jwt>` verified via JWKS using `jose`), enforcing `admin`, `user`, and approved `seller` permissions.
- **Marketplace Modules:** `users`, `categories`, `listings` (MongoDB search, filtering, sorting, and pagination), `sellerApplications`, `orders`, `payments` (Stripe Checkout + raw-body webhook verification), `reviews` (1 review per delivered order), `notifications`, `analytics` (MongoDB aggregation pipelines), and `ai` (Google Gemini grounded shopping assistant).

---

## NPM Packages Used

### Dependencies (`api/package.json`)
- `express` (`^5.3.0`) — HTTP server & modular routing
- `mongoose` (`^9.13.6`) & `mongodb` (`^7.10.1`) — MongoDB ODM & driver
- `better-auth` (`^1.7.30`) & `@better-auth/mongo-adapter` (`^1.7.30`) — Authentication & JWT issuer
- `jose` (`^6.3.1`) — JWKS-based JWT verification middleware
- `stripe` (`^23.4.0`) — Stripe Checkout Sessions & webhook signature verification
- `@google/genai` — Google Gemini API SDK for Bechedaw Assistant
- `cors` (`^2.8.6`) — Cross-origin configuration for `CLIENT_URL`
- `dotenv` (`^18.0.10`) — Environment variable loader
- `zod` (`^4.6.7`) — Request validation

### Dev Dependencies
- `typescript` (`^7.1.2`), `tsx` (`^4.23.16`), `@types/node`, `@types/express`, `@types/cors`

---

## API Module Overview

| Base Path | Purpose |
| :--- | :--- |
| `/api/auth/*splat` | Better Auth (`sign-up`, `sign-in`, `sign-out`, `get-session`, `token`, `jwks`) |
| `/api/users` | Current profile, wishlist toggle, admin user search/ban/promote |
| `/api/seller-applications` | Submit application, view own status, admin approve/reject |
| `/api/categories` | Public active categories, admin CRUD (blocks delete if listings exist) |
| `/api/listings` | Public search/filter/sort/paginate, featured, details (+views), seller CRUD, admin moderation |
| `/api/orders` | Create order (server-side price), buyer orders, seller sales, ship/deliver/cancel/refund |
| `/api/payments` | Stripe Checkout Session, raw-body `/webhook`, session verify, payment history |
| `/api/reviews` | Public listing/seller reviews, buyer review (delivered order only), admin delete |
| `/api/analytics` | MongoDB aggregation pipelines for User, Seller, and Admin dashboards |
| `/api/notifications` | User dashboard notifications & mark-as-read |
| `/api/ai` | `POST /api/ai/chat` — Google Gemini shopping assistant grounded in live catalog |
| `/api/health` | Health check endpoint |

---

## Environment Variables

Create `api/.env` (see `api/.env.example`):

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=
CLIENT_URL=http://localhost:3000
BETTER_AUTH_SECRET=
BETTER_AUTH_URL=http://localhost:5000
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
STRIPE_CURRENCY=bdt
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash-lite
```

---

## Local Development

```bash
npm install
npm run dev
```

Validation commands:
```bash
npm run typecheck
npm run build
```

---

## Documentation Index

- [ARCHITECTURE.md](./docs/ARCHITECTURE.md)
- [DATABASE.md](./docs/DATABASE.md)
- [API_REFERENCE.md](./docs/API_REFERENCE.md)
- [AUTH_AND_SECURITY.md](./docs/AUTH_AND_SECURITY.md)
- [PAYMENT_FLOW.md](./docs/PAYMENT_FLOW.md)
- [AI_INTEGRATION.md](./docs/AI_INTEGRATION.md)
- [DEPLOYMENT.md](./docs/DEPLOYMENT.md)
