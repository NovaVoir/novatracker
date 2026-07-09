'use client'

import React, { useState, useEffect } from 'react'

const ORANGE  = '#FF6B00'
const GREEN   = '#22C55E'
const PURPLE  = '#A855F7'
const BLUE    = '#3B82F6'
const BG_CARD = '#111111'

const MODELS = [
  'Sabrina', 'Emily', 'Julia', 'Lily', 'Luna',
  'Mia', 'Olivia', 'Rosa', 'Yasmin', 'Rina', 'Yasmin Shami', 'Madison',
  'Rose', 'Ami', 'Amira', 'Rosie',
]

interface PromoPerf {
  promoted_model: string
  on_account:     string
  tracking_link:  string
  has_link:       boolean
  has_data:       boolean
  subs_received:  number
  earnings:       number
  clicks:         number
  fans_who_spent: number
  profit:         number
  amount_spent:   number
}

function ModelAvatar({ name, photoUrl, size = 32 }: { name: string; photoUrl: string | null | undefined; size?: number }) {
  const initials = name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()
  return (
    <div style={{ width: size, height: size, borderRadius: '50%', overflow: 'hidden', background: '#1e1e1e', border: '1px solid #2a2a2a', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      {photoUrl
        ? <img src={photoUrl} alt={name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        : <span style={{ color: '#555', fontSize: size * 0.35, fontWeight: 700 }}>{initials}</span>
      }
    </div>
  )
}

type PerfView   = 'overview' | 'matrix' | 'by-sender' | 'by-receiver'
type PerfMetric = 'subs' | 'revenue'

function PromoPerformanceSection({ data, photos }: {
  data: PromoPerf[]
  photos: Record<string, string | null>
}) {
  const [view,           setView]          = useState<PerfView>('overview')
  const [metric,         setMetric]        = useState<PerfMetric>('subs')
  const [activeSender,   setActiveSender]  = useState(MODELS[0])
  const [activeReceiver, setActiveReceiver] = useState(MODELS[1] ?? MODELS[0])

  const fmtVal = (v: number) =>
    metric === 'subs' ? v.toLocaleString() : '$' + v.toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  const getVal = (d: PromoPerf) => metric === 'subs' ? d.subs_received : d.earnings

  const hasAnyData    = data.some(d => d.has_data)
  const totalSubs     = data.reduce((s, d) => s + d.subs_received, 0)
  const totalRevenue  = data.reduce((s, d) => s + d.earnings, 0)
  const totalLinks    = data.filter(d => d.has_link).length
  const trackedLinks  = data.filter(d => d.has_data).length

  const senderTotals: Record<string, { subs: number; revenue: number }> = {}
  for (const d of data) {
    if (!senderTotals[d.on_account]) senderTotals[d.on_account] = { subs: 0, revenue: 0 }
    senderTotals[d.on_account].subs    += d.subs_received
    senderTotals[d.on_account].revenue += d.earnings
  }

  const receiverTotals: Record<string, { subs: number; revenue: number }> = {}
  for (const d of data) {
    if (!receiverTotals[d.promoted_model]) receiverTotals[d.promoted_model] = { subs: 0, revenue: 0 }
    receiverTotals[d.promoted_model].subs    += d.subs_received
    receiverTotals[d.promoted_model].revenue += d.earnings
  }

  const topSenders   = [...MODELS].sort((a, b) => (senderTotals[b]?.[metric === 'subs' ? 'subs' : 'revenue'] ?? 0) - (senderTotals[a]?.[metric === 'subs' ? 'subs' : 'revenue'] ?? 0))
  const topReceivers = [...MODELS].sort((a, b) => (receiverTotals[b]?.[metric === 'subs' ? 'subs' : 'revenue'] ?? 0) - (receiverTotals[a]?.[metric === 'subs' ? 'subs' : 'revenue'] ?? 0))
  const matrixMax    = Math.max(1, ...data.map(d => getVal(d)))

  function heatColor(val: number) {
    if (val === 0) return { bg: '#111', text: '#333' }
    const i = val / matrixMax
    if (i > 0.75) return { bg: 'rgba(249,115,22,0.35)', text: ORANGE }
    if (i > 0.4)  return { bg: 'rgba(249,115,22,0.18)', text: '#F97316BB' }
    if (i > 0.1)  return { bg: 'rgba(249,115,22,0.08)', text: '#F9731666' }
    return { bg: '#141414', text: '#3a3a3a' }
  }

  const subBtn = (active: boolean, label: string, onClick: () => void) => (
    <button onClick={onClick} style={{ padding: '6px 14px', borderRadius: 6, border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 700, background: active ? ORANGE : '#1a1a1a', color: active ? '#fff' : '#555' }}>{label}</button>
  )

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2 style={{ color: '#fff', fontSize: 18, fontWeight: 800, margin: '0 0 4px' }}>Internal Promo Performance</h2>
          <p style={{ color: '#555', fontSize: 13, margin: 0 }}>
            How much each model generates for others through internal page promotions
            {hasAnyData && <span style={{ color: '#444', marginLeft: 8 }}>· {trackedLinks}/{totalLinks} links with data</span>}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 4, background: '#111', border: '1px solid #1a1a1a', borderRadius: 8, padding: 3 }}>
          {subBtn(metric === 'subs',    '# Subs',   () => setMetric('subs'))}
          {subBtn(metric === 'revenue', '$ Revenue', () => setMetric('revenue'))}
        </div>
      </div>

      {!hasAnyData && (
        <div style={{ background: BG_CARD, border: '1px solid #1e1e1e', borderRadius: 14, padding: '48px 28px', textAlign: 'center', marginBottom: 20 }}>
          <div style={{ fontSize: 36, marginBottom: 12 }}>📊</div>
          <p style={{ color: '#888', fontSize: 15, fontWeight: 600, margin: '0 0 8px' }}>No performance data yet</p>
          <p style={{ color: '#555', fontSize: 13, margin: '0 0 16px', lineHeight: 1.6 }}>
            Assign tracking links in <strong style={{ color: '#ccc' }}>Internal Swaps → Tracking Links</strong>, then import your Infloww export from the <strong style={{ color: '#ccc' }}>Tracking Links</strong> page.
          </p>
        </div>
      )}

      {/* View tabs */}
      <div style={{ display: 'flex', gap: 4, background: '#0d0d0d', border: '1px solid #1a1a1a', borderRadius: 10, padding: 4, marginBottom: 20, width: 'fit-content' }}>
        {([
          { key: 'overview',    label: '🏆 Overview'  },
          { key: 'matrix',      label: '⬛ Matrix'     },
          { key: 'by-sender',   label: '📤 By Sender' },
          { key: 'by-receiver', label: '📥 By Model'  },
        ] as const).map(v => (
          <button key={v.key} onClick={() => setView(v.key)} style={{ padding: '7px 16px', borderRadius: 7, border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 700, background: view === v.key ? '#1e1e1e' : 'transparent', color: view === v.key ? '#fff' : '#555' }}>
            {v.label}
          </button>
        ))}
      </div>

      {/* ══ OVERVIEW ══ */}
      {view === 'overview' && (
        <div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 24 }}>
            {[
              { label: 'Total Internal Subs',     value: totalSubs.toLocaleString(),   color: ORANGE },
              { label: 'Total Revenue Generated',  value: '$' + totalRevenue.toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ','), color: GREEN },
              { label: 'Active Promo Links',       value: String(totalLinks),           color: BLUE  },
              { label: 'Links with Data',          value: String(trackedLinks),         color: PURPLE },
            ].map(c => (
              <div key={c.label} style={{ background: BG_CARD, border: '1px solid #1a1a1a', borderRadius: 12, padding: '16px 20px' }}>
                <div style={{ color: '#555', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 6 }}>{c.label}</div>
                <div style={{ color: c.color, fontSize: 26, fontWeight: 900, fontFamily: 'monospace', letterSpacing: -1 }}>{c.value}</div>
              </div>
            ))}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            {/* Top Senders */}
            <div style={{ background: BG_CARD, border: '1px solid #1a1a1a', borderRadius: 14, overflow: 'hidden' }}>
              <div style={{ padding: '14px 20px', borderBottom: '1px solid #1a1a1a', background: '#0d0d0d' }}>
                <p style={{ color: '#fff', fontSize: 14, fontWeight: 800, margin: 0 }}>📤 Best Sending Accounts</p>
                <p style={{ color: '#555', fontSize: 11, margin: '3px 0 0' }}>Which model&apos;s page generates the most {metric === 'subs' ? 'subs' : 'revenue'} for others</p>
              </div>
              {topSenders.map((model, i) => {
                const t = senderTotals[model] ?? { subs: 0, revenue: 0 }
                const val = metric === 'subs' ? t.subs : t.revenue
                const maxVal = Math.max(1, ...Object.values(senderTotals).map(t2 => metric === 'subs' ? t2.subs : t2.revenue))
                const pct = (val / maxVal) * 100
                const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}.`
                return (
                  <div key={model} style={{ padding: '12px 20px', borderBottom: i < topSenders.length - 1 ? '1px solid #141414' : 'none' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                      <span style={{ fontSize: 14, flexShrink: 0, width: 24 }}>{medal}</span>
                      <ModelAvatar name={model} photoUrl={photos[model]} size={24} />
                      <span style={{ color: '#ccc', fontSize: 13, fontWeight: 600, flex: 1 }}>{model}</span>
                      <span style={{ color: val > 0 ? ORANGE : '#333', fontSize: 13, fontWeight: 800, fontFamily: 'monospace' }}>{fmtVal(val)}</span>
                    </div>
                    <div style={{ background: '#1a1a1a', borderRadius: 999, height: 4, overflow: 'hidden' }}>
                      <div style={{ width: `${pct}%`, height: '100%', background: val > 0 ? ORANGE : '#222', borderRadius: 999, transition: 'width 0.4s' }} />
                    </div>
                  </div>
                )
              })}
            </div>
            {/* Top Receivers */}
            <div style={{ background: BG_CARD, border: '1px solid #1a1a1a', borderRadius: 14, overflow: 'hidden' }}>
              <div style={{ padding: '14px 20px', borderBottom: '1px solid #1a1a1a', background: '#0d0d0d' }}>
                <p style={{ color: '#fff', fontSize: 14, fontWeight: 800, margin: 0 }}>📥 Best Receiving Models</p>
                <p style={{ color: '#555', fontSize: 11, margin: '3px 0 0' }}>Which model gains the most {metric === 'subs' ? 'subs' : 'revenue'} from internal promos</p>
              </div>
              {topReceivers.map((model, i) => {
                const t = receiverTotals[model] ?? { subs: 0, revenue: 0 }
                const val = metric === 'subs' ? t.subs : t.revenue
                const maxVal = Math.max(1, ...Object.values(receiverTotals).map(t2 => metric === 'subs' ? t2.subs : t2.revenue))
                const pct = (val / maxVal) * 100
                const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}.`
                return (
                  <div key={model} style={{ padding: '12px 20px', borderBottom: i < topReceivers.length - 1 ? '1px solid #141414' : 'none' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                      <span style={{ fontSize: 14, flexShrink: 0, width: 24 }}>{medal}</span>
                      <ModelAvatar name={model} photoUrl={photos[model]} size={24} />
                      <span style={{ color: '#ccc', fontSize: 13, fontWeight: 600, flex: 1 }}>{model}</span>
                      <span style={{ color: val > 0 ? GREEN : '#333', fontSize: 13, fontWeight: 800, fontFamily: 'monospace' }}>{fmtVal(val)}</span>
                    </div>
                    <div style={{ background: '#1a1a1a', borderRadius: 999, height: 4, overflow: 'hidden' }}>
                      <div style={{ width: `${pct}%`, height: '100%', background: val > 0 ? GREEN : '#222', borderRadius: 999, transition: 'width 0.4s' }} />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* ══ MATRIX ══ */}
      {view === 'matrix' && (
        <div>
          <div style={{ padding: '10px 16px', borderRadius: 8, marginBottom: 16, background: 'rgba(255,107,0,0.06)', border: '1px solid rgba(255,107,0,0.15)' }}>
            <p style={{ color: '#888', fontSize: 12, margin: 0 }}>
              <strong style={{ color: '#ccc' }}>Rows</strong> = which account the promo ran on (the sender) ·&nbsp;
              <strong style={{ color: '#ccc' }}>Columns</strong> = which model was being promoted ·&nbsp;
              <strong style={{ color: '#ccc' }}>Cells</strong> = {metric === 'subs' ? 'subs received' : 'revenue earned'}
            </p>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ borderCollapse: 'collapse', fontSize: 12, minWidth: 600 }}>
              <thead>
                <tr>
                  <th style={{ padding: '10px 14px', textAlign: 'left', color: '#555', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, borderBottom: '1px solid #1a1a1a', whiteSpace: 'nowrap', background: '#0a0a0a' }}>
                    Sending Account ↓ / Promoted →
                  </th>
                  {MODELS.map(col => (
                    <th key={col} style={{ padding: '8px 10px', textAlign: 'center', color: '#888', fontSize: 11, fontWeight: 700, borderBottom: '1px solid #1a1a1a', whiteSpace: 'nowrap', background: '#0a0a0a', minWidth: 80 }}>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                        <ModelAvatar name={col} photoUrl={photos[col]} size={22} />
                        <span>{col}</span>
                      </div>
                    </th>
                  ))}
                  <th style={{ padding: '8px 12px', textAlign: 'center', color: ORANGE, fontSize: 10, fontWeight: 800, borderBottom: '1px solid #1a1a1a', background: '#0a0a0a', whiteSpace: 'nowrap', textTransform: 'uppercase', letterSpacing: 0.6 }}>Row Total</th>
                </tr>
              </thead>
              <tbody>
                {MODELS.map((row, ri) => {
                  const rowTotal = MODELS.filter(c => c !== row).reduce((s, col) => {
                    const entry = data.find(d => d.on_account === row && d.promoted_model === col)
                    return s + (entry ? getVal(entry) : 0)
                  }, 0)
                  return (
                    <tr key={row} style={{ borderBottom: ri < MODELS.length - 1 ? '1px solid #141414' : 'none' }}>
                      <td style={{ padding: '10px 14px', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <ModelAvatar name={row} photoUrl={photos[row]} size={22} />
                          <span style={{ color: '#ccc', fontWeight: 600 }}>{row}</span>
                        </div>
                      </td>
                      {MODELS.map(col => {
                        if (col === row) return <td key={col} style={{ padding: '8px 10px', textAlign: 'center', background: '#0a0a0a' }}><span style={{ color: '#222' }}>—</span></td>
                        const entry = data.find(d => d.on_account === row && d.promoted_model === col)
                        const val = entry ? getVal(entry) : 0
                        const { bg, text } = heatColor(val)
                        return (
                          <td key={col} style={{ padding: '8px 6px', textAlign: 'center', background: bg }}>
                            <span style={{ color: text, fontWeight: 700, fontFamily: 'monospace', fontSize: 13 }}>
                              {entry?.has_link ? (val > 0 ? fmtVal(val) : entry.has_data ? '0' : '—') : <span style={{ color: '#1e1e1e' }}>·</span>}
                            </span>
                          </td>
                        )
                      })}
                      <td style={{ padding: '8px 12px', textAlign: 'center' }}>
                        <span style={{ color: rowTotal > 0 ? ORANGE : '#333', fontWeight: 800, fontFamily: 'monospace', fontSize: 13 }}>
                          {rowTotal > 0 ? fmtVal(rowTotal) : '—'}
                        </span>
                      </td>
                    </tr>
                  )
                })}
                <tr style={{ borderTop: '1px solid #2a2a2a', background: '#0a0a0a' }}>
                  <td style={{ padding: '10px 14px', color: GREEN, fontSize: 10, fontWeight: 800, textTransform: 'uppercase', letterSpacing: 0.6 }}>Col Total</td>
                  {MODELS.map(col => {
                    const colTotal = MODELS.filter(r => r !== col).reduce((s, row) => {
                      const entry = data.find(d => d.on_account === row && d.promoted_model === col)
                      return s + (entry ? getVal(entry) : 0)
                    }, 0)
                    return (
                      <td key={col} style={{ padding: '10px 6px', textAlign: 'center' }}>
                        <span style={{ color: colTotal > 0 ? GREEN : '#333', fontWeight: 800, fontFamily: 'monospace', fontSize: 13 }}>{colTotal > 0 ? fmtVal(colTotal) : '—'}</span>
                      </td>
                    )
                  })}
                  <td />
                </tr>
              </tbody>
            </table>
          </div>
          <div style={{ marginTop: 16, display: 'flex', gap: 16, alignItems: 'center' }}>
            <p style={{ color: '#444', fontSize: 11, margin: 0 }}>Heat scale:</p>
            {[
              { label: 'No link', bg: '#141414',               text: '#333'      },
              { label: 'Low',     bg: 'rgba(249,115,22,0.08)', text: '#F9731666' },
              { label: 'Mid',     bg: 'rgba(249,115,22,0.18)', text: '#F97316BB' },
              { label: 'High',    bg: 'rgba(249,115,22,0.35)', text: ORANGE      },
            ].map(s => (
              <div key={s.label} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <div style={{ width: 14, height: 14, borderRadius: 3, background: s.bg, border: '1px solid #1e1e1e' }} />
                <span style={{ color: '#444', fontSize: 11 }}>{s.label}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ══ BY SENDER ══ */}
      {view === 'by-sender' && (
        <div>
          <p style={{ color: '#555', fontSize: 13, margin: '0 0 16px' }}>Select an account to see which models it has promoted and the results.</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 20 }}>
            {MODELS.map(m => {
              const t = senderTotals[m] ?? { subs: 0, revenue: 0 }
              const val = metric === 'subs' ? t.subs : t.revenue
              const isActive = m === activeSender
              return (
                <button key={m} onClick={() => setActiveSender(m)} style={{ padding: '7px 14px', borderRadius: 8, cursor: 'pointer', border: `1px solid ${isActive ? ORANGE : '#333'}`, background: isActive ? 'rgba(255,107,0,0.12)' : 'transparent', color: isActive ? ORANGE : '#666', fontSize: 13, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 7 }}>
                  <ModelAvatar name={m} photoUrl={photos[m]} size={18} />
                  {m}
                  {val > 0 && <span style={{ fontSize: 10, fontWeight: 800, padding: '1px 6px', borderRadius: 999, background: isActive ? 'rgba(255,107,0,0.2)' : '#1a1a1a', color: isActive ? ORANGE : '#555' }}>{fmtVal(val)}</span>}
                </button>
              )
            })}
          </div>
          <div style={{ background: BG_CARD, border: '1px solid #1a1a1a', borderRadius: 14, overflow: 'hidden' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid #1a1a1a', background: '#0d0d0d', display: 'flex', alignItems: 'center', gap: 12 }}>
              <ModelAvatar name={activeSender} photoUrl={photos[activeSender]} size={36} />
              <div>
                <p style={{ color: '#fff', fontSize: 15, fontWeight: 800, margin: 0 }}>{activeSender}&apos;s account is promoting…</p>
                <p style={{ color: '#555', fontSize: 12, margin: '3px 0 0' }}>
                  Total: <span style={{ color: ORANGE, fontWeight: 700 }}>{fmtVal(metric === 'subs' ? (senderTotals[activeSender]?.subs ?? 0) : (senderTotals[activeSender]?.revenue ?? 0))}</span>
                </p>
              </div>
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ background: '#0a0a0a', borderBottom: '1px solid #1a1a1a' }}>
                  {['Promoted Model', metric === 'subs' ? 'Subs Received' : 'Revenue', 'Clicks', 'Fans Who Spent', 'Tracking Link'].map((h, i) => (
                    <th key={h} style={{ padding: '9px 16px', textAlign: i > 0 ? 'right' : 'left', color: '#555', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, whiteSpace: 'nowrap' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {MODELS.filter(m => m !== activeSender).map((promoted, i, arr) => {
                  const entry = data.find(d => d.on_account === activeSender && d.promoted_model === promoted)
                  const val = entry ? getVal(entry) : 0
                  return (
                    <tr key={promoted} style={{ borderBottom: i < arr.length - 1 ? '1px solid #141414' : 'none', background: val > 0 ? 'rgba(249,115,22,0.03)' : 'transparent' }}>
                      <td style={{ padding: '12px 16px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <ModelAvatar name={promoted} photoUrl={photos[promoted]} size={26} />
                          <span style={{ color: '#ccc', fontWeight: 600 }}>{promoted}</span>
                        </div>
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', fontFamily: 'monospace', fontWeight: 800, color: val > 0 ? ORANGE : '#333', fontSize: 15 }}>
                        {entry?.has_data ? fmtVal(val) : entry?.has_link ? <span style={{ color: '#444', fontSize: 12, fontWeight: 400 }}>Link set, no data</span> : <span style={{ color: '#333', fontSize: 12, fontWeight: 400 }}>No link</span>}
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', color: (entry?.clicks ?? 0) > 0 ? '#aaa' : '#333', fontFamily: 'monospace' }}>{entry?.has_data ? (entry.clicks || '—') : '—'}</td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', color: (entry?.fans_who_spent ?? 0) > 0 ? GREEN : '#333', fontFamily: 'monospace' }}>{entry?.has_data ? (entry.fans_who_spent || '—') : '—'}</td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', maxWidth: 200 }}>
                        {entry?.tracking_link
                          ? <a href={entry.tracking_link} target="_blank" rel="noopener noreferrer" style={{ color: '#444', fontSize: 11, fontFamily: 'monospace', textDecoration: 'none', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 180 }}
                              onMouseEnter={e => (e.currentTarget.style.color = ORANGE)}
                              onMouseLeave={e => (e.currentTarget.style.color = '#444')}
                            >{entry.tracking_link.replace(/^https?:\/\//, '').slice(0, 30)}…</a>
                          : <span style={{ color: '#333', fontSize: 12 }}>—</span>}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ══ BY RECEIVER ══ */}
      {view === 'by-receiver' && (
        <div>
          <p style={{ color: '#555', fontSize: 13, margin: '0 0 16px' }}>Select a model to see which accounts have been promoting them and how they performed.</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 20 }}>
            {MODELS.map(m => {
              const t = receiverTotals[m] ?? { subs: 0, revenue: 0 }
              const val = metric === 'subs' ? t.subs : t.revenue
              const isActive = m === activeReceiver
              return (
                <button key={m} onClick={() => setActiveReceiver(m)} style={{ padding: '7px 14px', borderRadius: 8, cursor: 'pointer', border: `1px solid ${isActive ? GREEN : '#333'}`, background: isActive ? 'rgba(34,197,94,0.10)' : 'transparent', color: isActive ? GREEN : '#666', fontSize: 13, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 7 }}>
                  <ModelAvatar name={m} photoUrl={photos[m]} size={18} />
                  {m}
                  {val > 0 && <span style={{ fontSize: 10, fontWeight: 800, padding: '1px 6px', borderRadius: 999, background: isActive ? 'rgba(34,197,94,0.15)' : '#1a1a1a', color: isActive ? GREEN : '#555' }}>{fmtVal(val)}</span>}
                </button>
              )
            })}
          </div>
          <div style={{ background: BG_CARD, border: '1px solid #1a1a1a', borderRadius: 14, overflow: 'hidden' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid #1a1a1a', background: '#0d0d0d', display: 'flex', alignItems: 'center', gap: 12 }}>
              <ModelAvatar name={activeReceiver} photoUrl={photos[activeReceiver]} size={36} />
              <div>
                <p style={{ color: '#fff', fontSize: 15, fontWeight: 800, margin: 0 }}>{activeReceiver} is being promoted by…</p>
                <p style={{ color: '#555', fontSize: 12, margin: '3px 0 0' }}>
                  Total: <span style={{ color: GREEN, fontWeight: 700 }}>{fmtVal(metric === 'subs' ? (receiverTotals[activeReceiver]?.subs ?? 0) : (receiverTotals[activeReceiver]?.revenue ?? 0))}</span>
                </p>
              </div>
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ background: '#0a0a0a', borderBottom: '1px solid #1a1a1a' }}>
                  {['Promoting Account', metric === 'subs' ? 'Subs Sent' : 'Revenue', 'Clicks', 'Fans Who Spent', 'Tracking Link'].map((h, i) => (
                    <th key={h} style={{ padding: '9px 16px', textAlign: i > 0 ? 'right' : 'left', color: '#555', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, whiteSpace: 'nowrap' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {MODELS.filter(m => m !== activeReceiver).map((sender, i, arr) => {
                  const entry = data.find(d => d.on_account === sender && d.promoted_model === activeReceiver)
                  const val = entry ? getVal(entry) : 0
                  return (
                    <tr key={sender} style={{ borderBottom: i < arr.length - 1 ? '1px solid #141414' : 'none', background: val > 0 ? 'rgba(34,197,94,0.03)' : 'transparent' }}>
                      <td style={{ padding: '12px 16px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <ModelAvatar name={sender} photoUrl={photos[sender]} size={26} />
                          <span style={{ color: '#ccc', fontWeight: 600 }}>{sender}&apos;s account</span>
                        </div>
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', fontFamily: 'monospace', fontWeight: 800, color: val > 0 ? GREEN : '#333', fontSize: 15 }}>
                        {entry?.has_data ? fmtVal(val) : entry?.has_link ? <span style={{ color: '#444', fontSize: 12, fontWeight: 400 }}>Link set, no data</span> : <span style={{ color: '#333', fontSize: 12, fontWeight: 400 }}>No link</span>}
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', color: (entry?.clicks ?? 0) > 0 ? '#aaa' : '#333', fontFamily: 'monospace' }}>{entry?.has_data ? (entry.clicks || '—') : '—'}</td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', color: (entry?.fans_who_spent ?? 0) > 0 ? ORANGE : '#333', fontFamily: 'monospace' }}>{entry?.has_data ? (entry.fans_who_spent || '—') : '—'}</td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', maxWidth: 200 }}>
                        {entry?.tracking_link
                          ? <a href={entry.tracking_link} target="_blank" rel="noopener noreferrer" style={{ color: '#444', fontSize: 11, fontFamily: 'monospace', textDecoration: 'none', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 180 }}
                              onMouseEnter={e => (e.currentTarget.style.color = GREEN)}
                              onMouseLeave={e => (e.currentTarget.style.color = '#444')}
                            >{entry.tracking_link.replace(/^https?:\/\//, '').slice(0, 30)}…</a>
                          : <span style={{ color: '#333', fontSize: 12 }}>—</span>}
                      </td>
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

export default function SwapPerformancePage() {
  const [data,    setData]    = useState<PromoPerf[]>([])
  const [photos,  setPhotos]  = useState<Record<string, string | null>>({})
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      fetch('/api/promo-performance').then(r => r.json()),
      fetch('/api/models').then(r => r.json()),
    ]).then(([perf, modelsRes]) => {
      setData(Array.isArray(perf) ? perf : [])
      const map: Record<string, string | null> = {}
      for (const m of (modelsRes.models ?? [])) map[m.name] = m.photo_url ?? null
      setPhotos(map)
      setLoading(false)
    })
  }, [])

  return (
    <div style={{ maxWidth: 1200 }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 28 }}>
        <div style={{ width: 44, height: 44, borderRadius: 10, flexShrink: 0, background: 'rgba(255,107,0,0.15)', border: '1px solid rgba(255,107,0,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <span style={{ fontSize: 20 }}>📊</span>
        </div>
        <div>
          <h1 style={{ color: '#fff', fontSize: 22, fontWeight: 800, margin: 0, letterSpacing: -0.5 }}>Swap Performance</h1>
          <p style={{ color: '#888', fontSize: 13, margin: '2px 0 0' }}>Internal promo results — who sends the most, who gains the most</p>
        </div>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', color: '#555', fontSize: 14, padding: 60 }}>Loading performance data…</div>
      ) : (
        <PromoPerformanceSection data={data} photos={photos} />
      )}
    </div>
  )
}
