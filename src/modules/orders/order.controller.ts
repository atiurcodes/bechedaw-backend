import type { NextFunction, Request, Response } from "express"
import * as orderService from "./order.service.js"

export async function createOrder(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await orderService.createOrder(req.user!.id, req.body)

    if (!result.created) {
      const messages: Record<string, string> = {
        LISTING_NOT_FOUND: "Listing not found",
        LISTING_NOT_AVAILABLE: "This listing is no longer available",
        CANNOT_BUY_OWN_LISTING: "You cannot purchase your own listing",
        ALREADY_ORDERED:
          "You already have an active order for this listing",
      }
      res.status(400).json({
        success: false,
        message: messages[result.reason] || "Could not create order",
      })
      return
    }

    res.status(201).json({
      success: true,
      message: "Order created successfully",
      data: result.order,
    })
  } catch (error) {
    next(error)
  }
}

export async function getMyOrders(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const orders = await orderService.getMyOrders(req.user!.id)
    res.status(200).json({ success: true, data: orders })
  } catch (error) {
    next(error)
  }
}

export async function getSellerOrders(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const orders = await orderService.getSellerOrders(req.user!.id)
    res.status(200).json({ success: true, data: orders })
  } catch (error) {
    next(error)
  }
}

export async function getOrderDetails(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await orderService.getOrderById(
      String(req.params.id),
      req.user!.id
    )

    if (!result.found) {
      if (result.reason === "FORBIDDEN") {
        res
          .status(403)
          .json({ success: false, message: "Access denied" })
        return
      }
      res
        .status(404)
        .json({ success: false, message: "Order not found" })
      return
    }

    res.status(200).json({ success: true, data: result.order })
  } catch (error) {
    next(error)
  }
}

export async function updateOrderStatus(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await orderService.updateOrderStatus(
      String(req.params.id),
      req.user!.id,
      req.user!.role,
      req.body.status
    )
    if (!result.updated) {
      const messages: Record<
        string,
        { code: number; msg: string }
      > = {
        INVALID_ID: { code: 400, msg: "Invalid order ID" },
        NOT_FOUND: { code: 404, msg: "Order not found" },
        FORBIDDEN: {
          code: 403,
          msg: "You are not authorized to update this order",
        },
        ALREADY_DELIVERED: {
          code: 400,
          msg: "Order is already delivered",
        },
        ORDER_CANCELLED: {
          code: 400,
          msg: "Cancelled orders cannot be updated",
        },
        NOT_READY_TO_SHIP: {
          code: 400,
          msg: "Order must be paid and confirmed before shipping",
        },
        NOT_SHIPPED: {
          code: 400,
          msg: "Order must be shipped before it can be delivered",
        },
      }
      const info =
        messages[result.reason] || { code: 400, msg: "Update failed" }
      res
        .status(info.code)
        .json({ success: false, message: info.msg })
      return
    }

    res.status(200).json({
      success: true,
      message: `Order status updated to ${req.body.status}`,
      data: result.order,
    })
  } catch (error) {
    next(error)
  }
}

// Semantic status endpoints (PATCH /:id/ship, /:id/deliver, /:id/refund):
// force the target status onto the request and delegate to the shared
// handler so every role check + lifecycle guard runs in one place.
function withForcedStatus(status: string) {
  return async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    req.body = { status }
    await updateOrderStatus(req, res, next)
  }
}

export const shipOrder = withForcedStatus("shipped")
export const deliverOrder = withForcedStatus("delivered")
export const refundOrder = withForcedStatus("refunded")

export async function getAdminOrders(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const page = Math.max(1, Number(req.query.page) || 1)
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20))

    const result = await orderService.queryAdminOrders({
      status:
        typeof req.query.status === "string"
          ? req.query.status
          : undefined,
      paymentStatus:
        typeof req.query.paymentStatus === "string"
          ? req.query.paymentStatus
          : undefined,
      search:
        typeof req.query.search === "string"
          ? req.query.search.trim()
          : undefined,
      buyerId:
        typeof req.query.buyerId === "string"
          ? req.query.buyerId.trim()
          : undefined,
      sellerId:
        typeof req.query.sellerId === "string"
          ? req.query.sellerId.trim()
          : undefined,
      from:
        typeof req.query.from === "string"
          ? req.query.from.trim()
          : undefined,
      to:
        typeof req.query.to === "string"
          ? req.query.to.trim()
          : undefined,
      page,
      limit,
    })

    res.status(200).json({
      success: true,
      data: result.orders,
      meta: result.meta,
    })
  } catch (error) {
    next(error)
  }
}