import { isValidObjectId } from "mongoose"
import { Listing } from "../listings/listing.model.js"
import { Payment } from "../payments/payment.model.js"
import { notifyUser } from "../notifications/notification.service.js"
import { Order } from "./order.model.js"
import type { CreateOrderInput } from "./order.validation.js"

export async function createOrder(
  buyerId: string,
  input: CreateOrderInput
) {
  const listing = await Listing.findById(input.listingId)
  if (!listing) {
    return {
      created: false as const,
      reason: "LISTING_NOT_FOUND" as const,
    }
  }

  if (!["active", "approved"].includes(listing.status)) {
    return {
      created: false as const,
      reason: "LISTING_NOT_AVAILABLE" as const,
    }
  }

  if (listing.sellerId === buyerId) {
    return {
      created: false as const,
      reason: "CANNOT_BUY_OWN_LISTING" as const,
    }
  }

  const existingOrder = await Order.findOne({
    listingId: input.listingId,
    buyerId,
    status: { $in: ["pending", "confirmed", "shipped"] },
    paymentStatus: "paid",
  })
  if (existingOrder) {
    return {
      created: false as const,
      reason: "ALREADY_ORDERED" as const,
    }
  }

  const order = await Order.create({
    buyerId,
    sellerId: listing.sellerId,
    listingId: input.listingId,
    amount: listing.price,
    status: "pending",
    paymentStatus: "unpaid",
    shippingAddress: input.shippingAddress,
  })

  await notifyUser({
    userId: listing.sellerId,
    type: "order_placed",
    title: "New order received",
    message: `A buyer placed an order for "${listing.title}" (?${listing.price}).`,
    relatedId: String(order._id),
  })

  return { created: true as const, order }
}

export async function getMyOrders(buyerId: string) {
  return Order.find({ buyerId })
    .populate("listingId", "title images price status")
    .sort({ createdAt: -1 })
    .lean()
}

export async function getSellerOrders(sellerId: string) {
  return Order.find({ sellerId })
    .populate("listingId", "title images price status")
    .populate("buyerId", "name email")
    .sort({ createdAt: -1 })
    .lean()
}

export async function getOrderById(orderId: string, userId: string) {
  if (!isValidObjectId(orderId)) {
    return { found: false as const, reason: "INVALID_ID" as const }
  }

  const order = await Order.findById(orderId)
    .populate("listingId", "title images price status condition location")
    .populate("sellerId", "name email businessName")
    .populate("buyerId", "name email")
    .lean()

  if (!order) {
    return { found: false as const, reason: "NOT_FOUND" as const }
  }

  if (order.buyerId !== userId && order.sellerId !== userId) {
    return { found: false as const, reason: "FORBIDDEN" as const }
  }

  return { found: true as const, order }
}

