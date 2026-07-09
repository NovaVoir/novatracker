'use client'

import AssignedLinksPage from '@/components/AssignedLinksPage'

export default function PaidGGsPage() {
  return (
    <AssignedLinksPage theme={{
      type: 'paidgg',
      title: 'Paid GGs',
      subtitle: 'Paid shoutout partnerships — track spend, subs, and return on every deal.',
      color: '#FF6B00',
      headerBg: '#FF6B00',
      icon: (
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <path d="M12 6v6l4 2" />
        </svg>
      ),
    }} />
  )
}
