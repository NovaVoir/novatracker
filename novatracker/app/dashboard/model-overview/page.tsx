'use client'

import { useEffect, useState, useCallback } from 'react'
import { useRefreshKey } from '@/contexts/RefreshContext'

// ── Cost helpers (mirrors running-costs page) ──────────────────────────────────
interface CostRow {
  id: string
  name: string
  amount: number
  cost_type: 'general' | 'model'
  model_name: string | null
  frequency: 'monthly' | 'annual' | 'weekly'
  active: boolean
}

function toMonthly(amount: number, frequency: CostRow['frequency']): number {
  if (frequency === 'monthly') return amount
  if (frequency === 'annual')  return amount / 12
  if (frequency === 'weekly')  return amount * (52 / 12)
  return amount
}

// ── Colours ───────────────────────────────────────────────────────────────────
const GREEN  = '#22C55E'
const ORANGE = '#F97316'
const RED    = '#EF4444'
const BLUE   = '#3B82F6'
const BG     = '#0a0a0a'
const CARD   = '#111'
const BORDER = '#1e1e1e'

// ── Deal config ───────────────────────────────────────────────────────────────
type SplitDeal  = { type: 'split';  ofMain: number; of2nd: number; fansly: number }
type SalaryDeal = { type: 'salary'; amount: number }
type Deal = SplitDeal | SalaryDeal

const MODEL_DEALS: Record<string, Deal> = {
  Lily:    { type: 'split',  ofMain: 0.50, of2nd: 0.50, fansly: 0.60 },
  Emily:   { type: 'split',  ofMain: 0.50, of2nd: 0.50, fansly: 0.50 },
  Sabrina: { type: 'salary', amount: 1050 },
  Julia:   { type: 'salary', amount: 700  },
  Yasmin:  { type: 'salary', amount: 1500 },
  Mia:     { type: 'salary', amount: 1300 },
  Olivia:  { type: 'salary', amount: 900  },
  Rosa:    { type: 'salary', amount: 800  },
  Luna:    { type: 'salary', amount: 1000 },
}

const PLATFORM_ORDER = ['onlyfans_main', 'onlyfans_2nd', 'fansly'] as const
type Platform = typeof PLATFORM_ORDER[number]

const PLATFORM_LABEL: Record<Platform, string> = {
  onlyfans_main: 'OnlyFans',
  onlyfans_2nd:  'OnlyFans 2nd',
  fansly:        'Fansly',
}

const PLATFORM_COLOR: Record<Platform, string> = {
  onlyfans_main: '#00AFF0', // OnlyFans light blue
  onlyfans_2nd:  '#9333EA', // Purple
  fansly:        '#FF3EA5', // Fansly pink
}

// Row background tints & left-border accents per platform
const PLATFORM_ROW_BG: Record<Platform, string> = {
  onlyfans_main: 'rgba(0,175,240,0.06)',
  onlyfans_2nd:  'rgba(147,51,234,0.06)',
  fansly:        'rgba(255,62,165,0.06)',
}
const PLATFORM_BORDER_COLOR: Record<Platform, string> = {
  onlyfans_main: 'rgba(0,175,240,0.35)',
  onlyfans_2nd:  'rgba(147,51,234,0.35)',
  fansly:        'rgba(255,62,165,0.35)',
}

// ── Helpers ───────────────────────────────────────────────────────────────────
const fmt      = (n: number) => '$' + n.toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
const fmtDec   = (n: number) => '$' + n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
const NET      = 0.8

function getVal(platforms: Record<string, { gross: number }>, p: string, gross: boolean) {
  const g = platforms[p]?.gross ?? 0
  return gross ? g : g * NET
}

function agencySplit(deal: Deal, p: Platform): number {
  if (deal.type === 'salary') return 1.0
  if (p === 'onlyfans_main') return deal.ofMain
  if (p === 'onlyfans_2nd')  return deal.of2nd
  return deal.fansly
}

