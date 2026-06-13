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
  account_platform: 'both' | 'onlyfans' | 'fansly' | null
  frequency: 'monthly' | 'annual' | 'weekly'
  active: boolean
  cost_date: string | null
  created_at: string
}

function toMonthly(amount: number, frequency: CostRow['frequency']): number {
  if (frequency === 'monthly') return amount
  if (frequency === 'annual')  return amount / 12
  if (frequency === 'weekly')  return amount * (52 / 12)
  return amount
}

// ── GG Selling ────────────────────────────────────────────────────────────────
interface GGDeal {
  id: number
  model: string
  package_price: number
  start_date: string | null
  created_at: string
  status: 'active' | 'completed'
}

// ── Colours ───────────────────────────────────────────────────────────────────
const GREEN  = '#22C55E'
const ORANGE = '#F97316'
const RED    = '#EF4444'
const BLUE   = '#3B82F6'
const GOLD   = '#EAB308'
const BG     = '#0a0a0a'
const CARD   = '#111'
const BORDER = '#1e1e1e'

// ── Deal config ───────────────────────────────────────────────────────────────
type SplitDeal  = { type: 'split';  ofMain: number; of2nd: number; fansly: number }
type SalaryDeal = { type: 'salary'; amount: number }
type Deal = SplitDeal | SalaryDeal

const MODEL_DEALS: Record<string, Deal> = {
  Lily:           { type: 'split',  ofMain: 0.50, of2nd: 0.50, fansly: 0.60 },
  Emily:          { type: 'split',  ofMain: 0.50, of2nd: 0.50, fansly: 0.50 },
  Sabrina:        { type: 'salary', amount: 1050 },
  Julia:          { type: 'salary', amount: 700  },
  Yasmin:         { type: 'salary', amount: 1500 },
  Mia:            { type: 'salary', amount: 1300 },
  Olivia:         { type: 'salary', amount: 900  },
  Rosa:           { type: 'salary', amount: 800  },
  Luna:           { type: 'salary', amount: 1000 },
  Rina:           { type: 'salary', amount: 0    },
  'Yasmin Shami': { type: 'salary', amount: 0    },
}

