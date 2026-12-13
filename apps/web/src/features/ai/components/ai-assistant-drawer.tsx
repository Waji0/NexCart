import { useRef, useState } from 'react'
import { useHotkey } from '@tanstack/react-hotkeys'
import { useStore } from '@tanstack/react-store'
import { Link } from '@tanstack/react-router'
import { Send, ShoppingBag, Sparkles, X } from 'lucide-react'
import type { AiProviderMode } from '@nexcart/ai'
import { formatPrice } from '@nexcart/core/currency'
import { Badge, Button, Input } from '@nexcart/ui'
import {
  aiStore,
  closeAiAssistant,
  setAiSessionId,
  toggleAiAssistant,
} from '../../../stores/ai-store'
import { addToast } from '../../../stores/ui-store'
import { useAddToCartMutation } from '../../cart/queries'
import { MarkdownContent } from '../../catalog/components/markdown-content'
import type { AiProductCard } from '../types'

interface UiMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  products?: AiProductCard[]
  mode?: AiProviderMode
}

const STARTER_PROMPTS = [
  'Show me wireless headphones under $200',
  'Best workspace accessories in stock',
  'What is your shipping and return policy?',
]

function modeLabel(mode: AiProviderMode): string {
  if (mode === 'openai') return 'TanStack AI · OpenAI'
  if (mode === 'anthropic') return 'TanStack AI · Anthropic'
  return 'TanStack AI · Local RAG'
}

