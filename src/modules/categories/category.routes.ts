import { Router } from "express"
import { authenticate } from "../../middlewares/authenticate.js"
import { authorize } from "../../middlewares/authorize.js"
import { validateBody } from "../../middlewares/validate.js"
import * as categoryController from "./category.controller.js"
import {
  createCategorySchema,
  updateCategorySchema,
} from "./category.validation.js"

const router = Router()

router.get("/", categoryController.getCategories)
router.get("/:id", categoryController.getCategory)

router.post(
  "/",
  authenticate,
  authorize("admin"),
  validateBody(createCategorySchema),
  categoryController.createCategory
)

router.patch(
  "/:id",
  authenticate,
  authorize("admin"),
  validateBody(updateCategorySchema),
  categoryController.updateCategory
)

router.delete(
  "/:id",
  authenticate,
  authorize("admin"),
  categoryController.deleteCategory
)

export default router
