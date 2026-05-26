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
// Accounts that share general costs (OF Main + Fansly, NOT OF 2nd)
const COST_SHARING_ACCOUNTS = ['OnlyFans Main', 'Fansly']
const NUM_SHARING_ACCOUNTS = COST_SHARING_ACCOUNTS.length

const MODELS = ['Lily', 'Emily', 'Sabrina', 'Julia', 'Yasmin', 'Mia', 'Olivia', 'Rosa', 'Luna']

const FREQUENCIES = [
  { value: 'monthly', label: 'Monthly' },
  { value: 'annual',  label: 'Annual' },
  { value: 'weekly',  label: 'Weekly' },
]

// ── Types ──────────────────────────────────────────────────────────────────────
interface CostRow {
  id: string
  name: string
  amount: number
  cost_type: 'general' | 'model'
  model_name: string | null
  frequency: 'monthly' | 'annual' | 'weekly'
  notes: string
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

// ── Inline-edit cell ──────────────────────────────────────────────────────────
function EditableCell({
  value,
  onChange,
  type = 'text',
  prefix,
  align = 'left',
  placeholder,
}: {
  value: string | number
  onChange: (v: string) => void
  type?: 'text' | 'number'
  prefix?: string
  align?: 'left' | 'right' | 'center'
  placeholder?: string
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(String(value))

  useEffect(() => { setDraft(String(value)) }, [value])

  if (!editing) {
    return (
      <div
        onClick={() => setEditing(true)}
        style={{
          padding: '6px 8px',
          borderRadius: 6,
          cursor: 'text',
          minWidth: 60,
          textAlign: align,
          color: '#e0e0e0',
          fontSize: 13,
          whiteSpace: 'nowrap',
          transition: 'background 0.1s',
        }}
        onMouseEnter={e => (e.currentTarget.style.background = '#1e1e1e')}
        onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
      >
        {prefix && <span style={{ color: GREEN, marginRight: 1 }}>{prefix}</span>}
        {type === 'number' ? Number(value).toFixed(2) : (value || <span style={{ color: MUTED }}>{placeholder ?? '—'}</span>)}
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
      onKeyDown={e => { if (e.key === 'Enter') { setEditing(false); onChange(draft) } if (e.key === 'Escape') { setEditing(false); setDraft(String(value)) } }}
      style={{
        background: '#1e1e1e',
        border: '1px solid ' + ORANGE,
        borderRadius: 6,
        color: '#fff',
        fontSize: 13,
        padding: '5px 8px',
        width: type === 'number' ? 100 : '100%',
        outline: 'none',
        textAlign: align,
      }}
    />
  )
}

// ── Select cell ───────────────────────────────────────────────────────────────
function SelectCell<T extends string>({
  value,
  options,
  onChange,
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
        background: '#1a1a1a',
        border: '1px solid ' + BORDER,
        borderRadius: 6,
        color: '#ccc',
        fontSize: 12,
        padding: '5px 8px',
        cursor: 'pointer',
        outline: 'none',
      }}
    >
      {options.map(o => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </select>
  )
}

// ── Badge ──────────────────────────────────────────────────────────────────────
function Badge({ children, color }: { children: React.ReactNode; color: string }) {
  return (
    <span style={{
      display: 'inline-flex',
      alignItems: 'center',
      padding: '2px 8px',
      borderRadius: 999,
      fontSize: 11,
      fontWeight: 600,
      background: color + '22',
      color,
      border: '1px solid ' + color + '44',
      whiteSpace: 'nowrap',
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
      }),
    })
    const json = await res.json()
    setSaving(false)
    if (json.error) { setErr(json.error); return }
    setName(''); setAmount(''); setCostType('general'); setModelName(MODELS[0]); setFrequency('monthly'); setNotes('')
    onAdd()
  }

  return (
    <div style={{
      background: CARD,
      border: '1px solid ' + BORDER,
      borderRadius: 12,
      padding: '20px 24px',
      marginBottom: 28,
    }}>
      <h3 style={{ color: '#fff', fontSize: 14, fontWeight: 600, margin: '0 0 16px' }}>Add New Cost</h3>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr auto auto auto 1fr auto', gap: 10, alignItems: 'end' }}>
        {/* Name */}
        <div>
          <label style={{ display: 'block', color: MUTED, fontSize: 11, fontWeight: 600, marginBottom: 5, textTransform: 'uppercase', letterSpacing: 0.8 }}>Cost Name</label>
          <input
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="e.g. Software subscription"
            style={{
              background: '#1a1a1a', border: '1px solid ' + BORDER, borderRadius: 8,
              color: '#fff', fontSize: 13, padding: '9px 12px', width: '100%', outline: 'none',
              boxSizing: 'border-box',
            }}
          />
        </div>

        {/* Amount */}
        <div>
          <label style={{ display: 'block', color: MUTED, fontSize: 11, fontWeight: 600, marginBottom: 5, textTransform: 'uppercase', letterSpacing: 0.8 }}>Amount</label>
          <div style={{ position: 'relative' }}>
            <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: GREEN, fontWeight: 700, fontSize: 13 }}>$</span>
            <input
              type="number"
              value={amount}
              onChange={e => setAmount(e.target.value)}
              placeholder="0.00"
              min="0"
              step="0.01"
              style={{
                background: '#1a1a1a', border: '1px solid ' + BORDER, borderRadius: 8,
                color: '#fff', fontSize: 13, padding: '9px 12px 9px 24px', width: 120, outline: 'none',
              }}
            />
          </div>
        </div>

