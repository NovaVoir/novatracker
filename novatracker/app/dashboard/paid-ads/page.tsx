'use client'

import AssignedLinksPage from '@/components/AssignedLinksPage'

export default function PaidAdsPage() {
  return (
    <AssignedLinksPage theme={{
      type: 'ads',
      title: 'Paid Ads',
      subtitle: 'Paid advertising campaigns — analyse spend efficiency and subscriber acquisition cost.',
      color: '#22C55E',
      headerBg: '#22C55E',
      icon: (
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
        </svg>
      ),
    }} />
  )
}
