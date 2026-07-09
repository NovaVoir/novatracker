'use client'

import { useEffect, useState } from 'react'
import { useRefreshKey } from '@/contexts/RefreshContext'

interface TrackingRow {
  id: number
  tracking_link: string
  model: string | null
  partner_or_provider: string | null
  subs_received: number
  subs_agreed_receive: number
  amount_spent: number
  earnings: number
  fans_who_spent: number
  speed: number
  start_date: string | null
  status: string | null
  assigned_to: string | null
}

interface ScoreBreakdown {
  profit: number    // 0-30
  speed: number     // 0-25
  completion: number // 0-20
  costEff: number   // 0-15
  spenders: number  // 0-10
  total: number     // 0-100
}

function calcScore(row: TrackingRow): ScoreBreakdown {
  const cost = row.amount_spent ?? 0
  const earnings = row.earnings ?? 0
  const received = row.subs_received ?? 0
  const target = row.subs_agreed_receive ?? 0
  const speed = row.speed ?? 0
  const spenders = row.fans_who_spent ?? 0

  // 1. Profitability (0–30)
  //    ROI = profit / cost. Break-even = 15pts, 100% ROI = 30pts, pure loss = 0pts.
  const profit = earnings - cost
  let profitScore: number
  if (cost === 0) {
    profitScore = earnings > 0 ? 30 : 10
  } else {
    const roi = profit / cost
    profitScore = roi >= 0
      ? Math.min(30, 15 + roi * 15)
      : Math.max(0, 15 + roi * 30)
  }

  // 2. Speed (0–25)
  //    How quickly is the agreed deal being completed relative to time elapsed?
  //    dailyCompletionRate = (received / target) / days_since_start
  //    Delivering the full deal in 2 days = 0.5/day = full marks.
  //    Falls back to raw subs/day if no deal target is set.
  let speedScore: number
  if (target > 0) {
    const startDate = row.start_date ? new Date(row.start_date) : null
    const daysSince = startDate
      ? Math.max(1, Math.floor((Date.now() - startDate.getTime()) / 86_400_000))
      : 1
    const dailyCompletionRate = (received / target) / daysSince
    // 0.5/day (full deal in 2 days) = 25pts max
    speedScore = Math.min(25, dailyCompletionRate * 50)
  } else {
    // No target set — fall back to raw subs/day, 50/day = max
    speedScore = Math.min(25, (speed / 50) * 25)
  }

  // 3. Completion (0–20)
  //    % of agreed deal delivered. No target = neutral 10pts.
  let completionScore: number
  if (target === 0) {
    completionScore = received > 0 ? 10 : 5
  } else {
    completionScore = Math.min(20, (received / target) * 20)
  }

  // 4. Cost efficiency (0–15)
  //    $1/sub = max. No subs but has cost = 0. Free = 15.
  let costEff: number
  if (cost === 0) {
    costEff = 15
  } else if (received === 0) {
    costEff = 0
  } else {
    const cps = cost / received
    costEff = Math.max(0, Math.min(15, (1 / cps) * 15))
  }

  // 5. Spenders (0–10)
  //    10+ fans who spent = full marks.
  const spendersScore = Math.min(10, spenders)

  const total = Math.round(profitScore + speedScore + completionScore + costEff + spendersScore)

  return {
    profit: Math.round(profitScore),
    speed: Math.round(speedScore),
    completion: Math.round(completionScore),
    costEff: Math.round(costEff),
    spenders: Math.round(spendersScore),
    total,
  }
}

function scoreColor(score: number): string {
  if (score >= 80) return '#22C55E'
  if (score >= 60) return '#F59E0B'
  if (score >= 40) return '#F97316'
  return '#EF4444'
}

function scoreLabel(score: number): string {
  if (score >= 80) return 'Excellent'
  if (score >= 60) return 'Good'
  if (score >= 40) return 'Average'
  return 'Poor'
}

