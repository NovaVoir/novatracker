'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import Link from 'next/link'
import { useRefreshKey } from '@/contexts/RefreshContext'

// ── Theme ──────────────────────────────────────────────────────────────────────
const BG     = '#0a0a0a'
const CARD   = '#111111'
const CARD2  = '#161616'
const BORDER = '#1e1e1e'
const GREEN  = '#22C55E'
const ORANGE = '#F97316'
const RED    = '#EF4444'
const BLUE   = '#3B82F6'
const PURPLE = '#8B5CF6'
const MUTED  = '#555'

const MONTH_NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']

// ── Types ──────────────────────────────────────────────────────────────────────
interface StaffAccount {
  id: string
  staff_name: string
  username: string
  team: string | null
  crypto_address: string | null
  active: boolean
  created_at: string
}

interface WeeklyPay {
  id: string
  staff_name: string
  team: string | null
  payment_method: string | null
  week_label: string | null
  week_number: number | null
  year: number | null
  total_pay: number
  deductions: number | null
  deduction_note: string | null
  bonus: number | null
  bonus_note: string | null
  crypto_address: string | null
  paid: boolean
  month_key: string | null
  accounting_date: string | null
}

// ── CSV helpers ────────────────────────────────────────────────────────────────
function parseCSVRow(line: string): string[] {
  const result: string[] = []
  let current = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (c === '"') { inQuotes = !inQuotes }
    else if (c === ',' && !inQuotes) { result.push(current); current = '' }
    else { current += c }
  }
  result.push(current)
  return result
}

function parseCSV(text: string): Record<string, string>[] {
  const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim().split('\n')
  if (lines.length < 2) return []
  const headers = parseCSVRow(lines[0]).map(h => h.trim().replace(/^"|"$/g, ''))
  return lines.slice(1)
    .map(line => {
      const values = parseCSVRow(line)
      const row: Record<string, string> = {}
      headers.forEach((h, i) => { row[h] = (values[i] ?? '').trim().replace(/^"|"$/g, '') })
      return row
    })
    .filter(row => Object.values(row).some(v => v !== ''))
}

function parseMoney(s: string): number {
  if (!s) return 0
  return parseFloat(s.replace(/[$,\s]/g, '')) || 0
}