export function AiAssistantDrawer() {
  const isOpen = useStore(aiStore, (state) => state.isAssistantOpen)
  const sessionId = useStore(aiStore, (state) => state.sessionId)
  const addToCart = useAddToCartMutation()
  const abortRef = useRef<AbortController | null>(null)

  const [input, setInput] = useState('')
  const [isStreaming, setIsStreaming] = useState(false)
  const [messages, setMessages] = useState<UiMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Hi! I am NexCart AI. Ask me to recommend products by budget or use case, compare items, or check shipping and return policies.',
    },
  ])

  useHotkey(
    'Alt+K',
    (event) => {
      event.preventDefault()
      toggleAiAssistant()
    },
    { ignoreInputs: false },
  )

  useHotkey(
    'Escape',
    () => {
      closeAiAssistant()
    },
    { enabled: isOpen, ignoreInputs: false },
  )

  async function sendPrompt(text: string) {
    const clean = text.trim()
    if (!clean || isStreaming) return

    const userMsgId = `user-${Date.now()}`
    const aiMsgId = `ai-${Date.now() + 1}`

    setMessages((prev) => [
      ...prev,
      { id: userMsgId, role: 'user', content: clean },
      { id: aiMsgId, role: 'assistant', content: '' },
    ])
    setInput('')
    setIsStreaming(true)

    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    try {
      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ message: clean, sessionId }),
        signal: controller.signal,
      })

      if (!response.ok || !response.body) {
        const errPayload = (await response.json().catch(() => null)) as {
          error?: string
        } | null
        throw new Error(errPayload?.error ?? 'AI Assistant unavailable.')
      }

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      for (;;) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const events = buffer.split('\n\n')
        buffer = events.pop() ?? ''

        for (const rawEvent of events) {
          const lines = rawEvent.split('\n')
          let eventType = 'message'
          let dataStr = ''
          for (const line of lines) {
            if (line.startsWith('event:')) {
              eventType = line.slice(6).trim()
            } else if (line.startsWith('data:')) {
              dataStr += line.slice(5).trim()
            }
          }
          if (!dataStr) continue

          if (eventType === 'meta') {
            const meta = JSON.parse(dataStr) as {
              sessionId?: string
              recommendedProducts?: AiProductCard[]
              mode?: AiProviderMode
            }
            if (meta.sessionId && meta.sessionId !== 'ephemeral') {
              setAiSessionId(meta.sessionId)
            }
            setMessages((prev) =>
              prev.map((m) =>
                m.id === aiMsgId
                  ? {
                      ...m,
                      products: meta.recommendedProducts ?? [],
                      mode: meta.mode,
                    }
                  : m,
              ),
            )
          } else if (eventType === 'delta') {
            const payload = JSON.parse(dataStr) as { delta?: string }
            if (payload.delta) {
              const chunk = payload.delta
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === aiMsgId ? { ...m, content: m.content + chunk } : m,
                ),
              )
            }
          }
        }
      }
    } catch (err) {
      if ((err as { name?: string }).name !== 'AbortError') {
        setMessages((prev) => prev.filter((m) => m.id !== aiMsgId))
        addToast({
          title: 'AI Assistant unavailable',
          description:
            err instanceof Error ? err.message : 'Please try again shortly.',
          variant: 'destructive',
        })
      }
    } finally {
      setIsStreaming(false)
    }
  }

  if (!isOpen) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="NexCart AI Shopping Assistant"
      className="fixed inset-0 z-50 flex justify-end"
    >
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-xs"
        onClick={closeAiAssistant}
        aria-hidden="true"
      />

      <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-white shadow-2xl dark:bg-zinc-950">
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-amber-500" />
            <div>
              <h2 className="text-base font-semibold">NexCart AI Assistant</h2>
              <p className="text-[11px] text-zinc-500">
                Streaming TanStack AI · Shortcut: Alt+K
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={closeAiAssistant}
            aria-label="Close AI Assistant"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col gap-2 ${
                msg.role === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              <div
                className={`max-w-[88%] rounded-2xl px-4 py-2.5 text-sm leading-6 ${
                  msg.role === 'user'
                    ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                    : 'bg-zinc-100 text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100'
                }`}
              >
                {msg.role === 'assistant' ? (
                  msg.content ? (
                    <MarkdownContent content={msg.content} />
                  ) : (
                    <span className="text-xs text-zinc-500">Thinking...</span>
                  )
                ) : (
                  <p>{msg.content}</p>
                )}
                {msg.mode ? (
                  <Badge variant="outline" className="mt-2 text-[10px]">
                    {modeLabel(msg.mode)}
                  </Badge>
                ) : null}
              </div>

              {msg.products && msg.products.length > 0 ? (
                <div className="w-full space-y-2">
                  {msg.products.map((product) => (
                    <div
                      key={product.id}
                      className="flex items-center gap-3 rounded-xl border border-zinc-200 bg-white p-2.5 dark:border-zinc-800 dark:bg-zinc-900/60"
                    >
                      {product.imageUrl ? (
                        <img
                          src={product.imageUrl}
                          alt={product.title}
                          className="h-14 w-14 shrink-0 rounded-lg object-cover"
                        />
                      ) : (
                        <div className="h-14 w-14 shrink-0 rounded-lg bg-zinc-100 dark:bg-zinc-800" />
                      )}
                      <div className="min-w-0 flex-1">
                        <Link
                          to="/products/$slug"
                          params={{ slug: product.slug }}
                          onClick={closeAiAssistant}
                          className="block truncate text-xs font-semibold hover:underline"
                        >
                          {product.title}
                        </Link>
                        <p className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
                          {formatPrice(product.basePriceCents, product.currency)}
                        </p>
                      </div>
                      {product.inStock && product.defaultVariantId ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-8 px-2.5 text-xs"
                          disabled={addToCart.isPending}
                          onClick={() => {
                            if (!product.defaultVariantId) return
                            addToCart.mutate({
                              productId: product.id,
                              variantId: product.defaultVariantId,
                              quantity: 1,
                            })
                          }}
                        >
                          <ShoppingBag className="h-3.5 w-3.5" />
                          Add
                        </Button>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          ))}

          {messages.length === 1 ? (
            <div className="space-y-1.5 pt-2">
              <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                Try asking
              </p>
              <div className="flex flex-wrap gap-1.5">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendPrompt(prompt)}
                    className="rounded-full border border-zinc-200 px-3 py-1 text-xs text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-900"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            void sendPrompt(input)
          }}
          className="flex items-center gap-2 border-t border-zinc-200 p-4 dark:border-zinc-800"
        >
          <Input
            placeholder="Ask about products, prices, shipping..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isStreaming}
          />
          <Button
            type="submit"
            size="icon"
            disabled={!input.trim() || isStreaming}
            aria-label="Send message"
          >
            <Send className="h-4 w-4" />
          </Button>
        </form>
      </aside>
    </div>
  )
}
