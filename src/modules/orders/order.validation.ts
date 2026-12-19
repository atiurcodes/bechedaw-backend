import { isValidObjectId } from "mongoose"
import { z } from "zod"

export const createOrderSchema = z.object({
  listingId: z
    .string()
    .refine((val) => isValidObjectId(val), "Invalid listing ID"),
  shippingAddress: z
    .string()
    .trim()
    .min(10, "Shipping address must be at least 10 characters"),
})

export const updateOrderStatusSchema = z.object({
  status: z.enum([
    "pending",
    "confirmed",
    "shipped",
    "delivered",
    "cancelled",
    "refunded",
  ]),
})

export type CreateOrderInput = z.infer<typeof createOrderSchema>