'use client'

import { useEffect, useState, useCallback } from 'react'
import { useRefreshKey } from '@/contexts/RefreshContext'

// ── Theme ──────────────────────────────────────────────────────────────────────
const BG     = '#0a0a0a'
const CARD   = '#111111'
const CARD2  = '#161616'
const BORDER = '#1e1e1e'
const GREEN  = '#22C55E'
const ORANGE = '#F97316'
const RED    = '#EF4444'
const MUTED  = '#555'

// ── Constants ─────────────────────────────────────────────────────────────────
const SHARING_PLATFORMS = ['onlyfans_main', 'fansly'] // OF 2nd excluded
const MODELS = ['Lily', 'Emily', 'Sabrina', 'Julia', 'Yasmin', 'Mia', 'Olivia', 'Rosa', 'Luna']
const FREQUENCIES = [
  { value: 'monthly', label: 'Monthly' },
  { value: 'annual',  label: 'Annual'  },
  { value: 'weekly',  label: 'Weekly'  },
]
const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December']

// ── Types ──────────────────────────────────────────────────────────────────────
interface CostRow {
  id: string
  name: string
  amount: number
  cost_type: 'general' | 'model'
  model_name: string | null
  frequency: 'monthly' | 'annual' | 'weekly'
  notes: string
  cost_date: string | null   // YYYY-MM-DD
  active: boolean
  created_at: string
  updated_at: string
}

// ── Helpers ───────────────────────────────────────────────────────────────────
const fmt = (n: number) => '$' + n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')

function toMonthly(amount: number, frequency: CostRow['frequency']): number {
  if (frequency === 'monthly') return amount
  if (frequency === 'annual')  return amount / 12
  if (frequency === 'weekly')  return amount * (52 / 12)
  return amount
}

function lastDayOfMonth(year: number, month: number): Date {
  return new Date(year, month + 1, 0, 23, 59, 59)
}

function todayStr(): string {
  return new Date().toISOString().slice(0, 10)
}

function formatDate(d: string | null): string {
  if (!d) return '—'
  const [y, m, day] = d.split('-')
  return `${day}/${m}/${y}`
}

