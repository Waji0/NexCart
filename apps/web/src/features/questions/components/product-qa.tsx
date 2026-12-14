import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { HelpCircle, MessageSquareText, Send } from 'lucide-react'
import { isStaffRole } from '@nexcart/core/roles'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@nexcart/ui'
import { useSession } from '../../../lib/auth-client'
import { addToast } from '../../../stores/ui-store'
import { MarkdownContent } from '../../catalog/components/markdown-content'
import {
  answerProductQuestionFn,
  askProductQuestionFn,
  getProductQuestionsFn,
} from '../server'

export function ProductQaSection({ productId }: { productId: string }) {
  const { data: sessionData } = useSession()
  const queryClient = useQueryClient()
  const [questionText, setQuestionText] = useState('')
  const [answerDrafts, setAnswerDrafts] = useState<Record<string, string>>({})

  const role = (sessionData?.user as { role?: string } | undefined)?.role
  const canAnswer = isStaffRole(role)
  const queryKey = ['product-qa', productId] as const

  const { data: questions = [] } = useQuery({
    queryKey,
    queryFn: () => getProductQuestionsFn({ data: { productId } }),
  })

  const askMutation = useMutation({
    mutationFn: (question: string) =>
      askProductQuestionFn({ data: { productId, question } }),
    onSuccess: async () => {
      setQuestionText('')
      await queryClient.invalidateQueries({ queryKey })
      addToast({
        title: 'Question submitted',
        description:
          'Our product specialists will answer your question shortly.',
        variant: 'success',
      })
    },
    onError: (err) => {
      addToast({
        title: 'Could not submit question',
        description:
          err instanceof Error ? err.message : 'Please try again later.',
        variant: 'destructive',
      })
    },
  })

  const answerMutation = useMutation({
    mutationFn: (vars: { questionId: string; answerMarkdown: string }) =>
      answerProductQuestionFn({ data: vars }),
    onSuccess: async (_res, vars) => {
      setAnswerDrafts((prev) => ({ ...prev, [vars.questionId]: '' }))
      await queryClient.invalidateQueries({ queryKey })
      addToast({
        title: 'Answer published',
        description: 'Your answer is now visible to shoppers.',
        variant: 'success',
      })
    },
    onError: (err) => {
      addToast({
        title: 'Could not publish answer',
        description:
          err instanceof Error ? err.message : 'Please try again later.',
        variant: 'destructive',
      })
    },
  })

  return (
    <section aria-labelledby="qa-heading" className="space-y-6">
      <div>
        <h2
          id="qa-heading"
          className="flex items-center gap-2 text-2xl font-semibold tracking-tight"
        >
          <MessageSquareText className="h-5 w-5 text-zinc-500" />
          Questions &amp; Answers
        </h2>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Have a specific question about sizing, compatibility, or materials?
          Ask our team.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {questions.length === 0 ? (
            <Card className="p-8 text-center text-sm text-zinc-500">
              No questions answered yet. Ask the first question!
            </Card>
          ) : (
            questions.map((item) => (
              <Card key={item.id} className="space-y-3 p-5">
                <div className="flex items-start justify-between gap-3">
                  <p className="flex items-start gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" />
                    {item.question}
                  </p>
                  {!item.isPublished ? (
                    <Badge variant="outline" className="shrink-0">
                      Awaiting answer
                    </Badge>
                  ) : null}
                </div>

                {item.answerMarkdown ? (
                  <div className="rounded-lg bg-zinc-50 p-3.5 dark:bg-zinc-900/60">
                    <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                      NexCart Team Answer
                    </p>
                    <MarkdownContent content={item.answerMarkdown} />
                  </div>
                ) : null}

                {canAnswer ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      const draft = (answerDrafts[item.id] ?? '').trim()
                      if (draft.length < 5) return
                      answerMutation.mutate({
                        questionId: item.id,
                        answerMarkdown: draft,
                      })
                    }}
                    className="flex gap-2 pt-1"
                  >
                    <input
                      type="text"
                      placeholder={
                        item.answerMarkdown
                          ? 'Update answer (Markdown supported)...'
                          : 'Write an answer (Markdown supported)...'
                      }
                      value={answerDrafts[item.id] ?? ''}
                      onChange={(e) =>
                        setAnswerDrafts((prev) => ({
                          ...prev,
                          [item.id]: e.target.value,
                        }))
                      }
                      className="flex-1 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs outline-none focus:ring-2 focus:ring-zinc-900 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:ring-zinc-100"
                    />
                    <Button
                      type="submit"
                      size="sm"
                      disabled={answerMutation.isPending}
                    >
                      Publish
                    </Button>
                  </form>
                ) : null}
              </Card>
            ))
          )}
        </div>

        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="text-base">Ask a Question</CardTitle>
            <CardDescription>
              Answered questions appear here for all shoppers.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!sessionData?.user ? (
              <div className="space-y-3 text-sm text-zinc-600 dark:text-zinc-400">
                <p>Sign in to ask a question about this product.</p>
                <Button asChild size="sm" variant="outline">
                  <Link to="/auth/sign-in">Sign in</Link>
                </Button>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  if (questionText.trim().length < 8) return
                  askMutation.mutate(questionText.trim())
                }}
                className="space-y-3"
              >
                <textarea
                  rows={3}
                  minLength={8}
                  maxLength={400}
                  required
                  value={questionText}
                  onChange={(e) => setQuestionText(e.target.value)}
                  placeholder="e.g. Is this compatible with USB-C PD 100W?"
                  className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-zinc-900 dark:border-zinc-800 dark:bg-zinc-950 dark:focus:ring-zinc-100"
                />
                <Button
                  type="submit"
                  className="w-full"
                  disabled={
                    askMutation.isPending || questionText.trim().length < 8
                  }
                >
                  <Send className="h-3.5 w-3.5" />
                  {askMutation.isPending ? 'Submitting...' : 'Post Question'}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  )
}
