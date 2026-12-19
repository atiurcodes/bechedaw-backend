import { Router } from "express"
import { authenticate } from "../../middlewares/authenticate.js"
import * as analyticsController from "./analytics.controller.js"

const router = Router()

router.get("/user", authenticate, analyticsController.getUserStats)

export default router
