import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import {
  adminInsightsInputSchema,
  assistantChatInputSchema,
  createChatCompletion,
  PRODUCT_COPY_SYSTEM_PROMPT,
  productCopyInputSchema,
  semanticSearchInputSchema,
  SHOPPING_ASSISTANT_SYSTEM_PROMPT,
  STORE_POLICIES_CONTEXT,
} from '@nexcart/ai'
import { formatPrice } from '@nexcart/core/currency'
import { and, asc, desc, eq } from '@nexcart/db'
import {
  aiChatMessages,
  aiChatSessions,
  inventoryRecords,
  orders,
  products,
  productVariants,
  reviews,
} from '@nexcart/db/schema'
import { logAuditEvent } from '../../lib/audit'
import { getDb } from '../../lib/db'
import { enforceRateLimit, enforceRateLimitAsync } from '../../lib/rate-limit.server'
import { getCachedJson, setCachedJson } from '../../lib/redis.server'
import { getOptionalUserId } from '../account/account-helpers.server'
import { requireAdminUser } from '../admin/admin-helpers.server'
import {
  indexAllCatalogEmbeddings,
  retrieveRelevantCatalogProducts,
} from './ai-helpers.server'
import type {
  AdminInsightResponse,
  AiProductCard,
  AiReviewSummaryResult,
  AssistantChatResponse,
  GeneratedProductCopy,
  GiftFinderResponse,
} from './types'

const reviewSummarySchema = z.object({
  productId: z.string().uuid(),
})

const giftFinderSchema = z.object({
  recipient: z.string().min(1).max(80),
  vibe: z.string().min(1).max(100),
  maxBudgetDollars: z.number().min(10).max(5000).optional().nullable(),
  occasion: z.string().max(80).optional().default(''),
})

export const semanticSearchFn = createServerFn({ method: 'GET' })
  .validator((raw: unknown) => semanticSearchInputSchema.parse(raw))
  .handler(
    async ({
      data,
    }): Promise<{ products: AiProductCard[]; mode: 'openai' | 'local' }> => {
      enforceRateLimit({
        namespace: 'ai-semantic-search',
        limit: 30,
        windowMs: 60_000,
      })

      return retrieveRelevantCatalogProducts(data.query, data.limit)
    },
  )

export const chatWithAssistantFn = createServerFn({ method: 'POST' })
  .validator((raw: unknown) => assistantChatInputSchema.parse(raw))
  .handler(async ({ data }): Promise<AssistantChatResponse> => {
    enforceRateLimit({
      namespace: 'ai-assistant',
      limit: 20,
      windowMs: 60_000,
    })

    const db = getDb()
    const userId = await getOptionalUserId()
    const message = data.message.trim()

    let sessionId = data.sessionId ?? null
    if (!sessionId) {
      const [created] = await db
        .insert(aiChatSessions)
        .values({
          userId,
          title: message.slice(0, 60),
        })
        .returning()
      sessionId = created?.id ?? null
    }

    if (sessionId) {
      await db.insert(aiChatMessages).values({
        sessionId,
        role: 'user',
        content: message,
      })
    }

    const { products: retrieved } = await retrieveRelevantCatalogProducts(
      message,
      4,
    )

    const lower = message.toLowerCase()
    const isPolicyQuestion =
      lower.includes('return') ||
      lower.includes('shipping') ||
      lower.includes('refund') ||
      lower.includes('warranty') ||
      lower.includes('coupon') ||
      lower.includes('promo')

    const isOrderQuestion =
      lower.includes('order') ||
      lower.includes('track') ||
      lower.includes('delivery')

    let orderContext = ''
    if (isOrderQuestion && userId) {
      const [latestOrder] = await db
        .select()
        .from(orders)
        .where(eq(orders.userId, userId))
        .orderBy(desc(orders.createdAt))
        .limit(1)

      if (latestOrder) {
        orderContext = `User's latest order: #${latestOrder.orderNumber}, status: ${latestOrder.status}, total: ${formatPrice(latestOrder.totalCents, latestOrder.currency)}.`
      }
    }

    const catalogContext = retrieved
      .map(
        (p) =>
          `- ${p.title} (${p.brand ?? 'NexCart'}) | ${formatPrice(p.basePriceCents, p.currency)} | ${p.inStock ? 'In stock' : 'Out of stock'} | ${p.shortDescription ?? ''}`,
      )
      .join('\n')

    let fallbackAnswer: string
    if (isOrderQuestion) {
      fallbackAnswer = orderContext
        ? `${orderContext} You can inspect full tracking details in your Account Orders page.`
        : 'Sign in to check your live order status, or open your order confirmation link directly to view the tracking timeline.'
    } else if (isPolicyQuestion) {
      fallbackAnswer =
        'Standard Shipping is $6.99 (free on orders $75+, 4–6 business days) and Express Shipping is $18.99 (1–2 business days). We offer 30-day hassle-free returns and a 2-year hardware warranty. You can also try promo codes WELCOME10, SAVE20, or FREESHIP at checkout!'
    } else if (retrieved.length > 0) {
      const top = retrieved[0]
      fallbackAnswer = `Based on our catalog, I recommend **${top?.title}** (${formatPrice(top?.basePriceCents ?? 0)})${retrieved.length > 1 ? ` along with ${retrieved.length - 1} other matching option${retrieved.length === 2 ? '' : 's'} below` : ''}. Click any card to inspect full specs or add it to your cart.`
    } else {
      fallbackAnswer =
        'I could not find an exact match in our catalog for that query. Try asking about headphones, wearables, mechanical keyboards, chargers, or desk lamps!'
    }

    const completion = await createChatCompletion(
      [
        { role: 'system', content: SHOPPING_ASSISTANT_SYSTEM_PROMPT },
        {
          role: 'system',
          content: `${STORE_POLICIES_CONTEXT}\n\nCatalog Context:\n${catalogContext || 'No matching products.'}${orderContext ? `\n\n${orderContext}` : ''}`,
        },
        { role: 'user', content: message },
      ],
      fallbackAnswer,
    )

    if (sessionId) {
      await db.insert(aiChatMessages).values({
        sessionId,
        role: 'assistant',
        content: completion.content,
      })
    }

    const recommendedProducts =
      isPolicyQuestion || isOrderQuestion ? [] : retrieved.slice(0, 3)

    return {
      sessionId: sessionId ?? 'ephemeral',
      answer: completion.content,
      recommendedProducts,
      suggestedFollowUps: [
        'Show me wireless headphones under $200',
        'What is your shipping and return policy?',
        'Best workspace accessories in stock',
      ],
      mode: completion.mode,
    }
  })

