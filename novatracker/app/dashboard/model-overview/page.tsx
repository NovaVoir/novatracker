'use client'

import { useEffect, useState, useCallback } from 'react'
import { MODELS as MODEL_LIST, TOTAL_ACCOUNTS, MODEL_BY_NAME, MODEL_ACCOUNT_SLOTS, getMonthSalary } from '@/lib/models.config'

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
  sale_date: string | null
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

// ── Deal config — sourced from central config ─────────────────────────────────
type SplitDeal  = { type: 'split';  ofMain: number; of2nd: number; fansly: number }
type SalaryDeal = { type: 'salary'; amount: number }
type Deal = SplitDeal | SalaryDeal

const MODEL_DEALS: Record<string, Deal> = Object.fromEntries(
  MODEL_LIST.map(m => [m.name, m.deal as Deal])
)

const PLATFORM_ORDER    = ['onlyfans_1st', 'onlyfans_2nd', 'fansly_1st', 'fansly_2nd', 'fansly_3rd'] as const
const SHARING_PLATFORMS = ['onlyfans_1st', 'fansly_1st'] as const
type Platform = typeof PLATFORM_ORDER[number]

const PLATFORM_LABEL: Record<Platform, string> = {
  onlyfans_1st: 'OnlyFans 1st',
  onlyfans_2nd: 'OnlyFans 2nd',
  fansly_1st:   'Fansly 1st',
  fansly_2nd:   'Fansly 2nd',
  fansly_3rd:   'Fansly 3rd',
}

const PLATFORM_COLOR: Record<Platform, string> = {
  onlyfans_1st: '#00AFF0',
  onlyfans_2nd: '#9333EA',
  fansly_1st:   '#FF3EA5',
  fansly_2nd:   '#e11d7a',
  fansly_3rd:   '#9f1259',
}

