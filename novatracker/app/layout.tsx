import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'NovaTracker',
  description: 'Command centre dashboard for NovaVoir agency',
  manifest: '/manifest.json',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" style={{ background: '#0a0a0a', margin: 0, padding: 0 }}>
      <head>
        <link rel="icon" href="/app-icon.png" type="image/png" />
        <link rel="apple-touch-icon" href="/apple-icon" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="theme-color" content="#0a0a0a" />
      </head>
      <body style={{ background: '#0a0a0a', margin: 0, padding: 0, minHeight: '100vh' }}>{children}</body>
    </html>
  )
}
