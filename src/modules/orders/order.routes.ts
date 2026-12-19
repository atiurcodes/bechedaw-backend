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

router.get("/mine", authenticate, orderController.getMyOrders)

// Seller routes
router.get("/seller", authenticate, orderController.getSellerOrders)

// Admin routes
router.get(
  "/admin/all",
  authenticate,
  authorize("admin"),
  orderController.getAdminOrders
)

// Order details (buyer, seller, or admin — checked in service)
router.get("/:id", authenticate, orderController.getOrderDetails)

// Update status (role check in service)
router.patch(
  "/:id/status",
  authenticate,
  validateBody(updateOrderStatusSchema),
  orderController.updateOrderStatus
)

export default router