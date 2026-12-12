import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { Check, Star, X } from 'lucide-react'
import { Badge, Button, Card } from '@nexcart/ui'
import { adminReviewsQueryOptions } from '../../features/admin/queries'
import { moderateAdminReviewFn } from '../../features/admin/server'
import { addToast } from '../../stores/ui-store'

export const Route = createFileRoute('/admin/reviews')({
  head: () => ({
    meta: [{ title: 'Review Moderation | Admin | NexCart' }],
  }),
  component: AdminReviewsPage,
})

function AdminReviewsPage() {
  const { data: reviews = [] } = useQuery(adminReviewsQueryOptions())
  const queryClient = useQueryClient()

  const moderateMutation = useMutation({
    mutationFn: (input: {
      reviewId: string
      status: 'approved' | 'rejected'
    }) => moderateAdminReviewFn({ data: input }),
    onSuccess: async (_res, vars) => {
      await queryClient.invalidateQueries({ queryKey: ['admin'] })
      addToast({
        title:
          vars.status === 'approved' ? 'Review approved' : 'Review rejected',
        variant: vars.status === 'approved' ? 'success' : 'default',
      })
    },
  })

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">
          Review Moderation
        </h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Approve or reject customer reviews before they publish to product
          pages.
        </p>
      </div>

      {reviews.length === 0 ? (
        <Card className="p-10 text-center text-sm text-zinc-500">
          No customer reviews submitted yet.
        </Card>
      ) : (
        <div className="space-y-4">
          {reviews.map((review) => (
            <Card key={review.id} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to="/products/$slug"
                      params={{ slug: review.productSlug }}
                      className="text-sm font-semibold hover:underline"
                    >
                      {review.productTitle}
                    </Link>
                    <Badge
                      variant={
                        review.status === 'approved'
                          ? 'success'
                          : review.status === 'rejected'
                            ? 'destructive'
                            : 'secondary'
                      }
                      className="capitalize"
                    >
                      {review.status}
                    </Badge>
                    {review.isVerifiedPurchase ? (
                      <Badge variant="outline">Verified Purchase</Badge>
                    ) : null}
                  </div>
                  <p className="text-xs text-zinc-500">
                    By {review.authorName} ({review.authorEmail}) ·{' '}
                    {new Date(review.createdAt).toLocaleDateString()}
                  </p>
                </div>

                <div className="flex items-center gap-1">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`h-4 w-4 ${
                        i < review.rating
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-zinc-300 dark:text-zinc-700'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {review.title ? (
                <h3 className="mt-3 text-sm font-semibold">{review.title}</h3>
              ) : null}
              <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">
                {review.body}
              </p>

              <div className="mt-4 flex gap-2">
                {review.status !== 'approved' ? (
                  <Button
                    type="button"
                    size="sm"
                    disabled={moderateMutation.isPending}
                    onClick={() =>
                      moderateMutation.mutate({
                        reviewId: review.id,
                        status: 'approved',
                      })
                    }
                  >
                    <Check className="h-3.5 w-3.5" />
                    Approve
                  </Button>
                ) : null}
                {review.status !== 'rejected' ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={moderateMutation.isPending}
                    onClick={() =>
                      moderateMutation.mutate({
                        reviewId: review.id,
                        status: 'rejected',
                      })
                    }
                  >
                    <X className="h-3.5 w-3.5" />
                    Reject
                  </Button>
                ) : null}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
