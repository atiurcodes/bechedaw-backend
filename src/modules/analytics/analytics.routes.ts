import { Router } from "express"
import { authenticate } from "../../middlewares/authenticate.js"
import { authorize } from "../../middlewares/authorize.js"
import * as analyticsController from "./analytics.controller.js"

const router = Router()

router.get("/user", authenticate, analyticsController.getUserStats)
router.get(
  "/seller",
  authenticate,
  analyticsController.getSellerStats
)
router.get(
  "/admin",
  authenticate,
  authorize("admin"),
  analyticsController.getAdminStats
)

export default router
