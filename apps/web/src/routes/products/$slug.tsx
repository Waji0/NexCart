import { useEffect, useState } from 'react'
import { useThrottledCallback } from '@tanstack/react-pacer'
import { useMutation, useQuery, useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, Link, notFound } from '@tanstack/react-router'
import {
  Bell,
  Check,
  ChevronRight,
  Heart,
  RefreshCw,
  Ruler,
  ShoppingBag,
  Star,
} from 'lucide-react'
import { Badge, Button, Card, cn, Separator } from '@nexcart/ui'
import { useAddToCartMutation } from '../../features/cart/queries'
import { DeliveryEstimateCard } from '../../features/catalog/components/delivery-estimate-card'
import { FitAdvisorModal } from '../../features/catalog/components/fit-advisor-modal'
import { MarkdownContent } from '../../features/catalog/components/markdown-content'
import {
  getStockBadgeInfo,
  ProductCard,
} from '../../features/catalog/components/product-card'
import { ProductImageZoom } from '../../features/catalog/components/product-image-zoom'
import { RecentlyViewedSection } from '../../features/catalog/components/recently-viewed'
import { productBySlugQueryOptions } from '../../features/catalog/queries'
import { getShippingMethodsFn } from '../../features/checkout/server'
import { subscribeBackInStockFn } from '../../features/ops/server'
import { ProductQaSection } from '../../features/questions/components/product-qa'
import { ProductReviewsSection } from '../../features/reviews/components/product-reviews'
import {
  useToggleWishlistMutation,
  wishlistQueryOptions,
} from '../../features/wishlist/queries'
import { recordRecentlyViewedItem } from '../../lib/recently-viewed-db'
import { setAppliedCouponCode } from '../../stores/cart-store'
import { useDisplayPrice } from '../../stores/currency-store'
import { addToast } from '../../stores/ui-store'

export const Route = createFileRoute('/products/$slug')({
  loader: async ({ context, params }) => {
    const product = await context.queryClient.ensureQueryData(
      productBySlugQueryOptions(params.slug),
    )

    if (!product) {
      throw notFound()
    }

    return { product }
  },
  head: ({ loaderData }) => {
    const product = loaderData?.product
    const title = product?.seoTitle ?? (product ? `${product.title} | NexCart` : 'Product | NexCart')
    const description =
      product?.seoDescription ??
      product?.shortDescription ??
      'Shop modern tech products on NexCart.'

    return {
      meta: [
        { title },
        { name: 'description', content: description },
        { property: 'og:title', content: title },
        { property: 'og:description', content: description },
        { property: 'og:type', content: 'product' },
        ...(product?.primaryImageUrl
          ? [{ property: 'og:image', content: product.primaryImageUrl }]
          : []),
      ],
    }
  },
  component: ProductDetailPage,
})

