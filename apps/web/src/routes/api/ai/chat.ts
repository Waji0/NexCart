import { createFileRoute } from '@tanstack/react-router'
import {
  assistantChatInputSchema,
  SHOPPING_ASSISTANT_SYSTEM_PROMPT,
  STORE_POLICIES_CONTEXT,
  streamChatCompletion,
} from '@nexcart/ai'
import type { AiProviderMode } from '@nexcart/ai'
import { formatPrice } from '@nexcart/core/currency'
import { desc, eq } from '@nexcart/db'
import { aiChatMessages, aiChatSessions, orders } from '@nexcart/db/schema'
import { retrieveRelevantCatalogProducts } from '../../../features/ai/ai-helpers.server'
import { getOptionalUserId } from '../../../features/account/account-helpers.server'
import { getDb } from '../../../lib/db'
import { enforceRateLimitAsync } from '../../../lib/rate-limit.server'

function sseEvent(event: string, payload: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`
}

export const Route = createFileRoute('/api/ai/chat')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          await enforceRateLimitAsync({
            namespace: 'ai-assistant',
            limit: 20,
            windowMs: 60_000,
          })
        } catch (err) {
          return new Response(
            JSON.stringify({
              error:
                err instanceof Error ? err.message : 'Rate limit exceeded.',
            }),
            { status: 429, headers: { 'content-type': 'application/json' } },
          )
        }

        let parsed: { message: string; sessionId?: string | null }
        try {
          const raw = (await request.json()) as unknown
          parsed = assistantChatInputSchema.parse(raw)
        } catch {
          return new Response(
            JSON.stringify({ error: 'Invalid chat request payload.' }),
            { status: 400, headers: { 'content-type': 'application/json' } },
          )
        }

        const db = getDb()
        const userId = await getOptionalUserId()
        const message = parsed.message.trim()

        let sessionId = parsed.sessionId ?? null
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
            orderContext = `Latest customer order: ${latestOrder.orderNumber}, status=${latestOrder.status}, total=${formatPrice(latestOrder.totalCents, latestOrder.currency)}.`
          }
        }

        const catalogContext = retrieved
          .map(
            (p) =>
              `- ${p.title} (${p.brand ?? 'NexCart'}) — ${formatPrice(p.basePriceCents, p.currency)} — ${p.inStock ? 'In Stock' : 'Out of Stock'} — ${p.shortDescription ?? ''}`,
          )
          .join('\n')

        const fallbackParts: string[] = []
        if (isOrderQuestion) {
          fallbackParts.push(
            orderContext ||
              'Sign in and visit **My Account -> Orders** to view live tracking and order status updates.',
          )
        }
        if (isPolicyQuestion) {
          fallbackParts.push(
            'Orders over **$75** qualify for free Standard Shipping (3-5 business days). Express Shipping is **$14.99** (1-2 business days). Returns are accepted within **30 days** of delivery.',
          )
        }
        if (retrieved.length > 0 && !isPolicyQuestion) {
          const topList = retrieved
            .slice(0, 3)
            .map(
              (p) =>
                `- **${p.title}** (${formatPrice(p.basePriceCents, p.currency)})`,
            )
            .join('\n')
          fallbackParts.push(
            `Here are the best matches from our catalog:\n\n${topList}`,
          )
        }
        if (fallbackParts.length === 0) {
          fallbackParts.push(
            'I searched our catalog for you — check out the recommended products below, or ask me about a specific budget, category, or shipping policy.',
          )
        }
        const fallbackText = fallbackParts.join('\n\n')

        const llmMessages = [
          { role: 'system' as const, content: SHOPPING_ASSISTANT_SYSTEM_PROMPT },
          {
            role: 'system' as const,
            content: `${STORE_POLICIES_CONTEXT}\n${orderContext}\nRelevant catalog products:\n${catalogContext || 'None'}`,
          },
          { role: 'user' as const, content: message },
        ]

        const liveStream = streamChatCompletion(llmMessages)
        const mode: AiProviderMode = liveStream ? liveStream.mode : 'local'
        const encoder = new TextEncoder()

        const body = new ReadableStream<Uint8Array>({
          async start(controller) {
            controller.enqueue(
              encoder.encode(
                sseEvent('meta', {
                  sessionId: sessionId ?? 'ephemeral',
                  recommendedProducts: retrieved,
                  mode,
                }),
              ),
            )

            let fullAnswer = ''
            try {
              if (liveStream) {
                for await (const delta of liveStream.stream) {
                  fullAnswer += delta
                  controller.enqueue(
                    encoder.encode(sseEvent('delta', { delta })),
                  )
                }
              }
            } catch {
              // Fall back to grounded local response below if provider fails mid-stream
            }

            if (!fullAnswer.trim()) {
              fullAnswer = fallbackText
              const tokens = fallbackText.split(/(\s+)/)
              for (const token of tokens) {
                if (!token) continue
                controller.enqueue(
                  encoder.encode(sseEvent('delta', { delta: token })),
                )
              }
            }

            if (sessionId) {
              try {
                await db.insert(aiChatMessages).values({
                  sessionId,
                  role: 'assistant',
                  content: fullAnswer,
                })
              } catch {
                // Persistence must never fail the response stream
              }
            }

            controller.enqueue(encoder.encode(sseEvent('done', { ok: true })))
            controller.close()
          },
        })

        return new Response(body, {
          status: 200,
          headers: {
            'content-type': 'text/event-stream; charset=utf-8',
            'cache-control': 'no-cache, no-transform',
            connection: 'keep-alive',
          },
        })
      },
    },
  },
})
