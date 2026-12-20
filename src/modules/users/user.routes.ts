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

// Static paths above (/wishlist) must precede /:id
router.get(
  "/:id",
  authenticate,
  authorize("admin"),
  userController.getUserDetails
)

export default router
