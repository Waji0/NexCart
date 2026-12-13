import { createEmbedding } from '@nexcart/ai'
import { asc, desc, eq, inArray, sql } from '@nexcart/db'
import {
  aiProductIndexJobs,
  categories,
  inventoryRecords,
  productEmbeddings,
  productImages,
  products,
  productVariants,
} from '@nexcart/db/schema'
import { getDb } from '../../lib/db'
import type { AiProductCard } from './types'

const SEMANTIC_SYNONYMS: Record<string, string[]> = {
  music: ['audio', 'headphones', 'earbuds', 'speaker', 'sound', 'anc'],
  listen: ['audio', 'headphones', 'earbuds', 'speaker'],
  noise: ['anc', 'headphones', 'earbuds'],
  fitness: ['watch', 'smartwatch', 'ring', 'health', 'sleep', 'gps', 'wearables'],
  sleep: ['ring', 'watch', 'wearables', 'health'],
  desk: ['keyboard', 'lamp', 'charger', 'workspace', 'accessories'],
  work: ['keyboard', 'lamp', 'charger', 'headphones', 'workspace'],
  light: ['lamp', 'lighting', 'matter', 'smart-home'],
  power: ['charger', 'gan', 'usb-c', 'battery'],
  travel: ['charger', 'headphones', 'earbuds', 'portable'],
  gift: ['featured', 'headphones', 'watch', 'speaker', 'earbuds'],
}

function extractMaxPriceCents(query: string): number | null {
  const match = query.match(/(?:under|below|less than|<)\s*\$?(\d+(?:\.\d{1,2})?)/i)
  if (!match?.[1]) return null
  const dollars = Number.parseFloat(match[1])
  if (Number.isNaN(dollars) || dollars <= 0) return null
  return Math.round(dollars * 100)
}

export async function indexAllCatalogEmbeddings(): Promise<{
  indexedCount: number
  mode: 'openai' | 'local'
}> {
  const db = getDb()
  const [activeProducts, allCategories] = await Promise.all([
    db.select().from(products).where(eq(products.status, 'active')),
    db.select().from(categories),
  ])

  const catMap = new Map(allCategories.map((c) => [c.id, c.name]))
  let lastMode: 'openai' | 'local' = 'local'
  let indexedCount = 0

  for (const product of activeProducts) {
    const categoryName = product.categoryId
      ? (catMap.get(product.categoryId) ?? '')
      : ''
    const chunkText = [
      product.title,
      product.brand ?? '',
      categoryName,
      product.shortDescription ?? '',
      product.descriptionMarkdown ?? '',
      product.tags.join(' '),
      Object.entries(product.attributes ?? {})
        .map(([k, v]) => `${k}: ${v}`)
        .join('; '),
    ]
      .filter(Boolean)
      .join(' | ')

    const [job] = await db
      .insert(aiProductIndexJobs)
      .values({ productId: product.id, status: 'processing' })
      .returning()

    try {
      const emb = await createEmbedding(chunkText)
      lastMode = emb.mode

      await db
        .delete(productEmbeddings)
        .where(eq(productEmbeddings.productId, product.id))

      await db.insert(productEmbeddings).values({
        productId: product.id,
        chunkType: 'summary',
        chunkText,
        embedding: emb.vector,
        model: emb.model,
      })

      if (job) {
        await db
          .update(aiProductIndexJobs)
          .set({ status: 'completed', completedAt: new Date() })
          .where(eq(aiProductIndexJobs.id, job.id))
      }

      indexedCount += 1
    } catch (err) {
      if (job) {
        await db
          .update(aiProductIndexJobs)
          .set({
            status: 'failed',
            errorMessage:
              err instanceof Error ? err.message : 'Indexing failed',
          })
          .where(eq(aiProductIndexJobs.id, job.id))
      }
    }
  }

  return { indexedCount, mode: lastMode }
}