function platformDealLabel(deal: Deal, p: Platform): string {
  if (deal.type === 'salary') return '100%'
  return `${Math.round(agencySplit(deal, p) * 100)}%`
}

// ── Platform pill ─────────────────────────────────────────────────────────────
function PlatformDot({ p }: { p: Platform }) {
  return (
    <span style={{
      display: 'inline-block', width: 10, height: 10, borderRadius: '50%',
      background: PLATFORM_COLOR[p], flexShrink: 0,
    }} />
  )
}

// ── Stat chip ─────────────────────────────────────────────────────────────────
function Chip({ label, value, color = '#fff', sub }: { label: string; value: string; color?: string; sub?: string }) {
  return (
    <div style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 12, padding: '14px 20px', minWidth: 140 }}>
      <p style={{ margin: '0 0 4px', color: '#555', fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8 }}>{label}</p>
      <p style={{ margin: 0, color, fontSize: 22, fontWeight: 800, fontFamily: 'monospace' }}>{value}</p>
      {sub && <p style={{ margin: '3px 0 0', color: '#444', fontSize: 11 }}>{sub}</p>}
    </div>
  )
}

// ── Toggle group ──────────────────────────────────────────────────────────────
function Toggle({ options, value, onChange }: {
  options: { label: string; value: string }[]
  value: string
  onChange: (v: string) => void
}) {
  return (
    <div style={{ display: 'flex', border: `1px solid ${BORDER}`, borderRadius: 8, overflow: 'hidden', background: CARD }}>
      {options.map(opt => (
        <button key={opt.value} onClick={() => onChange(opt.value)} style={{
          padding: '7px 18px', border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 700,
          background: value === opt.value ? ORANGE : 'transparent',
          color: value === opt.value ? '#fff' : '#555',
          transition: 'all 0.15s',
        }}>{opt.label}</button>
      ))}
    </div>
  )
}

