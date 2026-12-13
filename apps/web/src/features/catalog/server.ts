import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { and, asc, desc, eq, inArray, ne, sql } from '@nexcart/db'
import {
  categories,
  inventoryRecords,
  productImages,
  products,
  productVariants,
  reviews,
} from '@nexcart/db/schema'
import { getDb } from '../../lib/db'
import type {
  CatalogPageResult,
  CategorySummary,
  ProductDetail,
  ProductListItem,
  ProductVariantDetail,
  ProductVariantSwatch,
  StockStatus,
} from './types'

const COLOR_SWATCH_MAP: Array<[string, string]> = [
  ['obsidian', '#18181b'],
  ['midnight', '#1e293b'],
  ['black', '#18181b'],
  ['graphite', '#3f3f46'],
  ['slate', '#475569'],
  ['titanium', '#71717a'],
  ['silver', '#d4d4d8'],
  ['white', '#f4f4f5'],
  ['ivory', '#fafaf9'],
  ['sand', '#d6c7b2'],
  ['gold', '#d97706'],
  ['amber', '#f59e0b'],
  ['terracotta', '#c2410c'],
  ['rust', '#9a3412'],
  ['crimson', '#dc2626'],
  ['rose', '#f43f5e'],
  ['sage', '#6b8e78'],
  ['olive', '#4d7c0f'],
  ['emerald', '#10b981'],
  ['forest', '#15803d'],
  ['navy', '#1e3a8a'],
  ['cobalt', '#2563eb'],
  ['sky', '#0ea5e9'],
  ['blue', '#3b82f6'],
]

export function resolveSwatchColorHex(
  title: string,
  options?: Record<string, string> | null,
): string | null {
  const candidate = [title, ...Object.values(options ?? {})]
    .join(' ')
    .toLowerCase()
  for (const [keyword, hex] of COLOR_SWATCH_MAP) {
    if (candidate.includes(keyword)) return hex
  }
  return null
}

const catalogInputSchema = z
  .object({
    categorySlug: z.string().optional(),
    sort: z
      .enum(['featured', 'newest', 'price_asc', 'price_desc'])
      .optional()
      .default('featured'),
    inStockOnly: z.boolean().optional().default(false),
    page: z.number().int().min(1).optional().default(1),
    pageSize: z.number().int().min(1).max(48).optional().default(12),
  })
  .optional()

