'use client'

import { useState, useEffect, useCallback } from 'react'
import { differenceInDays, format } from 'date-fns'

// ── SVG Sparkline ─────────────────────────────────────────────────────────────
function Sparkline({ points, color }: { points: number[]; color: string }) {
  if (points.length < 2) return (
    <div style={{ height: 64, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <span style={{ color: '#333', fontSize: 11 }}>Upload again to see growth</span>
    </div>
  )
  const W = 240, H = 64, PAD = 4
  const min = Math.min(...points)
  const max = Math.max(...points)
  const range = max - min || 1
  const coords = points.map((v, i) => {
    const x = PAD + (i / (points.length - 1)) * (W - PAD * 2)
    const y = H - PAD - ((v - min) / range) * (H - PAD * 2)
    return [x, y] as [number, number]
  })
  const polyline = coords.map(([x, y]) => `${x},${y}`).join(' ')
  // Area fill path
  const areaPath = `M${coords[0][0]},${H - PAD} ` +
    coords.map(([x, y]) => `L${x},${y}`).join(' ') +
    ` L${coords[coords.length - 1][0]},${H - PAD} Z`

  return (
    <svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
      <defs>
        <linearGradient id={`sg-${color.replace('#', '')}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.3" />
          <stop offset="100%" stopColor={color} stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#sg-${color.replace('#', '')})`} />
      <polyline points={polyline} fill="none" stroke={color} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />
      {/* Last point dot */}
      <circle cx={coords[coords.length - 1][0]} cy={coords[coords.length - 1][1]} r="3" fill={color} />
    </svg>
  )
}

const MODELS = ['Sabrina', 'Emily', 'Julia', 'Lily', 'Luna', 'Mia', 'Olivia', 'Rosa', 'Yasmin', 'Rina', 'Yasmin Shami', 'Madison', 'Rose', 'Ami', 'Amira', 'Rosie']

interface TrackingRow {
  id: number
  tracking_link: string
  model: string | null
  start_date: string | null
  clicks: number
  subs_received: number
  subs_agreed_receive: number
  subs_delivered?: number
  subs_updated_at?: string | null
  swap_partner?: string | null
  subscription_cvr: string | null
  amount_spent: number
  earnings: number
  spending_cvr: string | null
  fans_who_spent: number
  profit: number
  cpc: number
  epc: number
  cps: number
  aeps: number
  roi: string | null
  source: string | null
}

export interface PageTheme {
  type: 'swap' | 'paidgg' | 'ads'
  title: string
  subtitle: string
  color: string
  icon: React.ReactNode
  headerBg: string
}

type SortCol = keyof TrackingRow | 'speed'

interface SnapPoint { subs_received: number; snapped_at: string }
type SnapshotMap = Record<string, { model: string | null; points: SnapPoint[] }>

const fmt2 = (n: number) => (n ?? 0) ? `$${Number(n).toFixed(2)}` : '—'
const fmt4 = (n: number) => (n ?? 0) ? `$${Number(n).toFixed(4)}` : '—'

function MetricCard({ label, value, sub, color }: { label: string; value: string; sub?: string; color: string }) {
  return (
    <div style={{ background: '#111111', border: `1px solid ${color}22`, borderRadius: 12, padding: '18px 20px', borderTop: `3px solid ${color}` }}>
      <p style={{ color: '#666', fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.7, margin: '0 0 6px' }}>{label}</p>
      <p style={{ color: '#fff', fontSize: 22, fontWeight: 700, fontFamily: 'monospace', margin: 0 }}>{value}</p>
      {sub && <p style={{ color: '#555', fontSize: 11, margin: '4px 0 0' }}>{sub}</p>}
    </div>
  )
}

export default function AssignedLinksPage({ theme }: { theme: PageTheme }) {
  const [rows, setRows] = useState<TrackingRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [modelFilter, setModelFilter] = useState('All')
  const [sortCol, setSortCol] = useState<SortCol>('start_date')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')
  const [dealEdit, setDealEdit] = useState<Record<number, string>>({})
  const [dealSaving, setDealSaving] = useState<Record<number, boolean>>({})
  const [costEdit, setCostEdit] = useState<Record<number, string>>({})
  const [costSaving, setCostSaving] = useState<Record<number, boolean>>({})
  const [viewMode, setViewMode] = useState<'table' | 'chart'>('table')
  const [snapshots, setSnapshots] = useState<SnapshotMap>({})
  const [snapsLoading, setSnapsLoading] = useState(false)

  const fetchRows = useCallback(async () => {
    setLoading(true)
    setError(null)
    const res = await fetch(`/api/assigned-links?type=${theme.type}`)
    if (!res.ok) { setError('Failed to load data.'); setLoading(false); return }
    const json = await res.json()
    setRows(json.rows)
    setLoading(false)
  }, [theme.type])

  useEffect(() => { fetchRows() }, [fetchRows])

  const fetchSnapshots = useCallback(async () => {
    setSnapsLoading(true)
    const res = await fetch(`/api/tracking-snapshots?type=${theme.type}`)
    if (res.ok) setSnapshots((await res.json()).snapshots ?? {})
    setSnapsLoading(false)
  }, [theme.type])

  useEffect(() => { if (viewMode === 'chart') fetchSnapshots() }, [viewMode, fetchSnapshots])

  async function saveDeal(id: number) {
    const raw = dealEdit[id]
    if (raw === undefined) return
    const val = parseInt(raw, 10)
    if (isNaN(val) || val < 0) { setDealEdit(prev => { const n = { ...prev }; delete n[id]; return n }); return }
    setDealSaving(prev => ({ ...prev, [id]: true }))
    await fetch('/api/tracking-links', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, subs_agreed_receive: val }),
    })
    setDealSaving(prev => ({ ...prev, [id]: false }))
    setDealEdit(prev => { const n = { ...prev }; delete n[id]; return n })
    setRows(prev => prev.map(r => r.id === id ? { ...r, subs_agreed_receive: val } : r))
  }

  async function saveGGCost(id: number) {
    const raw = costEdit[id]
    if (raw === undefined) return
    const val = parseFloat(raw)
    if (isNaN(val) || val < 0) { setCostEdit(prev => { const n = { ...prev }; delete n[id]; return n }); return }
    setCostSaving(prev => ({ ...prev, [id]: true }))
    await fetch('/api/tracking-links', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, amount_spent: val }),
    })
    setCostSaving(prev => ({ ...prev, [id]: false }))
    setCostEdit(prev => { const n = { ...prev }; delete n[id]; return n })
    setRows(prev => prev.map(r => r.id === id ? { ...r, amount_spent: val } : r))
  }

  function toggleSort(col: SortCol) {
    if (sortCol === col) setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else { setSortCol(col); setSortDir('desc') }
  }

  const withSpeed = rows.map(r => ({
    ...r,
    speed: r.start_date
      ? r.subs_received / Math.max(1, differenceInDays(new Date(), new Date(r.start_date)))
      : 0,
    profit: theme.type === 'paidgg' ? (Number(r.earnings ?? 0) - Number(r.amount_spent ?? 0)) : Number(r.profit ?? 0),
  }))

  const filtered = modelFilter === 'All' ? withSpeed : withSpeed.filter(r => r.model === modelFilter)

  const sorted = [...filtered].sort((a, b) => {
    const dir = sortDir === 'asc' ? 1 : -1
    if (sortCol === 'speed') return (a.speed - b.speed) * dir
    if (sortCol === 'tracking_link') return a.tracking_link.localeCompare(b.tracking_link) * dir
    const numCols = ['clicks', 'subs_received', 'amount_spent', 'earnings', 'fans_who_spent', 'profit', 'cpc', 'epc', 'cps', 'aeps']
    if (numCols.includes(sortCol as string)) return ((Number(a[sortCol as keyof typeof a]) ?? 0) - (Number(b[sortCol as keyof typeof b]) ?? 0)) * dir
    return String(a[sortCol as keyof typeof a] ?? '').localeCompare(String(b[sortCol as keyof typeof b] ?? '')) * dir
  })

  // Totals
  const totalEarnings = filtered.reduce((s, r) => s + (Number(r.earnings) ?? 0), 0)
  const totalSpent = filtered.reduce((s, r) => s + (Number(r.amount_spent) ?? 0), 0)
  const totalProfit = filtered.reduce((s, r) => s + (Number(r.profit) ?? 0), 0)
  const totalSubs = filtered.reduce((s, r) => s + (r.subs_received ?? 0), 0)
  const totalClicks = filtered.reduce((s, r) => s + (r.clicks ?? 0), 0)
  const avgSpeed = filtered.length > 0 ? filtered.reduce((s, r) => s + r.speed, 0) / filtered.length : 0
  const presentModels = MODELS.filter(m => rows.some(r => r.model === m))

  // Deal progress (paidgg)
  const dealsWithTarget = filtered.filter(r => (r.subs_agreed_receive ?? 0) > 0)
  const dealsComplete = dealsWithTarget.filter(r => r.subs_received >= r.subs_agreed_receive).length
  const totalAgreed = dealsWithTarget.reduce((s, r) => s + r.subs_agreed_receive, 0)
  const isPaidGG = theme.type === 'paidgg'

  const pillBtn = (active: boolean): React.CSSProperties => ({
    padding: '6px 14px', borderRadius: 999, border: 'none', cursor: 'pointer', fontSize: 13,
    background: active ? theme.color : '#1a1a1a', color: active ? '#fff' : '#888', transition: 'all 0.15s',
  })

  const SortTh = ({ label, col, right }: { label: string; col: SortCol | null; right?: boolean }) => (
    <th onClick={col ? () => toggleSort(col) : undefined} style={{
      padding: '10px 14px', color: col && sortCol === col ? theme.color : '#555',
      fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.7,
      textAlign: right ? 'right' : 'left', fontWeight: 600, whiteSpace: 'nowrap',
      cursor: col ? 'pointer' : 'default', userSelect: 'none', background: '#0d0d0d',
    }}>
      {label}
      {col && <span style={{ marginLeft: 3, opacity: sortCol === col ? 1 : 0.2 }}>
        {sortCol === col ? (sortDir === 'asc' ? '↑' : '↓') : '↕'}
      </span>}
    </th>
  )

  return (
    <div>
      {/* Hero header */}
      <div style={{
        background: `linear-gradient(135deg, ${theme.color}18 0%, transparent 60%)`,
        border: `1px solid ${theme.color}33`,
        borderRadius: 16, padding: '28px 32px', marginBottom: 28,
        display: 'flex', alignItems: 'center', gap: 20,
      }}>
        <div style={{
          width: 56, height: 56, borderRadius: 14,
          background: `${theme.color}22`, border: `1px solid ${theme.color}44`,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: theme.color, flexShrink: 0,
        }}>
          {theme.icon}
        </div>
        <div>
          <h1 style={{ color: '#fff', fontSize: 24, fontWeight: 800, margin: '0 0 4px', letterSpacing: -0.5 }}>{theme.title}</h1>
          <p style={{ color: '#666', fontSize: 13, margin: 0 }}>{theme.subtitle}</p>
        </div>
        <div style={{ marginLeft: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 10 }}>
          <div style={{ display: 'flex', border: `1px solid ${theme.color}44`, borderRadius: 8, overflow: 'hidden' }}>
            {(['table', 'chart'] as const).map(v => (
              <button key={v} onClick={() => setViewMode(v)} style={{
                padding: '6px 16px', border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 600,
                background: viewMode === v ? theme.color : 'transparent',
                color: viewMode === v ? '#fff' : theme.color,
                transition: 'all 0.15s',
              }}>
                {v === 'table' ? 'Table' : 'Visualised'}
              </button>
            ))}
          </div>
          <div style={{ textAlign: 'right' }}>
            <p style={{ color: theme.color, fontSize: 28, fontWeight: 800, fontFamily: 'monospace', margin: 0 }}>{filtered.length}</p>
            <p style={{ color: '#555', fontSize: 12, margin: 0 }}>links assigned</p>
          </div>
        </div>
      </div>

      {/* Metric cards */}
      {!loading && filtered.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${isPaidGG ? 7 : 6}, 1fr)`, gap: 14, marginBottom: 24 }}>
          <MetricCard label="Total Earnings" value={`$${Math.round(totalEarnings).toLocaleString()}`} color={theme.color} />
          <MetricCard label="Total Spent" value={`$${Math.round(totalSpent).toLocaleString()}`} color={theme.color} />
          <MetricCard label="Profit" value={`$${Math.round(totalProfit).toLocaleString()}`} sub={totalProfit >= 0 ? 'positive' : 'negative'} color={totalProfit >= 0 ? '#22C55E' : '#EF4444'} />
          <MetricCard label="Total Subs" value={totalSubs.toLocaleString()} color={theme.color} />
          <MetricCard label="Total Clicks" value={totalClicks.toLocaleString()} color={theme.color} />
          <MetricCard label="Avg Subs/Day" value={avgSpeed.toFixed(1)} color={theme.color} />
          {isPaidGG && (
            <MetricCard
              label="Deals Complete"
              value={`${dealsComplete} / ${dealsWithTarget.length}`}
              sub={dealsWithTarget.length > 0 ? `${totalSubs.toLocaleString()} of ${totalAgreed.toLocaleString()} subs delivered` : 'no targets set'}
              color={dealsComplete === dealsWithTarget.length && dealsWithTarget.length > 0 ? '#22C55E' : theme.color}
            />
          )}
        </div>
      )}

      {/* Model filter */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 20, flexWrap: 'wrap', alignItems: 'center' }}>
        {['All', ...presentModels].map(m => (
          <button key={m} onClick={() => setModelFilter(m)} style={pillBtn(modelFilter === m)}>{m}</button>
        ))}
        <button onClick={fetchRows} style={{ marginLeft: 'auto', padding: '6px 14px', borderRadius: 8, border: '1px solid #333', background: 'transparent', color: '#888', cursor: 'pointer', fontSize: 13 }}>Refresh</button>
      </div>

      {loading && <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 200, color: '#555', fontSize: 14 }}>Loading…</div>}
      {error && <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 8, padding: '14px 20px' }}><p style={{ color: '#EF4444', margin: 0 }}>{error}</p></div>}

      {!loading && !error && sorted.length === 0 && (
        <div style={{ background: '#111111', border: '1px solid #222', borderRadius: 12, padding: 60, textAlign: 'center' }}>
          <div style={{ color: theme.color, fontSize: 40, marginBottom: 12 }}>{theme.icon}</div>
          <p style={{ color: '#888', fontSize: 15, fontWeight: 600, margin: '0 0 6px' }}>No links assigned yet</p>
          <p style={{ color: '#555', fontSize: 13, margin: '0 0 20px' }}>Go to Tracking Links and assign links to {theme.title}.</p>
          <a href="/dashboard/tracking-links" style={{ background: theme.color, color: '#fff', borderRadius: 8, padding: '10px 20px', fontSize: 14, fontWeight: 600, textDecoration: 'none' }}>Go to Tracking Links</a>
        </div>
      )}

      {/* ── Chart / Visualised view ── */}
      {!loading && !error && viewMode === 'chart' && sorted.length > 0 && (
        <div>
          {snapsLoading && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 120, color: '#555', fontSize: 14 }}>Loading snapshots…</div>
          )}
          {!snapsLoading && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16 }}>
              {sorted.map(row => {
                const snap = snapshots[row.tracking_link]
                const pts = snap?.points ?? []
                const latest = pts[pts.length - 1]
                const prev = pts[pts.length - 2]
                const delta = latest && prev ? latest.subs_received - prev.subs_received : null
                const daysSincePrev = latest && prev
                  ? Math.max(1, differenceInDays(new Date(latest.snapped_at), new Date(prev.snapped_at)))
                  : null
                const dailyRate = delta !== null && daysSincePrev ? (delta / daysSincePrev).toFixed(1) : null
                const lastUpload = latest ? format(new Date(latest.snapped_at), 'd MMM, HH:mm') : null
                const subsNow = row.subs_received ?? 0

                return (
                  <div key={row.id} style={{
                    background: '#111111', border: `1px solid ${theme.color}22`,
                    borderRadius: 12, padding: '16px 18px', borderTop: `2px solid ${theme.color}`,
                  }}>
                    {/* Link name */}
                    <div style={{ marginBottom: 10 }}>
                      <p style={{
                        color: '#ddd', fontSize: 11, fontFamily: 'monospace',
                        margin: '0 0 4px', wordBreak: 'break-all', lineHeight: 1.4,
                        display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
                      }}>{row.tracking_link}</p>
                      <span style={{ background: `${theme.color}22`, color: theme.color, borderRadius: 4, padding: '1px 6px', fontSize: 10, fontWeight: 700 }}>
                        {row.model ?? '—'}
                      </span>
                    </div>

                    {/* Stats row */}
                    <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 12 }}>
                      <div>
                        <p style={{ color: '#555', fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.5, margin: '0 0 2px' }}>Total subs</p>
                        <p style={{ color: '#fff', fontSize: 22, fontWeight: 800, fontFamily: 'monospace', margin: 0, lineHeight: 1 }}>{subsNow}</p>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        {delta !== null ? (
                          <>
                            <p style={{ color: delta > 0 ? '#22C55E' : '#EF4444', fontSize: 16, fontWeight: 700, fontFamily: 'monospace', margin: '0 0 2px' }}>
                              {delta > 0 ? '+' : ''}{delta}
                            </p>
                            <p style={{ color: '#555', fontSize: 10, margin: 0 }}>since last upload{daysSincePrev && daysSincePrev > 1 ? ` (${daysSincePrev}d ago)` : ''}</p>
                            {dailyRate && <p style={{ color: theme.color, fontSize: 10, margin: '2px 0 0', fontWeight: 600 }}>{dailyRate}/day avg</p>}
                          </>
                        ) : pts.length === 1 ? (
                          <p style={{ color: '#555', fontSize: 10, margin: 0 }}>First snapshot</p>
                        ) : (
                          <p style={{ color: '#444', fontSize: 10, margin: 0 }}>No data yet</p>
                        )}
                      </div>
                    </div>

                    {/* Sparkline */}
                    <Sparkline points={pts.map(p => p.subs_received)} color={theme.color} />

                    {/* Upload timestamps */}
                    {pts.length > 0 && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
                        <span style={{ color: '#333', fontSize: 9 }}>{format(new Date(pts[0].snapped_at), 'd MMM')}</span>
                        <span style={{ color: '#444', fontSize: 9 }}>{pts.length} snapshot{pts.length !== 1 ? 's' : ''}</span>
                        <span style={{ color: '#333', fontSize: 9 }}>{lastUpload}</span>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* ── Table view ── */}
      {!loading && !error && viewMode === 'table' && sorted.length > 0 && (
        <div style={{ background: '#111111', border: `1px solid ${theme.color}22`, borderRadius: 12, overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #222' }}>
                  <SortTh label="Tracking Link" col="tracking_link" />
                  <SortTh label="Model" col={null} />
                  <SortTh label="Date" col="start_date" />
                  {isPaidGG && <SortTh label="Deal" col={null} right />}
                  <SortTh label="Clicks" col="clicks" right />
                  <SortTh label="Subs" col="subs_received" right />
                  {theme.type === 'swap' && <SortTh label="Subs Given" col={null} right />}
                  {isPaidGG && <SortTh label="Progress" col={null} />}
                  {isPaidGG ? <SortTh label="GG Cost" col="amount_spent" right /> : <SortTh label="Promo Cost" col="amount_spent" right />}
                  <SortTh label="Earnings" col="earnings" right />
                  <SortTh label="Profit" col="profit" right />
                  <SortTh label="Sub CVR" col="subscription_cvr" right />
                  <SortTh label="Speed /day" col="speed" right />
                  <SortTh label="Spending CVR" col="spending_cvr" right />
                  <SortTh label="Fans Spent" col="fans_who_spent" right />
                  <SortTh label="CPC" col="cpc" right />
                  <SortTh label="EPC" col="epc" right />
                  <SortTh label="CPS" col="cps" right />
                  <SortTh label="AEPS" col="aeps" right />
                  <SortTh label="ROI" col="roi" right />
                  <SortTh label="Source" col={null} />
                </tr>
              </thead>
              <tbody>
                {sorted.map((row, i) => {
                  const profitNum = row.profit
                  return (
                    <tr key={row.id} style={{ borderBottom: i < sorted.length - 1 ? '1px solid #1a1a1a' : 'none' }}>
                      <td style={{ padding: '10px 14px', minWidth: 180, maxWidth: 260 }}>
                        <div style={{ color: '#ddd', wordBreak: 'break-all', lineHeight: 1.4 }}>{row.tracking_link}</div>
                      </td>
                      <td style={{ padding: '10px 14px' }}>
                        <span style={{ background: `${theme.color}22`, color: theme.color, borderRadius: 6, padding: '2px 8px', fontSize: 11, fontWeight: 600 }}>{row.model ?? '—'}</span>
                      </td>
                      <td style={{ padding: '10px 14px', color: '#666', whiteSpace: 'nowrap' }}>{row.start_date ? row.start_date.slice(0, 10) : '—'}</td>

                      {/* Deal target — inline editable, paidgg only */}
                      {isPaidGG && (
                        <td style={{ padding: '8px 14px', textAlign: 'right' }}>
                          {dealEdit[row.id] !== undefined ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 4, justifyContent: 'flex-end' }}>
                              <input
                                type="number"
                                min="0"
                                autoFocus
                                value={dealEdit[row.id]}
                                onChange={e => setDealEdit(prev => ({ ...prev, [row.id]: e.target.value }))}
                                onKeyDown={e => { if (e.key === 'Enter') saveDeal(row.id); if (e.key === 'Escape') setDealEdit(prev => { const n = { ...prev }; delete n[row.id]; return n }) }}
                                onBlur={() => saveDeal(row.id)}
                                style={{
                                  width: 70, background: '#1a1a1a', border: `1px solid ${theme.color}`,
                                  borderRadius: 6, color: '#fff', fontSize: 12, padding: '3px 7px',
                                  fontFamily: 'monospace', outline: 'none', textAlign: 'right',
                                }}
                              />
                              <span style={{ color: '#555', fontSize: 11 }}>subs</span>
                              {dealSaving[row.id] && <span style={{ color: '#555', fontSize: 10 }}>…</span>}
                            </div>
                          ) : (
                            <button
                              onClick={() => setDealEdit(prev => ({ ...prev, [row.id]: String(row.subs_agreed_receive ?? '') }))}
                              title="Click to edit"
                              style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '2px 4px', borderRadius: 4, transition: 'background 0.1s' }}
                            >
                              {(row.subs_agreed_receive ?? 0) > 0
                                ? <span style={{ color: theme.color, fontWeight: 700, fontFamily: 'monospace', fontSize: 12 }}>{row.subs_agreed_receive} subs</span>
                                : <span style={{ color: '#444', fontSize: 11, fontStyle: 'italic' }}>Set target</span>}
                            </button>
                          )}
                        </td>
                      )}

                      <td style={{ padding: '10px 14px', color: '#aaa', textAlign: 'right', fontFamily: 'monospace' }}>{row.clicks ?? 0}</td>
                      <td style={{ padding: '10px 14px', color: '#fff', textAlign: 'right', fontFamily: 'monospace', fontWeight: 700 }}>{row.subs_received ?? 0}</td>

                      {/* Subs Given — swap type only, pulled from swaps table via tracking_link */}
                      {theme.type === 'swap' && (
                        <td style={{ padding: '10px 14px', textAlign: 'right' }}>
                          {(row.subs_delivered ?? 0) > 0 ? (
                            <div>
                              <span style={{ color: '#22C55E', fontFamily: 'monospace', fontWeight: 700 }}>{row.subs_delivered}</span>
                              {row.subs_updated_at && (
                                <div style={{ fontSize: 10, color: '#444', marginTop: 2 }}>
                                  {(() => {
                                    const diff = Date.now() - new Date(row.subs_updated_at).getTime()
                                    const mins = Math.floor(diff / 60000)
                                    if (mins < 1) return 'just now'
                                    if (mins < 60) return `${mins}m ago`
                                    const hrs = Math.floor(mins / 60)
                                    if (hrs < 24) return `${hrs}h ago`
                                    return `${Math.floor(hrs / 24)}d ago`
                                  })()}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span style={{ color: '#333', fontSize: 11 }}>—</span>
                          )}
                        </td>
                      )}

                      {/* Progress bar, paidgg only */}
                      {isPaidGG && (
                        <td style={{ padding: '10px 14px', minWidth: 160 }}>
                          {(row.subs_agreed_receive ?? 0) > 0 ? (() => {
                            const pct = Math.min(100, Math.round((row.subs_received / row.subs_agreed_receive) * 100))
                            const complete = pct >= 100
                            const halfway = pct >= 50
                            const barColor = complete ? '#22C55E' : halfway ? '#F59E0B' : '#EF4444'
                            return (
                              <div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                                  <span style={{ color: '#666', fontSize: 10 }}>{row.subs_received} / {row.subs_agreed_receive}</span>
                                  <span style={{ color: barColor, fontSize: 10, fontWeight: 700 }}>{pct}%</span>
                                </div>
                                <div style={{ background: '#222', borderRadius: 999, height: 6, overflow: 'hidden', width: '100%' }}>
                                  <div style={{
                                    height: '100%', borderRadius: 999,
                                    width: `${pct}%`,
                                    background: complete
                                      ? 'linear-gradient(90deg, #22C55E, #4ADE80)'
                                      : halfway
                                        ? 'linear-gradient(90deg, #F59E0B, #FCD34D)'
                                        : 'linear-gradient(90deg, #EF4444, #F87171)',
                                    transition: 'width 0.3s ease',
                                  }} />
                                </div>
                                {complete && (
                                  <span style={{ color: '#22C55E', fontSize: 9, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5 }}>Complete</span>
                                )}
                              </div>
                            )
                          })() : <span style={{ color: '#333', fontSize: 11 }}>No target</span>}
                        </td>
                      )}

                      {/* GG Cost (paidgg, inline editable) or Promo Cost (others, static) */}
                      {isPaidGG ? (
                        <td style={{ padding: '8px 14px', textAlign: 'right' }}>
                          {costEdit[row.id] !== undefined ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 4, justifyContent: 'flex-end' }}>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                autoFocus
                                value={costEdit[row.id]}
                                onChange={e => setCostEdit(prev => ({ ...prev, [row.id]: e.target.value }))}
                                onKeyDown={e => { if (e.key === 'Enter') saveGGCost(row.id); if (e.key === 'Escape') setCostEdit(prev => { const n = { ...prev }; delete n[row.id]; return n }) }}
                                onBlur={() => saveGGCost(row.id)}
                                style={{
                                  width: 80, background: '#1a1a1a', border: `1px solid ${theme.color}`,
                                  borderRadius: 6, color: '#fff', fontSize: 12, padding: '3px 7px',
                                  fontFamily: 'monospace', outline: 'none', textAlign: 'right',
                                }}
                              />
                              {costSaving[row.id] && <span style={{ color: '#555', fontSize: 10 }}>…</span>}
                            </div>
                          ) : (
                            <button
                              onClick={() => setCostEdit(prev => ({ ...prev, [row.id]: String(row.amount_spent ?? '') }))}
                              title="Click to edit GG cost"
                              style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '2px 4px', borderRadius: 4 }}
                            >
                              {(row.amount_spent ?? 0) > 0
                                ? <span style={{ color: '#EF4444', fontFamily: 'monospace', fontSize: 12 }}>{fmt2(row.amount_spent)}</span>
                                : <span style={{ color: '#444', fontSize: 11, fontStyle: 'italic' }}>Set cost</span>}
                            </button>
                          )}
                        </td>
                      ) : (
                        <td style={{ padding: '10px 14px', color: '#EF4444', textAlign: 'right', fontFamily: 'monospace' }}>{fmt2(row.amount_spent)}</td>
                      )}

                      <td style={{ padding: '10px 14px', color: '#22C55E', textAlign: 'right', fontFamily: 'monospace' }}>{fmt2(row.earnings)}</td>
                      <td style={{ padding: '10px 14px', textAlign: 'right', fontFamily: 'monospace', fontWeight: 700, color: profitNum >= 0 ? '#22C55E' : '#EF4444' }}>{fmt2(profitNum)}</td>
                      <td style={{ padding: '10px 14px', color: '#888', textAlign: 'right', fontFamily: 'monospace' }}>{row.subscription_cvr || '—'}</td>
                      <td style={{ padding: '10px 14px', textAlign: 'right', fontFamily: 'monospace' }}>
                        <span style={{ color: row.speed > 5 ? '#22C55E' : row.speed > 2 ? '#F59E0B' : '#888' }}>{row.speed.toFixed(2)}</span>
                      </td>
                      <td style={{ padding: '10px 14px', color: '#888', textAlign: 'right', fontFamily: 'monospace' }}>{row.spending_cvr || '—'}</td>
                      <td style={{ padding: '10px 14px', color: '#aaa', textAlign: 'right', fontFamily: 'monospace' }}>{row.fans_who_spent ?? 0}</td>
                      <td style={{ padding: '10px 14px', color: '#888', textAlign: 'right', fontFamily: 'monospace' }}>{fmt4(row.cpc)}</td>
                      <td style={{ padding: '10px 14px', color: '#888', textAlign: 'right', fontFamily: 'monospace' }}>{fmt4(row.epc)}</td>
                      <td style={{ padding: '10px 14px', color: '#888', textAlign: 'right', fontFamily: 'monospace' }}>{fmt4(row.cps)}</td>
                      <td style={{ padding: '10px 14px', color: '#888', textAlign: 'right', fontFamily: 'monospace' }}>{fmt4(row.aeps)}</td>
                      <td style={{ padding: '10px 14px', color: '#888', textAlign: 'right', fontFamily: 'monospace' }}>{row.roi || '—'}</td>
                      <td style={{ padding: '10px 14px', color: '#666', whiteSpace: 'nowrap' }}>{row.source || '—'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
