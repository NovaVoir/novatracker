import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'NovaTracker',
  description: 'Command centre dashboard for NovaVoir agency',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full">{children}</body>
    </html>
  )
}
