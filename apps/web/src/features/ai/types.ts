import type { AiProviderMode } from '@nexcart/ai'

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
  mode: AiProviderMode
}

export interface AiReviewSummaryResult {
  hasEnoughReviews: boolean
  reviewCount: number
  averageRating: number | null
  summary: string
  pros: string[]
  cons: string[]
  mode: AiProviderMode
}

export interface GeneratedProductCopy {
  shortDescription: string
  descriptionMarkdown: string
  seoTitle: string
  seoDescription: string
  tags: string[]
  mode: AiProviderMode
}

export interface AdminInsightResponse {
  answer: string
  intent: string
  columns: string[]
  rows: Array<Array<string>>
  mode: AiProviderMode
}

export interface GiftFinderResponse {
  headline: string
  curatorNote: string
  products: AiProductCard[]
  mode: AiProviderMode
}