// ── Month Navigator ────────────────────────────────────────────────────────────
function MonthNavigator({
  year, month, onChange,
}: {
  year: number
  month: number
  onChange: (y: number, m: number) => void
}) {
  const now = new Date()
  const isCurrent = year === now.getFullYear() && month === now.getMonth()

  function prev() {
    if (month === 0) onChange(year - 1, 11)
    else onChange(year, month - 1)
  }
  function next() {
    if (month === 11) onChange(year + 1, 0)
    else onChange(year, month + 1)
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      <button
        onClick={prev}
        style={{
          background: '#1a1a1a', border: '1px solid ' + BORDER, borderRadius: 8,
          color: '#888', width: 34, height: 34, cursor: 'pointer', fontSize: 16,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}
      >‹</button>

      <div style={{ textAlign: 'center', minWidth: 160 }}>
        <div style={{ color: '#fff', fontSize: 17, fontWeight: 800 }}>
          {MONTH_NAMES[month]} {year}
        </div>
        {isCurrent && (
          <div style={{ color: GREEN, fontSize: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8, marginTop: 2 }}>
            Current Month
          </div>
        )}
      </div>

      <button
        onClick={next}
        style={{
          background: '#1a1a1a', border: '1px solid ' + BORDER, borderRadius: 8,
          color: '#888', width: 34, height: 34, cursor: 'pointer', fontSize: 16,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}
      >›</button>

      {!isCurrent && (
        <button
          onClick={() => onChange(now.getFullYear(), now.getMonth())}
          style={{
            background: 'transparent', border: '1px solid ' + BORDER, borderRadius: 8,
            color: MUTED, fontSize: 11, fontWeight: 600, padding: '6px 12px', cursor: 'pointer',
          }}
        >
          Today
        </button>
      )}
    </div>
  )
}

// ── Inline-edit cell ──────────────────────────────────────────────────────────
function EditableCell({
  value, onChange, type = 'text', prefix, align = 'left', placeholder,
}: {
  value: string | number
  onChange: (v: string) => void
  type?: 'text' | 'number' | 'date'
  prefix?: string
  align?: 'left' | 'right' | 'center'
  placeholder?: string
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft]     = useState(String(value))

  useEffect(() => { setDraft(String(value)) }, [value])

  if (!editing) {
    const display = type === 'number'
      ? Number(value).toFixed(2)
      : type === 'date'
        ? formatDate(String(value) || null)
        : (value || <span style={{ color: MUTED }}>{placeholder ?? '—'}</span>)

    return (
      <div
        onClick={() => setEditing(true)}
        style={{
          padding: '6px 8px', borderRadius: 6, cursor: 'text', minWidth: 60,
          textAlign: align, color: '#e0e0e0', fontSize: 13, whiteSpace: 'nowrap',
          transition: 'background 0.1s',
        }}
        onMouseEnter={e => (e.currentTarget.style.background = '#1e1e1e')}
        onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
      >
        {prefix && <span style={{ color: GREEN, marginRight: 1 }}>{prefix}</span>}
        {display}
      </div>
    )
  }

  return (
    <input
      autoFocus
      type={type}
      value={draft}
      step={type === 'number' ? '0.01' : undefined}
      onChange={e => setDraft(e.target.value)}
      onBlur={() => { setEditing(false); onChange(draft) }}
      onKeyDown={e => {
        if (e.key === 'Enter')  { setEditing(false); onChange(draft) }
        if (e.key === 'Escape') { setEditing(false); setDraft(String(value)) }
      }}
      style={{
        background: '#1e1e1e', border: '1px solid ' + ORANGE, borderRadius: 6,
        color: '#fff', fontSize: 13, padding: '5px 8px',
        width: type === 'number' ? 100 : type === 'date' ? 130 : '100%',
        outline: 'none', textAlign: align,
      }}
    />
  )
}

// ── Select cell ───────────────────────────────────────────────────────────────
function SelectCell<T extends string>({
  value, options, onChange,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
}) {
  return (
    <select
      value={value}
      onChange={e => onChange(e.target.value as T)}
      style={{
        background: '#1a1a1a', border: '1px solid ' + BORDER, borderRadius: 6,
        color: '#ccc', fontSize: 12, padding: '5px 8px', cursor: 'pointer', outline: 'none',
      }}
    >
      {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  )
}

// ── Badge ──────────────────────────────────────────────────────────────────────
function Badge({ children, color }: { children: React.ReactNode; color: string }) {
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', padding: '2px 8px',
      borderRadius: 999, fontSize: 11, fontWeight: 600,
      background: color + '22', color, border: '1px solid ' + color + '44', whiteSpace: 'nowrap',
    }}>
      {children}
    </span>
  )
}

