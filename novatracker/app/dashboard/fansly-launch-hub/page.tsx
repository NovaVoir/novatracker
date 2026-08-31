'use client'

import { useCallback, useEffect, useState } from 'react'

// ─── Types ────────────────────────────────────────────────────────────────────

type Zone = 'green' | 'amber' | 'red' | null
type Phase = 'setup' | 'launch' | 'month1' | 'complete' | 'dropped'

interface TrackerModel {
  id: number
  modelName: string
  phase: Phase
  marketingRoute: 'sfs' | 'in_house'
  setupStartDate: string
  launchStartDate: string | null
  checklistSetup: boolean
  checklistArchie: boolean
  checklistTraffic: boolean
  notes: string
  daysInSetup: number
  daysInLaunch: number
  w1Gross: number
  w2Gross: number
  monthGross: number
  todayGross: number
  currentWeekGrossSoFar: number
  estimatedProfit: number
  monthlyCosts: number
  weeklyGreen: number
  weeklyAmber: number
  keepRaisedTarget: number
  z1: Zone
  z2: Zone
  decision: string | null
  month1Decision: string | null
  month1Outcome: string | null
  w1Done: boolean
  w2Done: boolean
  canAdvance: boolean
}

// ─── Constants ────────────────────────────────────────────────────────────────

const DECISION_LABELS: Record<string, { label: string; color: string; bg: string }> = {
  keep:           { label: 'KEEP — Proven converter',             color: '#22c55e', bg: '#22c55e18' },
  keep_monitor:   { label: 'KEEP — Monitor Month 1',             color: '#22c55e', bg: '#22c55e18' },
  keep_raised:    { label: 'KEEP — Raised target ($1,800)',       color: '#f59e0b', bg: '#f59e0b18' },
  keep_trend:     { label: 'KEEP — W2 > W1 upward trend',        color: '#22c55e', bg: '#22c55e18' },
  cut:            { label: 'CUT — Never hit green',               color: '#ef4444', bg: '#ef444418' },
  cut_immediate:  { label: 'CUT NOW — Below break even 2 weeks', color: '#ef4444', bg: '#ef444418' },
}

const MONTH1_LABELS: Record<string, { label: string; color: string; bg: string; emoji: string }> = {
  star:            { label: 'STAR — Request 2nd account',        color: '#22c55e', bg: '#22c55e18', emoji: '⭐' },
  keep_profitable: { label: 'KEEP — Profitable',                 color: '#22c55e', bg: '#22c55e18', emoji: '✅' },
  marginal:        { label: 'MARGINAL — Barely breaking even',   color: '#f97316', bg: '#f9731618', emoji: '🟠' },
  cut:             { label: 'CUT — Losing money',                color: '#ef4444', bg: '#ef444418', emoji: '❌' },
}

const OUTCOME_OPTIONS: { key: string; label: string; color: string; bg: string }[] = [
  { key: 'kept',    label: 'Keep', color: '#22c55e', bg: '#22c55e18' },
  { key: 'dropped', label: 'Drop', color: '#ef4444', bg: '#ef444418' },
]

const ZONE_COLORS: Record<NonNullable<Zone>, string> = {
  green: '#22c55e',
  amber: '#f59e0b',
  red:   '#ef4444',
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const $ = (n: number) =>
  `$${n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`

function decisionLabel(decision: string, model: TrackerModel): { label: string; color: string; bg: string } {
  const base = DECISION_LABELS[decision]
  if (!base) return { label: decision, color: '#fff', bg: 'transparent' }
  if (decision === 'keep_raised') {
    return { ...base, label: `KEEP — Raised M1 target (${$(model.keepRaisedTarget)} gross)` }
  }
  return base
}

function setupBarColor(days: number) {
  if (days <= 5) return '#22c55e'
  if (days <= 7) return '#f59e0b'
  if (days <= 9) return '#f97316'
  return '#ef4444'
}

function ZonePill({ zone, gross }: { zone: Zone; gross?: number }) {
  if (!zone) return <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.2)' }}>—</span>
  const color = ZONE_COLORS[zone]
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 5,
      background: color + '18', color, border: `1px solid ${color}44`,
      borderRadius: 5, padding: '2px 8px', fontSize: 11, fontWeight: 700,
    }}>
      <span style={{ width: 6, height: 6, borderRadius: '50%', background: color, display: 'inline-block' }} />
      {zone.toUpperCase()}
      {gross !== undefined && <span style={{ fontWeight: 400, opacity: 0.8 }}> {$(gross)}</span>}
    </span>
  )
}

function ThresholdBar({ value, amber, green, zone }: { value: number; amber: number; green: number; zone: Zone }) {
  const max = Math.max(green * 1.15, value, 1)
  const fillPct  = Math.min(100, (value / max) * 100)
  const amberPct = Math.min(99, (amber / max) * 100)
  const greenPct = Math.min(99, (green / max) * 100)
  const fillColor = zone ? ZONE_COLORS[zone] : '#6366f1'
  return (
    <div style={{ height: 6, background: 'rgba(255,255,255,0.06)', borderRadius: 3, marginTop: 5, position: 'relative' }}>
      <div style={{ width: `${fillPct}%`, height: '100%', background: fillColor, borderRadius: 3, transition: 'width .3s' }} />
      <div style={{ position: 'absolute', left: `${amberPct}%`, top: -1, bottom: -1, width: 2, background: '#f59e0b', borderRadius: 1 }} />
      <div style={{ position: 'absolute', left: `${greenPct}%`, top: -1, bottom: -1, width: 2, background: '#22c55e', borderRadius: 1 }} />
    </div>
  )
}

