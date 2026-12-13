import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { and, asc, desc, eq, inArray, sql } from '@nexcart/db'
import {
  categories,
  inventoryRecords,
  productImages,
  products,
  productVariants,
  reviews,
  searchEvents,
} from '@nexcart/db/schema'
import { getDb } from '../../lib/db'
import { enforceRateLimitAsync } from '../../lib/rate-limit.server'
import { getCachedJson, setCachedJson } from '../../lib/redis.server'
import { getOptionalUserId } from '../account/account-helpers.server'
import type {
  ProductListItem,
  ProductVariantSwatch,
  StockStatus,
} from '../catalog/types'
import { resolveSwatchColorHex } from '../catalog/server'
import type {
  SearchFacetCount,
  SearchResponse,
  SearchSuggestionsResponse,
} from './types'

const searchInputSchema = z
  .object({
    q: z.string().max(120).optional().default(''),
    category: z.string().optional(),
    brand: z.string().optional(),
    minPrice: z.number().min(0).optional(),
    maxPrice: z.number().min(0).optional(),
    minRating: z.number().min(1).max(5).optional(),
    badge: z
      .enum([
        'new',
        'sale',
        'featured',
        'limited_stock',
        'backorder',
        'preorder',
      ])
      .optional(),
    inStockOnly: z.boolean().optional().default(false),
    sort: z
      .enum([
        'relevance',
        'featured',
        'newest',
        'price_asc',
        'price_desc',
        'rating_desc',
      ])
      .optional()
      .default('relevance'),
    page: z.number().int().min(1).optional().default(1),
    pageSize: z.number().int().min(1).max(48).optional().default(16),
  })
  .optional()

const suggestionsInputSchema = z.object({
  q: z.string().max(100).default(''),
})

function computeStockStatus(
  quantityAvailable: number,
  lowStockThreshold: number,
  allowBackorder: boolean,
): StockStatus {
  if (quantityAvailable > lowStockThreshold) return 'in_stock'
  if (quantityAvailable > 0) return 'low_stock'
  if (allowBackorder) return 'backorder'
  return 'out_of_stock'
}

function scoreProductMatch(
  product: typeof products.$inferSelect,
  tokens: string[],
): number {
  if (tokens.length === 0) return 1
  const title = product.title.toLowerCase()
  const brand = (product.brand ?? '').toLowerCase()
  const shortDesc = (product.shortDescription ?? '').toLowerCase()
  const markdown = (product.descriptionMarkdown ?? '').toLowerCase()
  const tags = product.tags.map((t) => t.toLowerCase())

  let score = 0
  for (const token of tokens) {
    let matchedToken = false
    if (title.includes(token)) {
      score += title.startsWith(token) ? 12 : 8
      matchedToken = true
    }
    if (brand.includes(token)) {
      score += 5
      matchedToken = true
    }
    if (tags.some((tag) => tag.includes(token))) {
      score += 5
      matchedToken = true
    }
    if (shortDesc.includes(token)) {
      score += 3
      matchedToken = true
    }
    if (markdown.includes(token)) {
      score += 1
      matchedToken = true
    }
    if (!matchedToken) return 0
  }

  return score
}

