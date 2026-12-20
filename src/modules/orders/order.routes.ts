import { Router } from "express"
import { authenticate } from "../../middlewares/authenticate.js"
import { authorize } from "../../middlewares/authorize.js"
import { validateBody } from "../../middlewares/validate.js"
import * as orderController from "./order.controller.js"
import {
  createOrderSchema,
  updateOrderStatusSchema,
} from "./order.validation.js"

const router = Router()

// Buyer routes
router.post(
  "/",
  authenticate,
  validateBody(createOrderSchema),
  orderController.createOrder
)

router.get("/my-orders", authenticate, orderController.getMyOrders)

// Seller routes
router.get("/my-sales", authenticate, orderController.getSellerOrders)

// Admin routes
router.get(
  "/",
  authenticate,
  authorize("admin"),
  orderController.getAdminOrders
)

// Order details (buyer, seller, or admin — checked in service)
router.get("/:id", authenticate, orderController.getOrderDetails)

// Semantic status transitions (role + lifecycle checks in service)
router.patch("/:id/ship", authenticate, orderController.shipOrder)

router.patch("/:id/deliver", authenticate, orderController.deliverOrder)

router.patch("/:id/refund", authenticate, orderController.refundOrder)

// Generic status update (role check in service) — e.g. a buyer cancels
// an unpaid order before the seller ships it.
router.patch(
  "/:id/status",
  authenticate,
  validateBody(updateOrderStatusSchema),
  orderController.updateOrderStatus
)

export default router
