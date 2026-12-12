import { useRef } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { ProductCard } from '../../catalog/components/product-card'
import type { ProductListItem } from '../../catalog/types'

export function VirtualizedProductList({
  items,
  highlightQuery,
}: {
  items: ProductListItem[]
  highlightQuery?: string
}) {
  const parentRef = useRef<HTMLDivElement>(null)

  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 200,
    overscan: 4,
  })

  return (
    <div
      ref={parentRef}
      className="max-h-[75vh] overflow-y-auto pr-1"
      aria-label="Virtualized product results"
    >
      <div
        className="relative w-full"
        style={{ height: `${virtualizer.getTotalSize()}px` }}
      >
        {virtualizer.getVirtualItems().map((virtualRow) => {
          const product = items[virtualRow.index]
          if (!product) return null

          return (
            <div
              key={product.id}
              data-index={virtualRow.index}
              ref={virtualizer.measureElement}
              className="absolute top-0 left-0 w-full pb-4"
              style={{
                transform: `translateY(${virtualRow.start}px)`,
              }}
            >
              <ProductCard
                product={product}
                viewMode="list"
                highlightQuery={highlightQuery}
              />
            </div>
          )
        })}
      </div>
    </div>
  )
}