        {/* Frequency */}
        <div>
          <label style={{ display: 'block', color: MUTED, fontSize: 11, fontWeight: 600, marginBottom: 5, textTransform: 'uppercase', letterSpacing: 0.8 }}>Frequency</label>
          <select
            value={frequency}
            onChange={e => setFrequency(e.target.value as typeof frequency)}
            style={{
              background: '#1a1a1a', border: '1px solid ' + BORDER, borderRadius: 8,
              color: '#ccc', fontSize: 13, padding: '9px 12px', cursor: 'pointer', outline: 'none',
            }}
          >
            {FREQUENCIES.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}
          </select>
        </div>

        {/* Cost Type */}
        <div>
          <label style={{ display: 'block', color: MUTED, fontSize: 11, fontWeight: 600, marginBottom: 5, textTransform: 'uppercase', letterSpacing: 0.8 }}>Type</label>
          <select
            value={costType}
            onChange={e => setCostType(e.target.value as 'general' | 'model')}
            style={{
              background: '#1a1a1a', border: '1px solid ' + BORDER, borderRadius: 8,
              color: '#ccc', fontSize: 13, padding: '9px 12px', cursor: 'pointer', outline: 'none',
            }}
          >
            <option value="general">General Cost</option>
            <option value="model">Model Cost</option>
          </select>
        </div>

