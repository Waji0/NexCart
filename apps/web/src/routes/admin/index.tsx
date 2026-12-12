import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import {
  AlertTriangle,
  Box,
  DollarSign,
  MessageSquare,
  ShoppingCart,
  Users,
} from 'lucide-react'
import { formatPrice } from '@nexcart/core/currency'
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@nexcart/ui'
import { adminAnalyticsQueryOptions } from '../../features/admin/queries'

export const Route = createFileRoute('/admin/')({
  head: () => ({
    meta: [{ title: 'Analytics Overview | Admin | NexCart' }],
  }),
  component: AdminOverviewPage,
})

function AdminOverviewPage() {
  const { data, isLoading } = useQuery(adminAnalyticsQueryOptions())

  if (isLoading || !data) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Card key={i} className="h-28 animate-pulse bg-zinc-100 dark:bg-zinc-900" />
        ))}
      </div>
    )
  }

  const maxDailyRevenue = Math.max(
    1,
    ...data.dailySeries.map((d) => d.revenueCents),
  )
  const maxCategoryProducts = Math.max(
    1,
    ...data.categoryBreakdown.map((c) => c.productCount),
  )

  return (
    <div className="space-y-8">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Total Revenue</CardDescription>
            <DollarSign className="h-4 w-4 text-zinc-400" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">
              {formatPrice(data.totalRevenueCents)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Total Orders</CardDescription>
            <ShoppingCart className="h-4 w-4 text-zinc-400" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{data.totalOrders}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Active Products</CardDescription>
            <Box className="h-4 w-4 text-zinc-400" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{data.activeProducts}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Registered Users</CardDescription>
            <Users className="h-4 w-4 text-zinc-400" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{data.totalCustomers}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Low-Stock Variants</CardDescription>
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{data.lowStockCount}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Pending Reviews</CardDescription>
            <MessageSquare className="h-4 w-4 text-zinc-400" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{data.pendingReviews}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">7-Day Revenue Trend</CardTitle>
            <CardDescription>
              Daily gross sales from completed and active orders
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex h-48 items-end gap-2 pt-4">
              {data.dailySeries.map((point) => {
                const heightPct = Math.max(
                  6,
                  Math.round((point.revenueCents / maxDailyRevenue) * 100),
                )
                return (
                  <div
                    key={point.dateLabel}
                    className="flex flex-1 flex-col items-center gap-2"
                  >
                    <span className="text-[10px] font-medium text-zinc-500">
                      {point.revenueCents > 0
                        ? formatPrice(point.revenueCents)
                        : '$0'}
                    </span>
                    <div className="flex h-32 w-full items-end">
                      <div
                        className="w-full rounded-t-md bg-zinc-900 transition-all dark:bg-zinc-100"
                        style={{ height: `${heightPct}%` }}
                        title={`${point.dateLabel}: ${formatPrice(point.revenueCents)} (${point.orders} orders)`}
                      />
                    </div>
                    <span className="text-[11px] text-zinc-500">
                      {point.dateLabel}
                    </span>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Catalog by Category</CardTitle>
            <CardDescription>
              Product distribution across storefront categories
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {data.categoryBreakdown.map((cat) => {
              const widthPct = Math.round(
                (cat.productCount / maxCategoryProducts) * 100,
              )
              return (
                <div key={cat.name} className="space-y-1.5">
                  <div className="flex justify-between text-sm">
                    <span className="font-medium">{cat.name}</span>
                    <span className="text-zinc-500">
                      {cat.productCount} products
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                    <div
                      className="h-full rounded-full bg-emerald-600 dark:bg-emerald-400"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">Low-Stock Alerts</CardTitle>
              <CardDescription>
                Variants at or below low-stock threshold
              </CardDescription>
            </div>
            <Link
              to="/admin/products"
              className="text-xs font-medium hover:underline"
            >
              Manage →
            </Link>
          </CardHeader>
          <CardContent>
            {data.lowStockItems.length === 0 ? (
              <p className="text-sm text-zinc-500">
                All inventory levels are healthy.
              </p>
            ) : (
              <ul className="divide-y divide-zinc-200 text-sm dark:divide-zinc-800">
                {data.lowStockItems.map((item) => (
                  <li
                    key={item.variantId}
                    className="flex items-center justify-between gap-2 py-2.5"
                  >
                    <div>
                      <p className="font-medium">{item.productTitle}</p>
                      <p className="text-xs text-zinc-500">
                        {item.variantTitle} · SKU: {item.sku}
                      </p>
                    </div>
                    <Badge
                      variant={
                        item.quantityAvailable === 0
                          ? 'destructive'
                          : 'secondary'
                      }
                    >
                      {item.quantityAvailable} left
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">Recent Orders</CardTitle>
              <CardDescription>Latest customer transactions</CardDescription>
            </div>
            <Link
              to="/admin/orders"
              className="text-xs font-medium hover:underline"
            >
              View all →
            </Link>
          </CardHeader>
          <CardContent>
            {data.recentOrders.length === 0 ? (
              <p className="text-sm text-zinc-500">No orders placed yet.</p>
            ) : (
              <ul className="divide-y divide-zinc-200 text-sm dark:divide-zinc-800">
                {data.recentOrders.map((order) => (
                  <li
                    key={order.id}
                    className="flex items-center justify-between gap-2 py-2.5"
                  >
                    <div>
                      <Link
                        to="/orders/$orderNumber"
                        params={{ orderNumber: order.orderNumber }}
                        className="font-mono text-xs font-semibold hover:underline"
                      >
                        {order.orderNumber}
                      </Link>
                      <p className="text-xs text-zinc-500">{order.email}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="capitalize">
                        {order.status}
                      </Badge>
                      <span className="font-medium">
                        {formatPrice(order.totalCents, order.currency)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
