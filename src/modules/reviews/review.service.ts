import { isValidObjectId } from "mongoose"
import { Order } from "../orders/order.model.js"
import { Review } from "./review.model.js"
import type { CreateReviewInput } from "./review.validation.js"

export async function createReview(
  reviewerId: string,
  input: CreateReviewInput
) {
  if (!isValidObjectId(input.orderId)) {
    return {
      created: false as const,
      reason: "INVALID_ORDER_ID" as const,
    }
  }

  const order = await Order.findById(input.orderId)
  if (!order) {
    return {
      created: false as const,
      reason: "ORDER_NOT_FOUND" as const,
    }
  }

  if (order.buyerId !== reviewerId) {
    return {
      created: false as const,
      reason: "FORBIDDEN" as const,
    }
  }

  if (order.status !== "delivered") {
    return {
      created: false as const,
      reason: "ORDER_NOT_DELIVERED" as const,
    }
  }

  const existingReview = await Review.findOne({
    orderId: input.orderId,
  })
  if (existingReview) {
    return {
      created: false as const,
      reason: "ALREADY_REVIEWED" as const,
    }
  }

  const review = await Review.create({
    orderId: input.orderId,
    reviewerId,
    sellerId: order.sellerId,
    listingId: order.listingId,
    rating: input.rating,
    comment: input.comment,
  })

  return { created: true as const, review }
}

export async function getListingReviews(listingId: string) {
  if (!isValidObjectId(listingId)) {
    return []
  }

  return Review.find({ listingId })
    .populate("reviewerId", "name")
    .sort({ createdAt: -1 })
    .lean()
}

export async function getMyReviews(reviewerId: string) {
  return Review.find({ reviewerId })
    .populate("listingId", "title images")
    .sort({ createdAt: -1 })
    .lean()
}

export async function getSellerReviews(sellerId: string) {
  return Review.find({ sellerId })
    .populate("listingId", "title images")
    .populate("reviewerId", "name")
    .sort({ createdAt: -1 })
    .lean()
}

export async function queryAdminReviews(params: {
  page: number
  limit: number
}) {
  const skip = (params.page - 1) * params.limit

  const [reviews, total] = await Promise.all([
    Review.find()
      .populate("listingId", "title images")
      .populate("reviewerId", "name email")
      .populate("sellerId", "name email")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(params.limit)
      .lean(),
    Review.countDocuments(),
  ])

  return {
    reviews,
    meta: {
      page: params.page,
      limit: params.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / params.limit)),
    },
  }
}

export async function adminDeleteReview(reviewId: string) {
  if (!isValidObjectId(reviewId)) {
    return {
      deleted: false as const,
      reason: "INVALID_ID" as const,
    }
  }

  const deleted = await Review.findByIdAndDelete(reviewId)
  if (!deleted) {
    return {
      deleted: false as const,
      reason: "NOT_FOUND" as const,
    }
  }

  return { deleted: true as const }
}
