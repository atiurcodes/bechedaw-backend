import { Router } from "express"
import { validateBody } from "../../middlewares/validate.js"
import * as aiController from "./ai.controller.js"
import { aiChatSchema } from "./ai.validation.js"

const router = Router()

router.post("/chat", validateBody(aiChatSchema), aiController.chat)

export default router
