'use client'

import { useState, useEffect, useCallback } from 'react'
import { differenceInDays } from 'date-fns'
import PageHeader from '@/components/PageHeader'
import ModelFilter from '@/components/ModelFilter'
import MetricCard from '@/components/MetricCard'
import { MODELS } from '@/lib/supabase'

interface PaidGG {
  id: string
  provider_name: string
  model: string
  tracking_link: string
  amount_spent: number
  subs_promised: number
  subs_received: number
  start_date: string
  page_size: number
  status: 'active' | 'paused' | 'complete'
  created_at: string
}

type View = 'all' | 'fastest' | 'revenue' | 'super'

const BLANK = {
  provider_name: '', model: MODELS[0], tracking_link: '',
  amount_spent: '', subs_promised: '', start_date: '', page_size: '',
}

function ProgressBar({ value, max, color }: { value: number; max: number; color: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0
  return (
    <div style={{ background: '#1a1a1a', borderRadius: 99, height: 6, width: '100%', overflow: 'hidden' }}>
      <div style={{ width: `${pct}%`, height: '100%', background: color, borderRadius: 99 }} />
    </div>
  )
}

function pggScore(item: PaidGG & { speed: number; revenue: number }, maxCPF: number, maxRev: number): number {
  const cpf = item.subs_received > 0 ? item.amount_spent / item.subs_received : item.amount_spent
  const cpfEff = maxCPF > 0 ? (1 - cpf / maxCPF) * 100 : 0
  const revScore = maxRev > 0 ? (item.revenue / maxRev) * 100 : 0
  return (cpfEff + revScore) / 2
}

export default function PaidGGsPage() {
  const [model, setModel] = useState('All Models')
  const [view, setView] = useState<View>('all')
  const [items, setItems] = useState<PaidGG[]>([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState(BLANK)
  const [saving, setSaving] = useState(false)
  const [showForm, setShowForm] = useState(false)

  const fetchData = useCallback(async () => {
    setLoading(true)
    const res = await fetch(`/api/paidgg?model=${encodeURIComponent(model)}`)
    if (res.ok) {
      const d = await res.json()
      setItems(d.data || [])
    }
    setLoading(false)
  }, [model])

  useEffect(() => { fetchData() }, [fetchData])

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      const res = await fetch('/api/paidgg', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          amount_spent: parseFloat(form.amount_spent) || 0,
          subs_promised: parseInt(form.subs_promised) || 0,
          subs_received: 0,
          page_size: parseInt(form.page_size) || null,
          status: 'active',
        }),
      })
      if (res.ok) { setForm(BLANK); setShowForm(false); fetchData() }
    } finally { setSaving(false) }
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this entry?')) return
    await fetch(`/api/paidgg?id=${id}`, { method: 'DELETE' })
    fetchData()
  }

  const withCalc = items.map(item => {
    const days = Math.max(1, differenceInDays(new Date(), new Date(item.start_date)))
    const speed = item.subs_received / days
    const revenue = item.subs_received * 3.5
    const cpf = item.subs_received > 0 ? item.amount_spent / item.subs_received : null
    const roi = revenue > 0 && item.amount_spent > 0 ? ((revenue - item.amount_spent) / item.amount_spent * 100) : null
    return { ...item, speed, revenue, cpf, roi }
  })

  const maxCPF = Math.max(1, ...withCalc.filter(x => x.cpf !== null).map(x => x.cpf as number))
  const maxRev = Math.max(1, ...withCalc.map(x => x.revenue))

  const sorted = view === 'fastest'
    ? [...withCalc].sort((a, b) => b.speed - a.speed)
    : view === 'revenue' ? [...withCalc].sort((a, b) => b.revenue - a.revenue)
    : view === 'super' ? [...withCalc].sort((a, b) => pggScore(b, maxCPF, maxRev) - pggScore(a, maxCPF, maxRev))
    : withCalc

  const totalSpent = items.reduce((s, x) => s + x.amount_spent, 0)
  const totalSubs = items.reduce((s, x) => s + x.subs_received, 0)
  const avgCPF = totalSubs > 0 ? (totalSpent / totalSubs) : 0
  const totalRevenue = withCalc.reduce((s, x) => s + x.revenue, 0)
  const overallROI = totalSpent > 0 ? ((totalRevenue - totalSpent) / totalSpent * 100) : 0

  const views: { key: View; label: string }[] = [
    { key: 'all', label: 'All Data' },
    { key: 'fastest', label: 'Fastest Delivery' },
    { key: 'revenue', label: 'Most Revenue' },
    { key: 'super', label: 'Super Table' },
  ]

  return (
    <div>
      <PageHeader title="Paid GGs" subtitle="Monitor paid promotion performance, CPF and return on investment." />
      <ModelFilter selected={model} onChange={setModel} />

      <div style={{ display: 'flex', gap: 16, marginBottom: 24 }}>
        <MetricCard label="Total Spent" value={`$${totalSpent.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} color="#EF4444" />
        <MetricCard label="Total Subs" value={totalSubs.toLocaleString()} />
        <MetricCard label="Avg CPF" value={avgCPF > 0 ? `$${avgCPF.toFixed(2)}` : '—'} />
        <MetricCard label="Total Revenue" value={`$${totalRevenue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} color="#22C55E" />
        <MetricCard label="Overall ROI" value={`${overallROI >= 0 ? '+' : ''}${overallROI.toFixed(1)}%`} color={overallROI >= 0 ? '#22C55E' : '#EF4444'} />
      </div>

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
          + Add Paid GG
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleAdd} style={{ background: '#111', border: '1px solid #222', borderRadius: 12, padding: 24, marginBottom: 20 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 12 }}>
            {[
              { key: 'provider_name', label: 'Provider Name', type: 'text' },
              { key: 'tracking_link', label: 'Tracking Link', type: 'text' },
              { key: 'amount_spent', label: 'Amount Spent ($)', type: 'number' },
              { key: 'subs_promised', label: 'Subs Promised', type: 'number' },
              { key: 'start_date', label: 'Start Date', type: 'date' },
              { key: 'page_size', label: 'Page Size', type: 'number' },
            ].map(({ key, label, type }) => (
              <div key={key}>
                <label style={{ display: 'block', color: '#888', fontSize: 11, marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.7 }}>{label}</label>
                <input type={type} required={['provider_name', 'amount_spent'].includes(key)}
                  value={form[key as keyof typeof form]}
                  onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))}
                  style={{ width: '100%', background: '#1a1a1a', border: '1px solid #333', borderRadius: 8, padding: '8px 10px', color: '#fff', fontSize: 13 }}
                />
              </div>
            ))}
            <div>
              <label style={{ display: 'block', color: '#888', fontSize: 11, marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.7 }}>Model</label>
              <select value={form.model} onChange={e => setForm(f => ({ ...f, model: e.target.value }))}
                style={{ width: '100%', background: '#1a1a1a', border: '1px solid #333', borderRadius: 8, padding: '8px 10px', color: '#fff', fontSize: 13 }}>
                {MODELS.map(m => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="submit" disabled={saving} style={{ background: '#FF6B00', color: '#fff', border: 'none', borderRadius: 8, padding: '9px 20px', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
              {saving ? 'Saving...' : 'Add Paid GG'}
            </button>
            <button type="button" onClick={() => setShowForm(false)} style={{ background: '#1a1a1a', color: '#888', border: '1px solid #333', borderRadius: 8, padding: '9px 20px', fontSize: 13, cursor: 'pointer' }}>
              Cancel
            </button>
          </div>
        </form>
      )}

      <div style={{ background: '#111', border: '1px solid #222', borderRadius: 12, overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #222' }}>
              {['Provider', 'Model', 'Spent', 'Subs', 'CPF', 'Revenue', 'ROI', 'Speed', ...(view === 'super' ? ['Score'] : []), 'Status', 'Actions'].map(h => (
                <th key={h} style={{ padding: '12px 16px', textAlign: 'left', color: '#888', fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.7, fontWeight: 600 }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={12} style={{ padding: 40, textAlign: 'center', color: '#888' }}>Loading...</td></tr>}
            {!loading && sorted.length === 0 && <tr><td colSpan={12} style={{ padding: 40, textAlign: 'center', color: '#888' }}>No entries yet.</td></tr>}
            {!loading && sorted.map((item, i) => {
              const sc = pggScore(item, maxCPF, maxRev)
              return (
                <tr key={item.id} style={{ borderBottom: '1px solid #1a1a1a' }}>
                  <td style={{ padding: '12px 16px', color: '#fff', fontSize: 13 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      {view === 'super' && i === 0 && <span style={{ color: '#FFD700' }}>👑</span>}
                      {item.provider_name}
                    </div>
                    {item.tracking_link && <div style={{ color: '#555', fontSize: 11, marginTop: 2 }}>{item.tracking_link}</div>}
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    <span style={{ background: '#1a1a1a', color: '#FF6B00', borderRadius: 999, padding: '3px 10px', fontSize: 12 }}>{item.model}</span>
                  </td>
                  <td style={{ padding: '12px 16px', color: '#EF4444', fontSize: 13, fontWeight: 600 }}>
                    ${item.amount_spent.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td style={{ padding: '12px 16px', minWidth: 140 }}>
                    <div style={{ color: '#fff', fontSize: 13, marginBottom: 4 }}>{item.subs_received} / {item.subs_promised}</div>
                    <ProgressBar value={item.subs_received} max={item.subs_promised} color="#FF6B00" />
                  </td>
                  <td style={{ padding: '12px 16px', color: '#fff', fontSize: 13 }}>
                    {item.cpf !== null ? `$${item.cpf.toFixed(2)}` : '—'}
                  </td>
                  <td style={{ padding: '12px 16px', color: view === 'revenue' ? '#FF6B00' : '#fff', fontSize: 13, fontWeight: view === 'revenue' ? 600 : 400 }}>
                    ${item.revenue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td style={{ padding: '12px 16px', color: (item.roi ?? 0) >= 0 ? '#22C55E' : '#EF4444', fontSize: 13, fontWeight: 600 }}>
                    {item.roi !== null ? `${item.roi >= 0 ? '+' : ''}${item.roi.toFixed(1)}%` : '—'}
                  </td>
                  <td style={{ padding: '12px 16px', color: view === 'fastest' ? '#FF6B00' : '#fff', fontSize: 13, fontWeight: view === 'fastest' ? 600 : 400 }}>
                    {item.speed.toFixed(1)}/day
                  </td>
                  {view === 'super' && (
                    <td style={{ padding: '12px 16px' }}>
                      <span style={{ background: '#FF6B00', color: '#fff', borderRadius: 999, padding: '3px 10px', fontSize: 12, fontWeight: 600 }}>{sc.toFixed(0)}</span>
                    </td>
                  )}
                  <td style={{ padding: '12px 16px' }}>
                    <span style={{
                      background: item.status === 'active' ? 'rgba(34,197,94,0.15)' : 'rgba(255,107,0,0.15)',
                      color: item.status === 'active' ? '#22C55E' : '#FF6B00',
                      borderRadius: 999, padding: '3px 10px', fontSize: 12,
                    }}>{item.status}</span>
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    <button onClick={() => handleDelete(item.id)} style={{ background: 'rgba(239,68,68,0.15)', color: '#EF4444', border: 'none', borderRadius: 6, padding: '4px 10px', cursor: 'pointer', fontSize: 12 }}>Delete</button>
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