function fmt2(n: number) {
  return '$' + n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

function ScoreRing({ score, size = 64 }: { score: number; size?: number }) {
  const color = scoreColor(score)
  const r = (size - 8) / 2
  const circ = 2 * Math.PI * r
  const dash = (score / 100) * circ
  return (
    <svg width={size} height={size} style={{ flexShrink: 0 }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#222" strokeWidth={6} />
      <circle
        cx={size / 2} cy={size / 2} r={r}
        fill="none"
        stroke={color}
        strokeWidth={6}
        strokeDasharray={`${dash} ${circ - dash}`}
        strokeDashoffset={circ / 4}
        strokeLinecap="round"
        style={{ transition: 'stroke-dasharray 0.6s ease' }}
      />
      <text x={size / 2} y={size / 2 + 1} textAnchor="middle" dominantBaseline="middle" fill={color} fontSize={size < 60 ? 13 : 16} fontWeight={800} fontFamily="monospace">
        {score}
      </text>
    </svg>
  )
}

function MiniBar({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
  const pct = Math.min(100, (value / max) * 100)
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <span style={{ color: '#555', fontSize: 10, width: 72, flexShrink: 0 }}>{label}</span>
      <div style={{ flex: 1, background: '#1a1a1a', borderRadius: 999, height: 5, overflow: 'hidden' }}>
        <div style={{ width: `${pct}%`, height: '100%', background: color, borderRadius: 999, transition: 'width 0.4s ease' }} />
      </div>
      <span style={{ color: '#666', fontSize: 10, width: 22, textAlign: 'right', flexShrink: 0 }}>{value}</span>
    </div>
  )
}

const ALL_MODELS = ['All', 'Sabrina', 'Olivia', 'Yasmin', 'Rosa', 'Emily', 'Lily', 'Mia', 'Julia', 'Luna', 'Rina', 'Yasmin Shami', 'Madison', 'Rose', 'Ami', 'Amira', 'Rosie']

type SortKey = 'total' | 'profit' | 'speed' | 'completion' | 'costEff' | 'spenders'

export default function GGScorePage() {
  const refreshKey = useRefreshKey()
  const [rows, setRows] = useState<TrackingRow[]>([])
  const [loading, setLoading] = useState(true)
  const [modelFilter, setModelFilter] = useState('All')
  const [sortBy, setSortBy] = useState<SortKey>('total')

  useEffect(() => {
    fetch('/api/tracking-links')
      .then(r => r.json())
      .then(d => {
        const paidGGs = (d.rows as TrackingRow[]).filter(r => r.assigned_to === 'paidgg')
        setRows(paidGGs)
        setLoading(false)
      })
  }, [refreshKey])

  const filtered = rows.filter(r => modelFilter === 'All' || r.model === modelFilter)
  const usedModels = ['All', ...Array.from(new Set(rows.map(r => r.model).filter(Boolean) as string[]))]

  const scored = filtered.map(row => ({ row, breakdown: calcScore(row) }))
  scored.sort((a, b) => b.breakdown[sortBy] - a.breakdown[sortBy])

  const avgScore = scored.length ? Math.round(scored.reduce((s, x) => s + x.breakdown.total, 0) / scored.length) : 0
  const topScore = scored[0]?.breakdown.total ?? 0
  const inProfit = scored.filter(x => x.row.earnings - x.row.amount_spent > 0).length

  return (
    <div style={{ minHeight: '100vh', background: '#0a0a0a', color: '#fff', fontFamily: 'system-ui, sans-serif' }}>
      {/* Header */}
      <div style={{ padding: '32px 32px 0' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginBottom: 6 }}>
          <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800, letterSpacing: -0.5 }}>GG Score</h1>
          <span style={{ color: '#555', fontSize: 13 }}>Performance rating for every Paid GG</span>
        </div>

        {/* Hero stats */}
        {!loading && scored.length > 0 && (
          <div style={{ display: 'flex', gap: 16, marginTop: 24, marginBottom: 8, flexWrap: 'wrap' }}>
            {[
              { label: 'GGs Rated', value: scored.length, color: '#FF6B00' },
              { label: 'Average Score', value: avgScore + '/100', color: scoreColor(avgScore) },
              { label: 'Top Score', value: topScore + '/100', color: scoreColor(topScore) },
              { label: 'In Profit', value: `${inProfit} / ${scored.length}`, color: '#22C55E' },
            ].map(s => (
              <div key={s.label} style={{ background: '#111', border: '1px solid #1e1e1e', borderRadius: 12, padding: '14px 20px', minWidth: 130 }}>
                <div style={{ color: '#555', fontSize: 11, marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.5 }}>{s.label}</div>
                <div style={{ color: s.color, fontSize: 22, fontWeight: 800, fontFamily: 'monospace' }}>{s.value}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Filters */}
      <div style={{ padding: '20px 32px 0', display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        {/* Model tabs */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {usedModels.map(m => (
            <button key={m} onClick={() => setModelFilter(m)} style={{
              padding: '5px 14px', borderRadius: 999, fontSize: 12, fontWeight: 600, border: 'none', cursor: 'pointer',
              background: modelFilter === m ? '#FF6B00' : '#1a1a1a',
              color: modelFilter === m ? '#fff' : '#666',
              transition: 'all 0.15s',
            }}>{m}</button>
          ))}
        </div>

        {/* Sort */}
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ color: '#555', fontSize: 12 }}>Sort by</span>
          <select
            value={sortBy}
            onChange={e => setSortBy(e.target.value as SortKey)}
            style={{ background: '#1a1a1a', border: '1px solid #333', color: '#ccc', borderRadius: 8, padding: '5px 10px', fontSize: 12, cursor: 'pointer', outline: 'none' }}
          >
            <option value="total">Overall Score</option>
            <option value="profit">Profitability</option>
            <option value="speed">Speed</option>
            <option value="completion">Completion</option>
            <option value="costEff">Cost Efficiency</option>
            <option value="spenders">Spenders</option>
          </select>
        </div>
      </div>

      {/* Scoring key */}
      <div style={{ padding: '16px 32px 0' }}>
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
          {[
            { label: 'Profitability', max: 30, desc: 'Revenue vs cost (ROI)' },
            { label: 'Speed', max: 25, desc: 'Deal completion rate vs time elapsed' },
            { label: 'Completion', max: 20, desc: '% of deal delivered' },
            { label: 'Cost Efficiency', max: 15, desc: 'Cost per sub acquired' },
            { label: 'Spenders', max: 10, desc: 'Fans who made a purchase' },
          ].map(f => (
            <div key={f.label} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ background: '#1a1a1a', borderRadius: 6, padding: '2px 8px', fontSize: 10, color: '#888', fontWeight: 700 }}>{f.label} /{f.max}</span>
              <span style={{ color: '#444', fontSize: 10 }}>{f.desc}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Leaderboard */}
      <div style={{ padding: '20px 32px 40px' }}>
        {loading ? (
          <div style={{ color: '#555', padding: '60px 0', textAlign: 'center' }}>Loading GG scores…</div>
        ) : scored.length === 0 ? (
          <div style={{ color: '#555', padding: '60px 0', textAlign: 'center' }}>No Paid GGs found. Assign tracking links to Paid GG first.</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {scored.map(({ row, breakdown }, idx) => {
              const color = scoreColor(breakdown.total)
              const label = scoreLabel(breakdown.total)
              const profit = row.earnings - row.amount_spent
              const providerName = row.partner_or_provider || row.tracking_link
              const pct = (row.subs_agreed_receive ?? 0) > 0
                ? Math.min(100, Math.round((row.subs_received / row.subs_agreed_receive) * 100))
                : null

              return (
                <div key={row.id} style={{
                  background: '#111',
                  border: `1px solid ${idx === 0 ? color + '44' : '#1e1e1e'}`,
                  borderRadius: 14,
                  padding: '20px 24px',
                  display: 'flex',
                  gap: 24,
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  position: 'relative',
                  overflow: 'hidden',
                }}>
                  {/* Rank */}
                  <div style={{
                    width: 36, height: 36, borderRadius: '50%', flexShrink: 0,
                    background: idx === 0 ? '#FF6B0022' : idx === 1 ? '#ffffff11' : idx === 2 ? '#ffffff08' : '#0d0d0d',
                    border: `1px solid ${idx === 0 ? '#FF6B00' : idx < 3 ? '#333' : '#1a1a1a'}`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: idx === 0 ? '#FF6B00' : '#555', fontSize: 13, fontWeight: 800,
                  }}>
                    #{idx + 1}
                  </div>

                  {/* Score ring */}
                  <ScoreRing score={breakdown.total} size={64} />

                  {/* Name + label */}
                  <div style={{ minWidth: 160 }}>
                    <div style={{ color: '#ddd', fontSize: 14, fontWeight: 600, marginBottom: 3, wordBreak: 'break-all' }}>
                      {providerName.length > 40 ? providerName.slice(0, 40) + '…' : providerName}
                    </div>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                      {row.model && (
                        <span style={{ background: '#FF6B0022', color: '#FF6B00', borderRadius: 6, padding: '1px 7px', fontSize: 10, fontWeight: 700 }}>
                          {row.model}
                        </span>
                      )}
                      <span style={{ background: color + '22', color, borderRadius: 6, padding: '1px 7px', fontSize: 10, fontWeight: 700 }}>
                        {label}
                      </span>
                    </div>
                  </div>

                  {/* Score breakdown bars */}
                  <div style={{ flex: 1, minWidth: 200, display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <MiniBar label="Profitability" value={breakdown.profit} max={30} color={scoreColor(Math.round((breakdown.profit / 30) * 100))} />
                    <MiniBar label="Speed" value={breakdown.speed} max={25} color={scoreColor(Math.round((breakdown.speed / 25) * 100))} />
                    <MiniBar label="Completion" value={breakdown.completion} max={20} color={scoreColor(Math.round((breakdown.completion / 20) * 100))} />
                    <MiniBar label="Cost Eff." value={breakdown.costEff} max={15} color={scoreColor(Math.round((breakdown.costEff / 15) * 100))} />
                    <MiniBar label="Spenders" value={breakdown.spenders} max={10} color={scoreColor(Math.round((breakdown.spenders / 10) * 100))} />
                  </div>

                  {/* Key stats */}
                  <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', flexShrink: 0 }}>
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ color: '#555', fontSize: 10, marginBottom: 2, textTransform: 'uppercase', letterSpacing: 0.4 }}>Subs</div>
                      <div style={{ color: '#fff', fontSize: 14, fontWeight: 700, fontFamily: 'monospace' }}>
                        {row.subs_received}{pct !== null ? <span style={{ color: '#555', fontSize: 11 }}> / {row.subs_agreed_receive}</span> : ''}
                      </div>
                      {pct !== null && (
                        <div style={{ color: pct >= 100 ? '#22C55E' : pct >= 50 ? '#F59E0B' : '#EF4444', fontSize: 10, fontWeight: 700 }}>{pct}%</div>
                      )}
                    </div>
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ color: '#555', fontSize: 10, marginBottom: 2, textTransform: 'uppercase', letterSpacing: 0.4 }}>Cost</div>
                      <div style={{ color: '#EF4444', fontSize: 14, fontWeight: 700, fontFamily: 'monospace' }}>{fmt2(row.amount_spent ?? 0)}</div>
                    </div>
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ color: '#555', fontSize: 10, marginBottom: 2, textTransform: 'uppercase', letterSpacing: 0.4 }}>Earnings</div>
                      <div style={{ color: '#22C55E', fontSize: 14, fontWeight: 700, fontFamily: 'monospace' }}>{fmt2(row.earnings ?? 0)}</div>
                    </div>
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ color: '#555', fontSize: 10, marginBottom: 2, textTransform: 'uppercase', letterSpacing: 0.4 }}>Profit</div>
                      <div style={{ color: profit >= 0 ? '#22C55E' : '#EF4444', fontSize: 14, fontWeight: 700, fontFamily: 'monospace' }}>{fmt2(profit)}</div>
                    </div>
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ color: '#555', fontSize: 10, marginBottom: 2, textTransform: 'uppercase', letterSpacing: 0.4 }}>Speed</div>
                      <div style={{ color: '#aaa', fontSize: 14, fontWeight: 700, fontFamily: 'monospace' }}>{(row.speed ?? 0).toFixed(1)}<span style={{ color: '#444', fontSize: 10 }}>/d</span></div>
                    </div>
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ color: '#555', fontSize: 10, marginBottom: 2, textTransform: 'uppercase', letterSpacing: 0.4 }}>Spenders</div>
                      <div style={{ color: '#aaa', fontSize: 14, fontWeight: 700, fontFamily: 'monospace' }}>{row.fans_who_spent ?? 0}</div>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