export const searchProductsFn = createServerFn({ method: 'GET' })
  .validator((raw: unknown) => searchInputSchema.parse(raw))
  .handler(async ({ data }): Promise<SearchResponse> => {
    await enforceRateLimitAsync({
      namespace: 'search',
      limit: 60,
      windowMs: 60_000,
    })

    const db = getDb()
    const query = (data?.q ?? '').trim()
    const tokens = query
      .toLowerCase()
      .split(/\s+/)
      .map((t) => t.trim())
      .filter(Boolean)

    const likePattern = query ? `%${query}%` : null
    const ftsCondition = query
      ? sql`(
          to_tsvector(
            'english',
            coalesce(${products.title}, '') || ' ' ||
            coalesce(${products.brand}, '') || ' ' ||
            coalesce(${products.shortDescription}, '') || ' ' ||
            coalesce(${products.descriptionMarkdown}, '')
          ) @@ websearch_to_tsquery('english', ${query})
          OR ${products.title} ILIKE ${likePattern}
          OR coalesce(${products.brand}, '') ILIKE ${likePattern}
          OR coalesce(${products.shortDescription}, '') ILIKE ${likePattern}
          OR array_to_string(${products.tags}, ' ') ILIKE ${likePattern}
        )`
      : null

    const [matchedProductRows, categoryRows] = await Promise.all([
      db
        .select({
          product: products,
          ftsRank: query
            ? sql<number>`ts_rank(
                to_tsvector(
                  'english',
                  coalesce(${products.title}, '') || ' ' ||
                  coalesce(${products.brand}, '') || ' ' ||
                  coalesce(${products.shortDescription}, '') || ' ' ||
                  coalesce(${products.descriptionMarkdown}, '')
                ),
                websearch_to_tsquery('english', ${query})
              )::float`
            : sql<number>`0`,
        })
        .from(products)
        .where(
          ftsCondition
            ? and(eq(products.status, 'active'), ftsCondition)
            : eq(products.status, 'active'),
        ),
      db.select().from(categories).orderBy(asc(categories.sortOrder)),
    ])

    const scored = matchedProductRows
      .map(({ product: p, ftsRank }) => ({
        product: p,
        score: scoreProductMatch(p, tokens) + Number(ftsRank || 0) * 10,
      }))
      .filter((entry) => (tokens.length === 0 ? true : entry.score > 0))

    const productIds = scored.map((s) => s.product.id)

    const [images, variants, reviewStats] =
      productIds.length > 0
        ? await Promise.all([
            db
              .select()
              .from(productImages)
              .where(inArray(productImages.productId, productIds))
              .orderBy(
                desc(productImages.isPrimary),
                asc(productImages.sortOrder),
              ),
            db
              .select({
                id: productVariants.id,
                productId: productVariants.productId,
                title: productVariants.title,
                priceCents: productVariants.priceCents,
                options: productVariants.options,
                quantityAvailable: inventoryRecords.quantityAvailable,
                lowStockThreshold: inventoryRecords.lowStockThreshold,
                allowBackorder: inventoryRecords.allowBackorder,
              })
              .from(productVariants)
              .leftJoin(
                inventoryRecords,
                eq(inventoryRecords.variantId, productVariants.id),
              )
              .where(inArray(productVariants.productId, productIds))
              .orderBy(
                desc(productVariants.isDefault),
                asc(productVariants.priceCents),
              ),
            db
              .select({
                productId: reviews.productId,
                avgRating: sql<number>`avg(${reviews.rating})::float`,
                count: sql<number>`count(*)::int`,
              })
              .from(reviews)
              .where(
                and(
                  inArray(reviews.productId, productIds),
                  eq(reviews.status, 'approved'),
                ),
              )
              .groupBy(reviews.productId),
          ])
        : [[], [], []]

    const categoryMap = new Map(categoryRows.map((c) => [c.id, c]))
    const primaryImageMap = new Map<
      string,
      { url: string; altText: string | null }
    >()
    for (const img of images) {
      if (!primaryImageMap.has(img.productId)) {
        primaryImageMap.set(img.productId, {
          url: img.url,
          altText: img.altText,
        })
      }
    }

    const stockMap = new Map<
      string,
      { total: number; threshold: number; backorder: boolean }
    >()
    const swatchMap = new Map<string, ProductVariantSwatch[]>()
    for (const v of variants) {
      const qty = v.quantityAvailable ?? 0
      const threshold = v.lowStockThreshold ?? 5
      const backorder = v.allowBackorder ?? false
      const existing = stockMap.get(v.productId)
      if (!existing) {
        stockMap.set(v.productId, { total: qty, threshold, backorder })
      } else {
        existing.total += qty
        existing.backorder = existing.backorder || backorder
        existing.threshold = Math.min(existing.threshold, threshold)
      }

      const list = swatchMap.get(v.productId) ?? []
      list.push({
        id: v.id,
        title: v.title,
        colorHex: resolveSwatchColorHex(v.title, v.options),
        priceCents: v.priceCents,
      })
      swatchMap.set(v.productId, list)
    }

    const reviewMap = new Map(
      reviewStats.map((r) => [
        r.productId,
        { avg: Number(r.avgRating), count: Number(r.count) },
      ]),
    )

    const hydratedWithScore: Array<{
      item: ProductListItem
      score: number
      createdAt: number
    }> = scored.map(({ product: p, score }) => {
      const cat = p.categoryId ? categoryMap.get(p.categoryId) : undefined
      const img = primaryImageMap.get(p.id)
      const stock = stockMap.get(p.id) ?? {
        total: 0,
        threshold: 5,
        backorder: false,
      }
      const review = reviewMap.get(p.id)

      return {
        score,
        createdAt: p.createdAt.getTime(),
        item: {
          id: p.id,
          title: p.title,
          slug: p.slug,
          shortDescription: p.shortDescription,
          brand: p.brand,
          badge: p.badge,
          basePriceCents: p.basePriceCents,
          compareAtPriceCents: p.compareAtPriceCents,
          currency: p.currency,
          isFeatured: p.isFeatured,
          primaryImageUrl: img?.url ?? null,
          primaryImageAlt: img?.altText ?? p.title,
          category: cat ? { id: cat.id, name: cat.name, slug: cat.slug } : null,
          stockStatus: computeStockStatus(
            stock.total,
            stock.threshold,
            stock.backorder,
          ),
          totalStock: stock.total,
          averageRating: review ? review.avg : null,
          reviewCount: review ? review.count : 0,
          variantSwatches: swatchMap.get(p.id) ?? [],
        },
      }
    })

    // Compute facets from query-matched pool before narrowing by individual facets
    const categoryCounts = new Map<string, SearchFacetCount>()
    const brandCounts = new Map<string, SearchFacetCount>()
    const badgeCounts = new Map<string, SearchFacetCount>()
    let minAvailablePriceCents = Number.POSITIVE_INFINITY
    let maxAvailablePriceCents = 0

    for (const { item } of hydratedWithScore) {
      if (item.category) {
        const prev = categoryCounts.get(item.category.slug)
        categoryCounts.set(item.category.slug, {
          value: item.category.slug,
          label: item.category.name,
          count: (prev?.count ?? 0) + 1,
        })
      }
      if (item.brand) {
        const prev = brandCounts.get(item.brand)
        brandCounts.set(item.brand, {
          value: item.brand,
          label: item.brand,
          count: (prev?.count ?? 0) + 1,
        })
      }
      if (item.badge) {
        const prev = badgeCounts.get(item.badge)
        badgeCounts.set(item.badge, {
          value: item.badge,
          label: item.badge.replace('_', ' '),
          count: (prev?.count ?? 0) + 1,
        })
      }
      minAvailablePriceCents = Math.min(
        minAvailablePriceCents,
        item.basePriceCents,
      )
      maxAvailablePriceCents = Math.max(
        maxAvailablePriceCents,
        item.basePriceCents,
      )
    }

    const filtered = hydratedWithScore.filter(({ item }) => {
      if (data?.category && item.category?.slug !== data.category) return false
      if (
        data?.brand &&
        item.brand?.toLowerCase() !== data.brand.toLowerCase()
      ) {
        return false
      }
      if (
        data?.minPrice !== undefined &&
        item.basePriceCents < Math.round(data.minPrice * 100)
      ) {
        return false
      }
      if (
        data?.maxPrice !== undefined &&
        item.basePriceCents > Math.round(data.maxPrice * 100)
      ) {
        return false
      }
      if (
        data?.minRating !== undefined &&
        (item.averageRating ?? 0) < data.minRating
      ) {
        return false
      }
      if (data?.badge && item.badge !== data.badge) return false
      if (data?.inStockOnly && item.stockStatus === 'out_of_stock') return false
      return true
    })

    const sort = data?.sort ?? 'relevance'
    filtered.sort((a, b) => {
      switch (sort) {
        case 'price_asc':
          return a.item.basePriceCents - b.item.basePriceCents
        case 'price_desc':
          return b.item.basePriceCents - a.item.basePriceCents
        case 'newest':
          return b.createdAt - a.createdAt
        case 'rating_desc':
          return (b.item.averageRating ?? 0) - (a.item.averageRating ?? 0)
        case 'featured':
          return (
            Number(b.item.isFeatured) - Number(a.item.isFeatured) ||
            b.createdAt - a.createdAt
          )
        case 'relevance':
        default:
          return (
            b.score - a.score ||
            Number(b.item.isFeatured) - Number(a.item.isFeatured)
          )
      }
    })

    const page = data?.page ?? 1
    const pageSize = data?.pageSize ?? 16
    const total = filtered.length
    const totalPages = Math.max(1, Math.ceil(total / pageSize))
    const offset = (page - 1) * pageSize
    const items = filtered.slice(offset, offset + pageSize).map((x) => x.item)

    if (query.length > 0) {
      try {
        const userId = await getOptionalUserId()
        await db.insert(searchEvents).values({
          userId,
          query: query.toLowerCase(),
          filters: {
            category: data?.category,
            brand: data?.brand,
            minPrice: data?.minPrice,
            maxPrice: data?.maxPrice,
            inStockOnly: data?.inStockOnly,
            sort,
          },
          resultsCount: total,
        })
      } catch {
        // analytics logging must never fail search
      }
    }

    return {
      query,
      items,
      total,
      page,
      pageSize,
      totalPages,
      facets: {
        categories: Array.from(categoryCounts.values()).sort(
          (a, b) => b.count - a.count,
        ),
        brands: Array.from(brandCounts.values()).sort(
          (a, b) => b.count - a.count,
        ),
        badges: Array.from(badgeCounts.values()).sort(
          (a, b) => b.count - a.count,
        ),
        minAvailablePriceCents:
          minAvailablePriceCents === Number.POSITIVE_INFINITY
            ? 0
            : minAvailablePriceCents,
        maxAvailablePriceCents,
      },
    }
  })

