'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

const SECTION_COLORS: Record<string, string> = {
  'Finance Hub':    '#22C55E',
  'Management Hub': '#06B6D4',
  'Marketing Hub':  '#FF6B00',
  'GG Selling':     '#EAB308',
  'Admin':          '#A855F7',
  'Data':           '#3B82F6',
}

const navSections = [
  {
    items: [
      {
        href: '/dashboard',
        label: 'Revenue Dashboard',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="2" y="3" width="7" height="7" rx="1" />
            <rect x="15" y="3" width="7" height="7" rx="1" />
            <rect x="15" y="14" width="7" height="7" rx="1" />
            <rect x="2" y="14" width="7" height="7" rx="1" />
          </svg>
        ),
      },
    ],
  },
  {
    heading: 'Admin',
    allowedUsers: ['hamish', 'Archie', 'Danelle'],
    items: [
      {
        href: '/dashboard/applications',
        label: 'Model Applications',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="16" y1="13" x2="8" y2="13" />
            <line x1="16" y1="17" x2="8" y2="17" />
            <polyline points="10 9 9 9 8 9" />
          </svg>
        ),
      },
    ],
  },
  {
    heading: 'Finance Hub',
    allowedUsers: ['hamish', 'Archie', 'Danelle'],
    items: [
      {
        href: '/dashboard/model-overview',
        label: 'Revenue & Profit Overview',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#22C55E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="1" x2="12" y2="23" />
            <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
          </svg>
        ),
      },
      {
        href: '/dashboard/running-costs',
        label: 'Running Costs',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#22C55E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="2" y="5" width="20" height="14" rx="2" />
            <line x1="2" y1="10" x2="22" y2="10" />
          </svg>
        ),
      },
      {
        href: '/dashboard/staff-pay',
        label: 'Staff Pay',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#22C55E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="2" y="7" width="20" height="14" rx="2" />
            <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
            <line x1="12" y1="12" x2="12" y2="16" />
            <line x1="10" y1="14" x2="14" y2="14" />
          </svg>
        ),
      },
    ],
  },
  {
    heading: 'Management Hub',
    items: [
      {
        href: '/dashboard/model-management',
        label: 'Model Management',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
        ),
      },
    ],
  },
  {
    heading: 'Marketing Hub',
    items: [
      {
        href: '/dashboard/gg-swaps',
        label: 'GG Swaps',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M7 16V4m0 0L3 8m4-4l4 4" />
            <path d="M17 8v12m0 0l4-4m-4 4l-4-4" />
          </svg>
        ),
      },
      {
        href: '/dashboard/gg-swap-score',
        label: 'Swap Score',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
          </svg>
        ),
      },
      {
        href: '/dashboard/paid-ggs',
        label: 'Paid GGs',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <path d="M12 6v6l4 2" />
          </svg>
        ),
      },
      {
        href: '/dashboard/gg-score',
        label: 'GG Score',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <path d="M12 2a10 10 0 0 1 0 20" strokeDasharray="2 4" />
            <path d="M9 12l2 2 4-4" />
          </svg>
        ),
      },
      {
        href: '/dashboard/paid-ads',
        label: 'Paid Ads',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
          </svg>
        ),
      },
      {
        href: '/dashboard/tracking-links',
        label: 'Tracking Links',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
            <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
          </svg>
        ),
      },
      {
        href: '/dashboard/internal-swaps',
        label: 'Internal Swaps',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="17 1 21 5 17 9" />
            <path d="M3 11V9a4 4 0 0 1 4-4h14" />
            <polyline points="7 23 3 19 7 15" />
            <path d="M21 13v2a4 4 0 0 1-4 4H3" />
          </svg>
        ),
      },
    ],
  },
  {
    heading: 'GG Selling',
    items: [
      {
        href: '/dashboard/gg-selling',
        label: 'GG Selling',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="1" x2="12" y2="23" />
            <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
          </svg>
        ),
      },
    ],
  },
  {
    heading: 'Data',
    items: [
      {
        href: '/dashboard/csv-import',
        label: 'CSV Import',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="16 16 12 12 8 16" />
            <line x1="12" y1="12" x2="12" y2="21" />
            <path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3" />
          </svg>
        ),
      },
    ],
  },
]