const PLATFORM_ROW_BG: Record<Platform, string> = {
  onlyfans_1st: 'rgba(0,175,240,0.06)',
  onlyfans_2nd: 'rgba(147,51,234,0.06)',
  fansly_1st:   'rgba(255,62,165,0.06)',
  fansly_2nd:   'rgba(225,29,122,0.06)',
  fansly_3rd:   'rgba(159,18,89,0.06)',
}
const PLATFORM_BORDER_COLOR: Record<Platform, string> = {
  onlyfans_1st: 'rgba(0,175,240,0.35)',
  onlyfans_2nd: 'rgba(147,51,234,0.35)',
  fansly_1st:   'rgba(255,62,165,0.35)',
  fansly_2nd:   'rgba(225,29,122,0.35)',
  fansly_3rd:   'rgba(159,18,89,0.35)',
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
  if (p === 'onlyfans_1st') return deal.ofMain
  if (p === 'onlyfans_2nd') return deal.of2nd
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

// ── Dynamic model structure (derived from creators API) ───────────────────────
interface DynModel {
  name: string
  parentModel?: string
  accountLabel?: string
  deal: Deal
  accountSlots: number
  color: string
  platforms: string[]
}

// ── Account data passed into group section ─────────────────────────────────────
interface AccountData {
  name: string
  deal: Deal
  platforms: Record<string, { gross: number }>
  runningCost: number
  ggGrossRevenue: number
  accountCosts: Record<string, { runningCost: number; staffCost: number; extraCost: number }>
  photoUrl: string | null
}

// ── Model group section ────────────────────────────────────────────────────────
function ModelGroupSection({
  primaryName, accounts, useGross, showPredicted, dayOfMonth, daysInMonth, photoUrl, showFixedCosts, modelByName, monthKey,
}: {
  primaryName: string
  accounts: AccountData[]
  useGross: boolean
  showPredicted: boolean
  dayOfMonth: number
  daysInMonth: number
  photoUrl: string | null
  showFixedCosts: boolean
  modelByName: Record<string, { accountLabel?: string }>
  monthKey: string
}) {
  const [expanded, setExpanded] = useState(true)
  const COLS = '200px 1fr 1fr 1fr 1fr 1fr 1fr 1fr'

  function project(v: number) {
    return dayOfMonth > 0 ? (v / dayOfMonth) * daysInMonth : 0
  }

  // Compute per-account totals for group header summary using per-platform cost breakdown
  const groupTotals = accounts.reduce((g, acct) => {
    const activePlats = PLATFORM_ORDER.filter(p => p in acct.platforms)
    const plRev   = activePlats.reduce((s, p) => s + getVal(acct.platforms, p, useGross), 0)
    const plAg    = activePlats.reduce((s, p) => {
      const rev = getVal(acct.platforms, p, useGross)
      return s + (acct.deal.type === 'salary' ? rev : rev * agencySplit(acct.deal, p))
    }, 0)
    const ggRev     = useGross ? acct.ggGrossRevenue : acct.ggGrossRevenue * NET
    const salary    = acct.deal.type === 'salary' ? getMonthSalary(primaryName, monthKey, acct.deal.amount) : 0
    const dispAg    = (showPredicted ? project(plAg) : plAg) + ggRev
    const dispRev   = (showPredicted ? project(plRev) : plRev) + ggRev
    const acctRunning = showFixedCosts ? activePlats.reduce((s, p) => s + (acct.accountCosts[p]?.runningCost ?? 0), 0) : 0
    const acctStaff   = activePlats.reduce((s, p) => s + (acct.accountCosts[p]?.staffCost ?? 0), 0)
    const acctExtra   = activePlats.reduce((s, p) => s + (acct.accountCosts[p]?.extraCost ?? 0), 0)
    return {
      revenue: g.revenue + dispRev,
      agency:  g.agency  + dispAg,
      costs:   g.costs   + acctRunning + acctStaff + acctExtra + salary,
      profit:  g.profit  + (dispAg - acctRunning - acctStaff - acctExtra - salary),
    }
  }, { revenue: 0, agency: 0, costs: 0, profit: 0 })

  const profitColor = groupTotals.profit >= 0 ? GREEN : RED

  return (
    <div style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 14, overflow: 'hidden', marginBottom: 16 }}>

      {/* ── Group header ── */}
      <div onClick={() => setExpanded(e => !e)} style={{
        padding: '18px 24px', cursor: 'pointer',
        display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap',
        borderBottom: expanded ? `1px solid ${BORDER}` : 'none',
        background: '#0d0d0d',
      }}>
        {/* Photo + primary name */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: '0 0 auto' }}>
          {photoUrl ? (
            <img src={photoUrl} alt={primaryName} style={{ width: 46, height: 46, borderRadius: '50%', objectFit: 'cover', border: `2px solid ${GREEN}44` }} />
          ) : (
            <div style={{ width: 46, height: 46, borderRadius: '50%', background: `${GREEN}18`, border: `2px solid ${GREEN}33`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: 17, color: GREEN }}>
              {primaryName[0]}
            </div>
          )}
          <div>
            <p style={{ margin: 0, color: '#fff', fontSize: 17, fontWeight: 900 }}>{primaryName}</p>
            <p style={{ margin: '2px 0 0', color: '#444', fontSize: 11 }}>{accounts.length} account{accounts.length > 1 ? 's' : ''}</p>
          </div>
        </div>

        {/* Account badges */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          {accounts.map(acct => (
            <div key={acct.name} style={{ background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: 8, padding: '3px 10px' }}>
              <span style={{ color: '#666', fontSize: 11, fontWeight: 600 }}>
                {acct.name}
                {modelByName[acct.name]?.accountLabel ? ` · ${modelByName[acct.name].accountLabel}` : ''}
              </span>
            </div>
          ))}
        </div>

        {/* Group totals */}
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 28, alignItems: 'center' }}>
          {[
            { label: 'Revenue',    value: fmt(groupTotals.revenue), color: '#fff'  },
            { label: 'Agency',     value: fmt(groupTotals.agency),  color: ORANGE  },
            { label: 'Net Profit', value: fmt(groupTotals.profit),  color: profitColor },
          ].map(({ label, value, color }) => (
            <div key={label} style={{ textAlign: 'right' }}>
              <p style={{ margin: 0, color: '#555', fontSize: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.6 }}>{label}</p>
              <p style={{ margin: '2px 0 0', color, fontSize: 16, fontWeight: 800, fontFamily: 'monospace' }}>{value}</p>
            </div>
          ))}
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#444" strokeWidth="2" strokeLinecap="round"
            style={{ transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s', flexShrink: 0 }}>
            <path d="M3 6l5 5 5-5"/>
          </svg>
        </div>
      </div>

      {/* ── Expanded: each account ── */}
      {expanded && (() => {
        const HEADERS = ['Account / Platform', 'Gross Revenue', 'Net Revenue', 'Agency Share', 'Running Costs', 'Staff Costs', 'Extra Costs', 'Profit']
        const HEADER_COLORS = ['#444','#444','#444', ORANGE, RED, '#818CF8', '#6366F1', GREEN]

        // Group totals for footer
        let gGross = 0, gNet = 0, gAgency = 0, gRunning = 0, gStaff = 0, gExtra = 0, gSalary = 0, gGGRev = 0

        const accountSections = accounts.map(acct => {
          const activePlats = PLATFORM_ORDER.filter(p => p in acct.platforms)
          if (activePlats.length === 0) return null

          const ggRev   = useGross ? acct.ggGrossRevenue : acct.ggGrossRevenue * NET
          const salary  = acct.deal.type === 'salary' ? getMonthSalary(primaryName, monthKey, acct.deal.amount) : 0
          const perPlat = activePlats.map(p => {
            const revenue   = getVal(acct.platforms, p, useGross)
            const agencyPct = agencySplit(acct.deal, p)
            const agencyRev = acct.deal.type === 'salary' ? revenue : revenue * agencyPct
            return { p, revenue, agencyRev, agencyPct }
          })

          const acctGross   = perPlat.reduce((s, x) => s + (showPredicted ? project(x.revenue) : x.revenue), 0)
          const acctNet     = acctGross * NET
          const acctAgency  = perPlat.reduce((s, x) => s + (showPredicted ? project(x.agencyRev) : x.agencyRev), 0) + ggRev
          const acctRunning = showFixedCosts
            ? activePlats.reduce((s, p) => s + (acct.accountCosts[p]?.runningCost ?? 0), 0)
            : 0
          const acctStaff  = activePlats.reduce((s, p) => s + (acct.accountCosts[p]?.staffCost ?? 0), 0)
          const acctExtra      = activePlats.reduce((s, p) => s + (acct.accountCosts[p]?.extraCost ?? 0), 0)
          const acctProfit     = acctAgency - acctRunning - acctStaff - acctExtra - salary

          gGross   += acctGross
          gNet     += acctNet
          gAgency  += acctAgency
          gRunning += acctRunning
          gStaff   += acctStaff
          gExtra   += acctExtra
          gSalary  += salary
          gGGRev   += ggRev

          const acctProfColor = acctProfit >= 0 ? GREEN : RED

          return (
            <div key={acct.name}>
              {/* Account sub-header */}
              <div style={{ padding: '10px 24px', background: '#111', borderBottom: `1px solid ${BORDER}`, display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ width: 3, height: 16, borderRadius: 999, background: '#333' }} />
                <span style={{ color: '#fff', fontSize: 13, fontWeight: 800 }}>{acct.name}</span>
                {modelByName[acct.name]?.accountLabel && (
                  <span style={{ background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: 6, color: '#555', fontSize: 10, fontWeight: 600, padding: '2px 7px' }}>
                    {modelByName[acct.name].accountLabel}
                  </span>
                )}
                {acct.deal.type === 'salary' && acct.deal.amount > 0 && (
                  <span style={{ color: RED, fontSize: 11, marginLeft: 'auto' }}>−{fmt(salary)}/mo salary</span>
                )}
              </div>

              {/* Platform rows */}
              {perPlat.map(({ p, revenue, agencyRev, agencyPct }, i) => {
                const gross      = showPredicted ? project(revenue) : revenue
                const net        = gross * NET
                const dAgency    = showPredicted ? project(agencyRev) : agencyRev
                const { runningCost: rc, staffCost, extraCost } = acct.accountCosts[p] ?? { runningCost: 0, staffCost: 0, extraCost: 0 }
                const runningCost = showFixedCosts ? rc : 0
                const platProfit  = dAgency - runningCost - staffCost - extraCost
                const pColor     = PLATFORM_COLOR[p]
                const profC      = platProfit >= 0 ? GREEN : RED
                const isLast     = i === perPlat.length - 1

                return (
                  <div key={p} style={{ display: 'grid', gridTemplateColumns: COLS, padding: '12px 24px 12px 40px', borderBottom: isLast && ggRev === 0 ? 'none' : `1px solid ${BORDER}`, borderLeft: `3px solid ${PLATFORM_BORDER_COLOR[p]}`, background: PLATFORM_ROW_BG[p], alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: pColor + '18', border: `1px solid ${pColor}40`, borderRadius: 7, padding: '3px 9px' }}>
                        <span style={{ width: 7, height: 7, borderRadius: '50%', background: pColor, display: 'inline-block' }} />
                        <span style={{ color: pColor, fontSize: 11, fontWeight: 700 }}>{PLATFORM_LABEL[p]}</span>
                      </div>
                      <span style={{ color: '#444', fontSize: 10 }}>{platformDealLabel(acct.deal, p)} agency</span>
                    </div>
                    <p style={{ margin: 0, color: '#fff', fontSize: 12, fontWeight: 700, fontFamily: 'monospace', textAlign: 'right' }}>{fmtDec(gross)}</p>
                    <p style={{ margin: 0, color: '#aaa', fontSize: 12, fontFamily: 'monospace', textAlign: 'right' }}>{fmtDec(net)}</p>
                    <div style={{ textAlign: 'right' }}>
                      <p style={{ margin: 0, color: ORANGE, fontSize: 12, fontWeight: 700, fontFamily: 'monospace' }}>{fmtDec(dAgency)}</p>
                      <p style={{ margin: '1px 0 0', color: '#444', fontSize: 9 }}>{Math.round(agencyPct * 100)}% of {useGross ? 'gross' : 'net'}</p>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      {runningCost > 0 ? <p style={{ margin: 0, color: RED, fontSize: 12, fontWeight: 700, fontFamily: 'monospace' }}>−{fmt(runningCost)}</p>
                                       : <p style={{ margin: 0, color: '#333', fontSize: 11, fontStyle: 'italic' }}>—</p>}
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      {staffCost > 0 ? <p style={{ margin: 0, color: '#818CF8', fontSize: 12, fontWeight: 700, fontFamily: 'monospace' }}>−{fmt(staffCost)}</p>
                                     : <p style={{ margin: 0, color: '#333', fontSize: 11, fontStyle: 'italic' }}>—</p>}
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      {extraCost > 0 ? <p style={{ margin: 0, color: '#6366F1', fontSize: 12, fontWeight: 700, fontFamily: 'monospace' }}>−{fmt(extraCost)}</p>
                                     : <p style={{ margin: 0, color: '#333', fontSize: 11, fontStyle: 'italic' }}>—</p>}
                    </div>
                    <div style={{ textAlign: 'right', background: profC + '10', border: `1px solid ${profC}25`, borderRadius: 7, padding: '5px 9px' }}>
                      <p style={{ margin: 0, color: profC, fontSize: 12, fontWeight: 800, fontFamily: 'monospace' }}>{platProfit >= 0 ? '+' : ''}{fmt(platProfit)}</p>
                    </div>
                  </div>
                )
              })}

              {/* GG row for this account (if any) */}
              {ggRev > 0 && (
                <div style={{ display: 'grid', gridTemplateColumns: COLS, padding: '10px 24px 10px 40px', borderBottom: `1px solid ${BORDER}`, background: GOLD + '06', borderLeft: `3px solid ${GOLD}44`, alignItems: 'center' }}>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: GOLD + '15', border: `1px solid ${GOLD}35`, borderRadius: 7, padding: '3px 9px', width: 'fit-content' }}>
                    <span style={{ fontSize: 12 }}>⭐</span>
                    <span style={{ color: GOLD, fontSize: 11, fontWeight: 700 }}>GG Selling</span>
                  </div>
                  <p style={{ margin: 0, color: GOLD, fontSize: 12, fontFamily: 'monospace', textAlign: 'right' }}>{fmtDec(acct.ggGrossRevenue)}</p>
                  <p style={{ margin: 0, color: GOLD, fontSize: 12, fontFamily: 'monospace', textAlign: 'right' }}>{fmtDec(ggRev)}</p>
                  <p style={{ margin: 0, color: GOLD, fontSize: 12, fontWeight: 700, fontFamily: 'monospace', textAlign: 'right' }}>{fmtDec(ggRev)}</p>
                  <p style={{ margin: 0, color: '#333', fontSize: 11, fontStyle: 'italic', textAlign: 'right' }}>—</p>
                  <p style={{ margin: 0, color: '#333', fontSize: 11, fontStyle: 'italic', textAlign: 'right' }}>—</p>
                  <p style={{ margin: 0, color: '#333', fontSize: 11, fontStyle: 'italic', textAlign: 'right' }}>—</p>
                  <p style={{ margin: 0, color: GOLD, fontSize: 12, fontWeight: 800, fontFamily: 'monospace', textAlign: 'right' }}>+{fmt(ggRev)}</p>
                </div>
              )}

              {/* Account subtotal */}
              <div style={{ display: 'grid', gridTemplateColumns: COLS, padding: '10px 24px 10px 40px', background: '#0d0d0d', borderBottom: `2px solid ${acctProfColor}18`, alignItems: 'center' }}>
                <p style={{ margin: 0, color: '#444', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.6 }}>
                  {acct.name} total{salary > 0 ? ` · −${fmt(salary)} salary` : ''}
                </p>
                <p style={{ margin: 0, color: '#ccc', fontSize: 12, fontWeight: 700, fontFamily: 'monospace', textAlign: 'right' }}>{fmt(acctGross)}</p>
                <p style={{ margin: 0, color: '#888', fontSize: 12, fontFamily: 'monospace', textAlign: 'right' }}>{fmt(acctNet)}</p>
                <p style={{ margin: 0, color: ORANGE, fontSize: 12, fontWeight: 700, fontFamily: 'monospace', textAlign: 'right' }}>{fmt(acctAgency)}</p>
                <div style={{ textAlign: 'right' }}>
                  {acctRunning > 0 ? <p style={{ margin: 0, color: RED, fontSize: 12, fontFamily: 'monospace' }}>−{fmt(acctRunning)}</p>
                                   : <p style={{ margin: 0, color: '#333', fontSize: 11, fontStyle: 'italic' }}>—</p>}
                </div>
                <div style={{ textAlign: 'right' }}>
                  {acctStaff > 0 ? <p style={{ margin: 0, color: '#818CF8', fontSize: 12, fontFamily: 'monospace' }}>−{fmt(acctStaff)}</p>
                                 : <p style={{ margin: 0, color: '#333', fontSize: 11, fontStyle: 'italic' }}>—</p>}
                </div>
                <div style={{ textAlign: 'right' }}>
                  {acctExtra > 0 ? <p style={{ margin: 0, color: '#6366F1', fontSize: 12, fontFamily: 'monospace' }}>−{fmt(acctExtra)}</p>
                                 : <p style={{ margin: 0, color: '#333', fontSize: 11, fontStyle: 'italic' }}>—</p>}
                </div>
                <div style={{ textAlign: 'right', background: acctProfColor + '12', border: `1px solid ${acctProfColor}30`, borderRadius: 7, padding: '5px 9px' }}>
                  <p style={{ margin: 0, color: acctProfColor, fontSize: 13, fontWeight: 900, fontFamily: 'monospace' }}>{acctProfit >= 0 ? '+' : ''}{fmt(acctProfit)}</p>
                </div>
              </div>
            </div>
          )
        })

        const gProfit    = gAgency - gRunning - gStaff - gExtra - gSalary
        const gProfColor = gProfit >= 0 ? GREEN : RED

        return (
          <div>
            {/* Column headers */}
            <div style={{ display: 'grid', gridTemplateColumns: COLS, padding: '8px 24px', borderBottom: `1px solid ${BORDER}`, background: '#0a0a0a' }}>
              {HEADERS.map((h, i) => (
                <p key={h} style={{ margin: 0, color: HEADER_COLORS[i], fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.7, textAlign: i === 0 ? 'left' : 'right' }}>{h}</p>
              ))}
            </div>

            {accountSections}

            {/* Group total */}
            <div style={{ display: 'grid', gridTemplateColumns: COLS, padding: '16px 24px', background: '#0a0a0a', borderTop: `2px solid ${gProfColor}30`, alignItems: 'center' }}>
              <div>
                <p style={{ margin: 0, color: '#888', fontSize: 11, fontWeight: 800, textTransform: 'uppercase', letterSpacing: 0.8 }}>{primaryName} Total</p>
                <p style={{ margin: '2px 0 0', color: '#444', fontSize: 10 }}>{accounts.length} account{accounts.length > 1 ? 's' : ''} combined{gSalary > 0 ? ` · −${fmt(gSalary)} salary` : ''}</p>
              </div>
              <p style={{ margin: 0, color: '#fff', fontSize: 13, fontWeight: 800, fontFamily: 'monospace', textAlign: 'right' }}>{fmt(gGross)}</p>
              <p style={{ margin: 0, color: '#aaa', fontSize: 13, fontWeight: 700, fontFamily: 'monospace', textAlign: 'right' }}>{fmt(gNet)}</p>
              <p style={{ margin: 0, color: ORANGE, fontSize: 13, fontWeight: 800, fontFamily: 'monospace', textAlign: 'right' }}>{fmt(gAgency)}</p>
              <div style={{ textAlign: 'right' }}>
                {gRunning > 0 ? <p style={{ margin: 0, color: RED, fontSize: 13, fontWeight: 800, fontFamily: 'monospace' }}>−{fmt(gRunning)}</p>
                              : <p style={{ margin: 0, color: '#333', fontSize: 12, fontStyle: 'italic' }}>—</p>}
              </div>
              <div style={{ textAlign: 'right' }}>
                {gStaff > 0 ? <p style={{ margin: 0, color: '#818CF8', fontSize: 13, fontWeight: 800, fontFamily: 'monospace' }}>−{fmt(gStaff)}</p>
                            : <p style={{ margin: 0, color: '#333', fontSize: 12, fontStyle: 'italic' }}>—</p>}
              </div>
              <div style={{ textAlign: 'right' }}>
                {gExtra > 0 ? <p style={{ margin: 0, color: '#6366F1', fontSize: 13, fontWeight: 800, fontFamily: 'monospace' }}>−{fmt(gExtra)}</p>
                            : <p style={{ margin: 0, color: '#333', fontSize: 12, fontStyle: 'italic' }}>—</p>}
              </div>
              <div style={{ textAlign: 'right', background: gProfColor + '15', border: `1px solid ${gProfColor}40`, borderRadius: 9, padding: '8px 12px' }}>
                <p style={{ margin: 0, color: gProfColor, fontSize: 16, fontWeight: 900, fontFamily: 'monospace' }}>{gProfit >= 0 ? '+' : ''}{fmt(gProfit)}</p>
              </div>
            </div>
          </div>
        )
      })()}
    </div>
  )
}