// ── Add Row Form ───────────────────────────────────────────────────────────────
function AddCostForm({ onAdd }: { onAdd: () => void }) {
  const [name, setName]           = useState('')
  const [amount, setAmount]       = useState('')
  const [costType, setCostType]   = useState<'general' | 'model'>('general')
  const [modelName, setModelName] = useState(MODELS[0])
  const [frequency, setFrequency] = useState<'monthly' | 'annual' | 'weekly'>('monthly')
  const [notes, setNotes]         = useState('')
  const [costDate, setCostDate]   = useState(todayStr())
  const [saving, setSaving]       = useState(false)
  const [err, setErr]             = useState('')

  async function handleAdd() {
    if (!name.trim() || !amount) { setErr('Name and amount are required'); return }
    setSaving(true); setErr('')
    const res = await fetch('/api/running-costs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: name.trim(),
        amount: parseFloat(amount),
        cost_type: costType,
        model_name: costType === 'model' ? modelName : null,
        frequency,
        notes: notes.trim(),
        cost_date: costDate || todayStr(),
      }),
    })
    const json = await res.json()
    setSaving(false)
    if (json.error) { setErr(json.error); return }
    setName(''); setAmount(''); setCostType('general'); setModelName(MODELS[0])
    setFrequency('monthly'); setNotes(''); setCostDate(todayStr())
    onAdd()
  }

  return (
    <div style={{
      background: CARD, border: '1px solid ' + BORDER, borderRadius: 12,
      padding: '20px 24px', marginBottom: 28,
    }}>
      <h3 style={{ color: '#fff', fontSize: 14, fontWeight: 600, margin: '0 0 16px' }}>Add New Cost</h3>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 110px 120px 130px 130px 130px auto', gap: 10, alignItems: 'end' }}>

        {/* Name */}
        <div>
          <label style={labelStyle}>Cost Name</label>
          <input
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="e.g. Software subscription"
            style={inputStyle}
          />
        </div>

        {/* Amount */}
        <div>
          <label style={labelStyle}>Amount</label>
          <div style={{ position: 'relative' }}>
            <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: GREEN, fontWeight: 700, fontSize: 13 }}>$</span>
            <input
              type="number" value={amount} onChange={e => setAmount(e.target.value)}
              placeholder="0.00" min="0" step="0.01"
              style={{ ...inputStyle, paddingLeft: 24, width: '100%', boxSizing: 'border-box' }}
            />
          </div>
        </div>

        {/* Date */}
        <div>
          <label style={labelStyle}>Date</label>
          <input
            type="date" value={costDate} onChange={e => setCostDate(e.target.value)}
            style={inputStyle}
          />
        </div>

        {/* Frequency */}
        <div>
          <label style={labelStyle}>Frequency</label>
          <select value={frequency} onChange={e => setFrequency(e.target.value as typeof frequency)} style={selectStyle}>
            {FREQUENCIES.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}
          </select>
        </div>

        {/* Cost Type */}
        <div>
          <label style={labelStyle}>Type</label>
          <select value={costType} onChange={e => setCostType(e.target.value as 'general' | 'model')} style={selectStyle}>
            <option value="general">General Cost</option>
            <option value="model">Model Cost</option>
          </select>
        </div>

        {/* Model selector — only when type = model */}
        <div>
          {costType === 'model' ? (
            <>
              <label style={labelStyle}>Model</label>
              <select value={modelName} onChange={e => setModelName(e.target.value)} style={selectStyle}>
                {MODELS.map(m => <option key={m} value={m}>{m}</option>)}
              </select>
            </>
          ) : (
            <>
              <label style={labelStyle}>Notes</label>
              <input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Optional note" style={inputStyle} />
            </>
          )}
        </div>

        {/* Add button */}
        <div style={{ display: 'flex', alignItems: 'flex-end' }}>
          <button
            onClick={handleAdd} disabled={saving}
            style={{
              background: ORANGE, color: '#fff', border: 'none', borderRadius: 8,
              padding: '9px 18px', fontSize: 13, fontWeight: 600,
              cursor: saving ? 'not-allowed' : 'pointer', opacity: saving ? 0.7 : 1, whiteSpace: 'nowrap',
            }}
          >
            {saving ? 'Adding…' : '+ Add'}
          </button>
        </div>
      </div>

      {/* Notes row when model type */}
      {costType === 'model' && (
        <div style={{ marginTop: 10 }}>
          <label style={labelStyle}>Notes (optional)</label>
          <input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Optional note" style={{ ...inputStyle, width: '100%', boxSizing: 'border-box' }} />
        </div>
      )}

      {err && <p style={{ color: RED, fontSize: 12, margin: '10px 0 0' }}>{err}</p>}
    </div>
  )
}

const labelStyle: React.CSSProperties = {
  display: 'block', color: MUTED, fontSize: 11, fontWeight: 600,
  marginBottom: 5, textTransform: 'uppercase', letterSpacing: 0.8,
}
const inputStyle: React.CSSProperties = {
  background: '#1a1a1a', border: '1px solid ' + BORDER, borderRadius: 8,
  color: '#fff', fontSize: 13, padding: '9px 12px', width: '100%', outline: 'none',
}
const selectStyle: React.CSSProperties = {
  background: '#1a1a1a', border: '1px solid ' + BORDER, borderRadius: 8,
  color: '#ccc', fontSize: 13, padding: '9px 12px', cursor: 'pointer', outline: 'none', width: '100%',
}

