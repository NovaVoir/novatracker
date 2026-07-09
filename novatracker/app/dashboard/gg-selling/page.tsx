'use client'

import React, { useState, useEffect, useRef } from 'react'
import { useRefreshKey } from '@/contexts/RefreshContext'

// ── Constants ─────────────────────────────────────────────────────────────────
const GOLD    = '#EAB308'
const GREEN   = '#22C55E'
const RED     = '#EF4444'
const BG_PAGE = '#0d0d0d'
const BG_CARD = '#111111'
const BORDER  = '#1a1a1a'

type GGModel = string

const DEAL_AMOUNTS = [100, 150, 200, 250] as const

// Fallback colors if not loaded from DB yet
const DEFAULT_MODEL_COLORS: Record<string, string> = {
  Yasmin:  '#EC4899',
  Sabrina: '#A855F7',
  Olivia:  '#3B82F6',
}

// ── Types ─────────────────────────────────────────────────────────────────────
interface Deal {
  id: number
  model: GGModel
  client_name: string
  package_price: number
  deal_amount: number
  subs_delivered: number
  sale_date: string | null
  start_date: string | null
  end_date: string | null
  notes: string
  status: 'active' | 'completed'
  created_at: string
}

const EMPTY_FORM = {
  model: '' as GGModel,
  client_name: '',
  package_price: '',
  deal_amount: 100 as typeof DEAL_AMOUNTS[number],
  subs_delivered: '0',
  sale_date: new Date().toISOString().slice(0, 10),
  start_date: '',
  end_date: '',
  notes: '',
}

function fmt(n: number) {
  return n.toLocaleString('en-GB', { minimumFractionDigits: 0, maximumFractionDigits: 0 })
}

