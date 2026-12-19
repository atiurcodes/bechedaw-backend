import { Category } from "./category.model.js"
import type {
  CreateCategoryInput,
  UpdateCategoryInput,
} from "./category.validation.js"
import { Listing } from "../listings/listing.model.js"

export async function listCategories(includeInactive: boolean) {
  const filter = includeInactive ? {} : { isActive: true }
  return Category.find(filter).sort({ name: 1 }).lean()
}

export async function getCategoryById(id: string) {
  return Category.findById(id).lean()
}

export async function createCategory(input: CreateCategoryInput) {
  return Category.create(input)
}

export async function updateCategory(id: string, input: UpdateCategoryInput) {
  return Category.findByIdAndUpdate(id, input, {
    new: true,
    runValidators: true,
  }).lean()
}

export async function deleteCategory(id: string) {
  const hasListings = await Listing.exists({ categoryId: id })
  if (hasListings) {
    return { deleted: false as const, reason: "HAS_LISTINGS" as const }
  }

  const deleted = await Category.findByIdAndDelete(id).lean()
  if (!deleted) {
    return { deleted: false as const, reason: "NOT_FOUND" as const }
  }

  return { deleted: true as const, category: deleted }
}
