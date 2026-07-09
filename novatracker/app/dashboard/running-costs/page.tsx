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
const SHARING_PLATFORMS = ['onlyfans_1st', 'fansly_1st'] // OF 2nd/3rd excluded
const MODELS = ['Lily', 'Emily', 'Sabrina', 'Julia', 'Yasmin', 'Mia', 'Olivia', 'Rosa', 'Luna', 'Rina', 'Yasmin Shami', 'Madison', 'Rose', 'Ami', 'Amira', 'Rosie']
// Tag system
const TAG_OPTIONS = [
  { value: 'fixed',   label: 'Fixed',   color: '#22C55E' },
  { value: 'one-off', label: 'One-Off', color: '#3B82F6' },
  { value: 'model',   label: 'Model',   color: '#EC4899' },
] as const

const TAG_ROW_BG: Record<string, string> = {
  fixed:    'rgba(34,197,94,0.05)',
  'one-off':'rgba(59,130,246,0.05)',
  model:    'rgba(236,72,153,0.05)',
}
// Platform options for model-specific costs
const PLATFORM_OPTIONS = [
  { value: 'both',     label: 'Both',     color: '#8B5CF6' },
  { value: 'onlyfans', label: 'OnlyFans', color: '#00AFF0' },
  { value: 'fansly',   label: 'Fansly',   color: '#6366F1' },
] as const
// Maps revenue-data platform keys → display info
const PLATFORM_KEY_DISPLAY: Record<string, { label: string; color: string }> = {
  onlyfans_1st: { label: 'OnlyFans 1st', color: '#00AFF0' },
  fansly_1st:   { label: 'Fansly 1st',   color: '#6366F1' },
}

const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December']

