'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

const SECTION_COLORS: Record<string, string> = {
  'Finance Hub':       '#22C55E',
  'Management Hub':    '#06B6D4',
  'Marketing Hub':     '#C13584',
  'Chatter Resources': '#EC4899',
  'GG Swaps':          '#FF6B00',
  'Paid GGs':          '#FF6B00',
  'Paid Ads':          '#FF6B00',
  'Internal Swaps':    '#FF6B00',
  'Tracking':          '#FF6B00',
  'GG Selling':        '#EAB308',
  'Admin':             '#A855F7',
  'Data':              '#3B82F6',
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
      {
        href: '/dashboard/staff-overview',
        label: 'My Overview',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M18 20V10" /><path d="M12 20V4" /><path d="M6 20v-6" />
          </svg>
        ),
      },
    ],
  },
  {
    heading: 'Admin',
    allowedUsers: ['hamish', 'Archie', 'Danelle', 'Bev', 'Neil', 'Andrea'],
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
      {
        href: '/dashboard/recruitment',
        label: 'Recruitment',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 11l19-9-9 19-2-8-8-2z" />
          </svg>
        ),
      },
    ],
  },
  {
    heading: 'Finance Hub',
    allowedUsers: ['hamish', 'Archie', 'Danelle', 'Andrea'],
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
      {
        href: '/dashboard/staff-profitability',
        label: 'Staff Profitability',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#22C55E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
            <polyline points="16 7 22 7 22 13" />
          </svg>
        ),
      },
      {
        href: '/dashboard/salary-tracker',
        label: 'Salary Tracker',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#22C55E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 11l3 3L22 4" />
            <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
          </svg>
        ),
      },
    ],
  },
  {
    heading: 'Management Hub',
    items: [
      {
        href: '/dashboard/models',
        label: 'Models',
        adminOnly: true,
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="9" cy="7" r="4" />
            <path d="M3 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2" />
            <circle cx="19" cy="7" r="2" />
            <path d="M23 21v-1a2 2 0 0 0-2-2h-2" />
          </svg>
        ),
      },
      {
        href: '/dashboard/onlyfans-onboarding',
        label: 'OnlyFans Onboarding',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <polyline points="16 11 18 13 22 9" />
          </svg>
        ),
      },
      {
        href: '/dashboard/fansly-onboarding',
        label: 'Fansly Onboarding',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <line x1="12" y1="8" x2="21" y2="8" />
            <line x1="12" y1="12" x2="21" y2="12" />
            <line x1="12" y1="16" x2="21" y2="16" />
          </svg>
        ),
      },
      {
        href: '/dashboard/content-planner',
        label: 'Weekly Content Planner',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
            <line x1="16" y1="2" x2="16" y2="6" />
            <line x1="8" y1="2" x2="8" y2="6" />
            <line x1="3" y1="10" x2="21" y2="10" />
          </svg>
        ),
      },
      {
        href: '/dashboard/chatter-performance',
        label: 'Chatter Performance',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
        ),
      },
      {
        href: '/dashboard/message-stats',
        label: 'Message Stats',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 3h18v13H3z" /><path d="M8 21h8" /><path d="M12 17v4" />
            <path d="M7 8h10M7 12h6" />
          </svg>
        ),
      },
      {
        href: '/dashboard/mass-messages',
        label: 'Mass Messages',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.93 12a19.8 19.8 0 0 1-3.07-8.67A2 2 0 0 1 3.93 1h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 8.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
            <path d="M15 7h6M15 11h4" />
          </svg>
        ),
      },
      {
        href: '/dashboard/danelle-kpi',
        label: 'Danelle KPI',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 11l3 3L22 4" />
            <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
          </svg>
        ),
      },
      {
        href: '/dashboard/onlyfans-launch-hub',
        label: 'OnlyFans Launch Hub',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
          </svg>
        ),
      },
      {
        href: '/dashboard/fansly-launch-hub',
        label: 'Fansly Launch Hub',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
          </svg>
        ),
      },
      {
        href: '/dashboard/sub-tracking',
        label: 'Sub Tracking',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
            <polyline points="16 7 22 7 22 13" />
          </svg>
        ),
      },
    ],
  },
  {
    heading: 'Marketing Hub',
    allowedUsers: ['hamish', 'Archie', 'Danelle', 'Andrea', 'Colleen'],
    items: [
      {
        href: '/dashboard/marketing-hub/account-tracking',
        label: 'Account Tracking',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="3" width="18" height="18" rx="2" />
            <path d="M3 9h18" />
            <path d="M9 21V9" />
          </svg>
        ),
      },
    ],
  },
  {
    heading: 'Chatter Resources',
    items: [
      {
        href: '/dashboard/chatter-resources',
        label: 'Client Info Doc',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
          </svg>
        ),
      },
    ],
  },
  {
    heading: 'GG Swaps',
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
        href: '/dashboard/gg-deals',
        label: 'Swap Deals',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
          </svg>
        ),
      },
    ],
  },
  {
    heading: 'Paid GGs',
    items: [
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
    ],
  },
  {
    heading: 'Paid Ads',
    items: [
      {
        href: '/dashboard/paid-ads',
        label: 'Paid Ads',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
          </svg>
        ),
      },
    ],
  },
  {
    heading: 'Internal Swaps',
    items: [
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
      {
        href: '/dashboard/swap-performance',
        label: 'Swap Performance',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="18" y1="20" x2="18" y2="10" />
            <line x1="12" y1="20" x2="12" y2="4" />
            <line x1="6" y1="20" x2="6" y2="14" />
          </svg>
        ),
      },
      {
        href: '/dashboard/swap-team/onlyfans/1',
        label: 'OF Team 1',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#00AFF0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
        ),
      },
      {
        href: '/dashboard/swap-team/onlyfans/2',
        label: 'OF Team 2',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#00AFF0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
        ),
      },
      {
        href: '/dashboard/swap-team/onlyfans/3',
        label: 'OF Team 3',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#00AFF0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
        ),
      },
      {
        href: '/dashboard/swap-team/fansly/1',
        label: 'Fansly Team 1',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#FF69B4" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
        ),
      },
      {
        href: '/dashboard/swap-team/fansly/2',
        label: 'Fansly Team 2',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#FF69B4" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
        ),
      },
      {
        href: '/dashboard/swap-team/fansly/3',
        label: 'Fansly Team 3',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#FF69B4" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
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
    heading: 'Tracking',
    items: [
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
      .then(r => {
        if (r.status === 401) {
          router.replace('/login')
          return null
        }
        return r.json()
      })
      .then(d => {
        if (!d) return
        setUsername(d.user?.username ?? null)
        const userRole = d.user?.role ?? 'admin'
        setRole(userRole)
        if (userRole === 'swaps' && pathname === '/dashboard') {
          router.replace('/dashboard/gg-swaps')
        }
        if (userRole === 'manager') {
          const MANAGER_ALLOWED = [
            '/dashboard/chatter-resources',
            '/dashboard/staff-pay',
            '/dashboard/staff-profitability',
            '/dashboard/fansly-onboarding',
            '/dashboard/fansly-launch-hub',
          ]
          if (!MANAGER_ALLOWED.some(p => pathname.startsWith(p))) {
            router.replace('/dashboard/staff-pay')
          }
        }
        if (userRole === 'marketing' && !pathname.startsWith('/dashboard/marketing-hub/account-tracking')) {
          router.replace('/dashboard/marketing-hub/account-tracking')
        }
        if (userRole === 'chatter' &&
            !pathname.startsWith('/dashboard/chatter-performance') &&
            !pathname.startsWith('/dashboard/fansly-onboarding') &&
            !pathname.startsWith('/dashboard/chatter-resources')) {
          router.replace('/dashboard/chatter-performance')
        }
      })
      .catch(() => {})
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname])

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' })
    router.push('/login')
    router.refresh()
  }

  return (
    <aside style={{
      width: 220,
      height: '100vh',
      background: '#000000',
      borderRight: '1px solid #111',
      display: 'flex',
      flexDirection: 'column',
      position: 'fixed',
      top: 0,
      left: 0,
      zIndex: 50,
    }}>
      <div style={{ padding: '16px 20px', borderBottom: '1px solid #111' }}>
        <img src="/logo.png" alt="NovaVoir" style={{ width: '100%', maxWidth: 160, display: 'block' }} />
      </div>

      <nav style={{ flex: 1, minHeight: 0, padding: '12px 0', overflowY: 'auto' }}>
        {navSections
          .filter(section => !section.allowedUsers || !username || section.allowedUsers.includes(username))
          .map(section => ({
            ...section,
            items: role === 'chatter'
              ? section.items.filter(item =>
                  item.href === '/dashboard/chatter-performance' ||
                  item.href === '/dashboard/message-stats' ||
                  item.href === '/dashboard/staff-profitability' ||
                  item.href === '/dashboard/fansly-onboarding' ||
                  item.href === '/dashboard/chatter-resources'
                )
              : role === 'swaps'
              ? section.items.filter(item =>
                  item.href === '/dashboard/gg-swaps' ||
                  item.href === '/dashboard/gg-swap-score' ||
                  item.href === '/dashboard/recruitment' ||
                  item.href === '/dashboard/gg-deals'
                )
              : role === 'marketing'
              ? section.items.filter(item =>
                  item.href === '/dashboard/marketing-hub/account-tracking'
                )
              : role === 'manager'
              ? section.items.filter(item =>
                  item.href === '/dashboard/chatter-resources' ||
                  item.href === '/dashboard/staff-pay' ||
                  item.href === '/dashboard/staff-profitability' ||
                  item.href === '/dashboard/fansly-onboarding' ||
                  item.href === '/dashboard/fansly-launch-hub'
                )
              : section.items.filter(item => !(item as { adminOnly?: boolean }).adminOnly || role !== 'swaps'),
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
              <div style={{ margin: '8px 20px', borderTop: '1px solid #111' }} />
            )}
          </div>
        ))}
      </nav>

      <div style={{ padding: '16px 20px', borderTop: '1px solid #111' }}>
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
