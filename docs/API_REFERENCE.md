# API Reference (`api/`)

Complete REST API specification for **Bechedaw.com**. All endpoints are prefixed with `/api` and return JSON (except the Stripe webhook raw-body endpoint).

> **Consistency Note:** Every endpoint, query parameter, and role guard listed here must match [`web/docs/API_INTEGRATION.md`](../../web/docs/API_INTEGRATION.md).

---

## 1. Conventions & Error Format

- **Authentication Header:** Protected endpoints require `Authorization: Bearer <jwt>`.
- **Standard Success Response:**
  ```json
  {
    "success": true,
    "message": "Optional status message",
    "data": {},
    "meta": { "page": 1, "limit": 12, "total": 45, "totalPages": 4 }
  }
  ```
- **Standard Error Response:**
  ```json
  {
    "success": false,
    "message": "Human-readable error message",
    "errors": []
  }
  ```

---

## 2. Authentication (`/api/auth/*`)

Managed by **Better Auth** (`REQUIRES VERIFICATION` for exact Express route behavior and JWT plugin endpoints):
- `POST /api/auth/sign-up/email` — Register as Buyer (`role: user`) or Seller (`role: seller`, `sellerStatus: pending`).
- `POST /api/auth/sign-in/email` — Email/password login.
- `POST /api/auth/sign-out` — Logout.
- `GET /api/auth/get-session` — Retrieve active session.
- `GET /api/auth/token` — Retrieve signed JWT (`REQUIRES VERIFICATION`).
- `GET /api/auth/jwks` — Public JWKS for JWT verification (`REQUIRES VERIFICATION`).
- Optional Google OAuth routes if enabled.

---

## 3. Users & Wishlist (`/api/users`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/users/me` | Authenticated | Get current user profile |
| `PATCH` | `/api/users/me` | Authenticated | Update name, profileImage, phone, address (or seller business info) |
| `GET` | `/api/users/wishlist` | Authenticated | Get user's saved wishlist listings |
| `POST` | `/api/users/wishlist/:listingId` | Authenticated | Toggle listing in user's `wishlist` |
| `GET` | `/api/users` | Admin | List/search users & sellers (`?search=&role=&sellerStatus=&page=&limit=`) |
| `GET` | `/api/users/:id` | Admin | View user/seller details, orders, and (for sellers) listings & sales summary |
| `PATCH` | `/api/users/:id/ban` | Admin | Ban/suspend or unban a user/seller (`isBanned`) |
| `PATCH` | `/api/users/:id/promote` | Admin | Promote an existing `user` to `seller` (`sellerStatus: approved`) |

---

## 4. Seller Applications (`/api/seller-applications`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/seller-applications` | User | Submit Become a Seller application (`businessName`, `businessDescription`, `nidOrDocument`) |
| `GET` | `/api/seller-applications/me` | User / Seller | View own application status (`pending`, `approved`, `rejected`) |
| `GET` | `/api/seller-applications` | Admin | List/filter seller applications (`?status=pending\|approved\|rejected`) |
| `PATCH` | `/api/seller-applications/:id/review` | Admin | Approve or reject seller application; updates `users.role` and `users.sellerStatus` |

---

## 5. Categories (`/api/categories`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/categories` | Public | List active categories (Admin can pass `?includeInactive=true`) |
| `GET` | `/api/categories/:id` | Public | Get category details |
| `POST` | `/api/categories` | Admin | Create category (`name`, `description`, `image`, `isActive`) |
| `PATCH` | `/api/categories/:id` | Admin | Update category |
| `DELETE` | `/api/categories/:id` | Admin | Delete category (blocked with `400/409` if listings exist) |

---

## 6. Listings (`/api/listings`)

