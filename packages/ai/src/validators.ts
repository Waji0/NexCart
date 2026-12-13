import { z } from 'zod'

export const assistantChatInputSchema = z.object({
  message: z.string().min(1, 'Please enter a message').max(600),
  sessionId: z.string().uuid().optional().nullable(),
})

export const productCopyInputSchema = z.object({
  productName: z.string().min(2, 'Product name is required').max(120),
  category: z.string().max(60).optional().default('Electronics'),
  features: z.string().min(3, 'Enter at least one feature').max(600),
  tone: z
    .enum(['energetic', 'minimal', 'technical', 'luxury'])
    .optional()
    .default('minimal'),
})

export const adminInsightsInputSchema = z.object({
  question: z.string().min(3, 'Please enter a question').max(400),
})

export const semanticSearchInputSchema = z.object({
  query: z.string().min(2).max(200),
  limit: z.number().int().min(1).max(24).optional().default(12),
})
