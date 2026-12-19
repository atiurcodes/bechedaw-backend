import { Router } from "express"
import { authenticate } from "../../middlewares/authenticate.js"
import {
  authorize,
  requireApprovedSeller,
} from "../../middlewares/authorize.js"
import { validateBody } from "../../middlewares/validate.js"
import * as listingController from "./listing.controller.js"
import {
  createListingSchema,
  featureListingSchema,
  updateListingSchema,
  updateListingStatusSchema,
} from "./listing.validation.js"

const router = Router()

// Public routes (static paths MUST come before /:id)
router.get("/", listingController.getPublicListings)
router.get("/featured", listingController.getFeaturedListings)

// Approved Seller routes
router.get(
  "/mine",
  authenticate,
  requireApprovedSeller,
  listingController.getMyListings
)

router.post(
  "/",
  authenticate,
  requireApprovedSeller,
  validateBody(createListingSchema),
  listingController.createListing
)

// Admin routes
router.get(
  "/admin/all",
  authenticate,
  authorize("admin"),
  listingController.getAdminListings
)

router.patch(
  "/:id/status",
  authenticate,
  authorize("admin"),
  validateBody(updateListingStatusSchema),
  listingController.updateListingStatus
)

router.patch(
  "/:id/feature",
  authenticate,
  authorize("admin"),
  validateBody(featureListingSchema),
  listingController.toggleFeatureListing
)

router.delete(
  "/:id/admin",
  authenticate,
  authorize("admin"),
  listingController.adminRemoveListing
)

// Public single listing + Seller owner edit/delete
router.get("/:id", listingController.getListingDetails)

router.patch(
  "/:id",
  authenticate,
  requireApprovedSeller,
  validateBody(updateListingSchema),
  listingController.updateListing
)

router.delete(
  "/:id",
  authenticate,
  requireApprovedSeller,
  listingController.deleteListing
)

export default router
