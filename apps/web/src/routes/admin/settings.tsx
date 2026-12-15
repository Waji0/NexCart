import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { Flag, Megaphone, Plus, Trash2 } from 'lucide-react'
import {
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
import {
  deleteBannerFn,
  getAllBannersFn,
  getFeatureFlagsFn,
  saveBannerFn,
  upsertFeatureFlagFn,
} from '../../features/ops/server'
import { addToast } from '../../stores/ui-store'

export const Route = createFileRoute('/admin/settings')({
  head: () => ({
    meta: [{ title: 'Settings & CMS | Admin | NexCart' }],
  }),
  component: AdminSettingsPage,
})

const SUGGESTED_FLAGS = [
  { key: 'ai_assistant', description: 'Enable floating AI Shopping Assistant' },
  { key: 'gift_finder', description: 'Enable /gift-finder AI concierge' },
  { key: 'guest_checkout', description: 'Allow checkout without signing in' },
  { key: 'promo_banner', description: 'Show storefront announcement banner' },
]

function AdminSettingsPage() {
  const queryClient = useQueryClient()
  const { data: flags = [] } = useQuery({
    queryKey: ['ops', 'feature-flags'],
    queryFn: () => getFeatureFlagsFn(),
  })
  const { data: bannerList = [] } = useQuery({
    queryKey: ['ops', 'banners', 'all'],
    queryFn: () => getAllBannersFn(),
  })

  const [newFlagKey, setNewFlagKey] = useState('')
  const [newFlagDesc, setNewFlagDesc] = useState('')
  const [bannerTitle, setBannerTitle] = useState('')
  const [bannerCtaLabel, setBannerCtaLabel] = useState('')
  const [bannerCtaHref, setBannerCtaHref] = useState('/products')

  const flagMutation = useMutation({
    mutationFn: (input: {
      key: string
      description?: string
      isEnabled: boolean
    }) => upsertFeatureFlagFn({ data: input }),
    onSuccess: async () => {
      setNewFlagKey('')
      setNewFlagDesc('')
      await queryClient.invalidateQueries({ queryKey: ['ops', 'feature-flags'] })
      addToast({ title: 'Feature flag saved', variant: 'success' })
    },
    onError: (err) => {
      addToast({
        title: 'Could not save flag',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'destructive',
      })
    },
  })

  const saveBannerMutation = useMutation({
    mutationFn: (input: {
      id?: string
      title: string
      ctaLabel?: string
      ctaHref?: string
      isActive: boolean
    }) => saveBannerFn({ data: input }),
    onSuccess: async () => {
      setBannerTitle('')
      setBannerCtaLabel('')
      await queryClient.invalidateQueries({ queryKey: ['ops', 'banners'] })
      addToast({ title: 'Banner saved', variant: 'success' })
    },
    onError: (err) => {
      addToast({
        title: 'Could not save banner',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'destructive',
      })
    },
  })

  const deleteBannerMutation = useMutation({
    mutationFn: (id: string) => deleteBannerFn({ data: { id } }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['ops', 'banners'] })
      addToast({ title: 'Banner deleted', variant: 'success' })
    },
  })

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">
          Settings, Feature Flags &amp; Banners CMS
        </h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Control runtime feature flags and storefront announcement banners
          without redeploying.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Flag className="h-4 w-4 text-emerald-600" />
            Runtime Feature Flags
          </CardTitle>
          <CardDescription>
            Toggle platform capabilities live via the database.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {flags.length === 0 ? (
            <div className="flex flex-wrap gap-2">
              {SUGGESTED_FLAGS.map((sf) => (
                <Button
                  key={sf.key}
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={flagMutation.isPending}
                  onClick={() =>
                    flagMutation.mutate({
                      key: sf.key,
                      description: sf.description,
                      isEnabled: true,
                    })
                  }
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add {sf.key}
                </Button>
              ))}
            </div>
          ) : (
            <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {flags.map((flag) => (
                <li
                  key={flag.id}
                  className="flex items-center justify-between gap-4 py-3"
                >
                  <div>
                    <code className="text-xs font-semibold">{flag.key}</code>
                    {flag.description ? (
                      <p className="text-xs text-zinc-500">
                        {flag.description}
                      </p>
                    ) : null}
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant={flag.isEnabled ? 'default' : 'outline'}
                    disabled={flagMutation.isPending}
                    onClick={() =>
                      flagMutation.mutate({
                        key: flag.key,
                        description: flag.description ?? '',
                        isEnabled: !flag.isEnabled,
                      })
                    }
                  >
                    {flag.isEnabled ? 'Enabled' : 'Disabled'}
                  </Button>
                </li>
              ))}
            </ul>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!newFlagKey.trim()) return
              flagMutation.mutate({
                key: newFlagKey.trim().toLowerCase(),
                description: newFlagDesc.trim(),
                isEnabled: true,
              })
            }}
            className="grid gap-3 border-t border-zinc-200 pt-4 sm:grid-cols-3 dark:border-zinc-800"
          >
            <Input
              placeholder="flag_key (e.g. holiday_sale)"
              value={newFlagKey}
              onChange={(e) => setNewFlagKey(e.target.value)}
            />
            <Input
              placeholder="Description (optional)"
              value={newFlagDesc}
              onChange={(e) => setNewFlagDesc(e.target.value)}
            />
            <Button type="submit" disabled={flagMutation.isPending}>
              <Plus className="h-4 w-4" />
              Save Flag
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Megaphone className="h-4 w-4 text-amber-500" />
            Storefront Announcement Banners
          </CardTitle>
          <CardDescription>
            The top active banner is displayed above the storefront header.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {bannerList.length > 0 ? (
            <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {bannerList.map((b) => (
                <li
                  key={b.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium">{b.title}</p>
                      <Badge variant={b.isActive ? 'success' : 'secondary'}>
                        {b.isActive ? 'Active' : 'Paused'}
                      </Badge>
                    </div>
                    {b.ctaLabel ? (
                      <p className="text-xs text-zinc-500">
                        CTA: {b.ctaLabel} → {b.ctaHref ?? '/'}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        saveBannerMutation.mutate({
                          id: b.id,
                          title: b.title,
                          ctaLabel: b.ctaLabel ?? '',
                          ctaHref: b.ctaHref ?? '',
                          isActive: !b.isActive,
                        })
                      }
                    >
                      {b.isActive ? 'Pause' : 'Activate'}
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label={`Delete banner ${b.title}`}
                      onClick={() => deleteBannerMutation.mutate(b.id)}
                    >
                      <Trash2 className="h-4 w-4 text-zinc-400 hover:text-red-600" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : null}

          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!bannerTitle.trim()) return
              saveBannerMutation.mutate({
                title: bannerTitle.trim(),
                ctaLabel: bannerCtaLabel.trim(),
                ctaHref: bannerCtaHref.trim(),
                isActive: true,
              })
            }}
            className="grid gap-3 border-t border-zinc-200 pt-4 sm:grid-cols-2 dark:border-zinc-800"
          >
            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor="banner-title">Announcement message</Label>
              <Input
                id="banner-title"
                placeholder="Free Express Shipping on orders over $150 — Use code SAVE20"
                value={bannerTitle}
                onChange={(e) => setBannerTitle(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="banner-cta-label">CTA Label (optional)</Label>
              <Input
                id="banner-cta-label"
                placeholder="Shop Now"
                value={bannerCtaLabel}
                onChange={(e) => setBannerCtaLabel(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="banner-cta-href">CTA Path (optional)</Label>
              <Input
                id="banner-cta-href"
                placeholder="/products"
                value={bannerCtaHref}
                onChange={(e) => setBannerCtaHref(e.target.value)}
              />
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" disabled={saveBannerMutation.isPending}>
                <Plus className="h-4 w-4" />
                Publish Banner
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
