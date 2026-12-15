import { createFileRoute, Link, notFound } from '@tanstack/react-router'
import { Heart } from 'lucide-react'
import { formatPrice } from '@nexcart/core/currency'
import { Badge, Button, Card } from '@nexcart/ui'
import { getPublicWishlistFn } from '../../features/wishlist/server'

export const Route = createFileRoute('/wishlist/$shareToken')({
  loader: async ({ params }) => {
    const wishlist = await getPublicWishlistFn({
      data: { shareToken: params.shareToken },
    })
    if (!wishlist) {
      throw notFound()
    }
    return { wishlist }
  },
  head: ({ loaderData }) => ({
    meta: [
      {
        title: loaderData?.wishlist
          ? `${loaderData.wishlist.ownerName}'s Wishlist | NexCart`
          : 'Shared Wishlist | NexCart',
      },
    ],
  }),
  component: PublicWishlistPage,
})

function PublicWishlistPage() {
  const { wishlist } = Route.useLoaderData()

  return (
    <section className="mx-auto w-full max-w-5xl px-4 py-12">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <Badge variant="secondary" className="mb-2 gap-1">
            <Heart className="h-3 w-3 fill-red-500 text-red-500" />
            Shared Wishlist
          </Badge>
          <h1 className="text-3xl font-semibold tracking-tight">
            {wishlist.ownerName}&apos;s {wishlist.name}
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            {wishlist.items.length}{' '}
            {wishlist.items.length === 1 ? 'item' : 'items'} saved
          </p>
        </div>

        <Button asChild variant="outline">
          <Link to="/products">Explore NexCart</Link>
        </Button>
      </div>

      {wishlist.items.length === 0 ? (
        <Card className="p-10 text-center text-sm text-zinc-500">
          This wishlist does not have any items yet.
        </Card>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {wishlist.items.map((item) => (
            <Card key={item.wishlistItemId} className="overflow-hidden">
              <Link
                to="/products/$slug"
                params={{ slug: item.slug }}
                className="block aspect-4/3 bg-zinc-100 dark:bg-zinc-900"
              >
                {item.imageUrl ? (
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    className="h-full w-full object-cover"
                  />
                ) : null}
              </Link>
              <div className="p-4">
                <Link
                  to="/products/$slug"
                  params={{ slug: item.slug }}
                  className="font-semibold hover:underline"
                >
                  {item.title}
                </Link>
                <p className="mt-1 text-sm font-medium">
                  {formatPrice(item.basePriceCents, item.currency)}
                </p>
                <Button asChild size="sm" className="mt-4 w-full">
                  <Link to="/products/$slug" params={{ slug: item.slug }}>
                    View Product
                  </Link>
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </section>
  )
}
