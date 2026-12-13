export const AI_EMBEDDING_DIMENSIONS = 1536

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface ChatCompletionResult {
  content: string
  mode: 'openai' | 'local'
}

export interface EmbeddingResult {
  vector: number[]
  model: string
  mode: 'openai' | 'local'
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

  const response = await fetch('https://api.openai.com/v1/embeddings', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'text-embedding-3-small',
      input: clean,
    }),
  })

  if (!response.ok) {
    return {
      vector: createLocalDeterministicEmbedding(clean),
      model: 'local-hash-1536',
      mode: 'local',
    }
  }

  const json = (await response.json()) as {
    data?: Array<{ embedding?: number[] }>
  }
  const embedding = json.data?.[0]?.embedding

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
}

export async function createChatCompletion(
  messages: ChatMessage[],
  fallbackText: string,
): Promise<ChatCompletionResult> {
  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey) {
    return { content: fallbackText, mode: 'local' }
  }

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        temperature: 0.3,
        max_tokens: 600,
        messages,
      }),
    })

    if (!response.ok) {
      return { content: fallbackText, mode: 'local' }
    }

    const json = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>
    }
    const content = json.choices?.[0]?.message?.content?.trim()
    if (!content) {
      return { content: fallbackText, mode: 'local' }
    }

    return { content, mode: 'openai' }
  } catch {
    return { content: fallbackText, mode: 'local' }
  }
}