        {/* Model selector — only when type = model */}
        {costType === 'model' ? (
          <div>
            <label style={{ display: 'block', color: MUTED, fontSize: 11, fontWeight: 600, marginBottom: 5, textTransform: 'uppercase', letterSpacing: 0.8 }}>Model</label>
            <select
              value={modelName}
              onChange={e => setModelName(e.target.value)}
              style={{
                background: '#1a1a1a', border: '1px solid ' + BORDER, borderRadius: 8,
                color: '#ccc', fontSize: 13, padding: '9px 12px', cursor: 'pointer', outline: 'none',
              }}
            >
              {MODELS.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
        ) : (
          <div>
            <label style={{ display: 'block', color: MUTED, fontSize: 11, fontWeight: 600, marginBottom: 5, textTransform: 'uppercase', letterSpacing: 0.8 }}>Notes</label>
            <input
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Optional note"
              style={{
                background: '#1a1a1a', border: '1px solid ' + BORDER, borderRadius: 8,
                color: '#fff', fontSize: 13, padding: '9px 12px', width: '100%', outline: 'none',
                boxSizing: 'border-box',
              }}
            />
          </div>
        )}

        {/* Add button */}
        <div style={{ display: 'flex', alignItems: 'flex-end' }}>
          <button
            onClick={handleAdd}
            disabled={saving}
            style={{
              background: ORANGE, color: '#fff', border: 'none', borderRadius: 8,
              padding: '9px 18px', fontSize: 13, fontWeight: 600, cursor: saving ? 'not-allowed' : 'pointer',
              opacity: saving ? 0.7 : 1, whiteSpace: 'nowrap',
            }}
          >
            {saving ? 'Adding…' : '+ Add Cost'}
          </button>
        </div>
      </div>

      {/* Notes row when model type */}
      {costType === 'model' && (
        <div style={{ marginTop: 10 }}>
          <label style={{ display: 'block', color: MUTED, fontSize: 11, fontWeight: 600, marginBottom: 5, textTransform: 'uppercase', letterSpacing: 0.8 }}>Notes (optional)</label>
          <input
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="Optional note"
            style={{
              background: '#1a1a1a', border: '1px solid ' + BORDER, borderRadius: 8,
              color: '#fff', fontSize: 13, padding: '9px 12px', width: '100%', outline: 'none',
              boxSizing: 'border-box',
            }}
          />
        </div>
      )}

      {err && <p style={{ color: RED, fontSize: 12, margin: '10px 0 0' }}>{err}</p>}
    </div>
  )
}

