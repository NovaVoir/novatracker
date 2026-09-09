import { NextRequest } from 'next/server'
import { getSupabaseAdmin as getSupabase } from '@/lib/supabase'

export const runtime = 'nodejs'

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getMondayOf(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00Z')
  const day = d.getUTCDay()
  const diff = day === 0 ? -6 : 1 - day
  d.setUTCDate(d.getUTCDate() + diff)
  return d.toISOString().slice(0, 10)
}

function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

// Returns 1=Mon … 7=Sun
function getDow(dateStr: string): number {
  const dow = new Date(dateStr + 'T00:00:00Z').getUTCDay()
  return dow === 0 ? 7 : dow
}

// ─── Task definitions ─────────────────────────────────────────────────────────

// 6 daily tasks — appear every day
export const DAILY_TASKS = [
  {
    section: 'Accounts & Subs', key: 'accounts',
    tasks: [
      { key: 'd_subs', label: 'Check Fansly sub counts across all active accounts and flag any drops', naEligible: false },
    ],
  },
  {
    section: 'Models & Content', key: 'models',
    tasks: [
      { key: 'd_content', label: 'Chase any model who has not delivered content within 7 days', naEligible: false },
    ],
  },
  {
    section: 'Marketing Overview', key: 'marketing',
    tasks: [
      { key: 'd_posting', label: "Verify Bev & Neil posted yesterday's content quota on all accounts", naEligible: false },
      { key: 'd_promo',   label: 'Schedule and send out daily GG promo messages across all relevant accounts', naEligible: false },
      { key: 'd_ftl_tokar', label: 'Send out FTL on Tokar account', naEligible: false },
    ],
  },
  {
    section: 'GG Management', key: 'gg',
    tasks: [
      { key: 'd_gg_swaps', label: 'Quick scan of GG Swaps tab — check for any partners overdue or underdelivering', naEligible: false },
      { key: 'd_paid_gg',  label: 'Update paid GGs sub delivery in NovaTracker with latest numbers for each client', naEligible: false },
    ],
  },
]

// Day-specific tasks — stored as weekly tasks, shown only on the matching day of week
export const DAY_TASKS: {
  key: string; label: string; showOnDays: number[]; order: number; naEligible?: boolean; needsData?: boolean
}[] = [
  // Monday = 1
  { key: 'w_brief',        label: 'Send weekly content brief to every active model',                                                         showOnDays: [1], order: 1 },
  { key: 'w_report',       label: 'Submit weekly report with sub counts, observations and plan for the week ahead',                         showOnDays: [1], order: 2 },
  { key: 'w_mon_gg',       label: 'Full GG Swaps weekly analysis and send brief to Bev and Neil on who to prioritise and who to drop',      showOnDays: [1], order: 3 },
  { key: 'w_mon_subs',     label: 'Pull sub counts for every account and log week on week changes',                                          showOnDays: [1], order: 4 },
  { key: 'w_onboard',      label: 'Review all accounts in onboarding and update their status',                                               showOnDays: [1], order: 5 },
  // Tuesday = 2
  { key: 'w_tue_deepdive', label: 'Deep dive on each active account — identify best and worst performing content from last week',            showOnDays: [2], order: 6 },
  { key: 'w_tue_build',    label: "Begin building next week's content list based on findings",                                               showOnDays: [2], order: 7 },
  { key: 'w_tue_followup', label: "Follow up with any models who haven't acknowledged the content brief",                                    showOnDays: [2], order: 8 },
  // Wednesday = 3
  { key: 'w_wed_log',      label: 'Log which models have delivered content this week and which are still outstanding',                       showOnDays: [3], order: 9  },
  { key: 'w_wed_swaps',    label: "Review Bev and Neil's swap activity mid week — flag any patterns or issues",                              showOnDays: [3], order: 10 },
  { key: 'w_wed_sfs',      label: 'Relay any new SFS provider content recommendations to relevant models',                                   showOnDays: [3], order: 11 },
  // Thursday = 4
  { key: 'w_thu_content',  label: "Finalise next week's content list for all models",                                                        showOnDays: [4], order: 12 },
  { key: 'w_thu_subs',     label: 'Mid week sub count check — flag any accounts showing unusual drops',                                      showOnDays: [4], order: 13 },
  // Friday = 5
  { key: 'w_fri_gdrive',   label: 'Confirm all content received this week is uploaded and organised in Google Drive',                        showOnDays: [5], order: 14 },
  { key: 'w_fri_posting',  label: "Verify Bev and Neil's full week posting totals per account",                                              showOnDays: [5], order: 15 },
  { key: 'w_fri_notes',    label: "Prepare notes and data ready for Monday's weekly report",                                                 showOnDays: [5], order: 16 },
]