### Public Search, Filtering, Sorting & Pagination (Challenge 2)
`GET /api/listings` — **All filtering, sorting, and pagination executed via MongoDB queries:**
- `search`: Matches `title` and `description`
- `category`: Filter by `categoryId`
- `minPrice`, `maxPrice`: Numeric price range (`$gte`, `$lte`)
- `condition`: `new | like-new | used | refurbished`
- `location`: Location filter
- `sort`: `price_asc | price_desc | newest | popular` (views)
- `page`, `limit`: Backend pagination (supports minimum 2+ pages)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/listings` | Public | Search/filter/sort/paginate public listings (`OPEN DECISION`: `active` vs `approved`) |
| `GET` | `/api/listings/featured` | Public | Get featured approved listings (`isFeatured: true`) |
| `GET` | `/api/listings/:id` | Public | Get listing details and increment `views` |
| `GET` | `/api/listings/mine` | Approved Seller | List all listings created by current seller |
| `POST` | `/api/listings` | Approved Seller | Create listing (saved as `status: pending`) |
| `PATCH` | `/api/listings/:id` | Approved Seller (Owner) | Update own listing (guards against unsafe edits if confirmed orders exist) |
| `DELETE` | `/api/listings/:id` | Approved Seller (Owner) | Delete own listing (preserves historical order records) |
| `GET` | `/api/listings/admin/all` | Admin | Search/filter/sort all listings across platform (supports `?sellerId=` for Manage Sellers) |
| `PATCH` | `/api/listings/:id/status` | Admin | Approve or reject pending listing |
| `PATCH` | `/api/listings/:id/feature` | Admin | Toggle `isFeatured` |
| `DELETE` | `/api/listings/:id/admin` | Admin | Remove inappropriate listing |

---

## 7. Orders (`/api/orders`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/orders` | Authenticated | Create order (`pending` / `unpaid`) using DB `listing.price` |
| `GET` | `/api/orders/my-orders` | Authenticated | List orders placed as buyer |
| `GET` | `/api/orders/my-sales` | Approved Seller | List orders received for seller's listings |
| `GET` | `/api/orders/:id` | Buyer / Seller (Owner) / Admin | View single order details |
| `PATCH` | `/api/orders/:id/ship` | Approved Seller (Owner) | Mark paid/confirmed order as `shipped` |
| `PATCH` | `/api/orders/:id/deliver` | Buyer (Owner) / Approved Seller (Owner) | Mark shipped order as `delivered` |
| `GET` | `/api/orders` | Admin | List/search/filter all platform orders (`?status=&paymentStatus=&search=&buyerId=&sellerId=&from=&to=&page=&limit=`) |
| `PATCH` | `/api/orders/:id/refund` | Admin | Handle refund request (`status: refunded`, `paymentStatus: refunded`) |
| `PATCH` | `/api/orders/:id/status` | Buyer / Seller / Admin (role check per status) | Generic status update (e.g. buyer cancels own `unpaid` order before shipping); same lifecycle guards as the semantic endpoints |

---

## 8. Payments (`/api/payments`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/payments/create-checkout-session` | Buyer (Owner) | Create Stripe Checkout Session for valid, unpaid, non-cancelled order |
| `POST` | `/api/payments/webhook` | Stripe (Signed) | Verify Stripe signature, create `payments` record, mark order `paid` & `confirmed` |
| `GET` | `/api/payments/verify/:sessionId` | Buyer (Owner) | Verify session status for UI confirmation |
| `GET` | `/api/payments/my-payments` | Authenticated | Buyer/seller payment history |
| `GET` | `/api/payments` | Admin | List all platform payment transactions |

---

## 9. Reviews (`/api/reviews`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/reviews/listing/:listingId` | Public | Get reviews for a listing |
| `GET` | `/api/reviews/seller/:sellerId` | Public | Get reviews and average rating for a seller |
| `POST` | `/api/reviews` | Buyer (Owner) | Submit rating (1–5) & comment for a `delivered` order (one per order) |
| `GET` | `/api/reviews/my-reviews` | Authenticated | List reviews submitted by current user |
| `GET` | `/api/reviews` | Admin | List all platform reviews |
| `DELETE` | `/api/reviews/:id` | Admin | Remove abusive or fraudulent review |

---

## 10. Analytics (`/api/analytics`) — Challenge 4

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/analytics/user` | Authenticated | Total orders, total spent, wishlist count, recent orders/reviews |
| `GET` | `/api/analytics/seller` | Approved Seller | Listing counts by status, total orders, sales revenue, pending shipments, monthly revenue trends |
| `GET` | `/api/analytics/admin` | Admin | Platform totals, monthly listing/order trends, popular categories, pending seller trends |

---

## 11. AI Shopping Assistant (`/api/ai`) — Challenge 1

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/ai/chat` | Public / Authenticated | Send user query to Google Gemini grounded in safe active listings & categories |

---

## 12. Notifications (`/api/notifications`) — `[PROPOSED]`

> **Status:** Proposed endpoints to support the proposed `notifications` collection.

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/notifications` | Authenticated | List current user's notifications |
| `PATCH` | `/api/notifications/:id/read` | Authenticated (Owner) | Mark notification as read |
| `PATCH` | `/api/notifications/read-all` | Authenticated | Mark all notifications as read |