// ── Cost Table ─────────────────────────────────────────────────────────────────
function CostTable({
  rows,
  onUpdate,
  onDelete,
  type,
}: {
  rows: CostRow[]
  onUpdate: (id: string, patch: Partial<CostRow>) => void
  onDelete: (id: string) => void
  type: 'general' | 'model'
}) {
  if (rows.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '32px 0', color: MUTED, fontSize: 13 }}>
        No {type === 'general' ? 'general' : 'model-specific'} costs yet — add one above.
      </div>
    )
  }

  const colStyle = (w?: number | string, align: 'left' | 'right' | 'center' = 'left'): React.CSSProperties => ({
    padding: '10px 14px',
    textAlign: align,
    ...(w ? { width: w } : {}),
  })

  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
        <colgroup>
          <col style={{ width: type === 'model' ? '22%' : '28%' }} />
          {type === 'model' && <col style={{ width: '12%' }} />}
          <col style={{ width: '11%' }} />
          <col style={{ width: '11%' }} />
          <col style={{ width: '11%' }} />
          <col style={{ width: type === 'model' ? '20%' : '26%' }} />
          <col style={{ width: '8%' }} />
          <col style={{ width: '7%' }} />
        </colgroup>
        <thead>
          <tr style={{ borderBottom: '1px solid ' + BORDER }}>
            <th style={{ ...colStyle(), color: MUTED, fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8 }}>Name</th>
            {type === 'model' && <th style={{ ...colStyle(undefined, 'left'), color: MUTED, fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8 }}>Model</th>}
            <th style={{ ...colStyle(undefined, 'right'), color: MUTED, fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8 }}>Amount</th>
            <th style={{ ...colStyle(undefined, 'center'), color: MUTED, fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8 }}>Freq.</th>
            <th style={{ ...colStyle(undefined, 'right'), color: MUTED, fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8 }}>/Month</th>
            <th style={{ ...colStyle(), color: MUTED, fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8 }}>Notes</th>
            <th style={{ ...colStyle(undefined, 'center'), color: MUTED, fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8 }}>Active</th>
            <th style={{ ...colStyle(undefined, 'center'), color: MUTED, fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8 }}></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => {
            const monthly = toMonthly(row.amount, row.frequency)
            return (
              <tr
                key={row.id}
                style={{
                  borderBottom: '1px solid ' + BORDER,
                  background: i % 2 === 0 ? 'transparent' : CARD2,
                  opacity: row.active ? 1 : 0.45,
                }}
              >
                {/* Name */}
                <td style={colStyle()}>
                  <EditableCell
                    value={row.name}
                    onChange={v => onUpdate(row.id, { name: v })}
                    placeholder="Cost name"
                  />
                </td>

                {/* Model (model-type only) */}
                {type === 'model' && (
                  <td style={colStyle()}>
                    <SelectCell
                      value={(row.model_name ?? MODELS[0]) as string & typeof MODELS[0]}
                      options={MODELS.map(m => ({ value: m, label: m }))}
                      onChange={v => onUpdate(row.id, { model_name: v })}
                    />
                  </td>
                )}

                {/* Amount */}
                <td style={colStyle(undefined, 'right')}>
                  <EditableCell
                    value={row.amount}
                    type="number"
                    prefix="$"
                    align="right"
                    onChange={v => onUpdate(row.id, { amount: parseFloat(v) || 0 })}
                  />
                </td>

                {/* Frequency */}
                <td style={{ ...colStyle(undefined, 'center') }}>
                  <SelectCell
                    value={row.frequency}
                    options={FREQUENCIES as { value: CostRow['frequency']; label: string }[]}
                    onChange={v => onUpdate(row.id, { frequency: v })}
                  />
                </td>

                {/* /Month */}
                <td style={{ ...colStyle(undefined, 'right'), color: GREEN, fontWeight: 600, fontSize: 13 }}>
                  {fmt(monthly)}
                </td>

                {/* Notes */}
                <td style={colStyle()}>
                  <EditableCell
                    value={row.notes}
                    onChange={v => onUpdate(row.id, { notes: v })}
                    placeholder="Add a note…"
                  />
                </td>

                {/* Active toggle */}
                <td style={{ ...colStyle(undefined, 'center') }}>
                  <button
                    onClick={() => onUpdate(row.id, { active: !row.active })}
                    style={{
                      background: row.active ? GREEN + '22' : '#333',
                      border: '1px solid ' + (row.active ? GREEN : BORDER),
                      borderRadius: 6,
                      color: row.active ? GREEN : MUTED,
                      fontSize: 11,
                      fontWeight: 600,
                      padding: '3px 8px',
                      cursor: 'pointer',
                    }}
                  >
                    {row.active ? 'On' : 'Off'}
                  </button>
                </td>

                {/* Delete */}
                <td style={{ ...colStyle(undefined, 'center') }}>
                  <button
                    onClick={() => onDelete(row.id)}
                    title="Delete"
                    style={{
                      background: 'none',
                      border: 'none',
                      color: MUTED,
                      cursor: 'pointer',
                      padding: '4px 6px',
                      borderRadius: 6,
                      fontSize: 16,
                      lineHeight: 1,
                      transition: 'color 0.15s',
                    }}
                    onMouseEnter={e => (e.currentTarget.style.color = RED)}
                    onMouseLeave={e => (e.currentTarget.style.color = MUTED)}
                  >
                    ×
                  </button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

// ── Summary Cards ──────────────────────────────────────────────────────────────
function SummaryCards({
  generalMonthly,
  modelMonthly,
  perAccount,
}: {
  generalMonthly: number
  modelMonthly: number
  perAccount: number
}) {
  const total = generalMonthly + modelMonthly
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14, marginBottom: 32 }}>
      {[
        { label: 'Total Monthly Costs', value: fmt(total), color: RED, sub: 'All active costs' },
        { label: 'General Costs / Month', value: fmt(generalMonthly), color: ORANGE, sub: `÷ ${NUM_SHARING_ACCOUNTS} accounts` },
        { label: 'Per Account', value: fmt(perAccount), color: '#8B5CF6', sub: COST_SHARING_ACCOUNTS.join(' + ') },
        { label: 'Model-Specific / Month', value: fmt(modelMonthly), color: '#06B6D4', sub: 'Direct model expenses' },
      ].map(c => (
        <div key={c.label} style={{
          background: CARD,
          border: '1px solid ' + BORDER,
          borderRadius: 12,
          padding: '18px 20px',
        }}>
          <div style={{ color: MUTED, fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 6 }}>{c.label}</div>
          <div style={{ color: c.color, fontSize: 24, fontWeight: 700, marginBottom: 4 }}>{c.value}</div>
          <div style={{ color: MUTED, fontSize: 11 }}>{c.sub}</div>
        </div>
      ))}
    </div>
  )
}

