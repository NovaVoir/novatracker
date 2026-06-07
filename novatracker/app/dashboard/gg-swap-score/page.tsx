'use client'

import { useEffect, useMemo, useState } from 'react'

// ── Theme ──────────────────────────────────────────────────────────────────────
const BG     = '#0a0a0a'
const CARD   = '#111111'
const BLUE   = '#3B82F6'
const GREEN  = '#22C55E'
const ORANGE = '#F97316'
const RED    = '#EF4444'
const YELLOW = '#F59E0B'
const MUTED  = '#555'

// ── Types ──────────────────────────────────────────────────────────────────────
interface SwapRow {
  id: number
  tracking_link: string
  model: string | null
  partner_or_provider: string | null
  subs_received: number
  subs_agreed_receive: number
  earnings: number
  fans_who_spent: number
  start_date: string | null
  speed: number // injected after fetch
}

interface SwapScore {
  spenders:   number  // 0–30  fans who spent — top signal for swap quality
  speed:      number  // 0–25  subs/day delivery pace
  quality:    number  // 0–25  earnings per sub ($/sub)
  completion: number  // 0–20  % of agreed subs delivered
  total:      number  // 0–100
}

// ── Benchmarks ─────────────────────────────────────────────────────────────────
// Scores are relative to the 95th-percentile of your actual swap data so that
// your best-performing swaps score near the top regardless of absolute numbers.
// Completion stays absolute (100% of agreed subs = full 20 pts) since that is
// a clear contractual standard.

interface Benchmarks {
  spenders: number  // p95 of fans_who_spent across all swaps
  speed:    number  // p95 of subs/day
  epsub:    number  // p95 of earnings per sub
}

function p95(values: number[]): number {
  const pos = values.filter(n => n > 0).sort((a, b) => a - b)
  if (pos.length === 0) return 1
  const idx = Math.ceil(pos.length * 0.95) - 1
  return pos[Math.max(0, Math.min(idx, pos.length - 1))]
}

function buildBenchmarks(rows: SwapRow[]): Benchmarks {
  return {
    spenders: Math.max(1, p95(rows.map(r => r.fans_who_spent ?? 0))),
    speed:    Math.max(0.1, p95(rows.map(r => r.speed ?? 0))),
    epsub:    Math.max(0.01, p95(rows.map(r =>
      (r.subs_received ?? 0) > 0 ? (r.earnings ?? 0) / r.subs_received : 0
    ))),
  }
}

// ── Scoring ────────────────────────────────────────────────────────────────────
function calcScore(row: SwapRow, bm: Benchmarks): SwapScore {
  const subs     = row.subs_received      ?? 0
  const target   = row.subs_agreed_receive ?? 0
  const earnings = row.earnings           ?? 0
  const spenders = row.fans_who_spent     ?? 0
  const speed    = row.speed              ?? 0

  // 1. Spenders (0–30) — relative to best seen in your data
  const spendersScore = Math.min(30, (spenders / bm.spenders) * 30)

  // 2. Speed (0–25) — relative to fastest delivery seen
  const speedScore = Math.min(25, (speed / bm.speed) * 25)

  // 3. Spend Quality (0–25) — relative to highest $/sub seen
  const epsub = subs > 0 ? earnings / subs : 0
  const qualityScore = Math.min(25, (epsub / bm.epsub) * 25)

  // 4. Completion (0–20) — kept absolute: 100% of agreed deal = full marks
  const completionScore = target > 0
    ? Math.min(20, (subs / target) * 20)
    : subs > 0 ? 10 : 5

  const total = Math.round(spendersScore + speedScore + qualityScore + completionScore)

  return {
    spenders:   Math.round(spendersScore),
    speed:      Math.round(speedScore),
    quality:    Math.round(qualityScore),
    completion: Math.round(completionScore),
    total,
  }
}

function scoreColor(score: number) {
  if (score >= 80) return GREEN
  if (score >= 60) return YELLOW
  if (score >= 40) return ORANGE
  return RED
}
function scoreLabel(score: number) {
  if (score >= 80) return 'Excellent'
  if (score >= 60) return 'Good'
  if (score >= 40) return 'Average'
  return 'Poor'
}

// ── Helpers ────────────────────────────────────────────────────────────────────
const fmt2 = (n: number) => '$' + (n || 0).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')

