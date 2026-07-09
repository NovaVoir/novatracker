'use client'

import AssignedLinksPage from '@/components/AssignedLinksPage'

export default function GGSwapsPage() {
  return (
    <AssignedLinksPage theme={{
      type: 'swap',
      title: 'GG Swaps',
      subtitle: 'Subscriber exchange partnerships — track performance across all swap deals.',
      color: '#3B82F6',
      headerBg: '#3B82F6',
      icon: (
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M7 16V4m0 0L3 8m4-4l4 4" />
          <path d="M17 8v12m0 0l4-4m-4 4l-4-4" />
        </svg>
      ),
    }} />
  )
}