const ALL_DAILY_KEYS = DAILY_TASKS.flatMap(s => s.tasks.map(t => t.key))

// ─── GET ──────────────────────────────────────────────────────────────────────

export async function GET(req: NextRequest) {
  const sb        = getSupabase()
  const today     = new Date().toISOString().slice(0, 10)
  const viewDate  = req.nextUrl.searchParams.get('date') ?? today
  const weekStart = getMondayOf(viewDate)
  const dow       = getDow(viewDate)   // 1=Mon … 7=Sun

  const currentWeekStart = getMondayOf(today)
  const past8Weeks = Array.from({ length: 8 }, (_, i) => addDays(currentWeekStart, -(i + 1) * 7)).reverse()
  const allWeeks   = [...past8Weeks, currentWeekStart]

  // Also fetch viewDate's week if different from current week
  const allWeeksToFetch = allWeeks.includes(weekStart) ? allWeeks : [...allWeeks, weekStart]

  const [{ data: dailyComps }, { data: weeklyComps }, { data: reports }] = await Promise.all([
    sb.from('danelle_daily_completions')
      .select('*')
      .gte('date', addDays(currentWeekStart, -60))
      .lte('date', addDays(today, 1))
      .order('date'),
    sb.from('danelle_weekly_completions')
      .select('*')
      .in('week_start', allWeeksToFetch),
    sb.from('danelle_weekly_reports')
      .select('*')
      .in('week_start', allWeeks)
      .order('week_start', { ascending: false }),
  ])

  // ─── Daily tasks for viewDate ───────────────────────────────────────────────

  const viewDayComps = (dailyComps ?? []).filter(d => d.date === viewDate)
  const viewDayMap   = Object.fromEntries(viewDayComps.map(d => [d.task_key, d]))

  const dailyTasksWithStatus = DAILY_TASKS.map(sec => ({
    ...sec,
    tasks: sec.tasks.map(t => ({
      ...t,
      status:      (viewDayMap[t.key]?.status ?? 'pending') as 'done' | 'na' | 'pending',
      completedAt: viewDayMap[t.key]?.completed_at ?? null,
    })),
  }))

  // ─── Day-specific tasks for viewDate ───────────────────────────────────────

  const viewWeekComps = (weeklyComps ?? []).filter(w => w.week_start === weekStart)
  const viewWeekMap   = Object.fromEntries(viewWeekComps.map(w => [w.task_key, w]))

  const dayTasksForView = dow <= 5
    ? DAY_TASKS
        .filter(t => t.showOnDays.includes(dow))
        .sort((a, b) => a.order - b.order)
        .map(t => ({
          ...t,
          status:      (viewWeekMap[t.key]?.status ?? 'pending') as 'done' | 'pending',
          taskData:    (viewWeekMap[t.key]?.task_data ?? null) as { delivered: number; chased: number } | null,
          completedAt: viewWeekMap[t.key]?.completed_at ?? null,
        }))
    : []

  // Score for viewDate
  const allViewTasks = [
    ...dailyTasksWithStatus.flatMap(s => s.tasks),
    ...dayTasksForView,
  ]
  const applicable = allViewTasks.filter(t => t.status !== 'na')
  const dayScore   = applicable.length > 0
    ? Math.round((applicable.filter(t => t.status === 'done').length / applicable.length) * 100)
    : 0

  // ─── Admin stats (current week Mon–Fri) ────────────────────────────────────

  const weekDays = Array.from({ length: 5 }, (_, i) => addDays(currentWeekStart, i))

  const dailyBreakdown = weekDays.map(date => {
    const dayComps = (dailyComps ?? []).filter(d => d.date === date)
    const dayMap   = Object.fromEntries(dayComps.map(d => [d.task_key, d]))
    const dayDow   = getDow(date)
    const dayDayTasks = dayDow <= 5 ? DAY_TASKS.filter(t => t.showOnDays.includes(dayDow)) : []

    const wm = Object.fromEntries(
      (weeklyComps ?? []).filter(w => w.week_start === getMondayOf(date)).map(w => [w.task_key, w])
    )

    const dStatuses = ALL_DAILY_KEYS.map(k => (dayMap[k]?.status ?? 'pending') as string)
    const dApp      = dStatuses.filter(s => s !== 'na').length
    const dDone     = dStatuses.filter(s => s === 'done').length
    const dScore    = date > today ? null : dApp > 0 ? Math.round((dDone / dApp) * 100) : null

    const dtDone  = date > today ? 0 : dayDayTasks.filter(t => (wm[t.key]?.status ?? 'pending') === 'done').length
    const dtTotal = dayDayTasks.length

    return {
      date,
      dayName:       new Date(date + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' }),
      isFuture:      date > today,
      isToday:       date === today,
      dailyScore:    dScore,
      dailyDone:     date > today ? 0 : dDone,
      dailyTotal:    dApp,
      dayTasksDone:  dtDone,
      dayTasksTotal: dtTotal,
    }
  })

  const workedDays   = dailyBreakdown.filter(d => !d.isFuture)
  const weeklyAvgPct = workedDays.length > 0
    ? Math.round(workedDays.reduce((s, d) => s + (d.dailyScore ?? 0), 0) / workedDays.length)
    : 0

  const weekDayTasksDone  = dailyBreakdown.reduce((s, d) => s + d.dayTasksDone, 0)
  const weekDayTasksTotal = dailyBreakdown.reduce((s, d) => s + d.dayTasksTotal, 0)

  const summary = generateSummary({ dailyBreakdown, weeklyAvgPct, weekDayTasksDone, weekDayTasksTotal, today, currentWeekStart })

  const thisWeekReport = (reports ?? []).find(r => r.week_start === currentWeekStart) ?? null
  const pastReports    = (reports ?? []).filter(r => r.week_start !== currentWeekStart)

  // ─── Extra tasks for viewDate (stored in danelle_daily_completions with label column) ──

  const extraTasks = (dailyComps ?? [])
    .filter((d: { date: string; task_key: string; label?: string }) =>
      d.date === viewDate && d.task_key.startsWith('extra_') && d.label
    )
    .map((t: { task_key: string; date: string; label: string; status: string; completed_at: string | null }) => ({
      taskKey:     t.task_key,
      date:        t.date,
      label:       t.label,
      status:      t.status as 'done' | 'pending',
      completedAt: t.completed_at,
    }))

  return Response.json({
    viewDate, today, weekStart, dow,
    isToday:    viewDate === today,
    dailyTasks: dailyTasksWithStatus,
    dayTasks:   dayTasksForView,
    extraTasks,
    dayScore,
    adminStats: {
      weekStart: currentWeekStart,
      weeklyAvgPct,
      weekDayTasksDone,
      weekDayTasksTotal,
      dailyBreakdown,
      summary,
      thisWeekReport,
      pastReports,
    },
  })
}

// ─── Auto-generated admin summary ─────────────────────────────────────────────

function generateSummary({
  dailyBreakdown, weeklyAvgPct, weekDayTasksDone, weekDayTasksTotal, today, currentWeekStart,
}: {
  dailyBreakdown: { date: string; dayName: string; isFuture: boolean; dailyScore: number | null; dailyDone: number; dailyTotal: number; dayTasksDone: number; dayTasksTotal: number }[]
  weeklyAvgPct: number; weekDayTasksDone: number; weekDayTasksTotal: number; today: string; currentWeekStart: string
}): string {
  const workedDays = dailyBreakdown.filter(d => !d.isFuture)
  if (workedDays.length === 0) return 'No data yet this week.'

  const lines: string[] = []

  lines.push(`Week average: ${weeklyAvgPct}% daily task completion`)
  lines.push(`Weekly tasks: ${weekDayTasksDone}/${weekDayTasksTotal} completed`)

  const perfectDays = workedDays.filter(d => d.dailyScore === 100).length
  const lowDays     = workedDays.filter(d => (d.dailyScore ?? 100) < 60).length
  const missed      = workedDays.filter(d => d.dailyDone < d.dailyTotal)

  if (perfectDays > 0) lines.push(`${perfectDays} day${perfectDays > 1 ? 's' : ''} with full completion`)
  if (lowDays > 0)     lines.push(`${lowDays} day${lowDays > 1 ? 's' : ''} below 60% — review what was missed`)
  if (missed.length > 0) {
    const missedStr = missed.map(d => `${d.dayName} (${d.dailyDone}/${d.dailyTotal})`).join(', ')
    lines.push(`Incomplete days: ${missedStr}`)
  }

  const rating = weeklyAvgPct >= 90 ? 'Outstanding week'
    : weeklyAvgPct >= 75 ? 'Strong performance'
    : weeklyAvgPct >= 60 ? 'Solid effort — some gaps'
    : 'Needs attention'
  lines.push(`Rating: ${rating}`)

  const todayDow = getDow(today)
  if (getMondayOf(today) === currentWeekStart && todayDow <= 5) {
    const daysLeft = 5 - todayDow
    if (daysLeft > 0) lines.push(`${daysLeft} working day${daysLeft > 1 ? 's' : ''} left this week`)
  }

  return lines.join('\n')
}

// ─── PATCH — mark daily or weekly/day task ────────────────────────────────────

export async function PATCH(req: NextRequest) {
  const sb   = getSupabase()
  const body = await req.json()

  if (body.type === 'daily') {
    const { task_key, date, status } = body
    // Delete-then-insert avoids needing a unique constraint on (task_key, date)
    const { error: delErr } = await sb.from('danelle_daily_completions').delete().eq('task_key', task_key).eq('date', date)
    if (delErr) console.error('daily delete error:', delErr.message)
    const { error } = await sb.from('danelle_daily_completions').insert(
      { task_key, date, status, completed_at: status === 'done' ? new Date().toISOString() : null }
    )
    if (error) { console.error('daily insert error:', error.message); return Response.json({ error: error.message }, { status: 500 }) }
  } else if (body.type === 'weekly') {
    const { task_key, week_start, status, task_data } = body
    const { error: delErr } = await sb.from('danelle_weekly_completions').delete().eq('task_key', task_key).eq('week_start', week_start)
    if (delErr) console.error('weekly delete error:', delErr.message)
    const { error } = await sb.from('danelle_weekly_completions').insert(
      { task_key, week_start, status, task_data: task_data ?? null, completed_at: status === 'done' ? new Date().toISOString() : null }
    )
    if (error) { console.error('weekly insert error:', error.message); return Response.json({ error: error.message }, { status: 500 }) }
  } else if (body.type === 'extra') {
    const { task_key, date, status } = body
    const { error } = await sb.from('danelle_daily_completions')
      .update({ status, completed_at: status === 'done' ? new Date().toISOString() : null })
      .eq('task_key', task_key)
      .eq('date', date)
    if (error) return Response.json({ error: error.message }, { status: 500 })
  } else {
    return Response.json({ error: 'invalid type' }, { status: 400 })
  }

  return Response.json({ ok: true })
}

// ─── DELETE — remove an extra task ────────────────────────────────────────────

export async function DELETE(req: NextRequest) {
  const sb       = getSupabase()
  const task_key = req.nextUrl.searchParams.get('extra_key')
  const date     = req.nextUrl.searchParams.get('extra_date')
  if (!task_key || !date) return Response.json({ error: 'extra_key and extra_date required' }, { status: 400 })
  const { error } = await sb.from('danelle_daily_completions').delete().eq('task_key', task_key).eq('date', date)
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true })
}