function parseDate(s: string): string | null {
  if (!s) return null
  // DD/MM/YYYY or D/M/YYYY
  const dmy = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`
  // YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s
  // MM/DD/YYYY (Airtable US format)
  const mdy = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (mdy) return `${mdy[3]}-${mdy[1].padStart(2, '0')}-${mdy[2].padStart(2, '0')}`
  return null
}

function parseBool(s: string): boolean {
  const v = (s ?? '').toLowerCase().trim()
  return v === 'checked' || v === 'true' || v === 'yes' || v === '✓' || v === '1'
}

// Parse "Andrea | 2026 week 21"
function parseWeeklyLabel(label: string): { staff_name: string; year: number; week_number: number } | null {
  const m = label.match(/^(.+?)\s*\|\s*(\d{4})\s+week\s+(\d+)$/i)
  if (!m) return null
  return { staff_name: m[1].trim(), year: parseInt(m[2]), week_number: parseInt(m[3]) }
}

function parseWeeklyRow(row: Record<string, string>): Omit<WeeklyPay, 'id'> | null {
  // Find label column (Airtable may export as "Name", "Label", or the field name)
  const labelKey = Object.keys(row).find(k => k.toLowerCase() === 'label' || k.toLowerCase() === 'name') ?? ''
  const label = row[labelKey] ?? row['Label'] ?? row['Name'] ?? ''
  const parsed = parseWeeklyLabel(label)
  if (!parsed) return null

  const totalPayKey = Object.keys(row).find(k => k.toLowerCase().includes('total weekly pay')) ?? 'Total Weekly Pay'
  const cryptoKey   = Object.keys(row).find(k => k.toLowerCase().includes('crypto address')) ?? 'Crypto Address'
  const paidKey     = Object.keys(row).find(k => k.toLowerCase() === 'paid?' || k.toLowerCase() === 'paid') ?? 'Paid?'
  const monthKey    = Object.keys(row).find(k => k.toLowerCase().includes('month sort')) ?? 'Month Sort Key'
  const acctKey     = Object.keys(row).find(k => k.toLowerCase().includes('accounting')) ?? 'Accounting Month Date'
  const teamKey     = Object.keys(row).find(k => k.toLowerCase() === 'team') ?? 'Team'
  const payKey      = Object.keys(row).find(k => k.toLowerCase() === 'payment') ?? 'Payment'

  return {
    ...parsed,
    week_label:      label,
    team:            row[teamKey] ?? null,
    payment_method:  row[payKey] ?? 'Crypto',
    total_pay:       parseMoney(row[totalPayKey] ?? '0'),
    deductions:      null,
    deduction_note:  null,
    bonus:           null,
    bonus_note:      null,
    crypto_address:  row[cryptoKey] ?? null,
    paid:            parseBool(row[paidKey] ?? ''),
    month_key:       row[monthKey] ?? null,
    accounting_date: parseDate(row[acctKey] ?? ''),
  }
}

function parseDailyRow(row: Record<string, string>, staffName: string, team: string) {
  const dateKey    = Object.keys(row).find(k => k.toLowerCase() === 'date') ?? 'Date'
  const hoursKey   = Object.keys(row).find(k => k.toLowerCase() === 'hours') ?? 'Hours'
  const revKey     = Object.keys(row).find(k => k.toLowerCase() === 'revenue') ?? 'Revenue'
  const shiftKey   = Object.keys(row).find(k => k.toLowerCase() === 'shift total') ?? 'Shift Total'
  const b750Key    = Object.keys(row).find(k => k.includes('750')) ?? '$750 Bonus?'
  const b1000Key   = Object.keys(row).find(k => k.includes('1,000') || k.includes('1000')) ?? '$1,000 Bonus?'
  const sbKey      = Object.keys(row).find(k => k.toLowerCase() === 'shift bonus') ?? 'Shift Bonus'
  const commKey    = Object.keys(row).find(k => k.toLowerCase().includes('commission')) ?? 'Total Commission'
  const bonusPayKey= Object.keys(row).find(k => k.toLowerCase() === 'bonus pay') ?? 'Bonus Pay'
  const twpKey     = Object.keys(row).find(k => k.toLowerCase() === 'total weekly pay') ?? 'Total Weekly Pay'
  const payKey     = Object.keys(row).find(k => k.toLowerCase() === 'pay') ?? 'Pay'

  const log_date = parseDate(row[dateKey] ?? '')
  if (!log_date) return null
  if (parseMoney(row[hoursKey] ?? '') === 0 && parseMoney(row[revKey] ?? '') === 0 && parseMoney(row[payKey] ?? '') === 0) return null

  return {
    staff_name:      staffName,
    team,
    log_date,
    hours:           parseMoney(row[hoursKey] ?? '0'),
    revenue:         parseMoney(row[revKey] ?? '0'),
    shift_total:     parseMoney(row[shiftKey] ?? '0'),
    bonus_750:       parseBool(row[b750Key] ?? ''),
    bonus_1000:      parseBool(row[b1000Key] ?? ''),
    shift_bonus:     parseMoney(row[sbKey] ?? '0'),
    total_commission: parseMoney(row[commKey] ?? '0'),
    bonus_pay:       parseMoney(row[bonusPayKey] ?? '0'),
    total_weekly_pay: parseMoney(row[twpKey] ?? '0'),
    pay:             parseMoney(row[payKey] ?? '0'),
  }
}

// ── Format helpers ─────────────────────────────────────────────────────────────
const fmt  = (n: number) => '$' + (n ?? 0).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
const fmtK = (n: number) => n >= 1000 ? '$' + (n / 1000).toFixed(1) + 'k' : fmt(n)

// ── Import Section ─────────────────────────────────────────────────────────────
function ImportSection({ onImported }: { onImported: () => void }) {
  const [tab, setTab] = useState<'weekly' | 'daily'>('weekly')
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<Record<string, string>[]>([])
  const [parsed, setParsed] = useState<unknown[]>([])
  const [staffName, setStaffName] = useState('')
  const [team, setTeam] = useState('Chatting')
  const [importing, setImporting] = useState(false)
  const [status, setStatus] = useState<{ type: 'success' | 'error'; msg: string } | null>(null)
  const [parseErrors, setParseErrors] = useState(0)
  const fileRef = useRef<HTMLInputElement>(null)

  const BATCH = 200

  function handleFile(f: File | null) {
    if (!f) return
    setFile(f)
    setStatus(null)
    const reader = new FileReader()
    reader.onload = e => {
      const text = e.target?.result as string
      const rows = parseCSV(text)
      setPreview(rows.slice(0, 5))

      if (tab === 'weekly') {
        let errors = 0
        const records = rows.map(r => { const p = parseWeeklyRow(r); if (!p) errors++; return p }).filter(Boolean)
        setParsed(records)
        setParseErrors(errors)
      } else {
        if (!staffName) { setStatus({ type: 'error', msg: 'Enter the staff name before loading the file' }); return }
        let errors = 0
        const records = rows.map(r => { const p = parseDailyRow(r, staffName, team); if (!p) errors++; return p }).filter(Boolean)
        setParsed(records)
        setParseErrors(errors)
      }
    }
    reader.readAsText(f)
  }

  async function handleImport() {
    if (parsed.length === 0) { setStatus({ type: 'error', msg: 'No valid rows to import' }); return }
    setImporting(true)
    setStatus(null)

    const endpoint = tab === 'weekly' ? '/api/staff-pay' : '/api/staff-daily'
    let total = 0
    let err = ''

    for (let i = 0; i < parsed.length; i += BATCH) {
      const batch = parsed.slice(i, i + BATCH)
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ records: batch }),
      })
      const json = await res.json()
      if (json.error) { err = json.error; break }
      total += batch.length
    }

    setImporting(false)
    if (err) {
      setStatus({ type: 'error', msg: err })
    } else {
      setStatus({ type: 'success', msg: `✓ Imported ${total} records successfully` })
      setFile(null); setParsed([]); setPreview([])
      if (fileRef.current) fileRef.current.value = ''
      onImported()
    }
  }

  // Re-parse when tab or staffName changes
  useEffect(() => { setParsed([]); setPreview([]); setFile(null); setStatus(null) }, [tab])

  return (
    <div style={{ background: CARD, border: '1px solid ' + BORDER, borderRadius: 14, overflow: 'hidden', marginBottom: 28 }}>
      {/* Header */}
      <div style={{ padding: '16px 24px', borderBottom: '1px solid ' + BORDER, background: '#0d0d0d', display: 'flex', alignItems: 'center', gap: 16 }}>
        <div>
          <h2 style={{ color: '#fff', fontSize: 15, fontWeight: 700, margin: 0 }}>Import from Airtable</h2>
          <p style={{ color: MUTED, fontSize: 12, margin: '3px 0 0' }}>Export your Airtable tables as CSV, then upload them here</p>
        </div>
        {/* Tabs */}
        <div style={{ marginLeft: 'auto', display: 'flex', border: '1px solid ' + BORDER, borderRadius: 8, overflow: 'hidden' }}>
          {(['weekly', 'daily'] as const).map(t => (
            <button key={t} onClick={() => setTab(t)} style={{
              padding: '7px 18px', border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 700,
              background: tab === t ? ORANGE : 'transparent',
              color: tab === t ? '#fff' : MUTED,
            }}>
              {t === 'weekly' ? 'Staff Weekly Totals' : 'Individual Daily Logs'}
            </button>
          ))}
        </div>
      </div>

      <div style={{ padding: '20px 24px' }}>
        {/* Daily log extras */}
        {tab === 'daily' && (
          <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
            <div style={{ flex: 1 }}>
              <label style={lbl}>Staff Name (as it appears in your Airtable table name)</label>
              <input
                value={staffName} onChange={e => setStaffName(e.target.value)}
                placeholder="e.g. Yves"
                style={inp}
              />
            </div>
            <div>
              <label style={lbl}>Team</label>
              <select value={team} onChange={e => setTeam(e.target.value)} style={sel}>
                <option value="Chatting">Chatting</option>
                <option value="Marketing">Marketing</option>
                <option value="Serbians">Serbians</option>
              </select>
            </div>
          </div>
        )}

        {/* Airtable instructions */}
        <div style={{ background: '#0d1117', border: '1px solid #1a2332', borderRadius: 10, padding: '14px 18px', marginBottom: 18 }}>
          <p style={{ color: BLUE, fontSize: 12, fontWeight: 700, margin: '0 0 8px', textTransform: 'uppercase', letterSpacing: 0.8 }}>
            How to export from Airtable
          </p>
          {tab === 'weekly' ? (
            <ol style={{ color: '#8899aa', fontSize: 12, margin: 0, paddingLeft: 20, lineHeight: 1.8 }}>
              <li>Open your <strong style={{ color: '#ccc' }}>Staff Weekly Totals</strong> table in Airtable</li>
              <li>Click <strong style={{ color: '#ccc' }}>...</strong> (three dots) → <strong style={{ color: '#ccc' }}>Download CSV</strong></li>
              <li>Upload that CSV file below — all staff will be imported together</li>
            </ol>
          ) : (
            <ol style={{ color: '#8899aa', fontSize: 12, margin: 0, paddingLeft: 20, lineHeight: 1.8 }}>
              <li>Enter the staff member's name and team above</li>
              <li>Open that person's individual table in Airtable (e.g. <strong style={{ color: '#ccc' }}>Yves - Chatting</strong>)</li>
              <li>Click <strong style={{ color: '#ccc' }}>...</strong> → <strong style={{ color: '#ccc' }}>Download CSV</strong> and upload below</li>
              <li>Repeat for each staff member</li>
            </ol>
          )}
        </div>

        {/* Drop zone */}
        <div
          onClick={() => fileRef.current?.click()}
          onDragOver={e => e.preventDefault()}
          onDrop={e => { e.preventDefault(); handleFile(e.dataTransfer.files[0] ?? null) }}
          style={{
            border: `2px dashed ${file ? GREEN : BORDER}`,
            borderRadius: 10, padding: '28px 20px', textAlign: 'center', cursor: 'pointer',
            background: file ? GREEN + '08' : 'transparent', marginBottom: 16,
            transition: 'all 0.15s',
          }}
        >
          <div style={{ fontSize: 28, marginBottom: 8 }}>📂</div>
          {file ? (
            <p style={{ color: GREEN, fontSize: 13, fontWeight: 600, margin: 0 }}>{file.name} · {parsed.length} valid rows {parseErrors > 0 && <span style={{ color: ORANGE }}>({parseErrors} skipped)</span>}</p>
          ) : (
            <>
              <p style={{ color: '#888', fontSize: 13, margin: '0 0 4px' }}>Drop your CSV here or click to browse</p>
              <p style={{ color: MUTED, fontSize: 11, margin: 0 }}>Exported directly from Airtable</p>
            </>
          )}
          <input ref={fileRef} type="file" accept=".csv" style={{ display: 'none' }} onChange={e => handleFile(e.target.files?.[0] ?? null)} />
        </div>

        {/* Preview */}
        {preview.length > 0 && (
          <div style={{ marginBottom: 16, overflowX: 'auto' }}>
            <p style={{ color: MUTED, fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8, margin: '0 0 8px' }}>Preview (first 5 rows)</p>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid ' + BORDER }}>
                  {Object.keys(preview[0]).slice(0, 7).map(h => (
                    <th key={h} style={{ padding: '6px 10px', textAlign: 'left', color: MUTED, fontWeight: 600, whiteSpace: 'nowrap' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {preview.map((row, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid ' + BORDER }}>
                    {Object.values(row).slice(0, 7).map((v, j) => (
                      <td key={j} style={{ padding: '6px 10px', color: '#888', maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{v || '—'}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Status */}
        {status && (
          <div style={{
            background: status.type === 'success' ? GREEN + '18' : RED + '18',
            border: '1px solid ' + (status.type === 'success' ? GREEN : RED) + '44',
            borderRadius: 8, padding: '10px 16px', marginBottom: 12,
            color: status.type === 'success' ? GREEN : RED, fontSize: 13, fontWeight: 600,
          }}>
            {status.msg}
          </div>
        )}

        {/* Import button */}
        <button
          onClick={handleImport}
          disabled={importing || parsed.length === 0}
          style={{
            background: parsed.length > 0 ? ORANGE : '#222', color: parsed.length > 0 ? '#fff' : MUTED,
            border: 'none', borderRadius: 8, padding: '10px 24px', fontSize: 13, fontWeight: 700,
            cursor: parsed.length > 0 && !importing ? 'pointer' : 'not-allowed',
          }}
        >
          {importing ? 'Importing…' : parsed.length > 0 ? `Import ${parsed.length} Records` : 'Upload a CSV to continue'}
        </button>
      </div>
    </div>
  )
}

const lbl: React.CSSProperties = { display: 'block', color: MUTED, fontSize: 11, fontWeight: 600, marginBottom: 5, textTransform: 'uppercase', letterSpacing: 0.8 }
const inp: React.CSSProperties = { background: '#1a1a1a', border: '1px solid ' + BORDER, borderRadius: 8, color: '#fff', fontSize: 13, padding: '9px 12px', width: '100%', outline: 'none', boxSizing: 'border-box' }
const sel: React.CSSProperties = { background: '#1a1a1a', border: '1px solid ' + BORDER, borderRadius: 8, color: '#ccc', fontSize: 13, padding: '9px 12px', cursor: 'pointer', outline: 'none' }

// ── Month Navigator ────────────────────────────────────────────────────────────
const MONTH_FULL = ['January','February','March','April','May','June','July','August','September','October','November','December']

function MonthNavigator({
  year, month, onChange,
}: {
  year: number; month: number; onChange: (y: number, m: number) => void
}) {
  const now = new Date()
  const isCurrent = year === now.getFullYear() && month === now.getMonth()
  function prev() { month === 0 ? onChange(year - 1, 11) : onChange(year, month - 1) }
  function next() { month === 11 ? onChange(year + 1, 0) : onChange(year, month + 1) }
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      <button onClick={prev} style={{ background: '#1a1a1a', border: '1px solid ' + BORDER, borderRadius: 8, color: '#888', width: 34, height: 34, cursor: 'pointer', fontSize: 16, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>‹</button>
      <div style={{ textAlign: 'center', minWidth: 160 }}>
        <div style={{ color: '#fff', fontSize: 17, fontWeight: 800 }}>{MONTH_FULL[month]} {year}</div>
        {isCurrent && <div style={{ color: GREEN, fontSize: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8, marginTop: 2 }}>Current Month</div>}
      </div>
      <button onClick={next} style={{ background: '#1a1a1a', border: '1px solid ' + BORDER, borderRadius: 8, color: '#888', width: 34, height: 34, cursor: 'pointer', fontSize: 16, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>›</button>
      {!isCurrent && (
        <button onClick={() => onChange(now.getFullYear(), now.getMonth())} style={{ background: 'transparent', border: '1px solid ' + BORDER, borderRadius: 8, color: MUTED, fontSize: 11, fontWeight: 600, padding: '6px 12px', cursor: 'pointer' }}>
          Today
        </button>
      )}
    </div>
  )
}

// ── ISO week date range helper ─────────────────────────────────────────────────
function isoWeekStart(year: number, week: number): Date {
  // Jan 4 is always in ISO week 1
  const jan4 = new Date(year, 0, 4)
  const dow = jan4.getDay() || 7  // 1 (Mon) – 7 (Sun)
  const week1Mon = new Date(jan4.getTime() - (dow - 1) * 86400000)
  return new Date(week1Mon.getTime() + (week - 1) * 7 * 86400000)
}

// Returns the fraction of an ISO week that falls in the given month (0–1)
function weekMonthFraction(year: number, week: number, month: number): number {
  const start = isoWeekStart(year, week)
  let days = 0
  for (let i = 0; i < 7; i++) {
    const d = new Date(start.getTime() + i * 86400000)
    if (d.getMonth() === month) days++
  }
  return days / 7
}

// Returns true if the week spans two different months
function isOverlapWeek(year: number, week: number): boolean {
  const start = isoWeekStart(year, week)
  const end   = new Date(start.getTime() + 6 * 86400000)
  return start.getMonth() !== end.getMonth()
}

function weekDateRange(year: number, week: number): string {
  const SHORT = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
  const start = isoWeekStart(year, week)
  const end   = new Date(start.getTime() + 6 * 86400000)
  const s = `${start.getDate()} ${SHORT[start.getMonth()]}`
  const e = `${end.getDate()} ${SHORT[end.getMonth()]}`
  return `${s} – ${e}`
}

// ── Staff Cost Summary ─────────────────────────────────────────────────────────
function StaffCostSummary({ records, viewYear, viewMonth }: {
  records: WeeklyPay[]
  viewYear: number
  viewMonth: number
}) {
  const monthKey     = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`
  const thisMonth    = records.filter(r => r.month_key === monthKey)
  const totalMonthly = thisMonth.reduce((s, r) => {
    const fraction = (r.week_number && r.year && isOverlapWeek(r.year, r.week_number))
      ? weekMonthFraction(r.year, r.week_number, viewMonth)
      : 1
    return s + ((r.total_pay ?? 0) - (r.deductions ?? 0) + (r.bonus ?? 0)) * fraction
  }, 0)

  if (totalMonthly === 0) return null

  return (
    <div style={{
      background: CARD, border: '1px solid ' + BORDER, borderRadius: 12,
      padding: '20px 24px', marginBottom: 20,
      display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16,
    }}>
      <div>
        <p style={{ color: MUTED, fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, margin: 0 }}>
          Total Staff Cost — {MONTH_FULL[viewMonth]} {viewYear}
        </p>
      </div>
      <div style={{ color: RED, fontSize: 32, fontWeight: 900, fontFamily: 'monospace', letterSpacing: -1 }}>
        {fmt(totalMonthly)}
      </div>
    </div>
  )
}

