'use client'

import { useState, useEffect, useCallback } from 'react'
import { format, differenceInDays } from 'date-fns'
import PageHeader from '@/components/PageHeader'
import ModelFilter from '@/components/ModelFilter'
import MetricCard from '@/components/MetricCard'
import { MODELS } from '@/lib/supabase'

interface Swap {
  id: string
  partner_name: string
  model: string
  tracking_link: string
  subs_agreed_receive: number
  subs_agreed_deliver: number
  subs_received: number
  subs_delivered: number
  start_date: string
  page_size: number
  status: 'active' | 'paused' | 'complete'
  created_at: string
}

type View = 'all' | 'fastest' | 'revenue' | 'super'

const BLANK = {
  partner_name: '', model: MODELS[0], tracking_link: '',
  subs_agreed_receive: '', subs_agreed_deliver: '', start_date: '', page_size: '',
}

function score(swap: Swap, maxSpeed: number, maxRev: number): number {
  const daysElapsed = Math.max(1, differenceInDays(new Date(), new Date(swap.start_date)))
  const speed = swap.subs_received / daysElapsed
  const rev = swap.subs_received * 3.5
  const speedScore = maxSpeed > 0 ? (speed / maxSpeed) * 100 : 0
  const revScore = maxRev > 0 ? (rev / maxRev) * 100 : 0
  return (speedScore + revScore) / 2
}

