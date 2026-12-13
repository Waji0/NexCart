import { createHighlighter } from '@tanstack/highlight/core'
import {
  css,
  html,
  js,
  json,
  jsx,
  sql,
  ts,
  tsx,
  yaml,
} from '@tanstack/highlight/languages'
import { createTanStackMarkdownHighlighter } from '@tanstack/highlight/markdown'
import { Markdown } from '@tanstack/markdown/react'
import type { MarkdownComponents } from '@tanstack/markdown/react'

const codeHighlighter = createHighlighter({
  languages: [css, html, js, json, jsx, sql, ts, tsx, yaml],
})

const markdownHighlighter = createTanStackMarkdownHighlighter(codeHighlighter)

const markdownComponents: MarkdownComponents = {
  h1: ({ children, ...props }) => (
    <h2
      {...props}
      className="pt-2 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100"
    >
      {children}
    </h2>
  ),
  h2: ({ children, ...props }) => (
    <h2
      {...props}
      className="pt-2 text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100"
    >
      {children}
    </h2>
  ),
  h3: ({ children, ...props }) => (
    <h3
      {...props}
      className="pt-2 text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-100"
    >
      {children}
    </h3>
  ),
  p: ({ children, ...props }) => (
    <p
      {...props}
      className="text-sm leading-7 text-zinc-600 dark:text-zinc-300"
    >
      {children}
    </p>
  ),
  ul: ({ children, ...props }) => (
    <ul
      {...props}
      className="list-disc space-y-1.5 pl-5 text-sm leading-6 text-zinc-600 dark:text-zinc-300"
    >
      {children}
    </ul>
  ),
  ol: ({ children, ...props }) => (
    <ol
      {...props}
      className="list-decimal space-y-1.5 pl-5 text-sm leading-6 text-zinc-600 dark:text-zinc-300"
    >
      {children}
    </ol>
  ),
  blockquote: ({ children, ...props }) => (
    <blockquote
      {...props}
      className="border-l-2 border-zinc-300 pl-4 text-sm italic text-zinc-600 dark:border-zinc-700 dark:text-zinc-400"
    >
      {children}
    </blockquote>
  ),
  a: ({ children, href, ...props }) => (
    <a
      {...props}
      href={href}
      target={href?.startsWith('http') ? '_blank' : undefined}
      rel={href?.startsWith('http') ? 'noreferrer noopener' : undefined}
      className="font-medium text-zinc-900 underline underline-offset-4 hover:text-zinc-700 dark:text-zinc-100 dark:hover:text-zinc-300"
    >
      {children}
    </a>
  ),
  strong: ({ children, ...props }) => (
    <strong
      {...props}
      className="font-semibold text-zinc-900 dark:text-zinc-100"
    >
      {children}
    </strong>
  ),
  code: ({ children, className, ...props }) => {
    if (className?.includes('th-') || className?.includes('language-')) {
      return (
        <code {...props} className={className}>
          {children}
        </code>
      )
    }
    return (
      <code
        {...props}
        className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-xs text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100"
      >
        {children}
      </code>
    )
  },
  pre: ({ children, ...props }) => (
    <pre
      {...props}
      className="th-code overflow-x-auto rounded-xl border border-zinc-200 p-4 font-mono text-xs leading-6 dark:border-zinc-800"
    >
      {children}
    </pre>
  ),
  table: ({ children, ...props }) => (
    <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
      <table {...props} className="w-full text-left text-sm">
        {children}
      </table>
    </div>
  ),
  th: ({ children, ...props }) => (
    <th
      {...props}
      className="border-b border-zinc-200 bg-zinc-50 px-3 py-2 font-semibold text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
    >
      {children}
    </th>
  ),
  td: ({ children, ...props }) => (
    <td
      {...props}
      className="border-b border-zinc-200 px-3 py-2 text-zinc-600 dark:border-zinc-800 dark:text-zinc-300"
    >
      {children}
    </td>
  ),
}

export function MarkdownContent({ content }: { content: string }) {
  return (
    <div className="space-y-3">
      <Markdown
        highlighter={markdownHighlighter}
        components={markdownComponents}
      >
        {content}
      </Markdown>
    </div>
  )
}