export async function updateOrderStatus(
  orderId: string,
  userId: string,
  role: string,
  status: string
) {
  if (!isValidObjectId(orderId)) {
    return {
      updated: false as const,
      reason: "INVALID_ID" as const,
    }
  }

  const order = await Order.findById(orderId)
  if (!order) {
    return { updated: false as const, reason: "NOT_FOUND" as const }
  }

  const isSeller = order.sellerId === userId
  const isBuyer = order.buyerId === userId
  const isAdmin = role === "admin"

  if (!isSeller && !isBuyer && !isAdmin) {
    return {
      updated: false as const,
      reason: "FORBIDDEN" as const,
    }
  }

  if (status === "shipped" && !isSeller && !isAdmin) {
    return {
      updated: false as const,
      reason: "FORBIDDEN" as const,
    }
  }

  if (status === "delivered" && !isBuyer && !isSeller && !isAdmin) {
    return {
      updated: false as const,
      reason: "FORBIDDEN" as const,
    }
  }

  if (status === "cancelled" && !isBuyer && !isAdmin) {
    return {
      updated: false as const,
      reason: "FORBIDDEN" as const,
    }
  }

  // Refunds are processed by admins only (payment gateway side).
  if (status === "refunded" && !isAdmin) {
    return {
      updated: false as const,
      reason: "FORBIDDEN" as const,
    }
  }

  // Lifecycle guards: cancelled is terminal, shipping requires a paid +
  // confirmed order, and delivery requires the order to be shipped.
  if (order.status === "cancelled") {
    return {
      updated: false as const,
      reason: "ORDER_CANCELLED" as const,
    }
  }

  if (
    status === "shipped" &&
    !(order.status === "confirmed" && order.paymentStatus === "paid")
  ) {
    return {
      updated: false as const,
      reason: "NOT_READY_TO_SHIP" as const,
    }
  }

  if (
    status === "delivered" &&
    order.status !== "shipped" &&
    order.status !== "delivered"
  ) {
    return {
      updated: false as const,
      reason: "NOT_SHIPPED" as const,
    }
  }

  if (order.status === "delivered" && status !== "refunded") {
    return {
      updated: false as const,
      reason: "ALREADY_DELIVERED" as const,
    }
  }

  order.status = status as typeof order.status

  if (status === "delivered") {
    const listing = await Listing.findById(order.listingId)
    if (listing) {
      listing.status = "sold"
      await listing.save()
    }
  }

  if (status === "cancelled" || status === "refunded") {
    if (order.paymentStatus === "paid") {
      order.paymentStatus = "refunded"

      // Reflect the refund in the payments ledger so transaction
      // history stays consistent with the order state.
      await Payment.updateOne(
        { orderId: order._id, status: "paid" },
        { $set: { status: "refunded" } }
      )
    }
  }

  await order.save()

  if (status === "shipped" || status === "delivered" || status === "refunded") {
    await notifyUser({
      userId: order.buyerId,
      type: "order_status",
      title: `Order ${status}`,
      message: `Your order #${String(order._id).slice(-6)} has been marked as ${status}.`,
      relatedId: String(order._id),
    })
  }
  if (status === "delivered" || status === "cancelled") {
    await notifyUser({
      userId: order.sellerId,
      type: "order_status",
      title: `Order ${status}`,
      message: `Order #${String(order._id).slice(-6)} was marked as ${status}.`,
      relatedId: String(order._id),
    })
  }

  return { updated: true as const, order }
}

export async function queryAdminOrders(params: {
  status?: string
  paymentStatus?: string
  search?: string
  buyerId?: string
  sellerId?: string
  from?: string
  to?: string
  page: number
  limit: number
}) {
  const filter: Record<string, unknown> = {}

  if (params.status) filter.status = params.status
  if (params.paymentStatus) filter.paymentStatus = params.paymentStatus
  if (params.buyerId) filter.buyerId = params.buyerId
  if (params.sellerId) filter.sellerId = params.sellerId

  if (params.from || params.to) {
    const createdAt: Record<string, Date> = {}
    const from = params.from ? new Date(params.from) : null
    const to = params.to ? new Date(params.to) : null
    if (from && !Number.isNaN(from.getTime())) createdAt.$gte = from
    if (to && !Number.isNaN(to.getTime())) createdAt.$lte = to
    if (Object.keys(createdAt).length > 0) filter.createdAt = createdAt
  }

  if (params.search) {
    const regex = new RegExp(
      params.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      "i"
    )
    filter.$or = [{ buyerId: regex }, { sellerId: regex }]
  }

  const skip = (params.page - 1) * params.limit

  const [orders, total] = await Promise.all([
    Order.find(filter)
      .populate("listingId", "title images price")
      .populate("buyerId", "name email")
      .populate("sellerId", "name email")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(params.limit)
      .lean(),
    Order.countDocuments(filter),
  ])

  return {
    orders,
    meta: {
      page: params.page,
      limit: params.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / params.limit)),
    },
  }
}