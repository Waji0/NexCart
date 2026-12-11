import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table'
import type { SortingState } from '@tanstack/react-table'
import { ArrowUpDown, ExternalLink, Package } from 'lucide-react'
import { formatPrice } from '@nexcart/core/currency'
import { Badge, Button, Card, Input } from '@nexcart/ui'
import { myOrdersQueryOptions } from '../../features/account/queries'
import type { OrderHistoryRow } from '../../features/account/types'

export const Route = createFileRoute('/account/orders')({
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(myOrdersQueryOptions())
  },
  head: () => ({
    meta: [{ title: 'Order History | My Account | NexCart' }],
  }),
  component: AccountOrdersPage,
})

const columnHelper = createColumnHelper<OrderHistoryRow>()

function statusVariant(
  status: string,
): 'default' | 'secondary' | 'outline' | 'destructive' | 'success' {
  if (status === 'paid' || status === 'delivered') return 'success'
  if (status === 'cancelled' || status === 'refunded') return 'destructive'
  if (status === 'shipped' || status === 'processing') return 'default'
  return 'secondary'
}

function AccountOrdersPage() {
  const { data: orders = [] } = useQuery(myOrdersQueryOptions())
  const [sorting, setSorting] = useState<SortingState>([
    { id: 'createdAt', desc: true },
  ])
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')

  const filteredData = useMemo(() => {
    return orders.filter((row) => {
      if (statusFilter !== 'all' && row.status !== statusFilter) return false
      if (
        searchQuery.trim() &&
        !row.orderNumber
          .toLowerCase()
          .includes(searchQuery.trim().toLowerCase())
      ) {
        return false
      }
      return true
    })
  }, [orders, statusFilter, searchQuery])

  const columns = useMemo(
    () => [
      columnHelper.accessor('orderNumber', {
        header: 'Order #',
        cell: (info) => (
          <Link
            to="/orders/$orderNumber"
            params={{ orderNumber: info.getValue() }}
            className="font-mono text-xs font-semibold text-zinc-900 hover:underline dark:text-zinc-100"
          >
            {info.getValue()}
          </Link>
        ),
      }),
      columnHelper.accessor('createdAt', {
        header: ({ column }) => (
          <button
            type="button"
            className="inline-flex items-center gap-1 font-medium hover:text-zinc-900 dark:hover:text-white"
            onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
          >
            Date
            <ArrowUpDown className="h-3.5 w-3.5" />
          </button>
        ),
        cell: (info) => new Date(info.getValue()).toLocaleDateString(),
      }),
      columnHelper.accessor('status', {
        header: 'Status',
        cell: (info) => (
          <Badge variant={statusVariant(info.getValue())} className="capitalize">
            {info.getValue()}
          </Badge>
        ),
      }),
      columnHelper.accessor('itemCount', {
        header: 'Items',
        cell: (info) => `${info.getValue()} item${info.getValue() === 1 ? '' : 's'}`,
      }),
      columnHelper.accessor('totalCents', {
        header: ({ column }) => (
          <button
            type="button"
            className="inline-flex items-center gap-1 font-medium hover:text-zinc-900 dark:hover:text-white"
            onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
          >
            Total
            <ArrowUpDown className="h-3.5 w-3.5" />
          </button>
        ),
        cell: (info) => (
          <span className="font-medium">
            {formatPrice(info.getValue(), info.row.original.currency)}
          </span>
        ),
      }),
      columnHelper.display({
        id: 'actions',
        header: '',
        cell: ({ row }) => (
          <Button asChild variant="ghost" size="sm">
            <Link
              to="/orders/$orderNumber"
              params={{ orderNumber: row.original.orderNumber }}
            >
              Track
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </Button>
        ),
      }),
    ],
    [],
  )

  const table = useReactTable({
    data: filteredData,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  })

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">Order History</h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Track active shipments and review past orders.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Input
          placeholder="Search by order #..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="max-w-xs"
        />
        <select
          aria-label="Filter by order status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 rounded-lg border border-zinc-200 bg-white px-3 text-sm dark:border-zinc-800 dark:bg-zinc-950"
        >
          <option value="all">All statuses</option>
          <option value="pending">Pending</option>
          <option value="paid">Paid</option>
          <option value="processing">Processing</option>
          <option value="shipped">Shipped</option>
          <option value="delivered">Delivered</option>
          <option value="cancelled">Cancelled</option>
          <option value="refunded">Refunded</option>
        </select>
      </div>

      {orders.length === 0 ? (
        <Card className="p-10 text-center">
          <Package className="mx-auto h-8 w-8 text-zinc-400" />
          <p className="mt-3 text-sm font-medium">No orders yet</p>
          <p className="mt-1 text-xs text-zinc-500">
            Completed orders placed while signed in will appear here.
          </p>
          <Button asChild size="sm" className="mt-5">
            <Link to="/products">Start Shopping</Link>
          </Button>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/50 dark:text-zinc-400">
                {table.getHeaderGroups().map((headerGroup) => (
                  <tr key={headerGroup.id}>
                    {headerGroup.headers.map((header) => (
                      <th key={header.id} className="px-4 py-3 font-medium">
                        {header.isPlaceholder
                          ? null
                          : flexRender(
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
                      No orders match your current filter.
                    </td>
                  </tr>
                ) : (
                  table.getRowModel().rows.map((row) => (
                    <tr
                      key={row.id}
                      className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40"
                    >
                      {row.getVisibleCells().map((cell) => (
                        <td key={cell.id} className="px-4 py-3.5">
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
      )}
    </div>
  )
}
