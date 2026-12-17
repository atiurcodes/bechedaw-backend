# Backend Architecture (`api/`)

This document defines the modular architecture, request lifecycle, serverless execution model, and open architectural decisions for the **Bechedaw.com** Express.js backend.

---

## 1. System Overview

The backend is a standalone TypeScript + Express.js REST API deployed on Vercel. It communicates exclusively with the independent `web/` Next.js frontend over HTTPS JSON APIs and connects to MongoDB Atlas, Stripe, and the Google Gemini API.

```mermaid
flowchart LR
    Web["web/ (Next.js on Vercel)"] -->|"HTTPS REST + Bearer JWT"| API["api/ (Express.js on Vercel)"]
    API -->|"Mongoose ODM"| DB[("MongoDB Atlas")]
    API -->|"Checkout & Webhooks"| Stripe["Stripe API"]
    API -->|"Grounded Prompts"| Gemini["Google Gemini API"]
```

---

## 2. Modular Directory Structure

Following the assignment's **Modular Pattern**, each domain owns its model, validation, business logic, controller, and routes:

```text
api/
├── src/
│   ├── config/
│   │   ├── env.ts                 # Environment variable validation
│   │   ├── db.ts                  # Cached Mongoose connection for serverless
│   │   ├── auth.ts                # Better Auth instance (REQUIRES VERIFICATION)
│   │   ├── stripe.ts              # Stripe SDK client
│   │   └── gemini.ts              # Google Gemini SDK client
│   ├── middlewares/
│   │   ├── authenticate.ts        # JWT verification + banned/status check
│   │   ├── authorize.ts           # Role guard + approved seller guard
│   │   ├── validate.ts            # Request body/query validation
│   │   └── errorHandler.ts        # Global error & 404 handlers
│   ├── modules/
│   │   ├── users/                 # model, service, controller, routes, validation
│   │   ├── categories/
│   │   ├── listings/
│   │   ├── orders/
│   │   ├── payments/
│   │   ├── reviews/
│   │   ├── sellerApplications/
│   │   ├── analytics/             # MongoDB aggregation pipeline services
│   │   ├── ai/                    # Gemini chat service + DB context builder
│   │   └── notifications/         # [PROPOSED] In-app notifications module
│   ├── app.ts                     # Express app configuration & middleware chain
│   └── server.ts                  # Local listener & Vercel serverless handler export
├── package.json
├── tsconfig.json
└── vercel.json
```

---

## 3. Express Request Lifecycle

Middleware ordering is critical—especially for CORS, Better Auth routes, and Stripe webhook raw-body signature verification:

```mermaid
flowchart TD
    Req["Incoming HTTP Request"] --> CORS["CORS Middleware (CLIENT_URL)"]
    CORS --> AuthMount["/api/auth/* -> Better Auth Handler (REQUIRES VERIFICATION)"]
    CORS --> WebhookRaw["/api/payments/webhook -> express.raw()"]
    AuthMount --> Done["Response"]
    WebhookRaw --> WebhookCtrl["Stripe Signature Verification & Handler"]
    CORS --> JSON["express.json() for all other /api/* routes"]
    JSON --> RouteMatch{"Route Exists?"}
    RouteMatch -- "No" --> NotFound["404 Handler"]
    RouteMatch -- "Yes" --> Protected{"Protected Route?"}
    Protected -- "No" --> Validate["Zod Validation -> Controller -> Service"]
    Protected -- "Yes" --> AuthN["authenticate (Verify JWT + DB User Check)"]
    AuthN --> AuthZ["authorize (Role + Seller Status + Ownership)"]
    AuthZ --> Validate
    Validate --> Err["Global Error Handler (if thrown)"]
```

---

## 4. Vercel Serverless Considerations

1. **Cached Database Connection (`db.ts`):**
   - Vercel invokes Express as serverless functions. Creating a new Mongoose connection per request will exhaust MongoDB Atlas connection pools.
   - `connectDB()` must cache the connection promise on `global` across warm invocations.
2. **Stateless Execution:**
   - Do not store sessions, rate-limit counters, or uploaded files in local memory or the local filesystem (`/tmp` is ephemeral).
3. **Cold Start & Timeout Budget:**
   - Avoid heavy synchronous work at startup; keep aggregation pipelines indexed to prevent 504 timeouts.

---

## 5. `OPEN DECISION`: Media & Document Storage

The assignment requires file/image handling for four fields:
- `listings.images[]` (product photos)
- `users.profileImage` (user/seller avatars)
- `categories.image` (category thumbnails)
- `sellerApplications.nidOrDocument` (seller verification documents)

**Status:** `OPEN DECISION` — The assignment does not specify a storage provider (e.g., Cloudinary, AWS S3, UploadThing, or external image URLs).

**Implications to resolve before implementation:**
- **Provider Choice:** Uploading files directly to Vercel serverless functions is constrained by payload limits and ephemeral storage. Either a third-party media service (e.g., Cloudinary / UploadThing / S3 presigned URLs) or validated image URLs must be selected.
- **Security for `nidOrDocument`:** Verification documents contain sensitive identity data and should not be stored in publicly guessable locations without access control.
- **Validation:** Backend must validate file types/sizes or URL formats regardless of the chosen approach.
