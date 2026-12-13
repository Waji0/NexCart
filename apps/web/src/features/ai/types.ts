export interface AiProductCard {
  id: string
  title: string
  slug: string
  brand: string | null
  basePriceCents: number
  currency: string
  imageUrl: string | null
  shortDescription: string | null
  inStock: boolean
  defaultVariantId: string | null
}

export interface AssistantChatResponse {
  sessionId: string
  answer: string
  recommendedProducts: AiProductCard[]
  suggestedFollowUps: string[]
  mode: 'openai' | 'local'
}

export interface AiReviewSummaryResult {
  hasEnoughReviews: boolean
  reviewCount: number
  averageRating: number | null
  summary: string
  pros: string[]
  cons: string[]
  mode: 'openai' | 'local'
}

export interface GeneratedProductCopy {
  shortDescription: string
  descriptionMarkdown: string
  seoTitle: string
  seoDescription: string
  tags: string[]
  mode: 'openai' | 'local'
}

export interface AdminInsightResponse {
  answer: string
  intent: string
  columns: string[]
  rows: Array<Array<string>>
  mode: 'openai' | 'local'
}
