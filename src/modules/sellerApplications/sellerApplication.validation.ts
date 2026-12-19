import { z } from "zod"

export const createSellerApplicationSchema = z.object({
  businessName: z
    .string()
    .trim()
    .min(2, "Business name must be at least 2 characters")
    .max(100, "Business name cannot exceed 100 characters"),
  businessDescription: z
    .string()
    .trim()
    .min(10, "Business description must be at least 10 characters"),
  nidOrDocument: z
    .string()
    .trim()
    .min(1, "NID or verification document is required"),
})

export const reviewSellerApplicationSchema = z.object({
  status: z.enum(["approved", "rejected"]),
})

export type CreateSellerApplicationInput = z.infer<
  typeof createSellerApplicationSchema
>
export type ReviewSellerApplicationInput = z.infer<
  typeof reviewSellerApplicationSchema
>
