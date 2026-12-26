import { Router } from "express"
import { authenticate } from "../../middlewares/authenticate.js"
import { authorize } from "../../middlewares/authorize.js"
import { validateBody } from "../../middlewares/validate.js"
import * as userController from "./user.controller.js"
import { z } from "zod"

const router = Router()

const updateBanSchema = z.object({
  isBanned: z.boolean(),
})

const updateSellerStatusSchema = z.object({
  sellerStatus: z.enum(["approved", "rejected"]),
})

// Wishlist (any authenticated user)
router.get(
  "/wishlist",
  authenticate,
  userController.getWishlist
)

router.post(
  "/wishlist/:listingId",
  authenticate,
  userController.toggleWishlist
)

// Current user (static path — must precede /:id)
const updateMeSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    // Empty string is allowed so a saved avatar can be cleared.
    image: z.string().trim().max(500),
    phone: z.string().trim().max(30),
    address: z.string().trim().max(300),
    businessName: z.string().trim().min(2).max(120),
    businessDescription: z.string().trim().min(10).max(2000),
  })
  .partial()

router.get("/me", authenticate, userController.getCurrentUser)

router.patch(
  "/me",
  authenticate,
  validateBody(updateMeSchema),
  userController.updateCurrentUser
)

// Admin only
router.get(
  "/",
  authenticate,
  authorize("admin"),
  userController.getUsers
)

router.patch(
  "/:id/ban",
  authenticate,
  authorize("admin"),
  validateBody(updateBanSchema),
  userController.updateUserBan
)

router.patch(
  "/:id/promote",
  authenticate,
  authorize("admin"),
  userController.promoteUserToSeller
)

router.patch(
  "/:id/seller-status",
  authenticate,
  authorize("admin"),
  validateBody(updateSellerStatusSchema),
  userController.updateSellerStatus
)

// Static paths above (/wishlist) must precede /:id
router.get(
  "/:id",
  authenticate,
  authorize("admin"),
  userController.getUserDetails
)

export default router
