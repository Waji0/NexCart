import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { Check, Globe, Heart, Lock, Share2, Trash2 } from 'lucide-react'
import { formatPrice } from '@nexcart/core/currency'
import { Button, Card } from '@nexcart/ui'
import {
  useToggleWishlistMutation,
  wishlistQueryOptions,
} from '../../features/wishlist/queries'
import {
  getWishlistShareStateFn,
  toggleWishlistSharingFn,
} from '../../features/wishlist/server'
import { addToast } from '../../stores/ui-store'

export const Route = createFileRoute('/account/wishlist')({
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(wishlistQueryOptions())
  },
  head: () => ({
    meta: [{ title: 'Wishlist | My Account | NexCart' }],
  }),
  component: AccountWishlistPage,
})

function AccountWishlistPage() {
  const { data: items = [] } = useQuery(wishlistQueryOptions())
  const { data: shareState } = useQuery({
    queryKey: ['wishlist', 'share-state'],
    queryFn: () => getWishlistShareStateFn(),
  })
  const queryClient = useQueryClient()
  const toggleWishlist = useToggleWishlistMutation()
  const [copied, setCopied] = useState(false)

  const shareMutation = useMutation({
    mutationFn: (isPublic: boolean) =>
      toggleWishlistSharingFn({ data: { isPublic } }),
    onSuccess: async (next) => {
      await queryClient.invalidateQueries({
        queryKey: ['wishlist', 'share-state'],
      })
      addToast({
        title: next.isPublic ? 'Wishlist is now public' : 'Wishlist is private',
        description: next.isPublic
          ? 'Anyone with your share link can view your saved items.'
          : 'Your wishlist is no longer publicly accessible.',
        variant: 'success',
      })
    },
  })

  async function handleCopyShareLink() {
    if (!shareState?.shareToken) return
    const url = `${window.location.origin}/wishlist/${shareState.shareToken}`
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      addToast({ title: 'Share link copied', variant: 'success' })
      setTimeout(() => setCopied(false), 2000)
    } catch {
      addToast({ title: 'Could not copy link', variant: 'destructive' })
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Saved Wishlist</h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Products you saved for later.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={shareMutation.isPending}
            onClick={() => shareMutation.mutate(!shareState?.isPublic)}
          >
            {shareState?.isPublic ? (
              <Globe className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <Lock className="h-3.5 w-3.5" />
            )}
            {shareState?.isPublic ? 'Public Link On' : 'Make Public'}
          </Button>
          {shareState?.isPublic && shareState.shareToken ? (
            <Button
              type="button"
              size="sm"
              onClick={() => void handleCopyShareLink()}
            >
              {copied ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Share2 className="h-3.5 w-3.5" />
              )}
              {copied ? 'Copied' : 'Copy Share Link'}
            </Button>
          ) : null}
        </div>
      </div>

      {items.length === 0 ? (
        <Card className="p-10 text-center">
          <Heart className="mx-auto h-8 w-8 text-zinc-400" />
          <p className="mt-3 text-sm font-medium">Your wishlist is empty</p>
          <p className="mt-1 text-xs text-zinc-500">
            Tap the heart icon on any product to save it here.
          </p>
          <Button asChild size="sm" className="mt-5">
            <Link to="/products">Explore Products</Link>
          </Button>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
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
                  className="text-sm font-semibold hover:underline"
                >
                  {item.title}
                </Link>
                <p className="mt-1 text-sm font-medium">
                  {formatPrice(item.basePriceCents, item.currency)}
                </p>
                <div className="mt-4 flex items-center justify-between gap-2">
                  <Button asChild size="sm" className="flex-1">
                    <Link to="/products/$slug" params={{ slug: item.slug }}>
                      View Product
                    </Link>
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label={`Remove ${item.title} from wishlist`}
                    onClick={() => toggleWishlist.mutate(item.productId)}
                  >
                    <Trash2 className="h-4 w-4 text-zinc-400 hover:text-red-600" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
