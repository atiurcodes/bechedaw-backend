import type { NextFunction, Request, Response } from "express"
import * as paymentService from "./payment.service.js"

const checkoutErrorMessages: Record<
  string,
  { code: number; msg: string }
> = {
  INVALID_ID: { code: 400, msg: "Invalid order ID" },
  GATEWAY_NOT_CONFIGURED: {
    code: 503,
    msg: "Payment gateway is not configured yet",
  },
  NOT_FOUND: { code: 404, msg: "Order not found" },
  FORBIDDEN: { code: 403, msg: "Access denied" },
  ORDER_NOT_PAYABLE: {
    code: 400,
    msg: "This order can no longer be paid",
  },
  ALREADY_PAID: { code: 400, msg: "Order is already paid" },
  LISTING_NOT_FOUND: { code: 404, msg: "Listing not found" },
  LISTING_SOLD: {
    code: 409,
    msg: "This listing has already been sold",
  },
  SESSION_NOT_CREATED: {
    code: 502,
    msg: "Could not create checkout session",
  },
}

export async function createCheckoutSession(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await paymentService.createCheckoutSession(
      req.body.orderId,
      req.user!.id
    )

    if (!result.created) {
      const info = checkoutErrorMessages[result.reason] || {
        code: 400,
        msg: "Could not start checkout",
      }
      res
        .status(info.code)
        .json({ success: false, message: info.msg })
      return
    }

    res.status(201).json({
      success: true,
      message: "Checkout session created",
      data: {
        url: result.url,
        sessionId: result.sessionId,
        orderId: result.orderId,
      },
    })
  } catch (error) {
    next(error)
  }
}

export async function stripeWebhook(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rawBody = Buffer.isBuffer(req.body)
      ? req.body
      : Buffer.from("")

    const result = await paymentService.handleStripeWebhook(
      rawBody,
      req.header("stripe-signature") ?? undefined
    )

    if (!result.handled) {
      const messages: Record<string, { code: number; msg: string }> = {
        GATEWAY_NOT_CONFIGURED: {
          code: 503,
          msg: "Payment gateway is not configured yet",
        },
        WEBHOOK_NOT_CONFIGURED: {
          code: 503,
          msg: "Stripe webhook secret is not configured",
        },
        MISSING_SIGNATURE: {
          code: 400,
          msg: "Missing stripe-signature header",
        },
        INVALID_SIGNATURE: {
          code: 400,
          msg: "Invalid stripe-signature header",
        },
      }
      const info = messages[result.reason] || {
        code: 400,
        msg: "Webhook rejected",
      }
      res
        .status(info.code)
        .json({ success: false, message: info.msg })
      return
    }

    res.status(200).json({ success: true, received: true })
  } catch (error) {
    next(error)
  }
}

export async function verifySession(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await paymentService.verifySession(
      String(req.params.sessionId),
      req.user!.id,
      req.user!.role
    )

    if (!result.found) {
      const messages: Record<string, { code: number; msg: string }> = {
        GATEWAY_NOT_CONFIGURED: {
          code: 503,
          msg: "Payment gateway is not configured yet",
        },
        NOT_FOUND: { code: 404, msg: "Checkout session not found" },
        NOT_LINKED: {
          code: 400,
          msg: "Checkout session is not linked to an order",
        },
        ORDER_NOT_FOUND: { code: 404, msg: "Order not found" },
        FORBIDDEN: { code: 403, msg: "Access denied" },
      }
      const info = messages[result.reason] || {
        code: 400,
        msg: "Verification failed",
      }
      res
        .status(info.code)
        .json({ success: false, message: info.msg })
      return
    }

    res.status(200).json({
      success: true,
      data: {
        paid: result.paid,
        orderId: result.orderId,
        status: result.status,
        paymentStatus: result.paymentStatus,
      },
    })
  } catch (error) {
    next(error)
  }
}

export async function getMyPayments(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const payments = await paymentService.getMyPayments(req.user!.id)
    res.status(200).json({ success: true, data: payments })
  } catch (error) {
    next(error)
  }
}

export async function getAllPayments(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const page = Math.max(1, Number(req.query.page) || 1)
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20))

    const result = await paymentService.queryAllPayments({
      status:
        typeof req.query.status === "string"
          ? req.query.status
          : undefined,
      search:
        typeof req.query.search === "string"
          ? req.query.search.trim()
          : undefined,
      page,
      limit,
    })

    res.status(200).json({
      success: true,
      data: result.payments,
      meta: result.meta,
    })
  } catch (error) {
    next(error)
  }
}
