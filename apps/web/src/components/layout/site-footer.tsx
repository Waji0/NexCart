export function SiteFooter() {
  return (
    <footer className="border-t border-zinc-200/80 py-8 dark:border-zinc-800/80">
      <div className="mx-auto w-full max-w-6xl px-4 text-sm text-zinc-500">
        © {new Date().getFullYear()} NexCart. All rights reserved.
      </div>
    </footer>
  )
}
