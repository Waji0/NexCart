import { useEffect, useRef, useState } from 'react'
import { useDebouncedCallback } from '@tanstack/react-pacer'
import { useQuery } from '@tanstack/react-query'
import { useStore } from '@tanstack/react-store'
import { Link, useNavigate } from '@tanstack/react-router'
import { Clock, Search, TrendingUp, X } from 'lucide-react'
import { formatPrice } from '@nexcart/core/currency'
import { Input } from '@nexcart/ui'
import {
  clearRecentSearches,
  hydrateRecentSearches,
  recordRecentSearch,
  searchStore,
} from '../../../stores/search-store'
import {
  popularSearchesQueryOptions,
  searchSuggestionsQueryOptions,
} from '../queries'
import { HighlightedText } from './highlighted-text'

export function HeaderSearch() {
  const navigate = useNavigate()
  const containerRef = useRef<HTMLDivElement>(null)
  const [inputValue, setInputValue] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [isOpen, setIsOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)

  const recentTerms = useStore(searchStore, (state) => state.recentTerms)

  useEffect(() => {
    hydrateRecentSearches()
  }, [])

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [])

  const updateDebounced = useDebouncedCallback(
    (value: string) => {
      setDebouncedQuery(value)
    },
    { wait: 250 },
  )

  const { data: suggestions } = useQuery(
    searchSuggestionsQueryOptions(debouncedQuery),
  )
  const { data: popular = [] } = useQuery({
    ...popularSearchesQueryOptions(),
    enabled: isOpen,
  })

  function submitSearch(term: string) {
    const clean = term.trim()
    setIsOpen(false)
    if (clean) {
      recordRecentSearch(clean)
    }
    void navigate({
      to: '/search',
      search: {
        q: clean || undefined,
        sort: 'relevance',
        inStock: false,
        page: 1,
      },
    })
  }

  return (
    <div ref={containerRef} className="relative hidden w-full max-w-xs md:block lg:max-w-sm">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault()
          submitSearch(inputValue)
        }}
        className="relative"
      >
        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-400" />
        <Input
          type="search"
          aria-label="Search products"
          placeholder="Search products, brands..."
          value={inputValue}
          onFocus={() => setIsOpen(true)}
          onKeyDown={(e) => {
            const productSuggestions = suggestions?.products ?? []
            if (e.key === 'Escape') {
              setIsOpen(false)
              setActiveIndex(-1)
              return
            }
            if (!isOpen || productSuggestions.length === 0) return
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              setActiveIndex((prev) => (prev + 1) % productSuggestions.length)
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              setActiveIndex((prev) =>
                prev <= 0 ? productSuggestions.length - 1 : prev - 1,
              )
            } else if (e.key === 'Enter' && activeIndex >= 0) {
              const picked = productSuggestions[activeIndex]
              if (picked) {
                e.preventDefault()
                recordRecentSearch(debouncedQuery || inputValue)
                setIsOpen(false)
                setActiveIndex(-1)
                void navigate({
                  to: '/products/$slug',
                  params: { slug: picked.slug },
                })
              }
            }
          }}
          onChange={(e) => {
            const next = e.target.value
            setInputValue(next)
            setActiveIndex(-1)
            updateDebounced(next)
            setIsOpen(true)
          }}
          className="h-9 pr-8 pl-9 text-sm"
        />
        {inputValue ? (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              setInputValue('')
              setDebouncedQuery('')
            }}
            className="absolute top-1/2 right-2.5 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </form>

      {isOpen ? (
        <div className="absolute top-11 right-0 left-0 z-50 overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-zinc-950">
          {debouncedQuery.trim().length >= 2 && suggestions ? (
            <div className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {suggestions.products.length > 0 ? (
                <div className="p-2">
                  <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                    Products
                  </p>
                  <ul>
                    {suggestions.products.map((product, idx) => (
                      <li key={product.id}>
                        <Link
                          to="/products/$slug"
                          params={{ slug: product.slug }}
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={() => {
                            recordRecentSearch(debouncedQuery)
                            setIsOpen(false)
                            setActiveIndex(-1)
                          }}
                          className={`flex items-center gap-3 rounded-lg px-2 py-2 text-sm transition-colors ${
                            idx === activeIndex
                              ? 'bg-zinc-100 dark:bg-zinc-900'
                              : 'hover:bg-zinc-100 dark:hover:bg-zinc-900'
                          }`}
                        >
                          {product.imageUrl ? (
                            <img
                              src={product.imageUrl}
                              alt={product.title}
                              className="h-9 w-9 shrink-0 rounded-md object-cover"
                            />
                          ) : (
                            <div className="h-9 w-9 shrink-0 rounded-md bg-zinc-100 dark:bg-zinc-800" />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-medium">
                              <HighlightedText
                                text={product.title}
                                query={debouncedQuery}
                              />
                            </p>
                            <p className="text-xs text-zinc-500">
                              {formatPrice(
                                product.basePriceCents,
                                product.currency,
                              )}
                            </p>
                          </div>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="p-4 text-center text-xs text-zinc-500">
                  No direct matches for &ldquo;{debouncedQuery}&rdquo;. Press
                  Enter to search all filters.
                </p>
              )}

              <button
                type="button"
                onClick={() => submitSearch(inputValue)}
                className="w-full px-4 py-2.5 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:text-zinc-300 dark:hover:bg-zinc-900"
              >
                View all results for &ldquo;{inputValue}&rdquo; →
              </button>
            </div>
          ) : (
            <div className="space-y-3 p-3">
              {recentTerms.length > 0 ? (
                <div>
                  <div className="mb-1.5 flex items-center justify-between px-1">
                    <span className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                      <Clock className="h-3 w-3" />
                      Recent
                    </span>
                    <button
                      type="button"
                      onClick={clearRecentSearches}
                      className="text-[11px] text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                    >
                      Clear
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {recentTerms.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => {
                          setInputValue(term)
                          submitSearch(term)
                        }}
                        className="rounded-full border border-zinc-200 px-2.5 py-1 text-xs hover:bg-zinc-100 dark:border-zinc-800 dark:hover:bg-zinc-900"
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              <div>
                <p className="mb-1.5 flex items-center gap-1 px-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  <TrendingUp className="h-3 w-3" />
                  Popular Searches
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {popular.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => {
                        setInputValue(term)
                        submitSearch(term)
                      }}
                      className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      ) : null}
    </div>
  )
}