// ── Types ──────────────────────────────────────────────────────────────────────
interface CostRow {
  id: string
  name: string
  amount: number
  cost_type: 'general' | 'model'
  model_name: string | null
  frequency: 'monthly' | 'annual' | 'weekly'
  tag: 'fixed' | 'one-off' | 'model' | null
  notes: string
  cost_date: string | null   // YYYY-MM-DD
  active: boolean
  account_platform: string | null  // 'onlyfans' | 'fansly' | 'both' | null (null = both)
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

function firstDayOfMonth(year: number, month: number): Date {
  return new Date(year, month, 1, 0, 0, 0)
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
function AddCostForm({ onAdd, defaultDate }: { onAdd: () => void; defaultDate?: string }) {
  const [name, setName]           = useState('')
  const [amount, setAmount]       = useState('')
  const [tag, setTag]             = useState<'fixed' | 'one-off' | 'model'>('fixed')
  const [modelName, setModelName]             = useState(MODELS[0])
  const [accountPlatform, setAccountPlatform] = useState<'both' | 'onlyfans' | 'fansly'>('both')
  const [notes, setNotes]                     = useState('')
  const [costDate, setCostDate]   = useState(defaultDate ?? todayStr())
  const [saving, setSaving]       = useState(false)
  const [err, setErr]             = useState('')

  async function handleAdd() {
    if (!name.trim() || !amount) { setErr('Name and amount are required'); return }
    setSaving(true); setErr('')
    const res = await fetch('/api/running-costs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name:             name.trim(),
        amount:           parseFloat(amount),
        cost_type:        tag === 'model' ? 'model' : 'general',
        model_name:       tag === 'model' ? modelName : null,
        account_platform: tag === 'model' ? accountPlatform : null,
        frequency:        'monthly',
        notes:            notes.trim(),
        cost_date:        costDate || todayStr(),
        tag,
      }),
    })
    const json = await res.json()
    setSaving(false)
    if (json.error) { setErr(json.error); return }
    setName(''); setAmount(''); setTag('fixed'); setModelName(MODELS[0])
    setAccountPlatform('both'); setNotes(''); setCostDate(defaultDate ?? todayStr())
    onAdd()
  }

  const tagCfg = TAG_OPTIONS.find(t => t.value === tag) ?? TAG_OPTIONS[0]

  return (
    <div style={{ background: CARD, border: '1px solid ' + BORDER, borderRadius: 12, padding: '20px 24px', marginBottom: 28 }}>
      <h3 style={{ color: '#fff', fontSize: 14, fontWeight: 600, margin: '0 0 16px' }}>Add New Cost</h3>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 110px 120px 140px 1fr auto', gap: 10, alignItems: 'end' }}>

        {/* Name */}
        <div>
          <label style={labelStyle}>Cost Name</label>
          <input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. SpooferBot" style={inputStyle} />
        </div>

        {/* Amount */}
        <div>
          <label style={labelStyle}>Amount</label>
          <div style={{ position: 'relative' }}>
            <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: GREEN, fontWeight: 700, fontSize: 13 }}>$</span>
            <input type="number" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" min="0" step="0.01"
              style={{ ...inputStyle, paddingLeft: 24, width: '100%', boxSizing: 'border-box' }} />
          </div>
        </div>

        {/* Date */}
        <div>
          <label style={labelStyle}>Date</label>
          <input type="date" value={costDate} onChange={e => setCostDate(e.target.value)} style={inputStyle} />
        </div>

        {/* Tag */}
        <div>
          <label style={labelStyle}>Tag</label>
          <select value={tag} onChange={e => setTag(e.target.value as typeof tag)}
            style={{ ...selectStyle, color: tagCfg.color, borderColor: tagCfg.color + '66' }}>
            {TAG_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>

        {/* Model selector (tag=model) or Notes */}
        <div>
          {tag === 'model' ? (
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
          <button onClick={handleAdd} disabled={saving}
            style={{ background: ORANGE, color: '#fff', border: 'none', borderRadius: 8, padding: '9px 18px', fontSize: 13, fontWeight: 600, cursor: saving ? 'not-allowed' : 'pointer', opacity: saving ? 0.7 : 1, whiteSpace: 'nowrap' }}>
            {saving ? 'Adding…' : '+ Add'}
          </button>
        </div>
      </div>

      {/* Account + Notes row when tag=model */}
      {tag === 'model' && (() => {
        const pfCfg = PLATFORM_OPTIONS.find(p => p.value === accountPlatform) ?? PLATFORM_OPTIONS[0]
        return (
          <div style={{ marginTop: 10, display: 'grid', gridTemplateColumns: '180px 1fr', gap: 10 }}>
            <div>
              <label style={labelStyle}>Account</label>
              <select
                value={accountPlatform}
                onChange={e => setAccountPlatform(e.target.value as typeof accountPlatform)}
                style={{ ...selectStyle, color: pfCfg.color, borderColor: pfCfg.color + '66' }}
              >
                <option value="both">Both (OF + Fansly)</option>
                <option value="onlyfans">OnlyFans only</option>
                <option value="fansly">Fansly only</option>
              </select>
            </div>
            <div>
              <label style={labelStyle}>Notes (optional)</label>
              <input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Optional note" style={{ ...inputStyle, width: '100%', boxSizing: 'border-box' }} />
            </div>
          </div>
        )
      })()}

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

  const cp: React.CSSProperties = { padding: '10px 14px' }

  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr style={{ borderBottom: '1px solid ' + BORDER }}>
            <th style={{ ...cp, textAlign: 'left',   ...hd }}>Name</th>
            {type === 'model' && <th style={{ ...cp, textAlign: 'left',   ...hd }}>Model</th>}
            {type === 'model' && <th style={{ ...cp, textAlign: 'center', ...hd }}>Account</th>}
            <th style={{ ...cp, textAlign: 'center', ...hd }}>Date</th>
            <th style={{ ...cp, textAlign: 'center', ...hd }}>Tag</th>
            <th style={{ ...cp, textAlign: 'right',  ...hd }}>Amount</th>
            <th style={{ ...cp, textAlign: 'left',   ...hd }}>Notes</th>
            <th style={{ ...cp, textAlign: 'center', ...hd }}>Active</th>
            <th style={{ ...cp, textAlign: 'center', ...hd }}></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const tag = row.tag ?? (type === 'model' ? 'model' : 'fixed')
            const tagCfg = TAG_OPTIONS.find(t => t.value === tag) ?? TAG_OPTIONS[0]
            const rowBg  = TAG_ROW_BG[tag] ?? 'transparent'
            const ap     = (row.account_platform ?? 'both') as 'both' | 'onlyfans' | 'fansly'
            const pfCfg  = PLATFORM_OPTIONS.find(p => p.value === ap) ?? PLATFORM_OPTIONS[0]

            return (
              <tr key={row.id} style={{
                borderBottom: '1px solid ' + BORDER,
                background: rowBg,
                opacity: row.active ? 1 : 0.45,
              }}>
                {/* Name */}
                <td style={cp}>
                  <EditableCell value={row.name} onChange={v => onUpdate(row.id, { name: v })} placeholder="Cost name" />
                </td>

                {/* Model selector (model table only) */}
                {type === 'model' && (
                  <td style={cp}>
                    <SelectCell
                      value={(row.model_name ?? MODELS[0]) as string & typeof MODELS[0]}
                      options={MODELS.map(m => ({ value: m, label: m }))}
                      onChange={v => onUpdate(row.id, { model_name: v })}
                    />
                  </td>
                )}

                {/* Account platform (model table only) */}
                {type === 'model' && (
                  <td style={{ ...cp, textAlign: 'center' }}>
                    <select
                      value={ap}
                      onChange={e => onUpdate(row.id, { account_platform: e.target.value })}
                      style={{
                        background: pfCfg.color + '22', border: '1px solid ' + pfCfg.color + '55',
                        borderRadius: 6, color: pfCfg.color, fontSize: 11, fontWeight: 700,
                        padding: '3px 8px', cursor: 'pointer', outline: 'none',
                      }}
                    >
                      <option value="both">Both</option>
                      <option value="onlyfans">OnlyFans</option>
                      <option value="fansly">Fansly</option>
                    </select>
                  </td>
                )}

                {/* Date */}
                <td style={{ ...cp, textAlign: 'center' }}>
                  <EditableCell
                    value={row.cost_date ?? todayStr()}
                    type="date" align="center"
                    onChange={v => onUpdate(row.id, { cost_date: v })}
                  />
                </td>

                {/* Tag selector */}
                <td style={{ ...cp, textAlign: 'center' }}>
                  <select
                    value={tag}
                    onChange={e => {
                      const newTag = e.target.value as 'fixed' | 'one-off' | 'model'
                      const newCostType = newTag === 'model' ? 'model' : 'general'
                      // Only include cost_type in the patch when it actually changes —
                      // handleUpdate uses 'cost_type' in patch to decide whether to reload.
                      // Sending it for Fixed→One-Off (where it stays 'general') would
                      // trigger a loadData() that races with the tag save and reverts it.
                      const patch: Partial<CostRow> = { tag: newTag }
                      if (newCostType !== row.cost_type) {
                        patch.cost_type = newCostType
                        patch.model_name = newTag === 'model' ? (row.model_name ?? MODELS[0]) : null
                      }
                      onUpdate(row.id, patch)
                    }}
                    style={{
                      background: tagCfg.color + '22', border: '1px solid ' + tagCfg.color + '55',
                      borderRadius: 6, color: tagCfg.color, fontSize: 11, fontWeight: 700,
                      padding: '3px 8px', cursor: 'pointer', outline: 'none',
                    }}
                  >
                    <option value="fixed">Fixed</option>
                    <option value="one-off">One-Off</option>
                    <option value="model">Model</option>
                  </select>
                </td>

                {/* Amount */}
                <td style={{ ...cp, textAlign: 'right' }}>
                  <EditableCell
                    value={row.amount} type="number" prefix="$" align="right"
                    onChange={v => onUpdate(row.id, { amount: parseFloat(v) || 0 })}
                  />
                </td>

                {/* Notes */}
                <td style={cp}>
                  <EditableCell value={row.notes} onChange={v => onUpdate(row.id, { notes: v })} placeholder="Add a note…" />
                </td>

                {/* Active */}
                <td style={{ ...cp, textAlign: 'center' }}>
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
                <td style={{ ...cp, textAlign: 'center' }}>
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

// ── Per-Account Cost Breakdown ────────────────────────────────────────────────
function ModelCostBreakdown({
  rows,
  generalPerAccount,
  modelPlatforms,
}: {
  rows: CostRow[]
  generalPerAccount: number
  modelPlatforms: Record<string, string[]>
}) {
  const activeModelRows = rows.filter(r => r.active && r.cost_type === 'model' && r.model_name)
  if (activeModelRows.length === 0 && generalPerAccount === 0) return null

  // Build per-account rows: each (model, platformKey) pair
  type AccountRow = {
    model: string
    platformKey: string
    label: string
    color: string
    generalShare: number
    modelCosts: number
    total: number
    breakdown: Array<{ name: string; amount: number }>
  }

  const accountRows: AccountRow[] = []

  for (const model of MODELS) {
    // Fall back to all SHARING_PLATFORMS if we have no revenue data for this model
    const platforms = (modelPlatforms[model] ?? []).length > 0
      ? modelPlatforms[model]
      : SHARING_PLATFORMS

    const modelCostRows = activeModelRows.filter(r => r.model_name === model)

    for (const platformKey of platforms) {
      const { label, color } = PLATFORM_KEY_DISPLAY[platformKey] ?? { label: platformKey, color: '#888' }
      let modelCostAmount = 0
      const breakdown: Array<{ name: string; amount: number }> = []

      for (const r of modelCostRows) {
        const ap = r.account_platform ?? 'both'
        const monthly = toMonthly(r.amount, r.frequency)

        if (ap === 'both') {
          // Split equally across all of this model's platforms
          const share = monthly / platforms.length
          modelCostAmount += share
          breakdown.push({ name: r.name, amount: share })
        } else if (
          (ap === 'onlyfans' && platformKey === 'onlyfans_1st') ||
          ap === platformKey
        ) {
          modelCostAmount += monthly
          breakdown.push({ name: r.name, amount: monthly })
        }
        // else: not attributed to this platform slot
      }

      accountRows.push({
        model, platformKey, label, color,
        generalShare: generalPerAccount,
        modelCosts: modelCostAmount,
        total: generalPerAccount + modelCostAmount,
        breakdown,
      })
    }
  }

  return (
    <div style={{ background: CARD, border: '1px solid ' + BORDER, borderRadius: 12, overflow: 'hidden', marginTop: 24 }}>
      <div style={{ padding: '16px 20px', borderBottom: '1px solid ' + BORDER }}>
        <h3 style={{ color: '#fff', fontSize: 14, fontWeight: 700, margin: 0 }}>Per-Account Cost Breakdown</h3>
        <p style={{ color: MUTED, fontSize: 12, margin: '4px 0 0' }}>
          {accountRows.length} accounts · General share ({fmt(generalPerAccount)}/mo) applied to each · Model costs split by platform tag
        </p>
      </div>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid ' + BORDER }}>
              {[
                { h: 'Model',          align: 'left'  },
                { h: 'Platform',       align: 'left'  },
                { h: 'General Share',  align: 'right' },
                { h: 'Model-Specific', align: 'right' },
                { h: 'Total / Month',  align: 'right' },
                { h: 'Breakdown',      align: 'left'  },
              ].map(({ h, align }) => (
                <th key={h} style={{
                  padding: '10px 20px', textAlign: align as 'left' | 'right',
                  color: MUTED, fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8,
                }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {accountRows.map((row, i) => {
              const isFirstForModel = i === 0 || accountRows[i - 1].model !== row.model
              const modelIdx        = MODELS.indexOf(row.model)
              const rowBg           = modelIdx % 2 === 0 ? 'transparent' : CARD2

              return (
                <tr
                  key={`${row.model}-${row.platformKey}`}
                  style={{
                    borderBottom: '1px solid ' + BORDER,
                    borderTop: isFirstForModel && i > 0 ? '1px solid #2a2a2a' : undefined,
                    background: rowBg,
                  }}
                >
                  {/* Model name — only shown on first platform row for that model */}
                  <td style={{ padding: '10px 20px', color: '#fff', fontSize: 13, fontWeight: isFirstForModel ? 700 : 400, verticalAlign: 'middle' }}>
                    {isFirstForModel ? row.model : <span style={{ color: MUTED, fontSize: 11 }}>↳</span>}
                  </td>

                  {/* Platform badge */}
                  <td style={{ padding: '10px 20px', verticalAlign: 'middle' }}>
                    <Badge color={row.color}>{row.label}</Badge>
                  </td>

                  {/* General share */}
                  <td style={{ padding: '10px 20px', textAlign: 'right', color: ORANGE, fontSize: 13, verticalAlign: 'middle' }}>
                    {fmt(row.generalShare)}
                  </td>

                  {/* Model-specific */}
                  <td style={{ padding: '10px 20px', textAlign: 'right', color: '#06B6D4', fontSize: 13, verticalAlign: 'middle' }}>
                    {fmt(row.modelCosts)}
                  </td>

                  {/* Total */}
                  <td style={{ padding: '10px 20px', textAlign: 'right', color: RED, fontSize: 14, fontWeight: 700, verticalAlign: 'middle' }}>
                    {fmt(row.total)}
                  </td>

                  {/* Cost breakdown badges */}
                  <td style={{ padding: '10px 20px', verticalAlign: 'middle' }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                      {row.breakdown.map((c, ci) => (
                        <Badge key={ci} color="#06B6D4">{c.name}: {fmt(c.amount)}</Badge>
                      ))}
                      {row.breakdown.length === 0 && <span style={{ color: MUTED, fontSize: 12 }}>General only</span>}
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
  const [autoPopulating, setAutoPopulating]   = useState(false)
  const [modelPlatforms, setModelPlatforms]   = useState<Record<string, string[]>>({})

  const now = new Date()
  const [viewYear,  setViewYear]  = useState(now.getFullYear())
  const [viewMonth, setViewMonth] = useState(now.getMonth())
  const [viewMode,  setViewMode]  = useState<'month' | 'year'>('month')

  const isCurrentMonth = viewYear === now.getFullYear() && viewMonth === now.getMonth()
  const isCurrentYear  = viewYear === now.getFullYear()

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

    // Build modelPlatforms map: which SHARING_PLATFORMS each model has revenue data for
    const modelPlatformsMap: Record<string, string[]> = {}
    for (const [modelName, platforms] of Object.entries(revData)) {
      const active = SHARING_PLATFORMS.filter(p => p in (platforms as Record<string, unknown>))
      if (active.length > 0) {
        const matched = MODELS.find(m => m.toLowerCase() === modelName.toLowerCase())
        if (matched) modelPlatformsMap[matched] = active
      }
    }
    setModelPlatforms(modelPlatformsMap)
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
    // Only reload when cost_type changes (row needs to move between tables).
    // For simple field edits (name, amount, model_name, tag etc.) the
    // optimistic update is sufficient — calling loadData() here races with
    // a still-in-flight API call and would reset the UI back to stale data.
    if ('cost_type' in patch) loadData()
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this cost?')) return
    setRows(prev => prev.filter(r => r.id !== id))
    await fetch(`/api/running-costs/${id}`, { method: 'DELETE' })
    loadData()
  }

  // ── Filter rows for selected period (strict month or full year) ──────────
  const visibleRows = rows.filter(r => {
    const d = r.cost_date ? new Date(r.cost_date + 'T00:00:00') : new Date(r.created_at)
    if (viewMode === 'year') {
      return d >= new Date(viewYear, 0, 1, 0, 0, 0) && d <= new Date(viewYear, 11, 31, 23, 59, 59)
    }
    return d >= firstDayOfMonth(viewYear, viewMonth) && d <= lastDayOfMonth(viewYear, viewMonth)
  })

  const generalRows = visibleRows.filter(r => r.cost_type === 'general')
  const modelRows   = visibleRows.filter(r => r.cost_type === 'model')

  // ── Auto-populate: Fixed costs from previous month ─────────────────────────
  const prevMonth = viewMonth === 0 ? 11 : viewMonth - 1
  const prevYear  = viewMonth === 0 ? viewYear - 1 : viewYear
  const prevMonthFixed = rows.filter(r => {
    if ((r.tag ?? 'fixed') !== 'fixed' || r.cost_type !== 'general') return false
    const d = r.cost_date ? new Date(r.cost_date + 'T00:00:00') : new Date(r.created_at)
    return d >= firstDayOfMonth(prevYear, prevMonth) && d <= lastDayOfMonth(prevYear, prevMonth)
  })
  const currentFixedCount = generalRows.filter(r => (r.tag ?? 'fixed') === 'fixed').length
  const showAutoPopulate = viewMode === 'month' && currentFixedCount === 0 && prevMonthFixed.length > 0

  async function applyRecurringCosts() {
    setAutoPopulating(true)
    const dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-01`
    for (const cost of prevMonthFixed) {
      await fetch('/api/running-costs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: cost.name, amount: cost.amount,
          cost_type: cost.cost_type, model_name: cost.model_name,
          frequency: cost.frequency, notes: cost.notes,
          cost_date: dateStr, tag: 'fixed',
        }),
      })
    }
    setAutoPopulating(false)
    loadData()
  }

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

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {/* Month / Year toggle */}
          <div style={{ display: 'flex', border: '1px solid ' + BORDER, borderRadius: 8, overflow: 'hidden' }}>
            {(['month', 'year'] as const).map(m => (
              <button key={m} onClick={() => setViewMode(m)} style={{
                padding: '7px 16px', border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 700,
                background: viewMode === m ? ORANGE : 'transparent',
                color: viewMode === m ? '#fff' : MUTED,
              }}>
                {m === 'month' ? 'Month' : 'Year'}
              </button>
            ))}
          </div>

          {/* Month navigator (month mode) or year navigator (year mode) */}
          {viewMode === 'month' ? (
            <MonthNavigator year={viewYear} month={viewMonth} onChange={(y, m) => { setViewYear(y); setViewMonth(m) }} />
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <button onClick={() => setViewYear(y => y - 1)} style={{ background: '#1a1a1a', border: '1px solid ' + BORDER, borderRadius: 8, color: '#888', width: 34, height: 34, cursor: 'pointer', fontSize: 16, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>‹</button>
              <div style={{ textAlign: 'center', minWidth: 100 }}>
                <div style={{ color: '#fff', fontSize: 17, fontWeight: 800 }}>{viewYear}</div>
                {isCurrentYear && <div style={{ color: GREEN, fontSize: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8, marginTop: 2 }}>This Year</div>}
              </div>
              <button onClick={() => setViewYear(y => y + 1)} style={{ background: '#1a1a1a', border: '1px solid ' + BORDER, borderRadius: 8, color: '#888', width: 34, height: 34, cursor: 'pointer', fontSize: 16, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>›</button>
              {!isCurrentYear && <button onClick={() => setViewYear(now.getFullYear())} style={{ background: 'transparent', border: '1px solid ' + BORDER, borderRadius: 8, color: MUTED, fontSize: 11, fontWeight: 600, padding: '6px 12px', cursor: 'pointer' }}>Today</button>}
            </div>
          )}
        </div>
      </div>

      {/* ── Summary chips ── */}
      <SummaryCards
        generalMonthly={generalMonthly}
        modelMonthly={modelMonthly}
        perAccount={perAccount}
        isCurrentMonth={isCurrentMonth}
        totalSharingAccounts={totalSharingAccounts}
      />

      {/* ── Add form ── */}
      {viewMode === 'month' && (
        <AddCostForm
          onAdd={loadData}
          defaultDate={`${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-01`}
        />
      )}

      {/* ── Auto-populate banner ── */}
      {showAutoPopulate && (
        <div style={{
          background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.3)',
          borderRadius: 10, padding: '14px 20px', marginBottom: 24,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap',
        }}>
          <div>
            <p style={{ color: '#22C55E', fontSize: 13, fontWeight: 600, margin: '0 0 2px' }}>
              🔁 {prevMonthFixed.length} fixed recurring costs found in {MONTH_NAMES[prevMonth]} {prevYear}
            </p>
            <p style={{ color: MUTED, fontSize: 12, margin: 0 }}>
              Apply them to {MONTH_NAMES[viewMonth]} {viewYear} automatically?
            </p>
          </div>
          <button
            onClick={applyRecurringCosts}
            disabled={autoPopulating}
            style={{
              background: '#22C55E', color: '#000', border: 'none', borderRadius: 8,
              padding: '9px 20px', fontSize: 13, fontWeight: 700,
              cursor: autoPopulating ? 'not-allowed' : 'pointer', opacity: autoPopulating ? 0.6 : 1, whiteSpace: 'nowrap',
            }}
          >
            {autoPopulating ? 'Applying…' : `Apply ${prevMonthFixed.length} Fixed Costs`}
          </button>
        </div>
      )}

      {viewMode === 'year' && (
        <div style={{ background: '#0d1219', border: '1px solid #1a2332', borderRadius: 10, padding: '12px 18px', marginBottom: 24 }}>
          <span style={{ color: '#3B82F6', fontSize: 13 }}>
            📊 Viewing full year {viewYear} — {visibleRows.length} total cost entries.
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
                  {generalRows.length > 0 && ` · ${generalRows.length} entries`}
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
                  {modelRows.length > 0 && ` · ${modelRows.length} entries`}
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

          {/* ── Per-account breakdown ── */}
          <ModelCostBreakdown rows={visibleRows} generalPerAccount={perAccount} modelPlatforms={modelPlatforms} />
        </>
      )}
    </div>
  )
}