export async function retrieveRelevantCatalogProducts(
  query: string,
  limit = 6,
): Promise<{ products: AiProductCard[]; mode: 'openai' | 'local' }> {
  const db = getDb()
  const maxPriceCents = extractMaxPriceCents(query)

  const [activeProducts, images, variantRows] = await Promise.all([
    db.select().from(products).where(eq(products.status, 'active')),
    db
      .select()
      .from(productImages)
      .orderBy(desc(productImages.isPrimary), asc(productImages.sortOrder)),
    db
      .select({
        variant: productVariants,
        inventory: inventoryRecords,
      })
      .from(productVariants)
      .leftJoin(
        inventoryRecords,
        eq(inventoryRecords.variantId, productVariants.id),
      )
      .orderBy(desc(productVariants.isDefault)),
  ])

  if (activeProducts.length === 0) {
    return { products: [], mode: 'local' }
  }

  const imageMap = new Map<string, string>()
  for (const img of images) {
    if (!imageMap.has(img.productId)) {
      imageMap.set(img.productId, img.url)
    }
  }

  const variantMap = new Map<
    string,
    { defaultVariantId: string; inStock: boolean }
  >()
  for (const row of variantRows) {
    const available =
      (row.inventory?.quantityAvailable ?? 0) > 0 ||
      Boolean(row.inventory?.allowBackorder)
    const existing = variantMap.get(row.variant.productId)
    if (!existing) {
      variantMap.set(row.variant.productId, {
        defaultVariantId: row.variant.id,
        inStock: available,
      })
    } else {
      existing.inStock = existing.inStock || available
    }
  }

  // Try pgvector cosine similarity if embeddings exist
  const vectorScores = new Map<string, number>()
  let mode: 'openai' | 'local' = 'local'
  try {
    const emb = await createEmbedding(query)
    mode = emb.mode
    const vectorLiteral = `[${emb.vector.join(',')}]`
    const simRows = await db
      .select({
        productId: productEmbeddings.productId,
        distance: sql<number>`${productEmbeddings.embedding} <=> ${vectorLiteral}::vector`,
      })
      .from(productEmbeddings)
      .where(
        inArray(
          productEmbeddings.productId,
          activeProducts.map((p) => p.id),
        ),
      )
      .limit(limit * 2)

    for (const row of simRows) {
      const similarity = Math.max(0, 1 - Number(row.distance))
      vectorScores.set(row.productId, similarity * 10)
    }
  } catch {
    // Gracefully continue with hybrid lexical + synonym scoring
  }

  const rawTokens = query
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2)

  const expandedTokens = new Set<string>(rawTokens)
  for (const token of rawTokens) {
    const syns = SEMANTIC_SYNONYMS[token]
    if (syns) {
      for (const s of syns) expandedTokens.add(s)
    }
  }

  const scored = activeProducts
    .filter((p) =>
      maxPriceCents !== null ? p.basePriceCents <= maxPriceCents : true,
    )
    .map((p) => {
      const haystack = [
        p.title,
        p.brand ?? '',
        p.shortDescription ?? '',
        p.descriptionMarkdown ?? '',
        p.tags.join(' '),
      ]
        .join(' ')
        .toLowerCase()

      let lexicalScore = 0
      for (const token of expandedTokens) {
        if (p.title.toLowerCase().includes(token)) lexicalScore += 5
        else if (p.tags.some((tag) => tag.toLowerCase().includes(token)))
          lexicalScore += 3
        else if (haystack.includes(token)) lexicalScore += 1.5
      }

      const vecScore = vectorScores.get(p.id) ?? 0
      const totalScore =
        vecScore + lexicalScore + (p.isFeatured ? 0.5 : 0)

      return { product: p, totalScore }
    })
    .sort((a, b) => b.totalScore - a.totalScore)

  const matched = scored.filter((s) => s.totalScore >= 1.5)
  const finalPool = (matched.length > 0 ? matched : scored).slice(0, limit)

  return {
    mode,
    products: finalPool.map(({ product: p }) => {
      const vInfo = variantMap.get(p.id)
      return {
        id: p.id,
        title: p.title,
        slug: p.slug,
        brand: p.brand,
        basePriceCents: p.basePriceCents,
        currency: p.currency,
        imageUrl: imageMap.get(p.id) ?? null,
        shortDescription: p.shortDescription,
        inStock: vInfo?.inStock ?? false,
        defaultVariantId: vInfo?.defaultVariantId ?? null,
      }
    }),
  }
}