export const getAiReviewSummaryFn = createServerFn({ method: 'GET' })
  .validator((raw: unknown) => reviewSummarySchema.parse(raw))
  .handler(async ({ data }): Promise<AiReviewSummaryResult> => {
    const cacheKey = `cache:ai:review-summary:${data.productId}`
    const cached = await getCachedJson<AiReviewSummaryResult>(cacheKey)
    if (cached) {
      return cached
    }

    const db = getDb()
    const approvedReviews = await db
      .select()
      .from(reviews)
      .where(
        and(eq(reviews.productId, data.productId), eq(reviews.status, 'approved')),
      )
      .orderBy(desc(reviews.createdAt))
      .limit(30)

    if (approvedReviews.length === 0) {
      return {
        hasEnoughReviews: false,
        reviewCount: 0,
        averageRating: null,
        summary: '',
        pros: [],
        cons: [],
        mode: 'local',
      }
    }

    const averageRating =
      approvedReviews.reduce((sum, r) => sum + r.rating, 0) /
      approvedReviews.length

    const positive = approvedReviews.filter((r) => r.rating >= 4)
    const critical = approvedReviews.filter((r) => r.rating <= 3)

    const fallbackSummary =
      averageRating >= 4.2
        ? `Customers are very satisfied (${averageRating.toFixed(1)}/5 across ${approvedReviews.length} review${approvedReviews.length === 1 ? '' : 's'}), frequently praising build quality and everyday reliability.`
        : `Customers rate this product ${averageRating.toFixed(1)}/5 across ${approvedReviews.length} review${approvedReviews.length === 1 ? '' : 's'}, noting solid value with a few mixed observations.`

    const completion = await createChatCompletion(
      [
        {
          role: 'system',
          content:
            'Summarize customer product reviews in 2 concise sentences starting with "Customers say...". Be balanced and factual.',
        },
        {
          role: 'user',
          content: approvedReviews
            .map((r) => `[${r.rating}/5] ${r.title ?? ''}: ${r.body}`)
            .join('\n'),
        },
      ],
      fallbackSummary,
    )

    const result: AiReviewSummaryResult = {
      hasEnoughReviews: true,
      reviewCount: approvedReviews.length,
      averageRating,
      summary: completion.content,
      pros: positive
        .slice(0, 2)
        .map((r) => r.title || r.body.slice(0, 72)),
      cons: critical
        .slice(0, 2)
        .map((r) => r.title || r.body.slice(0, 72)),
      mode: completion.mode,
    }

    await setCachedJson(cacheKey, result, 600)
    return result
  })

