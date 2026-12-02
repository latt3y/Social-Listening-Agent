/**
 * The Export button and the little menu it opens.
 *
 * Clicking it shows the formats; picking one downloads and closes the menu.
 * Clicking anywhere else, or pressing Escape, closes it without doing
 * anything, which is what people expect a menu to do.
 */

'use client'

import { useEffect, useRef, useState } from 'react'
import type { ExportFormat } from '@/lib/review'

interface Option {
  format: ExportFormat
  label: string
  hint: string
}

const OPTIONS: Option[] = [
  { format: 'json', label: 'JSON', hint: 'for another program' },
  { format: 'csv', label: 'CSV', hint: 'for a spreadsheet' },
  { format: 'markdown', label: 'Markdown', hint: 'for a document' },
]

interface Props {
  onExport: (format: ExportFormat) => void
}

export function ExportMenu({ onExport }: Props) {
  const [open, setOpen] = useState(false)
  const wrapper = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return

    function onPointerDown(event: MouseEvent) {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false)
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }

    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <div ref={wrapper} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="btn-outline inline-flex items-center gap-1.5"
      >
        Export
        <svg
          width="10"
          height="10"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={open ? 'rotate-180 transition' : 'transition'}
        >
          <path d="m4 6 4 4 4-4" />
        </svg>
      </button>

      {open ? (
        <div role="menu" className="menu">
          {OPTIONS.map(({ format, label, hint }) => (
            <button
              key={format}
              type="button"
              role="menuitem"
              onClick={() => {
                onExport(format)
                setOpen(false)
              }}
              className="menu-item"
            >
              <span className="font-medium">{label}</span>
              <span className="text-muted"> — {hint}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}
