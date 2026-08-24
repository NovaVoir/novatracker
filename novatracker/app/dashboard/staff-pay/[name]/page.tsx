'use client'

import { useState, useEffect, useMemo } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'

// ── Theme ──────────────────────────────────────────────────────────────────────
const BG     = '#0a0a0a'
const CARD   = '#111111'
const CARD2  = '#161616'
const BORDER = '#1e1e1e'
const ORANGE = '#F97316'
const GREEN  = '#22C55E'
const RED    = '#EF4444'
const BLUE   = '#3B82F6'
const PURPLE = '#8B5CF6'
const MUTED  = '#555'

// ── Types ──────────────────────────────────────────────────────────────────────
interface DailyLog {
  id: string
  staff_name: string
  team: string | null
  log_date: string
  hours: number
  revenue: number
  shift_total: number
  bonus_750: boolean
  bonus_1000: boolean
  shift_bonus: number
  total_commission: number
  bonus_pay: number
  pay: number
  admin_locked?: boolean
}

interface WeekGroup {
  key: string
  year: number
  week: number
  logs: DailyLog[]
  total: number
}

interface ExistingWeeklyPay {
  id: string
  staff_name: string
  year: number
  week_number: number
  total_pay: number
  paid: boolean
  crypto_address: string | null
}

interface ManagerWeekRecord {
  id: string
  year: number
  week_number: number
  week_label: string | null
  total_pay: number
  team_total_sales: number
  team1_sales: number
  team2_sales: number
  team3_sales: number
  paid: boolean
  month_key: string | null
}

// ── ISO helpers ────────────────────────────────────────────────────────────────
function getISOWeek(dateStr: string): { year: number; week: number } {
  const d = new Date(dateStr + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() + 3 - (d.getUTCDay() + 6) % 7)
  const jan4 = new Date(Date.UTC(d.getUTCFullYear(), 0, 4))
  const week = 1 + Math.round(((d.getTime() - jan4.getTime()) / 86400000 - 3 + (jan4.getUTCDay() + 6) % 7) / 7)
  return { year: d.getUTCFullYear(), week }
}

function isoWeekStartStr(year: number, week: number): string {
  const jan4 = new Date(Date.UTC(year, 0, 4))
  const dow  = jan4.getUTCDay() || 7
  const mon  = new Date(jan4.getTime() - (dow - 1) * 86400000 + (week - 1) * 7 * 86400000)
  return mon.toISOString().slice(0, 10)
}

function weekRangeLabel(year: number, week: number): string {
  const SHORT = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
  const monStr = isoWeekStartStr(year, week)
  const mon = new Date(monStr + 'T12:00:00Z')
  const sun = new Date(mon.getTime() + 6 * 86400000)
  return `${mon.getUTCDate()} ${SHORT[mon.getUTCMonth()]} – ${sun.getUTCDate()} ${SHORT[sun.getUTCMonth()]} ${sun.getUTCFullYear()}`
}

function formatDate(s: string) {
  const d = new Date(s + 'T12:00:00')
  return d.toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' })
}

// ── Pay recalc (mirrors server logic) ─────────────────────────────────────────
function recalcPay(gross: number, hours: number) {
  const net        = gross * 0.8
  const commission = net * 0.03
  const hourlyPay  = hours * 2
  const bonus750   = gross >= 750
  const bonus1000  = gross >= 1000
  const shiftBonus = bonus1000 ? 25 : bonus750 ? 15 : 0
  return { net, commission, hourlyPay, shiftBonus, pay: commission + hourlyPay + shiftBonus, bonus750, bonus1000 }
}

// ── Formatters ─────────────────────────────────────────────────────────────────
const fmt  = (n: number) => '$' + (n ?? 0).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
const fmtG = (n: number) => '$' + (n ?? 0).toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ',')

const lbl: React.CSSProperties = { display: 'block', color: MUTED, fontSize: 10, fontWeight: 600, marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.8 }
const inp: React.CSSProperties = { background: '#0d0d0d', border: '1px solid ' + BORDER, borderRadius: 7, color: '#fff', fontSize: 13, padding: '7px 10px', width: '100%', outline: 'none', boxSizing: 'border-box' }

