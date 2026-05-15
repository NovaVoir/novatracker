'use client'

import { MODELS } from '@/lib/supabase'

interface ModelFilterProps {
  selected: string
  onChange: (model: string) => void
}

export default function ModelFilter({ selected, onChange }: ModelFilterProps) {
  const all = ['All Models', ...MODELS]

  return (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 28 }}>
      {all.map(m => (
        <button
          key={m}
          onClick={() => onChange(m)}
          style={{
            padding: '7px 16px',
            borderRadius: 999,
            border: 'none',
            cursor: 'pointer',
            fontSize: 13,
            fontWeight: 500,
            background: selected === m ? '#FF6B00' : '#222222',
            color: selected === m ? '#ffffff' : '#888888',
            transition: 'opacity 0.15s',
          }}
          onMouseEnter={e => { if (selected !== m) (e.target as HTMLElement).style.opacity = '0.85' }}
          onMouseLeave={e => { (e.target as HTMLElement).style.opacity = '1' }}
        >
          {m}
        </button>
      ))}
    </div>
  )
}
