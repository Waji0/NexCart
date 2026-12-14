import { useState } from 'react'
import { useForm } from '@tanstack/react-form'
import { useHotkey } from '@tanstack/react-hotkeys'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import {
  Camera,
  CheckCircle2,
  Plus,
  Sparkles,
  Star,
  ThumbsDown,
  ThumbsUp,
  X,
} from 'lucide-react'
import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
} from '@nexcart/ui'
import { useSession } from '../../../lib/auth-client'
import { addToast } from '../../../stores/ui-store'
import { getAiReviewSummaryFn } from '../../ai/server'
import { getProductReviewsFn, submitReviewFn } from '../server'

export function ProductReviewsSection({ productId }: { productId: string }) {
  const { data: sessionData } = useSession()
  const queryClient = useQueryClient()
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [photosOnly, setPhotosOnly] = useState(false)
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null)
  const [uploadedUrls, setUploadedUrls] = useState<string[]>([])
  const [photoUrlInput, setPhotoUrlInput] = useState('')
  const [isUploading, setIsUploading] = useState(false)

  useHotkey(
    'Escape',
    () => {
      setLightboxUrl(null)
    },
    { enabled: Boolean(lightboxUrl), ignoreInputs: false },
  )

  const queryKey = ['reviews', productId] as const
  const { data } = useQuery({
    queryKey,
    queryFn: () => getProductReviewsFn({ data: { productId } }),
  })
  const { data: aiSummary } = useQuery({
    queryKey: ['reviews', 'ai-summary', productId] as const,
    queryFn: () => getAiReviewSummaryFn({ data: { productId } }),
    enabled: Boolean(data?.approvedCount && data.approvedCount > 0),
  })

  const form = useForm({
    defaultValues: {
      rating: 5,
      title: '',
      body: '',
    },
    onSubmit: async ({ value }) => {
      setErrorMsg(null)
      try {
        await submitReviewFn({
          data: {
            productId,
            rating: value.rating,
            title: value.title,
            body: value.body,
            imageUrls: uploadedUrls,
          },
        })
        form.reset()
        setUploadedUrls([])
        setPhotoUrlInput('')
        await queryClient.invalidateQueries({ queryKey })
        addToast({
          title: 'Review submitted',
          description: 'Your review is pending moderation and visible to you.',
          variant: 'success',
        })
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'Unable to submit review.',
        )
      }
    },
  })

  const reviewsList = data?.reviews ?? []
  const withPhotosCount = reviewsList.filter((r) => r.images.length > 0).length
  const filteredReviews = photosOnly
    ? reviewsList.filter((r) => r.images.length > 0)
    : reviewsList

  async function handleFileUpload(file: File | undefined) {
    if (!file || uploadedUrls.length >= 4) return
    setIsUploading(true)
    setErrorMsg(null)
    try {
      const res = await fetch('/api/uploads/presign', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          folder: 'reviews',
          contentType: file.type,
          sizeBytes: file.size,
        }),
      })
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as {
          error?: string
        } | null
        throw new Error(
          err?.error ?? 'Direct upload unavailable — paste an image URL instead.',
        )
      }
      const { uploadUrl, publicUrl } = (await res.json()) as {
        uploadUrl: string
        publicUrl: string
      }
      const putRes = await fetch(uploadUrl, {
        method: 'PUT',
        headers: { 'content-type': file.type },
        body: file,
      })
      if (!putRes.ok) {
        throw new Error('Failed to upload image to storage.')
      }
      setUploadedUrls((prev) => [...prev, publicUrl].slice(0, 4))
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to upload photo.',
      )
    } finally {
      setIsUploading(false)
    }
  }

  return (
    <section aria-labelledby="reviews-heading" className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2
            id="reviews-heading"
            className="text-2xl font-semibold tracking-tight"
          >
            Customer Reviews
          </h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            {data?.approvedCount
              ? `${data.averageRating?.toFixed(1)} out of 5 based on ${data.approvedCount} verified review${data.approvedCount === 1 ? '' : 's'}`
              : 'Be the first to review this product.'}
          </p>
        </div>

        {withPhotosCount > 0 ? (
          <Button
            type="button"
            size="sm"
            variant={photosOnly ? 'default' : 'outline'}
            onClick={() => setPhotosOnly((prev) => !prev)}
            className="gap-1.5"
          >
            <Camera className="h-3.5 w-3.5" />
            With Photos ({withPhotosCount})
          </Button>
        ) : null}
      </div>

      <div className="grid gap-8 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {aiSummary?.hasEnoughReviews ? (
            <Card className="border-amber-200/80 bg-amber-50/40 p-5 dark:border-amber-900/40 dark:bg-amber-950/20">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Sparkles className="h-4 w-4 text-amber-500" />
                Customers say (AI Summary)
              </div>
              <p className="mt-2 text-sm leading-6 text-zinc-700 dark:text-zinc-300">
                {aiSummary.summary}
              </p>

              {aiSummary.pros.length > 0 || aiSummary.cons.length > 0 ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {aiSummary.pros.map((pro, idx) => (
                    <Badge
                      key={`pro-${idx}`}
                      variant="success"
                      className="gap-1 font-normal"
                    >
                      <ThumbsUp className="h-3 w-3" />
                      {pro}
                    </Badge>
                  ))}
                  {aiSummary.cons.map((con, idx) => (
                    <Badge
                      key={`con-${idx}`}
                      variant="secondary"
                      className="gap-1 font-normal"
                    >
                      <ThumbsDown className="h-3 w-3" />
                      {con}
                    </Badge>
                  ))}
                </div>
              ) : null}
            </Card>
          ) : null}

          {filteredReviews.length === 0 ? (
            <Card className="p-8 text-center text-sm text-zinc-500">
              {photosOnly ? 'No photo reviews yet.' : 'No reviews yet.'}
            </Card>
          ) : (
            filteredReviews.map((review) => (
              <Card key={review.id} className="p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div
                      className="flex items-center gap-0.5"
                      aria-label={`${review.rating} out of 5 stars`}
                    >
                      {Array.from({ length: 5 }).map((_, idx) => (
                        <Star
                          key={idx}
                          className={`h-4 w-4 ${
                            idx < review.rating
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-zinc-300 dark:text-zinc-700'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-sm font-semibold">
                      {review.authorName}
                    </span>
                    {review.isVerifiedPurchase ? (
                      <Badge variant="success" className="gap-1">
                        <CheckCircle2 className="h-3 w-3" />
                        Verified Purchase
                      </Badge>
                    ) : null}
                    {review.status === 'pending' ? (
                      <Badge variant="outline">Pending moderation</Badge>
                    ) : null}
                  </div>
                  <span className="text-xs text-zinc-500">
                    {new Date(review.createdAt).toLocaleDateString()}
                  </span>
                </div>

                {review.title ? (
                  <h3 className="mt-3 text-sm font-semibold">{review.title}</h3>
                ) : null}
                <p className="mt-1.5 text-sm leading-6 text-zinc-600 dark:text-zinc-300">
                  {review.body}
                </p>

                {review.images.length > 0 ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {review.images.map((img) => (
                      <button
                        key={img.id}
                        type="button"
                        onClick={() => setLightboxUrl(img.url)}
                        className="h-16 w-16 overflow-hidden rounded-lg border border-zinc-200 transition-opacity hover:opacity-85 dark:border-zinc-800"
                      >
                        <img
                          src={img.url}
                          alt={img.altText ?? 'Customer photo'}
                          className="h-full w-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                ) : null}
              </Card>
            ))
          )}
        </div>

        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="text-base">Write a Review</CardTitle>
            <CardDescription>
              Share your experience to help other shoppers.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!sessionData?.user ? (
              <div className="space-y-3 text-sm text-zinc-600 dark:text-zinc-400">
                <p>Please sign in to submit a product review.</p>
                <Button asChild size="sm" variant="outline">
                  <Link to="/auth/sign-in">Sign in</Link>
                </Button>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  void form.handleSubmit()
                }}
                className="space-y-4"
              >
                {errorMsg ? (
                  <Alert variant="destructive">
                    <AlertDescription>{errorMsg}</AlertDescription>
                  </Alert>
                ) : null}

                <form.Field name="rating">
                  {(field) => (
                    <div className="space-y-2">
                      <Label>Rating</Label>
                      <div className="flex gap-1">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => field.handleChange(star)}
                            aria-label={`Rate ${star} star${star === 1 ? '' : 's'}`}
                            className="p-1"
                          >
                            <Star
                              className={`h-5 w-5 ${
                                star <= field.state.value
                                  ? 'fill-amber-400 text-amber-400'
                                  : 'text-zinc-300 dark:text-zinc-700'
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </form.Field>

                <form.Field name="title">
                  {(field) => (
                    <div className="space-y-2">
                      <Label htmlFor="review-title">Headline (optional)</Label>
                      <Input
                        id="review-title"
                        placeholder="Great build quality"
                        value={field.state.value}
                        onChange={(e) => field.handleChange(e.target.value)}
                      />
                    </div>
                  )}
                </form.Field>

                <form.Field name="body">
                  {(field) => (
                    <div className="space-y-2">
                      <Label htmlFor="review-body">Your review</Label>
                      <textarea
                        id="review-body"
                        required
                        minLength={10}
                        rows={4}
                        placeholder="Tell us what you liked or what could be improved..."
                        value={field.state.value}
                        onChange={(e) => field.handleChange(e.target.value)}
                        className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-950 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                      />
                    </div>
                  )}
                </form.Field>

                <div className="space-y-2">
                  <Label>Photos (optional, up to 4)</Label>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-800 dark:hover:bg-zinc-900">
                      <Camera className="h-3.5 w-3.5" />
                      {isUploading ? 'Uploading...' : 'Upload Photo'}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/avif"
                        disabled={isUploading || uploadedUrls.length >= 4}
                        className="hidden"
                        onChange={(e) => {
                          void handleFileUpload(e.target.files?.[0])
                          e.target.value = ''
                        }}
                      />
                    </label>
                  </div>
                  <div className="flex gap-1.5">
                    <Input
                      type="url"
                      placeholder="Or paste an image URL..."
                      value={photoUrlInput}
                      disabled={uploadedUrls.length >= 4}
                      onChange={(e) => setPhotoUrlInput(e.target.value)}
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={!photoUrlInput.trim() || uploadedUrls.length >= 4}
                      onClick={() => {
                        const clean = photoUrlInput.trim()
                        if (!clean) return
                        setUploadedUrls((prev) => [...prev, clean].slice(0, 4))
                        setPhotoUrlInput('')
                      }}
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  {uploadedUrls.length > 0 ? (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {uploadedUrls.map((url, idx) => (
                        <div key={`${url}-${idx}`} className="relative h-14 w-14">
                          <img
                            src={url}
                            alt={`Upload ${idx + 1}`}
                            className="h-full w-full rounded-md object-cover"
                          />
                          <button
                            type="button"
                            aria-label="Remove photo"
                            onClick={() =>
                              setUploadedUrls((prev) =>
                                prev.filter((_, i) => i !== idx),
                              )
                            }
                            className="absolute -top-1.5 -right-1.5 rounded-full bg-zinc-900 p-0.5 text-white"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>

                <form.Subscribe
                  selector={(state) => [state.canSubmit, state.isSubmitting]}
                >
                  {([canSubmit, isSubmitting]) => (
                    <Button
                      type="submit"
                      className="w-full"
                      disabled={!canSubmit || isSubmitting}
                    >
                      {isSubmitting ? 'Submitting...' : 'Submit Review'}
                    </Button>
                  )}
                </form.Subscribe>
              </form>
            )}
          </CardContent>
        </Card>
      </div>

      {lightboxUrl ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Review photo preview"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-xs"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            aria-label="Close photo preview"
            onClick={() => setLightboxUrl(null)}
            className="absolute top-4 right-4 rounded-full bg-white/15 p-2 text-white hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="Customer review photo"
            className="max-h-[85vh] max-w-full rounded-xl object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      ) : null}
    </section>
  )
}