// ── Per-Model Cost Breakdown ───────────────────────────────────────────────────
function ModelCostBreakdown({
  rows,
  generalPerAccount,
}: {
  rows: CostRow[]
  generalPerAccount: number
}) {
  const activeModelRows = rows.filter(r => r.active && r.cost_type === 'model' && r.model_name)

  if (activeModelRows.length === 0 && generalPerAccount === 0) return null

  // Group by model
  const byModel: Record<string, { rows: CostRow[]; total: number }> = {}
  for (const m of MODELS) byModel[m] = { rows: [], total: 0 }
  for (const r of activeModelRows) {
    const m = r.model_name!
    if (!byModel[m]) byModel[m] = { rows: [], total: 0 }
    byModel[m].rows.push(r)
    byModel[m].total += toMonthly(r.amount, r.frequency)
  }

  return (
    <div style={{
      background: CARD,
      border: '1px solid ' + BORDER,
      borderRadius: 12,
      overflow: 'hidden',
      marginTop: 24,
    }}>
      <div style={{ padding: '16px 20px', borderBottom: '1px solid ' + BORDER, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h3 style={{ color: '#fff', fontSize: 14, fontWeight: 700, margin: 0 }}>Per-Model Cost Summary</h3>
          <p style={{ color: MUTED, fontSize: 12, margin: '4px 0 0' }}>
            General cost per account ({fmt(generalPerAccount)}/mo) is added to every model
          </p>
        </div>
      </div>

      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid ' + BORDER }}>
              <th style={{ padding: '10px 20px', textAlign: 'left', color: MUTED, fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8 }}>Model</th>
              <th style={{ padding: '10px 14px', textAlign: 'right', color: MUTED, fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8 }}>General Share</th>
              <th style={{ padding: '10px 14px', textAlign: 'right', color: MUTED, fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8 }}>Model-Specific</th>
              <th style={{ padding: '10px 14px', textAlign: 'right', color: MUTED, fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8 }}>Total / Month</th>
              <th style={{ padding: '10px 14px', textAlign: 'left', color: MUTED, fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8 }}>Breakdown</th>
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
                  <td style={{ padding: '10px 14px', textAlign: 'right', color: ORANGE, fontSize: 13 }}>{fmt(generalPerAccount)}</td>
                  <td style={{ padding: '10px 14px', textAlign: 'right', color: '#06B6D4', fontSize: 13 }}>{fmt(modelSpecific)}</td>
                  <td style={{ padding: '10px 14px', textAlign: 'right', color: RED, fontSize: 14, fontWeight: 700 }}>{fmt(totalForModel)}</td>
                  <td style={{ padding: '10px 14px' }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                      {data.rows.map(r => (
                        <Badge key={r.id} color="#06B6D4">
                          {r.name}: {fmt(toMonthly(r.amount, r.frequency))}
                        </Badge>
                      ))}
                      {data.rows.length === 0 && (
                        <span style={{ color: MUTED, fontSize: 12 }}>General only</span>
                      )}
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
  const [rows, setRows] = useState<CostRow[]>([])
  const [loading, setLoading] = useState(true)

  const loadData = useCallback(async () => {
    const res = await fetch('/api/running-costs')
    const json = await res.json()
    if (!json.error) setRows(json)
    setLoading(false)
  }, [])

  useEffect(() => { loadData() }, [loadData, refreshKey])

  async function handleUpdate(id: string, patch: Partial<CostRow>) {
    // Optimistic update
    setRows(prev => prev.map(r => r.id === id ? { ...r, ...patch } : r))

    await fetch(`/api/running-costs/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    })
    // Re-fetch to ensure consistency
    loadData()
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this cost?')) return
    setRows(prev => prev.filter(r => r.id !== id))
    await fetch(`/api/running-costs/${id}`, { method: 'DELETE' })
    loadData()
  }

  // ── Calculations ─────────────────────────────────────────────────────────
  const activeRows        = rows.filter(r => r.active)
  const generalRows       = rows.filter(r => r.cost_type === 'general')
  const modelRows         = rows.filter(r => r.cost_type === 'model')
  const activeGeneral     = activeRows.filter(r => r.cost_type === 'general')
  const activeModelCosts  = activeRows.filter(r => r.cost_type === 'model')

  const generalMonthly    = activeGeneral.reduce((s, r) => s + toMonthly(r.amount, r.frequency), 0)
  const modelMonthly      = activeModelCosts.reduce((s, r) => s + toMonthly(r.amount, r.frequency), 0)
  const perAccount        = generalMonthly / NUM_SHARING_ACCOUNTS

  return (
    <div style={{ background: BG, minHeight: '100vh', color: '#fff', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      {/* Header */}
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontSize: 24, fontWeight: 800, color: '#fff', margin: '0 0 6px' }}>Running Costs</h1>
        <p style={{ color: MUTED, fontSize: 14, margin: 0 }}>
          Track all business expenses. General costs are split equally across {COST_SHARING_ACCOUNTS.join(' + ')}.
          Model costs are attributed directly.
        </p>
      </div>

      {/* Summary */}
      <SummaryCards
        generalMonthly={generalMonthly}
        modelMonthly={modelMonthly}
        perAccount={perAccount}
      />

      {/* Add form */}
      <AddCostForm onAdd={loadData} />

      {loading ? (
        <div style={{ textAlign: 'center', padding: 60, color: MUTED }}>Loading costs…</div>
      ) : (
        <>
          {/* General Costs Table */}
          <div style={{
            background: CARD,
            border: '1px solid ' + BORDER,
            borderRadius: 12,
            overflow: 'hidden',
            marginBottom: 24,
          }}>
            <div style={{
              padding: '16px 20px',
              borderBottom: '1px solid ' + BORDER,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}>
              <div>
                <h2 style={{ color: '#fff', fontSize: 15, fontWeight: 700, margin: 0 }}>
                  General Running Costs
                </h2>
                <p style={{ color: MUTED, fontSize: 12, margin: '4px 0 0' }}>
                  Divided equally across {COST_SHARING_ACCOUNTS.join(' and ')} ({NUM_SHARING_ACCOUNTS} accounts)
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
              rows={generalRows}
              onUpdate={handleUpdate}
              onDelete={handleDelete}
              type="general"
            />
          </div>

          {/* Model-Specific Costs Table */}
          <div style={{
            background: CARD,
            border: '1px solid ' + BORDER,
            borderRadius: 12,
            overflow: 'hidden',
            marginBottom: 24,
          }}>
            <div style={{
              padding: '16px 20px',
              borderBottom: '1px solid ' + BORDER,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}>
              <div>
                <h2 style={{ color: '#fff', fontSize: 15, fontWeight: 700, margin: 0 }}>
                  Model-Specific Costs
                </h2>
                <p style={{ color: MUTED, fontSize: 12, margin: '4px 0 0' }}>
                  Attributed directly to individual model expenses
                </p>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ color: MUTED, fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8 }}>Total / Month</div>
                <div style={{ color: '#06B6D4', fontSize: 18, fontWeight: 700 }}>{fmt(modelMonthly)}</div>
              </div>
            </div>

            <CostTable
              rows={modelRows}
              onUpdate={handleUpdate}
              onDelete={handleDelete}
              type="model"
            />
          </div>

          {/* Per-model breakdown */}
          <ModelCostBreakdown
            rows={activeRows}
            generalPerAccount={perAccount}
          />
        </>
      )}
    </div>
  )
}