// ─── POST — add extra task OR submit weekly report ────────────────────────────

export async function POST(req: NextRequest) {
  const sb   = getSupabase()
  const body = await req.json()

  // Add an extra task — stored in danelle_daily_completions with a unique key and label column
  if (body.action === 'add_extra') {
    const { date, label } = body
    if (!date || !label?.trim()) return Response.json({ error: 'date and label required' }, { status: 400 })
    const task_key = `extra_${Date.now()}`
    const { error } = await sb.from('danelle_daily_completions').insert({
      task_key, date, label: label.trim(), status: 'pending', completed_at: null,
    })
    if (error) { console.error('add_extra error:', error.message); return Response.json({ error: error.message }, { status: 500 }) }
    return Response.json({ ok: true, task: { taskKey: task_key, date, label: label.trim(), status: 'pending', completedAt: null } })
  }

  const { week_start, sub_counts, spikes_dropoffs, findings, plan } = body
  if (!week_start) return Response.json({ error: 'week_start required' }, { status: 400 })

  const submittedAt = new Date().toISOString()
  const is_late     = new Date(submittedAt) > new Date(week_start + 'T10:00:00Z')

  const { error } = await sb.from('danelle_weekly_reports').upsert(
    { week_start, sub_counts, spikes_dropoffs, findings, plan, submitted_at: submittedAt, is_late },
    { onConflict: 'week_start' }
  )
  if (error) return Response.json({ error: error.message }, { status: 500 })

  await sb.from('danelle_weekly_completions').upsert(
    { task_key: 'w_report', week_start, status: 'done', completed_at: submittedAt },
    { onConflict: 'task_key,week_start' }
  )

  return Response.json({ ok: true, isLate: is_late })
}