const slugInputSchema = z.object({
  slug: z.string().min(1),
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

async function hydrateProductListItems(
  productRows: Array<typeof products.$inferSelect>,
): Promise<ProductListItem[]> {
  if (productRows.length === 0) return []

  const db = getDb()
  const productIds = productRows.map((p) => p.id)

  const [images, variants, categoryRows, reviewStats] = await Promise.all([
    db
      .select()
      .from(productImages)
      .where(inArray(productImages.productId, productIds))
      .orderBy(desc(productImages.isPrimary), asc(productImages.sortOrder)),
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
      .orderBy(desc(productVariants.isDefault), asc(productVariants.priceCents)),
    db.select().from(categories),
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
      stockMap.set(v.productId, {
        total: qty,
        threshold,
        backorder,
      })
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

  return productRows.map((p) => {
    const cat = p.categoryId ? categoryMap.get(p.categoryId) : undefined
    const img = primaryImageMap.get(p.id)
    const stock = stockMap.get(p.id) ?? {
      total: 0,
      threshold: 5,
      backorder: false,
    }
    const review = reviewMap.get(p.id)

    return {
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
    }
  })
}

export const getCategoriesFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<CategorySummary[]> => {
    const db = getDb()
    const [catRows, counts] = await Promise.all([
      db.select().from(categories).orderBy(asc(categories.sortOrder)),
      db
        .select({
          categoryId: products.categoryId,
          count: sql<number>`count(*)::int`,
        })
        .from(products)
        .where(eq(products.status, 'active'))
        .groupBy(products.categoryId),
    ])

    const countMap = new Map(
      counts
        .filter((c) => c.categoryId !== null)
        .map((c) => [c.categoryId as string, Number(c.count)]),
    )

    return catRows.map((cat) => ({
      id: cat.id,
      name: cat.name,
      slug: cat.slug,
      description: cat.description,
      imageUrl: cat.imageUrl,
      productCount: countMap.get(cat.id) ?? 0,
    }))
  },
)

export const getFeaturedProductsFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<ProductListItem[]> => {
    const db = getDb()
    const rows = await db
      .select()
      .from(products)
      .where(and(eq(products.status, 'active'), eq(products.isFeatured, true)))
      .orderBy(desc(products.createdAt))
      .limit(4)

    return hydrateProductListItems(rows)
  },
)

export const getProductsFn = createServerFn({ method: 'GET' })
  .validator((raw: unknown) => catalogInputSchema.parse(raw))
  .handler(async ({ data }): Promise<CatalogPageResult> => {
    const db = getDb()
    const sort = data?.sort ?? 'featured'
    const page = data?.page ?? 1
    const pageSize = data?.pageSize ?? 12
    const inStockOnly = data?.inStockOnly ?? false
    const categorySlug = data?.categorySlug

    let activeCategory: CategorySummary | null = null
    const conditions = [eq(products.status, 'active')]

    if (categorySlug) {
      const [cat] = await db
        .select()
        .from(categories)
        .where(eq(categories.slug, categorySlug))
        .limit(1)

      if (!cat) {
        return {
          items: [],
          total: 0,
          page,
          pageSize,
          totalPages: 0,
          activeCategory: null,
        }
      }

      activeCategory = {
        id: cat.id,
        name: cat.name,
        slug: cat.slug,
        description: cat.description,
        imageUrl: cat.imageUrl,
        productCount: 0,
      }
      conditions.push(eq(products.categoryId, cat.id))
    }

    const orderByClause =
      sort === 'price_asc'
        ? [asc(products.basePriceCents)]
        : sort === 'price_desc'
          ? [desc(products.basePriceCents)]
          : sort === 'newest'
            ? [desc(products.createdAt)]
            : [desc(products.isFeatured), desc(products.createdAt)]

    const allMatchingRows = await db
      .select()
      .from(products)
      .where(and(...conditions))
      .orderBy(...orderByClause)

    const hydrated = await hydrateProductListItems(allMatchingRows)
    const filtered = inStockOnly
      ? hydrated.filter((item) => item.stockStatus !== 'out_of_stock')
      : hydrated

    if (activeCategory) {
      activeCategory.productCount = filtered.length
    }

    const total = filtered.length
    const totalPages = Math.max(1, Math.ceil(total / pageSize))
    const offset = (page - 1) * pageSize
    const items = filtered.slice(offset, offset + pageSize)

    return {
      items,
      total,
      page,
      pageSize,
      totalPages,
      activeCategory,
    }
  })

export const getProductBySlugFn = createServerFn({ method: 'GET' })
  .validator((raw: unknown) => slugInputSchema.parse(raw))
  .handler(async ({ data }): Promise<ProductDetail | null> => {
    const db = getDb()
    const [product] = await db
      .select()
      .from(products)
      .where(and(eq(products.slug, data.slug), eq(products.status, 'active')))
      .limit(1)

    if (!product) return null

    const [hydratedList, images, variantRows, relatedRows] = await Promise.all([
      hydrateProductListItems([product]),
      db
        .select()
        .from(productImages)
        .where(eq(productImages.productId, product.id))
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
        .where(eq(productVariants.productId, product.id))
        .orderBy(desc(productVariants.isDefault), asc(productVariants.title)),
      product.categoryId
        ? db
            .select()
            .from(products)
            .where(
              and(
                eq(products.status, 'active'),
                eq(products.categoryId, product.categoryId),
                ne(products.id, product.id),
              ),
            )
            .limit(4)
        : db
            .select()
            .from(products)
            .where(
              and(eq(products.status, 'active'), ne(products.id, product.id)),
            )
            .orderBy(desc(products.isFeatured))
            .limit(4),
    ])

    const baseItem = hydratedList[0]
    if (!baseItem) return null

    const variants: ProductVariantDetail[] = variantRows.map(
      ({ variant, inventory }) => {
        const qty = inventory?.quantityAvailable ?? 0
        const threshold = inventory?.lowStockThreshold ?? 5
        const allowBackorder = inventory?.allowBackorder ?? false

        return {
          id: variant.id,
          sku: variant.sku,
          title: variant.title,
          priceCents: variant.priceCents,
          compareAtPriceCents: variant.compareAtPriceCents,
          options: variant.options ?? {},
          isDefault: variant.isDefault,
          quantityAvailable: qty,
          lowStockThreshold: threshold,
          allowBackorder,
          stockStatus: computeStockStatus(qty, threshold, allowBackorder),
        }
      },
    )

    const relatedProducts = await hydrateProductListItems(relatedRows)

    return {
      ...baseItem,
      descriptionMarkdown: product.descriptionMarkdown,
      tags: product.tags,
      attributes: product.attributes ?? {},
      seoTitle: product.seoTitle,
      seoDescription: product.seoDescription,
      images: images.map((img) => ({
        id: img.id,
        url: img.url,
        altText: img.altText,
        isPrimary: img.isPrimary,
      })),
      variants,
      relatedProducts,
    }
  })