export default function Sidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const [username, setUsername] = useState<string | null>(null)
  const [role, setRole]         = useState<string>('admin')

  useEffect(() => {
    fetch('/api/auth/me')
      .then(r => r.json())
      .then(d => {
        setUsername(d.user?.username ?? null)
        const userRole = d.user?.role ?? 'admin'
        setRole(userRole)
        // Swaps staff shouldn't land on the Revenue Dashboard
        if (userRole === 'swaps' && pathname === '/dashboard') {
          router.replace('/dashboard/gg-swaps')
        }
      })
      .catch(() => {})
  }, [pathname, router])

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' })
    router.push('/login')
    router.refresh()
  }

  return (
    <aside style={{
      width: 220,
      height: '100vh',
      background: '#0d0d0d',
      borderRight: '1px solid #1a1a1a',
      display: 'flex',
      flexDirection: 'column',
      position: 'fixed',
      top: 0,
      left: 0,
      zIndex: 50,
    }}>
      <div style={{ padding: '16px 20px', borderBottom: '1px solid #1a1a1a' }}>
        <img src="/logo.png" alt="NovaVoir" style={{ width: '100%', maxWidth: 160, display: 'block' }} />
      </div>

      <nav style={{ flex: 1, minHeight: 0, padding: '12px 0', overflowY: 'auto' }}>
        {navSections
          .filter(section => !section.allowedUsers || !username || section.allowedUsers.includes(username))
          .map(section => ({
            ...section,
            // For swaps-role users, only show the two swap tabs
            items: role === 'swaps'
              ? section.items.filter(item =>
                  item.href === '/dashboard/gg-swaps' ||
                  item.href === '/dashboard/gg-swap-score'
                )
              : section.items,
          }))
          .filter(section => section.items.length > 0)
          .map((section, si, arr) => (
          <div key={si}>
            {section.heading && (() => {
              const color = SECTION_COLORS[section.heading] ?? '#666'
              return (
                <div style={{
                  padding: '14px 20px 6px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}>
                  <div style={{ width: 3, height: 12, borderRadius: 999, background: color, flexShrink: 0 }} />
                  <span style={{
                    color,
                    fontSize: 10,
                    fontWeight: 800,
                    textTransform: 'uppercase',
                    letterSpacing: 1.4,
                  }}>
                    {section.heading}
                  </span>
                </div>
              )
            })()}
            {section.items.map(item => {
              const isActive = item.href === '/dashboard'
                ? pathname === '/dashboard'
                : pathname.startsWith(item.href)

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '10px 20px',
                    color: isActive ? '#FF6B00' : '#888888',
                    background: isActive ? 'rgba(255,107,0,0.08)' : 'transparent',
                    borderLeft: isActive ? '2px solid #FF6B00' : '2px solid transparent',
                    textDecoration: 'none',
                    fontSize: 13,
                    fontWeight: isActive ? 600 : 400,
                    transition: 'all 0.15s',
                  }}
                >
                  {item.icon}
                  {item.label}
                </Link>
              )
            })}
            {si < arr.length - 1 && (
              <div style={{ margin: '8px 20px', borderTop: '1px solid #1a1a1a' }} />
            )}
          </div>
        ))}
      </nav>

      <div style={{ padding: '16px 20px', borderTop: '1px solid #1a1a1a' }}>
        <button
          onClick={handleLogout}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            color: '#888888',
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            fontSize: 13,
            padding: 0,
          }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <polyline points="16 17 21 12 16 7" />
            <line x1="21" y1="12" x2="9" y2="12" />
          </svg>
          Sign Out
        </button>
      </div>
    </aside>
  )
}
