import { NextRequest } from 'next/server'
import { getSupabase } from '@/lib/supabase'

// ── ISO week helpers ───────────────────────────────────────────────────────────
function getISOWeekYear(dateStr: string): { year: number; week: number } {
  const d = new Date(dateStr + 'T12:00:00Z') // noon UTC avoids timezone edge cases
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

function isoWeekMonday(year: number, week: number): Date {
  const jan4 = new Date(Date.UTC(year, 0, 4))
  const dow  = jan4.getUTCDay() || 7
  return new Date(jan4.getTime() - (dow - 1) * 86400000 + (week - 1) * 7 * 86400000)
}

// Count how many ISO week Mondays fall within a given calendar month
function weeksInMonth(year: number, month: number): number {
  let count = 0
  for (let w = 1; w <= 53; w++) {
    const mon = isoWeekMonday(year, w)
    if (mon.getUTCFullYear() > year) break
    if (mon.getUTCFullYear() === year && mon.getUTCMonth() === month) count++
  }
  return count || 4
}

// ── GET /api/staff-portal ──────────────────────────────────────────────────────
// ?list=1          → list all known staff names
// ?name=X          → that staff member's recent logs + weekly summaries
export async function GET(request: NextRequest) {
  const sb = getSupabase()
  const { searchParams } = new URL(request.url)
  const name = searchParams.get('name')

  // Return list of known staff names
  if (searchParams.get('list') === '1') {
    const { data } = await sb
      .from('staff_weekly_pay')
      .select('staff_name')
      .order('staff_name')
    const names = [...new Set((data ?? []).map((r: { staff_name: string }) => r.staff_name))].sort()
    return Response.json({ names })
  }

  if (!name) return Response.json({ error: 'name required' }, { status: 400 })

  // Recent daily logs (last 30 days)
  const { data: dailyLogs, error: dlErr } = await sb
    .from('staff_daily_logs')
    .select('*')
    .eq('staff_name', name)
    .order('log_date', { ascending: false })
    .limit(30)

  if (dlErr) return Response.json({ error: dlErr.message }, { status: 500 })

  // Weekly pay summaries (last 8 weeks)
  const { data: weeklyPay, error: wpErr } = await sb
    .from('staff_weekly_pay')
    .select('*')
    .eq('staff_name', name)
    .order('year',        { ascending: false })
    .order('week_number', { ascending: false })
    .limit(8)

  if (wpErr) return Response.json({ error: wpErr.message }, { status: 500 })

  // Always return fresh team from staff_accounts so stale localStorage sessions self-heal
  const { data: account } = await sb
    .from('staff_accounts')
    .select('team')
    .eq('staff_name', name)
    .single()

  return Response.json({
    dailyLogs:  dailyLogs  ?? [],
    weeklyPay:  weeklyPay  ?? [],
    team:       account?.team ?? null,
  })
}

// ── POST /api/staff-portal ─────────────────────────────────────────────────────
// action:'login'   → verify username + password, return staff_name + crypto_address
// (default)        → submit / update one daily log
export async function POST(request: NextRequest) {
  const sb = getSupabase()
  const body = await request.json()

  // ── Wallet update (staff only) ────────────────────────────────────────────────
  if (body.action === 'update_wallet') {
    const { staff_name, crypto_address } = body
    if (!staff_name) return Response.json({ error: 'staff_name required' }, { status: 400 })

    const { error } = await sb
      .from('staff_accounts')
      .update({ crypto_address: (crypto_address as string)?.trim() || null })
      .eq('staff_name', staff_name)

    if (error) return Response.json({ error: error.message }, { status: 500 })
    return Response.json({ ok: true })
  }

  // ── Manager weekly submission ─────────────────────────────────────────────────
  if (body.action === 'manager_weekly') {
    const { staff_name, year, week_number, team1_sales, team2_sales, team3_sales } = body
    if (!staff_name || !year || !week_number) {
      return Response.json({ error: 'staff_name, year and week_number required' }, { status: 400 })
    }
    const mon      = isoWeekMonday(Number(year), Number(week_number))
    const month    = mon.getUTCMonth()
    const weeks    = weeksInMonth(Number(year), month)
    const fixedPay = Math.round((600 / weeks) * 100) / 100

    const t1         = Number(team1_sales) || 0
    const t2         = Number(team2_sales) || 0
    const t3         = Number(team3_sales) || 0
    const commission = Math.round((t1 + t2 + t3) * 0.8 * 0.02 * 100) / 100
    const weekPay    = Math.round((fixedPay + commission) * 100) / 100

    const monthKey  = `${mon.getUTCFullYear()}-${String(mon.getUTCMonth() + 1).padStart(2, '0')}`
    const weekLabel = `${staff_name} | ${year} week ${week_number}`

    const { data: existing } = await sb
      .from('staff_weekly_pay')
      .select('id, paid')
      .eq('staff_name', staff_name)
      .eq('year', Number(year))
      .eq('week_number', Number(week_number))
      .single()

    const payload = {
      total_pay:        weekPay,
      team_total_sales: t1 + t2 + t3,
      team1_sales:      t1,
      team2_sales:      t2,
      team3_sales:      t3,
    }

    if (existing) {
      const { error: updErr } = await sb.from('staff_weekly_pay').update(payload).eq('id', existing.id)
      if (updErr) return Response.json({ error: updErr.message }, { status: 500 })
    } else {
      const { error: insErr } = await sb.from('staff_weekly_pay').insert({
        staff_name,
        year:           Number(year),
        week_number:    Number(week_number),
        week_label:     weekLabel,
        team:           'Manager',
        payment_method: 'Crypto',
        paid:           false,
        month_key:      monthKey,
        ...payload,
      })
      if (insErr) return Response.json({ error: insErr.message }, { status: 500 })
    }

    return Response.json({ ok: true, weekPay, weeksInMonth: weeks, month: mon.getUTCMonth() })
  }

  // ── Login check ──────────────────────────────────────────────────────────────
  if (body.action === 'login') {
    const { username, password } = body
    if (!username || !password) {
      return Response.json({ error: 'username and password required' }, { status: 400 })
    }
    const { data: account } = await sb
      .from('staff_accounts')
      .select('staff_name, crypto_address, team')
      .eq('username', (username as string).toLowerCase().trim())
      .eq('password', password)
      .eq('active', true)
      .single()

    if (!account) {
      return Response.json({ error: 'Invalid username or password' }, { status: 401 })
    }
    return Response.json({
      ok:             true,
      staff_name:     account.staff_name,
      crypto_address: account.crypto_address,
      team:           account.team,
    })
  }

  const { staff_name, crypto_address, hours, revenue, log_date, team } = body

  if (!staff_name || !log_date) {
    return Response.json({ error: 'staff_name and log_date required' }, { status: 400 })
  }

  // ── Pay calculation (team-aware) ─────────────────────────────────────────────
  const gross    = Math.max(0, Number(revenue) || 0)
  const hoursNum = Math.max(0, Number(hours)   || 0)
  const teamType = (typeof team === 'string' ? team : 'Chatting') || 'Chatting'

  let commission = 0
  let hourlyPay  = 0
  let shiftBonus = 0
  let bonus750   = false
  let bonus1000  = false
  let dailyPay   = 0

  if (teamType === 'Serbians') {
    // 12% of net revenue — no hours, no shift bonus
    const net  = gross * 0.8
    commission = net   * 0.12
    dailyPay   = commission
  } else if (teamType === 'Marketing') {
    // $2 per hour — no revenue commission
    hourlyPay = hoursNum * 2
    dailyPay  = hourlyPay
  } else {
    // Chatting (default): 3% net commission + $2/hr + shift bonus
    const net  = gross * 0.8
    commission = net   * 0.03
    hourlyPay  = hoursNum * 2
    bonus750   = gross >= 750
    bonus1000  = gross >= 1000
    shiftBonus = bonus1000 ? 25 : bonus750 ? 15 : 0
    dailyPay   = commission + hourlyPay + shiftBonus
  }

  // ── Upsert daily log ─────────────────────────────────────────────────────────
  const { error: dlErr } = await sb
    .from('staff_daily_logs')
    .upsert({
      staff_name,
      team:             teamType,
      log_date,
      hours:            hoursNum,
      revenue:          gross,
      shift_total:      gross,
      bonus_750:        bonus750,
      bonus_1000:       bonus1000,
      shift_bonus:      shiftBonus,
      total_commission: commission,
      bonus_pay:        0,
      pay:              dailyPay,
    }, { onConflict: 'staff_name,log_date' })

  if (dlErr) return Response.json({ error: dlErr.message }, { status: 500 })

  // ── Recalculate weekly total ─────────────────────────────────────────────────
  const { year, week } = getISOWeekYear(log_date)
  const { start, end } = isoWeekDateRange(year, week)

  const { data: weekLogs } = await sb
    .from('staff_daily_logs')
    .select('pay')
    .eq('staff_name', staff_name)
    .gte('log_date', start)
    .lte('log_date', end)

  const weekTotal = (weekLogs ?? []).reduce((s: number, r: { pay: number }) => s + (r.pay ?? 0), 0)

  // ── Upsert weekly pay (never resets paid status) ─────────────────────────────
  const monthKey  = log_date.slice(0, 7) // 'YYYY-MM'
  const weekLabel = `${staff_name} | ${year} week ${week}`

  // Check if a record already exists to avoid overwriting paid=true
  const { data: existing } = await sb
    .from('staff_weekly_pay')
    .select('id, paid')
    .eq('staff_name', staff_name)
    .eq('year',        year)
    .eq('week_number', week)
    .single()

  if (existing) {
    // Update totals, crypto address, and team (in case row was imported without team) — leave paid untouched
    await sb
      .from('staff_weekly_pay')
      .update({ total_pay: weekTotal, crypto_address: crypto_address ?? null, team: teamType })
      .eq('id', existing.id)
  } else {
    // New record
    await sb
      .from('staff_weekly_pay')
      .insert({
        staff_name,
        year,
        week_number:    week,
        week_label:     weekLabel,
        team:           team ?? 'Chatting',
        payment_method: 'Crypto',
        total_pay:      weekTotal,
        crypto_address: crypto_address ?? null,
        paid:           false,
        month_key:      monthKey,
      })
  }

  return Response.json({ ok: true, dailyPay, weekTotal })
}
