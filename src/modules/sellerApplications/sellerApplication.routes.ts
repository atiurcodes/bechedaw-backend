import { Router } from "express"
import { authenticate } from "../../middlewares/authenticate.js"
import { authorize } from "../../middlewares/authorize.js"
import { validateBody } from "../../middlewares/validate.js"
import * as sellerAppController from "./sellerApplication.controller.js"
import {
  createSellerApplicationSchema,
  reviewSellerApplicationSchema,
} from "./sellerApplication.validation.js"

const router = Router()

router.post(
  "/",
  authenticate,
  authorize("user"),
  validateBody(createSellerApplicationSchema),
  sellerAppController.submitApplication
)

router.get(
  "/me",
  authenticate,
  sellerAppController.getMyApplication
)

router.get(
  "/",
  authenticate,
  authorize("admin"),
  sellerAppController.listApplications
)

router.patch(
  "/:id/review",
  authenticate,
  authorize("admin"),
  validateBody(reviewSellerApplicationSchema),
  sellerAppController.reviewApplication
)

export default router
