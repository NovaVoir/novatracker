import { NextRequest } from 'next/server'
import { getSupabase } from '@/lib/supabase'

// ── Pay formula (single source of truth) ──────────────────────────────────────
// All daily log records — whether imported or submitted — go through this.
function recalcPayFields(r: Record<string, unknown>): Record<string, unknown> {
  const gross      = Math.max(0, Number(r.revenue ?? r.shift_total) || 0)
  const hours      = Math.max(0, Number(r.hours) || 0)
  const net        = gross * 0.8
  const commission = net * 0.03
  const hourlyPay  = hours * 2
  const bonus750   = gross >= 750
  const bonus1000  = gross >= 1000
  const shiftBonus = bonus1000 ? 25 : bonus750 ? 15 : 0
  const pay        = commission + hourlyPay + shiftBonus
  return {
    ...r,
    shift_total:      gross,
    total_commission: commission,
    bonus_750:        bonus750,
    bonus_1000:       bonus1000,
    shift_bonus:      shiftBonus,
    pay,
  }
}

// ── ISO week helpers ───────────────────────────────────────────────────────────
function getISOWeekYear(dateStr: string): { year: number; week: number } {
  const d = new Date(dateStr + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() + 3 - (d.getUTCDay() + 6) % 7)
  const jan4 = new Date(Date.UTC(d.getUTCFullYear(), 0, 4))
  const week = 1 + Math.round(((d.getTime() - jan4.getTime()) / 86400000 - 3 + (jan4.getUTCDay() + 6) % 7) / 7)
  return { year: d.getUTCFullYear(), week }
}

function isoWeekDateRange(year: number, week: number): { start: string; end: string } {
  const jan4 = new Date(Date.UTC(year, 0, 4))
  const dow  = jan4.getUTCDay() || 7
  const mon  = new Date(jan4.getTime() - (dow - 1) * 86400000 + (week - 1) * 7 * 86400000)
  const sun  = new Date(mon.getTime() + 6 * 86400000)
  const fmt  = (d: Date) => d.toISOString().slice(0, 10)
  return { start: fmt(mon), end: fmt(sun) }
}

// ── Sync weekly pay from daily logs ───────────────────────────────────────────
// Sums the (now-correct) pay column for each affected week, updates
// staff_weekly_pay — never resets paid status on existing records.
async function syncWeeklyPayForEntries(
  sb: ReturnType<typeof getSupabase>,
  entries: { staff_name: string; log_date: string; team?: string | null }[]
) {
  const weekKeys = new Map<string, { staff_name: string; year: number; week: number; team: string }>()
  for (const e of entries) {
    const { year, week } = getISOWeekYear(e.log_date)
    const key = `${e.staff_name}|${year}|${week}`
    if (!weekKeys.has(key)) {
      weekKeys.set(key, { staff_name: e.staff_name, year, week, team: e.team ?? 'Chatting' })
    }
  }

  for (const { staff_name, year, week, team } of weekKeys.values()) {
    const { start, end } = isoWeekDateRange(year, week)

    const { data: weekLogs } = await sb
      .from('staff_daily_logs')
      .select('pay')
      .eq('staff_name', staff_name)
      .gte('log_date', start)
      .lte('log_date', end)

    const weekTotal = (weekLogs ?? []).reduce((s: number, r: { pay: number }) => s + (r.pay ?? 0), 0)
    const monthKey  = start.slice(0, 7)
    const weekLabel = `${staff_name} | ${year} week ${week}`

    const { data: existing } = await sb
      .from('staff_weekly_pay')
      .select('id')
      .eq('staff_name', staff_name)
      .eq('year', year)
      .eq('week_number', week)
      .single()

    if (existing) {
      await sb.from('staff_weekly_pay')
        .update({ total_pay: weekTotal, updated_at: new Date().toISOString() })
        .eq('id', existing.id)
    } else {
      await sb.from('staff_weekly_pay').insert({
        staff_name,
        year,
        week_number:    week,
        week_label:     weekLabel,
        team,
        payment_method: 'Crypto',
        total_pay:      weekTotal,
        paid:           false,
        month_key:      monthKey,
      })
    }
  }
}

// ── GET — all logs, or filtered by ?name=X ────────────────────────────────────
export async function GET(request: NextRequest) {
  const sb   = getSupabase()
  const name = new URL(request.url).searchParams.get('name')
  let query  = sb.from('staff_daily_logs').select('*').order('log_date', { ascending: false })
  if (name) query = query.eq('staff_name', name)
  const { data, error } = await query
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json(data ?? [])
}

// ── DELETE — remove one log, recalculate the affected week ───────────────────
export async function DELETE(request: NextRequest) {
  const sb = getSupabase()
  const id = new URL(request.url).searchParams.get('id')
  if (!id) return Response.json({ error: 'id required' }, { status: 400 })

  const { data: log } = await sb
    .from('staff_daily_logs')
    .select('staff_name, log_date, team')
    .eq('id', id)
    .single()

  const { error } = await sb.from('staff_daily_logs').delete().eq('id', id)
  if (error) return Response.json({ error: error.message }, { status: 500 })

  if (log) await syncWeeklyPayForEntries(sb, [log])
  return Response.json({ ok: true })
}

// ── PATCH — recalculate all pay fields for a staff member's logs ──────────────
// Called from the admin detail page when existing data needs fixing.
// ?action=recalculate&name=X
export async function PATCH(request: NextRequest) {
  const sb     = getSupabase()
  const params = new URL(request.url).searchParams
  const action = params.get('action')
  const name   = params.get('name')

  if (action !== 'recalculate' || !name) {
    return Response.json({ error: 'action=recalculate and name are required' }, { status: 400 })
  }

  // Fetch all daily logs for this staff member
  const { data: logs, error: fetchErr } = await sb
    .from('staff_daily_logs')
    .select('*')
    .eq('staff_name', name)

  if (fetchErr) return Response.json({ error: fetchErr.message }, { status: 500 })
  if (!logs || logs.length === 0) return Response.json({ ok: true, updated: 0 })

  // Recalculate pay fields for each log and upsert
  const recalculated = (logs as Record<string, unknown>[]).map(recalcPayFields)

  const { error: upsertErr } = await sb
    .from('staff_daily_logs')
    .upsert(recalculated, { onConflict: 'staff_name,log_date' })

  if (upsertErr) return Response.json({ error: upsertErr.message }, { status: 500 })

  // Sync all affected weekly pay records
  await syncWeeklyPayForEntries(sb, logs as { staff_name: string; log_date: string; team: string }[])

  return Response.json({ ok: true, updated: logs.length })
}

// ── POST — bulk upsert (CSV import) with recalculated pay ────────────────────
export async function POST(request: NextRequest) {
  const sb = getSupabase()
  const { records } = await request.json()

  if (!Array.isArray(records) || records.length === 0) {
    return Response.json({ error: 'records array required' }, { status: 400 })
  }

  // Always recalculate pay from revenue + hours — never trust the CSV's pay column
  const normalized = (records as Record<string, unknown>[]).map(recalcPayFields)

  const { error, count } = await sb
    .from('staff_daily_logs')
    .upsert(normalized, { onConflict: 'staff_name,log_date', count: 'exact' })

  if (error) return Response.json({ error: error.message }, { status: 500 })

  // Sync weekly pay for every affected week
  await syncWeeklyPayForEntries(sb, normalized as { staff_name: string; log_date: string; team: string }[])

  return Response.json({ ok: true, count })
}
