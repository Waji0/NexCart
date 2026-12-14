import { createServerFn } from '@tanstack/react-start'
import { getRequestHeaders } from '@tanstack/react-start/server'
import { z } from 'zod'
import { isStaffRole } from '@nexcart/core/roles'
import { desc, eq } from '@nexcart/db'
import { faqs } from '@nexcart/db/schema'
import { getAuth } from '../../lib/auth'
import { getDb } from '../../lib/db'
import { enforceRateLimitAsync } from '../../lib/rate-limit.server'
import { requireUserId } from '../account/account-helpers.server'

export interface ProductQuestionItem {
  id: string
  question: string
  answerMarkdown: string
  isPublished: boolean
  createdAt: string
}

const listQuestionsSchema = z.object({
  productId: z.string().uuid(),
})

const askQuestionSchema = z.object({
  productId: z.string().uuid(),
  question: z
    .string()
    .min(8, 'Please enter at least 8 characters for your question.')
    .max(400),
})

const answerQuestionSchema = z.object({
  questionId: z.string().uuid(),
  answerMarkdown: z
    .string()
    .min(5, 'Answer must be at least 5 characters.')
    .max(2000),
})

function productFaqCategory(productId: string): string {
  return `product:${productId}`
}

export const getProductQuestionsFn = createServerFn({ method: 'GET' })
  .validator((raw: unknown) => listQuestionsSchema.parse(raw))
  .handler(async ({ data }): Promise<ProductQuestionItem[]> => {
    const db = getDb()
    let isStaff = false
    try {
      const headers = getRequestHeaders()
      const session = await getAuth().api.getSession({ headers })
      const role = (session?.user as { role?: string } | undefined)?.role
      isStaff = isStaffRole(role)
    } catch {
      isStaff = false
    }

    const rows = await db
      .select()
      .from(faqs)
      .where(eq(faqs.category, productFaqCategory(data.productId)))
      .orderBy(desc(faqs.createdAt))

    const visible = isStaff ? rows : rows.filter((row) => row.isPublished)

    return visible.map((row) => ({
      id: row.id,
      question: row.question,
      answerMarkdown: row.answerMarkdown,
      isPublished: row.isPublished,
      createdAt: row.createdAt.toISOString(),
    }))
  })

export const askProductQuestionFn = createServerFn({ method: 'POST' })
  .validator((raw: unknown) => askQuestionSchema.parse(raw))
  .handler(async ({ data }) => {
    await requireUserId()
    await enforceRateLimitAsync({
      namespace: 'product-qa-ask',
      limit: 10,
      windowMs: 60_000,
    })

    const db = getDb()
    const [created] = await db
      .insert(faqs)
      .values({
        category: productFaqCategory(data.productId),
        question: data.question.trim(),
        answerMarkdown: '',
        isPublished: false,
      })
      .returning()

    return {
      id: created?.id ?? '',
      status: 'pending' as const,
    }
  })

export const answerProductQuestionFn = createServerFn({ method: 'POST' })
  .validator((raw: unknown) => answerQuestionSchema.parse(raw))
  .handler(async ({ data }) => {
    const headers = getRequestHeaders()
    const session = await getAuth().api.getSession({ headers })
    const role = (session?.user as { role?: string } | undefined)?.role
    if (!session || !isStaffRole(role)) {
      throw new Error('FORBIDDEN: Staff or admin permissions required.')
    }

    const db = getDb()
    await db
      .update(faqs)
      .set({
        answerMarkdown: data.answerMarkdown.trim(),
        isPublished: true,
      })
      .where(eq(faqs.id, data.questionId))

    return { ok: true }
  })
