import type { Metadata } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import './globals.css'

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] })
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'Social Listening Agent',
  description:
    'Finds people publicly discussing a life event and suggests a first message for a person to review.',
}

/*
 * Runs before anything is painted, so somebody who chose light mode does not
 * get a flash of dark first, or the other way round. It reads the same key
 * the theme button writes and does nothing if no choice was ever made, which
 * leaves the operating system in charge. Wrapped in try/catch because
 * reading stored data throws outright in some privacy modes.
 *
 * Setting the attribute this early is why the html element below carries
 * suppressHydrationWarning. The server cannot know what somebody chose on a
 * previous visit, so it sends no data-theme, this script adds one, and React
 * then finds an attribute it did not render and calls it a mismatch. The
 * mismatch is the entire point of the script. It is suppressed only on that
 * one element, and the flag reaches no further than its own attributes, so
 * nothing inside the page loses its hydration checks.
 */
const THEME_SCRIPT = `try{var t=localStorage.getItem('sla.theme');if(t==='light'||t==='dark'){document.documentElement.dataset.theme=t}}catch(e){}`

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full font-sans">{children}</body>
    </html>
  )
}