// ── Old ModelCard (kept for reference, replaced by ModelGroupSection) ──────────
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
  accountCosts: Record<string, { runningCost: number; staffCost: number; extraCost: number }>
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
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <p style={{ margin: 0, color: '#fff', fontSize: 15, fontWeight: 800 }}>{model}</p>
              {MODEL_BY_NAME[model]?.parentModel && (
                <span style={{ background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: 6, color: '#555', fontSize: 10, fontWeight: 600, padding: '2px 7px', letterSpacing: 0.3 }}>
                  {MODEL_BY_NAME[model].parentModel} {MODEL_BY_NAME[model].accountLabel}
                </span>
              )}
            </div>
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
        const totOverhead = activePlatforms.reduce((s, p) => s + ((accountCosts[p]?.runningCost ?? 0) + (accountCosts[p]?.staffCost ?? 0)), 0)
        const totMCost    = activePlatforms.reduce((s, p) => s + (accountCosts[p]?.extraCost ?? 0), 0)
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
              const { runningCost: rc, staffCost: sc, extraCost: ec } = accountCosts[p] ?? { runningCost: 0, staffCost: 0, extraCost: 0 }
              const overhead     = rc + sc
              const modelCost    = ec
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

            {/* GG Selling row — always visible */}
            <div style={{ display: 'grid', gridTemplateColumns: COLS, padding: '12px 24px', borderTop: `1px solid ${BORDER}`, background: GOLD + '08', borderLeft: `3px solid ${GOLD}55`, alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: GOLD + '18', border: `1px solid ${GOLD}40`, borderRadius: 8, padding: '4px 10px' }}>
                  <span style={{ fontSize: 13 }}>⭐</span>
                  <span style={{ color: GOLD, fontSize: 12, fontWeight: 700 }}>GG Selling</span>
                </div>
                <p style={{ margin: 0, color: '#555', fontSize: 10 }}>100% agency</p>
              </div>
              <p style={{ margin: 0, color: ggGrossRevenue > 0 ? GOLD : '#444', fontSize: 13, fontWeight: 700, fontFamily: 'monospace', textAlign: 'right' }}>{fmtDec(ggGrossRevenue)}</p>
              <p style={{ margin: 0, color: ggRevenue > 0 ? GOLD : '#444', fontSize: 13, fontWeight: 700, fontFamily: 'monospace', textAlign: 'right' }}>{fmtDec(ggRevenue)}</p>
              <p style={{ margin: 0, color: ggRevenue > 0 ? GOLD : '#444', fontSize: 13, fontWeight: 700, fontFamily: 'monospace', textAlign: 'right' }}>{fmtDec(ggRevenue)}</p>
              <p style={{ margin: 0, color: '#444', fontSize: 12, fontStyle: 'italic', textAlign: 'right' }}>—</p>
              <p style={{ margin: 0, color: '#444', fontSize: 12, fontStyle: 'italic', textAlign: 'right' }}>—</p>
              <p style={{ margin: 0, color: '#888', fontSize: 13, fontFamily: 'monospace', textAlign: 'right' }}>—</p>
              <p style={{ margin: 0, color: ggRevenue > 0 ? GOLD : '#444', fontSize: 13, fontWeight: 800, fontFamily: 'monospace', textAlign: 'right' }}>{ggRevenue > 0 ? `+${fmt(ggRevenue)}` : '$0'}</p>
            </div>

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
  const [data, setData]               = useState<Record<string, Record<string, { gross: number }>>>({})
  const [lastMonthData, setLastMonthData] = useState<Record<string, Record<string, { gross: number }>>>({})
  const [costs, setCosts]             = useState<CostRow[]>([])
  const [photos, setPhotos]           = useState<Record<string, string | null>>({}) // model name → photo_url
  const [staffPay, setStaffPay]       = useState<{ month_key: string | null; total_pay: number }[]>([])
  const [ggDeals, setGgDeals]         = useState<GGDeal[]>([])
  const [creators, setCreators]       = useState<any[]>([])
  const [dayOfMonth, setDayOfMonth]   = useState(1)
  const [daysInMonth, setDaysInMonth] = useState(30)
  const [lastMonthDays, setLastMonthDays] = useState(30)
  const [loading, setLoading]         = useState(true)
  const [useGross, setUseGross]       = useState(false)
  const [viewMode, setViewMode]       = useState<'actual' | 'predicted' | 'last_month'>('actual')
  const [showFixedCosts, setShowFixedCosts] = useState(true)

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
    const [revJson, lastMonthRevJson, costsJson, modelsJson, staffJson, ggJson, creatorsJson] = await Promise.all([
      fetch('/api/model-revenue').then(r => r.json()),
      fetch('/api/model-revenue?period=last_month').then(r => r.json()),
      fetch('/api/running-costs').then(r => r.json()),
      fetch('/api/models').then(r => r.json()),
      fetch('/api/staff-pay').then(r => r.json()),
      fetch('/api/gg-selling').then(r => r.json()),
      fetch('/api/creators?include_archived=true').then(r => r.json()),
    ])
    setData(revJson.data ?? {})
    setDayOfMonth(revJson.dayOfMonth ?? 1)
    setDaysInMonth(revJson.daysInMonth ?? 30)
    setLastMonthData(lastMonthRevJson.data ?? {})
    setLastMonthDays(lastMonthRevJson.daysInMonth ?? 30)
    setCosts(Array.isArray(costsJson) ? costsJson : [])
    setStaffPay(Array.isArray(staffJson) ? staffJson : [])
    setGgDeals(Array.isArray(ggJson.deals) ? ggJson.deals : [])
    const allCreators = creatorsJson.creators ?? []
    setCreators(allCreators)
    // Build name → photo_url map (legacy models table + creators table)
    const photoMap: Record<string, string | null> = {}
    for (const m of (modelsJson.models ?? [])) {
      photoMap[m.name] = m.photo_url ?? null
    }
    for (const c of allCreators) {
      if (c.photo_url) photoMap[c.name] = c.photo_url
    }
    setPhotos(photoMap)
    setLoading(false)
  }, [])

  useEffect(() => { loadData() }, [loadData])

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
  const thisMonthStart = `${now2.getFullYear()}-${String(now2.getMonth()+1).padStart(2,'0')}-01`
  const thisMonthEnd   = `${now2.getFullYear()}-${String(now2.getMonth()+1).padStart(2,'0')}-${String(new Date(now2.getFullYear(), now2.getMonth()+1, 0).getDate()).padStart(2,'0')}`
  const activeGGDeals = ggDeals.filter(d => {
    const dt = d.sale_date ?? d.created_at.slice(0, 10)
    if (isLastMonth) return dt >= lmStartStr && dt <= lmEndStr
    return dt >= thisMonthStart && dt <= thisMonthEnd
  })

  // Staff & cost month key
  const activeCostMonth = isLastMonth ? lmStart : now2
  const activeStaffKey  = `${activeCostMonth.getFullYear()}-${String(activeCostMonth.getMonth()+1).padStart(2,'0')}`

  function project(v: number) {
    return activeDayOfMonth > 0 ? (v / activeDayOfMonth) * activeDaysInMonth : 0
  }

  // ── Dynamic model list — derived from creators API ───────────────────────────
  // Show a creator if: active, OR archived but dropped on/after the period end (active the whole period)
  const periodStart = isLastMonth ? lmStartStr : thisMonthStart
  const periodEnd   = isLastMonth ? lmEndStr   : thisMonthEnd
  const activeCreators = creators.filter(c => {
    if (c.status === 'active') return true
    if (c.status === 'archived' && c.dropped_date) return c.dropped_date >= periodEnd
    return false
  })
  const activeCreatorNames = new Set(activeCreators.map((c: any) => c.name))
  const configModelNames = new Set(MODEL_LIST.map(m => m.name))
  const validPlatformSlugs = new Set(['onlyfans_1st','onlyfans_2nd','onlyfans_3rd','fansly_1st','fansly_2nd','fansly_3rd'])

  // Build dynamic deal map: config models filtered to active + new DB-only creators
  const dynamicModelDeals: Record<string, Deal> = {}
  if (creators.length > 0) {
    for (const m of MODEL_LIST) {
      if (activeCreatorNames.has(m.name)) dynamicModelDeals[m.name] = m.deal as Deal
    }
    for (const c of activeCreators) {
      if (configModelNames.has(c.name)) continue
      const primaryAcct = (c.accounts ?? []).find((a: any) => a.platform?.endsWith('_1st'))
      const split = primaryAcct?.split_percentage ?? 0.5
      dynamicModelDeals[c.name] = c.type === 'salary'
        ? { type: 'salary', amount: c.salary_amount ?? 0 }
        : { type: 'split', ofMain: split, of2nd: split, fansly: split }
    }
  } else {
    // Before creators load, fall back to full config list
    for (const m of MODEL_LIST) dynamicModelDeals[m.name] = m.deal as Deal
  }

  // Build dynamic model list for grouped sections
  const dynamicModelList: DynModel[] = []
  if (creators.length > 0) {
    for (const m of MODEL_LIST) {
      if (activeCreatorNames.has(m.name)) {
        dynamicModelList.push({ name: m.name, parentModel: m.parentModel, accountLabel: m.accountLabel, deal: m.deal as Deal, accountSlots: m.accountSlots, color: m.color, platforms: m.platforms as string[] })
      }
    }
    for (const c of activeCreators) {
      if (configModelNames.has(c.name)) continue
      const platforms = (c.accounts ?? []).filter((a: any) => validPlatformSlugs.has(a.platform)).map((a: any) => a.platform as string)
      dynamicModelList.push({ name: c.name, deal: dynamicModelDeals[c.name], accountSlots: (c.accounts?.length) || 1, color: c.color || '#888888', platforms })
    }
  } else {
    for (const m of MODEL_LIST) {
      dynamicModelList.push({ name: m.name, parentModel: m.parentModel, accountLabel: m.accountLabel, deal: m.deal as Deal, accountSlots: m.accountSlots, color: m.color, platforms: m.platforms as string[] })
    }
  }

  const dynamicModelByName: Record<string, DynModel> = Object.fromEntries(dynamicModelList.map(m => [m.name, m]))
  const dynamicModelAccountSlots: Record<string, number> = Object.fromEntries(dynamicModelList.map(m => [m.name, m.accountSlots]))
  const dynamicTotalAccounts = Math.max(dynamicModelList.reduce((s, m) => s + m.accountSlots, 0), 1)

  const models = Object.keys(dynamicModelDeals)

  // ── Running cost calculations ──────────────────────────────────────────────

  // Filter costs to the month matching the current view (current month or last month)
  const now = new Date()
  const activeCosts = costs.filter(c => {
    if (!c.active) return false
    const d = c.cost_date ? new Date(c.cost_date + 'T00:00:00') : new Date(c.created_at)
    return d.getFullYear() === activeCostMonth.getFullYear() && d.getMonth() === activeCostMonth.getMonth()
  })
  const generalMonthly = activeCosts.filter(c => c.cost_type === 'general').reduce((s, c) => s + toMonthly(c.amount, c.frequency), 0)

  // Divide costs across all active account slots (dynamic count)
  const generalPerAccount = generalMonthly / dynamicTotalAccounts

  // Staff costs for the active month (current or last)
  const totalStaffMonthly = staffPay
    .filter(r => r.month_key === activeStaffKey)
    .reduce((s, r) => s + (r.total_pay ?? 0), 0)
  const staffPerAccount = totalStaffMonthly / dynamicTotalAccounts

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

  // Total overhead per model = (general + staff cost per slot) × this model's slots + model-specific costs
  function runningCostForModel(model: string): number {
    const slots = dynamicModelAccountSlots[model] ?? 0
    return ((generalPerAccount + staffPerAccount) * slots) + modelSpecificCost(model)
  }

  // Per-account cost breakdown — returns { runningCost, staffCost, extraCost } per platform.
  // onlyfans_2nd and other non-primary platforms get zero costs (outsourced / no overhead).
  function accountCostMap(model: string): Record<string, { runningCost: number; staffCost: number; extraCost: number }> {
    const platforms  = activeData[model] ?? {}
    const modelCfg   = dynamicModelByName[model]
    const numSharing = modelCfg ? modelCfg.platforms.filter(p => (SHARING_PLATFORMS as readonly string[]).includes(p)).length : 1
    const modelCosts = activeCosts.filter(c => c.cost_type === 'model' && c.model_name === model)
    const result: Record<string, { runningCost: number; staffCost: number; extraCost: number }> = {}
    for (const p of PLATFORM_ORDER) {
      if (!(p in platforms)) continue
      const isSharing = (SHARING_PLATFORMS as readonly string[]).includes(p)
      if (!isSharing) {
        result[p] = { runningCost: 0, staffCost: 0, extraCost: 0 }
        continue
      }
      const runningCost = generalPerAccount
      const staffCost   = staffPerAccount
      const extraCost   = modelCosts.reduce((s, c) => {
        const ap = c.account_platform ?? 'both'
        if (ap === 'both')                               return s + toMonthly(c.amount, c.frequency) / Math.max(numSharing, 1)
        if (ap === 'onlyfans' && p === 'onlyfans_1st')  return s + toMonthly(c.amount, c.frequency)
        if (ap === 'fansly'   && p === 'fansly_1st')    return s + toMonthly(c.amount, c.frequency)
        return s
      }, 0)
      result[p] = { runningCost, staffCost, extraCost }
    }
    return result
  }

  const totalRunningCosts = activeCosts.reduce((s, c) => s + toMonthly(c.amount, c.frequency), 0)
  const totalOverhead     = totalRunningCosts + totalStaffMonthly

  // ── Grand totals ──────────────────────────────────────────────────────────
  let grandRevenue = 0, grandAgency = 0, grandProfit = 0
  for (const model of models) {
    const deal      = dynamicModelDeals[model]
    const platforms = activeData[model] ?? {}
    const active    = PLATFORM_ORDER.filter(p => p in platforms)
    const totalRev  = active.reduce((s, p) => s + getVal(platforms, p, useGross), 0)
    const agencyRev = active.reduce((s, p) => {
      const rev = getVal(platforms, p, useGross)
      return s + (deal.type === 'salary' ? rev : rev * agencySplit(deal, p))
    }, 0)
    const ggGross = ggGrossByModel[model] ?? 0
    const ggRev   = useGross ? ggGross : ggGross * NET
    const salary = deal.type === 'salary' ? getMonthSalary(model, activeStaffKey, deal.amount) : 0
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
            <Chip
              label="GG Selling"
              value={totalGGRevenue > 0 ? fmt(totalGGRevenue) : '$0'}
              color={GOLD}
              sub={totalGGRevenue > 0
                ? `${Object.keys(ggGrossByModel).join(', ')} · ${useGross ? 'gross' : 'net ×80%'}`
                : isLastMonth ? 'No GG sales last month' : 'No GG sales this month'}
            />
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
                  const deal      = dynamicModelDeals[model]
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
                  const salary     = deal.type === 'salary' ? getMonthSalary(model, activeStaffKey, deal.amount) : 0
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

          {/* ── Per-model grouped sections ── */}
          <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
            <h2 style={{ margin: 0, fontSize: 13, fontWeight: 700, color: '#555', textTransform: 'uppercase', letterSpacing: 0.8 }}>
              Per-Model Breakdown
            </h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              {/* Fixed costs toggle */}
              <button
                onClick={() => setShowFixedCosts(v => !v)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 10,
                  background: showFixedCosts ? '#1a1a1a' : '#0d1f0d',
                  border: `1px solid ${showFixedCosts ? '#2a2a2a' : GREEN + '40'}`,
                  borderRadius: 10, padding: '7px 14px', cursor: 'pointer',
                }}
              >
                {/* pill toggle */}
                <div style={{
                  width: 34, height: 18, borderRadius: 999, position: 'relative',
                  background: showFixedCosts ? RED + '55' : '#222',
                  border: `1px solid ${showFixedCosts ? RED + '44' : '#333'}`,
                  transition: 'background 0.2s',
                }}>
                  <div style={{
                    position: 'absolute', top: 2, left: showFixedCosts ? 16 : 2,
                    width: 12, height: 12, borderRadius: '50%',
                    background: showFixedCosts ? RED : '#444',
                    transition: 'left 0.2s, background 0.2s',
                  }} />
                </div>
                <div>
                  <p style={{ margin: 0, color: showFixedCosts ? '#ccc' : '#555', fontSize: 11, fontWeight: 700 }}>
                    Running Costs {showFixedCosts ? 'Applied' : 'Hidden'}
                  </p>
                  <p style={{ margin: '1px 0 0', color: '#444', fontSize: 10 }}>
                    {showFixedCosts ? 'Fixed overhead included per model' : 'Per-model view only · totals unchanged'}
                  </p>
                </div>
              </button>
              <span style={{ color: '#444', fontSize: 12 }}>Click any model to expand / collapse</span>
            </div>
          </div>

          {dynamicModelList.filter(m => !m.parentModel).map(primary => {
            const groupAccounts = dynamicModelList.filter(m => m.name === primary.name || m.parentModel === primary.name)

            // Platforms exclusively owned by child accounts (not in primary's config)
            const primaryCfgPlats = new Set(dynamicModelByName[primary.name]?.platforms ?? [])
            const childExclusivePlats = new Set(
              groupAccounts
                .filter(a => a.parentModel === primary.name)
                .flatMap(a => dynamicModelByName[a.name]?.platforms ?? [])
                .filter(p => !primaryCfgPlats.has(p))
            )

            const accountData: AccountData[] = groupAccounts.map(m => {
              const ownRevData     = activeData[m.name] ?? {}
              const parentCfgPlats = m.parentModel ? new Set(dynamicModelByName[m.parentModel]?.platforms ?? []) : new Set<string>()
              const parentRevData  = m.parentModel ? (activeData[m.parentModel] ?? {}) : {}
              const configPlats    = dynamicModelByName[m.name]?.platforms ?? []

              const platforms: Record<string, { gross: number }> = {}
              for (const p of configPlats) {
                // Primary: skip platforms exclusively owned by a child account
                if (!m.parentModel && childExclusivePlats.has(p)) continue
                if (p in ownRevData) {
                  platforms[p] = ownRevData[p]
                } else if (m.parentModel && !parentCfgPlats.has(p) && p in parentRevData) {
                  // Child account: fall back to parent's revenue only for platforms the parent doesn't claim itself
                  platforms[p] = parentRevData[p]
                }
              }

              return {
                name: m.name,
                deal: dynamicModelDeals[m.name],
                platforms,
                runningCost: runningCostForModel(m.name),
                ggGrossRevenue: ggGrossByModel[m.name] ?? 0,
                accountCosts: accountCostMap(m.name),
                photoUrl: photos[m.name] ?? null,
              }
            })
            return (
              <ModelGroupSection
                key={primary.name}
                primaryName={primary.name}
                accounts={accountData}
                useGross={useGross}
                showPredicted={showPredicted}
                dayOfMonth={activeDayOfMonth}
                daysInMonth={activeDaysInMonth}
                photoUrl={photos[primary.name] ?? null}
                showFixedCosts={showFixedCosts}
                modelByName={dynamicModelByName}
                monthKey={activeStaffKey}
              />
            )
          })}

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
