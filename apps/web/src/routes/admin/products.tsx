import { useMemo, useState } from 'react'
import { useForm } from '@tanstack/react-form'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table'
import type { RowSelectionState, SortingState } from '@tanstack/react-table'
import { Archive, Download, Pencil, Plus } from 'lucide-react'
import { formatPrice } from '@nexcart/core/currency'
import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  Input,
  Label,
} from '@nexcart/ui'
import { adminProductsQueryOptions } from '../../features/admin/queries'
import {
  archiveAdminProductFn,
  bulkUpdateAdminProductsFn,
  saveAdminProductFn,
  updateAdminStockFn,
} from '../../features/admin/server'
import type { AdminProductRow } from '../../features/admin/types'
import { categoriesQueryOptions } from '../../features/catalog/queries'
import { addToast } from '../../stores/ui-store'

export const Route = createFileRoute('/admin/products')({
  head: () => ({
    meta: [{ title: 'Products | Admin | NexCart' }],
  }),
  component: AdminProductsPage,
})

const columnHelper = createColumnHelper<AdminProductRow>()

function exportProductsCsv(rows: AdminProductRow[]) {
  const headers = [
    'ID',
    'Title',
    'Slug',
    'Category',
    'Brand',
    'Status',
    'PriceUSD',
    'SKU',
    'TotalStock',
  ]
  const csvRows = [
    headers.join(','),
    ...rows.map((r) =>
      [
        r.id,
        `"${r.title.replace(/"/g, '""')}"`,
        r.slug,
        `"${(r.categoryName ?? '').replace(/"/g, '""')}"`,
        `"${(r.brand ?? '').replace(/"/g, '""')}"`,
        r.status,
        (r.basePriceCents / 100).toFixed(2),
        r.defaultSku ?? '',
        r.totalStock,
      ].join(','),
    ),
  ]

  const blob = new Blob([csvRows.join('\n')], {
    type: 'text/csv;charset=utf-8;',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `nexcart-products-${new Date().toISOString().slice(0, 10)}.csv`
  link.click()
  URL.revokeObjectURL(url)
}

function AdminProductsPage() {
  const { data: products = [] } = useQuery(adminProductsQueryOptions())
  const { data: categories = [] } = useQuery(categoriesQueryOptions())
  const queryClient = useQueryClient()

  const [sorting, setSorting] = useState<SortingState>([])
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [showEditor, setShowEditor] = useState(false)
  const [editingProduct, setEditingProduct] = useState<AdminProductRow | null>(
    null,
  )
  const [formError, setFormError] = useState<string | null>(null)

  const stockMutation = useMutation({
    mutationFn: (input: { variantId: string; quantityAvailable: number }) =>
      updateAdminStockFn({ data: input }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin'] })
      addToast({ title: 'Inventory updated', variant: 'success' })
    },
    onError: (err) => {
      addToast({
        title: 'Stock update failed',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'destructive',
      })
    },
  })

  const archiveMutation = useMutation({
    mutationFn: (productId: string) =>
      archiveAdminProductFn({ data: { productId } }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin'] })
      addToast({ title: 'Product archived' })
    },
  })

  const form = useForm({
    defaultValues: {
      title: '',
      slug: '',
      categoryId: '',
      brand: '',
      status: 'active' as 'draft' | 'active' | 'archived',
      priceDollars: '99.00',
      shortDescription: '',
      descriptionMarkdown: '',
      imageUrl: '',
      sku: 'NXC-NEW-001',
      stock: '25',
    },
    onSubmit: async ({ value }) => {
      setFormError(null)
      const basePriceCents = Math.round(Number(value.priceDollars) * 100)
      if (Number.isNaN(basePriceCents) || basePriceCents < 0) {
        setFormError('Please enter a valid non-negative price.')
        return
      }
      try {
        await saveAdminProductFn({
          data: {
            id: editingProduct?.id,
            title: value.title,
            slug: value.slug,
            categoryId: value.categoryId || null,
            brand: value.brand,
            status: value.status,
            basePriceCents,
            shortDescription: value.shortDescription,
            descriptionMarkdown: value.descriptionMarkdown,
            imageUrl: value.imageUrl,
            sku: value.sku || 'NXC-DEFAULT',
            stock: Math.max(0, Number.parseInt(value.stock, 10) || 0),
          },
        })
        await queryClient.invalidateQueries({ queryKey: ['admin'] })
        await queryClient.invalidateQueries({ queryKey: ['catalog'] })
        setShowEditor(false)
        setEditingProduct(null)
        form.reset()
        addToast({
          title: editingProduct ? 'Product updated' : 'Product created',
          variant: 'success',
        })
      } catch (err) {
        setFormError(
          err instanceof Error ? err.message : 'Failed to save product.',
        )
      }
    },
  })

  function openCreate() {
    setEditingProduct(null)
    setFormError(null)
    form.reset()
    setShowEditor(true)
  }

  function openEdit(row: AdminProductRow) {
    setEditingProduct(row)
    setFormError(null)
    form.setFieldValue('title', row.title)
    form.setFieldValue('slug', row.slug)
    form.setFieldValue('categoryId', row.categoryId ?? '')
    form.setFieldValue('brand', row.brand ?? '')
    form.setFieldValue('status', row.status)
    form.setFieldValue('priceDollars', (row.basePriceCents / 100).toFixed(2))
    form.setFieldValue('shortDescription', row.shortDescription ?? '')
    form.setFieldValue('descriptionMarkdown', row.descriptionMarkdown ?? '')
    form.setFieldValue('imageUrl', row.primaryImageUrl ?? '')
    form.setFieldValue('sku', row.defaultSku ?? 'NXC-SKU')
    form.setFieldValue('stock', String(row.totalStock))
    setShowEditor(true)
  }

  const filteredData = useMemo(() => {
    return products.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase()
        return (
          p.title.toLowerCase().includes(q) ||
          (p.defaultSku ?? '').toLowerCase().includes(q) ||
          (p.brand ?? '').toLowerCase().includes(q)
        )
      }
      return true
    })
  }, [products, searchQuery, statusFilter])

  const bulkMutation = useMutation({
    mutationFn: (input: {
      productIds: string[]
      status?: 'draft' | 'active' | 'archived'
      priceAdjustmentPct?: number
    }) => bulkUpdateAdminProductsFn({ data: input }),
    onSuccess: async (res) => {
      setRowSelection({})
      await queryClient.invalidateQueries({ queryKey: ['admin'] })
      addToast({
        title: `Updated ${res.updatedCount} product${res.updatedCount === 1 ? '' : 's'}`,
        variant: 'success',
      })
    },
    onError: (err) => {
      addToast({
        title: 'Bulk update failed',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'destructive',
      })
    },
  })

  const columns = useMemo(
    () => [
      columnHelper.display({
        id: 'select',
        header: ({ table: tbl }) => (
          <input
            type="checkbox"
            aria-label="Select all products"
            checked={tbl.getIsAllRowsSelected()}
            onChange={tbl.getToggleAllRowsSelectedHandler()}
            className="h-4 w-4 accent-zinc-900 dark:accent-zinc-100"
          />
        ),
        cell: ({ row }) => (
          <input
            type="checkbox"
            aria-label={`Select ${row.original.title}`}
            checked={row.getIsSelected()}
            onChange={row.getToggleSelectedHandler()}
            className="h-4 w-4 accent-zinc-900 dark:accent-zinc-100"
          />
        ),
      }),
      columnHelper.accessor('title', {
        header: 'Product',
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{row.original.title}</p>
            <p className="text-xs text-zinc-500">
              {row.original.categoryName ?? 'Uncategorized'} ·{' '}
              <code>{row.original.defaultSku ?? '—'}</code>
            </p>
          </div>
        ),
      }),
      columnHelper.accessor('status', {
        header: 'Status',
        cell: (info) => (
          <Badge
            variant={
              info.getValue() === 'active'
                ? 'success'
                : info.getValue() === 'archived'
                  ? 'destructive'
                  : 'secondary'
            }
            className="capitalize"
          >
            {info.getValue()}
          </Badge>
        ),
      }),
      columnHelper.accessor('basePriceCents', {
        header: 'Price',
        cell: (info) => formatPrice(info.getValue()),
      }),
      columnHelper.accessor('totalStock', {
        header: 'Stock',
        cell: ({ row }) => {
          const variantId = row.original.defaultVariantId
          return (
            <div className="flex items-center gap-1.5">
              <span className="min-w-8 font-medium">
                {row.original.totalStock}
              </span>
              {variantId ? (
                <>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 px-2 text-xs"
                    disabled={stockMutation.isPending}
                    onClick={() =>
                      stockMutation.mutate({
                        variantId,
                        quantityAvailable: row.original.totalStock + 5,
                      })
                    }
                  >
                    +5
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 px-2 text-xs"
                    disabled={
                      stockMutation.isPending || row.original.totalStock === 0
                    }
                    onClick={() =>
                      stockMutation.mutate({
                        variantId,
                        quantityAvailable: Math.max(
                          0,
                          row.original.totalStock - 1,
                        ),
                      })
                    }
                  >
                    -1
                  </Button>
                </>
              ) : null}
            </div>
          )
        },
      }),
      columnHelper.display({
        id: 'actions',
        header: 'Actions',
        cell: ({ row }) => (
          <div className="flex items-center gap-1">
            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label={`Edit ${row.original.title}`}
              onClick={() => openEdit(row.original)}
            >
              <Pencil className="h-4 w-4" />
            </Button>
            {row.original.status !== 'archived' ? (
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label={`Archive ${row.original.title}`}
                disabled={archiveMutation.isPending}
                onClick={() => archiveMutation.mutate(row.original.id)}
              >
                <Archive className="h-4 w-4 text-zinc-400 hover:text-red-600" />
              </Button>
            ) : null}
          </div>
        ),
      }),
    ],
    [stockMutation, archiveMutation],
  )

  const table = useReactTable({
    data: filteredData,
    columns,
    getRowId: (row) => row.id,
    enableRowSelection: true,
    state: { sorting, rowSelection },
    onSortingChange: setSorting,
    onRowSelectionChange: setRowSelection,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  })

  const selectedProductIds = table
    .getSelectedRowModel()
    .rows.map((r) => r.original.id)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">
            Products &amp; Inventory
          </h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Create products, adjust stock levels, and export catalog data.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => exportProductsCsv(filteredData)}
          >
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
          <Button type="button" size="sm" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            New Product
          </Button>
        </div>
      </div>

      {selectedProductIds.length > 0 ? (
        <Card className="border-zinc-900/20 bg-zinc-50 p-3 dark:border-zinc-100/20 dark:bg-zinc-900/60">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-semibold">
              {selectedProductIds.length} selected
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={bulkMutation.isPending}
                onClick={() =>
                  bulkMutation.mutate({
                    productIds: selectedProductIds,
                    status: 'active',
                  })
                }
              >
                Set Active
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={bulkMutation.isPending}
                onClick={() =>
                  bulkMutation.mutate({
                    productIds: selectedProductIds,
                    status: 'draft',
                  })
                }
              >
                Set Draft
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={bulkMutation.isPending}
                onClick={() =>
                  bulkMutation.mutate({
                    productIds: selectedProductIds,
                    priceAdjustmentPct: -10,
                  })
                }
              >
                Price -10%
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={bulkMutation.isPending}
                onClick={() =>
                  bulkMutation.mutate({
                    productIds: selectedProductIds,
                    priceAdjustmentPct: 10,
                  })
                }
              >
                Price +10%
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setRowSelection({})}
              >
                Clear
              </Button>
            </div>
          </div>
        </Card>
      ) : null}

      {showEditor ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {editingProduct ? `Edit: ${editingProduct.title}` : 'New Product'}
            </CardTitle>
          </CardHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              e.stopPropagation()
              void form.handleSubmit()
            }}
          >
            <CardContent className="grid gap-4 sm:grid-cols-2">
              {formError ? (
                <Alert variant="destructive" className="sm:col-span-2">
                  <AlertDescription>{formError}</AlertDescription>
                </Alert>
              ) : null}

              <form.Field name="title">
                {(field) => (
                  <div className="space-y-2">
                    <Label htmlFor="prod-title">Title</Label>
                    <Input
                      id="prod-title"
                      required
                      value={field.state.value}
                      onChange={(e) => {
                        field.handleChange(e.target.value)
                        if (!editingProduct) {
                          form.setFieldValue(
                            'slug',
                            e.target.value
                              .toLowerCase()
                              .replace(/[^a-z0-9]+/g, '-')
                              .replace(/^-|-$/g, ''),
                          )
                        }
                      }}
                    />
                  </div>
                )}
              </form.Field>

              <form.Field name="slug">
                {(field) => (
                  <div className="space-y-2">
                    <Label htmlFor="prod-slug">Slug</Label>
                    <Input
                      id="prod-slug"
                      required
                      value={field.state.value}
                      onChange={(e) => field.handleChange(e.target.value)}
                    />
                  </div>
                )}
              </form.Field>

              <form.Field name="categoryId">
                {(field) => (
                  <div className="space-y-2">
                    <Label htmlFor="prod-category">Category</Label>
                    <select
                      id="prod-category"
                      value={field.state.value}
                      onChange={(e) => field.handleChange(e.target.value)}
                      className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm dark:border-zinc-800 dark:bg-zinc-950"
                    >
                      <option value="">Uncategorized</option>
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </form.Field>

              <form.Field name="status">
                {(field) => (
                  <div className="space-y-2">
                    <Label htmlFor="prod-status">Status</Label>
                    <select
                      id="prod-status"
                      value={field.state.value}
                      onChange={(e) =>
                        field.handleChange(
                          e.target.value as 'draft' | 'active' | 'archived',
                        )
                      }
                      className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm dark:border-zinc-800 dark:bg-zinc-950"
                    >
                      <option value="active">Active</option>
                      <option value="draft">Draft</option>
                      <option value="archived">Archived</option>
                    </select>
                  </div>
                )}
              </form.Field>

              <form.Field name="brand">
                {(field) => (
                  <div className="space-y-2">
                    <Label htmlFor="prod-brand">Brand</Label>
                    <Input
                      id="prod-brand"
                      value={field.state.value}
                      onChange={(e) => field.handleChange(e.target.value)}
                    />
                  </div>
                )}
              </form.Field>

              <form.Field name="priceDollars">
                {(field) => (
                  <div className="space-y-2">
                    <Label htmlFor="prod-price">Price (USD)</Label>
                    <Input
                      id="prod-price"
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={field.state.value}
                      onChange={(e) => field.handleChange(e.target.value)}
                    />
                  </div>
                )}
              </form.Field>

              {!editingProduct ? (
                <>
                  <form.Field name="sku">
                    {(field) => (
                      <div className="space-y-2">
                        <Label htmlFor="prod-sku">Default SKU</Label>
                        <Input
                          id="prod-sku"
                          required
                          value={field.state.value}
                          onChange={(e) => field.handleChange(e.target.value)}
                        />
                      </div>
                    )}
                  </form.Field>

                  <form.Field name="stock">
                    {(field) => (
                      <div className="space-y-2">
                        <Label htmlFor="prod-stock">Initial Stock</Label>
                        <Input
                          id="prod-stock"
                          type="number"
                          min="0"
                          value={field.state.value}
                          onChange={(e) => field.handleChange(e.target.value)}
                        />
                      </div>
                    )}
                  </form.Field>
                </>
              ) : null}

              <form.Field name="imageUrl">
                {(field) => (
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="prod-image">Primary Image URL</Label>
                    <Input
                      id="prod-image"
                      type="url"
                      placeholder="https://images.unsplash.com/..."
                      value={field.state.value}
                      onChange={(e) => field.handleChange(e.target.value)}
                    />
                  </div>
                )}
              </form.Field>

              <form.Field name="shortDescription">
                {(field) => (
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="prod-short">Short Description</Label>
                    <Input
                      id="prod-short"
                      value={field.state.value}
                      onChange={(e) => field.handleChange(e.target.value)}
                    />
                  </div>
                )}
              </form.Field>

              <form.Field name="descriptionMarkdown">
                {(field) => (
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="prod-md">
                      Long Description (Markdown)
                    </Label>
                    <textarea
                      id="prod-md"
                      rows={4}
                      value={field.state.value}
                      onChange={(e) => field.handleChange(e.target.value)}
                      className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-950"
                    />
                  </div>
                )}
              </form.Field>
            </CardContent>
            <CardFooter className="flex gap-2">
              <form.Subscribe
                selector={(state) => [state.canSubmit, state.isSubmitting]}
              >
                {([canSubmit, isSubmitting]) => (
                  <Button type="submit" disabled={!canSubmit || isSubmitting}>
                    {isSubmitting ? 'Saving...' : 'Save Product'}
                  </Button>
                )}
              </form.Subscribe>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setShowEditor(false)
                  setEditingProduct(null)
                }}
              >
                Cancel
              </Button>
            </CardFooter>
          </form>
        </Card>
      ) : null}

      <div className="flex flex-wrap gap-3">
        <Input
          placeholder="Search title, SKU, or brand..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="max-w-xs"
        />
        <select
          aria-label="Filter products by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 rounded-lg border border-zinc-200 bg-white px-3 text-sm dark:border-zinc-800 dark:bg-zinc-950"
        >
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="draft">Draft</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/50 dark:text-zinc-400">
              {table.getHeaderGroups().map((hg) => (
                <tr key={hg.id}>
                  {hg.headers.map((header) => (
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
              {table.getRowModel().rows.map((row) => (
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
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
