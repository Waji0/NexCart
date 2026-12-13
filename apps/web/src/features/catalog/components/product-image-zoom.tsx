import { useState } from 'react'
import { useHotkey } from '@tanstack/react-hotkeys'
import { ChevronLeft, ChevronRight, Maximize2, X, ZoomIn } from 'lucide-react'
import { cn } from '@nexcart/ui'
import type { ProductImageItem } from '../types'

export function ProductImageZoom({
  images,
  productTitle,
}: {
  images: ProductImageItem[]
  productTitle: string
}) {
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [isZooming, setIsZooming] = useState(false)
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50 })
  const [isLightboxOpen, setIsLightboxOpen] = useState(false)

  const safeIndex = images.length > 0 ? selectedIndex % images.length : 0
  const activeImage = images[safeIndex] ?? null

  useHotkey(
    'Escape',
    () => {
      setIsLightboxOpen(false)
    },
    { enabled: isLightboxOpen, ignoreInputs: false },
  )

  useHotkey(
    'ArrowRight',
    () => {
      if (images.length > 1) {
        setSelectedIndex((prev) => (prev + 1) % images.length)
      }
    },
    { enabled: isLightboxOpen, ignoreInputs: false },
  )

  useHotkey(
    'ArrowLeft',
    () => {
      if (images.length > 1) {
        setSelectedIndex((prev) => (prev - 1 + images.length) % images.length)
      }
    },
    { enabled: isLightboxOpen, ignoreInputs: false },
  )

  return (
    <div className="space-y-4">
      <div
        className="group relative overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900"
        onMouseEnter={() => activeImage && setIsZooming(true)}
        onMouseLeave={() => setIsZooming(false)}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect()
          const x = Math.max(
            0,
            Math.min(100, ((e.clientX - rect.left) / rect.width) * 100),
          )
          const y = Math.max(
            0,
            Math.min(100, ((e.clientY - rect.top) / rect.height) * 100),
          )
          setZoomOrigin({ x, y })
        }}
      >
        {activeImage ? (
          <>
            <img
              src={activeImage.url}
              alt={activeImage.altText ?? productTitle}
              onClick={() => setIsLightboxOpen(true)}
              style={
                isZooming
                  ? {
                      transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                      transform: 'scale(2.1)',
                    }
                  : undefined
              }
              className="aspect-4/3 w-full cursor-zoom-in object-cover transition-transform duration-150 ease-out"
            />
            <button
              type="button"
              onClick={() => setIsLightboxOpen(true)}
              aria-label="Open fullscreen product image"
              className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-full bg-black/65 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-xs transition-opacity hover:bg-black/80"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Expand</span>
            </button>
            <div className="pointer-events-none absolute top-3 left-3 hidden items-center gap-1 rounded-full bg-white/80 px-2.5 py-1 text-[11px] font-medium text-zinc-700 backdrop-blur-xs transition-opacity group-hover:opacity-0 sm:inline-flex dark:bg-zinc-900/80 dark:text-zinc-200">
              <ZoomIn className="h-3 w-3" />
              Hover to zoom
            </div>
          </>
        ) : (
          <div className="flex aspect-4/3 w-full items-center justify-center text-sm text-zinc-400">
            No product image
          </div>
        )}
      </div>

      {images.length > 1 ? (
        <div className="flex gap-3 overflow-x-auto pb-1">
          {images.map((img, idx) => (
            <button
              key={img.id}
              type="button"
              onClick={() => setSelectedIndex(idx)}
              aria-label={`View image ${idx + 1}`}
              className={cn(
                'h-20 w-24 shrink-0 overflow-hidden rounded-lg border-2 transition-all',
                idx === safeIndex
                  ? 'border-zinc-900 dark:border-zinc-100'
                  : 'border-transparent opacity-70 hover:opacity-100',
              )}
            >
              <img
                src={img.url}
                alt={img.altText ?? `${productTitle} thumbnail ${idx + 1}`}
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
      ) : null}

      {isLightboxOpen && activeImage ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${productTitle} gallery lightbox`}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/90 p-4 backdrop-blur-xs"
          onClick={() => setIsLightboxOpen(false)}
        >
          <button
            type="button"
            onClick={() => setIsLightboxOpen(false)}
            aria-label="Close lightbox"
            className="absolute top-4 right-4 rounded-full bg-white/15 p-2 text-white transition-colors hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>

          <div
            className="relative flex max-h-[82vh] max-w-5xl items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            {images.length > 1 ? (
              <button
                type="button"
                aria-label="Previous image"
                onClick={() =>
                  setSelectedIndex(
                    (prev) => (prev - 1 + images.length) % images.length,
                  )
                }
                className="absolute left-2 rounded-full bg-black/60 p-2 text-white transition-colors hover:bg-black/80"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            ) : null}

            <img
              src={activeImage.url}
              alt={activeImage.altText ?? productTitle}
              className="max-h-[80vh] max-w-full rounded-xl object-contain"
            />

            {images.length > 1 ? (
              <button
                type="button"
                aria-label="Next image"
                onClick={() =>
                  setSelectedIndex((prev) => (prev + 1) % images.length)
                }
                className="absolute right-2 rounded-full bg-black/60 p-2 text-white transition-colors hover:bg-black/80"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            ) : null}
          </div>

          {images.length > 1 ? (
            <p className="mt-3 text-xs text-zinc-300">
              {safeIndex + 1} / {images.length} · Use arrow keys or Esc to close
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
