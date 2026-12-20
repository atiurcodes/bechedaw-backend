import { Router } from "express"
import { authenticate } from "../../middlewares/authenticate.js"
import { authorize } from "../../middlewares/authorize.js"
import { validateBody } from "../../middlewares/validate.js"
import * as paymentController from "./payment.controller.js"
import { createCheckoutSessionSchema } from "./payment.validation.js"

const router = Router()

// Buyer (order owner): start Stripe Checkout for an unpaid order
router.post(
  "/create-checkout-session",
  authenticate,
  validateBody(createCheckoutSessionSchema),
  paymentController.createCheckoutSession
)

// Buyer (order owner): confirm session status server-side
router.get(
  "/verify/:sessionId",
  authenticate,
  paymentController.verifySession
)

// Authenticated: buyer + seller payment history
router.get(
  "/my-payments",
  authenticate,
  paymentController.getMyPayments
)

// Admin: platform-wide payment transactions
router.get(
  "/",
  authenticate,
  authorize("admin"),
  paymentController.getAllPayments
)

// NOTE: the Stripe webhook is intentionally NOT registered here. It needs the
// raw request body for signature verification, so app.ts mounts it with
// express.raw() BEFORE express.json() runs.
export const stripeWebhookHandler = paymentController.stripeWebhook

export default router
