import { isValidObjectId } from "mongoose"
import { z } from "zod"

export const createCheckoutSessionSchema = z.object({
  orderId: z
    .string()
    .refine((val) => isValidObjectId(val), "Invalid order ID"),
})

export type CreateCheckoutSessionInput = z.infer<
  typeof createCheckoutSessionSchema
>
