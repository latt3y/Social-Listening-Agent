/**
 * Small helpers the UI uses to turn raw values into something readable.
 */

export function timeAgo(value: Date | string): string {
  const date = typeof value === 'string' ? new Date(value) : value
  const minutes = Math.round((Date.now() - date.getTime()) / 60000)

  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.round(hours / 24)
  if (days < 30) return `${days}d ago`
  return date.toLocaleDateString()
}

export function scoreTone(score: number): 'strong' | 'medium' | 'weak' {
  if (score >= 75) return 'strong'
  if (score >= 50) return 'medium'
  return 'weak'
}

export function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length
}
