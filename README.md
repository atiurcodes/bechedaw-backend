# Bechedaw.com — Backend API (`api/`)

Backend REST API repository for **Bechedaw.com**, a full-stack, role-based community buy-and-sell marketplace for pre-owned goods.

> **Repository Boundary:** This directory (`api/`) is an **independent Git repository** with its own `package.json`, environment variables, and Vercel deployment. It shares no code, dependencies, or configuration with the frontend repository (`web/`).

---

## 1. Project Overview

**Bechedaw.com** provides a verified, searchable, and moderated marketplace for pre-owned goods with:
- Three stakeholders: **Admin**, **User (Buyer)**, and **Seller** (verified via admin approval).
- Moderated listing approval workflow.
- Advanced backend-driven search, filtering, sorting, and pagination.
- Server-verified Stripe payments.
- Buyer reviews tied to delivered orders.
- MongoDB aggregation pipeline analytics for all three dashboards.
- **Bechedaw Assistant**, a backend-proxied AI shopping assistant powered by Google Gemini.

---

## 2. Technology Stack

| Layer | Selected Technology |
| :--- | :--- |
| Runtime | Node.js |
| Framework | Express.js |
| Language | TypeScript |
| Architecture | Modular Pattern (`config`, `middlewares`, `modules/*`) |
| Database & ODM | MongoDB + Mongoose |
| Authentication | Better Auth (MongoDB Adapter + JWT Plugin) — *see [`AUTH_AND_SECURITY.md`](./docs/AUTH_AND_SECURITY.md)* |
| Payment Gateway | Stripe |
| AI Integration | Google Gemini API |
| Deployment | Vercel (Serverless Functions) |

---

## 3. Mandatory vs. Proposed vs. Optional Scope

To keep the implementation strictly aligned with the assignment specification:

- **Mandatory Requirements:** All core marketplace workflows, 3-role RBAC, Better Auth + JWT verification, Stripe payment verification, Challenge 1 (AI Assistant), Challenge 2 (Search/Filter/Sort/Pagination), Challenge 3 (JWT & RBAC), Challenge 4 (MongoDB Aggregation Analytics), 12+ meaningful server commits, and production deployment without CORS/404/504 errors.
- **Proposed Additions (Not Explicitly Specified in Schema):**
  - `notifications` collection (proposed to support required status/order/approval notifications).
  - Pre-payment `pending`/`unpaid` order creation flow (proposed to reconcile checkout & payment requirements).
- **Optional Features (For Distinction — No Marks):**
  - Wishlist price-drop notifications, PDF invoice/receipt generation, featured listing promotion flow, automated email notifications, real-time buyer-seller messaging.
- **Open Decisions / Unverified Items:**
  - `OPEN DECISION`: Listing `approved` vs `active` status transition.
  - `OPEN DECISION`: Media/document storage provider (`images[]`, `profileImage`, `image`, `nidOrDocument`).
  - `OPEN DECISION`: Whether to include the proposed `notifications` collection.
  - `REQUIRES VERIFICATION`: Better Auth Express mounting, JWT plugin JWKS verification, and cross-origin Vercel session/CORS settings.

---

## 4. Documentation Index

| Document | Purpose |
| :--- | :--- |
| [ARCHITECTURE.md](./docs/ARCHITECTURE.md) | Modular structure, request lifecycle, Vercel serverless notes, and media storage `OPEN DECISION` |
| [DATABASE.md](./docs/DATABASE.md) | 7 named collections (8-collection discrepancy noted), proposed `notifications` collection, indexes, and aggregation pipelines |
| [API_REFERENCE.md](./docs/API_REFERENCE.md) | Complete REST endpoint contracts, RBAC guards, and query parameters |
| [AUTH_AND_SECURITY.md](./docs/AUTH_AND_SECURITY.md) | Better Auth + JWT verification flow, `REQUIRES VERIFICATION` checklist, and security rules |
| [PAYMENT_FLOW.md](./docs/PAYMENT_FLOW.md) | Proposed Stripe checkout, webhook verification, idempotency, and order lifecycle |
| [AI_INTEGRATION.md](./docs/AI_INTEGRATION.md) | Google Gemini proxy, MongoDB grounding, PII stripping, and error handling |
| [DEPLOYMENT.md](./docs/DEPLOYMENT.md) | Vercel serverless config, environment variables, and production checklist |

---

## 5. Requirement Traceability Matrix (Backend)

| Assignment Requirement | Covered In |
| :--- | :--- |
| Independent `api/` repo & Vercel deployment | [ARCHITECTURE.md](./docs/ARCHITECTURE.md), [DEPLOYMENT.md](./docs/DEPLOYMENT.md) |
| Data Design (7 named collections, 8-collection discrepancy) | [DATABASE.md](./docs/DATABASE.md) |
| Authentication & RBAC (Better Auth + JWT, 3 roles, pending seller gate) | [AUTH_AND_SECURITY.md](./docs/AUTH_AND_SECURITY.md), [API_REFERENCE.md](./docs/API_REFERENCE.md) |
| Challenge 1: AI-Powered Shopping Assistant (Gemini) | [AI_INTEGRATION.md](./docs/AI_INTEGRATION.md), [API_REFERENCE.md](./docs/API_REFERENCE.md) |
| Challenge 2: Advanced Search, Filter, Sort, Pagination | [API_REFERENCE.md](./docs/API_REFERENCE.md), [DATABASE.md](./docs/DATABASE.md) |
| Challenge 3: JWT Token Verification & Role-Based Authorization | [AUTH_AND_SECURITY.md](./docs/AUTH_AND_SECURITY.md) |
| Challenge 4: Advanced Analytics with MongoDB Aggregation | [DATABASE.md](./docs/DATABASE.md), [API_REFERENCE.md](./docs/API_REFERENCE.md) |
| Stripe Payment Integration & Server Verification | [PAYMENT_FLOW.md](./docs/PAYMENT_FLOW.md), [API_REFERENCE.md](./docs/API_REFERENCE.md) |
| Security Rules (server-side pricing, IDOR prevention, env secrets) | [AUTH_AND_SECURITY.md](./docs/AUTH_AND_SECURITY.md), [PAYMENT_FLOW.md](./docs/PAYMENT_FLOW.md) |

---

## 6. Environment Variables (Reference)

> **Note:** Do not commit `.env` files. All secrets must be configured in local `.env` and Vercel Environment Variables.

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=
CLIENT_URL=
BETTER_AUTH_SECRET=
BETTER_AUTH_URL=
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
GEMINI_API_KEY=
```

*(Additional variables for media storage will be added once the `OPEN DECISION` on media storage is resolved.)*

---

## 7. Git & Submission Checklist

- [ ] Initialize Git only inside `api/` (never in parent `bechedaw/`).
- [ ] Maintain at least **12 meaningful commits** with descriptive messages.
- [ ] Populate test credentials, live URL, and installed npm packages in final submission README once implemented.
