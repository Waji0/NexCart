import { Fragment } from 'react'

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function HighlightedText({
  text,
  query,
}: {
  text: string
  query?: string
}) {
  const clean = (query ?? '').trim()
  if (!clean) return <>{text}</>

  const tokens = Array.from(
    new Set(
      clean
        .split(/\s+/)
        .map((t) => t.trim())
        .filter((t) => t.length >= 2),
    ),
  )

  if (tokens.length === 0) return <>{text}</>

  const pattern = new RegExp(`(${tokens.map(escapeRegExp).join('|')})`, 'gi')
  const parts = text.split(pattern)

  return (
    <>
      {parts.map((part, idx) => {
        const isMatch = tokens.some(
          (t) => t.toLowerCase() === part.toLowerCase(),
        )
        return isMatch ? (
          <mark
            key={idx}
            className="rounded-xs bg-amber-200/80 px-0.5 text-zinc-900 dark:bg-amber-500/30 dark:text-amber-100"
          >
            {part}
          </mark>
        ) : (
          <Fragment key={idx}>{part}</Fragment>
        )
      })}
    </>
  )
}