// ── Cost Table ─────────────────────────────────────────────────────────────────
function CostTable({
  rows, onUpdate, onDelete, type,
}: {
  rows: CostRow[]
  onUpdate: (id: string, patch: Partial<CostRow>) => void
  onDelete: (id: string) => void
  type: 'general' | 'model'
}) {
  if (rows.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '32px 0', color: MUTED, fontSize: 13 }}>
        No {type === 'general' ? 'general' : 'model-specific'} costs for this period.
      </div>
    )
  }

  const col: React.CSSProperties = { padding: '10px 14px' }

  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr style={{ borderBottom: '1px solid ' + BORDER }}>
            <th style={{ ...col, textAlign: 'left',   ...hd }}>Name</th>
            {type === 'model' && <th style={{ ...col, textAlign: 'left',   ...hd }}>Model</th>}
            <th style={{ ...col, textAlign: 'center', ...hd }}>Date</th>
            <th style={{ ...col, textAlign: 'right',  ...hd }}>Amount</th>
            <th style={{ ...col, textAlign: 'center', ...hd }}>Freq.</th>
            <th style={{ ...col, textAlign: 'right',  ...hd }}>/Month</th>
            <th style={{ ...col, textAlign: 'left',   ...hd }}>Notes</th>
            <th style={{ ...col, textAlign: 'center', ...hd }}>Active</th>
            <th style={{ ...col, textAlign: 'center', ...hd }}></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => {
            const monthly = toMonthly(row.amount, row.frequency)
            return (
              <tr key={row.id} style={{
                borderBottom: '1px solid ' + BORDER,
                background: i % 2 === 0 ? 'transparent' : CARD2,
                opacity: row.active ? 1 : 0.45,
              }}>
                {/* Name */}
                <td style={col}>
                  <EditableCell value={row.name} onChange={v => onUpdate(row.id, { name: v })} placeholder="Cost name" />
                </td>

                {/* Model */}
                {type === 'model' && (
                  <td style={col}>
                    <SelectCell
                      value={(row.model_name ?? MODELS[0]) as string & typeof MODELS[0]}
                      options={MODELS.map(m => ({ value: m, label: m }))}
                      onChange={v => onUpdate(row.id, { model_name: v })}
                    />
                  </td>
                )}

                {/* Date */}
                <td style={{ ...col, textAlign: 'center' }}>
                  <EditableCell
                    value={row.cost_date ?? todayStr()}
                    type="date"
                    align="center"
                    onChange={v => onUpdate(row.id, { cost_date: v })}
                  />
                </td>

                {/* Amount */}
                <td style={{ ...col, textAlign: 'right' }}>
                  <EditableCell
                    value={row.amount} type="number" prefix="$" align="right"
                    onChange={v => onUpdate(row.id, { amount: parseFloat(v) || 0 })}
                  />
                </td>

                {/* Frequency */}
                <td style={{ ...col, textAlign: 'center' }}>
                  <SelectCell
                    value={row.frequency}
                    options={FREQUENCIES as { value: CostRow['frequency']; label: string }[]}
                    onChange={v => onUpdate(row.id, { frequency: v })}
                  />
                </td>

                {/* /Month */}
                <td style={{ ...col, textAlign: 'right', color: GREEN, fontWeight: 600, fontSize: 13 }}>
                  {fmt(monthly)}
                </td>

                {/* Notes */}
                <td style={col}>
                  <EditableCell value={row.notes} onChange={v => onUpdate(row.id, { notes: v })} placeholder="Add a note…" />
                </td>

                {/* Active */}
                <td style={{ ...col, textAlign: 'center' }}>
                  <button
                    onClick={() => onUpdate(row.id, { active: !row.active })}
                    style={{
                      background: row.active ? GREEN + '22' : '#333',
                      border: '1px solid ' + (row.active ? GREEN : BORDER),
                      borderRadius: 6, color: row.active ? GREEN : MUTED,
                      fontSize: 11, fontWeight: 600, padding: '3px 8px', cursor: 'pointer',
                    }}
                  >
                    {row.active ? 'On' : 'Off'}
                  </button>
                </td>

                {/* Delete */}
                <td style={{ ...col, textAlign: 'center' }}>
                  <button
                    onClick={() => onDelete(row.id)} title="Delete"
                    style={{ background: 'none', border: 'none', color: MUTED, cursor: 'pointer', padding: '4px 6px', borderRadius: 6, fontSize: 16, lineHeight: 1 }}
                    onMouseEnter={e => (e.currentTarget.style.color = RED)}
                    onMouseLeave={e => (e.currentTarget.style.color = MUTED)}
                  >×</button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

const hd: React.CSSProperties = { color: MUTED, fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8 }

// ── Summary Cards ──────────────────────────────────────────────────────────────
function SummaryCards({ generalMonthly, modelMonthly, perAccount, isCurrentMonth, totalSharingAccounts }: {
  generalMonthly: number; modelMonthly: number; perAccount: number; isCurrentMonth: boolean; totalSharingAccounts: number
}) {
  const total = generalMonthly + modelMonthly
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14, marginBottom: 28 }}>
      {[
        { label: 'Total Monthly Costs',     value: fmt(total),          color: RED,       sub: isCurrentMonth ? 'All active costs' : 'Active in this period' },
        { label: 'General Costs / Month',   value: fmt(generalMonthly), color: ORANGE,    sub: `÷ ${totalSharingAccounts} OF + Fansly accounts` },
        { label: 'Per Account',             value: fmt(perAccount),     color: '#8B5CF6', sub: 'OnlyFans Main + Fansly only' },
        { label: 'Model-Specific / Month',  value: fmt(modelMonthly),   color: '#06B6D4', sub: 'Direct model expenses' },
      ].map(c => (
        <div key={c.label} style={{ background: CARD, border: '1px solid ' + BORDER, borderRadius: 12, padding: '18px 20px' }}>
          <div style={{ color: MUTED, fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 6 }}>{c.label}</div>
          <div style={{ color: c.color, fontSize: 24, fontWeight: 700, marginBottom: 4 }}>{c.value}</div>
          <div style={{ color: MUTED, fontSize: 11 }}>{c.sub}</div>
        </div>
      ))}
    </div>
  )
}