function ThresholdLabels({ value, amber, green, zone, dayElapsed, inProgress }: { value: number; amber: number; green: number; zone: Zone; dayElapsed: number; inProgress: boolean }) {
  const projected = inProgress && dayElapsed > 0 ? Math.round((value / dayElapsed) * 7) : null
  const needed = zone === 'green' ? null : value < amber ? amber - value : green - value
  const neededLabel = zone === 'green' ? null : value < amber ? 'to amber' : 'to green'
  const neededColor = zone === 'green' ? null : value < amber ? '#ef4444' : '#f59e0b'

  return (
    <div style={{ marginTop: 5, display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Threshold chips */}
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <span style={{ fontSize: 10, fontWeight: 700, color: '#f59e0b', letterSpacing: '0.02em' }}>
          A {$(amber)}
        </span>
        <span style={{ fontSize: 10, color: 'rgba(255,255,255,0.15)' }}>·</span>
        <span style={{ fontSize: 10, fontWeight: 700, color: '#22c55e', letterSpacing: '0.02em' }}>
          G {$(green)}
        </span>
        {projected !== null && (
          <>
            <span style={{ fontSize: 10, color: 'rgba(255,255,255,0.15)' }}>·</span>
            <span style={{ fontSize: 10, color: 'rgba(255,255,255,0.35)', fontWeight: 600 }}>
              ~{$(projected)} proj
            </span>
          </>
        )}
      </div>
      {/* Needed indicator */}
      {needed !== null && needed > 0 && (
        <span style={{ fontSize: 10, fontWeight: 700, color: neededColor ?? undefined }}>
          +{$(needed)} {neededLabel}
        </span>
      )}
      {zone === 'green' && (
        <span style={{ fontSize: 10, fontWeight: 700, color: '#22c55e' }}>✓ Green hit</span>
      )}
    </div>
  )
}

// ─── Model Row ────────────────────────────────────────────────────────────────

function ModelRow({
  model,
  onUpdate,
  onAdvance,
  onDrop,
  onReload,
}: {
  model: TrackerModel
  onUpdate: (id: number, fields: Record<string, unknown>) => void
  onAdvance: (id: number) => void
  onDrop: (id: number) => void
  onReload: () => Promise<void>
}) {

  const [expanded, setExpanded]             = useState(false)
  const [editSetupDate, setEditSetupDate]   = useState(model.setupStartDate)
  const [editLaunchDate, setEditLaunchDate] = useState(model.launchStartDate ?? '')
  const [savingDates, setSavingDates]       = useState(false)

  const isSetup   = model.phase === 'setup'
  const isLaunch  = model.phase === 'launch'
  const isMonth1  = model.phase === 'month1' || model.phase === 'complete'

  const setupColor  = setupBarColor(model.daysInSetup)
  const setupPct    = Math.min(100, Math.round((model.daysInSetup / 10) * 100))

  const dec   = model.decision     ? decisionLabel(model.decision, model)     : null
  const m1dec = model.month1Decision ? MONTH1_LABELS[model.month1Decision] : null
  const shouldCut = model.decision === 'cut' || model.decision === 'cut_immediate'
  const isStar    = model.month1Decision === 'star'

  // Border colour based on current phase outcome
  let borderColor = 'rgba(255,255,255,0.07)'
  if (isSetup && model.daysInSetup > 10) borderColor = '#ef444440'
  if (isLaunch && shouldCut)             borderColor = '#ef444440'
  if (isLaunch && dec && !shouldCut)     borderColor = '#22c55e30'
  if (isMonth1 && isStar)               borderColor = '#22c55e40'
  if (isMonth1 && model.month1Decision === 'cut') borderColor = '#ef444440'

  const inWeek1 = model.daysInLaunch < 7
  const inWeek2 = model.daysInLaunch >= 7 && model.daysInLaunch < 14

  const w1Display = inWeek1 ? model.currentWeekGrossSoFar : model.w1Gross
  const w2Display = inWeek2 ? model.currentWeekGrossSoFar : model.w2Gross

  async function saveDates() {
    setSavingDates(true)
    const fields: Record<string, unknown> = { setup_start_date: editSetupDate }
    if (!isSetup && editLaunchDate) fields.launch_start_date = editLaunchDate
    const res = await fetch('/api/fansly-launch-hub', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: model.id, ...fields }),
    })
    if (!res.ok) {
      const err = await res.json().catch(() => ({}))
      alert(`Save failed: ${err.error ?? res.statusText}`)
    } else {
      await onReload()
    }
    setSavingDates(false)
  }

  return (
    <div style={{
      background: '#0f0f0f',
      border: `1px solid ${borderColor}`,
      borderRadius: 12,
      overflow: 'hidden',
      marginBottom: 8,
    }}>
      {/* Main row */}
      <div
        style={{ display: 'grid', gridTemplateColumns: '220px 1fr 1fr 1fr 1fr 180px', gap: 0, alignItems: 'stretch', cursor: 'pointer' }}
        onClick={() => setExpanded(v => !v)}
      >
        {/* Model name */}
        <div style={{ padding: '16px 18px', borderRight: '1px solid rgba(255,255,255,0.05)', display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 32, height: 32, borderRadius: '50%', background: '#1e1e1e', border: '1px solid #2a2a2a', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 800, flexShrink: 0, color: '#fff' }}>
            {model.modelName.slice(0, 2).toUpperCase()}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: 14, color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{model.modelName}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4 }}>
              {/* Route toggle */}
              {(['sfs', 'in_house'] as const).map(r => (
                <button
                  key={r}
                  onClick={e => { e.stopPropagation(); onUpdate(model.id, { marketing_route: r }) }}
                  style={{
                    padding: '2px 7px', borderRadius: 4, fontSize: 9, fontWeight: 700, border: 'none', cursor: 'pointer',
                    background: model.marketingRoute === r ? (r === 'sfs' ? '#6366f1' : '#0ea5e9') : 'rgba(255,255,255,0.06)',
                    color: model.marketingRoute === r ? '#fff' : 'rgba(255,255,255,0.3)',
                    letterSpacing: '0.04em',
                  }}
                >
                  {r === 'sfs' ? 'SFS' : 'In-house'}
                </button>
              ))}
            </div>
          </div>
          <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.2)', flexShrink: 0 }}>{expanded ? '▲' : '▼'}</span>
        </div>

        {/* Setup */}
        <div style={{
          padding: '14px 16px', borderRight: '1px solid rgba(255,255,255,0.05)',
          background: isSetup ? 'rgba(99,102,241,0.05)' : 'transparent',
          display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 4,
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 11, color: isSetup ? '#818cf8' : 'rgba(255,255,255,0.25)', fontWeight: 600 }}>SETUP</span>
            {model.setupStartDate && (
              <span style={{ fontSize: 11, color: isSetup ? setupColor : '#22c55e', fontWeight: 700 }}>
                {isSetup ? `Day ${model.daysInSetup}/10` : '✓ Done'}
              </span>
            )}
          </div>
          {isSetup ? (
            <>
              <div style={{ height: 4, background: 'rgba(255,255,255,0.06)', borderRadius: 2 }}>
                <div style={{ width: `${setupPct}%`, height: '100%', background: setupColor, borderRadius: 2 }} />
              </div>
              <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.25)', marginTop: 2 }}>
                {[model.checklistSetup, model.checklistArchie, model.checklistTraffic].filter(Boolean).length}/3 checklist
              </div>
            </>
          ) : (
            <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.2)' }}>{model.setupStartDate}</div>
          )}
        </div>

        {/* Week 1 */}
        {(() => {
          const w1Days = !isSetup ? Math.min(model.daysInLaunch, 7) : 0
          return (
            <div style={{
              padding: '14px 16px', borderRight: '1px solid rgba(255,255,255,0.05)',
              background: isLaunch && inWeek1 ? 'rgba(245,158,11,0.05)' : 'transparent',
              display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 4,
              opacity: isSetup ? 0.35 : 1,
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 11, color: isLaunch && inWeek1 ? '#f59e0b' : 'rgba(255,255,255,0.35)', fontWeight: 600 }}>
                    WEEK 1
                  </span>
                  {!isSetup && (
                    <span style={{ fontSize: 10, fontWeight: 700, color: model.w1Done ? '#22c55e99' : '#f59e0b', background: model.w1Done ? '#22c55e18' : '#f59e0b18', borderRadius: 3, padding: '1px 5px' }}>
                      {w1Days}/7
                    </span>
                  )}
                </div>
                {!isSetup && <ZonePill zone={model.z1} />}
              </div>
              {!isSetup && (
                <>
                  <div style={{ fontSize: 18, fontWeight: 800, color: '#fff', lineHeight: 1 }}>
                    {$(w1Display)}
                  </div>
                  <ThresholdBar value={w1Display} amber={model.weeklyAmber} green={model.weeklyGreen} zone={model.z1} />
                  <ThresholdLabels
                    value={w1Display} amber={model.weeklyAmber} green={model.weeklyGreen} zone={model.z1}
                    dayElapsed={inWeek1 ? model.daysInLaunch : 7}
                    inProgress={inWeek1}
                  />
                </>
              )}
            </div>
          )
        })()}

        {/* Week 2 */}
        {(() => {
          const w2Days = model.daysInLaunch >= 7 ? Math.min(model.daysInLaunch - 7, 7) : 0
          const w2Started = model.daysInLaunch >= 7
          return (
            <div style={{
              padding: '14px 16px', borderRight: '1px solid rgba(255,255,255,0.05)',
              background: isLaunch && inWeek2 ? 'rgba(245,158,11,0.05)' : 'transparent',
              display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 4,
              opacity: isSetup || (isLaunch && inWeek1) ? 0.35 : 1,
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 11, color: isLaunch && inWeek2 ? '#f59e0b' : 'rgba(255,255,255,0.35)', fontWeight: 600 }}>
                    WEEK 2
                  </span>
                  {w2Started && (
                    <span style={{ fontSize: 10, fontWeight: 700, color: model.w2Done ? '#22c55e99' : '#f59e0b', background: model.w2Done ? '#22c55e18' : '#f59e0b18', borderRadius: 3, padding: '1px 5px' }}>
                      {w2Days}/7
                    </span>
                  )}
                </div>
                {w2Started && <ZonePill zone={model.z2} />}
              </div>
              {w2Started && (
                <>
                  <div style={{ fontSize: 18, fontWeight: 800, color: '#fff', lineHeight: 1 }}>
                    {$(w2Display)}
                  </div>
                  <ThresholdBar value={w2Display} amber={model.weeklyAmber} green={model.weeklyGreen} zone={model.z2} />
                  <ThresholdLabels
                    value={w2Display} amber={model.weeklyAmber} green={model.weeklyGreen} zone={model.z2}
                    dayElapsed={inWeek2 ? model.daysInLaunch - 7 : 7}
                    inProgress={inWeek2}
                  />
                </>
              )}
            </div>
          )
        })()}

        {/* Month 1 */}
        {(() => {
          const monthDays    = model.daysInLaunch >= 14 ? Math.min(model.daysInLaunch, 30) : 0
          const monthDone    = model.daysInLaunch >= 30
          const profitColor  = model.estimatedProfit >= 0 ? '#22c55e' : '#ef4444'
          return (
            <div style={{
              padding: '14px 16px', borderRight: '1px solid rgba(255,255,255,0.05)',
              background: isMonth1 ? 'rgba(34,197,94,0.04)' : 'transparent',
              display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 4,
              opacity: isSetup || (isLaunch && model.daysInLaunch < 14) ? 0.35 : 1,
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 11, color: isMonth1 ? '#22c55e' : 'rgba(255,255,255,0.35)', fontWeight: 600 }}>MONTH 1</span>
                  {model.daysInLaunch >= 14 && (
                    <span style={{ fontSize: 10, fontWeight: 700, color: monthDone ? '#22c55e99' : '#22c55e', background: '#22c55e18', borderRadius: 3, padding: '1px 5px' }}>
                      {monthDays}/30
                    </span>
                  )}
                </div>
                {isMonth1 && m1dec && <span style={{ fontSize: 13 }}>{m1dec.emoji}</span>}
              </div>
              {model.daysInLaunch >= 14 && (
                <>
                  <div style={{ fontSize: 18, fontWeight: 800, color: '#fff', lineHeight: 1 }}>
                    {$(model.monthGross)}
                  </div>
                  <div style={{ height: 4, background: 'rgba(255,255,255,0.06)', borderRadius: 2, marginTop: 2 }}>
                    <div style={{ width: `${Math.min(100, Math.round((monthDays / 30) * 100))}%`, height: '100%', background: '#22c55e55', borderRadius: 2 }} />
                  </div>
                  <div style={{ fontSize: 11, color: profitColor, fontWeight: 700, marginTop: 2 }}>
                    {model.estimatedProfit >= 0 ? '+' : ''}{$(model.estimatedProfit)} {monthDone ? 'profit' : 'est. profit so far'}
                  </div>
                </>
              )}
            </div>
          )
        })()}

        {/* Decision */}
        <div style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 6 }}>
          {/* 2-week decision */}
          {dec && (
            <div style={{
              background: dec.bg, border: `1px solid ${dec.color}44`,
              borderRadius: 6, padding: '5px 10px',
            }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: dec.color, lineHeight: 1.3 }}>{dec.label}</div>
            </div>
          )}
          {/* Month 1 decision */}
          {m1dec && (
            <div style={{
              background: m1dec.bg, border: `1px solid ${m1dec.color}44`,
              borderRadius: 6, padding: '5px 10px',
            }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: m1dec.color }}>{m1dec.emoji} {m1dec.label}</div>
            </div>
          )}
          {/* Month 1 outcome selector */}
          {model.daysInLaunch >= 30 && (
            model.month1Outcome ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {(() => {
                  const opt = OUTCOME_OPTIONS.find(o => o.key === model.month1Outcome)
                  return opt ? (
                    <div style={{
                      background: opt.bg, border: `1px solid ${opt.color}55`,
                      borderRadius: 6, padding: '5px 10px',
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    }}>
                      <span style={{ fontSize: 12, fontWeight: 700, color: opt.color }}>Month 1: {opt.label}</span>
                      <button
                        onClick={e => { e.stopPropagation(); onUpdate(model.id, { month1_outcome: null }) }}
                        style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.3)', cursor: 'pointer', fontSize: 11, padding: '0 2px' }}
                      >✕</button>
                    </div>
                  ) : null
                })()}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div style={{ fontSize: 10, fontWeight: 600, color: 'rgba(255,255,255,0.4)', letterSpacing: '0.05em', textTransform: 'uppercase' }}>Month 1 Outcome</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
                  {OUTCOME_OPTIONS.map(opt => (
                    <button
                      key={opt.key}
                      onClick={e => {
                        e.stopPropagation()
                        onUpdate(model.id, {
                          month1_outcome: opt.key,
                          phase: opt.key === 'dropped' ? 'dropped' : 'complete',
                        })
                      }}
                      style={{
                        padding: '5px 6px', borderRadius: 6, fontSize: 11, fontWeight: 700,
                        border: `1px solid ${opt.color}44`, background: opt.bg,
                        color: opt.color, cursor: 'pointer', textAlign: 'center',
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )
          )}
          {/* Cut/Advance actions */}
          <div style={{ display: 'flex', gap: 6, marginTop: 2 }}>
            {isSetup && (
              <button
                onClick={e => {
                  e.stopPropagation()
                  if (!model.canAdvance) {
                    const missing = [
                      !model.checklistSetup   && 'Account fully setup',
                      !model.checklistArchie  && 'Archie messaged & confirmed',
                      !model.checklistTraffic && 'Traffic guy messaged & confirmed',
                    ].filter(Boolean).join('\n• ')
                    const ok = confirm(`Some checklist items are still incomplete:\n• ${missing}\n\nAdvance to Launch anyway?`)
                    if (!ok) return
                  }
                  onAdvance(model.id)
                }}
                style={{
                  flex: 1, padding: '5px 0', borderRadius: 6, fontSize: 11, fontWeight: 700,
                  border: '1px solid #6366f1',
                  background: model.canAdvance ? '#6366f122' : '#6366f10a',
                  color: model.canAdvance ? '#818cf8' : '#6366f188',
                  cursor: 'pointer',
                }}
              >
                {model.canAdvance ? '🚀 Launch' : '🚀 Launch'}
              </button>
            )}
            {(shouldCut || model.month1Decision === 'cut') && (
              <button
                onClick={e => { e.stopPropagation(); onDrop(model.id) }}
                style={{
                  padding: '5px 10px', borderRadius: 6, fontSize: 11, fontWeight: 700,
                  border: '1px solid #ef4444', background: '#ef444418',
                  color: '#ef4444', cursor: 'pointer',
                }}
              >
                Drop
              </button>
            )}
            {!isSetup && !shouldCut && model.month1Decision !== 'cut' && (
              <button
                onClick={e => { e.stopPropagation(); onDrop(model.id) }}
                style={{
                  padding: '5px 10px', borderRadius: 6, fontSize: 11, fontWeight: 700,
                  border: '1px solid rgba(255,255,255,0.08)', background: 'transparent',
                  color: 'rgba(255,255,255,0.2)', cursor: 'pointer',
                }}
              >
                Drop
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Expanded panel — dates + checklist */}
      {expanded && (
        <div style={{ borderTop: '1px solid rgba(255,255,255,0.06)', padding: '14px 18px', background: '#0a0a0a', display: 'flex', flexDirection: 'column', gap: 14 }}>

          {/* Date editing */}
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label style={{ fontSize: 10, fontWeight: 700, color: 'rgba(255,255,255,0.35)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Setup Start Date</label>
              <input
                type="date"
                value={editSetupDate}
                onChange={e => setEditSetupDate(e.target.value)}
                onClick={e => e.stopPropagation()}
                style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 6, color: '#fff', fontSize: 12, padding: '6px 10px', outline: 'none' }}
              />
            </div>
            {!isSetup && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <label style={{ fontSize: 10, fontWeight: 700, color: 'rgba(255,255,255,0.35)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Launch Date</label>
                <input
                  type="date"
                  value={editLaunchDate}
                  onChange={e => setEditLaunchDate(e.target.value)}
                  onClick={e => e.stopPropagation()}
                  style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 6, color: '#fff', fontSize: 12, padding: '6px 10px', outline: 'none' }}
                />
              </div>
            )}
            <button
              onClick={e => { e.stopPropagation(); saveDates() }}
              disabled={savingDates}
              style={{
                padding: '6px 14px', borderRadius: 6, fontSize: 12, fontWeight: 700,
                border: '1px solid #6366f1', background: '#6366f122', color: '#818cf8',
                cursor: savingDates ? 'not-allowed' : 'pointer', opacity: savingDates ? 0.6 : 1,
              }}
            >
              {savingDates ? 'Saving…' : 'Save Dates'}
            </button>
          </div>

          {/* Checklist (setup phase only) */}
          {isSetup && (
            <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>
              {[
                { key: 'checklistSetup',   field: 'checklist_setup',   label: 'Account fully setup' },
                { key: 'checklistArchie',  field: 'checklist_archie',  label: 'Archie messaged & confirmed' },
                { key: 'checklistTraffic', field: 'checklist_traffic', label: 'Traffic guy messaged & confirmed' },
              ].map(({ key, field, label }) => {
                const checked = model[key as keyof TrackerModel] as boolean
                return (
                  <label key={key} style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                    <div
                      onClick={e => { e.stopPropagation(); onUpdate(model.id, { [field]: !checked }) }}
                      style={{
                        width: 16, height: 16, borderRadius: 4, flexShrink: 0,
                        border: `1.5px solid ${checked ? '#22c55e' : 'rgba(255,255,255,0.2)'}`,
                        background: checked ? '#22c55e22' : 'transparent',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
                      }}
                    >
                      {checked && <svg width="9" height="9" viewBox="0 0 12 12" fill="none"><path d="M2 6l3 3 5-5" stroke="#22c55e" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>}
                    </div>
                    <span style={{ fontSize: 12, color: checked ? 'rgba(255,255,255,0.8)' : 'rgba(255,255,255,0.4)' }}>{label}</span>
                  </label>
                )
              })}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ─── Model Concept Calculator ─────────────────────────────────────────────────

const ROUTE_THRESHOLDS = {
  sfs:      { weeklyAmber: 200, weeklyGreen: 410, monthStar: 1638, monthlyCosts: 508.80, label: 'SFS' },
  in_house: { weeklyAmber: 120, weeklyGreen: 320, monthStar: 1281, monthlyCosts: 288.80, label: 'In-House' },
}

function ModelConceptCalculator() {
  const [open,          setOpen]          = useState(false)
  const [route,         setRoute]         = useState<'sfs' | 'in_house'>('sfs')
  const [contractPrice, setContractPrice] = useState('')
  const [modelPct,      setModelPct]      = useState('')

  const t           = ROUTE_THRESHOLDS[route]
  const agencyPct   = 100 - (parseFloat(modelPct) || 0)
  const contract    = parseFloat(contractPrice) || 0
  const monthlyCost = t.monthlyCosts

  // Scenarios: amber / green / star (monthly gross figures)
  const scenarios = [
    { key: 'amber', label: 'Amber Performance', color: '#f59e0b', gross: t.weeklyAmber * 4.33, desc: `${$(Math.round(t.weeklyAmber))}/wk` },
    { key: 'green', label: 'Green Performance', color: '#22c55e', gross: t.weeklyGreen * 4.33, desc: `${$(Math.round(t.weeklyGreen))}/wk` },
    { key: 'star',  label: 'Star Performance',  color: '#818cf8', gross: t.monthStar,           desc: `Star month` },
  ]

  // Break-even gross = point where monthly profit = 0
  const breakEvenMonthly = agencyPct > 0 ? monthlyCost / (agencyPct / 100) : Infinity
  const breakEvenWeekly  = breakEvenMonthly / 4.33

  const hasInputs = parseFloat(modelPct) > 0

  // Timeline: cumulative P&L for the green scenario over N months
  const greenScenario  = scenarios[1]
  const greenAgencyRev = greenScenario.gross * (agencyPct / 100)
  const greenMonthlyProfit = greenAgencyRev - monthlyCost
  const maxTimelineMonths = 12

  const timelineMonths = Array.from({ length: maxTimelineMonths }, (_, i) => {
    const cumulative = greenMonthlyProfit * (i + 1) - contract
    return { month: i + 1, cumulative }
  })
  const breakEvenMonth = contract > 0 && greenMonthlyProfit > 0
    ? Math.ceil(contract / greenMonthlyProfit)
    : greenMonthlyProfit > 0 ? 0 : null

  const maxCumulative = Math.max(...timelineMonths.map(m => Math.abs(m.cumulative)), 1)

  return (
    <div style={{ marginBottom: 24, border: '1px solid rgba(129,140,248,0.2)', borderRadius: 14, overflow: 'hidden' }}>
      {/* Toggle header */}
      <button
        onClick={() => setOpen(v => !v)}
        style={{
          width: '100%', background: open ? '#0f0f1a' : '#0a0a14', border: 'none',
          padding: '14px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          cursor: 'pointer', color: '#fff',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 16 }}>🧮</span>
          <span style={{ fontSize: 14, fontWeight: 700 }}>Model Concept Calculator</span>
          <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.35)', fontWeight: 400 }}>
            — enter a deal to see your profit timeline before signing
          </span>
        </div>
        <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: 12 }}>{open ? '▲ Collapse' : '▼ Expand'}</span>
      </button>

      {open && (
        <div style={{ background: '#0f0f1a', padding: '20px 24px' }}>

          {/* ── Inputs ── */}
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginBottom: 24, alignItems: 'flex-end' }}>
            {/* Route */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={{ fontSize: 11, color: 'rgba(255,255,255,0.4)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Marketing Route</label>
              <div style={{ display: 'flex', borderRadius: 8, overflow: 'hidden', border: '1px solid rgba(255,255,255,0.1)' }}>
                {(['sfs', 'in_house'] as const).map(r => (
                  <button key={r} onClick={() => setRoute(r)} style={{
                    padding: '9px 16px', border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 700,
                    background: route === r ? '#6366f1' : 'rgba(255,255,255,0.04)',
                    color: route === r ? '#fff' : 'rgba(255,255,255,0.4)',
                  }}>
                    {ROUTE_THRESHOLDS[r].label}
                  </button>
                ))}
              </div>
            </div>

            {/* Contract price */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={{ fontSize: 11, color: 'rgba(255,255,255,0.4)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Contract / Upfront Cost ($)</label>
              <div style={{ position: 'relative' }}>
                <span style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'rgba(255,255,255,0.4)', fontSize: 13 }}>$</span>
                <input
                  type="number" min="0" placeholder="0"
                  value={contractPrice}
                  onChange={e => setContractPrice(e.target.value)}
                  style={{
                    background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.12)',
                    borderRadius: 8, color: '#fff', fontSize: 14, fontWeight: 600,
                    padding: '9px 12px 9px 24px', outline: 'none', width: 140,
                  }}
                />
              </div>
            </div>

            {/* Model % */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={{ fontSize: 11, color: 'rgba(255,255,255,0.4)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Model's Cut (%)</label>
              <div style={{ position: 'relative' }}>
                <input
                  type="number" min="0" max="99" placeholder="70"
                  value={modelPct}
                  onChange={e => setModelPct(e.target.value)}
                  style={{
                    background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.12)',
                    borderRadius: 8, color: '#fff', fontSize: 14, fontWeight: 600,
                    padding: '9px 28px 9px 12px', outline: 'none', width: 100,
                  }}
                />
                <span style={{ position: 'absolute', right: 11, top: '50%', transform: 'translateY(-50%)', color: 'rgba(255,255,255,0.4)', fontSize: 13 }}>%</span>
              </div>
            </div>

            {/* Agency cut summary */}
            {hasInputs && (
              <div style={{ background: '#6366f115', border: '1px solid #6366f144', borderRadius: 10, padding: '10px 16px', display: 'flex', gap: 20 }}>
                <div>
                  <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.4)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 2 }}>Your Cut</div>
                  <div style={{ color: '#818cf8', fontSize: 18, fontWeight: 800 }}>{agencyPct.toFixed(0)}%</div>
                </div>
                <div>
                  <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.4)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 2 }}>Monthly Fixed Costs</div>
                  <div style={{ color: '#f87171', fontSize: 18, fontWeight: 800 }}>{$(monthlyCost)}</div>
                </div>
                <div>
                  <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.4)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 2 }}>Break-Even Gross</div>
                  <div style={{ color: '#f59e0b', fontSize: 18, fontWeight: 800 }}>
                    {agencyPct > 0 ? `${$(Math.round(breakEvenWeekly))}/wk` : '—'}
                  </div>
                </div>
              </div>
            )}
          </div>

          {hasInputs && (
            <>
              {/* ── Scenario cards ── */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14, marginBottom: 24 }}>
                {scenarios.map(s => {
                  const agencyRev    = s.gross * (agencyPct / 100)
                  const monthProfit  = agencyRev - monthlyCost
                  const isProfitable = monthProfit > 0
                  const mthsToRecover = contract > 0 && isProfitable
                    ? Math.ceil(contract / monthProfit)
                    : isProfitable ? 0 : null

                  return (
                    <div key={s.key} style={{
                      background: `${s.color}08`, border: `1px solid ${s.color}33`,
                      borderRadius: 12, padding: '16px 18px',
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                        <span style={{ fontSize: 12, fontWeight: 700, color: s.color, textTransform: 'uppercase', letterSpacing: 0.5 }}>{s.label}</span>
                        <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)', background: 'rgba(255,255,255,0.05)', borderRadius: 5, padding: '2px 7px' }}>{s.desc}</span>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 12 }}>
                        {[
                          { label: 'Monthly Gross',  value: $(Math.round(s.gross)),   color: 'rgba(255,255,255,0.7)' },
                          { label: 'Your Revenue',   value: $(Math.round(agencyRev)), color: '#818cf8' },
                          { label: 'Fixed Costs',    value: `-${$(monthlyCost)}`,      color: '#f87171' },
                          { label: 'Monthly Profit', value: `${monthProfit >= 0 ? '+' : ''}${$(Math.round(monthProfit))}`, color: isProfitable ? '#22c55e' : '#ef4444' },
                        ].map(row => (
                          <div key={row.label}>
                            <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.35)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 2 }}>{row.label}</div>
                            <div style={{ fontSize: 15, fontWeight: 800, color: row.color }}>{row.value}</div>
                          </div>
                        ))}
                      </div>
                      <div style={{
                        borderTop: '1px solid rgba(255,255,255,0.07)', paddingTop: 10, marginTop: 4,
                      }}>
                        {!isProfitable ? (
                          <div style={{ color: '#ef4444', fontSize: 12, fontWeight: 700 }}>✕ Not profitable at this deal — costs exceed revenue</div>
                        ) : mthsToRecover === 0 ? (
                          <div style={{ color: '#22c55e', fontSize: 12, fontWeight: 700 }}>✓ No upfront cost — profitable from month 1</div>
                        ) : (
                          <div>
                            <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.35)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 2 }}>Contract Recovered</div>
                            <div style={{ color: s.color, fontSize: 16, fontWeight: 800 }}>
                              {mthsToRecover} month{mthsToRecover !== 1 ? 's' : ''}
                              <span style={{ color: 'rgba(255,255,255,0.3)', fontSize: 11, fontWeight: 400, marginLeft: 6 }}>
                                ({$(Math.round(monthProfit))}/mo profit)
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* ── Timeline (green scenario) ── */}
              {contract > 0 && (
                <div style={{ background: 'rgba(255,255,255,0.03)', borderRadius: 12, padding: '16px 20px', marginBottom: 16 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                    <div>
                      <div style={{ fontSize: 12, fontWeight: 700, color: 'rgba(255,255,255,0.7)', marginBottom: 2 }}>Cumulative P&L — Green Scenario</div>
                      <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)' }}>
                        {$(Math.round(t.weeklyGreen))}/wk performance · {agencyPct.toFixed(0)}% cut · {$(monthlyCost)}/mo costs
                      </div>
                    </div>
                    {breakEvenMonth !== null && (
                      <div style={{ background: '#22c55e15', border: '1px solid #22c55e44', borderRadius: 8, padding: '6px 12px', textAlign: 'right' }}>
                        <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.4)', fontWeight: 600, textTransform: 'uppercase' }}>Break-Even</div>
                        <div style={{ color: '#22c55e', fontWeight: 800, fontSize: 16 }}>Month {breakEvenMonth}</div>
                      </div>
                    )}
                    {breakEvenMonth === null && (
                      <div style={{ background: '#ef444415', border: '1px solid #ef444444', borderRadius: 8, padding: '6px 12px', textAlign: 'right' }}>
                        <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.4)', fontWeight: 600, textTransform: 'uppercase' }}>Break-Even</div>
                        <div style={{ color: '#ef4444', fontWeight: 800, fontSize: 14 }}>Never (loss)</div>
                      </div>
                    )}
                  </div>
                  {/* Bar chart */}
                  <div style={{ display: 'flex', gap: 6, alignItems: 'flex-end', height: 80 }}>
                    {timelineMonths.map(({ month, cumulative }) => {
                      const isPositive    = cumulative >= 0
                      const barHeight     = Math.max(4, Math.abs(cumulative) / maxCumulative * 70)
                      const isBreakEven   = breakEvenMonth !== null && month === breakEvenMonth
                      return (
                        <div key={month} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }} title={`Month ${month}: ${cumulative >= 0 ? '+' : ''}${$(Math.round(cumulative))}`}>
                          <div style={{ fontSize: 9, color: isPositive ? '#22c55e' : '#ef4444', fontWeight: 700, minHeight: 14, display: 'flex', alignItems: 'flex-end' }}>
                            {Math.abs(cumulative) >= 1000 ? `${cumulative >= 0 ? '+' : '-'}${$(Math.round(Math.abs(cumulative) / 1000))}k`.replace('$', '$') : `${cumulative >= 0 ? '+' : ''}${$(Math.round(cumulative))}`}
                          </div>
                          <div style={{
                            width: '100%', height: barHeight,
                            background: isPositive ? '#22c55e' : '#ef4444',
                            borderRadius: '3px 3px 0 0',
                            opacity: isBreakEven ? 1 : 0.6,
                            border: isBreakEven ? `1px solid ${isPositive ? '#22c55e' : '#ef4444'}` : 'none',
                            boxShadow: isBreakEven ? `0 0 8px ${isPositive ? '#22c55e' : '#ef4444'}88` : 'none',
                          }} />
                          <div style={{ fontSize: 9, color: 'rgba(255,255,255,0.25)', marginTop: 2 }}>M{month}</div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* ── Verdict ── */}
              {(() => {
                const greenProfit = scenarios[1].gross * (agencyPct / 100) - monthlyCost
                const amberProfit = scenarios[0].gross * (agencyPct / 100) - monthlyCost
                if (agencyPct <= 0) return null
                if (amberProfit <= 0) {
                  return (
                    <div style={{ background: '#ef444410', border: '1px solid #ef444440', borderRadius: 10, padding: '12px 16px', display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                      <span style={{ fontSize: 20 }}>🚫</span>
                      <div>
                        <div style={{ fontWeight: 700, color: '#ef4444', fontSize: 13, marginBottom: 3 }}>Don't sign this deal</div>
                        <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: 12, lineHeight: 1.5 }}>
                          Even at amber performance ({$(Math.round(t.weeklyAmber))}/wk) you'd be losing {$(Math.round(Math.abs(amberProfit)))}/mo. The model's cut leaves you below break-even.
                          {agencyPct < 25 && ' Consider renegotiating — you need at least a higher agency percentage to cover fixed costs.'}
                        </div>
                      </div>
                    </div>
                  )
                }
                if (greenProfit > 0 && amberProfit > 0) {
                  const mths = contract > 0 ? Math.ceil(contract / greenProfit) : 0
                  return (
                    <div style={{ background: '#22c55e10', border: '1px solid #22c55e40', borderRadius: 10, padding: '12px 16px', display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                      <span style={{ fontSize: 20 }}>✅</span>
                      <div>
                        <div style={{ fontWeight: 700, color: '#22c55e', fontSize: 13, marginBottom: 3 }}>Solid deal — profitable even at amber</div>
                        <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: 12, lineHeight: 1.5 }}>
                          At green performance you clear {$(Math.round(greenProfit))}/mo profit
                          {contract > 0 ? ` and recover your ${$(contract)} contract in ${mths} month${mths !== 1 ? 's' : ''}` : ''}.
                          Even at minimum amber performance you still make {$(Math.round(amberProfit))}/mo.
                        </div>
                      </div>
                    </div>
                  )
                }
                return (
                  <div style={{ background: '#f59e0b10', border: '1px solid #f59e0b40', borderRadius: 10, padding: '12px 16px', display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                    <span style={{ fontSize: 20 }}>⚠️</span>
                    <div>
                      <div style={{ fontWeight: 700, color: '#f59e0b', fontSize: 13, marginBottom: 3 }}>Risky — needs green to be worth it</div>
                      <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: 12, lineHeight: 1.5 }}>
                        At amber performance you'd lose {$(Math.round(Math.abs(amberProfit)))}/mo, but green performance yields {$(Math.round(greenProfit))}/mo profit
                        {contract > 0 ? ` (contract recovered in ${Math.ceil(contract / greenProfit)} months)` : ''}.
                        Only sign if you're confident in strong initial performance.
                      </div>
                    </div>
                  </div>
                )
              })()}
            </>
          )}

          {!hasInputs && (
            <div style={{ color: 'rgba(255,255,255,0.25)', fontSize: 13, textAlign: 'center', padding: '12px 0' }}>
              Enter the model's cut percentage above to see the profit breakdown
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function FanslyLaunchHub() {
  const [models, setModels]           = useState<TrackerModel[]>([])
  const [available, setAvailable]     = useState<string[]>([])
  const [loading, setLoading]         = useState(true)
  const [error, setError]             = useState<string | null>(null)
  const [showDropped, setShowDropped] = useState(false)
  const [addName, setAddName]         = useState('')
  const [addPhase, setAddPhase]       = useState<'setup' | 'launch'>('setup')
  const [addDays, setAddDays]         = useState(0)
  const [adding, setAdding]           = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`/api/fansly-launch-hub?t=${Date.now()}`, { cache: 'no-store' })
      if (!res.ok) throw new Error(await res.text())
      const d = await res.json()
      setModels(d.models ?? [])
      setAvailable(d.availableModels ?? [])
      if (d._debug) console.warn('NIKI DEBUG', JSON.stringify(d._debug))
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const patch = useCallback(async (id: number, fields: Record<string, unknown>) => {
    // Optimistic update so the tick shows instantly
    setModels(prev => prev.map(m => m.id === id ? { ...m, ...fields } : m))
    const res = await fetch('/api/fansly-launch-hub', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, ...fields }),
    })
    if (!res.ok) {
      const err = await res.json().catch(() => ({}))
      alert(`Save failed: ${err.error ?? res.statusText}`)
      await load() // revert to real DB state on failure
    }
  }, [load])

  const handleAdvance = (id: number) => patch(id, { phase: 'launch' })
  const handleDrop    = (id: number) => patch(id, { phase: 'dropped' })

  const handleAddModel = async () => {
    if (!addName) return
    setAdding(true)
    try {
      const res = await fetch('/api/fansly-launch-hub', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model_name: addName, phase: addPhase, days_in_phase: addDays }),
      })
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        setError(body.error ?? `Add failed (HTTP ${res.status})`)
        setAdding(false)
        return
      }
      setAddName('')
      setAddPhase('setup')
      setAddDays(0)
      await load()
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Add failed')
    } finally {
      setAdding(false)
    }
  }

  const activeModels  = models.filter(m => m.phase !== 'dropped')
  const droppedModels = models.filter(m => m.phase === 'dropped')

  const setupModels  = activeModels.filter(m => m.phase === 'setup')
  const launchModels = activeModels.filter(m => m.phase === 'launch')
  const month1Models = activeModels.filter(m => m.phase === 'month1' || m.phase === 'complete')

  const totalMonthRev = [...launchModels, ...month1Models].reduce((s, m) => s + m.monthGross, 0)
  const greenModels   = [...launchModels, ...month1Models].filter(m => m.z1 === 'green' || m.z2 === 'green').length

  if (loading) {
    return (
      <div style={{ padding: '48px 24px', textAlign: 'center', color: 'rgba(255,255,255,0.4)' }}>
        Loading Fansly Launch Hub…
      </div>
    )
  }

  if (error) {
    return (
      <div style={{ padding: 24, background: '#1a0a0a', borderRadius: 10, color: '#f87171', fontSize: 13 }}>
        {error}
        <button onClick={() => { setError(null); load() }} style={{ marginLeft: 12, color: '#818cf8', background: 'none', border: 'none', cursor: 'pointer' }}>Retry</button>
      </div>
    )
  }

  return (
    <div style={{ padding: '24px 28px', fontFamily: 'inherit', color: '#fff' }}>

      {/* Header */}
      <div style={{ marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
          <img src="/fansly-logo.png" alt="Fansly" width={22} height={22} style={{ objectFit: 'contain' }} />
          <h1 style={{ fontSize: 22, fontWeight: 800, margin: 0, letterSpacing: -0.3 }}>Fansly Launch Hub</h1>
        </div>
        <p style={{ margin: 0, fontSize: 13, color: 'rgba(255,255,255,0.4)' }}>
          Setup → Week 1 → Week 2 → Month 1 — all models, all phases at a glance
        </p>
      </div>

      {/* Model Concept Calculator */}
      <ModelConceptCalculator />

      {/* Summary strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 10, marginBottom: 24 }}>
        {[
          { label: 'In Setup',  value: setupModels.length,              color: '#6366f1' },
          { label: 'In Launch', value: launchModels.length,             color: '#f59e0b' },
          { label: 'Month 1',   value: month1Models.length,             color: '#22c55e' },
          { label: 'Hit Green', value: greenModels,                     color: '#22c55e' },
          { label: 'Month Rev', value: $(Math.round(totalMonthRev)),    color: '#22c55e' },
          { label: 'Dropped',   value: droppedModels.length,            color: '#ef4444' },
        ].map(s => (
          <div key={s.label} style={{ background: '#111', borderRadius: 10, padding: '14px 16px', border: `1px solid ${s.color}22` }}>
            <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.4)', marginBottom: 4, fontWeight: 500 }}>{s.label}</div>
            <div style={{ fontSize: 20, fontWeight: 800, color: s.color }}>{s.value}</div>
          </div>
        ))}
      </div>

      {/* Column headers */}
      {activeModels.length > 0 && (
        <div style={{
          display: 'grid', gridTemplateColumns: '220px 1fr 1fr 1fr 1fr 180px',
          gap: 0, padding: '6px 0 8px', marginBottom: 4,
        }}>
          {['MODEL', 'SETUP', 'WEEK 1', 'WEEK 2', 'MONTH 1', 'DECISION'].map(h => (
            <div key={h} style={{ padding: '0 16px', fontSize: 10, fontWeight: 700, color: 'rgba(255,255,255,0.25)', letterSpacing: '0.06em' }}>{h}</div>
          ))}
        </div>
      )}

      {/* Setup models */}
      {setupModels.length > 0 && (
        <div style={{ marginBottom: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, paddingLeft: 2 }}>
            <span style={{ fontSize: 10, background: '#6366f133', color: '#818cf8', border: '1px solid #6366f155', borderRadius: 4, padding: '2px 8px', fontWeight: 700, letterSpacing: 0.5 }}>SETUP</span>
            <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)' }}>{setupModels.length} model{setupModels.length !== 1 ? 's' : ''} · click row to expand</span>
          </div>
          {setupModels.map(m => (
            <ModelRow key={m.id} model={m} onUpdate={patch} onAdvance={handleAdvance} onDrop={handleDrop} onReload={load} />
          ))}
        </div>
      )}

      {/* Launch models */}
      {launchModels.length > 0 && (
        <div style={{ marginBottom: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, paddingLeft: 2 }}>
            <span style={{ fontSize: 10, background: '#f59e0b1a', color: '#f59e0b', border: '1px solid #f59e0b44', borderRadius: 4, padding: '2px 8px', fontWeight: 700, letterSpacing: 0.5 }}>LAUNCH</span>
            <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)' }}>{launchModels.length} model{launchModels.length !== 1 ? 's' : ''} · Weeks 1 & 2</span>
          </div>
          {launchModels.map(m => (
            <ModelRow key={m.id} model={m} onUpdate={patch} onAdvance={handleAdvance} onDrop={handleDrop} onReload={load} />
          ))}
        </div>
      )}

      {/* Month 1 models */}
      {month1Models.length > 0 && (
        <div style={{ marginBottom: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, paddingLeft: 2 }}>
            <span style={{ fontSize: 10, background: '#22c55e1a', color: '#22c55e', border: '1px solid #22c55e44', borderRadius: 4, padding: '2px 8px', fontWeight: 700, letterSpacing: 0.5 }}>MONTH 1</span>
            <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)' }}>{month1Models.length} model{month1Models.length !== 1 ? 's' : ''} · Full month assessment</span>
          </div>
          {month1Models.map(m => (
            <ModelRow key={m.id} model={m} onUpdate={patch} onAdvance={handleAdvance} onDrop={handleDrop} onReload={load} />
          ))}
        </div>
      )}

      {activeModels.length === 0 && (
        <p style={{ color: 'rgba(255,255,255,0.3)', fontSize: 13, marginBottom: 24 }}>No active models yet — add one below.</p>
      )}

      {/* ── ADD MODEL ── */}
      <div style={{ background: '#111', borderRadius: 12, padding: '18px 20px', marginTop: 24, marginBottom: 16, border: '1px solid rgba(255,255,255,0.08)' }}>
        <h3 style={{ margin: '0 0 12px', fontSize: 14, fontWeight: 600 }}>Add Model to Tracker</h3>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 2, minWidth: 180 }}>
            <label style={{ fontSize: 11, color: 'rgba(255,255,255,0.4)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Model</label>
            <select
              value={addName}
              onChange={e => setAddName(e.target.value)}
              style={{
                background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: 8, color: addName ? '#fff' : 'rgba(255,255,255,0.3)',
                fontSize: 13, padding: '9px 12px', outline: 'none', width: '100%',
              }}
            >
              <option value="" style={{ background: '#111' }}>Select a Fansly model…</option>
              {available.map(n => (
                <option key={n} value={n} style={{ background: '#111', color: '#fff' }}>{n}</option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <label style={{ fontSize: 11, color: 'rgba(255,255,255,0.4)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Phase</label>
            <div style={{ display: 'flex', borderRadius: 8, overflow: 'hidden', border: '1px solid rgba(255,255,255,0.1)' }}>
              {(['setup', 'launch'] as const).map(p => (
                <button
                  key={p}
                  onClick={() => { setAddPhase(p); setAddDays(0) }}
                  style={{
                    padding: '9px 14px', fontSize: 12, fontWeight: 600, border: 'none', cursor: 'pointer',
                    background: addPhase === p ? (p === 'setup' ? '#8b5cf6' : '#3b82f6') : 'rgba(255,255,255,0.04)',
                    color: addPhase === p ? '#fff' : 'rgba(255,255,255,0.4)',
                  }}
                >
                  {p === 'setup' ? 'Setup' : 'Launch'}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <label style={{ fontSize: 11, color: 'rgba(255,255,255,0.4)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              {addPhase === 'setup' ? 'Setup Start Date' : 'Launch Date'}
            </label>
            <input
              type="date"
              onChange={e => {
                const diff = Math.max(0, Math.floor((Date.now() - new Date(e.target.value).getTime()) / 86400000))
                setAddDays(diff)
              }}
              style={{
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8,
                color: '#fff', fontSize: 13, padding: '9px 12px', outline: 'none',
              }}
            />
          </div>

          <button
            onClick={handleAddModel}
            disabled={!addName || adding}
            style={{
              padding: '9px 18px', borderRadius: 8, fontSize: 13, fontWeight: 700,
              border: '1px solid #6366f1', background: '#6366f122', color: '#818cf8',
              cursor: !addName || adding ? 'not-allowed' : 'pointer',
              opacity: !addName || adding ? 0.5 : 1,
              alignSelf: 'flex-end',
            }}
          >
            {adding ? 'Adding…' : '+ Add'}
          </button>
        </div>
        {available.length === 0 && (
          <p style={{ margin: '8px 0 0', fontSize: 11, color: 'rgba(255,255,255,0.3)' }}>
            All Fansly models are already in the tracker, or no Fansly accounts are configured.
          </p>
        )}
      </div>

      {/* ── DROPPED ── */}
      {droppedModels.length > 0 && (
        <div style={{ marginTop: 8 }}>
          <button
            onClick={() => setShowDropped(v => !v)}
            style={{
              background: 'none', border: 'none', cursor: 'pointer',
              color: 'rgba(255,255,255,0.3)', fontSize: 13, padding: '8px 0',
              display: 'flex', alignItems: 'center', gap: 6,
            }}
          >
            {showDropped ? '▲' : '▼'} {droppedModels.length} Dropped model{droppedModels.length !== 1 ? 's' : ''}
          </button>
          {showDropped && (
            <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
              {droppedModels.map(m => (
                <div key={m.id} style={{
                  background: '#0d0d0d', borderRadius: 8, padding: '10px 16px',
                  border: '1px solid rgba(239,68,68,0.15)',
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                }}>
                  <div>
                    <span style={{ fontWeight: 600, fontSize: 13, color: 'rgba(255,255,255,0.5)' }}>{m.modelName}</span>
                    <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.25)', marginLeft: 10 }}>
                      {m.launchStartDate ? `Launched ${m.launchStartDate}` : `Setup from ${m.setupStartDate}`}
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                    {m.z1 && <ZonePill zone={m.z1} gross={m.w1Gross} />}
                    {m.z2 && <ZonePill zone={m.z2} gross={m.w2Gross} />}
                    <span style={{ fontSize: 11, color: '#ef4444', fontWeight: 600 }}>DROPPED</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
