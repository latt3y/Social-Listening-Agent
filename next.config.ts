import type { NextConfig } from 'next'

/**
 * reactCompiler memoises components automatically. The review queue is the
 * part that benefits: a draft is edited on the page rather than in the card,
 * so every keystroke re-renders the list.
 *
 * The remaining useMemo and useCallback in page.tsx are kept on purpose.
 * They hold the identity of values used in effect dependency arrays, and
 * that is not somewhere to rely on the compiler without checking.
 *
 * It runs through Babel by default. experimental.turbopackRustReactCompiler
 * swaps in the native Rust port, which is faster and needs no Babel plugin,
 * but is still experimental, so the stable path is the default here.
 */
const nextConfig: NextConfig = {
  reactCompiler: true,
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
}

export default nextConfig
