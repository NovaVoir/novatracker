'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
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
interface WeeklyPay {
  id: string
  staff_name: string
  team: string | null
  payment_method: string | null
  week_label: string | null
  week_number: number | null
  year: number | null
  total_pay: number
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
                <option value="Management">Management</option>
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

// ── Pay Summary Table ──────────────────────────────────────────────────────────
function PaySummary({ records }: { records: WeeklyPay[] }) {
  const [filterMonth, setFilterMonth] = useState<string>('all')
  const [filterStaff, setFilterStaff] = useState<string>('all')
  const [filterPaid, setFilterPaid]   = useState<'all' | 'paid' | 'unpaid'>('all')
  const [updating, setUpdating]       = useState<string | null>(null)

  // Distinct months and staff
  const months = [...new Set(records.map(r => r.month_key).filter(Boolean))].sort().reverse() as string[]
  const staff  = [...new Set(records.map(r => r.staff_name))].sort()

  const filtered = records.filter(r => {
    if (filterMonth !== 'all' && r.month_key !== filterMonth) return false
    if (filterStaff !== 'all' && r.staff_name !== filterStaff) return false
    if (filterPaid === 'paid'   && !r.paid)  return false
    if (filterPaid === 'unpaid' && r.paid)   return false
    return true
  })

  const totalPay     = filtered.reduce((s, r) => s + (r.total_pay ?? 0), 0)
  const totalUnpaid  = filtered.filter(r => !r.paid).reduce((s, r) => s + (r.total_pay ?? 0), 0)
  const totalRecords = filtered.length

  async function togglePaid(r: WeeklyPay) {
    setUpdating(r.id)
    await fetch('/api/staff-pay', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: r.id, paid: !r.paid }),
    })
    setUpdating(null)
    // trigger re-fetch via parent
    window.dispatchEvent(new Event('staff-pay-refresh'))
  }

  if (records.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 0', color: MUTED, fontSize: 14 }}>
        No pay records yet — import your Airtable CSV above to get started.
      </div>
    )
  }

  return (
    <div>
      {/* Summary chips */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14, marginBottom: 20 }}>
        {[
          { label: 'Total Pay (filtered)', value: fmtK(totalPay), color: ORANGE },
          { label: 'Unpaid Amount', value: fmtK(totalUnpaid), color: RED },
          { label: 'Paid Amount', value: fmtK(totalPay - totalUnpaid), color: GREEN },
          { label: 'Records', value: String(totalRecords), color: BLUE },
        ].map(c => (
          <div key={c.label} style={{ background: CARD, border: '1px solid ' + BORDER, borderRadius: 10, padding: '14px 18px' }}>
            <div style={{ color: MUTED, fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 4 }}>{c.label}</div>
            <div style={{ color: c.color, fontSize: 22, fontWeight: 800 }}>{c.value}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
        <select value={filterMonth} onChange={e => setFilterMonth(e.target.value)} style={sel}>
          <option value="all">All Months</option>
          {months.map(m => <option key={m} value={m}>{m}</option>)}
        </select>
        <select value={filterStaff} onChange={e => setFilterStaff(e.target.value)} style={sel}>
          <option value="all">All Staff</option>
          {staff.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={filterPaid} onChange={e => setFilterPaid(e.target.value as typeof filterPaid)} style={sel}>
          <option value="all">All</option>
          <option value="unpaid">Unpaid only</option>
          <option value="paid">Paid only</option>
        </select>
        <div style={{ color: MUTED, fontSize: 12, display: 'flex', alignItems: 'center', marginLeft: 'auto' }}>
          {filtered.length} records
        </div>
      </div>

      {/* Table */}
      <div style={{ background: CARD, border: '1px solid ' + BORDER, borderRadius: 12, overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid ' + BORDER, background: '#0d0d0d' }}>
                {['Staff', 'Team', 'Week', 'Year', 'Total Pay', 'Crypto Wallet', 'Month', 'Paid'].map((h, i) => (
                  <th key={h} style={{ padding: '10px 16px', textAlign: i >= 4 ? 'right' : 'left', color: MUTED, fontSize: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8, whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((r, i) => (
                <tr key={r.id} style={{ borderBottom: '1px solid ' + BORDER, background: i % 2 === 0 ? 'transparent' : CARD2 }}>
                  <td style={{ padding: '10px 16px', fontWeight: 700, color: '#fff' }}>{r.staff_name}</td>
                  <td style={{ padding: '10px 16px' }}>
                    {r.team && (
                      <span style={{
                        background: r.team === 'Chatting' ? BLUE + '22' : PURPLE + '22',
                        color: r.team === 'Chatting' ? BLUE : PURPLE,
                        border: `1px solid ${r.team === 'Chatting' ? BLUE : PURPLE}44`,
                        borderRadius: 6, padding: '2px 8px', fontSize: 11, fontWeight: 600,
                      }}>{r.team}</span>
                    )}
                  </td>
                  <td style={{ padding: '10px 16px', color: '#aaa' }}>Wk {r.week_number}</td>
                  <td style={{ padding: '10px 16px', color: '#aaa' }}>{r.year}</td>
                  <td style={{ padding: '10px 16px', textAlign: 'right', color: ORANGE, fontWeight: 700, fontFamily: 'monospace' }}>{fmt(r.total_pay)}</td>
                  <td style={{ padding: '10px 16px', textAlign: 'right' }}>
                    {r.crypto_address ? (
                      <span style={{ color: '#666', fontSize: 11, fontFamily: 'monospace' }}>
                        {r.crypto_address.slice(0, 8)}…{r.crypto_address.slice(-6)}
                      </span>
                    ) : <span style={{ color: MUTED }}>—</span>}
                  </td>
                  <td style={{ padding: '10px 16px', textAlign: 'right', color: '#aaa', fontSize: 12 }}>{r.month_key ?? '—'}</td>
                  <td style={{ padding: '10px 16px', textAlign: 'right' }}>
                    <button
                      onClick={() => togglePaid(r)}
                      disabled={updating === r.id}
                      style={{
                        background: r.paid ? GREEN + '22' : '#1a1a1a',
                        border: '1px solid ' + (r.paid ? GREEN : BORDER),
                        borderRadius: 6, color: r.paid ? GREEN : MUTED,
                        fontSize: 11, fontWeight: 700, padding: '3px 10px', cursor: 'pointer',
                        minWidth: 60,
                      }}
                    >
                      {updating === r.id ? '…' : r.paid ? '✓ Paid' : 'Unpaid'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

// ── Staff Cost Summary ─────────────────────────────────────────────────────────
function StaffCostSummary({ records }: { records: WeeklyPay[] }) {
  const now = new Date()
  const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`

  const thisMonth = records.filter(r => r.month_key === currentMonthKey)
  const byStaff: Record<string, { total: number; team: string | null }> = {}

  for (const r of thisMonth) {
    if (!byStaff[r.staff_name]) byStaff[r.staff_name] = { total: 0, team: r.team }
    byStaff[r.staff_name].total += r.total_pay ?? 0
  }

  const totalMonthly = Object.values(byStaff).reduce((s, v) => s + v.total, 0)

  if (totalMonthly === 0) return null

  return (
    <div style={{ background: CARD, border: '1px solid ' + BORDER, borderRadius: 12, overflow: 'hidden', marginBottom: 28 }}>
      <div style={{ padding: '14px 20px', borderBottom: '1px solid ' + BORDER, background: '#0d0d0d', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h3 style={{ color: '#fff', fontSize: 14, fontWeight: 700, margin: 0 }}>Staff Cost — {MONTH_NAMES[now.getMonth()]} {now.getFullYear()}</h3>
          <p style={{ color: MUTED, fontSize: 12, margin: '3px 0 0' }}>Total staff pay this calendar month</p>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ color: MUTED, fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8 }}>Monthly Total</div>
          <div style={{ color: RED, fontSize: 20, fontWeight: 800 }}>{fmt(totalMonthly)}</div>
        </div>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, padding: '14px 20px' }}>
        {Object.entries(byStaff).sort((a, b) => b[1].total - a[1].total).map(([name, v]) => (
          <div key={name} style={{
            background: CARD2, border: '1px solid ' + BORDER, borderRadius: 8, padding: '8px 14px',
            display: 'flex', alignItems: 'center', gap: 10,
          }}>
            <span style={{ color: '#fff', fontSize: 13, fontWeight: 600 }}>{name}</span>
            {v.team && <span style={{ color: MUTED, fontSize: 11 }}>{v.team}</span>}
            <span style={{ color: ORANGE, fontSize: 13, fontWeight: 700, fontFamily: 'monospace' }}>{fmt(v.total)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Main Page ──────────────────────────────────────────────────────────────────
export default function StaffPayPage() {
  const refreshKey = useRefreshKey()
  const [records, setRecords] = useState<WeeklyPay[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'summary' | 'import'>('summary')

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

  return (
    <div style={{ background: BG, minHeight: '100vh', color: '#fff', fontFamily: 'system-ui, -apple-system, sans-serif' }}>

      {/* Header */}
      <div style={{ marginBottom: 24, display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 800, color: '#fff', margin: '0 0 6px' }}>Staff Pay</h1>
          <p style={{ color: MUTED, fontSize: 14, margin: 0 }}>
            Weekly pay records, crypto wallets, and staff costs
          </p>
        </div>
        {/* Tab switcher */}
        <div style={{ display: 'flex', border: '1px solid ' + BORDER, borderRadius: 8, overflow: 'hidden' }}>
          {(['summary', 'import'] as const).map(t => (
            <button key={t} onClick={() => setActiveTab(t)} style={{
              padding: '8px 20px', border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 700,
              background: activeTab === t ? ORANGE : 'transparent',
              color: activeTab === t ? '#fff' : MUTED,
            }}>
              {t === 'summary' ? 'Pay Summary' : 'Import CSV'}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 80, color: MUTED }}>Loading…</div>
      ) : activeTab === 'import' ? (
        <ImportSection onImported={() => { loadData(); setActiveTab('summary') }} />
      ) : (
        <>
          <StaffCostSummary records={records} />
          <PaySummary records={records} />
        </>
      )}
    </div>
  )
}