function ProgressBar({ value, max, color }: { value: number; max: number; color: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0
  return (
    <div style={{ background: '#1a1a1a', borderRadius: 99, height: 6, width: '100%', overflow: 'hidden' }}>
      <div style={{ width: `${pct}%`, height: '100%', background: color, borderRadius: 99, transition: 'width 0.3s' }} />
    </div>
  )
}

export default function GGSwapsPage() {
  const [model, setModel] = useState('All Models')
  const [view, setView] = useState<View>('all')
  const [swaps, setSwaps] = useState<Swap[]>([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState(BLANK)
  const [saving, setSaving] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [editSubs, setEditSubs] = useState<Record<string, string>>({})

  const fetchSwaps = useCallback(async () => {
    setLoading(true)
    const res = await fetch(`/api/swaps?model=${encodeURIComponent(model)}`)
    if (res.ok) {
      const d = await res.json()
      setSwaps(d.data || [])
    }
    setLoading(false)
  }, [model])

  useEffect(() => { fetchSwaps() }, [fetchSwaps])

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      const res = await fetch('/api/swaps', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          subs_agreed_receive: parseInt(form.subs_agreed_receive) || 0,
          subs_agreed_deliver: parseInt(form.subs_agreed_deliver) || 0,
          subs_received: 0,
          subs_delivered: 0,
          page_size: parseInt(form.page_size) || null,
          status: 'active',
        }),
      })
      if (res.ok) { setForm(BLANK); setShowForm(false); fetchSwaps() }
    } finally { setSaving(false) }
  }

  async function handleUpdateDelivered(swap: Swap) {
    const val = parseInt(editSubs[swap.id] ?? String(swap.subs_received)) || 0
    await fetch('/api/swaps', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: swap.id, subs_received: val }),
    })
    fetchSwaps()
  }

  async function toggleStatus(swap: Swap) {
    const status = swap.status === 'active' ? 'paused' : 'active'
    await fetch('/api/swaps', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: swap.id, status }),
    })
    fetchSwaps()
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this swap?')) return
    await fetch(`/api/swaps?id=${id}`, { method: 'DELETE' })
    fetchSwaps()
  }

  const withSpeed = swaps.map(s => {
    const days = Math.max(1, differenceInDays(new Date(), new Date(s.start_date)))
    return { ...s, speed: s.subs_received / days, revenue: s.subs_received * 3.5 }
  })

  const maxSpeed = Math.max(1, ...withSpeed.map(s => s.speed))
  const maxRev = Math.max(1, ...withSpeed.map(s => s.revenue))

  const sorted = view === 'fastest'
    ? [...withSpeed].sort((a, b) => b.speed - a.speed)
    : view === 'revenue' || view === 'super'
    ? [...withSpeed].sort((a, b) => b.revenue - a.revenue)
    : withSpeed

  const superSorted = view === 'super'
    ? [...sorted].sort((a, b) => score(b, maxSpeed, maxRev) - score(a, maxSpeed, maxRev))
    : sorted

  const totalReceived = swaps.reduce((s, x) => s + x.subs_received, 0)
  const totalRevenue = swaps.reduce((s, x) => s + x.subs_received * 3.5, 0)
  const avgSpeed = withSpeed.length > 0
    ? (withSpeed.reduce((s, x) => s + x.speed, 0) / withSpeed.length).toFixed(1)
    : '0.0'
  const activeCount = swaps.filter(s => s.status === 'active').length

  const views: { key: View; label: string }[] = [
    { key: 'all', label: 'All Data' },
    { key: 'fastest', label: 'Fastest Delivery' },
    { key: 'revenue', label: 'Most Revenue' },
    { key: 'super', label: 'Super Table' },
  ]

  return (
    <div>
      <PageHeader title="GG Swaps" subtitle="Track swap deals, delivery speed and revenue per partner." />
      <ModelFilter selected={model} onChange={setModel} />

      {/* Metric cards */}
      <div style={{ display: 'flex', gap: 16, marginBottom: 24 }}>
        <MetricCard label="Total Subs Received" value={totalReceived.toLocaleString()} />
        <MetricCard label="Total Revenue" value={`$${totalRevenue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} color="#22C55E" />
        <MetricCard label="Avg Delivery Speed" value={`${avgSpeed}/day`} />
        <MetricCard label="Active Swaps" value={activeCount} color="#FF6B00" />
      </div>

      {/* View toggles + Add button */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div style={{ display: 'flex', gap: 0, border: '1px solid #222', borderRadius: 8, overflow: 'hidden' }}>
          {views.map(v => (
            <button key={v.key} onClick={() => setView(v.key)} style={{
              padding: '8px 16px', border: 'none', cursor: 'pointer', fontSize: 13,
              background: view === v.key ? '#FF6B00' : '#111111',
              color: view === v.key ? '#fff' : '#888',
            }}>{v.label}</button>
          ))}
        </div>
        <button onClick={() => setShowForm(v => !v)} style={{
          background: '#FF6B00', color: '#fff', border: 'none', borderRadius: 8,
          padding: '9px 20px', fontSize: 13, fontWeight: 600, cursor: 'pointer',
        }}>
          + Add Swap
        </button>
      </div>

      {/* Add form */}
      {showForm && (
        <form onSubmit={handleAdd} style={{ background: '#111', border: '1px solid #222', borderRadius: 12, padding: 24, marginBottom: 20 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 12 }}>
            {[
              { key: 'partner_name', label: 'Partner Name', type: 'text' },
              { key: 'tracking_link', label: 'Tracking Link', type: 'text' },
              { key: 'subs_agreed_receive', label: 'Subs to Receive', type: 'number' },
              { key: 'subs_agreed_deliver', label: 'Subs to Deliver', type: 'number' },
              { key: 'start_date', label: 'Start Date', type: 'date' },
              { key: 'page_size', label: 'Page Size', type: 'number' },
            ].map(({ key, label, type }) => (
              <div key={key}>
                <label style={{ display: 'block', color: '#888', fontSize: 11, marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.7 }}>{label}</label>
                <input
                  type={type}
                  required={['partner_name', 'tracking_link'].includes(key)}
                  value={form[key as keyof typeof form]}
                  onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))}
                  style={{ width: '100%', background: '#1a1a1a', border: '1px solid #333', borderRadius: 8, padding: '8px 10px', color: '#fff', fontSize: 13 }}
                />
              </div>
            ))}
            <div>
              <label style={{ display: 'block', color: '#888', fontSize: 11, marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.7 }}>Model</label>
              <select
                value={form.model}
                onChange={e => setForm(f => ({ ...f, model: e.target.value }))}
                style={{ width: '100%', background: '#1a1a1a', border: '1px solid #333', borderRadius: 8, padding: '8px 10px', color: '#fff', fontSize: 13 }}
              >
                {MODELS.map(m => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="submit" disabled={saving} style={{
              background: '#FF6B00', color: '#fff', border: 'none', borderRadius: 8,
              padding: '9px 20px', fontSize: 13, fontWeight: 600, cursor: 'pointer',
            }}>
              {saving ? 'Saving...' : 'Add Swap'}
            </button>
            <button type="button" onClick={() => setShowForm(false)} style={{
              background: '#1a1a1a', color: '#888', border: '1px solid #333', borderRadius: 8,
              padding: '9px 20px', fontSize: 13, cursor: 'pointer',
            }}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Table */}
      <div style={{ background: '#111', border: '1px solid #222', borderRadius: 12, overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #222' }}>
              {['Partner', 'Model', 'Subs Received', 'Subs Delivered', 'Balance', 'Revenue', 'Speed', ...(view === 'super' ? ['Score'] : []), 'Status', 'Actions'].map(h => (
                <th key={h} style={{ padding: '12px 16px', textAlign: 'left', color: '#888', fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.7, fontWeight: 600 }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr><td colSpan={10} style={{ padding: 40, textAlign: 'center', color: '#888' }}>Loading...</td></tr>
            )}
            {!loading && superSorted.length === 0 && (
              <tr><td colSpan={10} style={{ padding: 40, textAlign: 'center', color: '#888' }}>No swaps yet. Add your first swap above.</td></tr>
            )}
            {!loading && superSorted.map((swap, i) => {
              const balance = swap.subs_received - swap.subs_delivered
              const sc = score(swap, maxSpeed, maxRev)
              return (
                <tr key={swap.id} style={{ borderBottom: '1px solid #1a1a1a' }}>
                  <td style={{ padding: '12px 16px', color: '#fff', fontSize: 13 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      {view === 'super' && i === 0 && <span style={{ color: '#FFD700', fontSize: 16 }}>👑</span>}
                      {swap.partner_name}
                    </div>
                    {swap.tracking_link && <div style={{ color: '#555', fontSize: 11, marginTop: 2 }}>{swap.tracking_link}</div>}
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    <span style={{ background: '#1a1a1a', color: '#FF6B00', borderRadius: 999, padding: '3px 10px', fontSize: 12 }}>{swap.model}</span>
                  </td>
                  <td style={{ padding: '12px 16px', minWidth: 140 }}>
                    <div style={{ color: '#fff', fontSize: 13, marginBottom: 4 }}>{swap.subs_received} / {swap.subs_agreed_receive}</div>
                    <ProgressBar value={swap.subs_received} max={swap.subs_agreed_receive} color="#FF6B00" />
                  </td>
                  <td style={{ padding: '12px 16px', minWidth: 140 }}>
                    <div style={{ color: '#fff', fontSize: 13, marginBottom: 4 }}>{swap.subs_delivered} / {swap.subs_agreed_deliver}</div>
                    <ProgressBar value={swap.subs_delivered} max={swap.subs_agreed_deliver} color="#3B82F6" />
                  </td>
                  <td style={{ padding: '12px 16px', color: balance >= 0 ? '#22C55E' : '#EF4444', fontSize: 13, fontWeight: 600 }}>
                    {balance >= 0 ? '+' : ''}{balance}
                  </td>
                  <td style={{ padding: '12px 16px', color: '#fff', fontSize: 13 }}>
                    ${swap.revenue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td style={{ padding: '12px 16px', color: view === 'fastest' ? '#FF6B00' : '#fff', fontSize: 13, fontWeight: view === 'fastest' ? 600 : 400 }}>
                    {swap.speed.toFixed(1)}/day
                  </td>
                  {view === 'super' && (
                    <td style={{ padding: '12px 16px' }}>
                      <span style={{ background: '#FF6B00', color: '#fff', borderRadius: 999, padding: '3px 10px', fontSize: 12, fontWeight: 600 }}>
                        {sc.toFixed(0)}
                      </span>
                    </td>
                  )}
                  <td style={{ padding: '12px 16px' }}>
                    <span style={{
                      background: swap.status === 'active' ? 'rgba(34,197,94,0.15)' : swap.status === 'paused' ? 'rgba(255,107,0,0.15)' : 'rgba(136,136,136,0.15)',
                      color: swap.status === 'active' ? '#22C55E' : swap.status === 'paused' ? '#FF6B00' : '#888',
                      borderRadius: 999, padding: '3px 10px', fontSize: 12,
                    }}>
                      {swap.status}
                    </span>
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <input
                        type="number"
                        placeholder={String(swap.subs_received)}
                        value={editSubs[swap.id] ?? ''}
                        onChange={e => setEditSubs(s => ({ ...s, [swap.id]: e.target.value }))}
                        style={{ width: 70, background: '#1a1a1a', border: '1px solid #333', borderRadius: 6, padding: '4px 8px', color: '#fff', fontSize: 12 }}
                      />
                      <button onClick={() => handleUpdateDelivered(swap)} style={{ background: '#222', color: '#888', border: 'none', borderRadius: 6, padding: '4px 8px', cursor: 'pointer', fontSize: 11 }}>Update</button>
                      <button onClick={() => toggleStatus(swap)} style={{ background: '#222', color: '#888', border: 'none', borderRadius: 6, padding: '4px 8px', cursor: 'pointer', fontSize: 11 }}>
                        {swap.status === 'active' ? 'Pause' : 'Resume'}
                      </button>
                      <button onClick={() => handleDelete(swap.id)} style={{ background: 'rgba(239,68,68,0.15)', color: '#EF4444', border: 'none', borderRadius: 6, padding: '4px 8px', cursor: 'pointer', fontSize: 11 }}>Del</button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
