import { isValidObjectId } from "mongoose"
import { z } from "zod"

export const LISTING_CONDITIONS = [
  "new",
  "like-new",
  "used",
  "refurbished",
] as const

export const createListingSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Title must be at least 3 characters")
    .max(150, "Title cannot exceed 150 characters"),
  description: z
    .string()
    .trim()
    .min(10, "Description must be at least 10 characters"),
  images: z
    .array(z.string().trim().min(1))
    .min(1, "At least one product image is required")
    .max(8, "Maximum 8 images allowed"),
  price: z.coerce.number().positive("Price must be greater than 0"),
  categoryId: z
    .string()
    .refine((val) => isValidObjectId(val), "Invalid category ID"),
  condition: z.enum(LISTING_CONDITIONS),
  location: z.string().trim().min(2, "Location is required"),
})

export const updateListingSchema = createListingSchema.partial()

export const updateListingStatusSchema = z.object({
  status: z.enum(["active", "approved", "rejected"]),
})

export const featureListingSchema = z.object({
  isFeatured: z.boolean(),
})

export type CreateListingInput = z.infer<typeof createListingSchema>
export type UpdateListingInput = z.infer<typeof updateListingSchema>