function ProductDetailPage() {
  const { slug } = Route.useParams()
  const { data: product } = useSuspenseQuery(productBySlugQueryOptions(slug))
  const { data: wishlist = [] } = useQuery(wishlistQueryOptions())
  const { data: shippingMethods = [] } = useQuery({
    queryKey: ['checkout', 'shipping-methods'],
    queryFn: () => getShippingMethodsFn(),
    staleTime: 300_000,
  })
  const addToCart = useAddToCartMutation()
  const toggleWishlist = useToggleWishlistMutation()
  const backInStockMutation = useMutation({
    mutationFn: (vars: {
      productId: string
      variantId: string
      productTitle: string
      variantTitle: string
    }) => subscribeBackInStockFn({ data: vars }),
    onSuccess: (res) => {
      addToast({
        title: res.alreadySubscribed
          ? 'Already subscribed'
          : 'Back-in-stock alert saved',
        description: res.alreadySubscribed
          ? 'You are already on the alert list for this option.'
          : 'We will notify you as soon as this option is restocked.',
        variant: 'success',
      })
    },
    onError: (err) => {
      addToast({
        title: 'Sign in to subscribe',
        description:
          err instanceof Error ? err.message : 'Please sign in first.',
        variant: 'destructive',
      })
    },
  })

  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    null,
  )
  const [purchaseMode, setPurchaseMode] = useState<'once' | 'subscribe'>('once')
  const [subscribeInterval, setSubscribeInterval] = useState<'30' | '60'>('30')
  const [isFitAdvisorOpen, setIsFitAdvisorOpen] = useState(false)
  const { format: formatDisplayPrice } = useDisplayPrice()

  useEffect(() => {
    if (!product) return
    recordRecentlyViewedItem({
      id: product.id,
      slug: product.slug,
      title: product.title,
      priceCents: product.basePriceCents,
      currency: product.currency,
      imageUrl: product.primaryImageUrl,
    })
  }, [product])

  const handleThrottledAddToCart = useThrottledCallback(
    (productId: string, variantId: string) => {
      addToCart.mutate({ productId, variantId, quantity: 1 })
    },
    { wait: 600 },
  )

  if (!product) {
    return null
  }

  const isWishlisted = wishlist.some((w) => w.productId === product.id)

  const activeVariant =
    product.variants.find((v) => v.id === selectedVariantId) ??
    product.variants.find((v) => v.isDefault) ??
    product.variants[0] ??
    null

  const displayPrice = activeVariant?.priceCents ?? product.basePriceCents
  const effectiveDisplayPrice =
    purchaseMode === 'subscribe'
      ? Math.round(displayPrice * 0.9)
      : displayPrice
  const displayCompareAt =
    activeVariant?.compareAtPriceCents ?? product.compareAtPriceCents
  const displayStockStatus = activeVariant?.stockStatus ?? product.stockStatus
  const stockInfo = getStockBadgeInfo(displayStockStatus)
  const canPurchase = displayStockStatus !== 'out_of_stock'

  const attributeEntries = Object.entries(product.attributes)

  function handleAddToCart() {
    if (!product || !activeVariant) return
    if (purchaseMode === 'subscribe') {
      setAppliedCouponCode('WELCOME10')
      addToast({
        title: `Subscribe & Save (${subscribeInterval}-day delivery)`,
        description:
          '10% recurring savings selected — cancel or skip anytime in My Account.',
        variant: 'success',
      })
    }
    handleThrottledAddToCart(product.id, activeVariant.id)
  }

  const productJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    description: product.seoDescription ?? product.shortDescription ?? undefined,
    image: product.images.map((img) => img.url),
    sku: activeVariant?.sku ?? product.slug,
    brand: product.brand ? { '@type': 'Brand', name: product.brand } : undefined,
    offers: {
      '@type': 'Offer',
      priceCurrency: product.currency,
      price: (displayPrice / 100).toFixed(2),
      availability: canPurchase
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock',
    },
    ...(product.averageRating !== null && product.reviewCount > 0
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: product.averageRating.toFixed(1),
            reviewCount: product.reviewCount,
          },
        }
      : {}),
  }

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: '/' },
      { '@type': 'ListItem', position: 2, name: 'Products', item: '/products' },
      ...(product.category
        ? [
            {
              '@type': 'ListItem',
              position: 3,
              name: product.category.name,
              item: `/categories/${product.category.slug}`,
            },
          ]
        : []),
      {
        '@type': 'ListItem',
        position: product.category ? 4 : 3,
        name: product.title,
        item: `/products/${product.slug}`,
      },
    ],
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <nav
        aria-label="Breadcrumb"
        className="mb-8 flex flex-wrap items-center gap-1.5 text-sm text-zinc-500 dark:text-zinc-400"
      >
        <Link to="/" className="hover:text-zinc-900 dark:hover:text-zinc-100">
          Home
        </Link>
        <ChevronRight className="h-4 w-4" />
        <Link
          to="/products"
          className="hover:text-zinc-900 dark:hover:text-zinc-100"
        >
          Products
        </Link>
        {product.category ? (
          <>
            <ChevronRight className="h-4 w-4" />
            <Link
              to="/categories/$slug"
              params={{ slug: product.category.slug }}
              className="hover:text-zinc-900 dark:hover:text-zinc-100"
            >
              {product.category.name}
            </Link>
          </>
        ) : null}
        <ChevronRight className="h-4 w-4" />
        <span className="font-medium text-zinc-900 dark:text-zinc-100">
          {product.title}
        </span>
      </nav>

      <div className="grid gap-10 lg:grid-cols-2">
        <ProductImageZoom images={product.images} productTitle={product.title} />

        <div className="flex flex-col">
          <div className="flex flex-wrap items-center gap-2">
            {product.brand ? (
              <Badge variant="outline">{product.brand}</Badge>
            ) : null}
            {product.badge ? (
              <Badge variant="secondary" className="capitalize">
                {product.badge.replace('_', ' ')}
              </Badge>
            ) : null}
          </div>

          <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
            {product.title}
          </h1>

          {product.averageRating !== null && product.reviewCount > 0 ? (
            <div className="mt-3 flex items-center gap-1.5 text-sm text-zinc-600 dark:text-zinc-400">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
              <span className="font-medium text-zinc-900 dark:text-zinc-100">
                {product.averageRating.toFixed(1)}
              </span>
              <span>({product.reviewCount} reviews)</span>
            </div>
          ) : null}

          <div className="mt-5 flex items-baseline gap-3">
            <span className="text-3xl font-semibold tracking-tight">
              {formatDisplayPrice(effectiveDisplayPrice, product.currency)}
            </span>
            {purchaseMode === 'subscribe' ? (
              <span className="text-base text-zinc-400 line-through">
                {formatDisplayPrice(displayPrice, product.currency)}
              </span>
            ) : displayCompareAt && displayCompareAt > displayPrice ? (
              <span className="text-base text-zinc-400 line-through">
                {formatDisplayPrice(displayCompareAt, product.currency)}
              </span>
            ) : null}
            {purchaseMode === 'subscribe' ? (
              <Badge variant="success">Save 10%</Badge>
            ) : null}
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            <span className={cn('font-medium', stockInfo.className)}>
              {stockInfo.label}
            </span>
            {activeVariant && displayStockStatus === 'low_stock' ? (
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-200">
                Only {activeVariant.quantityAvailable} left — order soon
              </span>
            ) : null}
            {activeVariant ? (
              <span className="text-zinc-400">· SKU: {activeVariant.sku}</span>
            ) : null}
          </div>

          {product.shortDescription ? (
            <p className="mt-5 text-sm leading-6 text-zinc-600 dark:text-zinc-300">
              {product.shortDescription}
            </p>
          ) : null}

          {product.variants.length > 0 ? (
            <div className="mt-6 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                  Select option
                </p>
                <button
                  type="button"
                  onClick={() => setIsFitAdvisorOpen(true)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600 underline underline-offset-4 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                >
                  <Ruler className="h-3.5 w-3.5" />
                  Fit &amp; Compatibility Guide
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((variant) => {
                  const isSelected = activeVariant?.id === variant.id
                  const isSoldOut = variant.stockStatus === 'out_of_stock'
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => setSelectedVariantId(variant.id)}
                      className={cn(
                        'inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-sm transition-colors',
                        isSelected
                          ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900'
                          : 'border-zinc-200 bg-white text-zinc-900 hover:border-zinc-400 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:hover:border-zinc-500',
                        isSoldOut && 'opacity-55',
                      )}
                    >
                      {isSelected ? <Check className="h-3.5 w-3.5" /> : null}
                      <span>{variant.title}</span>
                      {isSoldOut ? (
                        <span className="text-xs">(Sold out)</span>
                      ) : null}
                    </button>
                  )
                })}
              </div>
            </div>
          ) : null}

          <div className="mt-6 grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setPurchaseMode('once')}
              className={cn(
                'rounded-xl border p-3 text-left transition-colors',
                purchaseMode === 'once'
                  ? 'border-zinc-900 bg-zinc-50 dark:border-zinc-100 dark:bg-zinc-900/70'
                  : 'border-zinc-200 hover:border-zinc-400 dark:border-zinc-800',
              )}
            >
              <p className="text-xs font-semibold">One-time purchase</p>
              <p className="mt-0.5 text-xs text-zinc-500">
                {formatDisplayPrice(displayPrice, product.currency)}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setPurchaseMode('subscribe')}
              className={cn(
                'rounded-xl border p-3 text-left transition-colors',
                purchaseMode === 'subscribe'
                  ? 'border-emerald-600 bg-emerald-50/60 dark:border-emerald-500 dark:bg-emerald-950/30'
                  : 'border-zinc-200 hover:border-zinc-400 dark:border-zinc-800',
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-1 text-xs font-semibold">
                  <RefreshCw className="h-3 w-3 text-emerald-600" />
                  Subscribe &amp; Save
                </p>
                <Badge variant="success" className="px-1.5 py-0 text-[10px]">
                  -10%
                </Badge>
              </div>
              <p className="mt-0.5 text-xs text-zinc-500">
                {formatDisplayPrice(
                  Math.round(displayPrice * 0.9),
                  product.currency,
                )}{' '}
                · Every {subscribeInterval} days
              </p>
            </button>
          </div>

          {purchaseMode === 'subscribe' ? (
            <div className="mt-2 flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400">
              <span>Delivery cadence:</span>
              {(['30', '60'] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setSubscribeInterval(days)}
                  className={cn(
                    'rounded-full border px-2.5 py-0.5 text-xs',
                    subscribeInterval === days
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-zinc-200 dark:border-zinc-800',
                  )}
                >
                  Every {days} days
                </button>
              ))}
            </div>
          ) : null}

          <div className="mt-6 flex flex-wrap gap-3">
            <Button
              type="button"
              size="lg"
              className="flex-1 sm:flex-none sm:min-w-56"
              disabled={!canPurchase || !activeVariant || addToCart.isPending}
              onClick={handleAddToCart}
            >
              <ShoppingBag className="h-4 w-4" />
              {addToCart.isPending
                ? 'Adding...'
                : displayStockStatus === 'backorder'
                  ? 'Preorder Now'
                  : canPurchase
                    ? 'Add to Cart'
                    : 'Out of Stock'}
            </Button>

            <Button
              type="button"
              size="lg"
              variant="outline"
              disabled={toggleWishlist.isPending}
              onClick={() => toggleWishlist.mutate(product.id)}
              aria-label={
                isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'
              }
            >
              <Heart
                className={cn(
                  'h-4 w-4',
                  isWishlisted && 'fill-red-500 text-red-500',
                )}
              />
              {isWishlisted ? 'Saved' : 'Save'}
            </Button>

            {!canPurchase && activeVariant ? (
              <Button
                type="button"
                size="lg"
                variant="outline"
                disabled={backInStockMutation.isPending}
                onClick={() =>
                  backInStockMutation.mutate({
                    productId: product.id,
                    variantId: activeVariant.id,
                    productTitle: product.title,
                    variantTitle: activeVariant.title,
                  })
                }
              >
                <Bell className="h-4 w-4" />
                {backInStockMutation.isPending
                  ? 'Saving alert...'
                  : 'Notify When Back in Stock'}
              </Button>
            ) : null}
          </div>

          <DeliveryEstimateCard
            shippingMethods={shippingMethods}
            priceCents={displayPrice}
            currency={product.currency}
          />

          {attributeEntries.length > 0 ? (
            <Card className="mt-8 p-4">
              <h2 className="text-sm font-semibold">Specifications</h2>
              <dl className="mt-3 divide-y divide-zinc-200 text-sm dark:divide-zinc-800">
                {attributeEntries.map(([key, value]) => (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-4 py-2"
                  >
                    <dt className="text-zinc-500 dark:text-zinc-400">{key}</dt>
                    <dd className="font-medium text-zinc-900 dark:text-zinc-100">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
            </Card>
          ) : null}
        </div>
      </div>

      {product.descriptionMarkdown ? (
        <>
          <Separator className="my-12" />
          <section className="max-w-3xl">
            <MarkdownContent content={product.descriptionMarkdown} />
          </section>
        </>
      ) : null}

      <Separator className="my-12" />
      <ProductReviewsSection productId={product.id} />

      <Separator className="my-12" />
      <ProductQaSection productId={product.id} />

      <Separator className="my-12" />
      <RecentlyViewedSection excludeProductId={product.id} />

      {product.relatedProducts.length > 0 ? (
        <>
          <Separator className="my-12" />
          <section aria-labelledby="related-heading">
            <h2
              id="related-heading"
              className="text-2xl font-semibold tracking-tight"
            >
              Related Products
            </h2>
            <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {product.relatedProducts.map((related) => (
                <ProductCard key={related.id} product={related} />
              ))}
            </div>
          </section>
        </>
      ) : null}
      <FitAdvisorModal
        isOpen={isFitAdvisorOpen}
        onClose={() => setIsFitAdvisorOpen(false)}
        productTitle={product.title}
        variants={product.variants}
        attributes={product.attributes}
        onSelectVariant={(variantId) => setSelectedVariantId(variantId)}
      />
    </div>
  )
}
