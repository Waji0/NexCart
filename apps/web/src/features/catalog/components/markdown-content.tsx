import type { ReactNode } from 'react'

function renderInline(text: string): ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g)
  return tokens.map((token, idx) => {
    if (token.startsWith('**') && token.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-zinc-900 dark:text-zinc-100">
          {token.slice(2, -2)}
        </strong>
      )
    }
    if (token.startsWith('`') && token.endsWith('`')) {
      return (
        <code
          key={idx}
          className="rounded bg-zinc-100 px-1.5 py-0.5 text-xs font-mono text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100"
        >
          {token.slice(1, -1)}
        </code>
      )
    }
    if (token.startsWith('*') && token.endsWith('*')) {
      return <em key={idx}>{token.slice(1, -1)}</em>
    }
    return token
  })
}

export function MarkdownContent({ content }: { content: string }) {
  const lines = content.split(/\r?\n/)
  const blocks: ReactNode[] = []
  let listItems: string[] = []

  const flushList = (keyPrefix: number) => {
    if (listItems.length === 0) return
    blocks.push(
      <ul
        key={`list-${keyPrefix}`}
        className="list-disc space-y-1.5 pl-5 text-sm leading-6 text-zinc-600 dark:text-zinc-300"
      >
        {listItems.map((item, i) => (
          <li key={i}>{renderInline(item)}</li>
        ))}
      </ul>,
    )
    listItems = []
  }

  lines.forEach((rawLine, index) => {
    const line = rawLine.trim()
    if (!line) {
      flushList(index)
      return
    }

    if (line.startsWith('- ') || line.startsWith('* ')) {
      listItems.push(line.slice(2))
      return
    }

    flushList(index)

    if (line.startsWith('### ')) {
      blocks.push(
        <h3
          key={index}
          className="pt-2 text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-100"
        >
          {renderInline(line.slice(4))}
        </h3>,
      )
    } else if (line.startsWith('## ')) {
      blocks.push(
        <h2
          key={index}
          className="pt-2 text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100"
        >
          {renderInline(line.slice(3))}
        </h2>,
      )
    } else if (line.startsWith('# ')) {
      blocks.push(
        <h2
          key={index}
          className="pt-2 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100"
        >
          {renderInline(line.slice(2))}
        </h2>,
      )
    } else {
      blocks.push(
        <p
          key={index}
          className="text-sm leading-7 text-zinc-600 dark:text-zinc-300"
        >
          {renderInline(line)}
        </p>,
      )
    }
  })

  flushList(lines.length)

  return <div className="space-y-3">{blocks}</div>
}
