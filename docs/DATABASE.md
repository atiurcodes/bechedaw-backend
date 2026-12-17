# Database Design (`api/`)

This document defines the MongoDB collections, relationships, indexes, aggregation pipelines, and unresolved schema decisions for **Bechedaw.com**.

---

## 1. Assignment Collection Discrepancy

> **Important Note:** The assignment's *Data Design (Logical Structure)* section states:
> *"The platform will use 8 MongoDB collections."*
> However, the numbered list in the assignment explicitly defines only **7 collections** (`1. users`, `2. categories`, `3. listings`, `4. orders`, `5. payments`, `6. reviews`, and `8. sellerApplications` — skipping number `7`).

Additionally, the *Notifications* section requires notifying users/sellers on listing approvals/rejections, seller application decisions, new orders, successful payments, and order status updates, but does not define a `notifications` collection.

Accordingly, this documentation separates:
- **7 Mandatory Collections** (explicitly defined in Data Design).
- **1 Proposed Additional Collection (`notifications`)** (not mandatory; proposed to fulfill dashboard notification requirements).

---

## 2. Entity-Relationship Overview

```mermaid
erDiagram
    USERS ||--o{ LISTINGS : "sells (sellerId)"
    CATEGORIES ||--o{ LISTINGS : "categorizes (categoryId)"
    USERS ||--o{ ORDERS : "places (buyerId)"
    USERS ||--o{ ORDERS : "receives (sellerId)"
    LISTINGS ||--o{ ORDERS : "ordered in (listingId)"
    ORDERS ||--o{ PAYMENTS : "paid via (orderId)"
    ORDERS ||--o| REVIEWS : "reviewed once (orderId)"
    USERS ||--o{ REVIEWS : "writes (reviewerId)"
    USERS ||--o{ SELLER_APPLICATIONS : "submits (userId)"
    USERS ||--o{ NOTIFICATIONS : "[PROPOSED] receives (userId)"
```

---

## 3. Mandatory Collections (7 Defined)

### 1. `users`
Stores all platform accounts (`admin`, `user`, `seller`).
- **Fields:** `_id`, `name`, `email` (unique), `password`, `profileImage`, `phone`, `address`, `role` (`admin | user | seller`), `sellerStatus` (`pending | approved | rejected`, relevant when `role = seller`), `businessName`, `businessDescription`, `isBanned` (boolean), `wishlist` (array of `listings` ObjectIds), `createdAt`, `updatedAt`.
- **Indexes:** `email` (unique), `role`, `sellerStatus`.

### 2. `categories`
Stores product categories (e.g., Electronics, Furniture, Vehicles, Books, Fashion, Home Appliances).
- **Fields:** `_id`, `name` (unique), `description`, `image`, `isActive` (boolean), `createdAt`.
- **Rule:** Cannot delete a category if any `listings` reference its `_id`.

### 3. `listings`
Stores product listings created by approved sellers.
- **Fields:** `_id`, `title`, `description`, `images[]`, `price`, `categoryId` (ref `categories`), `condition` (`new | like-new | used | refurbished`), `location`, `sellerId` (ref `users`), `status` (`pending | approved | rejected | sold | active`), `isFeatured` (boolean), `views` (number), `createdAt`, `updatedAt`.
- **Indexes:** Text index on `title` and `description` (or regex/text search), compound indexes on `(status, categoryId, price)`, `(status, createdAt)`, `(status, views)`, `sellerId`.

### 4. `orders`
Tracks purchase orders placed by buyers.
- **Fields:** `_id`, `buyerId` (ref `users`), `sellerId` (ref `users`), `listingId` (ref `listings`), `amount` (number, derived server-side from `listing.price`), `status` (`pending | confirmed | shipped | delivered | cancelled | refunded`), `paymentStatus` (`unpaid | paid | failed | refunded`), `shippingAddress`, `createdAt`, `updatedAt`.
- **Terminology Note:** One assignment example says *"marks the order as completed"*, while the schema enum and dashboard specs use `delivered`. Implementation standardizes on `delivered`.

