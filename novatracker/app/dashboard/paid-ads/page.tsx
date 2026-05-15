'use client'

import { useState, useEffect, useCallback } from 'react'
import { differenceInDays } from 'date-fns'
import PageHeader from '@/components/PageHeader'
import ModelFilter from '@/components/ModelFilter'
import MetricCard from '@/components/MetricCard'
import { MODELS } from '@/lib/supabase'

interface Ad {
  id: string
  campaign_name: string
  platform: string
  model: string
  tracking_link: string
  daily_budget: number
  total_spent: number
  subs_received: number
  start_date: string
  status: 'active' | 'paused' | 'complete'
  created_at: string
}

type View = 'all' | 'fastest' | 'revenue' | 'super'

const PLATFORMS = ['OnlyFinder', 'Reddit Ads', 'Meta Ads', 'Other']

const BLANK = {
  campaign_name: '', platform: PLATFORMS[0], model: MODELS[0],
  tracking_link: '', daily_budget: '', total_spent: '', start_date: '',
}

function adsScore(ad: Ad & { speed: number; revenue: number }, maxCPF: number, maxRev: number): number {
  const cpf = ad.subs_received > 0 ? ad.total_spent / ad.subs_received : ad.total_spent
  const cpfEff = maxCPF > 0 ? (1 - cpf / maxCPF) * 100 : 0
  const revScore = maxRev > 0 ? (ad.revenue / maxRev) * 100 : 0
  return (cpfEff + revScore) / 2
}

const PLATFORM_COLORS: Record<string, string> = {
  'OnlyFinder': '#FF6B00',
  'Reddit Ads': '#FF4500',
  'Meta Ads': '#1877F2',
  'Other': '#888888',
}

