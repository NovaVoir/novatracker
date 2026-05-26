'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRefreshKey } from '@/contexts/RefreshContext'
import { format } from 'date-fns'
import PageHeader from '@/components/PageHeader'
import ModelFilter from '@/components/ModelFilter'

interface MiscEntry {
  id: string
  tracking_link: string
  model: string
  imported_date: string
}

export default function MiscellaneousPage() {
  const refreshKey = useRefreshKey()
  const [model, setModel] = useState('All Models')
  const [entries, setEntries] = useState<MiscEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [assignments, setAssignments] = useState<Record<string, string>>({})
  const [confirming, setConfirming] = useState<string | null>(null)

  const fetchData = useCallback(async () => {
    setLoading(true)
    const res = await fetch(`/api/miscellaneous?model=${encodeURIComponent(model)}`)
    if (res.ok) {
      const d = await res.json()
      setEntries(d.data || [])
    }
    setLoading(false)
  }, [model])

  useEffect(() => { fetchData() }, [fetchData, refreshKey])

  async function handleAssign(entry: MiscEntry) {
    const assign_to = assignments[entry.id]
    if (!assign_to) return
    setConfirming(entry.id)
    try {
      await fetch('/api/miscellaneous', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: entry.id, assign_to }),
      })
      fetchData()
    } finally {
      setConfirming(null)
    }
  }

  return (
    <div>
      <PageHeader title="Miscellaneous" subtitle="Tracking links that could not be automatically categorised. Review and assign them manually." />
      <ModelFilter selected={model} onChange={setModel} />

      <div style={{ background: '#111', border: '1px solid #222', borderRadius: 12, overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #222' }}>
              {['Tracking Link', 'Model', 'Imported', 'Assign To', 'Action'].map(h => (
                <th key={h} style={{ padding: '12px 16px', textAlign: 'left', color: '#888', fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.7, fontWeight: 600 }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr><td colSpan={5} style={{ padding: 40, textAlign: 'center', color: '#888' }}>Loading...</td></tr>
            )}
            {!loading && entries.length === 0 && (
              <tr>
                <td colSpan={5} style={{ padding: 60, textAlign: 'center' }}>
                  <div style={{ color: '#22C55E', fontSize: 16, fontWeight: 600, marginBottom: 8 }}>✓ All links categorised — nice work.</div>
                  <div style={{ color: '#888', fontSize: 14 }}>No uncategorised links remaining.</div>
                </td>
              </tr>
            )}
            {!loading && entries.map(entry => (
              <tr key={entry.id} style={{ borderBottom: '1px solid #1a1a1a' }}>
                <td style={{ padding: '12px 16px', color: '#fff', fontSize: 13, maxWidth: 300, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {entry.tracking_link}
                </td>
                <td style={{ padding: '12px 16px' }}>
                  <span style={{ background: '#1a1a1a', color: '#FF6B00', borderRadius: 999, padding: '3px 10px', fontSize: 12 }}>{entry.model}</span>
                </td>
                <td style={{ padding: '12px 16px', color: '#888', fontSize: 13 }}>
                  {entry.imported_date ? format(new Date(entry.imported_date + 'T00:00:00'), 'MMM d, yyyy') : '—'}
                </td>
                <td style={{ padding: '12px 16px' }}>
                  <select
                    value={assignments[entry.id] || ''}
                    onChange={e => setAssignments(s => ({ ...s, [entry.id]: e.target.value }))}
                    style={{ background: '#1a1a1a', border: '1px solid #333', borderRadius: 6, padding: '7px 10px', color: '#fff', fontSize: 13 }}
                  >
                    <option value="">Select destination...</option>
                    <option value="GG Swap">GG Swap</option>
                    <option value="Paid GG">Paid GG</option>
                    <option value="Paid Ads">Paid Ads</option>
                  </select>
                </td>
                <td style={{ padding: '12px 16px' }}>
                  <button
                    onClick={() => handleAssign(entry)}
                    disabled={!assignments[entry.id] || confirming === entry.id}
                    style={{
                      background: assignments[entry.id] ? '#FF6B00' : '#222',
                      color: assignments[entry.id] ? '#fff' : '#555',
                      border: 'none', borderRadius: 8, padding: '7px 16px', fontSize: 13,
                      cursor: assignments[entry.id] ? 'pointer' : 'not-allowed', fontWeight: 600,
                    }}
                  >
                    {confirming === entry.id ? 'Moving...' : 'Confirm'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