### 5. `payments`
Stores payment transaction records for orders.
- **Fields:** `_id`, `orderId` (ref `orders`), `transactionId` (unique), `amount`, `method`, `status` (`pending | paid | failed | refunded`), `gatewayResponse` (object), `createdAt`.
- **Indexes:** `transactionId` (unique), `orderId`.

### 6. `reviews`
Stores buyer feedback for delivered orders.
- **Fields:** `_id`, `orderId` (unique, ref `orders`), `reviewerId` (ref `users`), `sellerId` (ref `users`), `listingId` (ref `listings`), `rating` (1–5), `comment`, `createdAt`.
- **Indexes:** `orderId` (unique — enforces one review per order), `sellerId`, `listingId`.

### 7. `sellerApplications` *(Listed as #8 in Assignment)*
Stores seller upgrade/registration requests awaiting admin approval.
- **Fields:** `_id`, `userId` (ref `users`), `businessName`, `businessDescription`, `nidOrDocument`, `status` (`pending | approved | rejected`), `reviewedBy` (ref `users`), `reviewedAt`, `createdAt`.
- **Indexes:** `userId`, `status`.

---

## 4. Proposed Additional Collection (Not Mandatory)

### `notifications` (`PROPOSED`)
- **Status:** Proposed addition (not defined in the assignment's Data Design section).
- **Purpose:** Persists dashboard notifications required by *Additional Requirements > 4. Notifications* (listing approved/rejected, seller application approved/rejected, order placed, payment success, order status updates).
- **Proposed Fields:** `_id`, `userId` (ref `users`), `type`, `title`, `message`, `relatedId`, `isRead` (boolean), `createdAt`.

---

## 5. `OPEN DECISION`: Listing Status (`approved` vs `active`)

The assignment defines `listings.status` with five values: `pending | approved | rejected | sold | active`.
However:
- The workflow states: *"Once approved, the listing becomes visible on the public marketplace."*
- Dashboards count listings by `(active, pending, sold)`.

**Unresolved Options & Implications:**
- **Option A (Single Active State):** Admin approval transitions `pending → active`. Public queries filter `status: "active"`. `approved` is unused.
  - *Implication:* Simpler queries and matches dashboard `(active, pending, sold)` counts directly.
- **Option B (Two-Step Approved & Active):** Admin approval sets `status: "approved"`, and either auto-activates or lets sellers toggle `approved ↔ active`.
  - *Implication:* Public marketplace and dashboards must handle both `approved` and `active`, adding state-management complexity.

*This decision remains open for confirmation before implementation.*

---

## 6. MongoDB Aggregation Pipelines (Challenge 4)

All dashboard statistics must be computed on the backend using MongoDB aggregation operators (`$match`, `$group`, `$project`, `$lookup`, `$sort`)—never calculated on the frontend:

1. **User Dashboard Analytics:**
   - `$match` orders by `buyerId`, `$group` to compute total orders placed and total spent (paid orders).
2. **Seller Dashboard Analytics:**
   - Listing status breakdown (`$match` `sellerId`, `$group` by `status`).
   - Total orders received, pending shipments, and total sales revenue (`$match` `sellerId`, `paymentStatus: "paid"`, `$group`).
   - Monthly revenue trends (`$group` by `{ year: { $year: "$createdAt" }, month: { $month: "$createdAt" } }`, `$sort`).
3. **Admin Dashboard Analytics:**
   - Platform totals (users, sellers by `sellerStatus`, listings by `status`, orders, total revenue).
   - Monthly listing and order trends (`$group` by year/month, `$sort`).
   - Most popular categories by listing count (`$group` by `categoryId`, `$lookup` `categories`, `$sort` descending).
   - Pending seller application counts and approval trends (`$match` / `$group` on `sellerApplications`).