export const getSearchSuggestionsFn = createServerFn({ method: 'GET' })
  .validator((raw: unknown) => suggestionsInputSchema.parse(raw))
  .handler(async ({ data }): Promise<SearchSuggestionsResponse> => {
    await enforceRateLimitAsync({
      namespace: 'search-suggestions',
      limit: 90,
      windowMs: 60_000,
    })

    const q = data.q.trim().toLowerCase()
    if (!q) {
      return { products: [], categories: [] }
    }

    const tokens = q.split(/\s+/).filter(Boolean)
    const likePattern = `%${q}%`
    const db = getDb()

    const [candidateProducts, allCategories] = await Promise.all([
      db
        .select()
        .from(products)
        .where(
          and(
            eq(products.status, 'active'),
            sql`(
              to_tsvector(
                'english',
                coalesce(${products.title}, '') || ' ' ||
                coalesce(${products.brand}, '') || ' ' ||
                coalesce(${products.shortDescription}, '')
              ) @@ websearch_to_tsquery('english', ${q})
              OR ${products.title} ILIKE ${likePattern}
              OR coalesce(${products.brand}, '') ILIKE ${likePattern}
              OR array_to_string(${products.tags}, ' ') ILIKE ${likePattern}
            )`,
          ),
        )
        .limit(12),
      db.select().from(categories).orderBy(asc(categories.sortOrder)),
    ])

    const matchedProducts = candidateProducts
      .map((p) => ({ product: p, score: scoreProductMatch(p, tokens) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map((x) => x.product)

    const images =
      matchedProducts.length > 0
        ? await db
            .select()
            .from(productImages)
            .where(
              inArray(
                productImages.productId,
                matchedProducts.map((p) => p.id),
              ),
            )
            .orderBy(desc(productImages.isPrimary), asc(productImages.sortOrder))
        : []

    const imageMap = new Map<string, string>()
    for (const img of images) {
      if (!imageMap.has(img.productId)) {
        imageMap.set(img.productId, img.url)
      }
    }

    const matchedCategories = allCategories
      .filter((c) => c.name.toLowerCase().includes(q))
      .slice(0, 3)
      .map((c) => ({ name: c.name, slug: c.slug }))

    return {
      products: matchedProducts.map((p) => ({
        id: p.id,
        title: p.title,
        slug: p.slug,
        brand: p.brand,
        basePriceCents: p.basePriceCents,
        currency: p.currency,
        imageUrl: imageMap.get(p.id) ?? null,
      })),
      categories: matchedCategories,
    }
  })

export const getPopularSearchesFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<string[]> => {
    const cacheKey = 'cache:search:popular'
    const cached = await getCachedJson<string[]>(cacheKey)
    if (cached && cached.length > 0) {
      return cached
    }

    try {
      const db = getDb()
      const rows = await db
        .select({
          query: searchEvents.query,
          count: sql<number>`count(*)::int`,
        })
        .from(searchEvents)
        .groupBy(searchEvents.query)
        .orderBy(desc(sql`count(*)`))
        .limit(5)

      if (rows.length > 0) {
        const terms = rows.map((r) => r.query)
        await setCachedJson(cacheKey, terms, 60)
        return terms
      }
    } catch {
      // fall through to curated defaults
    }

    return ['headphones', 'titanium', 'keyboard', 'charger', 'smart lamp']
  },
)
