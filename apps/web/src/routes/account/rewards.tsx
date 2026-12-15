import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { Award, Check, Copy, Gift, Share2, Sparkles } from 'lucide-react'
import { formatPrice } from '@nexcart/core/currency'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@nexcart/ui'
import {
  ensureReferralCodeFn,
  getRewardsSummaryFn,
  redeemNexCoinsFn,
} from '../../features/rewards/server'
import { addToast } from '../../stores/ui-store'

export const Route = createFileRoute('/account/rewards')({
  head: () => ({
    meta: [{ title: 'NexCoins & Referrals | My Account | NexCart' }],
  }),
  component: AccountRewardsPage,
})

function AccountRewardsPage() {
  const queryClient = useQueryClient()
  const [copiedCode, setCopiedCode] = useState<string | null>(null)

  const { data: rewards, isLoading } = useQuery({
    queryKey: ['account', 'rewards'],
    queryFn: () => getRewardsSummaryFn(),
  })

  const redeemMutation = useMutation({
    mutationFn: (tier: '500' | '1000') => redeemNexCoinsFn({ data: { tier } }),
    onSuccess: async (res) => {
      await queryClient.invalidateQueries({ queryKey: ['account', 'rewards'] })
      addToast({
        title: `Reward unlocked: ${res.code}`,
        description: `Apply ${res.code} at checkout for ${formatPrice(res.discountCents)} off.`,
        variant: 'success',
      })
    },
    onError: (err) => {
      addToast({
        title: 'Could not redeem NexCoins',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'destructive',
      })
    },
  })

  const referralMutation = useMutation({
    mutationFn: () => ensureReferralCodeFn(),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['account', 'rewards'] })
      addToast({
        title: 'Referral code ready',
        description: 'Share your link to give $20 and earn 200 NexCoins.',
        variant: 'success',
      })
    },
  })

  async function copyText(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedCode(text)
      addToast({ title: `${label} copied`, variant: 'success' })
      setTimeout(() => setCopiedCode(null), 2000)
    } catch {
      addToast({ title: 'Could not copy to clipboard', variant: 'destructive' })
    }
  }

  if (isLoading || !rewards) {
    return (
      <div className="space-y-4">
        <Card className="h-40 animate-pulse bg-zinc-100 dark:bg-zinc-900" />
        <Card className="h-40 animate-pulse bg-zinc-100 dark:bg-zinc-900" />
      </div>
    )
  }

  const nextThreshold =
    rewards.nextTier === 'Silver'
      ? 500
      : rewards.nextTier === 'Gold'
        ? 2000
        : 5000
  const progressPct = rewards.nextTier
    ? Math.min(100, Math.round((rewards.lifetimeEarned / nextThreshold) * 100))
    : 100

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">
          NexCoins Loyalty &amp; Referrals
        </h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Earn 10 NexCoins per $1 spent, 50 per approved review, and 200 per
          friend referral.
        </p>
      </div>

      <Card className="border-amber-200/80 bg-amber-50/40 dark:border-amber-900/40 dark:bg-amber-950/20">
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div>
            <CardDescription>Available Balance</CardDescription>
            <CardTitle className="mt-1 flex items-center gap-2 text-3xl">
              <Sparkles className="h-6 w-6 text-amber-500" />
              {rewards.balance.toLocaleString()} NexCoins
            </CardTitle>
          </div>
          <Badge variant="default" className="gap-1.5 px-3 py-1 text-xs">
            <Award className="h-3.5 w-3.5" />
            {rewards.tier} Tier
          </Badge>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex justify-between text-xs text-zinc-600 dark:text-zinc-400">
            <span>Lifetime earned: {rewards.lifetimeEarned.toLocaleString()}</span>
            <span>
              {rewards.nextTier
                ? `${rewards.coinsToNextTier.toLocaleString()} coins to ${rewards.nextTier}`
                : 'Top tier unlocked!'}
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
            <div
              className="h-full rounded-full bg-amber-500 transition-all"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Gift className="h-4 w-4 text-emerald-600" />
            Redeem NexCoins for Instant Coupons
          </CardTitle>
          <CardDescription>
            Generated codes work immediately at checkout.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex items-center justify-between rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
              <div>
                <p className="font-semibold">$5 Off Coupon</p>
                <p className="text-xs text-zinc-500">500 NexCoins</p>
              </div>
              <Button
                type="button"
                size="sm"
                disabled={rewards.balance < 500 || redeemMutation.isPending}
                onClick={() => redeemMutation.mutate('500')}
              >
                Redeem
              </Button>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
              <div>
                <p className="font-semibold">$10 Off Coupon</p>
                <p className="text-xs text-zinc-500">1,000 NexCoins</p>
              </div>
              <Button
                type="button"
                size="sm"
                disabled={rewards.balance < 1000 || redeemMutation.isPending}
                onClick={() => redeemMutation.mutate('1000')}
              >
                Redeem
              </Button>
            </div>
          </div>

          {rewards.activeRewardCoupons.length > 0 ? (
            <div className="space-y-2 border-t border-zinc-200 pt-4 dark:border-zinc-800">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Your Reward Coupons
              </p>
              <ul className="space-y-2">
                {rewards.activeRewardCoupons.map((c) => (
                  <li
                    key={c.code}
                    className="flex items-center justify-between rounded-lg bg-zinc-50 px-3 py-2 text-sm dark:bg-zinc-900/60"
                  >
                    <div className="flex items-center gap-2">
                      <code className="font-mono font-semibold">{c.code}</code>
                      <span className="text-xs text-zinc-500">
                        {formatPrice(c.discountCents)} off
                      </span>
                      {c.isUsed ? (
                        <Badge variant="secondary">Used</Badge>
                      ) : (
                        <Badge variant="success">Active</Badge>
                      )}
                    </div>
                    {!c.isUsed ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => void copyText(c.code, 'Coupon code')}
                      >
                        {copiedCode === c.code ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        Copy
                      </Button>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Share2 className="h-4 w-4 text-sky-600" />
            Give $20, Get 200 NexCoins
          </CardTitle>
          <CardDescription>
            Share your personal referral code. Friends get $20 off orders over
            $75, and you earn 200 NexCoins for every redemption.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {rewards.referralCode ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-900/50">
              <div>
                <p className="text-xs text-zinc-500">Your Referral Code</p>
                <p className="font-mono text-lg font-semibold">
                  {rewards.referralCode}
                </p>
                <p className="text-xs text-zinc-500">
                  {rewards.referralRedemptions} successful{' '}
                  {rewards.referralRedemptions === 1
                    ? 'referral'
                    : 'referrals'}
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    void copyText(rewards.referralCode ?? '', 'Referral code')
                  }
                >
                  <Copy className="h-3.5 w-3.5" />
                  Copy Code
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() =>
                    void copyText(
                      `${window.location.origin}/products?ref=${rewards.referralCode}`,
                      'Referral link',
                    )
                  }
                >
                  <Share2 className="h-3.5 w-3.5" />
                  Copy Link
                </Button>
              </div>
            </div>
          ) : (
            <Button
              type="button"
              disabled={referralMutation.isPending}
              onClick={() => referralMutation.mutate()}
            >
              <Share2 className="h-4 w-4" />
              {referralMutation.isPending
                ? 'Generating...'
                : 'Generate My Referral Code'}
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
