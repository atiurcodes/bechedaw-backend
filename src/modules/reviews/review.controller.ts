import type { NextFunction, Request, Response } from "express"
import * as reviewService from "./review.service.js"

export async function createReview(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await reviewService.createReview(
      req.user!.id,
      req.body
    )

    if (!result.created) {
      const messages: Record<string, string> = {
        INVALID_ORDER_ID: "Invalid order ID",
        ORDER_NOT_FOUND: "Order not found",
        FORBIDDEN: "You can only review your own orders",
        ORDER_NOT_DELIVERED: "You can only review delivered orders",
        ALREADY_REVIEWED: "You have already reviewed this order",
      }
      res.status(400).json({
        success: false,
        message:
          messages[result.reason] || "Could not create review",
      })
      return
    }

    res.status(201).json({
      success: true,
      message: "Review submitted successfully",
      data: result.review,
    })
  } catch (error) {
    next(error)
  }
}

export async function getListingReviews(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const reviews = await reviewService.getListingReviews(
      String(req.params.id)
    )
    res.status(200).json({ success: true, data: reviews })
  } catch (error) {
    next(error)
  }
}

export async function getMyReviews(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const reviews = await reviewService.getMyReviews(req.user!.id)
    res.status(200).json({ success: true, data: reviews })
  } catch (error) {
    next(error)
  }
}

export async function getSellerReviews(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const reviews = await reviewService.getSellerReviews(
      req.user!.id
    )
    res.status(200).json({ success: true, data: reviews })
  } catch (error) {
    next(error)
  }
}

export async function getAdminReviews(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const page = Math.max(1, Number(req.query.page) || 1)
    const limit = Math.min(
      50,
      Math.max(1, Number(req.query.limit) || 20)
    )

    const result = await reviewService.queryAdminReviews({
      page,
      limit,
    })

    res.status(200).json({
      success: true,
      data: result.reviews,
      meta: result.meta,
    })
  } catch (error) {
    next(error)
  }
}

export async function adminDeleteReview(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await reviewService.adminDeleteReview(
      String(req.params.id)
    )

    if (!result.deleted) {
      res
        .status(404)
        .json({ success: false, message: "Review not found" })
      return
    }

    res.status(200).json({
      success: true,
      message: "Review removed by admin",
    })
  } catch (error) {
    next(error)
  }
}