// ── Pay Summary — monthly view, grouped by week ────────────────────────────────
function PaySummary({
  records,
  viewYear,
  viewMonth,
  onMonthChange,
  onDelete,
  onTogglePaid,
}: {
  records: WeeklyPay[]
  viewYear: number
  viewMonth: number
  onMonthChange: (y: number, m: number) => void
  onDelete: (id: string) => void
  onTogglePaid: (id: string, paid: boolean) => void
}) {
  const [filterStaff, setFilterStaff]       = useState<string>('all')
  const [filterPaid, setFilterPaid]         = useState<'all' | 'paid' | 'unpaid'>('all')
  const [activeStaff, setActiveStaff]       = useState<string[]>([])

  useEffect(() => {
    fetch('/api/staff-accounts')
      .then(r => r.json())
      .then(data => setActiveStaff((data ?? []).filter((a: { active: boolean }) => a.active).map((a: { staff_name: string }) => a.staff_name)))
      .catch(() => {})
  }, [])
  const [updating, setUpdating]             = useState<string | null>(null)
  const [deleting, setDeleting]             = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete]   = useState<string | null>(null)
  const [copiedAddr, setCopiedAddr]         = useState<string | null>(null)
  const [selectedWeek, setSelectedWeek]     = useState<number | null>(null)
  // Deduction state
  const [deductId, setDeductId]             = useState<string | null>(null)
  const [deductAmt, setDeductAmt]           = useState('')
  const [deductNote, setDeductNote]         = useState('')
  const [deductSaving, setDeductSaving]     = useState(false)
  // Bonus state
  const [bonusId, setBonusId]               = useState<string | null>(null)
  const [bonusAmt, setBonusAmt]             = useState('')
  const [bonusNote, setBonusNote]           = useState('')
  const [bonusSaving, setBonusSaving]       = useState(false)

  const monthKey     = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`
  const allStaff     = [...new Set(records.map(r => r.staff_name))].sort()

  // Filter to selected month first, then apply staff / paid filters
  const monthRecords = records.filter(r => r.month_key === monthKey)
  const filtered     = monthRecords.filter(r => {
    if ((r.total_pay ?? 0) === 0) return false
    if (filterStaff !== 'all' && r.staff_name !== filterStaff) return false
    if (filterPaid  === 'paid'   && !r.paid) return false
    if (filterPaid  === 'unpaid' && r.paid)  return false
    return true
  })

  const netPay = (r: WeeklyPay) => (r.total_pay ?? 0) - (r.deductions ?? 0) + (r.bonus ?? 0)

  const monthTotal  = monthRecords.reduce((s, r) => s + netPay(r), 0)
  const monthUnpaid = monthRecords.filter(r => !r.paid).reduce((s, r) => s + netPay(r), 0)

  // Collect distinct week numbers — include overlap weeks from adjacent months that touch viewMonth
  // viewMonth is 0-indexed (Jan=0), matching Date.getMonth()
  const weekNumSet = new Set(filtered.map(r => r.week_number).filter((n): n is number => n !== null))
  for (const r of records) {
    if (r.week_number === null || r.year == null || r.year !== viewYear) continue
    if ((r.total_pay ?? 0) === 0) continue
    if (isOverlapWeek(r.year, r.week_number)) {
      const start = isoWeekStart(r.year, r.week_number)
      const end   = new Date(start.getTime() + 6 * 86400000)
      if (start.getMonth() === viewMonth || end.getMonth() === viewMonth) {
        weekNumSet.add(r.week_number)
      }
    }
  }
  const weekNums = [...weekNumSet].sort((a, b) => a - b)

  // Active week — default to the most recent (last) week whenever weekNums changes
  const activeWeek = selectedWeek !== null && weekNums.includes(selectedWeek)
    ? selectedWeek
    : weekNums[weekNums.length - 1] ?? null

  async function togglePaid(r: WeeklyPay) {
    const newPaid = !r.paid
    // Optimistic update immediately — no page refresh, no scroll jump
    onTogglePaid(r.id, newPaid)
    setUpdating(r.id)
    const res = await fetch('/api/staff-pay', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: r.id, paid: newPaid }),
    })
    setUpdating(null)
    // If it failed, revert
    if (!res.ok) onTogglePaid(r.id, r.paid)
  }

  async function deleteRecord(r: WeeklyPay) {
    if (confirmDelete !== r.id) {
      // First click — ask for confirmation
      setConfirmDelete(r.id)
      setTimeout(() => setConfirmDelete(c => c === r.id ? null : c), 3000)
      return
    }
    // Second click — confirmed
    setConfirmDelete(null)
    setDeleting(r.id)
    const res = await fetch(`/api/staff-pay?id=${r.id}`, { method: 'DELETE' })
    setDeleting(null)
    if (res.ok) onDelete(r.id)
  }

  function copyAddress(id: string, address: string) {
    navigator.clipboard.writeText(address).then(() => {
      setCopiedAddr(id)
      setTimeout(() => setCopiedAddr(a => a === id ? null : a), 2000)
    }).catch(() => {})
  }

  function openDeduct(r: WeeklyPay) {
    setBonusId(null)
    setDeductId(r.id)
    setDeductAmt(r.deductions ? String(r.deductions) : '')
    setDeductNote(r.deduction_note ?? '')
  }

  async function saveDeduction(r: WeeklyPay) {
    const amount = parseFloat(deductAmt) || 0
    setDeductSaving(true)
    const res = await fetch('/api/staff-pay', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: r.id, deductions: amount, deduction_note: deductNote || null }),
    })
    setDeductSaving(false)
    if (res.ok) {
      onTogglePaid(r.id, r.paid)
      setDeductId(null)
      window.dispatchEvent(new Event('staff-pay-refresh'))
    }
  }

  function openBonus(r: WeeklyPay) {
    setDeductId(null)
    setBonusId(r.id)
    setBonusAmt(r.bonus ? String(r.bonus) : '')
    setBonusNote(r.bonus_note ?? '')
  }

  async function saveBonus(r: WeeklyPay) {
    const amount = parseFloat(bonusAmt) || 0
    setBonusSaving(true)
    const res = await fetch('/api/staff-pay', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: r.id, bonus: amount, bonus_note: bonusNote || null }),
    })
    setBonusSaving(false)
    if (res.ok) {
      onTogglePaid(r.id, r.paid)
      setBonusId(null)
      window.dispatchEvent(new Event('staff-pay-refresh'))
    }
  }

  if (records.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 0', color: MUTED, fontSize: 14 }}>
        No pay records yet — import your Airtable CSV above to get started.
      </div>
    )
  }

  return (
    <div style={{ background: CARD, border: '1px solid ' + BORDER, borderRadius: 14, overflow: 'hidden' }}>

      {/* ── Header: month navigator + filters ── */}
      <div style={{
        padding: '16px 24px', borderBottom: '1px solid ' + BORDER, background: '#0d0d0d',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12,
      }}>
        <MonthNavigator year={viewYear} month={viewMonth} onChange={onMonthChange} />
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <select value={filterStaff} onChange={e => setFilterStaff(e.target.value)} style={sel}>
            <option value="all">All Staff</option>
            {allStaff.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          <select value={filterPaid} onChange={e => setFilterPaid(e.target.value as typeof filterPaid)} style={sel}>
            <option value="all">All</option>
            <option value="unpaid">Unpaid only</option>
            <option value="paid">Paid only</option>
          </select>
        </div>
      </div>

      {/* ── Summary chips — month totals ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14, padding: '16px 24px', borderBottom: '1px solid ' + BORDER }}>
        {[
          { label: MONTH_FULL[viewMonth] + ' Total',  value: fmtK(monthTotal),               color: ORANGE },
          { label: 'Month Unpaid',                     value: fmtK(monthUnpaid),              color: RED    },
          { label: 'Month Paid',                       value: fmtK(monthTotal - monthUnpaid),  color: GREEN  },
          { label: 'Weeks This Month',                 value: String(weekNums.length),         color: BLUE   },
        ].map(c => (
          <div key={c.label} style={{ background: CARD2, border: '1px solid ' + BORDER, borderRadius: 10, padding: '14px 18px' }}>
            <div style={{ color: MUTED, fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 4 }}>{c.label}</div>
            <div style={{ color: c.color, fontSize: 22, fontWeight: 800 }}>{c.value}</div>
          </div>
        ))}
      </div>

      {/* ── Week tabs ── */}
      {weekNums.length > 0 && (
        <div style={{ padding: '0 24px', borderBottom: '1px solid ' + BORDER, background: '#0d0d0d', display: 'flex', gap: 0, overflowX: 'auto' }}>
          {weekNums.map(weekNum => {
            const wr       = filtered.filter(r => r.week_number === weekNum)
            const wTotal   = wr.reduce((s, r) => s + netPay(r), 0)
            const wUnpaid  = wr.filter(r => !r.paid).reduce((s, r) => s + netPay(r), 0)
            const wYear    = wr[0]?.year ?? viewYear
            const dr       = weekDateRange(wYear, weekNum)
            const isActive = weekNum === activeWeek
            const overlap  = isOverlapWeek(wYear, weekNum)
            const fraction = overlap ? weekMonthFraction(wYear, weekNum, viewMonth) : 1
            return (
              <button
                key={weekNum}
                onClick={() => setSelectedWeek(weekNum)}
                style={{
                  flexShrink: 0,
                  padding: '12px 20px',
                  border: 'none',
                  borderBottom: isActive ? `2px solid ${ORANGE}` : '2px solid transparent',
                  background: isActive ? ORANGE + '10' : 'transparent',
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'all 0.15s',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ color: isActive ? ORANGE : '#ccc', fontSize: 13, fontWeight: 800, whiteSpace: 'nowrap' }}>
                    Week {weekNum}
                  </span>
                  {overlap && (
                    <span style={{ fontSize: 9, fontWeight: 700, color: '#a78bfa', background: '#2e1065', borderRadius: 4, padding: '1px 5px', whiteSpace: 'nowrap' }}>
                      OVERLAP
                    </span>
                  )}
                </div>
                <div style={{ color: MUTED, fontSize: 10, marginTop: 1, whiteSpace: 'nowrap' }}>{dr}</div>
                <div style={{ display: 'flex', gap: 8, marginTop: 4, alignItems: 'center' }}>
                  <span style={{ color: isActive ? ORANGE : '#888', fontSize: 12, fontWeight: 700, fontFamily: 'monospace' }}>{fmtK(wTotal)}</span>
                  {overlap && <span style={{ color: '#a78bfa', fontSize: 10 }}>{Math.round(fraction * 100)}% this month</span>}
                  {wUnpaid > 0 && (
                    <span style={{ color: RED, fontSize: 10, fontWeight: 700, background: RED + '15', borderRadius: 4, padding: '1px 5px' }}>
                      {fmtK(wUnpaid)} due
                    </span>
                  )}
                </div>
              </button>
            )
          })}
        </div>
      )}

      {/* ── Active week content ── */}
      <div style={{ padding: '20px 24px' }}>
        {weekNums.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px 0', color: MUTED, fontSize: 13 }}>
            No staff pay records for {MONTH_FULL[viewMonth]} {viewYear}.
          </div>
        ) : activeWeek === null ? null : (() => {
          const weekNum   = activeWeek
          // For overlap weeks, show ALL staff from both months — content is identical in each tab
          const weekYear0 = (filtered.find(r => r.week_number === weekNum) ?? records.find(r => r.week_number === weekNum))?.year ?? viewYear
          const weekRecords = (isOverlapWeek(weekYear0, weekNum)
            ? records.filter(r =>
                r.week_number === weekNum && r.year === weekYear0 &&
                (r.total_pay ?? 0) !== 0 &&
                (filterStaff === 'all' || r.staff_name === filterStaff) &&
                (filterPaid !== 'paid' || r.paid) &&
                (filterPaid !== 'unpaid' || !r.paid)
              )
            : filtered.filter(r => r.week_number === weekNum)
          ).sort((a, b) => a.staff_name.localeCompare(b.staff_name))
          const weekTotal   = weekRecords.reduce((s, r) => s + netPay(r), 0)
          const weekUnpaid  = weekRecords.filter(r => !r.paid).reduce((s, r) => s + netPay(r), 0)
          const weekYear    = weekYear0
          const dateRange   = weekDateRange(weekYear, weekNum)
          const overlap     = isOverlapWeek(weekYear, weekNum)
          const fraction    = overlap ? weekMonthFraction(weekYear, weekNum, viewMonth) : 1
          const submittedCount = activeStaff.length > 0
            ? weekRecords.filter(r => activeStaff.includes(r.staff_name)).length
            : weekRecords.length
          const totalActive = activeStaff.length || weekRecords.length

          return (
            <div key={weekNum} style={{ marginBottom: 0 }}>

              {/* Week header with big total */}
              <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '14px 20px',
                background: 'linear-gradient(90deg, rgba(249,115,22,0.10) 0%, rgba(249,115,22,0.02) 100%)',
                borderRadius: '10px 10px 0 0',
                border: '1px solid ' + BORDER, borderBottom: 'none',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div style={{ width: 3, height: 22, background: ORANGE, borderRadius: 999, flexShrink: 0 }} />
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ color: '#fff', fontSize: 15, fontWeight: 800 }}>Week {weekNum}</span>
                      {overlap && (
                        <span style={{ fontSize: 10, fontWeight: 700, color: '#a78bfa', background: '#2e1065', border: '1px solid #4c1d95', borderRadius: 5, padding: '2px 8px' }}>
                          OVERLAP · {Math.round(fraction * 100)}% this month
                        </span>
                      )}
                      <span style={{
                        background: submittedCount === totalActive ? '#052e16' : '#1a1200',
                        color: submittedCount === totalActive ? '#22c55e' : '#f59e0b',
                        border: `1px solid ${submittedCount === totalActive ? '#166534' : '#92400e'}`,
                        borderRadius: 20, padding: '2px 10px', fontSize: 11, fontWeight: 700,
                      }}>
                        {submittedCount}/{totalActive} submitted
                      </span>
                    </div>
                    <div style={{ color: MUTED, fontSize: 11, marginTop: 2 }}>
                      {dateRange} · {weekRecords.length} staff member{weekRecords.length !== 1 ? 's' : ''}
                    </div>
                  </div>
                </div>

                {/* Week total (and outstanding) in big numbers */}
                <div style={{ display: 'flex', gap: 32, alignItems: 'center' }}>
                  {weekUnpaid > 0 && (
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ color: MUTED, fontSize: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8 }}>Outstanding</div>
                      <div style={{ color: RED, fontSize: 20, fontWeight: 800, fontFamily: 'monospace' }}>{fmt(weekUnpaid)}</div>
                    </div>
                  )}
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ color: MUTED, fontSize: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8 }}>Week Total</div>
                    <div style={{ color: ORANGE, fontSize: 28, fontWeight: 900, fontFamily: 'monospace', letterSpacing: -1 }}>{fmt(weekTotal)}</div>
                  </div>
                </div>
              </div>

              {/* Staff rows for this week */}
              <div style={{ border: '1px solid ' + BORDER, borderRadius: '0 0 10px 10px', overflow: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 700 }}>
                  <thead>
                    <tr style={{ background: '#0a0a0a', borderBottom: '1px solid ' + BORDER }}>
                      {[
                        { label: 'Staff',        align: 'left'  },
                        { label: 'Team',         align: 'left'  },
                        { label: 'Total Pay',    align: 'right' },
                        { label: 'Crypto Wallet',align: 'left'  },
                        { label: 'Paid',         align: 'center'},
                        { label: '',             align: 'center'},
                      ].map(({ label, align }) => (
                        <th key={label} style={{ padding: '8px 16px', textAlign: align as React.CSSProperties['textAlign'], color: MUTED, fontSize: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8, whiteSpace: 'nowrap' }}>{label}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {weekRecords.map((r, i) => {
                      const isConfirming = confirmDelete === r.id
                      const isDeleting   = deleting === r.id
                      const isCopied     = copiedAddr === r.id

                      const hasDeduction  = (r.deductions ?? 0) > 0
                      const hasBonus      = (r.bonus ?? 0) > 0
                      const isDeducting   = deductId === r.id
                      const isBonusing    = bonusId === r.id

                      return (
                        <tr key={r.id} style={{ borderBottom: i < weekRecords.length - 1 ? '1px solid ' + BORDER : 'none', background: i % 2 === 0 ? 'transparent' : CARD2, opacity: isDeleting ? 0.4 : 1, transition: 'opacity 0.2s' }}>

                          {/* Staff name — links to individual pay sheet */}
                          <td style={{ padding: '12px 16px', fontWeight: 700, color: '#fff', whiteSpace: 'nowrap' }}>
                            <Link
                              href={`/dashboard/staff-pay/${encodeURIComponent(r.staff_name)}`}
                              style={{ color: '#fff', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 5 }}
                              onMouseEnter={e => (e.currentTarget.style.color = ORANGE)}
                              onMouseLeave={e => (e.currentTarget.style.color = '#fff')}
                            >
                              {r.staff_name}
                              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.4 }}><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
                            </Link>
                          </td>

                          {/* Team badge */}
                          <td style={{ padding: '12px 16px' }}>
                            {r.team && (
                              <span style={{
                                background: r.team === 'Chatting' ? BLUE + '22' : r.team === 'Marketing' ? ORANGE + '22' : GREEN + '22',
                                color: r.team === 'Chatting' ? BLUE : r.team === 'Marketing' ? ORANGE : GREEN,
                                border: `1px solid ${r.team === 'Chatting' ? BLUE : r.team === 'Marketing' ? ORANGE : GREEN}44`,
                                borderRadius: 6, padding: '2px 8px', fontSize: 11, fontWeight: 600, whiteSpace: 'nowrap',
                              }}>{r.team}</span>
                            )}
                          </td>

                          {/* Total pay + optional deduction + optional bonus */}
                          <td style={{ padding: '12px 16px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                            {isDeducting ? (
                              /* Inline deduction form */
                              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-end', minWidth: 200 }}>
                                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                                  <span style={{ color: RED, fontSize: 13, fontWeight: 700 }}>−$</span>
                                  <input
                                    type="number" min="0" step="0.01" autoFocus
                                    value={deductAmt}
                                    onChange={e => setDeductAmt(e.target.value)}
                                    placeholder="0.00"
                                    style={{ width: 80, background: '#0d0d0d', border: `1px solid ${RED}66`, borderRadius: 6, color: '#fff', fontSize: 13, padding: '4px 8px', outline: 'none', textAlign: 'right', fontFamily: 'monospace' }}
                                  />
                                </div>
                                <input
                                  type="text"
                                  value={deductNote}
                                  onChange={e => setDeductNote(e.target.value)}
                                  placeholder="Reason (optional)"
                                  style={{ width: '100%', background: '#0d0d0d', border: '1px solid #2a2a2a', borderRadius: 6, color: '#aaa', fontSize: 11, padding: '4px 8px', outline: 'none' }}
                                />
                                <div style={{ display: 'flex', gap: 6 }}>
                                  <button onClick={() => setDeductId(null)} style={{ padding: '4px 10px', borderRadius: 6, border: '1px solid #333', background: 'transparent', color: MUTED, fontSize: 11, cursor: 'pointer' }}>Cancel</button>
                                  <button onClick={() => saveDeduction(r)} disabled={deductSaving} style={{ padding: '4px 10px', borderRadius: 6, border: 'none', background: RED, color: '#fff', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>
                                    {deductSaving ? '…' : 'Save'}
                                  </button>
                                </div>
                              </div>
                            ) : isBonusing ? (
                              /* Inline bonus form */
                              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-end', minWidth: 200 }}>
                                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                                  <span style={{ color: GREEN, fontSize: 13, fontWeight: 700 }}>+$</span>
                                  <input
                                    type="number" min="0" step="0.01" autoFocus
                                    value={bonusAmt}
                                    onChange={e => setBonusAmt(e.target.value)}
                                    placeholder="0.00"
                                    style={{ width: 80, background: '#0d0d0d', border: `1px solid ${GREEN}66`, borderRadius: 6, color: '#fff', fontSize: 13, padding: '4px 8px', outline: 'none', textAlign: 'right', fontFamily: 'monospace' }}
                                  />
                                </div>
                                <input
                                  type="text"
                                  value={bonusNote}
                                  onChange={e => setBonusNote(e.target.value)}
                                  placeholder="Reason (optional)"
                                  style={{ width: '100%', background: '#0d0d0d', border: '1px solid #2a2a2a', borderRadius: 6, color: '#aaa', fontSize: 11, padding: '4px 8px', outline: 'none' }}
                                />
                                <div style={{ display: 'flex', gap: 6 }}>
                                  <button onClick={() => setBonusId(null)} style={{ padding: '4px 10px', borderRadius: 6, border: '1px solid #333', background: 'transparent', color: MUTED, fontSize: 11, cursor: 'pointer' }}>Cancel</button>
                                  <button onClick={() => saveBonus(r)} disabled={bonusSaving} style={{ padding: '4px 10px', borderRadius: 6, border: 'none', background: GREEN, color: '#fff', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>
                                    {bonusSaving ? '…' : 'Save'}
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2 }}>
                                {/* Earned amount */}
                                <span style={{ color: (hasDeduction || hasBonus) ? MUTED : ORANGE, fontSize: (hasDeduction || hasBonus) ? 14 : 20, fontWeight: 900, fontFamily: 'monospace', letterSpacing: -0.5, textDecoration: (hasDeduction || hasBonus) ? 'line-through' : 'none' }}>
                                  {fmt(r.total_pay)}
                                </span>
                                {/* Deduction line */}
                                {hasDeduction && (
                                  <span style={{ color: RED, fontSize: 11, fontWeight: 700, fontFamily: 'monospace' }}>
                                    −{fmt(r.deductions ?? 0)} deduction
                                  </span>
                                )}
                                {/* Bonus line */}
                                {hasBonus && (
                                  <span style={{ color: GREEN, fontSize: 11, fontWeight: 700, fontFamily: 'monospace' }}>
                                    +{fmt(r.bonus ?? 0)} bonus
                                  </span>
                                )}
                                {/* Net pay */}
                                {(hasDeduction || hasBonus) && (
                                  <span style={{ color: ORANGE, fontSize: 18, fontWeight: 900, fontFamily: 'monospace', letterSpacing: -0.5 }}>
                                    {fmt(netPay(r))}
                                  </span>
                                )}
                                {/* Notes */}
                                {hasDeduction && r.deduction_note && (
                                  <span style={{ color: MUTED, fontSize: 10 }}>{r.deduction_note}</span>
                                )}
                                {hasBonus && r.bonus_note && (
                                  <span style={{ color: MUTED, fontSize: 10 }}>{r.bonus_note}</span>
                                )}
                                {/* Action buttons */}
                                <div style={{ display: 'flex', gap: 4, marginTop: 2 }}>
                                  <button onClick={() => openDeduct(r)} style={{ padding: '2px 8px', borderRadius: 5, border: `1px solid ${hasDeduction ? RED + '55' : '#2a2a2a'}`, background: 'transparent', color: hasDeduction ? RED : '#444', fontSize: 10, fontWeight: 700, cursor: 'pointer' }}>
                                    {hasDeduction ? '✎ Deduction' : '− Deduct'}
                                  </button>
                                  <button onClick={() => openBonus(r)} style={{ padding: '2px 8px', borderRadius: 5, border: `1px solid ${hasBonus ? GREEN + '55' : '#2a2a2a'}`, background: 'transparent', color: hasBonus ? GREEN : '#444', fontSize: 10, fontWeight: 700, cursor: 'pointer' }}>
                                    {hasBonus ? '✎ Bonus' : '+ Bonus'}
                                  </button>
                                </div>
                              </div>
                            )}
                          </td>

                          {/* Crypto address — full + copy button */}
                          <td style={{ padding: '12px 16px', maxWidth: 320 }}>
                            {r.crypto_address ? (
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <span style={{
                                  color: '#aaa', fontSize: 12, fontFamily: 'monospace',
                                  wordBreak: 'break-all', lineHeight: 1.5, flex: 1,
                                }}>
                                  {r.crypto_address}
                                </span>
                                <button
                                  onClick={() => copyAddress(r.id, r.crypto_address!)}
                                  title="Copy wallet address"
                                  style={{
                                    flexShrink: 0,
                                    display: 'inline-flex', alignItems: 'center', gap: 4,
                                    padding: '4px 10px', borderRadius: 6, cursor: 'pointer',
                                    background: isCopied ? GREEN + '22' : '#1e1e1e',
                                    border: '1px solid ' + (isCopied ? GREEN + '55' : BORDER),
                                    color: isCopied ? GREEN : '#888',
                                    fontSize: 11, fontWeight: 700, transition: 'all 0.15s',
                                  }}
                                >
                                  {isCopied ? (
                                    <>
                                      <svg width="10" height="10" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd"/></svg>
                                      Copied
                                    </>
                                  ) : (
                                    <>
                                      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
                                      Copy
                                    </>
                                  )}
                                </button>
                              </div>
                            ) : <span style={{ color: MUTED }}>—</span>}
                          </td>

                          {/* Paid toggle */}
                          <td style={{ padding: '12px 16px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                            <button
                              onClick={() => togglePaid(r)}
                              disabled={updating === r.id}
                              style={{
                                background: r.paid ? GREEN + '22' : '#1a1a1a',
                                border: '1px solid ' + (r.paid ? GREEN : BORDER),
                                borderRadius: 6, color: r.paid ? GREEN : MUTED,
                                fontSize: 11, fontWeight: 700, padding: '4px 12px', cursor: 'pointer', minWidth: 68,
                              }}
                            >
                              {updating === r.id ? '…' : r.paid ? '✓ Paid' : 'Unpaid'}
                            </button>
                          </td>

                          {/* Delete */}
                          <td style={{ padding: '12px 16px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                            <button
                              onClick={() => deleteRecord(r)}
                              disabled={isDeleting}
                              title={isConfirming ? 'Click again to confirm delete' : 'Delete this record'}
                              style={{
                                display: 'inline-flex', alignItems: 'center', gap: 4,
                                padding: '4px 10px', borderRadius: 6, cursor: isDeleting ? 'not-allowed' : 'pointer',
                                background: isConfirming ? RED + '20' : 'transparent',
                                border: '1px solid ' + (isConfirming ? RED + '55' : '#2a2a2a'),
                                color: isConfirming ? RED : '#444',
                                fontSize: 11, fontWeight: 700, transition: 'all 0.15s',
                              }}
                            >
                              {isDeleting ? '…' : isConfirming ? (
                                <>
                                  <svg width="10" height="10" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd"/></svg>
                                  Confirm?
                                </>
                              ) : (
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                  <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/>
                                </svg>
                              )}
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )
        })()}
      </div>
    </div>
  )
}

// ── Staff Members Grid ─────────────────────────────────────────────────────────
function StaffMembersTab({ records }: { records: WeeklyPay[] }) {
  const [accounts, setAccounts] = useState<{ id: string; staff_name: string; team: string | null; active: boolean }[]>([])
  const [loading, setLoading]   = useState(true)

  useEffect(() => {
    fetch('/api/staff-accounts')
      .then(r => r.json())
      .then(j => { if (!j.error) setAccounts(j) })
      .finally(() => setLoading(false))
  }, [])

  // Build per-staff stats from weekly pay records
  const statsMap: Record<string, { totalEarned: number; lastWeek: number | null; lastYear: number | null; unpaid: number }> = {}
  for (const r of records) {
    if (!statsMap[r.staff_name]) statsMap[r.staff_name] = { totalEarned: 0, lastWeek: null, lastYear: null, unpaid: 0 }
    statsMap[r.staff_name].totalEarned += r.total_pay ?? 0
    if (!r.paid) statsMap[r.staff_name].unpaid += r.total_pay ?? 0
    // Most recent week
    const s = statsMap[r.staff_name]
    if (s.lastYear === null || (r.year ?? 0) > s.lastYear! || ((r.year ?? 0) === s.lastYear! && (r.week_number ?? 0) > s.lastWeek!)) {
      s.lastYear = r.year; s.lastWeek = r.week_number
    }
  }

  // Combine accounts list + any staff in records not in accounts
  const namesFromRecords = [...new Set(records.map(r => r.staff_name))]
  const accountNames = new Set(accounts.map(a => a.staff_name))
  const extraNames = namesFromRecords.filter(n => !accountNames.has(n))

  const allStaff = [
    ...accounts.map(a => ({ name: a.staff_name, team: a.team, active: a.active })),
    ...extraNames.map(n => ({ name: n, team: records.find(r => r.staff_name === n)?.team ?? null, active: true })),
  ].sort((a, b) => a.name.localeCompare(b.name))

  if (loading) return <div style={{ textAlign: 'center', padding: 80, color: MUTED }}>Loading…</div>

  if (allStaff.length === 0) {
    return (
      <div style={{ background: CARD, border: '1px solid ' + BORDER, borderRadius: 14, padding: '60px 20px', textAlign: 'center' }}>
        <p style={{ fontSize: 32, margin: '0 0 12px' }}>👥</p>
        <p style={{ color: '#888', fontSize: 14, margin: '0 0 6px', fontWeight: 600 }}>No staff yet</p>
        <p style={{ color: MUTED, fontSize: 13, margin: 0 }}>Create staff accounts in the <strong style={{ color: ORANGE }}>Staff Accounts</strong> tab, or import pay data via <strong style={{ color: ORANGE }}>Import CSV</strong>.</p>
      </div>
    )
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 14 }}>
      {allStaff.map(s => {
        const stats = statsMap[s.name]
        return (
          <Link
            key={s.name}
            href={`/dashboard/staff-pay/${encodeURIComponent(s.name)}`}
            style={{ textDecoration: 'none', color: 'inherit' }}
          >
            <div style={{
              background: CARD, border: '1px solid ' + BORDER, borderRadius: 14, padding: '18px 20px',
              cursor: 'pointer', transition: 'border-color 0.15s, background 0.15s',
              opacity: s.active ? 1 : 0.5,
            }}
              onMouseEnter={e => { (e.currentTarget as HTMLDivElement).style.borderColor = ORANGE + '66'; (e.currentTarget as HTMLDivElement).style.background = ORANGE + '08' }}
              onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.borderColor = BORDER; (e.currentTarget as HTMLDivElement).style.background = CARD }}
            >
              {/* Name + team */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
                <div style={{
                  width: 42, height: 42, borderRadius: 11, background: ORANGE + '22',
                  border: '1.5px solid ' + ORANGE + '44', display: 'flex', alignItems: 'center',
                  justifyContent: 'center', fontSize: 18, fontWeight: 800, color: ORANGE, flexShrink: 0,
                }}>
                  {s.name.charAt(0).toUpperCase()}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ color: '#fff', fontSize: 15, fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{s.name}</div>
                  {s.team && (
                    <span style={{
                      display: 'inline-block', marginTop: 3,
                      background: s.team === 'Chatting' ? BLUE + '22' : s.team === 'Marketing' ? ORANGE + '22' : GREEN + '22',
                      color: s.team === 'Chatting' ? BLUE : s.team === 'Marketing' ? ORANGE : GREEN,
                      border: `1px solid ${s.team === 'Chatting' ? BLUE : s.team === 'Marketing' ? ORANGE : GREEN}44`,
                      borderRadius: 5, padding: '1px 7px', fontSize: 10, fontWeight: 600,
                    }}>{s.team}</span>
                  )}
                </div>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: MUTED, flexShrink: 0 }}><polyline points="9 18 15 12 9 6"/></svg>
              </div>

              {/* Stats */}
              {stats ? (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div style={{ background: CARD2, borderRadius: 8, padding: '10px 12px' }}>
                    <div style={{ color: MUTED, fontSize: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.7, marginBottom: 3 }}>Total Earned</div>
                    <div style={{ color: ORANGE, fontSize: 16, fontWeight: 800, fontFamily: 'monospace' }}>{fmt(stats.totalEarned)}</div>
                  </div>
                  <div style={{ background: CARD2, borderRadius: 8, padding: '10px 12px' }}>
                    <div style={{ color: MUTED, fontSize: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.7, marginBottom: 3 }}>Outstanding</div>
                    <div style={{ color: stats.unpaid > 0 ? RED : GREEN, fontSize: 16, fontWeight: 800, fontFamily: 'monospace' }}>
                      {stats.unpaid > 0 ? fmt(stats.unpaid) : '✓ All paid'}
                    </div>
                  </div>
                </div>
              ) : (
                <div style={{ background: CARD2, borderRadius: 8, padding: '12px 14px', textAlign: 'center' }}>
                  <span style={{ color: MUTED, fontSize: 12 }}>No pay records yet — click to view daily logs</span>
                </div>
              )}
            </div>
          </Link>
        )
      })}
    </div>
  )
}

// ── Staff Accounts ─────────────────────────────────────────────────────────────
const BLANK_FORM = { staff_name: '', username: '', password: '', team: 'Chatting', crypto_address: '' }

function StaffAccountsSection() {
  const [accounts, setAccounts]     = useState<StaffAccount[]>([])
  const [loading, setLoading]       = useState(true)
  const [adding, setAdding]         = useState(false)
  const [editId, setEditId]         = useState<string | null>(null)
  const [confirmDel, setConfirmDel] = useState<string | null>(null)
  const [status, setStatus]         = useState<{ type: 'success' | 'error'; msg: string } | null>(null)
  const [newForm, setNewForm]       = useState(BLANK_FORM)
  const [editForm, setEditForm]     = useState<{ staff_name: string; username: string; new_password: string; team: string; crypto_address: string }>({ staff_name: '', username: '', new_password: '', team: 'Chatting', crypto_address: '' })
  const [showNewPw, setShowNewPw]   = useState(false)
  const [showEditPw, setShowEditPw] = useState(false)
  const [saving, setSaving]         = useState(false)
  const [copiedPw, setCopiedPw]     = useState<string | null>(null)

  function genPassword() {
    const chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789!@#$'
    return Array.from({ length: 12 }, () => chars[Math.floor(Math.random() * chars.length)]).join('')
  }

  async function load() {
    setLoading(true)
    const res  = await fetch('/api/staff-accounts')
    const json = await res.json()
    if (!json.error) setAccounts(json)
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  async function handleAdd() {
    if (!newForm.staff_name || !newForm.username || !newForm.password) {
      setStatus({ type: 'error', msg: 'Name, username and password are all required' })
      return
    }
    setSaving(true)
    const res  = await fetch('/api/staff-accounts', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newForm),
    })
    const json = await res.json()
    setSaving(false)
    if (json.error) {
      setStatus({ type: 'error', msg: json.error.includes('unique') ? `Username "${newForm.username}" is already taken` : json.error })
    } else {
      setStatus({ type: 'success', msg: `✓ Account created — ${newForm.staff_name} can now log in with "${newForm.username}"` })
      setNewForm(BLANK_FORM)
      setAdding(false)
      load()
    }
  }

  function startEdit(acc: StaffAccount) {
    setEditId(acc.id)
    setShowEditPw(false)
    setEditForm({ staff_name: acc.staff_name, username: acc.username, new_password: '', team: acc.team ?? 'Chatting', crypto_address: acc.crypto_address ?? '' })
  }

  async function handleSaveEdit() {
    if (!editId) return
    setSaving(true)
    const patch: Record<string, string | boolean> = {
      staff_name: editForm.staff_name,
      username:   editForm.username,
      team:       editForm.team,
      crypto_address: editForm.crypto_address,
    }
    if (editForm.new_password) patch.password = editForm.new_password
    const res  = await fetch('/api/staff-accounts', {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: editId, ...patch }),
    })
    const json = await res.json()
    setSaving(false)
    if (json.error) {
      setStatus({ type: 'error', msg: json.error })
    } else {
      setEditId(null)
      setStatus({ type: 'success', msg: '✓ Account updated' })
      load()
    }
  }

  async function handleToggleActive(acc: StaffAccount) {
    await fetch('/api/staff-accounts', {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: acc.id, active: !acc.active }),
    })
    load()
  }

  async function handleDelete(id: string) {
    if (confirmDel !== id) {
      setConfirmDel(id)
      setTimeout(() => setConfirmDel(c => c === id ? null : c), 3000)
      return
    }
    setConfirmDel(null)
    await fetch(`/api/staff-accounts?id=${id}`, { method: 'DELETE' })
    load()
  }

  function copyPw(id: string, pw: string) {
    navigator.clipboard.writeText(pw).then(() => {
      setCopiedPw(id)
      setTimeout(() => setCopiedPw(c => c === id ? null : c), 2000)
    })
  }

  return (
    <div>
      {/* ── Header ── */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2 style={{ color: '#fff', fontSize: 18, fontWeight: 800, margin: '0 0 4px' }}>Staff Accounts</h2>
          <p style={{ color: MUTED, fontSize: 13, margin: 0 }}>Create and manage logins for the Staff Portal at <span style={{ color: BLUE, fontFamily: 'monospace', fontSize: 12 }}>novatracker-sigma.vercel.app/staff-portal</span></p>
        </div>
        <button
          onClick={() => { setAdding(a => !a); setStatus(null) }}
          style={{
            background: adding ? '#1a1a1a' : ORANGE, color: adding ? MUTED : '#fff',
            border: `1px solid ${adding ? BORDER : ORANGE}`, borderRadius: 8,
            padding: '9px 18px', fontSize: 13, fontWeight: 700, cursor: 'pointer',
          }}
        >
          {adding ? '✕ Cancel' : '+ Add Staff Member'}
        </button>
      </div>

      {/* ── Status ── */}
      {status && (
        <div style={{
          background: status.type === 'success' ? GREEN + '18' : RED + '18',
          border: '1px solid ' + (status.type === 'success' ? GREEN : RED) + '44',
          borderRadius: 8, padding: '10px 16px', marginBottom: 16,
          color: status.type === 'success' ? GREEN : RED, fontSize: 13, fontWeight: 600,
        }}>
          {status.msg}
        </div>
      )}

      {/* ── Add Form ── */}
      {adding && (
        <div style={{ background: CARD, border: '1px solid ' + ORANGE + '44', borderRadius: 12, padding: '20px', marginBottom: 20 }}>
          <p style={{ color: ORANGE, fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, margin: '0 0 16px' }}>New Staff Account</p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
            <div>
              <label style={lbl}>Full Name</label>
              <input value={newForm.staff_name} onChange={e => setNewForm(f => ({ ...f, staff_name: e.target.value }))} placeholder="e.g. Yves" style={inp} />
            </div>
            <div>
              <label style={lbl}>Team</label>
              <select value={newForm.team} onChange={e => setNewForm(f => ({ ...f, team: e.target.value }))} style={sel}>
                <option value="Chatting">Chatting</option>
                <option value="Serbians">Serbians</option>
                <option value="Marketing">Marketing</option>
                <option value="Manager">Manager</option>
              </select>
            </div>
            <div>
              <label style={lbl}>Username</label>
              <input value={newForm.username} onChange={e => setNewForm(f => ({ ...f, username: e.target.value.toLowerCase() }))} placeholder="e.g. yves" style={{ ...inp, fontFamily: 'monospace' }} autoCorrect="off" autoCapitalize="none" />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 5 }}>
                <label style={{ ...lbl, marginBottom: 0 }}>Password</label>
                <button
                  type="button"
                  onClick={() => { setNewForm(f => ({ ...f, password: genPassword() })); setShowNewPw(true) }}
                  style={{ background: PURPLE + '22', border: '1px solid ' + PURPLE + '44', borderRadius: 5, color: PURPLE, fontSize: 10, fontWeight: 700, padding: '2px 8px', cursor: 'pointer', letterSpacing: 0.3 }}
                >
                  ⚡ Generate
                </button>
              </div>
              <div style={{ position: 'relative' }}>
                <input
                  type={showNewPw ? 'text' : 'password'}
                  value={newForm.password}
                  onChange={e => setNewForm(f => ({ ...f, password: e.target.value }))}
                  placeholder="set a password"
                  style={{ ...inp, paddingRight: 40, fontFamily: showNewPw ? 'monospace' : 'inherit' }}
                />
                <button type="button" onClick={() => setShowNewPw(p => !p)} style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: MUTED, cursor: 'pointer', fontSize: 13 }}>
                  {showNewPw ? '🙈' : '👁'}
                </button>
              </div>
            </div>
          </div>
          <div style={{ marginBottom: 16 }}>
            <label style={lbl}>Crypto Wallet Address <span style={{ color: MUTED, textTransform: 'none', letterSpacing: 0, fontWeight: 400 }}>(optional — can add later)</span></label>
            <input value={newForm.crypto_address} onChange={e => setNewForm(f => ({ ...f, crypto_address: e.target.value }))} placeholder="0x… or wallet address" style={{ ...inp, fontFamily: 'monospace', fontSize: 12 }} />
          </div>
          <button
            onClick={handleAdd}
            disabled={saving}
            style={{
              background: ORANGE, color: '#fff', border: 'none', borderRadius: 8,
              padding: '10px 24px', fontSize: 13, fontWeight: 700, cursor: saving ? 'not-allowed' : 'pointer',
            }}
          >
            {saving ? 'Creating…' : 'Create Account'}
          </button>
        </div>
      )}

      {/* ── Accounts List ── */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: 60, color: MUTED }}>Loading…</div>
      ) : accounts.length === 0 ? (
        <div style={{ background: CARD, border: '1px solid ' + BORDER, borderRadius: 12, padding: '48px 20px', textAlign: 'center' }}>
          <p style={{ fontSize: 32, margin: '0 0 12px' }}>👥</p>
          <p style={{ color: '#888', fontSize: 14, margin: '0 0 6px', fontWeight: 600 }}>No staff accounts yet</p>
          <p style={{ color: MUTED, fontSize: 13, margin: 0 }}>Click <strong style={{ color: ORANGE }}>"+ Add Staff Member"</strong> above to create the first login.</p>
        </div>
      ) : (
        <div style={{ background: CARD, border: '1px solid ' + BORDER, borderRadius: 12, overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ background: '#0a0a0a', borderBottom: '1px solid ' + BORDER }}>
                {['Name', 'Username', 'Team', 'Crypto Wallet', 'Status', 'Actions'].map((h, i) => (
                  <th key={h} style={{ padding: '10px 16px', textAlign: i > 3 ? 'center' : 'left', color: MUTED, fontSize: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8, whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {accounts.map((acc, i) => {
                const isConfirm = confirmDel === acc.id
                const isCopied  = copiedPw === acc.id
                const isEditing = editId === acc.id

                if (isEditing) {
                  return (
                    <tr key={acc.id} style={{ background: ORANGE + '08', borderBottom: '1px solid ' + ORANGE + '33' }}>
                      <td colSpan={6} style={{ padding: '16px 20px' }}>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, marginBottom: 10 }}>
                          <div>
                            <label style={lbl}>Name</label>
                            <input value={editForm.staff_name} onChange={e => setEditForm(f => ({ ...f, staff_name: e.target.value }))} style={inp} />
                          </div>
                          <div>
                            <label style={lbl}>Username</label>
                            <input value={editForm.username} onChange={e => setEditForm(f => ({ ...f, username: e.target.value.toLowerCase() }))} style={{ ...inp, fontFamily: 'monospace' }} />
                          </div>
                          <div>
                            <label style={lbl}>Team</label>
                            <select value={editForm.team} onChange={e => setEditForm(f => ({ ...f, team: e.target.value }))} style={sel}>
                              <option value="Chatting">Chatting</option>
                              <option value="Marketing">Marketing</option>
                              <option value="Serbians">Serbians</option>
                              <option value="Manager">Manager</option>
                            </select>
                          </div>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 10, marginBottom: 12 }}>
                          <div>
                            <label style={lbl}>
                              Crypto Wallet
                              {editForm.crypto_address && (
                                <span style={{ color: MUTED, textTransform: 'none', letterSpacing: 0, fontWeight: 400, marginLeft: 6 }}>
                                  (set by staff — clear only if incorrect)
                                </span>
                              )}
                            </label>
                            {editForm.crypto_address ? (
                              <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                                <span style={{ flex: 1, color: '#888', fontSize: 11, fontFamily: 'monospace', background: '#0d0d0d', border: '1px solid #2a2a2a', borderRadius: 8, padding: '9px 12px', wordBreak: 'break-all', lineHeight: 1.5, display: 'block' }}>
                                  {editForm.crypto_address}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setEditForm(f => ({ ...f, crypto_address: '' }))}
                                  title="Clear wallet address"
                                  style={{ flexShrink: 0, padding: '8px 12px', borderRadius: 8, border: `1px solid ${RED}44`, background: RED + '11', color: RED, fontSize: 11, fontWeight: 700, cursor: 'pointer' }}
                                >
                                  Clear
                                </button>
                              </div>
                            ) : (
                              <input value={editForm.crypto_address} onChange={e => setEditForm(f => ({ ...f, crypto_address: e.target.value }))} placeholder="0x… (staff can update via portal)" style={{ ...inp, fontFamily: 'monospace', fontSize: 12 }} />
                            )}
                          </div>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 5 }}>
                              <label style={{ ...lbl, marginBottom: 0 }}>New Password <span style={{ color: MUTED, textTransform: 'none', letterSpacing: 0, fontWeight: 400 }}>(leave blank to keep)</span></label>
                              <button
                                type="button"
                                onClick={() => { setEditForm(f => ({ ...f, new_password: genPassword() })); setShowEditPw(true) }}
                                style={{ background: PURPLE + '22', border: '1px solid ' + PURPLE + '44', borderRadius: 5, color: PURPLE, fontSize: 10, fontWeight: 700, padding: '2px 8px', cursor: 'pointer', letterSpacing: 0.3 }}
                              >
                                ⚡ Generate
                              </button>
                            </div>
                            <div style={{ position: 'relative' }}>
                              <input
                                type={showEditPw ? 'text' : 'password'}
                                value={editForm.new_password}
                                onChange={e => setEditForm(f => ({ ...f, new_password: e.target.value }))}
                                placeholder="new password (optional)"
                                style={{ ...inp, paddingRight: 38, fontFamily: showEditPw ? 'monospace' : 'inherit' }}
                              />
                              <button type="button" onClick={() => setShowEditPw(p => !p)} style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: MUTED, cursor: 'pointer', fontSize: 13 }}>
                                {showEditPw ? '🙈' : '👁'}
                              </button>
                            </div>
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button onClick={handleSaveEdit} disabled={saving} style={{ background: ORANGE, color: '#fff', border: 'none', borderRadius: 7, padding: '8px 20px', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
                            {saving ? 'Saving…' : 'Save Changes'}
                          </button>
                          <button onClick={() => setEditId(null)} style={{ background: 'transparent', color: MUTED, border: '1px solid ' + BORDER, borderRadius: 7, padding: '8px 16px', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
                            Cancel
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                }

                return (
                  <tr key={acc.id} style={{ borderBottom: i < accounts.length - 1 ? '1px solid ' + BORDER : 'none', background: i % 2 === 0 ? 'transparent' : CARD2, opacity: acc.active ? 1 : 0.5, transition: 'opacity 0.2s' }}>
                    {/* Name */}
                    <td style={{ padding: '12px 16px', fontWeight: 700, color: '#fff', whiteSpace: 'nowrap' }}>{acc.staff_name}</td>

                    {/* Username */}
                    <td style={{ padding: '12px 16px' }}>
                      <code style={{ color: '#aaa', fontSize: 12, background: '#1a1a1a', padding: '2px 8px', borderRadius: 5 }}>@{acc.username}</code>
                    </td>

                    {/* Team */}
                    <td style={{ padding: '12px 16px' }}>
                      {acc.team && (
                        <span style={{
                          background: acc.team === 'Chatting' ? BLUE + '22' : acc.team === 'Marketing' ? ORANGE + '22' : GREEN + '22',
                          color: acc.team === 'Chatting' ? BLUE : acc.team === 'Marketing' ? ORANGE : GREEN,
                          border: `1px solid ${acc.team === 'Chatting' ? BLUE : acc.team === 'Marketing' ? ORANGE : GREEN}44`,
                          borderRadius: 6, padding: '2px 8px', fontSize: 11, fontWeight: 600,
                        }}>{acc.team}</span>
                      )}
                    </td>

                    {/* Crypto */}
                    <td style={{ padding: '12px 16px', maxWidth: 220 }}>
                      {acc.crypto_address ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span style={{ color: '#888', fontSize: 11, fontFamily: 'monospace', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 140 }}>
                            {acc.crypto_address}
                          </span>
                          <button
                            onClick={() => copyPw(acc.id, acc.crypto_address!)}
                            style={{
                              flexShrink: 0, padding: '2px 8px', borderRadius: 5, cursor: 'pointer',
                              background: isCopied ? GREEN + '20' : '#1e1e1e',
                              border: '1px solid ' + (isCopied ? GREEN + '55' : BORDER),
                              color: isCopied ? GREEN : '#666', fontSize: 10, fontWeight: 700, transition: 'all 0.15s',
                            }}
                          >
                            {isCopied ? '✓' : 'Copy'}
                          </button>
                        </div>
                      ) : <span style={{ color: MUTED, fontSize: 12 }}>—</span>}
                    </td>

                    {/* Active toggle */}
                    <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                      <button
                        onClick={() => handleToggleActive(acc)}
                        style={{
                          background: acc.active ? GREEN + '22' : '#1a1a1a',
                          border: '1px solid ' + (acc.active ? GREEN : BORDER),
                          borderRadius: 6, color: acc.active ? GREEN : MUTED,
                          fontSize: 11, fontWeight: 700, padding: '3px 10px', cursor: 'pointer', minWidth: 64,
                        }}
                      >
                        {acc.active ? '✓ Active' : 'Inactive'}
                      </button>
                    </td>

                    {/* Actions */}
                    <td style={{ padding: '12px 16px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'flex', gap: 6, justifyContent: 'center' }}>
                        <button
                          onClick={() => startEdit(acc)}
                          style={{
                            background: '#1a1a1a', border: '1px solid ' + BORDER,
                            borderRadius: 6, color: '#888', fontSize: 11, fontWeight: 600,
                            padding: '4px 12px', cursor: 'pointer',
                          }}
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDelete(acc.id)}
                          style={{
                            background: isConfirm ? RED + '20' : 'transparent',
                            border: '1px solid ' + (isConfirm ? RED + '55' : '#2a2a2a'),
                            borderRadius: 6, color: isConfirm ? RED : '#444',
                            fontSize: 11, fontWeight: 700, padding: '4px 12px', cursor: 'pointer', transition: 'all 0.15s',
                          }}
                        >
                          {isConfirm ? 'Confirm?' : 'Delete'}
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

// ── Main Page ──────────────────────────────────────────────────────────────────
export default function StaffPayPage() {
  const refreshKey = useRefreshKey()
  const [records, setRecords] = useState<WeeklyPay[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'summary' | 'members' | 'accounts' | 'import'>('summary')

  const now = new Date()
  const [viewYear,  setViewYear]  = useState(now.getFullYear())
  const [viewMonth, setViewMonth] = useState(now.getMonth())

  const loadData = useCallback(async () => {
    const res  = await fetch('/api/staff-pay')
    const json = await res.json()
    if (!json.error) setRecords(json)
    setLoading(false)
  }, [])

  useEffect(() => { loadData() }, [loadData, refreshKey])
  useEffect(() => {
    const handler = () => loadData()
    window.addEventListener('staff-pay-refresh', handler)
    return () => window.removeEventListener('staff-pay-refresh', handler)
  }, [loadData])

  function handleMonthChange(y: number, m: number) {
    setViewYear(y); setViewMonth(m)
  }

  function handleDelete(id: string) {
    setRecords(prev => prev.filter(r => r.id !== id))
  }

  function handleTogglePaid(id: string, paid: boolean) {
    setRecords(prev => prev.map(r => r.id === id ? { ...r, paid } : r))
  }

  return (
    <div style={{ background: BG, minHeight: '100vh', color: '#fff', fontFamily: 'system-ui, -apple-system, sans-serif' }}>

      {/* Header */}
      <div style={{ marginBottom: 24, display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 800, color: '#fff', margin: '0 0 6px' }}>Staff Pay</h1>
          <p style={{ color: MUTED, fontSize: 14, margin: 0 }}>Weekly pay records, crypto wallets, and staff costs</p>
        </div>
        <div style={{ display: 'flex', border: '1px solid ' + BORDER, borderRadius: 8, overflow: 'hidden' }}>
          {([
            { key: 'summary',  label: 'Pay Summary'    },
            { key: 'members',  label: 'Staff Members'  },
            { key: 'accounts', label: 'Accounts'        },
            { key: 'import',   label: 'Import CSV'      },
          ] as const).map(t => (
            <button key={t.key} onClick={() => setActiveTab(t.key)} style={{
              padding: '8px 20px', border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 700,
              background: activeTab === t.key ? ORANGE : 'transparent',
              color: activeTab === t.key ? '#fff' : MUTED,
            }}>
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {activeTab === 'import' ? (
        <ImportSection onImported={() => { loadData(); setActiveTab('summary') }} />
      ) : activeTab === 'accounts' ? (
        <StaffAccountsSection />
      ) : activeTab === 'members' ? (
        <StaffMembersTab records={records} />
      ) : loading ? (
        <div style={{ textAlign: 'center', padding: 80, color: MUTED }}>Loading…</div>
      ) : (
        <>
          <StaffCostSummary records={records} viewYear={viewYear} viewMonth={viewMonth} />
          <PaySummary
            records={records}
            viewYear={viewYear}
            viewMonth={viewMonth}
            onMonthChange={handleMonthChange}
            onDelete={handleDelete}
            onTogglePaid={handleTogglePaid}
          />
        </>
      )}
    </div>
  )
}
