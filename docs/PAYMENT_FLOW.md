# Payment Flow & Order Lifecycle (`api/`)

This document defines the **proposed implementation flow** for Stripe payments and order state transitions, reconciling minor wording differences in the assignment prompt.

---

## 1. Reconciled Order & Payment Lifecycle

> **Design Note:** The assignment's *Example Workflow* mentions creating an order after payment and marking an order *"completed"*, whereas the *Payment Workflow* describes confirming shipping at checkout before redirecting to the gateway, preventing payment on cancelled/invalid orders, and updating the order to `paymentStatus: paid` and `status: confirmed`. Additionally, the `orders.status` schema enum defines `pending | confirmed | shipped | delivered | cancelled | refunded` (with no `completed` value).
>
> Accordingly, the **proposed implementation flow** creates the order at checkout in `pending` / `unpaid` state and uses `delivered` as the final fulfillment state.

```mermaid
stateDiagram-v2
    [*] --> Pending_Unpaid: Checkout confirmed (POST /api/orders)
    Pending_Unpaid --> Confirmed_Paid: Stripe webhook verified
    Pending_Unpaid --> Cancelled: Cancelled before payment
    Pending_Unpaid --> Pending_Failed: Stripe payment failed
    Confirmed_Paid --> Shipped_Paid: Seller marks shipped
    Shipped_Paid --> Delivered_Paid: Buyer marks delivered
    Confirmed_Paid --> Refunded: Admin processes refund
    Delivered_Paid --> [*]: Unlocks single buyer review
```

---

## 2. Step-by-Step Stripe Payment Flow

```mermaid
sequenceDiagram
    participant Buyer as Buyer (web/)
    participant API as api/ (Express)
    participant DB as MongoDB
    participant Stripe as Stripe

    Buyer->>API: POST /api/orders (listingId, shippingAddress)
    API->>DB: Fetch listing (verify active & unsold, read price)
    API->>DB: Create order (status: pending, paymentStatus: unpaid, amount: listing.price)
    API-->>Buyer: 201 Created (orderId)

    Buyer->>API: POST /api/payments/create-checkout-session (orderId)
    API->>DB: Verify order exists, belongs to buyer, not cancelled, not paid
    API->>Stripe: Create Checkout Session (amount from DB, metadata.orderId)
    API-->>Buyer: Checkout Session URL
    Buyer->>Stripe: Completes payment

    Stripe->>API: POST /api/payments/webhook (raw body + stripe-signature)
    API->>API: Verify webhook signature (STRIPE_WEBHOOK_SECRET)
    API->>DB: Check no existing paid payment for orderId (idempotency)
    API->>DB: Insert payments record (unique transactionId, status: paid)
    API->>DB: Update order (paymentStatus: paid, status: confirmed)
    API->>DB: Update listing (status: sold)
    API-->>Stripe: 200 OK
```

---

## 3. Mandatory Payment Safeguards

1. **Server-Side Amount Lookup:** `POST /api/orders` and `POST /api/payments/create-checkout-session` must read `listing.price` / `order.amount` from MongoDB and never accept amounts from `req.body`.
2. **Invalid/Cancelled Order Guard:** Reject payment initiation if `order.status === "cancelled"`, `order.paymentStatus === "paid"`, or `listing.status === "sold"`.
3. **Duplicate Payment Prevention:** Before inserting a `paid` record in `payments`, verify no `payments` document with `{ orderId, status: "paid" }` already exists, and enforce `transactionId` uniqueness.
4. **Server-Side Verification Only:** Never trust frontend query params (such as `?success=true`) to mark an order as paid; only Stripe webhook signature verification (or server-side `stripe.checkout.sessions.retrieve` verification) may update `paymentStatus` to `paid`.
5. **Payment History Visibility:** Expose payment records appropriately to buyers, sellers (for their sales), and admins (platform-wide).

---

## 4. `OPEN DECISION`: Currency Configuration

- The assignment's AI example references `BDT`, while **Stripe** is the selected payment gateway.
- Confirm whether listing prices and Stripe Checkout Sessions will operate in `BDT` or `USD` (depending on Stripe test-mode currency support for your account).
