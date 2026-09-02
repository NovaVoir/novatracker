import { NextRequest } from 'next/server'
import { getSupabaseAdmin as getSupabase } from '@/lib/supabase'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// ─── Route-specific thresholds ────────────────────────────────────────────────

const THRESHOLDS = {
  sfs: {
    weeklyGreen: 410, weeklyAmber: 200,
    monthStar: 1638, monthKeep: 1200, monthMarginal: 808,
    monthlyCosts: 508.80,
    keepRaisedTarget: 1800,
  },
  in_house: {
    weeklyGreen: 320, weeklyAmber: 120,
    monthStar: 1281, monthKeep: 900, monthMarginal: 469,
    monthlyCosts: 288.80,
    keepRaisedTarget: 1450,
  },
}

type Route = 'sfs' | 'in_house'

function offsetDate(base: string, days: number): string {
  const d = new Date(base + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

function daysBetween(a: string, b: string): number {
  return Math.floor(
    (new Date(b + 'T00:00:00Z').getTime() - new Date(a + 'T00:00:00Z').getTime()) / 86400000
  )
}

function getZone(gross: number, route: Route): 'green' | 'amber' | 'red' {
  const t = THRESHOLDS[route]
  if (gross >= t.weeklyGreen) return 'green'
  if (gross >= t.weeklyAmber) return 'amber'
  return 'red'
}

function getDecision(
  z1: 'green' | 'amber' | 'red',
  z2: 'green' | 'amber' | 'red',
  w1: number,
  w2: number,
): string {
  if (z1 === 'green' && z2 === 'green') return 'keep'
  if (z1 === 'green' && z2 === 'amber') return 'keep_monitor'
  if (z1 === 'green' && z2 === 'red')   return 'keep_raised'
  if (z1 === 'amber' && z2 === 'green') return 'keep'
  if (z1 === 'amber' && z2 === 'amber') return w2 > w1 ? 'keep_trend' : 'cut'
  if (z1 === 'amber' && z2 === 'red')   return 'cut'
  if (z1 === 'red'   && z2 === 'green') return 'keep'
  if (z1 === 'red'   && z2 === 'amber') return 'cut'
  if (z1 === 'red'   && z2 === 'red')   return 'cut_immediate'
  return 'keep'
}

function getMonth1Decision(gross: number, route: Route): string {
  const t = THRESHOLDS[route]
  if (gross >= t.monthStar)     return 'star'
  if (gross >= t.monthKeep)     return 'keep_profitable'
  if (gross >= t.monthMarginal) return 'marginal'
  return 'cut'
}

export async function GET() {
  const sb    = getSupabase()
  const today = new Date().toISOString().slice(0, 10)

  const [
    { data: creators },
    { data: trackerRows },
  ] = await Promise.all([
    sb.from('creators').select('id, name, start_date, accounts(platform, active)').neq('status', 'archived'),
    sb.from('fansly_launch_tracker').select('*'),
  ])

  const fanslyCreators = (creators ?? []).filter(c =>
    (c.accounts as { platform: string; active: boolean }[]).some(a => a.platform.startsWith('fansly'))
  )

  // Paginate revenue to avoid 1000-row Supabase default limit
  const revMap: Record<string, Record<string, number>> = {}
  const dateFrom = offsetDate(today, -180)
  for (let page = 0; ; page++) {
    const { data: rows, error } = await sb
      .from('revenue_daily')
      .select('model_name, date, total_earnings_gross')
      .in('platform', ['fansly_1st', 'fansly_2nd', 'fansly_3rd'])
      .gte('date', dateFrom)
      .order('date')
      .range(page * 1000, page * 1000 + 999)
    if (error || !rows || rows.length === 0) break
    for (const r of rows) {
      if (!revMap[r.model_name]) revMap[r.model_name] = {}
      revMap[r.model_name][r.date] = (revMap[r.model_name][r.date] ?? 0) + r.total_earnings_gross
    }
    if (rows.length < 1000) break
  }

  function sumRevenue(name: string, from: string, to: string): number {
    const byDate = revMap[name] ?? {}
    let total = 0
    let cur = from
    while (cur <= to) {
      total += byDate[cur] ?? 0
      cur = offsetDate(cur, 1)
    }
    return total
  }

  const trackedNames  = new Set((trackerRows ?? []).map(r => r.model_name as string))
  const availableModels = fanslyCreators
    .filter(c => !trackedNames.has(c.name))
    .map(c => c.name)
    .sort()

  const models = (trackerRows ?? []).map(t => {
    const route       = (t.marketing_route ?? 'sfs') as Route
    const thresholds  = THRESHOLDS[route]
    const setupStart  = t.setup_start_date as string
    const launchStart = t.launch_start_date as string | null
    const phase       = t.phase as string

    const daysInSetup  = daysBetween(setupStart, today)
    const daysInLaunch = launchStart ? daysBetween(launchStart, today) : 0

    const w1Gross = launchStart
      ? sumRevenue(t.model_name, launchStart, offsetDate(launchStart, 6))
      : 0
    const w2Gross = launchStart
      ? sumRevenue(t.model_name, offsetDate(launchStart, 7), offsetDate(launchStart, 13))
      : 0
    const monthGross = launchStart
      ? sumRevenue(t.model_name, launchStart, offsetDate(launchStart, 29))
      : 0

    const w1End  = launchStart ? offsetDate(launchStart, 6) : null
    const w2End  = launchStart ? offsetDate(launchStart, 13) : null
    const w1Done = w1End ? today > w1End : false
    const w2Done = w2End ? today > w2End : false

    const z1 = w1Done || daysInLaunch >= 7  ? getZone(w1Gross, route) : null
    const z2 = w2Done || daysInLaunch >= 14 ? getZone(w2Gross, route) : null

    const decision      = z1 && z2 ? getDecision(z1, z2, w1Gross, w2Gross) : null
    const month1Decision = daysInLaunch >= 30 ? getMonth1Decision(monthGross, route) : null

    const todayGross = launchStart ? (revMap[t.model_name]?.[today] ?? 0) : 0

    const currentWeekStart = launchStart && daysInLaunch < 7  ? launchStart
      : launchStart && daysInLaunch < 14 ? offsetDate(launchStart, 7)
      : null
    const currentWeekGrossSoFar = currentWeekStart
      ? sumRevenue(t.model_name, currentWeekStart, today)
      : 0

    // Estimated profit: gross × 0.616 − monthly fixed costs
    const estimatedProfit    = Math.round(monthGross * 0.616 - thresholds.monthlyCosts)

    return {
      id:                    t.id as number,
      modelName:             t.model_name as string,
      phase,
      marketingRoute:        route,
      setupStartDate:        setupStart,
      launchStartDate:       launchStart,
      checklistSetup:        t.checklist_setup as boolean,
      checklistArchie:       t.checklist_archie as boolean,
      checklistTraffic:      t.checklist_traffic as boolean,
      notes:                 (t.notes ?? '') as string,
      daysInSetup,
      daysInLaunch,
      w1Gross,
      w2Gross,
      monthGross,
      todayGross,
      currentWeekGrossSoFar,
      estimatedProfit,
      monthlyCosts:          thresholds.monthlyCosts,
      weeklyGreen:           thresholds.weeklyGreen,
      weeklyAmber:           thresholds.weeklyAmber,
      keepRaisedTarget:      thresholds.keepRaisedTarget,
      z1,
      z2,
      decision,
      month1Decision,
      month1Outcome:         (t.month1_outcome ?? null) as string | null,
      w1Done,
      w2Done,
      canAdvance: (t.checklist_setup && t.checklist_archie && t.checklist_traffic) as boolean,
    }
  })

  const phaseOrder: Record<string, number> = { setup: 0, launch: 1, month1: 2, complete: 3, dropped: 4 }
  models.sort((a, b) => {
    const pDiff = (phaseOrder[a.phase] ?? 5) - (phaseOrder[b.phase] ?? 5)
    if (pDiff !== 0) return pDiff
    // Within launch: newest launch date first (fewest days in launch at top)
    if (a.phase === 'launch' && b.phase === 'launch') return a.daysInLaunch - b.daysInLaunch
    return a.modelName.localeCompare(b.modelName)
  })

  const nikiDebug = { revMapKeys: Object.keys(revMap), nikiRevMap: revMap['Niki'] ?? null, nikiModel: models.find(m => m.modelName === 'Niki') ?? null }
  return Response.json({ models, availableModels, today, _debug: nikiDebug })
}

export async function PATCH(req: NextRequest) {
  const sb   = getSupabase()
  const body = await req.json()
  const { id, ...fields } = body
  if (!id) return Response.json({ error: 'id required' }, { status: 400 })

  const today = new Date().toISOString().slice(0, 10)
  if (fields.phase === 'launch') fields.launch_start_date = today

  const { error } = await sb.from('fansly_launch_tracker')
    .update({ ...fields, updated_at: new Date().toISOString() })
    .eq('id', id)

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true })
}

export async function POST(req: NextRequest) {
  const sb = getSupabase()
  const { model_name, phase, days_in_phase, marketing_route } = await req.json()
  if (!model_name) return Response.json({ error: 'model_name required' }, { status: 400 })

  const today = new Date().toISOString().slice(0, 10)
  const days  = Number(days_in_phase ?? 0)
  const route = marketing_route ?? 'sfs'

  type Row = {
    model_name: string; phase: string; setup_start_date: string
    launch_start_date?: string; checklist_setup?: boolean
    checklist_archie?: boolean; checklist_traffic?: boolean
    marketing_route: string
  }

  let row: Row

  if (phase === 'launch') {
    row = {
      model_name, phase: 'launch',
      setup_start_date:  offsetDate(today, -(days + 10)),
      launch_start_date: offsetDate(today, -days),
      checklist_setup: true, checklist_archie: true, checklist_traffic: true,
      marketing_route: route,
    }
  } else {
    row = {
      model_name, phase: 'setup',
      setup_start_date: offsetDate(today, -days),
      marketing_route: route,
    }
  }

  const { error } = await sb.from('fansly_launch_tracker').upsert(row, { onConflict: 'model_name' })
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true })
}
