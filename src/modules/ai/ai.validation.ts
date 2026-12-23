import { z } from "zod"

export const aiChatSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, "Please enter a message.")
    .max(1000, "Message cannot exceed 1000 characters."),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(2000),
      })
    )
    .max(10)
    .optional()
    .default([]),
})

export type AiChatInput = z.infer<typeof aiChatSchema>
