import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from '@tanstack/react-table'
import { formatPrice } from '@nexcart/core/currency'
import { Badge, Button, Card, Input } from '@nexcart/ui'
import { adminOrdersQueryOptions } from '../../features/admin/queries'
import {
  refundAdminOrderFn,
  updateAdminOrderStatusFn,
} from '../../features/admin/server'
import type { AdminOrderRow } from '../../features/admin/types'
import { addToast } from '../../stores/ui-store'

export const Route = createFileRoute('/admin/orders')({
  head: () => ({
    meta: [{ title: 'Orders | Admin | NexCart' }],
  }),
  component: AdminOrdersPage,
})

const columnHelper = createColumnHelper<AdminOrderRow>()

function AdminOrdersPage() {
  const { data: orders = [] } = useQuery(adminOrdersQueryOptions())
  const queryClient = useQueryClient()
  const [searchQuery, setSearchQuery] = useState('')

  const statusMutation = useMutation({
    mutationFn: (input: {
      orderId: string
      status: AdminOrderRow['status']
      trackingNumber?: string
    }) => updateAdminOrderStatusFn({ data: input }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin'] })
      addToast({ title: 'Order status updated', variant: 'success' })
    },
    onError: (err) => {
      addToast({
        title: 'Failed to update order',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'destructive',
      })
    },
  })

  const refundMutation = useMutation({
    mutationFn: (orderId: string) =>
      refundAdminOrderFn({ data: { orderId } }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin'] })
      addToast({ title: 'Order refunded', variant: 'success' })
    },
    onError: (err) => {
      addToast({
        title: 'Refund failed',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'destructive',
      })
    },
  })

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return orders
    return orders.filter(
      (o) =>
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerEmail.toLowerCase().includes(q),
    )
  }, [orders, searchQuery])

  const columns = useMemo(
    () => [
      columnHelper.accessor('orderNumber', {
        header: 'Order #',
        cell: (info) => (
          <Link
            to="/orders/$orderNumber"
            params={{ orderNumber: info.getValue() }}
            className="font-mono text-xs font-semibold hover:underline"
          >
            {info.getValue()}
          </Link>
        ),
      }),
      columnHelper.accessor('customerEmail', {
        header: 'Customer',
      }),
      columnHelper.accessor('itemCount', {
        header: 'Items',
      }),
      columnHelper.accessor('totalCents', {
        header: 'Total',
        cell: ({ row }) =>
          formatPrice(row.original.totalCents, row.original.currency),
      }),
      columnHelper.accessor('status', {
        header: 'Status',
        cell: ({ row }) => (
          <select
            aria-label={`Update status for ${row.original.orderNumber}`}
            value={row.original.status}
            disabled={statusMutation.isPending}
            onChange={(e) =>
              statusMutation.mutate({
                orderId: row.original.id,
                status: e.target.value as AdminOrderRow['status'],
              })
            }
            className="h-8 rounded-md border border-zinc-200 bg-white px-2 text-xs capitalize dark:border-zinc-700 dark:bg-zinc-950"
          >
            <option value="pending">pending</option>
            <option value="paid">paid</option>
            <option value="processing">processing</option>
            <option value="shipped">shipped</option>
            <option value="delivered">delivered</option>
            <option value="cancelled">cancelled</option>
            <option value="refunded">refunded</option>
          </select>
        ),
      }),
      columnHelper.accessor('createdAt', {
        header: 'Date',
        cell: (info) => (
          <span className="text-xs text-zinc-500">
            {new Date(info.getValue()).toLocaleDateString()}
          </span>
        ),
      }),
      columnHelper.display({
        id: 'refund',
        header: 'Actions',
        cell: ({ row }) => {
          const canRefund =
            row.original.status !== 'refunded' &&
            row.original.status !== 'cancelled' &&
            row.original.status !== 'pending'
          return canRefund ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 px-2.5 text-xs"
              disabled={refundMutation.isPending}
              onClick={() => refundMutation.mutate(row.original.id)}
            >
              Refund
            </Button>
          ) : (
            <span className="text-xs text-zinc-400">—</span>
          )
        },
      }),
    ],
    [statusMutation, refundMutation],
  )

  const table = useReactTable({
    data: filtered,
    columns,
    getCoreRowModel: getCoreRowModel(),
  })

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">
          Order Management
        </h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Update fulfillment states, process cancellations, and track order
          events.
        </p>
      </div>

      <Input
        placeholder="Search order # or customer email..."
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        className="max-w-sm"
      />

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/50 dark:text-zinc-400">
              {table.getHeaderGroups().map((hg) => (
                <tr key={hg.id}>
                  {hg.headers.map((header) => (
                    <th key={header.id} className="px-4 py-3 font-medium">
                      {flexRender(
                        header.column.columnDef.header,
                        header.getContext(),
                      )}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {table.getRowModel().rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={columns.length}
                    className="px-4 py-8 text-center text-zinc-500"
                  >
                    <Badge variant="outline">No orders found</Badge>
                  </td>
                </tr>
              ) : (
                table.getRowModel().rows.map((row) => (
                  <tr
                    key={row.id}
                    className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40"
                  >
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id} className="px-4 py-3">
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext(),
                        )}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
