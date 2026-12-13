import { useEffect } from 'react'
import type { ErrorComponentProps } from '@tanstack/react-router'
import { Link, useRouter } from '@tanstack/react-router'
import { AlertTriangle } from 'lucide-react'
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@nexcart/ui'
import { reportError } from '../../lib/observability'

export function DefaultErrorComponent({ error, reset }: ErrorComponentProps) {
  const router = useRouter()

  useEffect(() => {
    reportError(error, { boundary: 'DefaultErrorComponent' })
  }, [error])

  return (
    <section className="mx-auto flex w-full max-w-xl flex-1 items-center justify-center px-4 py-16">
      <Card className="w-full">
        <CardHeader>
          <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-400">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <CardTitle>Something went wrong</CardTitle>
          <CardDescription>
            An unexpected error occurred while rendering this page.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <pre className="overflow-x-auto rounded-lg bg-zinc-100 p-3 text-xs text-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
            {error instanceof Error
              ? error.message
              : 'Unknown application error'}
          </pre>
        </CardContent>
        <CardFooter className="flex gap-3">
          <Button
            type="button"
            onClick={() => {
              reset()
              void router.invalidate()
            }}
          >
            Try again
          </Button>
          <Button asChild variant="outline">
            <Link to="/">Go home</Link>
          </Button>
        </CardFooter>
      </Card>
    </section>
  )
}