function fmtMoney(n: number) {
  return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function fmtDate(d: string | null) {
  if (!d) return '—'
  // Normalise to YYYY-MM-DD to avoid timezone shifts
  const dateStr = d.slice(0, 10)
  const dt = new Date(dateStr + 'T00:00:00')
  if (isNaN(dt.getTime())) return '—'
  return `${dt.getDate()} ${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][dt.getMonth()]} ${dt.getFullYear()}`
}

// ── Expected completion based on current delivery pace ─────────────────────────
type EstStatus = 'done' | 'no-data' | 'soon' | 'normal' | 'long'

function calcExpectedCompletion(deal: Deal): {
  dateLabel: string
  daysLeft: number | null
  status: EstStatus
} {
  const complete = deal.status === 'completed' || deal.subs_delivered >= deal.deal_amount
  if (complete) return { dateLabel: 'Completed', daysLeft: 0, status: 'done' }

  if (!deal.start_date || deal.subs_delivered <= 0) {
    return { dateLabel: '—', daysLeft: null, status: 'no-data' }
  }

  // Use only the YYYY-MM-DD part to avoid timezone/format issues
  const start = new Date(deal.start_date.slice(0, 10) + 'T00:00:00')
  if (isNaN(start.getTime())) return { dateLabel: '—', daysLeft: null, status: 'no-data' }

  const today = new Date(); today.setHours(0, 0, 0, 0)

  // Days elapsed since start (minimum 1 to avoid division by zero)
  const daysElapsed = Math.max(1, Math.floor((today.getTime() - start.getTime()) / 86400000))
  const dailyRate   = deal.subs_delivered / daysElapsed

  if (!dailyRate || dailyRate <= 0) return { dateLabel: '—', daysLeft: null, status: 'no-data' }

  const remaining = deal.deal_amount - deal.subs_delivered
  const daysLeft  = Math.ceil(remaining / dailyRate)

  // Guard against NaN/Infinity before touching a Date object
  if (!isFinite(daysLeft) || daysLeft < 0) return { dateLabel: '—', daysLeft: null, status: 'no-data' }

  const estDate = new Date(today)
  estDate.setDate(today.getDate() + daysLeft)
  if (isNaN(estDate.getTime())) return { dateLabel: '—', daysLeft: null, status: 'no-data' }

  const dateLabel = fmtDate(estDate.toISOString().slice(0, 10))
  const status: EstStatus = daysLeft <= 7 ? 'soon' : daysLeft <= 21 ? 'normal' : 'long'

  return { dateLabel, daysLeft, status }
}

// ── Page ─────────────────────────────────────────────────────────────────────
export default function GGSellingPage() {
  const refreshKey = useRefreshKey()
  const [deals, setDeals]           = useState<Deal[]>([])
  const [loading, setLoading]       = useState(true)
  const [showForm, setShowForm]     = useState(false)
  const [form, setForm]             = useState(EMPTY_FORM)
  const [saving, setSaving]         = useState(false)
  const [formError, setFormError]   = useState<string | null>(null)
  const [apiError, setApiError]     = useState<string | null>(null)
  const [filterModel, setFilterModel] = useState<GGModel | 'all'>('all')
  const [revenueView, setRevenueView] = useState<'gross' | 'net'>('gross')
  const [ggModels, setGgModels]     = useState<string[]>([])
  const [modelColors, setModelColors] = useState<Record<string, string>>(DEFAULT_MODEL_COLORS)
  const deliverTimers = useRef<Record<number, ReturnType<typeof setTimeout>>>({})

  // ── Fetch creators ──
  useEffect(() => {
    fetch('/api/creators')
      .then(r => r.json())
      .then(j => {
        const creators = j.creators ?? []
        const names = creators.filter((c: { status: string }) => c.status === 'active').map((c: { name: string }) => c.name)
        setGgModels(names)
        const colors: Record<string, string> = { ...DEFAULT_MODEL_COLORS }
        creators.forEach((c: { name: string; color: string }) => { colors[c.name] = c.color })
        setModelColors(colors)
        if (names.length && !EMPTY_FORM.model) {
          setForm(f => f.model ? f : { ...f, model: names[0] })
        }
      })
      .catch(() => {})
  }, [])

  // ── Fetch deals ──
  useEffect(() => {
    setLoading(true)
    fetch('/api/gg-selling')
      .then(r => r.ok ? r.json() : Promise.reject(r))
      .then(j => setDeals(j.deals || []))
      .catch(() => setApiError('Could not load data. Make sure the gg_selling table exists in Supabase.'))
      .finally(() => setLoading(false))
  }, [refreshKey])

  // ── Stats ──
  const totalRevenue   = deals.reduce((s, d) => s + Number(d.package_price), 0)
  const totalSold      = deals.reduce((s, d) => s + Number(d.deal_amount), 0)
  const totalDelivered = deals.reduce((s, d) => s + Number(d.subs_delivered), 0)
  const activeDeals    = deals.filter(d => d.status === 'active').length

  // ── Per-model stats ──
  const modelStats = ggModels.map(m => {
    const mDeals = deals.filter(d => d.model === m)
    return {
      model: m,
      revenue:   mDeals.reduce((s, d) => s + Number(d.package_price), 0),
      sold:      mDeals.reduce((s, d) => s + Number(d.deal_amount), 0),
      delivered: mDeals.reduce((s, d) => s + Number(d.subs_delivered), 0),
      active:    mDeals.filter(d => d.status === 'active').length,
      count:     mDeals.length,
    }
  })

  // ── Add deal ──
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.package_price) { setFormError('Package price is required'); return }
    setSaving(true); setFormError(null)
    try {
      const res = await fetch('/api/gg-selling', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: form.model,
          client_name: form.client_name,
          package_price: parseFloat(form.package_price) || 0,
          deal_amount: form.deal_amount,
          subs_delivered: parseInt(form.subs_delivered) || 0,
          sale_date: form.sale_date || null,
          start_date: form.start_date || null,
          end_date: form.end_date || null,
          notes: form.notes,
        }),
      })
      const j = await res.json()
      if (!res.ok) { setFormError(j.error || 'Failed to save'); setSaving(false); return }
      setDeals(prev => [j.deal, ...prev])
      setForm(EMPTY_FORM)
      setShowForm(false)
    } catch { setFormError('Network error') }
    setSaving(false)
  }

  // ── Update subs delivered (debounced) ──
  function updateDelivered(id: number, value: number) {
    setDeals(prev => prev.map(d => d.id === id ? { ...d, subs_delivered: value } : d))
    clearTimeout(deliverTimers.current[id])
    deliverTimers.current[id] = setTimeout(() => {
      const deal = deals.find(d => d.id === id)
      if (!deal) return
      const isComplete = value >= deal.deal_amount
      fetch('/api/gg-selling', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, subs_delivered: value, status: isComplete ? 'completed' : 'active' }),
      }).then(r => r.json()).then(j => {
        if (j.deal) setDeals(prev => prev.map(d => d.id === id ? j.deal : d))
      })
    }, 800)
  }

  // ── Delete deal ──
  function deleteDeal(id: number) {
    if (!confirm('Delete this deal?')) return
    setDeals(prev => prev.filter(d => d.id !== id))
    fetch(`/api/gg-selling?id=${id}`, { method: 'DELETE' })
  }

  // ── Filtered deals ──
  const visibleDeals = filterModel === 'all' ? deals : deals.filter(d => d.model === filterModel)

  const inp: React.CSSProperties = {
    width: '100%', background: '#0d0d0d', border: '1px solid #2a2a2a',
    borderRadius: 8, padding: '9px 12px', color: '#fff', fontSize: 13,
    outline: 'none', boxSizing: 'border-box',
  }
  const lbl: React.CSSProperties = {
    display: 'block', color: '#777', fontSize: 11, fontWeight: 700,
    textTransform: 'uppercase', letterSpacing: 0.7, marginBottom: 5,
  }

  return (
    <div style={{ background: BG_PAGE, minHeight: '100vh', padding: '32px 28px', color: '#fff' }}>

      {/* ── Header ── */}
      <div style={{
        background: BG_CARD, border: `1.5px solid ${GOLD}`,
        borderRadius: 14, padding: '20px 24px', marginBottom: 20,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{
            width: 44, height: 44, borderRadius: 10, flexShrink: 0,
            background: 'rgba(234,179,8,0.15)', border: '1px solid rgba(234,179,8,0.3)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={GOLD} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="12" y1="1" x2="12" y2="23" /><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
            </svg>
          </div>
          <div>
            <h1 style={{ color: '#fff', fontSize: 22, fontWeight: 800, margin: 0, letterSpacing: -0.5 }}>GG Selling</h1>
            <p style={{ color: '#888', fontSize: 13, margin: '2px 0 0' }}>Track GG promo sales & delivery across Yasmin, Sabrina and Olivia</p>
          </div>
        </div>
        <button
          onClick={() => { setShowForm(v => !v); setFormError(null) }}
          style={{
            display: 'flex', alignItems: 'center', gap: 7, flexShrink: 0,
            background: showForm ? 'rgba(234,179,8,0.2)' : 'rgba(234,179,8,0.12)',
            border: `1px solid rgba(234,179,8,0.4)`,
            borderRadius: 9, padding: '9px 18px', color: GOLD,
            fontSize: 13, fontWeight: 700, cursor: 'pointer',
          }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            {showForm
              ? <><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></>
              : <><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></>}
          </svg>
          {showForm ? 'Cancel' : 'Log New Sale'}
        </button>
      </div>

      {/* ── API Error ── */}
      {apiError && (
        <div style={{
          background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)',
          borderRadius: 10, padding: '14px 18px', marginBottom: 20, color: RED, fontSize: 13,
        }}>
          <strong>Setup needed:</strong> {apiError}
          <pre style={{ marginTop: 8, fontSize: 11, color: '#888', background: '#0d0d0d', borderRadius: 6, padding: '8px 12px', overflowX: 'auto' }}>{`CREATE TABLE gg_selling (
  id              bigserial PRIMARY KEY,
  model           text NOT NULL,
  client_name     text DEFAULT '',
  package_price   numeric(10,2) NOT NULL DEFAULT 0,
  deal_amount     integer NOT NULL DEFAULT 100,
  subs_delivered  integer NOT NULL DEFAULT 0,
  start_date      date,
  end_date        date,
  notes           text DEFAULT '',
  status          text DEFAULT 'active',
  created_at      timestamptz DEFAULT now()
);`}</pre>
        </div>
      )}

      {/* ── Add Sale Form ── */}
      {showForm && (
        <div style={{
          background: BG_CARD, border: `1px solid rgba(234,179,8,0.3)`,
          borderRadius: 14, padding: 24, marginBottom: 24,
        }}>
          <h3 style={{ color: GOLD, fontSize: 14, fontWeight: 700, margin: '0 0 18px', textTransform: 'uppercase', letterSpacing: 0.8 }}>
            Log New GG Sale
          </h3>
          <form onSubmit={handleSubmit}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14, marginBottom: 14 }}>

              {/* Model */}
              <div>
                <label style={lbl}>Model <span style={{ color: GOLD }}>*</span></label>
                <div style={{ display: 'flex', gap: 6 }}>
                  {ggModels.map(m => (
                    <button key={m} type="button" onClick={() => setForm(f => ({ ...f, model: m }))} style={{
                      flex: 1, padding: '8px 0', borderRadius: 7, cursor: 'pointer',
                      border: `1px solid ${form.model === m ? (modelColors[m] ?? '#888') : '#2a2a2a'}`,
                      background: form.model === m ? `${modelColors[m] ?? '#888'}18` : 'transparent',
                      color: form.model === m ? (modelColors[m] ?? '#888') : '#555',
                      fontSize: 12, fontWeight: 600,
                    }}>{m}</button>
                  ))}
                </div>
              </div>

              {/* Client name */}
              <div>
                <label style={lbl}>Client / Reference</label>
                <input type="text" value={form.client_name} onChange={e => setForm(f => ({ ...f, client_name: e.target.value }))}
                  placeholder="e.g. @username" style={inp} />
              </div>

              {/* Package price */}
              <div>
                <label style={lbl}>Package Price <span style={{ color: GOLD }}>*</span></label>
                <div style={{ position: 'relative' }}>
                  <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#555', fontSize: 13 }}>$</span>
                  <input type="number" min="0" step="0.01" value={form.package_price}
                    onChange={e => setForm(f => ({ ...f, package_price: e.target.value }))}
                    placeholder="0.00" style={{ ...inp, paddingLeft: 26 }} />
                </div>
              </div>

              {/* Deal amount */}
              <div>
                <label style={lbl}>Deal Size (GGs) <span style={{ color: GOLD }}>*</span></label>
                <div style={{ display: 'flex', gap: 6 }}>
                  {DEAL_AMOUNTS.map(n => (
                    <button key={n} type="button" onClick={() => setForm(f => ({ ...f, deal_amount: n }))} style={{
                      flex: 1, padding: '8px 0', borderRadius: 7, cursor: 'pointer',
                      border: `1px solid ${form.deal_amount === n ? GOLD : '#2a2a2a'}`,
                      background: form.deal_amount === n ? 'rgba(234,179,8,0.12)' : 'transparent',
                      color: form.deal_amount === n ? GOLD : '#555',
                      fontSize: 12, fontWeight: 600,
                    }}>{n}</button>
                  ))}
                </div>
              </div>

              {/* Subs delivered */}
              <div>
                <label style={lbl}>Subs Delivered So Far</label>
                <input type="number" min="0" value={form.subs_delivered}
                  onChange={e => setForm(f => ({ ...f, subs_delivered: e.target.value }))}
                  placeholder="0" style={inp} />
              </div>

              {/* Sale date */}
              <div>
                <label style={lbl}>Sale Date <span style={{ color: GOLD }}>*</span></label>
                <input type="date" value={form.sale_date} onChange={e => setForm(f => ({ ...f, sale_date: e.target.value }))}
                  style={{ ...inp, colorScheme: 'dark' }} />
              </div>

              {/* Start date */}
              <div>
                <label style={lbl}>Delivery Start Date</label>
                <input type="date" value={form.start_date} onChange={e => setForm(f => ({ ...f, start_date: e.target.value }))}
                  style={{ ...inp, colorScheme: 'dark' }} />
              </div>

              {/* End date */}
              <div>
                <label style={lbl}>End Date</label>
                <input type="date" value={form.end_date} onChange={e => setForm(f => ({ ...f, end_date: e.target.value }))}
                  style={{ ...inp, colorScheme: 'dark' }} />
              </div>

              {/* Notes */}
              <div style={{ gridColumn: 'span 2' }}>
                <label style={lbl}>Notes <span style={{ color: '#555', fontWeight: 400, textTransform: 'none' }}>(optional)</span></label>
                <input type="text" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                  placeholder="Any additional info..." style={inp} />
              </div>
            </div>

            {formError && (
              <div style={{ color: RED, fontSize: 12, marginBottom: 12 }}>{formError}</div>
            )}

            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" onClick={() => setShowForm(false)} style={{
                padding: '10px 20px', borderRadius: 8, background: 'transparent',
                border: '1px solid #2a2a2a', color: '#555', fontSize: 13, fontWeight: 600, cursor: 'pointer',
              }}>Cancel</button>
              <button type="submit" disabled={saving} style={{
                padding: '10px 24px', borderRadius: 8,
                background: saving ? '#333' : GOLD, border: 'none',
                color: saving ? '#666' : '#000', fontSize: 13, fontWeight: 700, cursor: saving ? 'not-allowed' : 'pointer',
              }}>{saving ? 'Saving...' : 'Save Deal'}</button>
            </div>
          </form>
        </div>
      )}

      {/* ── Stats row ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14, marginBottom: 20 }}>

        {/* Total Revenue — with gross/net toggle */}
        <div style={{ background: BG_CARD, border: `1px solid ${BORDER}`, borderRadius: 12, padding: '18px 20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <div style={{ color: '#555', fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8 }}>
              $&nbsp; Total Revenue
            </div>
            <div style={{ display: 'flex', background: '#0d0d0d', border: '1px solid #2a2a2a', borderRadius: 6, overflow: 'hidden' }}>
              {(['gross', 'net'] as const).map(v => (
                <button
                  key={v}
                  onClick={() => setRevenueView(v)}
                  style={{
                    padding: '3px 9px', border: 'none', cursor: 'pointer',
                    background: revenueView === v ? GREEN : 'transparent',
                    color: revenueView === v ? '#000' : '#555',
                    fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5,
                    transition: 'all 0.15s',
                  }}
                >{v}</button>
              ))}
            </div>
          </div>
          <div style={{ color: GREEN, fontSize: 26, fontWeight: 800, lineHeight: 1 }}>
            {fmtMoney(revenueView === 'net' ? totalRevenue * 0.8 : totalRevenue)}
          </div>
          {revenueView === 'net' && (
            <div style={{ color: '#444', fontSize: 10, marginTop: 5 }}>80% of {fmtMoney(totalRevenue)} gross</div>
          )}
        </div>

        {/* Other stat cards */}
        {[
          { label: 'GGs Sold',      value: fmt(totalSold),         color: GOLD,      icon: '🤝' },
          { label: 'GGs Delivered', value: fmt(totalDelivered),     color: '#3B82F6', icon: '✈' },
          { label: 'Active Deals',  value: String(activeDeals),     color: '#EC4899', icon: '📋' },
        ].map(({ label, value, color, icon }) => (
          <div key={label} style={{ background: BG_CARD, border: `1px solid ${BORDER}`, borderRadius: 12, padding: '18px 20px' }}>
            <div style={{ color: '#555', fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8 }}>
              {icon}  {label}
            </div>
            <div style={{ color, fontSize: 26, fontWeight: 800, lineHeight: 1 }}>{value}</div>
          </div>
        ))}
      </div>

      {/* ── Per-model breakdown ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14, marginBottom: 24 }}>
        {modelStats.map(({ model, revenue, sold, delivered, active, count }) => {
          const color = modelColors[model] ?? '#888'
          const pct   = sold > 0 ? Math.min(100, Math.round((delivered / sold) * 100)) : 0
          return (
            <div key={model} style={{
              background: BG_CARD, border: `1px solid ${BORDER}`,
              borderRadius: 12, padding: '18px 20px', overflow: 'hidden', position: 'relative',
            }}>
              <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: color, borderRadius: '12px 12px 0 0' }} />
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                <span style={{ color: '#fff', fontSize: 15, fontWeight: 800 }}>{model}</span>
                <span style={{ color: '#555', fontSize: 11, background: '#1a1a1a', borderRadius: 999, padding: '2px 8px' }}>
                  {count} deal{count !== 1 ? 's' : ''}
                </span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14 }}>
                <div>
                  <div style={{ color: '#555', fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 2 }}>
                    Revenue <span style={{ color: revenueView === 'net' ? GREEN : '#555', fontWeight: 700 }}>({revenueView})</span>
                  </div>
                  <div style={{ color: GREEN, fontSize: 17, fontWeight: 700 }}>
                    {fmtMoney(revenueView === 'net' ? revenue * 0.8 : revenue)}
                  </div>
                </div>
                <div>
                  <div style={{ color: '#555', fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 2 }}>Active</div>
                  <div style={{ color, fontSize: 17, fontWeight: 700 }}>{active}</div>
                </div>
                <div>
                  <div style={{ color: '#555', fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 2 }}>Sold</div>
                  <div style={{ color: '#ccc', fontSize: 15, fontWeight: 700 }}>{fmt(sold)}</div>
                </div>
                <div>
                  <div style={{ color: '#555', fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 2 }}>Delivered</div>
                  <div style={{ color: '#ccc', fontSize: 15, fontWeight: 700 }}>{fmt(delivered)}</div>
                </div>
              </div>
              {/* Delivery progress bar */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span style={{ color: '#555', fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.6 }}>Delivery</span>
                  <span style={{ color: pct === 100 ? GREEN : color, fontSize: 10, fontWeight: 700 }}>{pct}%</span>
                </div>
                <div style={{ background: '#1e1e1e', borderRadius: 999, height: 5, overflow: 'hidden' }}>
                  <div style={{ width: `${pct}%`, height: '100%', background: pct === 100 ? GREEN : color, borderRadius: 999, transition: 'width 0.4s' }} />
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* ── Deals Table ── */}
      <div style={{ background: BG_CARD, border: `1px solid ${BORDER}`, borderRadius: 12, overflow: 'hidden' }}>
        {/* Table header */}
        <div style={{
          padding: '14px 20px', borderBottom: `1px solid ${BORDER}`,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        }}>
          <span style={{ color: '#fff', fontSize: 15, fontWeight: 700 }}>All Deals</span>
          <div style={{ display: 'flex', gap: 6 }}>
            {(['all', ...ggModels]).map(m => (
              <button key={m} onClick={() => setFilterModel(m)} style={{
                padding: '5px 12px', borderRadius: 7, cursor: 'pointer',
                border: `1px solid ${filterModel === m ? (m === 'all' ? GOLD : (modelColors[m] ?? '#888')) : '#2a2a2a'}`,
                background: filterModel === m ? (m === 'all' ? 'rgba(234,179,8,0.12)' : `${modelColors[m] ?? '#888'}18`) : 'transparent',
                color: filterModel === m ? (m === 'all' ? GOLD : (modelColors[m] ?? '#888')) : '#555',
                fontSize: 12, fontWeight: 600,
              }}>{m === 'all' ? 'All' : m}</button>
            ))}
          </div>
        </div>

        {loading ? (
          <div style={{ padding: 48, textAlign: 'center', color: '#555', fontSize: 13 }}>Loading deals...</div>
        ) : visibleDeals.length === 0 ? (
          <div style={{ padding: 48, textAlign: 'center', color: '#444', fontSize: 13, fontStyle: 'italic' }}>
            No deals yet. Click &quot;Log New Sale&quot; to add the first one.
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#0d0d0d' }}>
                {['Model', 'Client', 'Price', 'Deal Size', 'Delivered', 'Progress', 'Sale Date', 'Delivery Start', 'End', 'Est. Completion', 'Status', ''].map(h => (
                  <th key={h} style={{
                    padding: '9px 14px', fontSize: 10, fontWeight: 700, color: '#555',
                    textTransform: 'uppercase', letterSpacing: 0.7, textAlign: 'left',
                    borderBottom: `1px solid ${BORDER}`, whiteSpace: 'nowrap',
                  }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visibleDeals.map((deal, i) => {
                const color    = modelColors[deal.model] ?? '#888'
                const pct      = deal.deal_amount > 0 ? Math.min(100, Math.round((deal.subs_delivered / deal.deal_amount) * 100)) : 0
                const isLast   = i === visibleDeals.length - 1
                const complete = deal.status === 'completed' || deal.subs_delivered >= deal.deal_amount

                // Est. completion
                const est = calcExpectedCompletion(deal)
                const estColour = est.status === 'soon' || est.status === 'done' ? GREEN
                  : est.status === 'normal' ? GOLD
                  : est.status === 'long'   ? '#EF4444'
                  : '#444'

                return (
                  <tr key={deal.id} style={{
                    borderBottom: isLast ? 'none' : `1px solid #161616`,
                    background: complete ? 'rgba(34,197,94,0.03)' : 'transparent',
                  }}>
                    {/* Model */}
                    <td style={{ padding: '10px 14px' }}>
                      <span style={{
                        color, fontSize: 12, fontWeight: 700,
                        background: `${color}18`, borderRadius: 999,
                        padding: '3px 10px',
                      }}>{deal.model}</span>
                    </td>
                    {/* Client */}
                    <td style={{ padding: '10px 14px', color: '#888', fontSize: 12 }}>
                      {deal.client_name || <span style={{ color: '#333' }}>—</span>}
                    </td>
                    {/* Price */}
                    <td style={{ padding: '10px 14px', color: GREEN, fontSize: 13, fontWeight: 700 }}>
                      {fmtMoney(Number(deal.package_price))}
                    </td>
                    {/* Deal size */}
                    <td style={{ padding: '10px 14px' }}>
                      <span style={{
                        color: GOLD, fontSize: 12, fontWeight: 700,
                        background: 'rgba(234,179,8,0.1)', borderRadius: 999,
                        padding: '3px 10px',
                      }}>{deal.deal_amount} GGs</span>
                    </td>
                    {/* Delivered — inline editable */}
                    <td style={{ padding: '6px 14px' }}>
                      <input
                        type="number"
                        min={0}
                        max={deal.deal_amount}
                        value={deal.subs_delivered}
                        onChange={e => updateDelivered(deal.id, parseInt(e.target.value) || 0)}
                        style={{
                          width: 72, background: '#0d0d0d', border: '1px solid #2a2a2a',
                          borderRadius: 6, padding: '5px 8px', color: '#fff', fontSize: 12,
                          outline: 'none', textAlign: 'center',
                        }}
                      />
                      <span style={{ color: '#444', fontSize: 11, marginLeft: 4 }}>/ {deal.deal_amount}</span>
                    </td>
                    {/* Progress bar */}
                    <td style={{ padding: '10px 14px', minWidth: 90 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <div style={{ flex: 1, background: '#1e1e1e', borderRadius: 999, height: 5, overflow: 'hidden' }}>
                          <div style={{ width: `${pct}%`, height: '100%', background: complete ? GREEN : color, borderRadius: 999, transition: 'width 0.3s' }} />
                        </div>
                        <span style={{ color: complete ? GREEN : '#555', fontSize: 10, fontWeight: 700, flexShrink: 0 }}>{pct}%</span>
                      </div>
                    </td>
                    {/* Sale date — inline editable */}
                    <td style={{ padding: '6px 14px', whiteSpace: 'nowrap' }}>
                      <input
                        type="date"
                        value={deal.sale_date ?? ''}
                        onChange={async e => {
                          const val = e.target.value || null
                          setDeals(prev => prev.map(d => d.id === deal.id ? { ...d, sale_date: val } : d))
                          const res = await fetch('/api/gg-selling', {
                            method: 'PATCH',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ id: deal.id, sale_date: val }),
                          })
                          const json = await res.json()
                          if (json.error) setApiError(`Sale date save failed: ${json.error}`)
                        }}
                        style={{
                          background: '#0d0d0d', border: '1px solid #2a2a2a',
                          borderRadius: 6, padding: '5px 8px', color: '#EAB308',
                          fontSize: 11, fontWeight: 600, outline: 'none',
                          colorScheme: 'dark', cursor: 'pointer',
                        }}
                      />
                    </td>
                    {/* Delivery start */}
                    <td style={{ padding: '10px 14px', color: '#666', fontSize: 11, whiteSpace: 'nowrap' }}>{fmtDate(deal.start_date)}</td>
                    {/* End */}
                    <td style={{ padding: '10px 14px', color: '#666', fontSize: 11, whiteSpace: 'nowrap' }}>{fmtDate(deal.end_date)}</td>
                    {/* Est. Completion */}
                    <td style={{ padding: '10px 14px', whiteSpace: 'nowrap' }}>
                      {est.status === 'no-data' ? (
                        <span style={{ color: '#444', fontSize: 11 }}>—</span>
                      ) : est.status === 'done' ? (
                        <span style={{ color: GREEN, fontSize: 11, fontWeight: 700 }}>✓ Done</span>
                      ) : (
                        <div>
                          <div style={{ color: estColour, fontSize: 12, fontWeight: 700 }}>{est.dateLabel}</div>
                          <div style={{ color: estColour, fontSize: 10, opacity: 0.7, marginTop: 1 }}>
                            in {est.daysLeft} day{est.daysLeft !== 1 ? 's' : ''}
                          </div>
                        </div>
                      )}
                    </td>
                    {/* Status */}
                    <td style={{ padding: '10px 14px' }}>
                      {complete
                        ? <span style={{ color: GREEN, fontSize: 11, fontWeight: 700, background: 'rgba(34,197,94,0.1)', borderRadius: 999, padding: '3px 9px' }}>✓ Done</span>
                        : <span style={{ color: GOLD, fontSize: 11, fontWeight: 700, background: 'rgba(234,179,8,0.1)', borderRadius: 999, padding: '3px 9px' }}>Active</span>
                      }
                    </td>
                    {/* Delete */}
                    <td style={{ padding: '10px 10px', textAlign: 'center' }}>
                      <button
                        onClick={() => deleteDeal(deal.id)}
                        title="Delete deal"
                        style={{
                          background: 'none', border: 'none', cursor: 'pointer',
                          color: '#2a2a2a', fontSize: 14, padding: '2px 4px',
                          transition: 'color 0.15s',
                        }}
                        onMouseEnter={e => (e.currentTarget.style.color = RED)}
                        onMouseLeave={e => (e.currentTarget.style.color = '#2a2a2a')}
                      >✕</button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
