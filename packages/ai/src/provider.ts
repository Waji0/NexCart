import crypto from 'node:crypto'
import { chat, embed, streamToText } from '@tanstack/ai'
import { anthropicText } from '@tanstack/ai-anthropic'
import { openaiEmbedding, openaiText } from '@tanstack/ai-openai'

export const AI_EMBEDDING_DIMENSIONS = 1536

export type AiProviderMode = 'openai' | 'anthropic' | 'local'

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface ChatCompletionResult {
  content: string
  mode: AiProviderMode
}

export interface EmbeddingResult {
  vector: number[]
  model: string
  mode: 'openai' | 'local'
}

function splitMessages(messages: ChatMessage[]) {
  const systemPrompts: string[] = []
  const conversation: Array<{ role: 'user' | 'assistant'; content: string }> =
    []

  for (const msg of messages) {
    if (msg.role === 'system') {
      systemPrompts.push(msg.content)
    } else {
      conversation.push({ role: msg.role, content: msg.content })
    }
  }

  return { systemPrompts, conversation }
}

export function resolveActiveTextProvider():
  | {
      mode: 'openai'
      adapter: ReturnType<typeof openaiText>
    }
  | {
      mode: 'anthropic'
      adapter: ReturnType<typeof anthropicText>
    }
  | null {
  if (process.env.OPENAI_API_KEY) {
    return {
      mode: 'openai',
      adapter: openaiText('gpt-4o-mini'),
    }
  }
  if (process.env.ANTHROPIC_API_KEY) {
    return {
      mode: 'anthropic',
      adapter: anthropicText('claude-haiku-5-5'),
    }
  }
  return null
}

/**
 * Deterministic 1536-dim normalized hashed bag-of-words vector used as a
 * zero-key local fallback when OPENAI_API_KEY is not configured.
 */
export function createLocalDeterministicEmbedding(text: string): number[] {
  const vec = new Array<number>(AI_EMBEDDING_DIMENSIONS).fill(0)
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2)

  for (const token of tokens) {
    let hash = 2166136261
    for (let i = 0; i < token.length; i++) {
      hash ^= token.charCodeAt(i)
      hash = Math.imul(hash, 16777619)
    }
    const idx = Math.abs(hash) % AI_EMBEDDING_DIMENSIONS
    vec[idx] = (vec[idx] ?? 0) + 1
  }

  let norm = 0
  for (const val of vec) {
    norm += val * val
  }
  const denom = Math.sqrt(norm) || 1
  return vec.map((v) => v / denom)
}

export async function createEmbedding(text: string): Promise<EmbeddingResult> {
  const apiKey = process.env.OPENAI_API_KEY
  const clean = text.trim().slice(0, 8000)

  if (!apiKey) {
    return {
      vector: createLocalDeterministicEmbedding(clean),
      model: 'local-hash-1536',
      mode: 'local',
    }
  }

  try {
    const result = await embed({
      adapter: openaiEmbedding('text-embedding-3-small'),
      input: clean,
    })

    const embedding = result.embeddings[0]?.vector
    if (!embedding || embedding.length !== AI_EMBEDDING_DIMENSIONS) {
      return {
        vector: createLocalDeterministicEmbedding(clean),
        model: 'local-hash-1536',
        mode: 'local',
      }
    }

    return {
      vector: embedding,
      model: 'text-embedding-3-small',
      mode: 'openai',
    }
  } catch {
    return {
      vector: createLocalDeterministicEmbedding(clean),
      model: 'local-hash-1536',
      mode: 'local',
    }
  }
}

export async function createChatCompletion(
  messages: ChatMessage[],
  fallbackText: string,
): Promise<ChatCompletionResult> {
  const provider = resolveActiveTextProvider()
  if (!provider) {
    return { content: fallbackText, mode: 'local' }
  }

  const { systemPrompts, conversation } = splitMessages(messages)

  try {
    const stream = chat({
      adapter: provider.adapter,
      threadId: crypto.randomUUID(),
      systemPrompts,
      messages: conversation,
    })

    const { text } = await streamToText(stream)
    const content = text.trim()
    if (!content) {
      return { content: fallbackText, mode: 'local' }
    }

    return { content, mode: provider.mode }
  } catch {
    return { content: fallbackText, mode: 'local' }
  }
}

export function streamChatCompletion(messages: ChatMessage[]): {
  mode: 'openai' | 'anthropic'
  stream: AsyncIterable<string>
} | null {
  const provider = resolveActiveTextProvider()
  if (!provider) {
    return null
  }

  const { systemPrompts, conversation } = splitMessages(messages)
  const chunkStream = chat({
    adapter: provider.adapter,
    threadId: crypto.randomUUID(),
    systemPrompts,
    messages: conversation,
  })

  async function* extractDeltas(): AsyncIterable<string> {
    for await (const chunk of chunkStream) {
      if (chunk.type === 'TEXT_MESSAGE_CONTENT' && chunk.delta) {
        yield chunk.delta
      }
    }
  }

  return {
    mode: provider.mode,
    stream: extractDeltas(),
  }
}