// ── Model card ────────────────────────────────────────────────────────────────
function ModelCard({
  model, deal, platforms, useGross, showPredicted, dayOfMonth, daysInMonth, runningCost, photoUrl,
}: {
  model: string
  deal: Deal
  platforms: Record<string, { gross: number }>
  useGross: boolean
  showPredicted: boolean
  dayOfMonth: number
  daysInMonth: number
  runningCost: number
  photoUrl?: string | null
}) {
  const [expanded, setExpanded] = useState(true)

  function project(v: number) {
    return dayOfMonth > 0 ? (v / dayOfMonth) * daysInMonth : 0
  }

  const activePlatforms = PLATFORM_ORDER.filter(p => p in platforms)
  if (activePlatforms.length === 0) return null

  // Per-platform values
  const perPlatform = activePlatforms.map(p => {
    const revenue    = getVal(platforms, p, useGross)
    const agencyPct  = agencySplit(deal, p)
    const agencyRev  = deal.type === 'salary' ? revenue : revenue * agencyPct
    const modelRev   = deal.type === 'salary' ? 0 : revenue * (1 - agencyPct)
    return { p, revenue, agencyRev, modelRev, agencyPct }
  })

  // Model totals
  const totalRevenue   = perPlatform.reduce((s, x) => s + x.revenue, 0)
  const totalAgencyRev = perPlatform.reduce((s, x) => s + x.agencyRev, 0)
  const salary         = deal.type === 'salary' ? deal.amount : 0
  const mtdProfit      = (deal.type === 'salary' ? totalAgencyRev - salary : totalAgencyRev) - runningCost
  const predProfit     = (deal.type === 'salary' ? project(totalAgencyRev) - salary : project(totalAgencyRev)) - runningCost
  const displayProfit  = showPredicted ? predProfit : mtdProfit
  const displayAgency  = showPredicted ? project(totalAgencyRev) : totalAgencyRev
  const displayRevenue = showPredicted ? project(totalRevenue) : totalRevenue

  const profitColor = displayProfit >= 0 ? GREEN : RED

  // Deal badge
  const dealBadge = deal.type === 'salary'
    ? `$${deal.amount.toLocaleString()}/mo salary`
    : `${Math.round(deal.ofMain * 100)}% split`

  return (
    <div style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 14, overflow: 'hidden', marginBottom: 12 }}>

      {/* ── Card header ── */}
      <div
        onClick={() => setExpanded(e => !e)}
        style={{
          padding: '16px 24px', cursor: 'pointer',
          display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap',
          borderBottom: expanded ? `1px solid ${BORDER}` : 'none',
          background: '#0d0d0d',
        }}
      >
        {/* Model name + photo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: '0 0 auto' }}>
          {photoUrl ? (
            <img
              src={photoUrl}
              alt={model}
              style={{
                width: 44, height: 44, borderRadius: '50%', objectFit: 'cover', flexShrink: 0,
                border: `2px solid ${GREEN}44`,
                boxShadow: `0 0 0 3px ${GREEN}18`,
              }}
            />
          ) : (
            <div style={{
              width: 44, height: 44, borderRadius: '50%', background: `${GREEN}18`,
              border: `2px solid ${GREEN}33`, display: 'flex', alignItems: 'center',
              justifyContent: 'center', fontWeight: 800, fontSize: 16, color: GREEN, flexShrink: 0,
            }}>
              {model[0]}
            </div>
          )}
          <div>
            <p style={{ margin: 0, color: '#fff', fontSize: 15, fontWeight: 800 }}>{model}</p>
            <p style={{ margin: '2px 0 0', color: '#555', fontSize: 11 }}>{dealBadge}</p>
          </div>
        </div>

        {/* Platform dots */}
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          {activePlatforms.map(p => (
            <div key={p} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <PlatformDot p={p} />
              <span style={{ color: '#555', fontSize: 11 }}>{PLATFORM_LABEL[p]}</span>
            </div>
          ))}
        </div>

        {/* Totals row */}
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 28, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ textAlign: 'right' }}>
            <p style={{ margin: 0, color: '#555', fontSize: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.6 }}>Revenue</p>
            <p style={{ margin: '2px 0 0', color: '#fff', fontSize: 16, fontWeight: 800, fontFamily: 'monospace' }}>{fmt(displayRevenue)}</p>
          </div>
          <div style={{ textAlign: 'right' }}>
            <p style={{ margin: 0, color: '#555', fontSize: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.6 }}>Agency</p>
            <p style={{ margin: '2px 0 0', color: ORANGE, fontSize: 16, fontWeight: 800, fontFamily: 'monospace' }}>{fmt(displayAgency)}</p>
          </div>
          {deal.type === 'salary' && (
            <div style={{ textAlign: 'right' }}>
              <p style={{ margin: 0, color: '#555', fontSize: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.6 }}>Salary</p>
              <p style={{ margin: '2px 0 0', color: RED, fontSize: 16, fontWeight: 800, fontFamily: 'monospace' }}>-{fmt(salary)}</p>
            </div>
          )}
          <div style={{ textAlign: 'right' }}>
            <p style={{ margin: 0, color: '#555', fontSize: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.6 }}>Profit</p>
            <p style={{ margin: '2px 0 0', color: profitColor, fontSize: 16, fontWeight: 800, fontFamily: 'monospace' }}>{fmt(displayProfit)}</p>
          </div>
          {/* Expand arrow */}
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#444" strokeWidth="2" strokeLinecap="round"
            style={{ transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s', flexShrink: 0 }}>
            <path d="M3 6l5 5 5-5"/>
          </svg>
        </div>
      </div>

      {/* ── Per-platform breakdown ── */}
      {expanded && (
        <div>
          {/* Column headers */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: '180px 1fr 1fr 1fr 1fr',
            padding: '8px 24px',
            borderBottom: `1px solid ${BORDER}`,
            background: '#0a0a0a',
          }}>
            {['Account', 'Gross Revenue', 'Net Revenue', 'Agency Share', deal.type === 'salary' ? 'Model Revenue' : 'Model Share'].map((h, i) => (
              <p key={h} style={{
                margin: 0, color: '#444', fontSize: 10, fontWeight: 700,
                textTransform: 'uppercase', letterSpacing: 0.7,
                textAlign: i === 0 ? 'left' : 'right',
              }}>{h}</p>
            ))}
          </div>

          {/* Platform rows */}
          {perPlatform.map(({ p, revenue, agencyRev, modelRev, agencyPct }, i) => {
            const gross       = platforms[p]?.gross ?? 0
            const net         = gross * NET
            const dRevenue    = showPredicted ? project(revenue) : revenue
            const dAgencyRev  = showPredicted ? project(agencyRev) : agencyRev
            const dModelRev   = showPredicted ? project(modelRev)  : modelRev
            const isLast      = i === perPlatform.length - 1
            const pColor      = PLATFORM_COLOR[p]

            return (
              <div key={p} style={{
                display: 'grid',
                gridTemplateColumns: '180px 1fr 1fr 1fr 1fr',
                padding: '14px 24px',
                borderBottom: isLast ? 'none' : `1px solid ${BORDER}`,
                borderLeft: `3px solid ${PLATFORM_BORDER_COLOR[p]}`,
                background: PLATFORM_ROW_BG[p],
                alignItems: 'center',
              }}>
                {/* Account name */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  {/* Platform icon pill */}
                  <div style={{
                    display: 'inline-flex', alignItems: 'center', gap: 6,
                    background: pColor + '18', border: `1px solid ${pColor}40`,
                    borderRadius: 8, padding: '4px 10px',
                  }}>
                    <span style={{ width: 8, height: 8, borderRadius: '50%', background: pColor, display: 'inline-block', flexShrink: 0 }} />
                    <span style={{ color: pColor, fontSize: 12, fontWeight: 700, letterSpacing: 0.2 }}>{PLATFORM_LABEL[p]}</span>
                  </div>
                  <p style={{ margin: 0, color: '#555', fontSize: 10 }}>{platformDealLabel(deal, p)} agency</p>
                </div>

                {/* Gross */}
                <p style={{ margin: 0, color: '#fff', fontSize: 13, fontWeight: 700, fontFamily: 'monospace', textAlign: 'right' }}>
                  {fmtDec(showPredicted ? project(gross) : gross)}
                </p>

                {/* Net */}
                <p style={{ margin: 0, color: '#aaa', fontSize: 13, fontWeight: 600, fontFamily: 'monospace', textAlign: 'right' }}>
                  {fmtDec(showPredicted ? project(net) : net)}
                </p>

                {/* Agency share */}
                <div style={{ textAlign: 'right' }}>
                  <p style={{ margin: 0, color: ORANGE, fontSize: 13, fontWeight: 700, fontFamily: 'monospace' }}>
                    {fmtDec(dAgencyRev)}
                  </p>
                  <p style={{ margin: '2px 0 0', color: '#555', fontSize: 10 }}>
                    {Math.round(agencyPct * 100)}% of {useGross ? 'gross' : 'net'}
                  </p>
                </div>

                {/* Model share / revenue */}
                <div style={{ textAlign: 'right' }}>
                  {deal.type === 'split' ? (
                    <>
                      <p style={{ margin: 0, color: '#888', fontSize: 13, fontWeight: 700, fontFamily: 'monospace' }}>
                        {fmtDec(dModelRev)}
                      </p>
                      <p style={{ margin: '2px 0 0', color: '#555', fontSize: 10 }}>
                        {Math.round((1 - agencyPct) * 100)}% to model
                      </p>
                    </>
                  ) : (
                    <p style={{ margin: 0, color: '#444', fontSize: 12, fontStyle: 'italic' }}>salary model</p>
                  )}
                </div>
              </div>
            )
          })}

          {/* Profit summary row */}
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 24,
            padding: '12px 24px', background: '#0d0d0d', borderTop: `1px solid ${BORDER}`,
            flexWrap: 'wrap',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ color: '#555', fontSize: 12 }}>Agency revenue</span>
              <span style={{ color: ORANGE, fontWeight: 700, fontFamily: 'monospace', fontSize: 13 }}>{fmt(displayAgency)}</span>
            </div>
            {deal.type === 'salary' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ color: '#555', fontSize: 12 }}>Salary</span>
                <span style={{ color: RED, fontWeight: 700, fontFamily: 'monospace', fontSize: 13 }}>−{fmt(salary)}</span>
              </div>
            )}
            {runningCost > 0 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ color: '#555', fontSize: 12 }}>Running costs</span>
                <span style={{ color: RED, fontWeight: 700, fontFamily: 'monospace', fontSize: 13 }}>−{fmt(runningCost)}</span>
              </div>
            )}
            <div style={{ width: 1, height: 24, background: BORDER }} />
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ color: '#888', fontSize: 12, fontWeight: 700 }}>Net profit</span>
              <span style={{
                color: displayProfit >= 0 ? GREEN : RED,
                fontWeight: 800, fontFamily: 'monospace', fontSize: 15,
                background: displayProfit >= 0 ? `${GREEN}12` : `${RED}12`,
                border: `1px solid ${displayProfit >= 0 ? GREEN : RED}33`,
                borderRadius: 6, padding: '3px 10px',
              }}>{fmt(displayProfit)}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default function ModelOverviewPage() {
  const refreshKey     = useRefreshKey()
  const [data, setData]               = useState<Record<string, Record<string, { gross: number }>>>({})
  const [costs, setCosts]             = useState<CostRow[]>([])
  const [photos, setPhotos]           = useState<Record<string, string | null>>({}) // model name → photo_url
  const [dayOfMonth, setDayOfMonth]   = useState(1)
  const [daysInMonth, setDaysInMonth] = useState(30)
  const [loading, setLoading]         = useState(true)
  const [useGross, setUseGross]       = useState(false)
  const [showPredicted, setShowPredicted] = useState(false) // false = Actual MTD

  useEffect(() => {
    fetch('/api/auth/me')
      .then(r => r.json())
      .then(d => {
        if (!['hamish', 'Archie'].includes(d.user?.username)) {
          window.location.href = '/dashboard'
        }
      })
  }, [])

  const loadData = useCallback(async () => {
    const [revJson, costsJson, modelsJson] = await Promise.all([
      fetch('/api/model-revenue').then(r => r.json()),
      fetch('/api/running-costs').then(r => r.json()),
      fetch('/api/models').then(r => r.json()),
    ])
    setData(revJson.data ?? {})
    setDayOfMonth(revJson.dayOfMonth ?? 1)
    setDaysInMonth(revJson.daysInMonth ?? 30)
    setCosts(Array.isArray(costsJson) ? costsJson : [])
    // Build name → photo_url map
    const photoMap: Record<string, string | null> = {}
    for (const m of (modelsJson.models ?? [])) {
      photoMap[m.name] = m.photo_url ?? null
    }
    setPhotos(photoMap)
    setLoading(false)
  }, [])

  useEffect(() => { loadData() }, [loadData, refreshKey])

  function project(v: number) {
    return dayOfMonth > 0 ? (v / dayOfMonth) * daysInMonth : 0
  }

  const models = Object.keys(MODEL_DEALS)

  // ── Running cost calculations ──────────────────────────────────────────────
  const SHARING_PLATFORMS = ['onlyfans_main', 'fansly'] as const

  const activeCosts    = costs.filter(c => c.active)
  const generalMonthly = activeCosts.filter(c => c.cost_type === 'general').reduce((s, c) => s + toMonthly(c.amount, c.frequency), 0)

  // Count total OF Main + Fansly account slots across all models from live revenue data
  const totalSharingAccounts = models.reduce((sum, model) => {
    const platforms = data[model] ?? {}
    return sum + SHARING_PLATFORMS.filter(p => p in platforms).length
  }, 0)

  const generalPerAccount = totalSharingAccounts > 0 ? generalMonthly / totalSharingAccounts : 0

  function modelSpecificCost(model: string): number {
    return activeCosts
      .filter(c => c.cost_type === 'model' && c.model_name === model)
      .reduce((s, c) => s + toMonthly(c.amount, c.frequency), 0)
  }

  function runningCostForModel(model: string): number {
    const platforms = data[model] ?? {}
    const numSharingAccounts = SHARING_PLATFORMS.filter(p => p in platforms).length
    return (generalPerAccount * numSharingAccounts) + modelSpecificCost(model)
  }

  const totalRunningCosts = activeCosts.reduce((s, c) => s + toMonthly(c.amount, c.frequency), 0)

  // ── Grand totals ──────────────────────────────────────────────────────────
  let grandRevenue = 0, grandAgency = 0, grandProfit = 0
  for (const model of models) {
    const deal      = MODEL_DEALS[model]
    const platforms = data[model] ?? {}
    const active    = PLATFORM_ORDER.filter(p => p in platforms)
    const totalRev  = active.reduce((s, p) => s + getVal(platforms, p, useGross), 0)
    const agencyRev = active.reduce((s, p) => {
      const rev = getVal(platforms, p, useGross)
      return s + (deal.type === 'salary' ? rev : rev * agencySplit(deal, p))
    }, 0)
    const salary   = deal.type === 'salary' ? deal.amount : 0
    const rev      = showPredicted ? project(totalRev)  : totalRev
    const agRev    = showPredicted ? project(agencyRev) : agencyRev
    const profit   = agRev - salary - runningCostForModel(model)
    grandRevenue  += rev
    grandAgency   += agRev
    grandProfit   += profit
  }

  const profitMargin = grandRevenue > 0 ? (grandProfit / grandRevenue) * 100 : 0

  return (
    <div style={{ minHeight: '100vh', background: BG, color: '#fff', fontFamily: 'system-ui, sans-serif', paddingBottom: 60 }}>

      {/* ── Header ── */}
      <div style={{ padding: '32px 32px 0' }}>
        <div style={{
          background: `linear-gradient(135deg, ${GREEN}10 0%, transparent 60%)`,
          border: `1px solid ${GREEN}25`,
          borderRadius: 16, padding: '24px 28px', marginBottom: 24,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16,
        }}>
          <div>
            <h1 style={{ margin: '0 0 4px', fontSize: 22, fontWeight: 800, letterSpacing: -0.5 }}>Revenue & Profit Overview</h1>
            <p style={{ margin: 0, color: '#555', fontSize: 13 }}>
              Day {dayOfMonth} of {daysInMonth} · {daysInMonth - dayOfMonth} days remaining
            </p>
          </div>

          {/* Toggles */}
          <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <Toggle
              options={[{ label: 'Net', value: 'net' }, { label: 'Gross', value: 'gross' }]}
              value={useGross ? 'gross' : 'net'}
              onChange={v => setUseGross(v === 'gross')}
            />
            <Toggle
              options={[{ label: 'Actual', value: 'actual' }, { label: 'Predicted', value: 'predicted' }]}
              value={showPredicted ? 'predicted' : 'actual'}
              onChange={v => setShowPredicted(v === 'predicted')}
            />
          </div>
        </div>

        {/* ── Stat chips ── */}
        {!loading && (
          <div style={{ display: 'flex', gap: 12, marginBottom: 28, flexWrap: 'wrap' }}>
            <Chip
              label={showPredicted ? 'Predicted Revenue' : 'MTD Revenue'}
              value={fmt(grandRevenue)}
              color="#fff"
              sub={showPredicted ? `Based on day ${dayOfMonth} pace` : `${dayOfMonth} days so far`}
            />
            <Chip
              label={showPredicted ? 'Predicted Agency' : 'MTD Agency Rev'}
              value={fmt(grandAgency)}
              color={ORANGE}
            />
            {totalRunningCosts > 0 && (
              <Chip
                label="Running Costs"
                value={fmt(totalRunningCosts)}
                color={RED}
                sub="Monthly overhead"
              />
            )}
            <Chip
              label={showPredicted ? 'Predicted Profit' : 'Actual Profit'}
              value={fmt(grandProfit)}
              color={grandProfit >= 0 ? GREEN : RED}
              sub={totalRunningCosts > 0 ? 'After salaries & running costs' : 'After all model costs'}
            />
            <Chip
              label="Profit Margin"
              value={`${profitMargin.toFixed(1)}%`}
              color={profitMargin > 30 ? GREEN : profitMargin > 10 ? ORANGE : RED}
              sub="Agency profit / revenue"
            />
          </div>
        )}
      </div>

      {/* ── Model cards ── */}
      {loading ? (
        <div style={{ textAlign: 'center', color: '#555', padding: '80px 0', fontSize: 14 }}>Loading revenue data…</div>
      ) : (
        <div style={{ padding: '0 32px' }}>

          {/* ── Summary table ── */}
          <div style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 14, overflow: 'hidden', marginBottom: 28 }}>
            <div style={{ padding: '14px 24px', borderBottom: `1px solid ${BORDER}`, background: '#0d0d0d' }}>
              <h2 style={{ margin: 0, fontSize: 13, fontWeight: 700, color: '#888', textTransform: 'uppercase', letterSpacing: 0.8 }}>Summary</h2>
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: `1px solid ${BORDER}` }}>
                  {[
                    'Model', 'Platforms', showPredicted ? 'Pred. Revenue' : 'MTD Revenue',
                    showPredicted ? 'Pred. Agency' : 'MTD Agency',
                    'Deal',
                    ...(totalRunningCosts > 0 ? ['Costs /mo'] : []),
                    `Net Profit${showPredicted ? ' (Pred.)' : ' (Actual)'}`,
                  ].map((h, i) => (
                    <th key={h} style={{
                      padding: '10px 16px', color: '#444', fontSize: 10,
                      textTransform: 'uppercase', letterSpacing: 0.7, fontWeight: 600,
                      textAlign: i <= 1 ? 'left' : 'right', whiteSpace: 'nowrap',
                      background: '#0a0a0a',
                    }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {models.map((model) => {
                  const deal      = MODEL_DEALS[model]
                  const platforms = data[model] ?? {}
                  const active    = PLATFORM_ORDER.filter(p => p in platforms)
                  if (active.length === 0) return null

                  const totalRev  = active.reduce((s, p) => s + getVal(platforms, p, useGross), 0)
                  const agencyRev = active.reduce((s, p) => {
                    const rev = getVal(platforms, p, useGross)
                    return s + (deal.type === 'salary' ? rev : rev * agencySplit(deal, p))
                  }, 0)
                  const salary     = deal.type === 'salary' ? deal.amount : 0
                  const mCost      = runningCostForModel(model)
                  const displayRev = showPredicted ? project(totalRev)  : totalRev
                  const displayAg  = showPredicted ? project(agencyRev) : agencyRev
                  const displayPr  = displayAg - salary - mCost
                  const pColor     = displayPr >= 0 ? GREEN : RED

                  const dealLabel  = deal.type === 'salary'
                    ? `$${deal.amount.toLocaleString()}/mo`
                    : `${Math.round(deal.ofMain * 100)}% split`

                  return (
                    <tr key={model} style={{ borderBottom: `1px solid ${BORDER}` }}>
                      <td style={{ padding: '12px 16px' }}>
                        <span style={{ fontWeight: 700, color: '#fff', fontSize: 14 }}>{model}</span>
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <div style={{ display: 'flex', gap: 6 }}>
                          {active.map(p => (
                            <div key={p} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                              <PlatformDot p={p} />
                              <span style={{ color: '#555', fontSize: 10 }}>{PLATFORM_LABEL[p].replace('OnlyFans', 'OF')}</span>
                            </div>
                          ))}
                        </div>
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', color: '#ccc', fontFamily: 'monospace', fontWeight: 600 }}>
                        {fmt(displayRev)}
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', color: ORANGE, fontFamily: 'monospace', fontWeight: 700 }}>
                        {fmt(displayAg)}
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                        <span style={{
                          background: `${GREEN}12`, color: GREEN,
                          borderRadius: 6, padding: '3px 10px', fontSize: 11, fontWeight: 600,
                        }}>{dealLabel}</span>
                      </td>
                      {totalRunningCosts > 0 && (
                        <td style={{ padding: '12px 16px', textAlign: 'right', color: RED, fontFamily: 'monospace', fontSize: 12 }}>
                          −{fmt(mCost)}
                        </td>
                      )}
                      <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                        <span style={{ color: pColor, fontFamily: 'monospace', fontWeight: 800, fontSize: 14 }}>
                          {fmt(displayPr)}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot>
                <tr style={{ borderTop: `2px solid ${GREEN}22`, background: '#0d0d0d' }}>
                  <td colSpan={2} style={{ padding: '12px 16px', color: '#666', fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5 }}>Total</td>
                  <td style={{ padding: '12px 16px', textAlign: 'right', color: '#fff', fontFamily: 'monospace', fontWeight: 800 }}>{fmt(grandRevenue)}</td>
                  <td style={{ padding: '12px 16px', textAlign: 'right', color: ORANGE, fontFamily: 'monospace', fontWeight: 800 }}>{fmt(grandAgency)}</td>
                  <td />
                  {totalRunningCosts > 0 && (
                    <td style={{ padding: '12px 16px', textAlign: 'right', color: RED, fontFamily: 'monospace', fontWeight: 800 }}>−{fmt(totalRunningCosts)}</td>
                  )}
                  <td style={{ padding: '12px 16px', textAlign: 'right', color: grandProfit >= 0 ? GREEN : RED, fontFamily: 'monospace', fontWeight: 800 }}>{fmt(grandProfit)}</td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* ── Per-model cards ── */}
          <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <h2 style={{ margin: 0, fontSize: 13, fontWeight: 700, color: '#555', textTransform: 'uppercase', letterSpacing: 0.8 }}>
              Per-Account Breakdown
            </h2>
            <span style={{ color: '#444', fontSize: 12 }}>Click any model to expand / collapse</span>
          </div>

          {models.map(model => (
            <ModelCard
              key={model}
              model={model}
              deal={MODEL_DEALS[model]}
              platforms={data[model] ?? {}}
              useGross={useGross}
              showPredicted={showPredicted}
              dayOfMonth={dayOfMonth}
              daysInMonth={daysInMonth}
              runningCost={runningCostForModel(model)}
              photoUrl={photos[model] ?? null}
            />
          ))}

          {/* ── Legend ── */}
          <div style={{ marginTop: 24, display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            {PLATFORM_ORDER.map(p => (
              <div key={p} style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                background: PLATFORM_COLOR[p] + '18',
                border: `1px solid ${PLATFORM_COLOR[p]}40`,
                borderRadius: 8, padding: '5px 12px',
              }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: PLATFORM_COLOR[p], display: 'inline-block' }} />
                <span style={{ color: PLATFORM_COLOR[p], fontSize: 12, fontWeight: 700 }}>{PLATFORM_LABEL[p]}</span>
              </div>
            ))}
            <span style={{ color: '#333', fontSize: 11, marginLeft: 8 }}>
              · Net = Gross × 80% (platform fee deducted)
            </span>
          </div>
        </div>
      )}
    </div>
  )
}