export const findGiftsFn = createServerFn({ method: 'POST' })
  .validator((raw: unknown) => giftFinderSchema.parse(raw))
  .handler(async ({ data }): Promise<GiftFinderResponse> => {
    await enforceRateLimitAsync({
      namespace: 'ai-gift-finder',
      limit: 20,
      windowMs: 60_000,
    })

    const budgetClause = data.maxBudgetDollars
      ? `under $${data.maxBudgetDollars}`
      : ''
    const synthesizedQuery = [
      data.vibe,
      data.occasion,
      data.recipient,
      budgetClause,
    ]
      .filter(Boolean)
      .join(' ')

    const { products: retrieved } = await retrieveRelevantCatalogProducts(
      synthesizedQuery,
      6,
    )

    const budgetLabel = data.maxBudgetDollars
      ? `under $${data.maxBudgetDollars}`
      : 'at any budget'
    const headline = `Curated ${data.vibe} gifts for ${data.recipient} (${budgetLabel})`

    const fallbackNote =
      retrieved.length > 0
        ? `We hand-picked ${retrieved.length} thoughtful ${data.vibe.toLowerCase()} picks tailored for ${data.recipient}${data.occasion ? ` for ${data.occasion}` : ''}, all ${budgetLabel} and ready to ship.`
        : `We couldn't find exact catalog matches ${budgetLabel}, so try raising the budget or exploring another vibe.`

    const catalogContext = retrieved
      .map(
        (p) =>
          `- ${p.title} (${formatPrice(p.basePriceCents, p.currency)}): ${p.shortDescription ?? ''}`,
      )
      .join('\n')

    const completion = await createChatCompletion(
      [
        {
          role: 'system',
          content:
            'You are NexCart Gift Concierge. Write a warm, concise 2-sentence gift curation note explaining why these products fit the recipient, vibe, and budget.',
        },
        {
          role: 'user',
          content: `Recipient: ${data.recipient}\nVibe: ${data.vibe}\nOccasion: ${data.occasion || 'Any'}\nBudget: ${budgetLabel}\nProducts:\n${catalogContext || 'None'}`,
        },
      ],
      fallbackNote,
    )

    return {
      headline,
      curatorNote: completion.content,
      products: retrieved,
      mode: completion.mode,
    }
  })

export const generateProductCopyFn = createServerFn({ method: 'POST' })
  .validator((raw: unknown) => productCopyInputSchema.parse(raw))
  .handler(async ({ data }): Promise<GeneratedProductCopy> => {
    const actor = await requireAdminUser()
    enforceRateLimit({
      namespace: 'ai-admin-copy',
      limit: 20,
      windowMs: 60_000,
    })

    const featureList = data.features
      .split(/[,;\n]+/)
      .map((f) => f.trim())
      .filter(Boolean)

    const fallbackShort = `${data.productName} combines ${featureList.slice(0, 2).join(' and ')} in a ${data.tone} ${data.category.toLowerCase()} design.`
    const fallbackMarkdown = `## Designed for everyday excellence\n\nExperience **${data.productName}** — crafted for modern ${data.category.toLowerCase()} enthusiasts with a ${data.tone} edge.\n\n### Key Features\n${featureList.map((f) => `- **${f}**`).join('\n')}`

    const completion = await createChatCompletion(
      [
        { role: 'system', content: PRODUCT_COPY_SYSTEM_PROMPT },
        {
          role: 'user',
          content: `Product: ${data.productName}\nCategory: ${data.category}\nTone: ${data.tone}\nFeatures: ${data.features}\nWrite a crisp Markdown product description with a heading and 3 bullet highlights.`,
        },
      ],
      fallbackMarkdown,
    )

    const tags = Array.from(
      new Set([
        data.category.toLowerCase(),
        ...featureList
          .flatMap((f) => f.toLowerCase().split(/\s+/))
          .filter((w) => w.length >= 4),
      ]),
    ).slice(0, 6)

    await logAuditEvent({
      actorId: actor.id,
      action: 'ai.product_copy_generated',
      entityType: 'product',
      metadata: { productName: data.productName, mode: completion.mode },
    })

    return {
      shortDescription: fallbackShort,
      descriptionMarkdown: completion.content,
      seoTitle: `${data.productName} | NexCart`,
      seoDescription: fallbackShort.slice(0, 155),
      tags,
      mode: completion.mode,
    }
  })