export default function PaidAdsPage() {
  const [model, setModel] = useState('All Models')
  const [view, setView] = useState<View>('all')
  const [ads, setAds] = useState<Ad[]>([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState(BLANK)
  const [saving, setSaving] = useState(false)
  const [showForm, setShowForm] = useState(false)

  const fetchData = useCallback(async () => {
    setLoading(true)
    const res = await fetch(`/api/ads?model=${encodeURIComponent(model)}`)
    if (res.ok) {
      const d = await res.json()
      setAds(d.data || [])
    }
    setLoading(false)
  }, [model])

  useEffect(() => { fetchData() }, [fetchData])

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      const res = await fetch('/api/ads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          daily_budget: parseFloat(form.daily_budget) || 0,
          total_spent: parseFloat(form.total_spent) || 0,
          subs_received: 0,
          status: 'active',
        }),
      })
      if (res.ok) { setForm(BLANK); setShowForm(false); fetchData() }
    } finally { setSaving(false) }
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this campaign?')) return
    await fetch(`/api/ads?id=${id}`, { method: 'DELETE' })
    fetchData()
  }

  const withCalc = ads.map(ad => {
    const days = Math.max(1, differenceInDays(new Date(), new Date(ad.start_date)))
    const speed = ad.subs_received / days
    const revenue = ad.subs_received * 3.5
    const cpf = ad.subs_received > 0 ? ad.total_spent / ad.subs_received : null
    const roi = revenue > 0 && ad.total_spent > 0 ? ((revenue - ad.total_spent) / ad.total_spent * 100) : null
    return { ...ad, speed, revenue, cpf, roi }
  })

  const maxCPF = Math.max(1, ...withCalc.filter(x => x.cpf !== null).map(x => x.cpf as number))
  const maxRev = Math.max(1, ...withCalc.map(x => x.revenue))

  const sorted = view === 'fastest' ? [...withCalc].sort((a, b) => b.speed - a.speed)
    : view === 'revenue' ? [...withCalc].sort((a, b) => b.revenue - a.revenue)
    : view === 'super' ? [...withCalc].sort((a, b) => adsScore(b, maxCPF, maxRev) - adsScore(a, maxCPF, maxRev))
    : withCalc

  const totalSpent = ads.reduce((s, x) => s + x.total_spent, 0)
  const totalSubs = ads.reduce((s, x) => s + x.subs_received, 0)
  const avgCPF = totalSubs > 0 ? (totalSpent / totalSubs) : 0
  const totalRevenue = withCalc.reduce((s, x) => s + x.revenue, 0)

  const platformBreakdown = PLATFORMS.map(p => ({
    platform: p,
    total: ads.filter(a => a.platform === p).reduce((s, x) => s + x.subs_received, 0),
  }))
  const bestPlatform = platformBreakdown.sort((a, b) => b.total - a.total)[0]?.platform || '—'

  const views: { key: View; label: string }[] = [
    { key: 'all', label: 'All Data' },
    { key: 'fastest', label: 'Fastest Delivery' },
    { key: 'revenue', label: 'Most Revenue' },
    { key: 'super', label: 'Super Table' },
  ]

  return (
    <div>
      <PageHeader title="Paid Ads" subtitle="Track ad campaigns across all platforms and measure real returns." />
      <ModelFilter selected={model} onChange={setModel} />

      <div style={{ display: 'flex', gap: 16, marginBottom: 24 }}>
        <MetricCard label="Total Ad Spend" value={`$${totalSpent.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} color="#EF4444" />
        <MetricCard label="Total Subs from Ads" value={totalSubs.toLocaleString()} />
        <MetricCard label="Avg CPF" value={avgCPF > 0 ? `$${avgCPF.toFixed(2)}` : '—'} />
        <MetricCard label="Total Revenue from Ads" value={`$${totalRevenue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} color="#22C55E" />
        <MetricCard label="Best Platform" value={bestPlatform} color="#FF6B00" />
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
          + Add Campaign
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleAdd} style={{ background: '#111', border: '1px solid #222', borderRadius: 12, padding: 24, marginBottom: 20 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 12 }}>
            {[
              { key: 'campaign_name', label: 'Campaign Name', type: 'text' },
              { key: 'tracking_link', label: 'Tracking Link', type: 'text' },
              { key: 'daily_budget', label: 'Daily Budget ($)', type: 'number' },
              { key: 'total_spent', label: 'Total Spent ($)', type: 'number' },
              { key: 'start_date', label: 'Start Date', type: 'date' },
            ].map(({ key, label, type }) => (
              <div key={key}>
                <label style={{ display: 'block', color: '#888', fontSize: 11, marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.7 }}>{label}</label>
                <input type={type} required={['campaign_name', 'total_spent'].includes(key)}
                  value={form[key as keyof typeof form]}
                  onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))}
                  style={{ width: '100%', background: '#1a1a1a', border: '1px solid #333', borderRadius: 8, padding: '8px 10px', color: '#fff', fontSize: 13 }}
                />
              </div>
            ))}
            <div>
              <label style={{ display: 'block', color: '#888', fontSize: 11, marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.7 }}>Platform</label>
              <select value={form.platform} onChange={e => setForm(f => ({ ...f, platform: e.target.value }))}
                style={{ width: '100%', background: '#1a1a1a', border: '1px solid #333', borderRadius: 8, padding: '8px 10px', color: '#fff', fontSize: 13 }}>
                {PLATFORMS.map(p => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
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
              {saving ? 'Saving...' : 'Add Campaign'}
            </button>
            <button type="button" onClick={() => setShowForm(false)} style={{ background: '#1a1a1a', color: '#888', border: '1px solid #333', borderRadius: 8, padding: '9px 20px', fontSize: 13, cursor: 'pointer' }}>Cancel</button>
          </div>
        </form>
      )}

      <div style={{ background: '#111', border: '1px solid #222', borderRadius: 12, overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #222' }}>
              {['Campaign', 'Platform', 'Model', 'Spent', 'Subs', 'CPF', 'Revenue', 'ROI', 'Speed', ...(view === 'super' ? ['Score'] : []), 'Actions'].map(h => (
                <th key={h} style={{ padding: '12px 16px', textAlign: 'left', color: '#888', fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.7, fontWeight: 600 }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={12} style={{ padding: 40, textAlign: 'center', color: '#888' }}>Loading...</td></tr>}
            {!loading && sorted.length === 0 && <tr><td colSpan={12} style={{ padding: 40, textAlign: 'center', color: '#888' }}>No campaigns yet.</td></tr>}
            {!loading && sorted.map((ad, i) => {
              const sc = adsScore(ad, maxCPF, maxRev)
              return (
                <tr key={ad.id} style={{ borderBottom: '1px solid #1a1a1a' }}>
                  <td style={{ padding: '12px 16px', color: '#fff', fontSize: 13 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      {view === 'super' && i === 0 && <span style={{ color: '#FFD700' }}>👑</span>}
                      {ad.campaign_name}
                    </div>
                    {ad.tracking_link && <div style={{ color: '#555', fontSize: 11, marginTop: 2 }}>{ad.tracking_link}</div>}
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    <span style={{ background: `${PLATFORM_COLORS[ad.platform] || '#888'}22`, color: PLATFORM_COLORS[ad.platform] || '#888', borderRadius: 999, padding: '3px 10px', fontSize: 12 }}>{ad.platform}</span>
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    <span style={{ background: '#1a1a1a', color: '#FF6B00', borderRadius: 999, padding: '3px 10px', fontSize: 12 }}>{ad.model}</span>
                  </td>
                  <td style={{ padding: '12px 16px', color: '#EF4444', fontSize: 13, fontWeight: 600 }}>${ad.total_spent.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                  <td style={{ padding: '12px 16px', color: '#fff', fontSize: 13 }}>{ad.subs_received}</td>
                  <td style={{ padding: '12px 16px', color: '#fff', fontSize: 13 }}>{ad.cpf !== null ? `$${ad.cpf.toFixed(2)}` : '—'}</td>
                  <td style={{ padding: '12px 16px', color: view === 'revenue' ? '#FF6B00' : '#fff', fontSize: 13, fontWeight: view === 'revenue' ? 600 : 400 }}>
                    ${ad.revenue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td style={{ padding: '12px 16px', color: (ad.roi ?? 0) >= 0 ? '#22C55E' : '#EF4444', fontSize: 13, fontWeight: 600 }}>
                    {ad.roi !== null ? `${ad.roi >= 0 ? '+' : ''}${ad.roi.toFixed(1)}%` : '—'}
                  </td>
                  <td style={{ padding: '12px 16px', color: view === 'fastest' ? '#FF6B00' : '#fff', fontSize: 13, fontWeight: view === 'fastest' ? 600 : 400 }}>{ad.speed.toFixed(1)}/day</td>
                  {view === 'super' && (
                    <td style={{ padding: '12px 16px' }}>
                      <span style={{ background: '#FF6B00', color: '#fff', borderRadius: 999, padding: '3px 10px', fontSize: 12, fontWeight: 600 }}>{sc.toFixed(0)}</span>
                    </td>
                  )}
                  <td style={{ padding: '12px 16px' }}>
                    <button onClick={() => handleDelete(ad.id)} style={{ background: 'rgba(239,68,68,0.15)', color: '#EF4444', border: 'none', borderRadius: 6, padding: '4px 10px', cursor: 'pointer', fontSize: 12 }}>Delete</button>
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
