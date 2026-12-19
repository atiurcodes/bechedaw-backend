import { isValidObjectId } from "mongoose"
import { z } from "zod"

export const createReviewSchema = z.object({
  orderId: z
    .string()
    .refine((val) => isValidObjectId(val), "Invalid order ID"),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z
    .string()
    .trim()
    .min(3, "Comment must be at least 3 characters")
    .max(1000, "Comment cannot exceed 1000 characters"),
})

export type CreateReviewInput = z.infer<typeof createReviewSchema>
