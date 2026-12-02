/**
 * Page buttons for the review queue.
 *
 * A search can return a few dozen people, and a reviewer reading each post
 * properly gets through a handful at a time. Five per page keeps the screen
 * short and makes it obvious how much is left to go.
 */

'use client'

interface Props {
  page: number
  pageCount: number
  total: number
  pageSize: number
  onPage: (page: number) => void
}

export function Pager({ page, pageCount, total, pageSize, onPage }: Props) {
  if (pageCount <= 1) return null

  const first = page * pageSize + 1
  const last = Math.min((page + 1) * pageSize, total)

  return (
    <nav className="flex flex-wrap items-center justify-between gap-2 pt-1" aria-label="Review queue pages">
      <span className="text-xs text-muted tabular-nums">
        Showing {first}–{last} of {total}
      </span>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onPage(page - 1)}
          disabled={page === 0}
          className="rounded-lg border border-border px-3 py-1.5 text-xs hover:border-accent
                     disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:border-border"
        >
          Previous
        </button>

        {Array.from({ length: pageCount }, (_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => onPage(i)}
            aria-current={i === page ? 'page' : undefined}
            className={`rounded-lg border px-3 py-1.5 text-xs tabular-nums transition ${
              i === page
                ? 'border-accent bg-accent-soft text-accent font-medium'
                : 'border-border text-muted hover:border-accent hover:text-foreground'
            }`}
          >
            {i + 1}
          </button>
        ))}

        <button
          type="button"
          onClick={() => onPage(page + 1)}
          disabled={page >= pageCount - 1}
          className="rounded-lg border border-border px-3 py-1.5 text-xs hover:border-accent
                     disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:border-border"
        >
          Next
        </button>
      </div>
    </nav>
  )
}
