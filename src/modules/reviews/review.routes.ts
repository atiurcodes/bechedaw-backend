import { Router } from "express"
import { authenticate } from "../../middlewares/authenticate.js"
import { authorize } from "../../middlewares/authorize.js"
import { validateBody } from "../../middlewares/validate.js"
import * as reviewController from "./review.controller.js"
import { createReviewSchema } from "./review.validation.js"

const router = Router()

// Public: reviews for a listing
router.get(
  "/listing/:id",
  reviewController.getListingReviews
)

// Buyer: submit review (only for delivered orders)
router.post(
  "/",
  authenticate,
  validateBody(createReviewSchema),
  reviewController.createReview
)

// Buyer: my reviews
router.get(
  "/mine",
  authenticate,
  reviewController.getMyReviews
)

// Seller: reviews received
router.get(
  "/seller",
  authenticate,
  reviewController.getSellerReviews
)

// Admin: all reviews
router.get(
  "/admin/all",
  authenticate,
  authorize("admin"),
  reviewController.getAdminReviews
)

router.delete(
  "/admin/:id",
  authenticate,
  authorize("admin"),
  reviewController.adminDeleteReview
)

export default router