// ── Main Page ──────────────────────────────────────────────────────────────────
export default function StaffDetailPage() {
  const { name: rawName } = useParams() as { name: string }
  const name = decodeURIComponent(rawName)

  const [logs, setLogs]             = useState<DailyLog[]>([])
  const [managerWeeks, setManagerWeeks] = useState<ManagerWeekRecord[]>([])
  const [loading, setLoading]       = useState(true)
  const [expandedWeeks, setExpandedWeeks] = useState<Set<string>>(new Set())

  // Edit state
  const [editId, setEditId]         = useState<string | null>(null)
  const [editHours, setEditHours]   = useState('')
  const [editRevenue, setEditRevenue] = useState('')
  const [saving, setSaving]         = useState(false)

  // Delete state
  const [confirmDel, setConfirmDel] = useState<string | null>(null)
  const [deleting, setDeleting]     = useState<string | null>(null)

  // Sync state
  const [syncing, setSyncing]         = useState(false)
  const [syncMsg, setSyncMsg]         = useState<string | null>(null)
  const [recalculating, setRecalc]    = useState(false)

  // Add entry state
  const [addingToWeek, setAddingToWeek] = useState<string | null>(null)
  const [addDate, setAddDate]       = useState('')
  const [addHours, setAddHours]     = useState('')
  const [addRevenue, setAddRevenue] = useState('')
  const [addSaving, setAddSaving]   = useState(false)

  async function load() {
    setLoading(true)
    const [dailyRes, weeklyRes] = await Promise.all([
      fetch(`/api/staff-daily?name=${encodeURIComponent(name)}`),
      fetch('/api/staff-pay'),
    ])
    const json = await dailyRes.json()
    if (!json.error) {
      const visible = (json as DailyLog[]).filter(
        l => !(l.admin_locked && Number(l.pay) === 0 && Number(l.revenue) === 0 && Number(l.hours) === 0)
      )
      setLogs(visible)
      if (visible.length > 0) {
        const { year, week } = getISOWeek(visible[0].log_date)
        setExpandedWeeks(new Set([`${year}-W${week}`]))
      }
    }
    const allWeekly = await weeklyRes.json()
    const mgWeeks = (Array.isArray(allWeekly) ? allWeekly : [])
      .filter((r: ExistingWeeklyPay & { team?: string }) => r.staff_name === name && r.team === 'Manager')
      .sort((a: ManagerWeekRecord, b: ManagerWeekRecord) => b.year - a.year || b.week_number - a.week_number) as ManagerWeekRecord[]
    setManagerWeeks(mgWeeks)
    setLoading(false)
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load() }, [name])

  // ── Group by ISO week ────────────────────────────────────────────────────────
  const weeks: WeekGroup[] = useMemo(() => {
    const grouped: Record<string, WeekGroup> = {}
    for (const log of logs) {
      const { year, week } = getISOWeek(log.log_date)
      const key = `${year}-W${week}`
      if (!grouped[key]) grouped[key] = { key, year, week, logs: [], total: 0 }
      grouped[key].logs.push(log)
      grouped[key].total += log.pay ?? 0
    }
    // Sort each week's logs by date descending
    for (const g of Object.values(grouped)) {
      g.logs.sort((a, b) => b.log_date.localeCompare(a.log_date))
    }
    return Object.values(grouped).sort((a, b) => b.year - a.year || b.week - a.week)
  }, [logs])

  // ── Summary stats ────────────────────────────────────────────────────────────
  const isManager   = managerWeeks.length > 0 && logs.length === 0
  const team        = logs.find(l => l.team)?.team ?? (managerWeeks.length > 0 ? 'Manager' : null)
  const totalEarned = isManager
    ? managerWeeks.reduce((s, w) => s + (w.total_pay ?? 0), 0)
    : logs.reduce((s, l) => s + (l.pay ?? 0), 0)
  const lastLog     = logs[0]?.log_date ?? null

  // ── Edit a log entry ─────────────────────────────────────────────────────────
  function startEdit(log: DailyLog) {
    setEditId(log.id)
    setEditHours(String(log.hours ?? ''))
    setEditRevenue(String(log.revenue ?? ''))
  }

  async function saveEdit(log: DailyLog) {
    setSaving(true)
    const res = await fetch('/api/staff-portal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        staff_name: name,
        log_date:   log.log_date,
        hours:      parseFloat(editHours)   || 0,
        revenue:    parseFloat(editRevenue) || 0,
        team:       log.team ?? 'Chatting',
      }),
    })
    setSaving(false)
    if (res.ok) {
      setEditId(null)
      const freshRes  = await fetch(`/api/staff-daily?name=${encodeURIComponent(name)}`)
      const freshLogs: DailyLog[] = await freshRes.json()
      setLogs(freshLogs)
      await autoSyncWeekly(freshLogs)
    }
  }

  // ── Delete a log entry ───────────────────────────────────────────────────────
  async function handleDelete(log: DailyLog) {
    if (confirmDel !== log.id) {
      setConfirmDel(log.id)
      setTimeout(() => setConfirmDel(c => c === log.id ? null : c), 3000)
      return
    }
    setConfirmDel(null)
    setDeleting(log.id)
    await fetch(`/api/staff-daily?id=${log.id}`, { method: 'DELETE' })
    setDeleting(null)
    const freshRes  = await fetch(`/api/staff-daily?name=${encodeURIComponent(name)}`)
    const freshLogs: DailyLog[] = await freshRes.json()
    setLogs(freshLogs)
    await autoSyncWeekly(freshLogs)
  }

  // ── Add a new entry to a week ────────────────────────────────────────────────
  async function handleAddEntry(weekKey: string) {
    if (!addDate || (!addHours && !addRevenue)) return
    setAddSaving(true)
    const res = await fetch('/api/staff-portal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        staff_name: name,
        log_date:   addDate,
        hours:      parseFloat(addHours)   || 0,
        revenue:    parseFloat(addRevenue) || 0,
        team:       team ?? 'Chatting',
      }),
    })
    setAddSaving(false)
    if (res.ok) {
      setAddingToWeek(null)
      setAddDate(''); setAddHours(''); setAddRevenue('')
      load()
    }
  }

  // ── Recalculate all pay from revenue + hours (fixes imported data) ───────────
  async function recalculateAll() {
    setRecalc(true)
    setSyncMsg(null)
    const res  = await fetch(`/api/staff-daily?action=recalculate&name=${encodeURIComponent(name)}`, { method: 'PATCH' })
    const json = await res.json()
    setRecalc(false)
    if (json.error) {
      setSyncMsg(`Error: ${json.error}`)
    } else {
      setSyncMsg(`✓ Recalculated ${json.updated} entries — commission + bonuses now correct`)
      load()
    }
    setTimeout(() => setSyncMsg(null), 5000)
  }

  // ── Auto-sync weekly pay from a fresh set of daily logs ─────────────────────
  // Called after any edit/delete so the pay summary stays in sync immediately.
  async function autoSyncWeekly(freshLogs: DailyLog[]) {
    // Compute weekly totals from freshLogs directly (doesn't rely on state)
    const weekTotals: Record<string, { year: number; week: number; total: number }> = {}
    for (const log of freshLogs) {
      const { year, week } = getISOWeek(log.log_date)
      const key = `${year}-${week}`
      if (!weekTotals[key]) weekTotals[key] = { year, week, total: 0 }
      weekTotals[key].total += log.pay ?? 0
    }
    const existingRes = await fetch('/api/staff-pay')
    const allRecords: ExistingWeeklyPay[] = await existingRes.json()
    const myRecords = allRecords.filter(r => r.staff_name === name)
    for (const record of myRecords) {
      const key      = `${record.year}-${record.week_number}`
      const newTotal = weekTotals[key]?.total ?? 0
      if (Math.abs(record.total_pay - newTotal) > 0.001) {
        await fetch('/api/staff-pay', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: record.id, total_pay: newTotal }),
        })
      }
    }
  }

  // ── Sync daily logs → weekly pay ─────────────────────────────────────────────
  async function syncWeeklyPay() {
    setSyncing(true)
    setSyncMsg(null)

    // 1. Get existing weekly pay records so we can preserve paid status
    const existingRes = await fetch('/api/staff-pay')
    const allRecords: ExistingWeeklyPay[] = await existingRes.json()
    const existingMap = new Map(
      allRecords
        .filter(r => r.staff_name === name)
        .map(r => [`${r.year}-${r.week_number}`, r])
    )

    let synced = 0
    for (const w of weeks) {
      const existing = existingMap.get(`${w.year}-${w.week}`)
      const weekStart = isoWeekStartStr(w.year, w.week)
      const monthKey  = weekStart.slice(0, 7)

      if (existing) {
        // Only update total_pay — preserves paid status
        await fetch('/api/staff-pay', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: existing.id, total_pay: w.total }),
        })
      } else {
        // Insert new record
        await fetch('/api/staff-pay', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            records: [{
              staff_name:     name,
              year:           w.year,
              week_number:    w.week,
              week_label:     `${name} | ${w.year} week ${w.week}`,
              team:           team ?? 'Chatting',
              payment_method: 'Crypto',
              total_pay:      w.total,
              paid:           false,
              month_key:      monthKey,
            }],
          }),
        })
      }
      synced++
    }

    setSyncing(false)
    setSyncMsg(`✓ Synced ${synced} week${synced !== 1 ? 's' : ''} to Pay Dashboard`)
    setTimeout(() => setSyncMsg(null), 4000)
  }

  function toggleWeek(key: string) {
    setExpandedWeeks(prev => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  // ── Render ───────────────────────────────────────────────────────────────────
  return (
    <div style={{ background: BG, minHeight: '100vh', color: '#fff', fontFamily: 'system-ui, -apple-system, sans-serif' }}>

      {/* ── Header ── */}
      <div style={{ marginBottom: 24 }}>

        {/* Back link */}
        <Link href="/dashboard/staff-pay" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: MUTED, fontSize: 13, textDecoration: 'none', marginBottom: 16 }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
          Staff Pay
        </Link>

        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            {/* Avatar */}
            <div style={{
              width: 52, height: 52, borderRadius: 14, background: ORANGE + '22',
              border: '1.5px solid ' + ORANGE + '44', display: 'flex', alignItems: 'center',
              justifyContent: 'center', fontSize: 22, flexShrink: 0,
            }}>
              {name.charAt(0).toUpperCase()}
            </div>
            <div>
              <h1 style={{ fontSize: 24, fontWeight: 800, margin: '0 0 4px', letterSpacing: -0.5 }}>{name}</h1>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                {team && (
                  <span style={{
                    background: team === 'Chatting' ? BLUE + '22' : team === 'Manager' ? GREEN + '22' : PURPLE + '22',
                    color: team === 'Chatting' ? BLUE : team === 'Manager' ? GREEN : PURPLE,
                    border: `1px solid ${team === 'Chatting' ? BLUE : team === 'Manager' ? GREEN : PURPLE}44`,
                    borderRadius: 6, padding: '2px 10px', fontSize: 11, fontWeight: 600,
                  }}>{team}</span>
                )}
                {lastLog && (
                  <span style={{ color: MUTED, fontSize: 12 }}>Last logged: {formatDate(lastLog)}</span>
                )}
              </div>
            </div>
          </div>

          {/* Actions */}
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            {syncMsg && (
              <span style={{ color: syncMsg.startsWith('Error') ? RED : GREEN, fontSize: 13, fontWeight: 600 }}>{syncMsg}</span>
            )}
            {/* Recalculate — fixes commission + bonus on imported data */}
            <button
              onClick={recalculateAll}
              disabled={recalculating || weeks.length === 0}
              title="Recalculate commission and bonuses from revenue — use this if pay figures look wrong after a CSV import"
              style={{
                background: recalculating ? '#1a1a1a' : PURPLE + '18',
                border: '1px solid ' + PURPLE + '44',
                borderRadius: 8, color: recalculating ? MUTED : PURPLE,
                fontSize: 13, fontWeight: 700, padding: '9px 18px', cursor: recalculating ? 'not-allowed' : 'pointer',
                display: 'flex', alignItems: 'center', gap: 6,
              }}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
              {recalculating ? 'Recalculating…' : 'Recalculate Pay'}
            </button>
            <button
              onClick={syncWeeklyPay}
              disabled={syncing || weeks.length === 0}
              style={{
                background: syncing ? '#1a1a1a' : ORANGE + '22',
                border: '1px solid ' + ORANGE + '55',
                borderRadius: 8, color: syncing ? MUTED : ORANGE,
                fontSize: 13, fontWeight: 700, padding: '9px 18px', cursor: syncing ? 'not-allowed' : 'pointer',
                display: 'flex', alignItems: 'center', gap: 6,
              }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>
              {syncing ? 'Syncing…' : 'Sync to Pay Dashboard'}
            </button>
          </div>
        </div>

        {/* Stats row */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginTop: 20 }}>
          {(isManager ? [
            { label: 'Weeks submitted', value: String(managerWeeks.length), color: '#fff' },
            { label: 'Unpaid weeks',    value: String(managerWeeks.filter(w => !w.paid).length), color: BLUE },
            { label: 'Total Earned',    value: fmt(totalEarned), color: ORANGE },
          ] : [
            { label: 'Total Entries',   value: String(logs.length),  color: '#fff'  },
            { label: 'Weeks on record', value: String(weeks.length), color: BLUE    },
            { label: 'Total Earned',    value: fmt(totalEarned),     color: ORANGE  },
          ]).map(s => (
            <div key={s.label} style={{ background: CARD, border: '1px solid ' + BORDER, borderRadius: 10, padding: '14px 18px' }}>
              <div style={{ color: MUTED, fontSize: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 4 }}>{s.label}</div>
              <div style={{ color: s.color, fontSize: 20, fontWeight: 800 }}>{s.value}</div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Loading ── */}
      {loading && (
        <div style={{ textAlign: 'center', padding: 80, color: MUTED }}>Loading…</div>
      )}

      {/* ── Empty state (non-manager only) ── */}
      {!loading && weeks.length === 0 && !isManager && (
        <div style={{ background: CARD, border: '1px solid ' + BORDER, borderRadius: 14, padding: '60px 20px', textAlign: 'center' }}>
          <p style={{ fontSize: 32, margin: '0 0 12px' }}>📋</p>
          <p style={{ color: '#888', fontSize: 14, margin: '0 0 6px', fontWeight: 600 }}>No daily logs yet</p>
          <p style={{ color: MUTED, fontSize: 13, margin: 0 }}>Import a CSV from the Staff Pay → Import CSV tab, or have {name} log a shift via the Staff Portal.</p>
        </div>
      )}

      {/* ── Manager Weekly Submissions ── */}
      {!loading && isManager && (
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
            <div style={{ width: 3, height: 16, background: GREEN, borderRadius: 999 }} />
            <span style={{ color: GREEN, fontSize: 12, fontWeight: 800, textTransform: 'uppercase', letterSpacing: 0.8 }}>Manager Weekly Submissions</span>
          </div>
          {managerWeeks.length === 0 ? (
            <div style={{ background: CARD, border: '1px solid ' + BORDER, borderRadius: 14, padding: '60px 20px', textAlign: 'center' }}>
              <p style={{ color: MUTED, fontSize: 13, margin: 0 }}>No submissions yet — {name} submits weekly sales figures via the Staff Hub.</p>
            </div>
          ) : managerWeeks.map(w => (
            <div key={w.id} style={{ background: CARD, border: '1px solid ' + BORDER, borderRadius: 14, marginBottom: 12, overflow: 'hidden' }}>
              {/* Week header */}
              <div style={{
                padding: '14px 20px',
                background: 'linear-gradient(90deg, rgba(34,197,94,0.08) 0%, transparent 100%)',
                borderBottom: '1px solid ' + BORDER,
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div style={{ width: 3, height: 20, background: GREEN, borderRadius: 999, flexShrink: 0 }} />
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ color: '#fff', fontSize: 14, fontWeight: 800 }}>Week {w.week_number}</span>
                      <span style={{ color: MUTED, fontSize: 12 }}>{weekRangeLabel(w.year, w.week_number)}</span>
                    </div>
                    <div style={{ color: MUTED, fontSize: 11, marginTop: 2 }}>{w.month_key ?? ''}</div>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
                  <span style={{
                    background: w.paid ? '#052e16' : '#1a1200',
                    color: w.paid ? GREEN : '#f59e0b',
                    border: `1px solid ${w.paid ? GREEN : '#f59e0b'}44`,
                    borderRadius: 5, padding: '2px 10px', fontSize: 10, fontWeight: 700,
                  }}>{w.paid ? 'PAID' : 'UNPAID'}</span>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ color: MUTED, fontSize: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8 }}>Week Pay</div>
                    <div style={{ color: GREEN, fontSize: 22, fontWeight: 900, fontFamily: 'monospace' }}>{fmt(w.total_pay)}</div>
                  </div>
                </div>
              </div>
              {/* Sales breakdown */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 0 }}>
                {[
                  { label: 'Team 1 Sales', value: fmtG(w.team1_sales ?? 0) },
                  { label: 'Team 2 Sales', value: fmtG(w.team2_sales ?? 0) },
                  { label: 'Team 3 Sales', value: fmtG(w.team3_sales ?? 0) },
                  { label: 'Total Sales',  value: fmtG(w.team_total_sales ?? 0) },
                ].map((col, i, arr) => (
                  <div key={col.label} style={{
                    padding: '12px 20px',
                    borderRight: i < arr.length - 1 ? '1px solid ' + BORDER : 'none',
                  }}>
                    <div style={{ color: MUTED, fontSize: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 4 }}>{col.label}</div>
                    <div style={{ color: '#fff', fontSize: 16, fontWeight: 700 }}>{col.value}</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── Week sections ── */}
      {!loading && weeks.map(w => {
        const isExpanded = expandedWeeks.has(w.key)
        const isAdding   = addingToWeek === w.key
        const addPreview = (parseFloat(addHours) || 0) > 0 || (parseFloat(addRevenue) || 0) > 0
          ? recalcPay(parseFloat(addRevenue) || 0, parseFloat(addHours) || 0)
          : null

        return (
          <div key={w.key} style={{ marginBottom: 16, background: CARD, border: '1px solid ' + BORDER, borderRadius: 14, overflow: 'hidden' }}>

            {/* Week header — clickable to expand/collapse */}
            <div
              onClick={() => toggleWeek(w.key)}
              style={{
                padding: '14px 20px', cursor: 'pointer',
                background: isExpanded ? 'linear-gradient(90deg, rgba(249,115,22,0.08) 0%, transparent 100%)' : '#0d0d0d',
                borderBottom: isExpanded ? '1px solid ' + BORDER : 'none',
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                userSelect: 'none',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <div style={{ width: 3, height: 20, background: ORANGE, borderRadius: 999, flexShrink: 0 }} />
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ color: '#fff', fontSize: 14, fontWeight: 800 }}>Week {w.week}</span>
                    <span style={{ color: MUTED, fontSize: 12 }}>{weekRangeLabel(w.year, w.week)}</span>
                  </div>
                  <div style={{ color: MUTED, fontSize: 11, marginTop: 2 }}>
                    {w.logs.length} entr{w.logs.length === 1 ? 'y' : 'ies'}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ color: MUTED, fontSize: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8 }}>Week Pay</div>
                  <div style={{ color: ORANGE, fontSize: 22, fontWeight: 900, fontFamily: 'monospace', letterSpacing: -0.5 }}>{fmt(w.total)}</div>
                </div>
                <div style={{ color: MUTED, fontSize: 18, transition: 'transform 0.2s', transform: isExpanded ? 'rotate(180deg)' : 'none' }}>▾</div>
              </div>
            </div>

            {/* Expanded content */}
            {isExpanded && (
              <div>
                {/* Table */}
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 680 }}>
                    <thead>
                      <tr style={{ background: '#0a0a0a', borderBottom: '1px solid ' + BORDER }}>
                        {['Date', 'Hours', 'Revenue', 'Commission', 'Bonus', 'Total Pay', ''].map((h, i) => (
                          <th key={i} style={{
                            padding: '8px 14px', textAlign: i >= 1 && i <= 5 ? 'right' : i === 6 ? 'center' : 'left',
                            color: MUTED, fontSize: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8, whiteSpace: 'nowrap',
                          }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {w.logs.map((log, i) => {
                        const isEdit     = editId === log.id
                        const isConfirm  = confirmDel === log.id
                        const isDeleting = deleting === log.id
                        const editPreview = isEdit && ((parseFloat(editRevenue) > 0) || (parseFloat(editHours) > 0))
                          ? recalcPay(parseFloat(editRevenue) || 0, parseFloat(editHours) || 0)
                          : null

                        return (
                          <tr key={log.id} style={{
                            borderBottom: i < w.logs.length - 1 ? '1px solid ' + BORDER : 'none',
                            background: isEdit ? ORANGE + '08' : i % 2 === 0 ? 'transparent' : CARD2,
                            opacity: isDeleting ? 0.4 : 1, transition: 'opacity 0.2s',
                          }}>
                            {/* Date */}
                            <td style={{ padding: '11px 14px', fontWeight: 600, color: '#fff', whiteSpace: 'nowrap' }}>
                              {formatDate(log.log_date)}
                              {(log.bonus_750 || log.bonus_1000) && (
                                <span style={{ marginLeft: 6, color: log.bonus_1000 ? GREEN : '#F59E0B', fontSize: 10 }}>
                                  {log.bonus_1000 ? '🎉' : '⭐'}
                                </span>
                              )}
                            </td>

                            {/* Hours */}
                            <td style={{ padding: '11px 14px', textAlign: 'right' }}>
                              {isEdit ? (
                                <input
                                  type="number" value={editHours} onChange={e => setEditHours(e.target.value)}
                                  style={{ ...inp, width: 70, textAlign: 'right' }} min="0" step="0.5"
                                />
                              ) : (
                                <span style={{ color: log.hours ? '#ccc' : MUTED }}>{log.hours ? `${log.hours}h` : '—'}</span>
                              )}
                            </td>

                            {/* Revenue */}
                            <td style={{ padding: '11px 14px', textAlign: 'right' }}>
                              {isEdit ? (
                                <input
                                  type="number" value={editRevenue} onChange={e => setEditRevenue(e.target.value)}
                                  style={{ ...inp, width: 90, textAlign: 'right' }} min="0" step="0.01"
                                />
                              ) : (
                                <span style={{ color: log.revenue ? '#fff' : MUTED }}>
                                  {log.revenue ? fmt(log.revenue) : '—'}
                                </span>
                              )}
                            </td>

                            {/* Commission */}
                            <td style={{ padding: '11px 14px', textAlign: 'right' }}>
                              <span style={{ color: ORANGE, fontFamily: 'monospace' }}>
                                {fmt(isEdit && editPreview ? editPreview.commission : log.total_commission)}
                              </span>
                            </td>

                            {/* Shift bonus */}
                            <td style={{ padding: '11px 14px', textAlign: 'right' }}>
                              {(isEdit ? (editPreview?.shiftBonus ?? 0) : log.shift_bonus) > 0 ? (
                                <span style={{ color: GREEN, fontWeight: 700 }}>
                                  +${isEdit && editPreview ? editPreview.shiftBonus : log.shift_bonus}
                                </span>
                              ) : <span style={{ color: MUTED }}>—</span>}
                            </td>

                            {/* Total pay */}
                            <td style={{ padding: '11px 14px', textAlign: 'right' }}>
                              <span style={{ color: GREEN, fontSize: 15, fontWeight: 800, fontFamily: 'monospace' }}>
                                {fmt(isEdit && editPreview ? editPreview.pay : log.pay)}
                              </span>
                            </td>

                            {/* Actions */}
                            <td style={{ padding: '11px 14px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                              {isEdit ? (
                                <div style={{ display: 'flex', gap: 6, justifyContent: 'center' }}>
                                  <button
                                    onClick={() => saveEdit(log)}
                                    disabled={saving}
                                    style={{ background: GREEN + '22', border: '1px solid ' + GREEN + '55', borderRadius: 6, color: GREEN, fontSize: 11, fontWeight: 700, padding: '4px 12px', cursor: 'pointer' }}
                                  >
                                    {saving ? '…' : 'Save'}
                                  </button>
                                  <button
                                    onClick={() => setEditId(null)}
                                    style={{ background: 'transparent', border: '1px solid ' + BORDER, borderRadius: 6, color: MUTED, fontSize: 11, padding: '4px 10px', cursor: 'pointer' }}
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <div style={{ display: 'flex', gap: 6, justifyContent: 'center' }}>
                                  <button
                                    onClick={() => startEdit(log)}
                                    style={{ background: '#1a1a1a', border: '1px solid ' + BORDER, borderRadius: 6, color: '#888', fontSize: 11, fontWeight: 600, padding: '4px 10px', cursor: 'pointer' }}
                                  >
                                    Edit
                                  </button>
                                  <button
                                    onClick={() => handleDelete(log)}
                                    disabled={isDeleting}
                                    style={{
                                      background: isConfirm ? RED + '20' : 'transparent',
                                      border: '1px solid ' + (isConfirm ? RED + '55' : '#2a2a2a'),
                                      borderRadius: 6, color: isConfirm ? RED : '#444',
                                      fontSize: 11, fontWeight: 700, padding: '4px 10px', cursor: 'pointer', transition: 'all 0.15s',
                                    }}
                                  >
                                    {isDeleting ? '…' : isConfirm ? 'Confirm?' : '✕'}
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>

                    {/* Week total row */}
                    <tfoot>
                      <tr style={{ background: '#0a0a0a', borderTop: '2px solid ' + ORANGE + '33' }}>
                        <td colSpan={5} style={{ padding: '10px 14px', color: MUTED, fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8 }}>
                          Week {w.week} Total
                        </td>
                        <td style={{ padding: '10px 14px', textAlign: 'right' }}>
                          <span style={{ color: ORANGE, fontSize: 18, fontWeight: 900, fontFamily: 'monospace' }}>{fmt(w.total)}</span>
                        </td>
                        <td />
                      </tr>
                    </tfoot>
                  </table>
                </div>

                {/* ── Add Entry inline form ── */}
                {isAdding ? (
                  <div style={{ padding: '14px 20px', borderTop: '1px solid ' + BORDER, background: '#0d0d0d' }}>
                    <p style={{ color: MUTED, fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, margin: '0 0 10px' }}>Add Entry to Week {w.week}</p>
                    <div style={{ display: 'grid', gridTemplateColumns: '160px 100px 120px 1fr auto', gap: 10, alignItems: 'flex-end' }}>
                      <div>
                        <label style={lbl}>Date</label>
                        <input type="date" value={addDate} onChange={e => setAddDate(e.target.value)} style={inp} />
                      </div>
                      <div>
                        <label style={lbl}>Hours</label>
                        <input type="number" value={addHours} onChange={e => setAddHours(e.target.value)} placeholder="0" min="0" step="0.5" style={inp} />
                      </div>
                      <div>
                        <label style={lbl}>Revenue ($)</label>
                        <input type="number" value={addRevenue} onChange={e => setAddRevenue(e.target.value)} placeholder="0.00" min="0" step="0.01" style={inp} />
                      </div>
                      {addPreview && (
                        <div style={{ padding: '8px 0', color: GREEN, fontSize: 13, fontWeight: 700, fontFamily: 'monospace' }}>
                          → {fmt(addPreview.pay)}
                        </div>
                      )}
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          onClick={() => handleAddEntry(w.key)}
                          disabled={addSaving || !addDate || (!addHours && !addRevenue)}
                          style={{ background: ORANGE, color: '#fff', border: 'none', borderRadius: 7, padding: '8px 16px', fontSize: 12, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' }}
                        >
                          {addSaving ? 'Saving…' : 'Add'}
                        </button>
                        <button
                          onClick={() => { setAddingToWeek(null); setAddDate(''); setAddHours(''); setAddRevenue('') }}
                          style={{ background: 'transparent', border: '1px solid ' + BORDER, borderRadius: 7, color: MUTED, fontSize: 12, padding: '8px 12px', cursor: 'pointer' }}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div style={{ padding: '10px 20px', borderTop: '1px solid ' + BORDER, background: '#0d0d0d' }}>
                    <button
                      onClick={() => { setAddingToWeek(w.key); setAddDate(''); setAddHours(''); setAddRevenue('') }}
                      style={{ background: 'transparent', border: '1px dashed ' + BORDER, borderRadius: 7, color: MUTED, fontSize: 12, fontWeight: 600, padding: '7px 16px', cursor: 'pointer' }}
                    >
                      + Add entry to this week
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
