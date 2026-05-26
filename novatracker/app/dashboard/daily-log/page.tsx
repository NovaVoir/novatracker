'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRefreshKey } from '@/contexts/RefreshContext'
import { format } from 'date-fns'
import PageHeader from '@/components/PageHeader'
import ModelFilter from '@/components/ModelFilter'
import { MODELS } from '@/lib/supabase'

interface LogEntry {
  id: string
  date: string
  model: string
  tracking_link: string
  link_type: 'GG Swap' | 'Paid GG' | 'Paid Ad'
  partner_name: string
  subs: number
  revenue: number
  notes: string
}

interface TrackingLink {
  tracking_link: string
  type: 'GG Swap' | 'Paid GG' | 'Paid Ad'
  partner_name: string
}

const today = format(new Date(), 'yyyy-MM-dd')

const TYPE_COLORS: Record<string, string> = {
  'GG Swap': '#3B82F6',
  'Paid GG': '#8B5CF6',
  'Paid Ad': '#FF6B00',
}

export default function DailyLogPage() {
  const refreshKey = useRefreshKey()
  const [model, setModel] = useState('All Models')
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [trackingLinks, setTrackingLinks] = useState<TrackingLink[]>([])
  const [form, setForm] = useState({
    date: today,
    model: MODELS[0],
    tracking_link: '',
    subs: '',
    revenue: '',
    notes: '',
  })
  const [saving, setSaving] = useState(false)

  const fetchLogs = useCallback(async () => {
    setLoading(true)
    const res = await fetch(`/api/daily-logs?model=${encodeURIComponent(model)}`)
    if (res.ok) {
      const d = await res.json()
      setLogs(d.data || [])
    }
    setLoading(false)
  }, [model])

  async function fetchTrackingLinks(m: string) {
    if (!m || m === 'All Models') {
      setTrackingLinks([])
      return
    }
    const [sw, pg, ad] = await Promise.all([
      fetch(`/api/swaps?model=${encodeURIComponent(m)}`),
      fetch(`/api/paidgg?model=${encodeURIComponent(m)}`),
      fetch(`/api/ads?model=${encodeURIComponent(m)}`),
    ])
    const links: TrackingLink[] = []
    if (sw.ok) {
      const d = await sw.json()
      for (const s of d.data || []) {
        if (s.tracking_link) links.push({ tracking_link: s.tracking_link, type: 'GG Swap', partner_name: s.partner_name })
      }
    }
    if (pg.ok) {
      const d = await pg.json()
      for (const s of d.data || []) {
        if (s.tracking_link) links.push({ tracking_link: s.tracking_link, type: 'Paid GG', partner_name: s.provider_name })
      }
    }
    if (ad.ok) {
      const d = await ad.json()
      for (const s of d.data || []) {
        if (s.tracking_link) links.push({ tracking_link: s.tracking_link, type: 'Paid Ad', partner_name: s.campaign_name })
      }
    }
    setTrackingLinks(links)
    if (links.length > 0) {
      setForm(f => ({ ...f, tracking_link: links[0].tracking_link }))
    }
  }

  useEffect(() => { fetchLogs() }, [fetchLogs, refreshKey])

  useEffect(() => {
    fetchTrackingLinks(form.model)
  }, [form.model])

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    const link = trackingLinks.find(l => l.tracking_link === form.tracking_link)
    try {
      const res = await fetch('/api/daily-logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: form.date,
          model: form.model,
          tracking_link: form.tracking_link,
          link_type: link?.type || 'GG Swap',
          partner_name: link?.partner_name || '',
          subs: parseInt(form.subs) || 0,
          revenue: parseFloat(form.revenue) || 0,
          notes: form.notes,
        }),
      })
      if (res.ok) {
        setForm(f => ({ ...f, subs: '', revenue: '', notes: '' }))
        fetchLogs()
      }
    } finally { setSaving(false) }
  }

  return (
    <div>
      <PageHeader title="Daily Log" subtitle="Log daily sub and revenue numbers against every tracking link." />
      <ModelFilter selected={model} onChange={setModel} />

      {/* Form */}
      <div style={{ background: '#111', border: '1px solid #222', borderRadius: 12, padding: 24, marginBottom: 24 }}>
        <h3 style={{ color: '#fff', fontSize: 15, fontWeight: 600, margin: '0 0 16px' }}>Add Daily Entry</h3>
        <form onSubmit={handleSave}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 12 }}>
            <div>
              <label style={{ display: 'block', color: '#888', fontSize: 11, marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.7 }}>Date</label>
              <input type="date" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))}
                style={{ width: '100%', background: '#1a1a1a', border: '1px solid #333', borderRadius: 8, padding: '8px 10px', color: '#fff', fontSize: 13 }} />
            </div>
            <div>
              <label style={{ display: 'block', color: '#888', fontSize: 11, marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.7 }}>Model</label>
              <select value={form.model} onChange={e => setForm(f => ({ ...f, model: e.target.value }))}
                style={{ width: '100%', background: '#1a1a1a', border: '1px solid #333', borderRadius: 8, padding: '8px 10px', color: '#fff', fontSize: 13 }}>
                {MODELS.map(m => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
            <div>
              <label style={{ display: 'block', color: '#888', fontSize: 11, marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.7 }}>Tracking Link</label>
              <select value={form.tracking_link} onChange={e => setForm(f => ({ ...f, tracking_link: e.target.value }))}
                style={{ width: '100%', background: '#1a1a1a', border: '1px solid #333', borderRadius: 8, padding: '8px 10px', color: '#fff', fontSize: 13 }}>
                <option value="">Select link...</option>
                {trackingLinks.map(l => (
                  <option key={l.tracking_link} value={l.tracking_link}>
                    [{l.type}] {l.partner_name} — {l.tracking_link}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label style={{ display: 'block', color: '#888', fontSize: 11, marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.7 }}>New Subs Today</label>
              <input type="number" value={form.subs} onChange={e => setForm(f => ({ ...f, subs: e.target.value }))} placeholder="0"
                style={{ width: '100%', background: '#1a1a1a', border: '1px solid #333', borderRadius: 8, padding: '8px 10px', color: '#fff', fontSize: 13 }} />
            </div>
            <div>
              <label style={{ display: 'block', color: '#888', fontSize: 11, marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.7 }}>Revenue Today ($)</label>
              <input type="number" step="0.01" value={form.revenue} onChange={e => setForm(f => ({ ...f, revenue: e.target.value }))} placeholder="0.00"
                style={{ width: '100%', background: '#1a1a1a', border: '1px solid #333', borderRadius: 8, padding: '8px 10px', color: '#fff', fontSize: 13 }} />
            </div>
            <div>
              <label style={{ display: 'block', color: '#888', fontSize: 11, marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.7 }}>Notes</label>
              <input type="text" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="Optional..."
                style={{ width: '100%', background: '#1a1a1a', border: '1px solid #333', borderRadius: 8, padding: '8px 10px', color: '#fff', fontSize: 13 }} />
            </div>
          </div>
          <button type="submit" disabled={saving} style={{
            background: '#FF6B00', color: '#fff', border: 'none', borderRadius: 8,
            padding: '9px 24px', fontSize: 13, fontWeight: 600, cursor: 'pointer',
          }}>
            {saving ? 'Saving...' : 'Save Entry'}
          </button>
        </form>
      </div>

      {/* Table */}
      <div style={{ background: '#111', border: '1px solid #222', borderRadius: 12, overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #222' }}>
              {['Date', 'Link', 'Type', 'Partner', 'Model', 'Subs', 'Revenue', 'Notes'].map(h => (
                <th key={h} style={{ padding: '12px 16px', textAlign: 'left', color: '#888', fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.7, fontWeight: 600 }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={8} style={{ padding: 40, textAlign: 'center', color: '#888' }}>Loading...</td></tr>}
            {!loading && logs.length === 0 && <tr><td colSpan={8} style={{ padding: 40, textAlign: 'center', color: '#888' }}>No log entries yet.</td></tr>}
            {!loading && logs.map(log => (
              <tr key={log.id} style={{ borderBottom: '1px solid #1a1a1a' }}>
                <td style={{ padding: '12px 16px', color: '#fff', fontSize: 13 }}>
                  {format(new Date(log.date + 'T00:00:00'), 'MMM d, yyyy')}
                </td>
                <td style={{ padding: '12px 16px', color: '#888', fontSize: 12, maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {log.tracking_link}
                </td>
                <td style={{ padding: '12px 16px' }}>
                  <span style={{
                    background: `${TYPE_COLORS[log.link_type] || '#888'}22`,
                    color: TYPE_COLORS[log.link_type] || '#888',
                    borderRadius: 999, padding: '3px 10px', fontSize: 12,
                  }}>{log.link_type}</span>
                </td>
                <td style={{ padding: '12px 16px', color: '#fff', fontSize: 13 }}>{log.partner_name}</td>
                <td style={{ padding: '12px 16px' }}>
                  <span style={{ background: '#1a1a1a', color: '#FF6B00', borderRadius: 999, padding: '3px 10px', fontSize: 12 }}>{log.model}</span>
                </td>
                <td style={{ padding: '12px 16px', color: '#fff', fontSize: 13, fontWeight: 600 }}>{log.subs}</td>
                <td style={{ padding: '12px 16px', color: '#22C55E', fontSize: 13, fontWeight: 600 }}>
                  ${log.revenue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </td>
                <td style={{ padding: '12px 16px', color: '#888', fontSize: 13 }}>{log.notes}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