const PLATFORM_ORDER    = ['onlyfans_main', 'onlyfans_2nd', 'fansly'] as const
const SHARING_PLATFORMS = ['onlyfans_main', 'fansly'] as const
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
  model, deal, platforms, useGross, showPredicted, dayOfMonth, daysInMonth, runningCost, ggGrossRevenue, accountCosts, photoUrl,
}: {
  model: string
  deal: Deal
  platforms: Record<string, { gross: number }>
  useGross: boolean
  showPredicted: boolean
  dayOfMonth: number
  daysInMonth: number
  runningCost: number
  ggGrossRevenue: number
  accountCosts: Record<string, { overhead: number; modelCost: number }>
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

  // Model totals — platform portions (used for projection)
  const platformRevenue   = perPlatform.reduce((s, x) => s + x.revenue, 0)
  const platformAgencyRev = perPlatform.reduce((s, x) => s + x.agencyRev, 0)
  // GG Selling is 100% agency, not projected (already-closed deals with known values)
  // Apply NET factor (same treatment as platform revenue — platform takes 20%)
  const ggRevenue     = useGross ? ggGrossRevenue : ggGrossRevenue * NET
  const salary        = deal.type === 'salary' ? deal.amount : 0
  const mtdProfit     = (deal.type === 'salary' ? platformAgencyRev + ggRevenue - salary : platformAgencyRev + ggRevenue) - runningCost
  const predProfit    = (deal.type === 'salary' ? project(platformAgencyRev) + ggRevenue - salary : project(platformAgencyRev) + ggRevenue) - runningCost
  const displayProfit  = showPredicted ? predProfit : mtdProfit
  const displayAgency  = (showPredicted ? project(platformAgencyRev) : platformAgencyRev) + ggRevenue
  const displayRevenue = (showPredicted ? project(platformRevenue)   : platformRevenue)   + ggRevenue
  // Platform-only agency for the footer breakdown
  const platformAgencyDisplay = showPredicted ? project(platformAgencyRev) : platformAgencyRev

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
      {expanded && (() => {
        const COLS = '180px 1fr 1fr 1fr 1fr 1fr 1fr 1fr'
        const HEADERS = ['Account', 'Gross Revenue', 'Net Revenue', 'Agency Share', 'Overheads', 'Model Costs', 'Combined Costs', 'Profit']
        const HEADER_COLORS = ['#444','#444','#444', ORANGE, RED, '#6366F1', '#888', GREEN]

        // Aggregate totals for bottom P&L row
        const totGross    = activePlatforms.reduce((s, p) => { const g = platforms[p]?.gross ?? 0; return s + (showPredicted ? project(g) : g) }, 0)
        const totNet      = totGross * NET
        const totAgency   = perPlatform.reduce((s, { agencyRev }) => s + (showPredicted ? project(agencyRev) : agencyRev), 0) + ggRevenue
        const totOverhead = activePlatforms.reduce((s, p) => s + (accountCosts[p]?.overhead ?? 0), 0)
        const totMCost    = activePlatforms.reduce((s, p) => s + (accountCosts[p]?.modelCost ?? 0), 0)
        const totCombined = totOverhead + totMCost
        // Net profit = total agency − all costs − salary
        const totProfit   = totAgency - totCombined - salary
        const totProfColor = totProfit >= 0 ? GREEN : RED

        return (
          <div>
            {/* Column headers */}
            <div style={{ display: 'grid', gridTemplateColumns: COLS, padding: '8px 24px', borderBottom: `1px solid ${BORDER}`, background: '#0a0a0a' }}>
              {HEADERS.map((h, i) => (
                <p key={h} style={{ margin: 0, color: HEADER_COLORS[i], fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.7, textAlign: i === 0 ? 'left' : 'right' }}>{h}</p>
              ))}
            </div>

            {/* Platform rows */}
            {perPlatform.map(({ p, agencyRev, agencyPct }, i) => {
              const gross        = platforms[p]?.gross ?? 0
              const net          = gross * NET
              const dAgencyRev   = showPredicted ? project(agencyRev) : agencyRev
              const isLast       = i === perPlatform.length - 1 && ggRevenue === 0
              const pColor       = PLATFORM_COLOR[p]
              const { overhead, modelCost } = accountCosts[p] ?? { overhead: 0, modelCost: 0 }
              const combined     = overhead + modelCost
              const acctProfit   = dAgencyRev - combined
              const profColor    = acctProfit >= 0 ? GREEN : RED
              const isSharing    = (SHARING_PLATFORMS as readonly string[]).includes(p)

              return (
                <div key={p} style={{ display: 'grid', gridTemplateColumns: COLS, padding: '14px 24px', borderBottom: isLast ? 'none' : `1px solid ${BORDER}`, borderLeft: `3px solid ${PLATFORM_BORDER_COLOR[p]}`, background: PLATFORM_ROW_BG[p], alignItems: 'center' }}>

                  {/* Account */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: pColor + '18', border: `1px solid ${pColor}40`, borderRadius: 8, padding: '4px 10px' }}>
                      <span style={{ width: 8, height: 8, borderRadius: '50%', background: pColor, display: 'inline-block', flexShrink: 0 }} />
                      <span style={{ color: pColor, fontSize: 12, fontWeight: 700 }}>{PLATFORM_LABEL[p]}</span>
                    </div>
                    <p style={{ margin: 0, color: '#555', fontSize: 10 }}>{platformDealLabel(deal, p)} agency</p>
                  </div>

                  {/* Gross */}
                  <p style={{ margin: 0, color: '#fff', fontSize: 13, fontWeight: 700, fontFamily: 'monospace', textAlign: 'right' }}>{fmtDec(showPredicted ? project(gross) : gross)}</p>

                  {/* Net */}
                  <p style={{ margin: 0, color: '#aaa', fontSize: 13, fontWeight: 600, fontFamily: 'monospace', textAlign: 'right' }}>{fmtDec(showPredicted ? project(net) : net)}</p>

                  {/* Agency share */}
                  <div style={{ textAlign: 'right' }}>
                    <p style={{ margin: 0, color: ORANGE, fontSize: 13, fontWeight: 700, fontFamily: 'monospace' }}>{fmtDec(dAgencyRev)}</p>
                    <p style={{ margin: '2px 0 0', color: '#555', fontSize: 10 }}>{Math.round(agencyPct * 100)}% of {useGross ? 'gross' : 'net'}</p>
                  </div>

                  {/* Overheads */}
                  <div style={{ textAlign: 'right' }}>
                    {isSharing ? (
                      <>
                        <p style={{ margin: 0, color: RED, fontSize: 13, fontWeight: 700, fontFamily: 'monospace' }}>−{fmt(overhead)}</p>
                        <p style={{ margin: '2px 0 0', color: '#555', fontSize: 10 }}>running + staff ÷ 16</p>
                      </>
                    ) : (
                      <p style={{ margin: 0, color: '#444', fontSize: 12, fontStyle: 'italic' }}>—</p>
                    )}
                  </div>

                  {/* Model Costs */}
                  <div style={{ textAlign: 'right' }}>
                    {modelCost > 0 ? (
                      <>
                        <p style={{ margin: 0, color: '#818CF8', fontSize: 13, fontWeight: 700, fontFamily: 'monospace' }}>−{fmt(modelCost)}</p>
                        <p style={{ margin: '2px 0 0', color: '#555', fontSize: 10 }}>model-specific</p>
                      </>
                    ) : (
                      <p style={{ margin: 0, color: '#333', fontSize: 12, fontStyle: 'italic' }}>—</p>
                    )}
                  </div>

                  {/* Combined Costs */}
                  <div style={{ textAlign: 'right' }}>
                    <p style={{ margin: 0, color: '#888', fontSize: 13, fontWeight: 700, fontFamily: 'monospace' }}>−{fmt(combined)}</p>
                    {deal.type === 'salary' && (
                      <p style={{ margin: '2px 0 0', color: '#555', fontSize: 10 }}>excl. salary</p>
                    )}
                  </div>

                  {/* Account Profit */}
                  <div style={{ textAlign: 'right', background: profColor + '10', border: `1px solid ${profColor}25`, borderRadius: 8, padding: '6px 10px' }}>
                    <p style={{ margin: 0, color: profColor, fontSize: 13, fontWeight: 800, fontFamily: 'monospace' }}>
                      {acctProfit >= 0 ? '+' : ''}{fmt(acctProfit)}
                    </p>
                  </div>
                </div>
              )
            })}

            {/* GG Selling row */}
            {ggRevenue > 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: COLS, padding: '12px 24px', borderTop: `1px solid ${BORDER}`, background: GOLD + '08', borderLeft: `3px solid ${GOLD}55`, alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: GOLD + '18', border: `1px solid ${GOLD}40`, borderRadius: 8, padding: '4px 10px' }}>
                    <span style={{ fontSize: 13 }}>⭐</span>
                    <span style={{ color: GOLD, fontSize: 12, fontWeight: 700 }}>GG Selling</span>
                  </div>
                  <p style={{ margin: 0, color: '#555', fontSize: 10 }}>100% agency</p>
                </div>
                <p style={{ margin: 0, color: GOLD, fontSize: 13, fontWeight: 700, fontFamily: 'monospace', textAlign: 'right' }}>{fmtDec(ggGrossRevenue)}</p>
                <p style={{ margin: 0, color: GOLD, fontSize: 13, fontWeight: 700, fontFamily: 'monospace', textAlign: 'right' }}>{fmtDec(ggRevenue)}</p>
                <p style={{ margin: 0, color: GOLD, fontSize: 13, fontWeight: 700, fontFamily: 'monospace', textAlign: 'right' }}>{fmtDec(ggRevenue)}</p>
                <p style={{ margin: 0, color: '#444', fontSize: 12, fontStyle: 'italic', textAlign: 'right' }}>—</p>
                <p style={{ margin: 0, color: '#444', fontSize: 12, fontStyle: 'italic', textAlign: 'right' }}>—</p>
                <p style={{ margin: 0, color: '#888', fontSize: 13, fontFamily: 'monospace', textAlign: 'right' }}>—</p>
                <p style={{ margin: 0, color: GOLD, fontSize: 13, fontWeight: 800, fontFamily: 'monospace', textAlign: 'right' }}>+{fmt(ggRevenue)}</p>
              </div>
            )}

            {/* ── Model Total P&L row ── */}
            <div style={{ display: 'grid', gridTemplateColumns: COLS, padding: '14px 24px', background: '#0d0d0d', borderTop: `2px solid ${totProfColor}22`, alignItems: 'center' }}>
              <div>
                <p style={{ margin: 0, color: '#666', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.7 }}>Model Total</p>
                {deal.type === 'salary' && (
                  <p style={{ margin: '2px 0 0', color: RED, fontSize: 10 }}>incl. −{fmt(salary)} salary</p>
                )}
              </div>
              <p style={{ margin: 0, color: '#fff', fontSize: 13, fontWeight: 800, fontFamily: 'monospace', textAlign: 'right' }}>{fmt(totGross)}</p>
              <p style={{ margin: 0, color: '#aaa', fontSize: 13, fontWeight: 700, fontFamily: 'monospace', textAlign: 'right' }}>{fmt(totNet)}</p>
              <p style={{ margin: 0, color: ORANGE, fontSize: 13, fontWeight: 800, fontFamily: 'monospace', textAlign: 'right' }}>{fmt(totAgency)}</p>
              <p style={{ margin: 0, color: RED, fontSize: 13, fontWeight: 800, fontFamily: 'monospace', textAlign: 'right' }}>−{fmt(totOverhead)}</p>
              <p style={{ margin: 0, color: '#818CF8', fontSize: 13, fontWeight: 800, fontFamily: 'monospace', textAlign: 'right' }}>{totMCost > 0 ? `−${fmt(totMCost)}` : '—'}</p>
              <p style={{ margin: 0, color: '#888', fontSize: 13, fontWeight: 800, fontFamily: 'monospace', textAlign: 'right' }}>−{fmt(totCombined + salary)}</p>
              <div style={{ textAlign: 'right', background: totProfColor + '15', border: `1px solid ${totProfColor}35`, borderRadius: 8, padding: '6px 10px' }}>
                <p style={{ margin: 0, color: totProfColor, fontSize: 15, fontWeight: 900, fontFamily: 'monospace' }}>
                  {totProfit >= 0 ? '+' : ''}{fmt(totProfit)}
                </p>
              </div>
            </div>
          </div>
        )
      })()}
    </div>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default function ModelOverviewPage() {
  const refreshKey     = useRefreshKey()
  const [data, setData]               = useState<Record<string, Record<string, { gross: number }>>>({})
  const [lastMonthData, setLastMonthData] = useState<Record<string, Record<string, { gross: number }>>>({})
  const [costs, setCosts]             = useState<CostRow[]>([])
  const [photos, setPhotos]           = useState<Record<string, string | null>>({}) // model name → photo_url
  const [staffPay, setStaffPay]       = useState<{ month_key: string | null; total_pay: number }[]>([])
  const [ggDeals, setGgDeals]         = useState<GGDeal[]>([])
  const [dayOfMonth, setDayOfMonth]   = useState(1)
  const [daysInMonth, setDaysInMonth] = useState(30)
  const [lastMonthDays, setLastMonthDays] = useState(30)
  const [loading, setLoading]         = useState(true)
  const [useGross, setUseGross]       = useState(false)
  const [viewMode, setViewMode]       = useState<'actual' | 'predicted' | 'last_month'>('actual')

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
    const [revJson, lastMonthRevJson, costsJson, modelsJson, staffJson, ggJson] = await Promise.all([
      fetch('/api/model-revenue').then(r => r.json()),
      fetch('/api/model-revenue?period=last_month').then(r => r.json()),
      fetch('/api/running-costs').then(r => r.json()),
      fetch('/api/models').then(r => r.json()),
      fetch('/api/staff-pay').then(r => r.json()),
      fetch('/api/gg-selling').then(r => r.json()),
    ])
    setData(revJson.data ?? {})
    setDayOfMonth(revJson.dayOfMonth ?? 1)
    setDaysInMonth(revJson.daysInMonth ?? 30)
    setLastMonthData(lastMonthRevJson.data ?? {})
    setLastMonthDays(lastMonthRevJson.daysInMonth ?? 30)
    setCosts(Array.isArray(costsJson) ? costsJson : [])
    setStaffPay(Array.isArray(staffJson) ? staffJson : [])
    setGgDeals(Array.isArray(ggJson.deals) ? ggJson.deals : [])
    // Build name → photo_url map
    const photoMap: Record<string, string | null> = {}
    for (const m of (modelsJson.models ?? [])) {
      photoMap[m.name] = m.photo_url ?? null
    }
    setPhotos(photoMap)
    setLoading(false)
  }, [])

  useEffect(() => { loadData() }, [loadData, refreshKey])

  // ── Derived display values based on viewMode ─────────────────────────────────
  const showPredicted   = viewMode === 'predicted'
  const isLastMonth     = viewMode === 'last_month'
  const activeData      = isLastMonth ? lastMonthData : data
  const activeDayOfMonth  = isLastMonth ? lastMonthDays : dayOfMonth
  const activeDaysInMonth = isLastMonth ? lastMonthDays : daysInMonth

  // Last month date range strings for GG deal filtering
  const now2 = new Date()
  const lmStart = new Date(now2.getFullYear(), now2.getMonth() - 1, 1)
  const lmEnd   = new Date(now2.getFullYear(), now2.getMonth(), 0)
  const lmStartStr = `${lmStart.getFullYear()}-${String(lmStart.getMonth()+1).padStart(2,'0')}-01`
  const lmEndStr   = `${lmEnd.getFullYear()}-${String(lmEnd.getMonth()+1).padStart(2,'0')}-${String(lmEnd.getDate()).padStart(2,'0')}`
  const activeGGDeals = isLastMonth
    ? ggDeals.filter(d => {
        const dt = (d.start_date ?? d.created_at.slice(0, 10))
        return dt >= lmStartStr && dt <= lmEndStr
      })
    : ggDeals

  // Staff & cost month key
  const activeCostMonth = isLastMonth ? lmStart : now2
  const activeStaffKey  = `${activeCostMonth.getFullYear()}-${String(activeCostMonth.getMonth()+1).padStart(2,'0')}`

  function project(v: number) {
    return activeDayOfMonth > 0 ? (v / activeDayOfMonth) * activeDaysInMonth : 0
  }

  const models = Object.keys(MODEL_DEALS)

  // ── Running cost calculations ──────────────────────────────────────────────

  // Filter costs to the month matching the current view (current month or last month)
  const now = new Date()
  const activeCosts = costs.filter(c => {
    if (!c.active) return false
    const d = c.cost_date ? new Date(c.cost_date + 'T00:00:00') : new Date(c.created_at)
    return d.getFullYear() === activeCostMonth.getFullYear() && d.getMonth() === activeCostMonth.getMonth()
  })
  const generalMonthly = activeCosts.filter(c => c.cost_type === 'general').reduce((s, c) => s + toMonthly(c.amount, c.frequency), 0)

  // Count total OF Main + Fansly account slots across all models from active revenue data
  const totalSharingAccounts = models.reduce((sum, model) => {
    const platforms = activeData[model] ?? {}
    return sum + SHARING_PLATFORMS.filter(p => p in platforms).length
  }, 0)

  const generalPerAccount = totalSharingAccounts > 0 ? generalMonthly / totalSharingAccounts : 0

  // Staff costs for the active month (current or last)
  const totalStaffMonthly = staffPay
    .filter(r => r.month_key === activeStaffKey)
    .reduce((s, r) => s + (r.total_pay ?? 0), 0)
  const staffPerAccount   = totalSharingAccounts > 0 ? totalStaffMonthly / totalSharingAccounts : 0

  // GG Selling — filtered to active period
  const ggGrossByModel: Record<string, number> = {}
  for (const deal of activeGGDeals) {
    ggGrossByModel[deal.model] = (ggGrossByModel[deal.model] ?? 0) + Number(deal.package_price)
  }
  const totalGGGross   = Object.values(ggGrossByModel).reduce((s, v) => s + v, 0)
  const totalGGRevenue = useGross ? totalGGGross : totalGGGross * NET

  function modelSpecificCost(model: string): number {
    return activeCosts
      .filter(c => c.cost_type === 'model' && c.model_name === model)
      .reduce((s, c) => s + toMonthly(c.amount, c.frequency), 0)
  }

  // Total overhead per model = (general running costs + staff costs) per account × number of accounts + model-specific costs
  function runningCostForModel(model: string): number {
    const platforms = activeData[model] ?? {}
    const numSharingAccounts = SHARING_PLATFORMS.filter(p => p in platforms).length
    return ((generalPerAccount + staffPerAccount) * numSharingAccounts) + modelSpecificCost(model)
  }

  // Per-account cost breakdown — returns { overhead, modelCost } per platform.
  //   overhead  = (all running costs + all staff costs) ÷ total sharing accounts (÷ 16)
  //             = 0 for non-sharing accounts (OF 2nd)
  //   modelCost = model-specific costs tagged to this platform (or split evenly if 'both')
  function accountCostMap(model: string): Record<string, { overhead: number; modelCost: number }> {
    const platforms  = activeData[model] ?? {}
    const numSharing = SHARING_PLATFORMS.filter(p => p in platforms).length
    const modelCosts = activeCosts.filter(c => c.cost_type === 'model' && c.model_name === model)
    const result: Record<string, { overhead: number; modelCost: number }> = {}
    for (const p of PLATFORM_ORDER) {
      if (!(p in platforms)) continue
      const isSharing = (SHARING_PLATFORMS as readonly string[]).includes(p)
      // Overheads: (running costs + staff costs) ÷ 16 sharing accounts
      const overhead  = isSharing ? (generalPerAccount + staffPerAccount) : 0
      // Model-specific costs: tagged to this platform, or split evenly if 'both' / untagged
      const modelCost = modelCosts.reduce((s, c) => {
        const ap = c.account_platform ?? 'both'
        if (ap === 'both')                              return s + toMonthly(c.amount, c.frequency) / Math.max(numSharing, 1)
        if (ap === 'onlyfans' && p === 'onlyfans_main') return s + toMonthly(c.amount, c.frequency)
        if (ap === 'fansly'   && p === 'fansly')        return s + toMonthly(c.amount, c.frequency)
        return s
      }, 0)
      result[p] = { overhead, modelCost }
    }
    return result
  }

  const totalRunningCosts = activeCosts.reduce((s, c) => s + toMonthly(c.amount, c.frequency), 0)
  const totalOverhead     = totalRunningCosts + totalStaffMonthly

  // ── Grand totals ──────────────────────────────────────────────────────────
  let grandRevenue = 0, grandAgency = 0, grandProfit = 0
  for (const model of models) {
    const deal      = MODEL_DEALS[model]
    const platforms = activeData[model] ?? {}
    const active    = PLATFORM_ORDER.filter(p => p in platforms)
    const totalRev  = active.reduce((s, p) => s + getVal(platforms, p, useGross), 0)
    const agencyRev = active.reduce((s, p) => {
      const rev = getVal(platforms, p, useGross)
      return s + (deal.type === 'salary' ? rev : rev * agencySplit(deal, p))
    }, 0)
    const ggGross = ggGrossByModel[model] ?? 0
    const ggRev   = useGross ? ggGross : ggGross * NET
    const salary = deal.type === 'salary' ? deal.amount : 0
    // GG is 100% agency, not projected (already-closed deals)
    const rev    = (showPredicted ? project(totalRev)  : totalRev)  + ggRev
    const agRev  = (showPredicted ? project(agencyRev) : agencyRev) + ggRev
    const profit = agRev - salary - runningCostForModel(model)
    grandRevenue += rev
    grandAgency  += agRev
    grandProfit  += profit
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
              {isLastMonth
                ? `Last month · full ${lastMonthDays} days`
                : `Day ${dayOfMonth} of ${daysInMonth} · ${daysInMonth - dayOfMonth} days remaining`}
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
              options={[
                { label: 'Actual',     value: 'actual'     },
                { label: 'Predicted',  value: 'predicted'  },
                { label: 'Last Month', value: 'last_month' },
              ]}
              value={viewMode}
              onChange={v => setViewMode(v as 'actual' | 'predicted' | 'last_month')}
            />
          </div>
        </div>

        {/* ── Stat chips ── */}
        {!loading && (
          <div style={{ display: 'flex', gap: 12, marginBottom: 28, flexWrap: 'wrap' }}>
            <Chip
              label={showPredicted ? 'Predicted Revenue' : isLastMonth ? 'Last Month Revenue' : 'MTD Revenue'}
              value={fmt(grandRevenue)}
              color="#fff"
              sub={showPredicted ? `Based on day ${dayOfMonth} pace` : isLastMonth ? `Full ${lastMonthDays}-day month` : `${dayOfMonth} days so far`}
            />
            <Chip
              label={showPredicted ? 'Predicted Agency' : isLastMonth ? 'Last Month Agency' : 'MTD Agency Rev'}
              value={fmt(grandAgency)}
              color={ORANGE}
            />
            {totalGGRevenue > 0 && (
              <Chip
                label="GG Selling"
                value={fmt(totalGGRevenue)}
                color={GOLD}
                sub={`${Object.keys(ggGrossByModel).join(', ')} · ${useGross ? 'gross' : 'net ×80%'}`}
              />
            )}
            {totalOverhead > 0 && (
              <Chip
                label="Monthly Overhead"
                value={fmt(totalOverhead)}
                color={RED}
                sub={totalStaffMonthly > 0
                  ? `Running ${fmt(totalRunningCosts)} + Staff ${fmt(totalStaffMonthly)}`
                  : 'Running costs only'}
              />
            )}
            <Chip
              label={showPredicted ? 'Predicted Profit' : isLastMonth ? 'Last Month Profit' : 'Actual Profit'}
              value={fmt(grandProfit)}
              color={grandProfit >= 0 ? GREEN : RED}
              sub={totalOverhead > 0 ? 'After salaries, running costs & staff' : 'After all model costs'}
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
                    'Model', 'Platforms',
                    showPredicted ? 'Pred. Revenue' : isLastMonth ? 'Last Mo. Revenue' : 'MTD Revenue',
                    showPredicted ? 'Pred. Agency'  : isLastMonth ? 'Last Mo. Agency'  : 'MTD Agency',
                    'Deal',
                    ...(totalOverhead > 0 ? ['Overhead /mo'] : []),
                    `Net Profit${showPredicted ? ' (Pred.)' : isLastMonth ? ' (Last Mo.)' : ' (Actual)'}`,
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
                  const platforms = activeData[model] ?? {}
                  const active    = PLATFORM_ORDER.filter(p => p in platforms)
                  if (active.length === 0) return null

                  const totalRev  = active.reduce((s, p) => s + getVal(platforms, p, useGross), 0)
                  const agencyRev = active.reduce((s, p) => {
                    const rev = getVal(platforms, p, useGross)
                    return s + (deal.type === 'salary' ? rev : rev * agencySplit(deal, p))
                  }, 0)
                  const ggGross    = ggGrossByModel[model] ?? 0
                  const ggRev      = useGross ? ggGross : ggGross * NET
                  const salary     = deal.type === 'salary' ? deal.amount : 0
                  const mCost      = runningCostForModel(model)
                  const displayRev = (showPredicted ? project(totalRev)  : totalRev)  + ggRev
                  const displayAg  = (showPredicted ? project(agencyRev) : agencyRev) + ggRev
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
                      {totalOverhead > 0 && (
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
                  {totalOverhead > 0 && (
                    <td style={{ padding: '12px 16px', textAlign: 'right', color: RED, fontFamily: 'monospace', fontWeight: 800 }}>−{fmt(totalOverhead)}</td>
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
              platforms={activeData[model] ?? {}}
              useGross={useGross}
              showPredicted={showPredicted}
              dayOfMonth={activeDayOfMonth}
              daysInMonth={activeDaysInMonth}
              runningCost={runningCostForModel(model)}
              ggGrossRevenue={ggGrossByModel[model] ?? 0}
              accountCosts={accountCostMap(model)}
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