// ── ScoreRing ──────────────────────────────────────────────────────────────────
function ScoreRing({ score, size = 64 }: { score: number; size?: number }) {
  const color = scoreColor(score)
  const r     = (size - 8) / 2
  const circ  = 2 * Math.PI * r
  const dash  = (score / 100) * circ
  return (
    <svg width={size} height={size} style={{ flexShrink: 0 }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#222" strokeWidth={6} />
      <circle
        cx={size / 2} cy={size / 2} r={r}
        fill="none" stroke={color} strokeWidth={6}
        strokeDasharray={`${dash} ${circ - dash}`}
        strokeDashoffset={circ / 4}
        strokeLinecap="round"
        style={{ transition: 'stroke-dasharray 0.6s ease' }}
      />
      <text
        x={size / 2} y={size / 2 + 1}
        textAnchor="middle" dominantBaseline="middle"
        fill={color} fontSize={size < 60 ? 13 : 16} fontWeight={800} fontFamily="monospace"
      >
        {score}
      </text>
    </svg>
  )
}

// ── MiniBar ────────────────────────────────────────────────────────────────────
function MiniBar({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
  const pct = Math.min(100, (value / max) * 100)
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <span style={{ color: MUTED, fontSize: 10, width: 76, flexShrink: 0 }}>{label}</span>
      <div style={{ flex: 1, background: '#1a1a1a', borderRadius: 999, height: 5, overflow: 'hidden' }}>
        <div style={{ width: `${pct}%`, height: '100%', background: color, borderRadius: 999, transition: 'width 0.4s ease' }} />
      </div>
      <span style={{ color: '#666', fontSize: 10, width: 22, textAlign: 'right', flexShrink: 0 }}>{value}</span>
    </div>
  )
}

// ── StatBox ────────────────────────────────────────────────────────────────────
function StatBox({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div style={{ textAlign: 'center' }}>
      <div style={{ color: MUTED, fontSize: 10, marginBottom: 2, textTransform: 'uppercase', letterSpacing: 0.4 }}>{label}</div>
      <div style={{ color, fontSize: 14, fontWeight: 700, fontFamily: 'monospace' }}>{value}</div>
    </div>
  )
}

// ── Recommendation thresholds ─────────────────────────────────────────────────
const REBOOK_STRONG = 60  // green  — definitely rebook
const REBOOK_WEAK   = 45  // amber  — worth another try
// below REBOOK_WEAK  — red: explore new partners

function rebookTier(score: number): 'strong' | 'weak' | 'new' {
  if (score >= REBOOK_STRONG) return 'strong'
  if (score >= REBOOK_WEAK)   return 'weak'
  return 'new'
}

// ── Types ──────────────────────────────────────────────────────────────────────
type SortKey  = 'total' | 'spenders' | 'speed' | 'quality' | 'completion'
type ViewMode = 'partners' | 'models'

// ── Page ───────────────────────────────────────────────────────────────────────
export default function SwapScorePage() {
  const [rows, setRows]               = useState<SwapRow[]>([])
  const [loading, setLoading]         = useState(true)
  const [modelFilter, setModelFilter] = useState('All')
  const [sortBy, setSortBy]           = useState<SortKey>('total')
  const [viewMode, setViewMode]       = useState<ViewMode>('partners')
  const [recModel, setRecModel]       = useState('')  // recommendation panel model tab

  useEffect(() => {
    fetch('/api/assigned-links?type=swap')
      .then(r => r.json())
      .then(d => {
        const withSpeed: SwapRow[] = (d.rows ?? []).map((r: SwapRow) => ({
          ...r,
          speed: r.start_date
            ? r.subs_received / Math.max(1, Math.floor((Date.now() - new Date(r.start_date).getTime()) / 86_400_000))
            : 0,
        }))
        setRows(withSpeed)
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [])

  // ── Derived data ─────────────────────────────────────────────────────────────
  // Build benchmarks from ALL rows (not just filtered) so the reference point
  // never shifts when you switch the model filter.
  const benchmarks = useMemo(() => buildBenchmarks(rows), [rows])

  const usedModels = ['All', ...Array.from(new Set(rows.map(r => r.model).filter(Boolean) as string[]))]
  const filtered   = rows.filter(r => modelFilter === 'All' || r.model === modelFilter)

  const scored = filtered
    .map(row => ({ row, s: calcScore(row, benchmarks) }))
    .sort((a, b) => b.s[sortBy] - a.s[sortBy])

  const avgScore      = scored.length ? Math.round(scored.reduce((acc, x) => acc + x.s.total, 0) / scored.length) : 0
  const topScore      = scored[0]?.s.total ?? 0
  const totalSpenders = rows.reduce((acc, r) => acc + (r.fans_who_spent ?? 0), 0)
  const totalEarnings = rows.reduce((acc, r) => acc + (r.earnings ?? 0), 0)

  // ── Model aggregation ─────────────────────────────────────────────────────────
  const modelMap: Record<string, {
    subs: number; spenders: number; earnings: number
    speedSum: number; scoreSum: number; count: number
  }> = {}
  rows.forEach(r => {
    const m = r.model ?? 'Unknown'
    if (!modelMap[m]) modelMap[m] = { subs: 0, spenders: 0, earnings: 0, speedSum: 0, scoreSum: 0, count: 0 }
    modelMap[m].subs      += r.subs_received    ?? 0
    modelMap[m].spenders  += r.fans_who_spent   ?? 0
    modelMap[m].earnings  += r.earnings         ?? 0
    modelMap[m].speedSum  += r.speed            ?? 0
    modelMap[m].scoreSum  += calcScore(r, benchmarks).total
    modelMap[m].count     += 1
  })
  const modelSummaries = Object.entries(modelMap)
    .map(([model, d]) => ({
      model,
      subs:      d.subs,
      spenders:  d.spenders,
      earnings:  d.earnings,
      avgSpeed:  d.count > 0 ? d.speedSum / d.count : 0,
      avgScore:  d.count > 0 ? Math.round(d.scoreSum / d.count) : 0,
      count:     d.count,
    }))
    .sort((a, b) => b.avgScore - a.avgScore)

  // ── Recommendation panel data ─────────────────────────────────────────────────
  const modelNames = Array.from(new Set(rows.map(r => r.model).filter(Boolean) as string[])).sort()

  // Default recModel to the first model once data loads
  const activeRecModel = recModel || modelNames[0] || ''

  // Top 5 swap partners for the selected model, sorted by score
  const recTop5 = rows
    .filter(r => r.model === activeRecModel)
    .map(r => ({ row: r, s: calcScore(r, benchmarks) }))
    .sort((a, b) => b.s.total - a.s.total)
    .slice(0, 5)

  const bestRecScore    = recTop5[0]?.s.total ?? 0
  const allScoresLow    = recTop5.length > 0 && bestRecScore < REBOOK_WEAK
  const someScoresGood  = recTop5.some(x => x.s.total >= REBOOK_WEAK)

  // ── Render ────────────────────────────────────────────────────────────────────
  return (
    <div style={{ minHeight: '100vh', background: BG, color: '#fff', fontFamily: 'system-ui, sans-serif' }}>

      {/* ── Header ── */}
      <div style={{ padding: '32px 32px 0' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 6, flexWrap: 'wrap' }}>
          <div>
            <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800, letterSpacing: -0.5 }}>Swap Score</h1>
            <p style={{ color: MUTED, fontSize: 13, margin: '4px 0 0' }}>Quality rating for every GG Swap — ranked by partner performance</p>
          </div>

          {/* View toggle */}
          <div style={{ marginLeft: 'auto', display: 'flex', border: `1px solid ${BLUE}44`, borderRadius: 8, overflow: 'hidden' }}>
            {(['partners', 'models'] as const).map(v => (
              <button key={v} onClick={() => setViewMode(v)} style={{
                padding: '7px 18px', border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 700,
                background: viewMode === v ? BLUE : 'transparent',
                color:      viewMode === v ? '#fff' : BLUE,
                transition: 'all 0.15s',
              }}>
                {v === 'partners' ? '🔗 By Partner' : '👤 By Model'}
              </button>
            ))}
          </div>
        </div>

        {/* Hero stat chips */}
        {!loading && rows.length > 0 && (
          <div style={{ display: 'flex', gap: 14, marginTop: 22, marginBottom: 8, flexWrap: 'wrap' }}>
            {[
              { label: 'Swaps Rated',     value: String(rows.length),         color: BLUE               },
              { label: 'Average Score',   value: avgScore + '/100',            color: scoreColor(avgScore) },
              { label: 'Top Score',       value: topScore + '/100',            color: scoreColor(topScore) },
              { label: 'Total Spenders',  value: String(totalSpenders),        color: GREEN              },
              { label: 'Total Earned',    value: fmt2(totalEarnings),          color: GREEN              },
            ].map(chip => (
              <div key={chip.label} style={{ background: CARD, border: '1px solid #1e1e1e', borderRadius: 12, padding: '14px 20px', minWidth: 120 }}>
                <div style={{ color: MUTED, fontSize: 11, marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.5 }}>{chip.label}</div>
                <div style={{ color: chip.color, fontSize: 20, fontWeight: 800, fontFamily: 'monospace' }}>{chip.value}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Recommendations panel ── */}
      {!loading && modelNames.length > 0 && (
        <div style={{ padding: '24px 32px 0' }}>
          <div style={{
            background: CARD,
            border: `1px solid ${BLUE}33`,
            borderRadius: 16,
            overflow: 'hidden',
          }}>
            {/* Panel header */}
            <div style={{
              padding: '16px 24px',
              borderBottom: '1px solid #1e1e1e',
              background: BLUE + '08',
              display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap',
            }}>
              <div style={{ flex: 1 }}>
                <h2 style={{ margin: 0, fontSize: 15, fontWeight: 800, letterSpacing: -0.2 }}>
                  🎯 Who to Swap With Again
                </h2>
                <p style={{ color: MUTED, fontSize: 12, margin: '3px 0 0' }}>
                  Top 5 partners per model — green means rebook, red means find someone new
                </p>
              </div>
              {/* Model selector tabs */}
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {modelNames.map(m => (
                  <button key={m} onClick={() => setRecModel(m)} style={{
                    padding: '5px 14px', borderRadius: 999, fontSize: 12, fontWeight: 700,
                    border: 'none', cursor: 'pointer',
                    background: activeRecModel === m ? BLUE : '#1a1a1a',
                    color:      activeRecModel === m ? '#fff' : '#666',
                    transition: 'all 0.15s',
                  }}>{m}</button>
                ))}
              </div>
            </div>

            {/* Panel body */}
            <div style={{ padding: '20px 24px' }}>
              {recTop5.length === 0 ? (
                <p style={{ color: MUTED, fontSize: 13, margin: 0 }}>No swap data yet for {activeRecModel}.</p>
              ) : allScoresLow ? (
                /* All scores low — explore new partners advisory */
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <div style={{
                    background: RED + '10', border: `1px solid ${RED}33`,
                    borderRadius: 12, padding: '16px 20px',
                    display: 'flex', gap: 16, alignItems: 'flex-start',
                  }}>
                    <span style={{ fontSize: 28, flexShrink: 0 }}>🔍</span>
                    <div>
                      <p style={{ color: RED, fontSize: 14, fontWeight: 800, margin: '0 0 4px' }}>
                        Explore New Partners for {activeRecModel}
                      </p>
                      <p style={{ color: '#888', fontSize: 13, margin: 0, lineHeight: 1.5 }}>
                        None of the current swap partners for {activeRecModel} are hitting the performance threshold.
                        The best score so far is <strong style={{ color: scoreColor(bestRecScore) }}>{bestRecScore}/100</strong>.
                        We recommend seeking out fresh swap opportunities rather than rebooking existing partners.
                      </p>
                    </div>
                  </div>

                  {/* Still show the ranked list with context */}
                  <p style={{ color: MUTED, fontSize: 11, margin: '0 0 8px', textTransform: 'uppercase', letterSpacing: 0.7, fontWeight: 700 }}>Current partners — for reference</p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {recTop5.map(({ row, s }, i) => {
                      const name = row.partner_or_provider || row.tracking_link
                      return (
                        <div key={row.id} style={{
                          display: 'flex', alignItems: 'center', gap: 14,
                          padding: '10px 14px', borderRadius: 10,
                          background: '#0d0d0d', border: '1px solid #1a1a1a',
                          opacity: 0.7,
                        }}>
                          <span style={{ color: MUTED, fontSize: 12, fontWeight: 700, width: 20, flexShrink: 0 }}>#{i + 1}</span>
                          <ScoreRing score={s.total} size={36} />
                          <span style={{ color: '#aaa', fontSize: 13, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {name.length > 45 ? name.slice(0, 45) + '…' : name}
                          </span>
                          <span style={{
                            background: RED + '18', border: `1px solid ${RED}33`,
                            borderRadius: 999, padding: '3px 10px',
                            color: RED, fontSize: 11, fontWeight: 700, whiteSpace: 'nowrap',
                          }}>Find new →</span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              ) : (
                /* Mix or all good — show top 5 with individual badges */
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {!someScoresGood && (
                    <div style={{
                      background: YELLOW + '10', border: `1px solid ${YELLOW}33`,
                      borderRadius: 10, padding: '10px 16px', marginBottom: 4,
                      display: 'flex', gap: 10, alignItems: 'center',
                    }}>
                      <span>⚠️</span>
                      <p style={{ color: YELLOW, fontSize: 12, margin: 0 }}>
                        Scores are borderline for {activeRecModel} — consider exploring new partners alongside your current ones.
                      </p>
                    </div>
                  )}
                  {recTop5.map(({ row, s }, i) => {
                    const tier = rebookTier(s.total)
                    const name = row.partner_or_provider || row.tracking_link
                    const badgeColor  = tier === 'strong' ? GREEN  : tier === 'weak' ? YELLOW : RED
                    const badgeText   = tier === 'strong' ? '✓ Rebook'  : tier === 'weak' ? '↗ Worth a try' : 'Find new →'
                    const badgeBg     = badgeColor + '18'
                    const badgeBorder = badgeColor + '44'
                    return (
                      <div key={row.id} style={{
                        display: 'flex', alignItems: 'center', gap: 14,
                        padding: '12px 16px', borderRadius: 12,
                        background: tier === 'strong' ? GREEN + '06' : '#0d0d0d',
                        border: `1px solid ${tier === 'strong' ? GREEN + '22' : '#1e1e1e'}`,
                        transition: 'all 0.15s',
                      }}>
                        {/* Rank */}
                        <span style={{ color: i === 0 ? BLUE : MUTED, fontSize: 13, fontWeight: 800, width: 24, flexShrink: 0 }}>#{i + 1}</span>

                        {/* Score ring */}
                        <ScoreRing score={s.total} size={40} />

                        {/* Partner name */}
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <p style={{ color: '#ddd', fontSize: 13, fontWeight: 600, margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {name.length > 50 ? name.slice(0, 50) + '…' : name}
                          </p>
                          <p style={{ color: MUTED, fontSize: 11, margin: '2px 0 0' }}>
                            {row.subs_received ?? 0} subs · {row.fans_who_spent ?? 0} spender{row.fans_who_spent !== 1 ? 's' : ''}
                            {(row.earnings ?? 0) > 0 ? ` · ${fmt2(row.earnings)} earned` : ''}
                          </p>
                        </div>

                        {/* Rebook badge */}
                        <span style={{
                          background: badgeBg, border: `1px solid ${badgeBorder}`,
                          borderRadius: 999, padding: '5px 14px',
                          color: badgeColor, fontSize: 12, fontWeight: 800, whiteSpace: 'nowrap', flexShrink: 0,
                        }}>
                          {badgeText}
                        </span>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Filters + sort (partner view only) ── */}
      {viewMode === 'partners' && (
        <div style={{ padding: '20px 32px 0', display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          {/* Model pills */}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {usedModels.map(m => (
              <button key={m} onClick={() => setModelFilter(m)} style={{
                padding: '5px 14px', borderRadius: 999, fontSize: 12, fontWeight: 600, border: 'none', cursor: 'pointer',
                background: modelFilter === m ? BLUE : '#1a1a1a',
                color:      modelFilter === m ? '#fff' : '#666',
                transition: 'all 0.15s',
              }}>{m}</button>
            ))}
          </div>

          {/* Sort */}
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ color: MUTED, fontSize: 12 }}>Sort by</span>
            <select
              value={sortBy}
              onChange={e => setSortBy(e.target.value as SortKey)}
              style={{ background: '#1a1a1a', border: '1px solid #333', color: '#ccc', borderRadius: 8, padding: '5px 10px', fontSize: 12, cursor: 'pointer', outline: 'none' }}
            >
              <option value="total">Overall Score</option>
              <option value="spenders">Spenders</option>
              <option value="speed">Speed</option>
              <option value="quality">Spend Quality</option>
              <option value="completion">Completion</option>
            </select>
          </div>
        </div>
      )}

      {/* ── Scoring key + live benchmarks ── */}
      {!loading && rows.length > 0 && (
        <div style={{ padding: '14px 32px 0' }}>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{ color: '#3a3a3a', fontSize: 10, marginRight: 2 }}>Scored relative to your best results —</span>
            {[
              { label: 'Spenders',      max: 30, benchmark: benchmarks.spenders.toFixed(0) + ' fans',   desc: 'fans who spent' },
              { label: 'Speed',         max: 25, benchmark: benchmarks.speed.toFixed(1)    + ' subs/d',  desc: 'delivery pace' },
              { label: 'Spend Quality', max: 25, benchmark: '$' + benchmarks.epsub.toFixed(2) + '/sub',  desc: 'earnings per sub' },
              { label: 'Completion',    max: 20, benchmark: '100%',                                       desc: '% of agreed subs' },
            ].map(f => (
              <div key={f.label} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <span style={{ background: '#1a1a1a', borderRadius: 6, padding: '2px 8px', fontSize: 10, color: '#888', fontWeight: 700 }}>{f.label} /{f.max}</span>
                <span style={{ color: BLUE, fontSize: 10, fontFamily: 'monospace', fontWeight: 600 }}>{f.benchmark}</span>
                <span style={{ color: '#333', fontSize: 10 }}>{f.desc}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Content ── */}
      <div style={{ padding: '20px 32px 60px' }}>

        {loading && (
          <div style={{ color: MUTED, padding: '80px 0', textAlign: 'center', fontSize: 14 }}>Loading swap scores…</div>
        )}

        {!loading && rows.length === 0 && (
          <div style={{ color: MUTED, padding: '80px 0', textAlign: 'center', fontSize: 14 }}>
            No GG Swaps found. Assign tracking links to GG Swaps first.
          </div>
        )}

        {/* ── By Model view ── */}
        {!loading && rows.length > 0 && viewMode === 'models' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 16 }}>
            {modelSummaries.map((m, idx) => {
              const col   = scoreColor(m.avgScore)
              const lbl   = scoreLabel(m.avgScore)
              return (
                <div key={m.model} style={{
                  background: CARD,
                  border: `1px solid ${idx === 0 ? col + '55' : '#1e1e1e'}`,
                  borderRadius: 14,
                  overflow: 'hidden',
                }}>
                  {/* Card header */}
                  <div style={{
                    padding: '18px 20px',
                    borderBottom: '1px solid #1e1e1e',
                    background: idx === 0 ? col + '08' : 'transparent',
                    display: 'flex', alignItems: 'center', gap: 14,
                  }}>
                    {/* Rank */}
                    <div style={{
                      width: 32, height: 32, borderRadius: '50%', flexShrink: 0,
                      background: idx === 0 ? BLUE + '22' : '#1a1a1a',
                      border: `1px solid ${idx === 0 ? BLUE : '#333'}`,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      color: idx === 0 ? BLUE : MUTED, fontSize: 12, fontWeight: 800,
                    }}>#{idx + 1}</div>

                    <ScoreRing score={m.avgScore} size={54} />

                    <div>
                      <div style={{ color: '#fff', fontSize: 17, fontWeight: 800, marginBottom: 4 }}>{m.model}</div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <span style={{ background: col + '22', color: col, borderRadius: 6, padding: '1px 7px', fontSize: 10, fontWeight: 700 }}>{lbl}</span>
                        <span style={{ background: '#1a1a1a', color: '#666', borderRadius: 6, padding: '1px 7px', fontSize: 10, fontWeight: 600 }}>{m.count} partner{m.count !== 1 ? 's' : ''}</span>
                      </div>
                    </div>
                  </div>

                  {/* Stats grid */}
                  <div style={{ padding: '16px 20px', display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
                    {[
                      { label: 'Avg Score',   value: m.avgScore + '/100', color: col   },
                      { label: 'Total Subs',  value: m.subs.toLocaleString(), color: '#fff' },
                      { label: 'Spenders',    value: String(m.spenders),   color: m.spenders > 0 ? GREEN : MUTED },
                      { label: 'Earned',      value: fmt2(m.earnings),     color: m.earnings > 0 ? GREEN : MUTED },
                      { label: 'Avg Speed',   value: m.avgSpeed.toFixed(1) + '/d', color: '#aaa' },
                      { label: 'Partners',    value: String(m.count),      color: BLUE  },
                    ].map(s => (
                      <div key={s.label} style={{ background: '#0d0d0d', borderRadius: 8, padding: '8px 10px', textAlign: 'center' }}>
                        <div style={{ color: MUTED, fontSize: 9, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 3 }}>{s.label}</div>
                        <div style={{ color: s.color, fontSize: 13, fontWeight: 700, fontFamily: 'monospace' }}>{s.value}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* ── By Partner view ── */}
        {!loading && rows.length > 0 && viewMode === 'partners' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {scored.map(({ row, s }, idx) => {
              const col         = scoreColor(s.total)
              const lbl         = scoreLabel(s.total)
              const partnerName = row.partner_or_provider || row.tracking_link
              const pct         = (row.subs_agreed_receive ?? 0) > 0
                ? Math.min(100, Math.round((row.subs_received / row.subs_agreed_receive) * 100))
                : null
              const epsub = (row.subs_received ?? 0) > 0
                ? (row.earnings ?? 0) / row.subs_received
                : 0

              return (
                <div key={row.id} style={{
                  background: CARD,
                  border: `1px solid ${idx === 0 ? col + '44' : '#1e1e1e'}`,
                  borderRadius: 14,
                  padding: '20px 24px',
                  display: 'flex',
                  gap: 24,
                  alignItems: 'center',
                  flexWrap: 'wrap',
                }}>
                  {/* Rank bubble */}
                  <div style={{
                    width: 36, height: 36, borderRadius: '50%', flexShrink: 0,
                    background: idx === 0 ? BLUE + '22' : idx < 3 ? '#ffffff0a' : '#0d0d0d',
                    border: `1px solid ${idx === 0 ? BLUE : idx < 3 ? '#333' : '#1a1a1a'}`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: idx === 0 ? BLUE : MUTED, fontSize: 13, fontWeight: 800,
                  }}>
                    #{idx + 1}
                  </div>

                  {/* Score ring */}
                  <ScoreRing score={s.total} size={64} />

                  {/* Partner name + labels */}
                  <div style={{ minWidth: 160 }}>
                    <div style={{ color: '#ddd', fontSize: 14, fontWeight: 600, marginBottom: 4, wordBreak: 'break-all', lineHeight: 1.3 }}>
                      {partnerName.length > 42 ? partnerName.slice(0, 42) + '…' : partnerName}
                    </div>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                      {row.model && (
                        <span style={{ background: BLUE + '22', color: BLUE, borderRadius: 6, padding: '1px 7px', fontSize: 10, fontWeight: 700 }}>
                          {row.model}
                        </span>
                      )}
                      <span style={{ background: col + '22', color: col, borderRadius: 6, padding: '1px 7px', fontSize: 10, fontWeight: 700 }}>
                        {lbl}
                      </span>
                    </div>
                  </div>

                  {/* Breakdown bars */}
                  <div style={{ flex: 1, minWidth: 200, display: 'flex', flexDirection: 'column', gap: 7 }}>
                    <MiniBar label="Spenders"      value={s.spenders}   max={30} color={scoreColor(Math.round((s.spenders   / 30) * 100))} />
                    <MiniBar label="Speed"         value={s.speed}      max={25} color={scoreColor(Math.round((s.speed      / 25) * 100))} />
                    <MiniBar label="Spend Quality" value={s.quality}    max={25} color={scoreColor(Math.round((s.quality    / 25) * 100))} />
                    <MiniBar label="Completion"    value={s.completion} max={20} color={scoreColor(Math.round((s.completion / 20) * 100))} />
                  </div>

                  {/* Key stat boxes */}
                  <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', flexShrink: 0 }}>
                    <StatBox
                      label="Subs"
                      value={pct !== null ? `${row.subs_received} / ${row.subs_agreed_receive}` : String(row.subs_received ?? 0)}
                      color="#fff"
                    />
                    {pct !== null && (
                      <StatBox
                        label="Progress"
                        value={pct + '%'}
                        color={pct >= 100 ? GREEN : pct >= 50 ? YELLOW : RED}
                      />
                    )}
                    <StatBox
                      label="Spenders"
                      value={String(row.fans_who_spent ?? 0)}
                      color={(row.fans_who_spent ?? 0) > 0 ? GREEN : MUTED}
                    />
                    <StatBox
                      label="Earnings"
                      value={(row.earnings ?? 0) > 0 ? fmt2(row.earnings) : '—'}
                      color={(row.earnings ?? 0) > 0 ? GREEN : MUTED}
                    />
                    <StatBox
                      label="$/Sub"
                      value={epsub > 0 ? fmt2(epsub) : '—'}
                      color={epsub >= 5 ? GREEN : epsub > 0 ? YELLOW : MUTED}
                    />
                    <StatBox
                      label="Speed /day"
                      value={(row.speed ?? 0).toFixed(1)}
                      color="#aaa"
                    />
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
