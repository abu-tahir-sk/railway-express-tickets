import { z } from "zod"

export const aiChatSchema = z.object({
  message: z.string().trim().min(1, "Message is required").max(1000, "Message is too long"),
  previousInteractionId: z.string().trim().min(1).max(120).optional(),
})

export const aiSmartSearchSchema = z.object({
  query: z.string().trim().min(2, "Search query is too short").max(300, "Search query is too long"),
})

export type AiChatInput = z.infer<typeof aiChatSchema>
export type AiSmartSearchInput = z.infer<typeof aiSmartSearchSchema>
