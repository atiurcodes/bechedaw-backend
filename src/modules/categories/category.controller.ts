import type { NextFunction, Request, Response } from "express"
import { isValidObjectId } from "mongoose"
import * as categoryService from "./category.service.js"

export async function getCategories(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const includeInactive = req.query.includeInactive === "true"
    const categories = await categoryService.listCategories(includeInactive)
    res.status(200).json({
      success: true,
      data: categories,
    })
  } catch (error) {
    next(error)
  }
}

export async function getCategory(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = String(req.params.id)
    if (!isValidObjectId(id)) {
      res.status(400).json({ success: false, message: "Invalid category ID" })
      return
    }

    const category = await categoryService.getCategoryById(id)
    if (!category) {
      res.status(404).json({ success: false, message: "Category not found" })
      return
    }

    res.status(200).json({ success: true, data: category })
  } catch (error) {
    next(error)
  }
}

export async function createCategory(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const created = await categoryService.createCategory(req.body)
    res.status(201).json({
      success: true,
      message: "Category created successfully",
      data: created,
    })
  } catch (error) {
    next(error)
  }
}

export async function updateCategory(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = String(req.params.id)
    if (!isValidObjectId(id)) {
      res.status(400).json({ success: false, message: "Invalid category ID" })
      return
    }

    const updated = await categoryService.updateCategory(id, req.body)
    if (!updated) {
      res.status(404).json({ success: false, message: "Category not found" })
      return
    }

    res.status(200).json({
      success: true,
      message: "Category updated successfully",
      data: updated,
    })
  } catch (error) {
    next(error)
  }
}

export async function deleteCategory(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = String(req.params.id)
    if (!isValidObjectId(id)) {
      res.status(400).json({ success: false, message: "Invalid category ID" })
      return
    }

    const result = await categoryService.deleteCategory(id)
    if (!result.deleted) {
      if (result.reason === "HAS_LISTINGS") {
        res.status(409).json({
          success: false,
          message:
            "Cannot delete category because one or more listings are attached to it.",
        })
        return
      }
      res.status(404).json({ success: false, message: "Category not found" })
      return
    }

    res.status(200).json({
      success: true,
      message: "Category deleted successfully",
    })
  } catch (error) {
    next(error)
  }
}
