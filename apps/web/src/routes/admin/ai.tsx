import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { Database, RefreshCw, Sparkles, Wand2 } from 'lucide-react'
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
  askAdminInsightsFn,
  generateProductCopyFn,
  reindexCatalogEmbeddingsFn,
} from '../../features/ai/server'
import type {
  AdminInsightResponse,
  GeneratedProductCopy,
} from '../../features/ai/types'
import { addToast } from '../../stores/ui-store'

export const Route = createFileRoute('/admin/ai')({
  head: () => ({
    meta: [{ title: 'AI Studio & Insights | Admin | NexCart' }],
  }),
  component: AdminAiStudioPage,
})

const INSIGHT_PRESETS = [
  'Show low-stock products',
  'Summarize revenue and recent orders',
  'Which reviews need moderation?',
]

function AdminAiStudioPage() {
  const [insightQuestion, setInsightQuestion] = useState('')
  const [insightResult, setInsightResult] =
    useState<AdminInsightResponse | null>(null)

  const [productName, setProductName] = useState('')
  const [category, setCategory] = useState('Audio')
  const [features, setFeatures] = useState('')
  const [tone, setTone] = useState<'energetic' | 'minimal' | 'technical' | 'luxury'>('minimal')
  const [generatedCopy, setGeneratedCopy] =
    useState<GeneratedProductCopy | null>(null)

  const insightMutation = useMutation({
    mutationFn: (question: string) => askAdminInsightsFn({ data: { question } }),
    onSuccess: (res) => setInsightResult(res),
    onError: (err) =>
      addToast({
        title: 'Insight query failed',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'destructive',
      }),
  })

  const copyMutation = useMutation({
    mutationFn: () =>
      generateProductCopyFn({
        data: { productName, category, features, tone },
      }),
    onSuccess: (res) => {
      setGeneratedCopy(res)
      addToast({ title: 'Product copy generated', variant: 'success' })
    },
    onError: (err) =>
      addToast({
        title: 'Copy generation failed',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'destructive',
      }),
  })

  const reindexMutation = useMutation({
    mutationFn: () => reindexCatalogEmbeddingsFn(),
    onSuccess: (res) => {
      addToast({
        title: 'Catalog embeddings indexed',
        description: `Indexed ${res.indexedCount} active products into pgvector (${res.mode} mode).`,
        variant: 'success',
      })
    },
    onError: (err) =>
      addToast({
        title: 'Re-indexing failed',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'destructive',
      }),
  })

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
            <Sparkles className="h-5 w-5 text-amber-500" />
            AI Studio &amp; Insights
          </h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Ask structured analytics questions, generate SEO product copy, and
            manage pgvector catalog embeddings.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={reindexMutation.isPending}
          onClick={() => reindexMutation.mutate()}
        >
          <RefreshCw
            className={`h-4 w-4 ${reindexMutation.isPending ? 'animate-spin' : ''}`}
          />
          {reindexMutation.isPending
            ? 'Indexing pgvector...'
            : 'Re-Index Catalog Embeddings'}
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Database className="h-4 w-4" />
            AI Admin Insights (Read-Only Structured Analytics)
          </CardTitle>
          <CardDescription>
            Ask questions about revenue, inventory alerts, or pending reviews.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {INSIGHT_PRESETS.map((preset) => (
              <Button
                key={preset}
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setInsightQuestion(preset)
                  insightMutation.mutate(preset)
                }}
              >
                {preset}
              </Button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (insightQuestion.trim()) {
                insightMutation.mutate(insightQuestion.trim())
              }
            }}
            className="flex gap-2"
          >
            <Input
              placeholder="e.g. Show low-stock products or summarize recent revenue..."
              value={insightQuestion}
              onChange={(e) => setInsightQuestion(e.target.value)}
            />
            <Button
              type="submit"
              disabled={!insightQuestion.trim() || insightMutation.isPending}
            >
              {insightMutation.isPending ? 'Analyzing...' : 'Ask'}
            </Button>
          </form>

          {insightResult ? (
            <div className="space-y-3 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium">{insightResult.answer}</p>
                <Badge variant="outline" className="text-[11px]">
                  {insightResult.intent}
                </Badge>
              </div>
              {insightResult.rows.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-zinc-200 text-zinc-500 dark:border-zinc-800">
                      <tr>
                        {insightResult.columns.map((col) => (
                          <th key={col} className="px-2 py-2 font-medium">
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                      {insightResult.rows.map((row, idx) => (
                        <tr key={idx}>
                          {row.map((cell, cIdx) => (
                            <td key={cIdx} className="px-2 py-2">
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Wand2 className="h-4 w-4" />
            AI Product Description Generator
          </CardTitle>
          <CardDescription>
            Generate SEO-ready descriptions, Markdown highlights, and tags for
            new products.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="ai-prod-name">Product Name</Label>
              <Input
                id="ai-prod-name"
                placeholder="TrailFlex Waterproof Running Shoes"
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="ai-prod-cat">Category</Label>
              <Input
                id="ai-prod-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              />
            </div>

            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="ai-prod-features">
                Key Features (comma-separated)
              </Label>
              <Input
                id="ai-prod-features"
                placeholder="waterproof membrane, lightweight carbon plate, high-grip sole"
                value={features}
                onChange={(e) => setFeatures(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="ai-prod-tone">Brand Tone</Label>
              <select
                id="ai-prod-tone"
                value={tone}
                onChange={(e) =>
                  setTone(
                    e.target.value as
                      | 'energetic'
                      | 'minimal'
                      | 'technical'
                      | 'luxury',
                  )
                }
                className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm dark:border-zinc-800 dark:bg-zinc-950"
              >
                <option value="minimal">Minimal</option>
                <option value="energetic">Energetic</option>
                <option value="technical">Technical</option>
                <option value="luxury">Luxury</option>
              </select>
            </div>
          </div>

          <Button
            type="button"
            disabled={
              !productName.trim() || !features.trim() || copyMutation.isPending
            }
            onClick={() => copyMutation.mutate()}
          >
            <Wand2 className="h-4 w-4" />
            {copyMutation.isPending ? 'Generating...' : 'Generate Copy'}
          </Button>

          {generatedCopy ? (
            <div className="space-y-3 rounded-xl border border-zinc-200 p-4 text-sm dark:border-zinc-800">
              <div className="flex items-center justify-between">
                <span className="font-semibold">Generated Output</span>
                <Badge variant="outline">{generatedCopy.mode}</Badge>
              </div>
              <div>
                <p className="text-xs font-medium text-zinc-500">SEO Title</p>
                <p>{generatedCopy.seoTitle}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-zinc-500">
                  Short Description
                </p>
                <p>{generatedCopy.shortDescription}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-zinc-500">
                  Markdown Description
                </p>
                <pre className="mt-1 whitespace-pre-wrap rounded-lg bg-zinc-50 p-3 text-xs dark:bg-zinc-900">
                  {generatedCopy.descriptionMarkdown}
                </pre>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {generatedCopy.tags.map((tag) => (
                  <Badge key={tag} variant="secondary">
                    #{tag}
                  </Badge>
                ))}
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  )
}
