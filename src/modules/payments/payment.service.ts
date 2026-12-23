import Stripe from "stripe"
import { isValidObjectId, Types } from "mongoose"
import { env } from "../../config/env.js"
import { getMongoDb } from "../../config/db.js"
import { Listing } from "../listings/listing.model.js"
import { Order } from "../orders/order.model.js"
import { notifyUser } from "../notifications/notification.service.js"
import { Payment } from "./payment.model.js"

let stripeClient: Stripe | null = null

// Lazily create the Stripe client so the API boots without keys configured.
function getStripe(): Stripe | null {
  if (!env.STRIPE_SECRET_KEY) return null
  if (!stripeClient) {
    stripeClient = new Stripe(env.STRIPE_SECRET_KEY)
  }
  return stripeClient
}

export async function createCheckoutSession(
  orderId: string,
  userId: string
) {
  if (!isValidObjectId(orderId)) {
    return { created: false as const, reason: "INVALID_ID" as const }
  }

  const stripe = getStripe()
  if (!stripe) {
    return {
      created: false as const,
      reason: "GATEWAY_NOT_CONFIGURED" as const,
    }
  }

  const order = await Order.findById(orderId).lean()
  if (!order) {
    return { created: false as const, reason: "NOT_FOUND" as const }
  }
  if (order.buyerId !== userId) {
    return { created: false as const, reason: "FORBIDDEN" as const }
  }
  if (order.status === "cancelled" || order.status === "refunded") {
    return {
      created: false as const,
      reason: "ORDER_NOT_PAYABLE" as const,
    }
  }
  if (order.paymentStatus === "paid") {
    return { created: false as const, reason: "ALREADY_PAID" as const }
  }

  const listing = await Listing.findById(order.listingId).lean()
  if (!listing) {
    return {
      created: false as const,
      reason: "LISTING_NOT_FOUND" as const,
    }
  }
  if (listing.status === "sold") {
    return { created: false as const, reason: "LISTING_SOLD" as const }
  }

  // Amount always comes from the DB (never from the request body).
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: env.STRIPE_CURRENCY,
          unit_amount: Math.round(order.amount * 100),
          product_data: {
            name: listing.title,
            description: listing.description.slice(0, 200),
          },
        },
      },
    ],
    metadata: { orderId: String(order._id) },
    client_reference_id: String(order._id),
    success_url: `${env.CLIENT_URL}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${env.CLIENT_URL}/payment/cancel?orderId=${order._id}&listingId=${listing._id}`,
  })

  if (!session.url) {
    return {
      created: false as const,
      reason: "SESSION_NOT_CREATED" as const,
    }
  }

  return {
    created: true as const,
    url: session.url,
    sessionId: session.id,
    orderId: String(order._id),
  }
}

/**
 * Idempotently record a successful payment: insert the payments document
 * (unique transactionId), mark the order paid + confirmed, and mark the
 * listing sold. Safe to call from both the webhook and session verification.
 */
async function fulfillPaidSession(session: Stripe.Checkout.Session) {
  const orderId = session.metadata?.orderId || session.client_reference_id
  if (!orderId || !isValidObjectId(orderId)) {
    return { fulfilled: false as const, reason: "NO_ORDER" as const }
  }

  const order = await Order.findById(orderId)
  if (!order) {
    return {
      fulfilled: false as const,
      reason: "ORDER_NOT_FOUND" as const,
    }
  }

  // Duplicate-payment guard: one paid record per order, plus a unique
  // transactionId index so concurrent webhooks cannot double-insert.
  const existingPayment = await Payment.findOne({
    orderId: order._id,
    status: "paid",
  })

  if (!existingPayment) {
    const transactionId =
      (typeof session.payment_intent === "string" &&
        session.payment_intent) ||
      session.id
    try {
      await Payment.create({
        transactionId,
        stripeSessionId: session.id,
        orderId: order._id,
        buyerId: order.buyerId,
        sellerId: order.sellerId,
        // Server-side amount lookup (order.amount), never session input.
        amount: order.amount,
        currency: session.currency || env.STRIPE_CURRENCY,
        status: "paid",
        paidAt: new Date(),
      })
    } catch (error) {
      // 11000 = duplicate key: another webhook already inserted this record.
      const code = (error as { code?: number }).code
      if (code !== 11000) throw error
    }
  }

  if (order.paymentStatus !== "paid") {
    order.paymentStatus = "paid"
    if (order.status === "pending") {
      order.status = "confirmed"
    }
    await order.save()

    await Promise.all([
      notifyUser({
        userId: order.buyerId,
        type: "payment_success",
        title: "Payment successful",
        message: `Your payment of ?${order.amount} for order #${String(order._id).slice(-6)} was confirmed.`,
        relatedId: String(order._id),
      }),
      notifyUser({
        userId: order.sellerId,
        type: "payment_success",
        title: "Order payment confirmed",
        message: `Payment received for order #${String(order._id).slice(-6)}. You can now ship the item.`,
        relatedId: String(order._id),
      }),
    ])
  }

  // Cancelled orders keep their status (admin handles the refund), so only
  // live orders flip the listing to sold.
  if (order.status !== "cancelled" && order.status !== "refunded") {
    await Listing.updateOne(
      { _id: order.listingId, status: { $ne: "sold" } },
      { $set: { status: "sold" } }
    )
  }

  return { fulfilled: true as const, orderId: String(order._id) }
}