export const askAdminInsightsFn = createServerFn({ method: 'POST' })
  .validator((raw: unknown) => adminInsightsInputSchema.parse(raw))
  .handler(async ({ data }): Promise<AdminInsightResponse> => {
    const actor = await requireAdminUser()
    enforceRateLimit({
      namespace: 'ai-admin-insights',
      limit: 20,
      windowMs: 60_000,
    })

    const db = getDb()
    const q = data.question.toLowerCase()

    if (q.includes('low stock') || q.includes('inventory') || q.includes('stock')) {
      const lowStockRows = await db
        .select({
          productTitle: products.title,
          sku: productVariants.sku,
          qty: inventoryRecords.quantityAvailable,
          threshold: inventoryRecords.lowStockThreshold,
        })
        .from(inventoryRecords)
        .innerJoin(
          productVariants,
          eq(productVariants.id, inventoryRecords.variantId),
        )
        .innerJoin(products, eq(products.id, productVariants.productId))
        .orderBy(asc(inventoryRecords.quantityAvailable))
        .limit(10)

      const flagged = lowStockRows.filter((r) => r.qty <= r.threshold)
      const answer = `Found ${flagged.length} variant${flagged.length === 1 ? '' : 's'} at or below the low-stock threshold.`

      await logAuditEvent({
        actorId: actor.id,
        action: 'ai.admin_insight_query',
        entityType: 'analytics',
        metadata: { intent: 'low_stock', question: data.question },
      })

      return {
        answer,
        intent: 'low_stock_inventory',
        columns: ['Product', 'SKU', 'Available', 'Threshold'],
        rows: flagged.map((r) => [
          r.productTitle,
          r.sku,
          String(r.qty),
          String(r.threshold),
        ]),
        mode: 'local',
      }
    }

    if (q.includes('review') || q.includes('moderation')) {
      const pending = await db
        .select({
          productTitle: products.title,
          rating: reviews.rating,
          title: reviews.title,
          status: reviews.status,
        })
        .from(reviews)
        .innerJoin(products, eq(products.id, reviews.productId))
        .where(eq(reviews.status, 'pending'))
        .limit(10)

      return {
        answer: `There are currently ${pending.length} pending customer review${pending.length === 1 ? '' : 's'} awaiting moderation.`,
        intent: 'pending_reviews',
        columns: ['Product', 'Rating', 'Headline', 'Status'],
        rows: pending.map((r) => [
          r.productTitle,
          `${r.rating}/5`,
          r.title ?? '(No headline)',
          r.status,
        ]),
        mode: 'local',
      }
    }

    // Default structured intent: revenue & recent orders summary
    const allOrders = await db
      .select()
      .from(orders)
      .orderBy(desc(orders.createdAt))
      .limit(20)

    const validOrders = allOrders.filter(
      (o) => o.status !== 'cancelled' && o.status !== 'refunded',
    )
    const totalRevenue = validOrders.reduce((s, o) => s + o.totalCents, 0)
    const avgOrder =
      validOrders.length > 0 ? Math.round(totalRevenue / validOrders.length) : 0

    const fallback = `Across ${allOrders.length} recent order${allOrders.length === 1 ? '' : 's'}, gross revenue is ${formatPrice(totalRevenue)} with an average order value of ${formatPrice(avgOrder)}.`

    const completion = await createChatCompletion(
      [
        {
          role: 'system',
          content:
            'You are an e-commerce analytics assistant. Answer in 2 concise sentences using only the provided verified metrics.',
        },
        {
          role: 'user',
          content: `Question: ${data.question}\nMetrics: ${fallback}`,
        },
      ],
      fallback,
    )

    await logAuditEvent({
      actorId: actor.id,
      action: 'ai.admin_insight_query',
      entityType: 'analytics',
      metadata: { intent: 'revenue_summary', question: data.question },
    })

    return {
      answer: completion.content,
      intent: 'revenue_orders_summary',
      columns: ['Order #', 'Status', 'Total', 'Date'],
      rows: allOrders.slice(0, 8).map((o) => [
        o.orderNumber,
        o.status,
        formatPrice(o.totalCents, o.currency),
        o.createdAt.toLocaleDateString(),
      ]),
      mode: completion.mode,
    }
  })

export const reindexCatalogEmbeddingsFn = createServerFn({
  method: 'POST',
}).handler(async () => {
  const actor = await requireAdminUser()
  const result = await indexAllCatalogEmbeddings()

  await logAuditEvent({
    actorId: actor.id,
    action: 'ai.catalog_reindexed',
    entityType: 'product_embeddings',
    metadata: result,
  })

  return result
})