// ── Per-Model Cost Breakdown ───────────────────────────────────────────────────
function ModelCostBreakdown({ rows, generalPerAccount }: { rows: CostRow[]; generalPerAccount: number }) {
  const activeModelRows = rows.filter(r => r.active && r.cost_type === 'model' && r.model_name)
  if (activeModelRows.length === 0 && generalPerAccount === 0) return null

  const byModel: Record<string, { rows: CostRow[]; total: number }> = {}
  for (const m of MODELS) byModel[m] = { rows: [], total: 0 }
  for (const r of activeModelRows) {
    const m = r.model_name!
    if (!byModel[m]) byModel[m] = { rows: [], total: 0 }
    byModel[m].rows.push(r)
    byModel[m].total += toMonthly(r.amount, r.frequency)
  }

  return (
    <div style={{ background: CARD, border: '1px solid ' + BORDER, borderRadius: 12, overflow: 'hidden', marginTop: 24 }}>
      <div style={{ padding: '16px 20px', borderBottom: '1px solid ' + BORDER }}>
        <h3 style={{ color: '#fff', fontSize: 14, fontWeight: 700, margin: 0 }}>Per-Model Cost Summary</h3>
        <p style={{ color: MUTED, fontSize: 12, margin: '4px 0 0' }}>
          General cost per account ({fmt(generalPerAccount)}/mo) is added to every model
        </p>
      </div>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid ' + BORDER }}>
              {['Model','General Share','Model-Specific','Total / Month','Breakdown'].map((h, i) => (
                <th key={h} style={{ padding: '10px 20px', textAlign: i === 0 ? 'left' : i < 4 ? 'right' : 'left', color: MUTED, fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8 }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {MODELS.map((m, i) => {
              const data = byModel[m]
              const modelSpecific = data.total
              const totalForModel = generalPerAccount + modelSpecific
              return (
                <tr key={m} style={{ borderBottom: '1px solid ' + BORDER, background: i % 2 === 0 ? 'transparent' : CARD2 }}>
                  <td style={{ padding: '10px 20px', color: '#fff', fontSize: 13, fontWeight: 600 }}>{m}</td>
                  <td style={{ padding: '10px 20px', textAlign: 'right', color: ORANGE, fontSize: 13 }}>{fmt(generalPerAccount)}</td>
                  <td style={{ padding: '10px 20px', textAlign: 'right', color: '#06B6D4', fontSize: 13 }}>{fmt(modelSpecific)}</td>
                  <td style={{ padding: '10px 20px', textAlign: 'right', color: RED, fontSize: 14, fontWeight: 700 }}>{fmt(totalForModel)}</td>
                  <td style={{ padding: '10px 20px' }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                      {data.rows.map(r => (
                        <Badge key={r.id} color="#06B6D4">{r.name}: {fmt(toMonthly(r.amount, r.frequency))}</Badge>
                      ))}
                      {data.rows.length === 0 && <span style={{ color: MUTED, fontSize: 12 }}>General only</span>}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function RunningCostsPage() {
  const refreshKey = useRefreshKey()
  const [rows, setRows]               = useState<CostRow[]>([])
  const [totalSharingAccounts, setTotalSharingAccounts] = useState(0)
  const [loading, setLoading]         = useState(true)

  const now = new Date()
  const [viewYear,  setViewYear]  = useState(now.getFullYear())
  const [viewMonth, setViewMonth] = useState(now.getMonth())

  const isCurrentMonth = viewYear === now.getFullYear() && viewMonth === now.getMonth()

  const loadData = useCallback(async () => {
    const [costsRes, revRes] = await Promise.all([
      fetch('/api/running-costs'),
      fetch('/api/model-revenue'),
    ])
    const costsJson = await costsRes.json()
    const revJson   = await revRes.json()

    if (!costsJson.error) setRows(costsJson)

    // Count total OF Main + Fansly account slots across all models
    const revData: Record<string, Record<string, unknown>> = revJson.data ?? {}
    let count = 0
    for (const platforms of Object.values(revData)) {
      for (const p of SHARING_PLATFORMS) {
        if (p in platforms) count++
      }
    }
    // Fallback: if no revenue data yet, assume all 9 models × 2 platforms
    setTotalSharingAccounts(count > 0 ? count : MODELS.length * SHARING_PLATFORMS.length)
    setLoading(false)
  }, [])

  useEffect(() => { loadData() }, [loadData, refreshKey])

  async function handleUpdate(id: string, patch: Partial<CostRow>) {
    setRows(prev => prev.map(r => r.id === id ? { ...r, ...patch } : r))
    await fetch(`/api/running-costs/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    })
    loadData()
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this cost?')) return
    setRows(prev => prev.filter(r => r.id !== id))
    await fetch(`/api/running-costs/${id}`, { method: 'DELETE' })
    loadData()
  }

  // ── Filter rows for selected month ────────────────────────────────────────
  // A cost applies to a month if its cost_date is on or before the last day of that month.
  // For current month also respect the active flag.
  const cutoff = lastDayOfMonth(viewYear, viewMonth)

  const visibleRows = rows.filter(r => {
    const d = r.cost_date ? new Date(r.cost_date + 'T00:00:00') : new Date(r.created_at)
    if (d > cutoff) return false
    // For current month, honour active flag; for past months show all that existed
    if (isCurrentMonth && !r.active) return false
    return true
  })

  const generalRows  = visibleRows.filter(r => r.cost_type === 'general')
  const modelRows    = visibleRows.filter(r => r.cost_type === 'model')

  // All rows for the table (incl inactive for editing if current month)
  const allGeneralRows = rows.filter(r => r.cost_type === 'general')
  const allModelRows   = rows.filter(r => r.cost_type === 'model')

  // ── Calculations ─────────────────────────────────────────────────────────
  const generalMonthly = generalRows.reduce((s, r) => s + toMonthly(r.amount, r.frequency), 0)
  const modelMonthly   = modelRows.reduce((s, r) => s + toMonthly(r.amount, r.frequency), 0)
  const perAccount     = totalSharingAccounts > 0 ? generalMonthly / totalSharingAccounts : 0

  return (
    <div style={{ background: BG, minHeight: '100vh', color: '#fff', fontFamily: 'system-ui, -apple-system, sans-serif' }}>

      {/* ── Header ── */}
      <div style={{ marginBottom: 24, display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 800, color: '#fff', margin: '0 0 6px' }}>Running Costs</h1>
          <p style={{ color: MUTED, fontSize: 14, margin: 0 }}>
            General costs split equally across {totalSharingAccounts} OnlyFans Main + Fansly accounts (OF 2nd excluded). Model costs attributed directly.
          </p>
        </div>

        {/* Month navigator */}
        <MonthNavigator
          year={viewYear}
          month={viewMonth}
          onChange={(y, m) => { setViewYear(y); setViewMonth(m) }}
        />
      </div>

      {/* ── Summary chips ── */}
      <SummaryCards
        generalMonthly={generalMonthly}
        modelMonthly={modelMonthly}
        perAccount={perAccount}
        isCurrentMonth={isCurrentMonth}
        totalSharingAccounts={totalSharingAccounts}
      />

      {/* ── Add form (only on current month view) ── */}
      {isCurrentMonth && <AddCostForm onAdd={loadData} />}

      {!isCurrentMonth && (
        <div style={{
          background: '#1a1200', border: '1px solid #3a2800', borderRadius: 10,
          padding: '12px 18px', marginBottom: 24, display: 'flex', alignItems: 'center', gap: 10,
        }}>
          <span style={{ color: '#F59E0B', fontSize: 13 }}>
            📅 Viewing {MONTH_NAMES[viewMonth]} {viewYear} — costs active as of end of this month are shown.
            Switch to current month to add or edit costs.
          </span>
        </div>
      )}

      {loading ? (
        <div style={{ textAlign: 'center', padding: 60, color: MUTED }}>Loading costs…</div>
      ) : (
        <>
          {/* ── General Costs Table ── */}
          <div style={{ background: CARD, border: '1px solid ' + BORDER, borderRadius: 12, overflow: 'hidden', marginBottom: 24 }}>
            <div style={{
              padding: '16px 20px', borderBottom: '1px solid ' + BORDER,
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            }}>
              <div>
                <h2 style={{ color: '#fff', fontSize: 15, fontWeight: 700, margin: 0 }}>General Running Costs</h2>
                <p style={{ color: MUTED, fontSize: 12, margin: '4px 0 0' }}>
                  Divided equally across {totalSharingAccounts} OnlyFans Main + Fansly accounts
                  {!isCurrentMonth && ` · ${generalRows.length} of ${allGeneralRows.length} active in ${MONTH_NAMES[viewMonth]}`}
                </p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ color: MUTED, fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8 }}>Total / Month</div>
                  <div style={{ color: ORANGE, fontSize: 18, fontWeight: 700 }}>{fmt(generalMonthly)}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ color: MUTED, fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8 }}>Per Account</div>
                  <div style={{ color: '#8B5CF6', fontSize: 18, fontWeight: 700 }}>{fmt(perAccount)}</div>
                </div>
              </div>
            </div>

            <CostTable
              rows={isCurrentMonth ? allGeneralRows : generalRows}
              onUpdate={handleUpdate}
              onDelete={handleDelete}
              type="general"
            />
          </div>

          {/* ── Model-Specific Costs Table ── */}
          <div style={{ background: CARD, border: '1px solid ' + BORDER, borderRadius: 12, overflow: 'hidden', marginBottom: 24 }}>
            <div style={{
              padding: '16px 20px', borderBottom: '1px solid ' + BORDER,
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            }}>
              <div>
                <h2 style={{ color: '#fff', fontSize: 15, fontWeight: 700, margin: 0 }}>Model-Specific Costs</h2>
                <p style={{ color: MUTED, fontSize: 12, margin: '4px 0 0' }}>
                  Attributed directly to individual model expenses
                  {!isCurrentMonth && ` · ${modelRows.length} of ${allModelRows.length} active in ${MONTH_NAMES[viewMonth]}`}
                </p>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ color: MUTED, fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8 }}>Total / Month</div>
                <div style={{ color: '#06B6D4', fontSize: 18, fontWeight: 700 }}>{fmt(modelMonthly)}</div>
              </div>
            </div>

            <CostTable
              rows={isCurrentMonth ? allModelRows : modelRows}
              onUpdate={handleUpdate}
              onDelete={handleDelete}
              type="model"
            />
          </div>

          {/* ── Per-model breakdown ── */}
          <ModelCostBreakdown rows={visibleRows} generalPerAccount={perAccount} />
        </>
      )}
    </div>
  )
}