export async function handleStripeWebhook(
  rawBody: Buffer,
  signature: string | undefined
) {
  const stripe = getStripe()
  if (!stripe) {
    return {
      handled: false as const,
      reason: "GATEWAY_NOT_CONFIGURED" as const,
    }
  }
  if (!env.STRIPE_WEBHOOK_SECRET) {
    return {
      handled: false as const,
      reason: "WEBHOOK_NOT_CONFIGURED" as const,
    }
  }
  if (!signature) {
    return {
      handled: false as const,
      reason: "MISSING_SIGNATURE" as const,
    }
  }

  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(
      rawBody,
      signature,
      env.STRIPE_WEBHOOK_SECRET
    )
  } catch {
    return {
      handled: false as const,
      reason: "INVALID_SIGNATURE" as const,
    }
  }

  if (
    event.type === "checkout.session.completed" ||
    event.type === "checkout.session.async_payment_succeeded"
  ) {
    const session = event.data.object as Stripe.Checkout.Session
    if (session.payment_status !== "paid") {
      return { handled: true as const, ignored: true as const }
    }
    await fulfillPaidSession(session)
    return { handled: true as const, ignored: false as const }
  }

  // All other event types are acknowledged so Stripe stops retrying.
  return { handled: true as const, ignored: true as const }
}

export async function verifySession(
  sessionId: string,
  userId: string,
  role: string
) {
  const stripe = getStripe()
  if (!stripe) {
    return {
      found: false as const,
      reason: "GATEWAY_NOT_CONFIGURED" as const,
    }
  }

  let session: Stripe.Checkout.Session
  try {
    session = await stripe.checkout.sessions.retrieve(sessionId)
  } catch {
    return { found: false as const, reason: "NOT_FOUND" as const }
  }

  const orderId = session.metadata?.orderId || session.client_reference_id
  if (!orderId || !isValidObjectId(orderId)) {
    return { found: false as const, reason: "NOT_LINKED" as const }
  }

  const order = await Order.findById(orderId)
  if (!order) {
    return { found: false as const, reason: "ORDER_NOT_FOUND" as const }
  }
  if (order.buyerId !== userId && role !== "admin") {
    return { found: false as const, reason: "FORBIDDEN" as const }
  }

  // Server-side verification: if the webhook has not landed yet, confirm
  // directly with Stripe and heal the order/payment records.
  if (session.payment_status === "paid") {
    await fulfillPaidSession(session)
  }

  return {
    found: true as const,
    paid: order.paymentStatus === "paid",
    orderId: String(order._id),
    status: order.status,
    paymentStatus: order.paymentStatus,
  }
}

export async function getMyPayments(userId: string) {
  return Payment.find({
    $or: [{ buyerId: userId }, { sellerId: userId }],
  })
    .populate("orderId", "status paymentStatus amount shippingAddress")
    .sort({ createdAt: -1 })
    .lean()
}

export async function queryAllPayments(params: {
  status?: string
  search?: string
  page: number
  limit: number
}) {
  const filter: Record<string, unknown> = {}
  if (params.status) filter.status = params.status

  if (params.search) {
    const term = params.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    const clauses: Record<string, unknown>[] = [
      { transactionId: { $regex: term, $options: "i" } },
    ]
    if (isValidObjectId(params.search.trim())) {
      clauses.push({ orderId: new Types.ObjectId(params.search.trim()) })
    }
    filter.$or = clauses
  }

  const [payments, total] = await Promise.all([
    Payment.find(filter)
      .populate("orderId", "status paymentStatus")
      .sort({ createdAt: -1 })
      .skip((params.page - 1) * params.limit)
      .limit(params.limit)
      .lean(),
    Payment.countDocuments(filter),
  ])

  // Payments store raw user ids — resolve buyer/seller names for display.
  const db = getMongoDb()
  const userIds = [
    ...new Set(payments.flatMap((p) => [p.buyerId, p.sellerId])),
  ]
  const objectIds = userIds
    .filter((id) => isValidObjectId(id))
    .map((id) => new Types.ObjectId(id))
  const users = objectIds.length
    ? await db
        .collection("user")
        .find({ _id: { $in: objectIds } })
        .project({ name: 1, email: 1 })
        .toArray()
    : []
  const userMap = new Map(
    users.map((u) => [
      String(u._id),
      { name: u.name, email: u.email },
    ])
  )

  const data = payments.map((p) => ({
    ...p,
    buyerId: userMap.get(String(p.buyerId)) ?? p.buyerId,
    sellerId: userMap.get(String(p.sellerId)) ?? p.sellerId,
  }))

  return {
    payments: data,
    meta: {
      page: params.page,
      limit: params.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / params.limit)),
    },
  }
}
