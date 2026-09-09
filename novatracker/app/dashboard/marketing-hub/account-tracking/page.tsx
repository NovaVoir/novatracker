'use client'

import { useState, useEffect, useCallback, useRef } from 'react'

const BG     = '#0a0a0a'
const CARD   = '#111111'
const CARD2  = '#161616'
const BORDER = '#1e1e1e'
const MUTED  = '#555'
const RED    = '#ef4444'
const IG_COLOR = '#C13584'

const STAGES = [
  { label: 'Day 1 — Created',   color: '#3B82F6', bg: 'rgba(59,130,246,0.12)'  },
  { label: 'Day 2 — Profiling', color: '#8B5CF6', bg: 'rgba(139,92,246,0.12)'  },
  { label: 'Day 3 — Profiling', color: '#6366F1', bg: 'rgba(99,102,241,0.12)'  },
  { label: 'Posting',           color: '#F97316', bg: 'rgba(249,115,22,0.12)'   },
  { label: 'Active',            color: '#22C55E', bg: 'rgba(34,197,94,0.12)'    },
  { label: 'Flagged',           color: '#EF4444', bg: 'rgba(239,68,68,0.12)'    },
  { label: 'Dead',              color: '#6B7280', bg: 'rgba(107,114,128,0.12)'  },
]

const STAGE_COLORS: Record<string, { color: string; bg: string }> = Object.fromEntries(
  STAGES.map(s => [s.label, { color: s.color, bg: s.bg }])
)

const STAFF_COLORS = [
  '#06B6D4', '#F59E0B', '#8B5CF6', '#EC4899', '#10B981',
  '#3B82F6', '#F97316', '#EF4444', '#22C55E', '#A855F7',
]

interface MarketingStaff {
  id: string
  name: string
  username: string
  color: string
}

interface IgAccount {
  id: string
  staff_username: string
  model_name: string | null
  container_number: string | null
  email: string | null
  username: string | null
  password: string | null
  stage: string
  date_created: string | null
  notes: string | null
  created_at: string
}

interface ClockEvent {
  id: number
  staff_username: string
  clock_in: string
  clock_out: string | null
}

const EMPTY_ACCOUNT = {
  staff_username: '',
  model_name: '',
  container_number: '',
  email: '',
  username: '',
  password: '',
  stage: 'Day 1 — Created',
  date_created: '',
  notes: '',
}

const EMPTY_STAFF = { name: '', username: '', color: STAFF_COLORS[0] }

function FormInput({ label, value, onChange, type = 'text', placeholder = '' }: {
  label: string; value: string; onChange: (v: string) => void; type?: string; placeholder?: string
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <label style={{ fontSize: 11, color: MUTED, fontWeight: 600, letterSpacing: 0.5, textTransform: 'uppercase' }}>{label}</label>
      <input
        type={type} value={value} placeholder={placeholder} onChange={e => onChange(e.target.value)}
        style={{
          background: CARD2, border: `1px solid ${BORDER}`, borderRadius: 8,
          padding: '8px 12px', color: '#eee', fontSize: 13, outline: 'none',
          width: '100%', boxSizing: 'border-box',
        }}
      />
    </div>
  )
}

function FormSelect({ label, value, onChange, options }: {
  label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[]
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <label style={{ fontSize: 11, color: MUTED, fontWeight: 600, letterSpacing: 0.5, textTransform: 'uppercase' }}>{label}</label>
      <select value={value} onChange={e => onChange(e.target.value)} style={{
        background: CARD2, border: `1px solid ${BORDER}`, borderRadius: 8,
        padding: '8px 12px', color: '#eee', fontSize: 13, outline: 'none', width: '100%',
      }}>
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  )
}

function StageBadge({ stage, onClick }: { stage: string; onClick?: () => void }) {
  const s = STAGE_COLORS[stage] ?? { color: '#888', bg: 'rgba(136,136,136,0.12)' }
  return (
    <span
      onClick={onClick}
      style={{
        display: 'inline-block', padding: '3px 9px', borderRadius: 99,
        fontSize: 11, fontWeight: 700, whiteSpace: 'nowrap',
        color: s.color, background: s.bg, border: `1px solid ${s.color}30`,
        cursor: onClick ? 'pointer' : 'default',
        userSelect: 'none',
      }}
    >{stage}</span>
  )
}

function StageDropdown({ account, onUpdate }: { account: IgAccount; onUpdate: (id: string, stage: string) => void }) {

  const [open, setOpen] = useState(false)
  return (
    <div style={{ position: 'relative', display: 'inline-block' }}>
      <StageBadge stage={account.stage} onClick={() => setOpen(o => !o)} />
      {open && (
        <>
          <div style={{ position: 'fixed', inset: 0, zIndex: 99 }} onClick={() => setOpen(false)} />
          <div style={{
            position: 'absolute', top: '100%', left: 0, zIndex: 100, marginTop: 4,
            background: '#1a1a1a', border: `1px solid ${BORDER}`, borderRadius: 8,
            padding: 6, display: 'flex', flexDirection: 'column', gap: 2, minWidth: 180,
            boxShadow: '0 8px 24px rgba(0,0,0,0.6)',
          }}>
            {STAGES.map(s => (
              <button key={s.label} onClick={() => { onUpdate(account.id, s.label); setOpen(false) }} style={{
                background: account.stage === s.label ? s.bg : 'transparent',
                border: 'none', borderRadius: 6, padding: '6px 10px',
                color: s.color, fontSize: 12, fontWeight: 600, cursor: 'pointer', textAlign: 'left',
              }}>{s.label}</button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

function PasswordCell({ password }: { password: string | null }) {
  const [shown, setShown] = useState(false)
  if (!password) return <span style={{ color: '#333', fontSize: 12 }}>—</span>
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <span style={{ fontSize: 12, color: shown ? '#ddd' : '#444', fontFamily: 'monospace' }}>
        {shown ? password : '••••••••'}
      </span>
      <button onClick={() => setShown(s => !s)} style={{
        background: 'none', border: 'none', cursor: 'pointer', padding: 0,
        color: '#444', flexShrink: 0,
      }}>
        {shown
          ? <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
          : <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
        }
      </button>
    </div>
  )
}

export default function AccountTrackingPage() {
  const [staff,    setStaff]    = useState<MarketingStaff[]>([])
  const [accounts, setAccounts] = useState<IgAccount[]>([])
  const [loading,  setLoading]  = useState(true)
  const [activeTab, setActiveTab] = useState<'master' | string>('master')

  type Modal =
    | { type: 'add_account' }
    | { type: 'edit_account'; account: IgAccount }
    | { type: 'manage_staff' }
    | null
  const [modal, setModal]       = useState<Modal>(null)
  const [accountForm, setAccountForm] = useState({ ...EMPTY_ACCOUNT })
  const [staffForm, setStaffForm]     = useState({ ...EMPTY_STAFF })
  const [saving, setSaving]     = useState(false)
  const [error, setError]       = useState<string | null>(null)
  const [stageFilter, setStageFilter] = useState<string>('')

  // ── Username generator ──────────────────────────────────────────────────────
  const [genModel,     setGenModel]     = useState('')
  const [genUsernames, setGenUsernames] = useState<string[]>([])
  const [genOpen,      setGenOpen]      = useState(true)
  const [copied,       setCopied]       = useState<string | null>(null)

  // ── Clock in/out ────────────────────────────────────────────────────────────
  const [clockEvents, setClockEvents]   = useState<ClockEvent[]>([])
  const [clockLoading, setClockLoading] = useState(false)
  const [now, setNow]                   = useState(Date.now())
  const tickRef                         = useRef<ReturnType<typeof setInterval> | null>(null)

  function todayDateStr() {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }

  const loadClock = useCallback(async () => {
    setClockLoading(true)
    const res  = await fetch(`/api/marketing-clock?date=${todayDateStr()}`)
    const json = await res.json()
    setClockEvents(json.events ?? [])
    setClockLoading(false)
  }, [])

  useEffect(() => {
    loadClock()
    tickRef.current = setInterval(() => setNow(Date.now()), 1000)
    return () => { if (tickRef.current) clearInterval(tickRef.current) }
  }, [loadClock])

  async function clockIn(staffUsername: string) {
    await fetch('/api/marketing-clock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ staff_username: staffUsername }),
    })
    loadClock()
  }

  async function clockOut(eventId: number) {
    await fetch('/api/marketing-clock', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: eventId }),
    })
    loadClock()
  }

  async function deleteClockEvent(eventId: number) {
    await fetch(`/api/marketing-clock?id=${eventId}`, { method: 'DELETE' })
    loadClock()
  }

  function formatElapsed(ms: number) {
    const totalSec = Math.floor(ms / 1000)
    const h = Math.floor(totalSec / 3600)
    const m = Math.floor((totalSec % 3600) / 60)
    const s = totalSec % 60
    if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`
    return `${m}m ${String(s).padStart(2, '0')}s`
  }

  function formatTime(iso: string) {
    return new Date(iso).toLocaleTimeString('en-AU', { hour: '2-digit', minute: '2-digit', hour12: true })
  }

  function formatDuration(clockIn: string, clockOut: string) {
    const ms = new Date(clockOut).getTime() - new Date(clockIn).getTime()
    const h  = Math.floor(ms / 3600000)
    const m  = Math.floor((ms % 3600000) / 60000)
    return h > 0 ? `${h}h ${m}m` : `${m}m`
  }

  const load = useCallback(async () => {
    setLoading(true)
    const [staffRes, acctRes] = await Promise.all([
      fetch('/api/marketing-staff'),
      fetch('/api/ig-accounts'),
    ])
    const [staffJson, acctJson] = await Promise.all([staffRes.json(), acctRes.json()])
    setStaff(staffJson.staff   ?? [])
    setAccounts(acctJson.accounts ?? [])
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const visibleAccounts = activeTab === 'master'
    ? accounts
    : accounts.filter(a => a.staff_username === activeTab)

  const filtered = stageFilter
    ? visibleAccounts.filter(a => a.stage === stageFilter)
    : visibleAccounts

  const statsOf = (accts: IgAccount[]) => ({
    total:   accts.length,
    active:  accts.filter(a => a.stage === 'Active').length,
    warming: accts.filter(a => ['Day 1 — Created', 'Day 2 — Profiling', 'Day 3 — Profiling', 'Posting'].includes(a.stage)).length,
    flagged: accts.filter(a => a.stage === 'Flagged').length,
    dead:    accts.filter(a => a.stage === 'Dead').length,
  })
  const stats = statsOf(accounts)

  function openAdd() {
    const defaultStaff = activeTab === 'master' ? (staff[0]?.username ?? '') : activeTab
    setAccountForm({ ...EMPTY_ACCOUNT, staff_username: defaultStaff })
    setError(null); setModal({ type: 'add_account' })
  }

  function openEdit(a: IgAccount) {
    setAccountForm({
      staff_username:   a.staff_username,
      model_name:       a.model_name       ?? '',
      container_number: a.container_number ?? '',
      email:            a.email            ?? '',
      username:         a.username         ?? '',
      password:         a.password         ?? '',
      stage:            a.stage,
      date_created:     a.date_created     ?? '',
      notes:            a.notes            ?? '',
    })
    setError(null); setModal({ type: 'edit_account', account: a })
  }

  async function saveAccount() {
    setSaving(true); setError(null)
    try {
      const isEdit = modal?.type === 'edit_account'
      const body = isEdit
        ? { id: (modal as { type: 'edit_account'; account: IgAccount }).account.id, ...accountForm }
        : accountForm
      const res  = await fetch('/api/ig-accounts', {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const json = await res.json()
      if (json.error) { setError(json.error); return }
      setModal(null); load()
    } catch (e) {
      setError('Something went wrong — please try again')
    } finally {
      setSaving(false)
    }
  }

  async function deleteAccount(id: string) {
    if (!confirm('Delete this account record?')) return
    await fetch(`/api/ig-accounts?id=${id}`, { method: 'DELETE' })
    setModal(null); load()
  }

  async function quickStageUpdate(id: string, stage: string) {
    setAccounts(prev => prev.map(a => a.id === id ? { ...a, stage } : a))
    await fetch('/api/ig-accounts', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, stage }),
    })
  }

  async function addStaff() {
    if (!staffForm.name.trim() || !staffForm.username.trim()) return
    setSaving(true)
    await fetch('/api/marketing-staff', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(staffForm),
    })
    setStaffForm({ ...EMPTY_STAFF, color: STAFF_COLORS[(staff.length + 1) % STAFF_COLORS.length] })
    setSaving(false); load()
  }

  async function deleteStaff(id: string, name: string) {
    if (!confirm(`Remove ${name} from marketing staff?`)) return
    await fetch(`/api/marketing-staff?id=${id}`, { method: 'DELETE' })
    load()
  }

  function generateUsernames(modelName: string) {
    const parts  = modelName.trim().toLowerCase().replace(/[^a-z\s]/g, '').split(/\s+/).filter(Boolean)
    const first  = parts[0] ?? ''
    const last   = parts[1] ?? ''
    const ln     = last.charAt(0)

    if (!first) return

    const pool: string[] = []

    // name + name + suffix
    if (last) {
      for (const s of ['xo', 'x', 'xx', 'x1', '01', '1', 'official', 'real', 'x2', 'x3'])
        pool.push(`${first}${last}${s}`)
    }
    // first name + suffix
    for (const s of ['xo', 'x', 'xx', 'x1', '01', 'official', 'real', 'xoxo'])
      pool.push(`${first}${s}`)
    // first + cute word
    for (const w of ['bunny', 'love', 'babe', 'rose', 'angel', 'queen', 'star', 'darling', 'babes', 'sweetie', 'honey', 'baby', 'kitten'])
      pool.push(`${first}${w}`)
    // first + word + suffix
    for (const w of ['bunny', 'love', 'angel', 'babe', 'rose', 'queen']) {
      pool.push(`${first}${w}x`)
      pool.push(`${first}${w}xo`)
      pool.push(`${first}${w}01`)
    }
    // prefix + name
    for (const p of ['its', 'iam', 'real', 'the', 'hey', 'hi'])
      pool.push(`${p}${first}`)
    if (last) {
      for (const p of ['its', 'iam', 'real'])
        pool.push(`${p}${first}${last}`)
    }
    // double-a / double-letter trick
    if (last) {
      pool.push(`${first}a${last}x`)
      pool.push(`${first}a${last}xo`)
      pool.push(`${first}aa${last}`)
      pool.push(`${first}b${last}xo`)
    }
    pool.push(`${first}aaxo`)
    pool.push(`${first}aaax`)
    // last-name initial combos
    if (ln) {
      pool.push(`${first}${ln}xo`)
      pool.push(`${first}${ln}xx`)
      pool.push(`${first}${ln}x1`)
      pool.push(`${first}${ln}bunny`)
      pool.push(`${first}${ln}love`)
    }
    // underscore combos
    if (last) {
      pool.push(`${first}_${last}x`)
      pool.push(`${first}_${last}xo`)
      pool.push(`${first}_${last}official`)
    }

    // Dedupe and clean
    const seen   = new Set<string>()
    const unique = pool.filter(u => {
      const clean = u.replace(/[^a-z0-9_.]/g, '').slice(0, 30)
      if (seen.has(clean) || clean.length < 4) return false
      seen.add(clean)
      return true
    })

    // Fisher-Yates shuffle
    for (let i = unique.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[unique[i], unique[j]] = [unique[j], unique[i]]
    }
    setGenUsernames(unique.slice(0, 16))
  }

  function copyUsername(u: string) {
    navigator.clipboard.writeText(u).catch(() => {})
    setCopied(u)
    setTimeout(() => setCopied(c => c === u ? null : c), 1600)
  }

  const af = accountForm

  const COL_W = { container: 80, model: 110, username: 130, email: 170, password: 130, stage: 170, date: 110, notes: 180, staff: 110, actions: 56 }

  return (
    <div style={{ minHeight: '100vh', background: BG, fontFamily: 'system-ui, sans-serif' }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
            <div style={{ width: 3, height: 20, borderRadius: 999, background: IG_COLOR }} />
            <h1 style={{ color: '#eee', fontSize: 22, fontWeight: 700, margin: 0 }}>Account Tracking</h1>
          </div>
          <p style={{ color: '#444', fontSize: 12, margin: 0, marginLeft: 13 }}>Instagram warm-up accounts · Marketing Hub</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => { setStaffForm({ ...EMPTY_STAFF }); setModal({ type: 'manage_staff' }) }} style={{
            padding: '8px 14px', borderRadius: 8, border: `1px solid ${BORDER}`,
            background: 'transparent', color: '#666', fontSize: 12, cursor: 'pointer', fontWeight: 600,
          }}>Manage Staff</button>
          <button onClick={openAdd} style={{
            padding: '8px 16px', borderRadius: 8, border: 'none',
            background: `linear-gradient(135deg, ${IG_COLOR}, #833AB4)`,
            color: '#fff', fontSize: 12, cursor: 'pointer', fontWeight: 700,
          }}>+ Add Account</button>
        </div>
      </div>

      {/* Stats row */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 24, flexWrap: 'wrap' }}>
        {[
          { label: 'Total',   value: stats.total,   color: '#888'    },
          { label: 'Active',  value: stats.active,  color: '#22C55E' },
          { label: 'Warming', value: stats.warming, color: '#F97316' },
          { label: 'Flagged', value: stats.flagged, color: '#EF4444' },
          { label: 'Dead',    value: stats.dead,    color: '#6B7280' },
        ].map(s => (
          <div key={s.label} style={{
            background: CARD, border: `1px solid ${BORDER}`, borderRadius: 10,
            padding: '12px 20px', minWidth: 90, textAlign: 'center',
          }}>
            <div style={{ fontSize: 22, fontWeight: 800, color: s.color }}>{s.value}</div>
            <div style={{ fontSize: 11, color: '#444', fontWeight: 600, marginTop: 2 }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* ── Username Generator ── */}
      <div style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 12, marginBottom: 24, overflow: 'hidden' }}>
        {/* Header — click to collapse */}
        <div
          onClick={() => setGenOpen(o => !o)}
          style={{
            padding: '12px 18px', cursor: 'pointer', userSelect: 'none',
            background: genOpen ? 'linear-gradient(90deg, rgba(193,53,132,0.10) 0%, transparent 100%)' : '#0d0d0d',
            borderBottom: genOpen ? `1px solid ${BORDER}` : 'none',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 3, height: 16, borderRadius: 999, background: `linear-gradient(180deg, ${IG_COLOR}, #833AB4)`, flexShrink: 0 }} />
            <span style={{ color: '#eee', fontSize: 13, fontWeight: 700 }}>Username Generator</span>
            <span style={{ color: '#333', fontSize: 12 }}>Create unique IG handles for new accounts</span>
          </div>
          <span style={{ color: '#333', fontSize: 16, transform: genOpen ? 'none' : 'rotate(-90deg)', transition: 'transform 0.2s' }}>▾</span>
        </div>

        {genOpen && (
          <div style={{ padding: '18px 20px' }}>
            {/* Input row */}
            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', marginBottom: genUsernames.length > 0 ? 18 : 0 }}>
              <div style={{ flex: 1 }}>
                <label style={{ display: 'block', fontSize: 11, color: MUTED, fontWeight: 600, letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: 6 }}>
                  Model Name
                </label>
                <input
                  value={genModel}
                  onChange={e => setGenModel(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') generateUsernames(genModel) }}
                  placeholder="e.g. Sabrina Sweeney"
                  style={{
                    background: CARD2, border: `1px solid ${BORDER}`, borderRadius: 8,
                    padding: '9px 14px', color: '#eee', fontSize: 13, outline: 'none',
                    width: '100%', boxSizing: 'border-box',
                  }}
                />
              </div>
              <button
                onClick={() => generateUsernames(genModel)}
                disabled={!genModel.trim()}
                style={{
                  padding: '9px 20px', borderRadius: 8, border: 'none', cursor: 'pointer',
                  background: genModel.trim() ? `linear-gradient(135deg, ${IG_COLOR}, #833AB4)` : '#1a1a1a',
                  color: genModel.trim() ? '#fff' : '#444',
                  fontWeight: 700, fontSize: 13, whiteSpace: 'nowrap', flexShrink: 0,
                }}
              >
                Generate
              </button>
              {genUsernames.length > 0 && (
                <button
                  onClick={() => generateUsernames(genModel)}
                  style={{
                    padding: '9px 14px', borderRadius: 8, cursor: 'pointer', flexShrink: 0,
                    background: 'transparent', border: `1px solid ${BORDER}`, color: '#555',
                    fontSize: 12, fontWeight: 600,
                  }}
                >
                  ↺ Reshuffle
                </button>
              )}
            </div>

            {/* Results grid */}
            {genUsernames.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {genUsernames.map(u => {
                  const isCopied = copied === u
                  return (
                    <button
                      key={u}
                      onClick={() => copyUsername(u)}
                      title="Click to copy"
                      style={{
                        display: 'flex', alignItems: 'center', gap: 7,
                        padding: '6px 14px', borderRadius: 99, cursor: 'pointer',
                        background: isCopied ? 'rgba(34,197,94,0.12)' : CARD2,
                        border: `1px solid ${isCopied ? 'rgba(34,197,94,0.4)' : BORDER}`,
                        color: isCopied ? '#22C55E' : '#ccc',
                        fontSize: 13, fontWeight: 500, fontFamily: 'monospace',
                        transition: 'all 0.15s',
                      }}
                    >
                      <span>@{u}</span>
                      {isCopied
                        ? <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                        : <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.35 }}><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                      }
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── Clock In / Out panel ── */}
      {staff.length > 0 && (
        <div style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 12, marginBottom: 24, overflow: 'hidden' }}>
          <div style={{
            padding: '12px 18px', borderBottom: `1px solid ${BORDER}`,
            background: '#0d0d0d', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 14 }}>🕐</span>
              <span style={{ color: '#eee', fontSize: 13, fontWeight: 700 }}>Today&apos;s Shifts</span>
              <span style={{ color: '#333', fontSize: 12 }}>
                {new Date().toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' })}
              </span>
            </div>
            {clockLoading && <span style={{ color: '#333', fontSize: 11 }}>Loading…</span>}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 0 }}>
            {staff.map((s, idx) => {
              // Find all of this staff member's events today
              const events = clockEvents.filter(e => e.staff_username === s.username)
              // The currently open event (no clock_out)
              const open   = events.find(e => !e.clock_out) ?? null
              const isIn   = !!open
              const elapsed = open ? now - new Date(open.clock_in).getTime() : 0
              // Total completed shift time today
              const completedMs = events
                .filter(e => e.clock_out)
                .reduce((sum, e) => sum + (new Date(e.clock_out!).getTime() - new Date(e.clock_in).getTime()), 0)

              return (
                <div key={s.id} style={{
                  flex: '1 1 220px', padding: '14px 18px',
                  borderRight: idx < staff.length - 1 ? `1px solid ${BORDER}` : 'none',
                  borderBottom: 0,
                }}>
                  {/* Staff name + dot */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10 }}>
                    <div style={{ width: 8, height: 8, borderRadius: '50%', background: s.color }} />
                    <span style={{ color: '#ccc', fontSize: 13, fontWeight: 700 }}>{s.name}</span>
                    {isIn && (
                      <span style={{
                        fontSize: 10, fontWeight: 700, padding: '1px 7px', borderRadius: 99,
                        background: 'rgba(34,197,94,0.12)', border: '1px solid rgba(34,197,94,0.3)',
                        color: '#22C55E',
                      }}>CLOCKED IN</span>
                    )}
                  </div>

                  {/* Elapsed / summary */}
                  {isIn && (
                    <div style={{ marginBottom: 10 }}>
                      <div style={{ color: '#22C55E', fontSize: 26, fontWeight: 900, fontFamily: 'monospace', letterSpacing: -1 }}>
                        {formatElapsed(elapsed)}
                      </div>
                      <div style={{ color: '#444', fontSize: 11, marginTop: 2 }}>
                        Since {formatTime(open!.clock_in)}
                      </div>
                    </div>
                  )}

                  {!isIn && completedMs > 0 && (
                    <div style={{ marginBottom: 10 }}>
                      <div style={{ color: '#888', fontSize: 18, fontWeight: 700, fontFamily: 'monospace' }}>
                        {formatElapsed(completedMs)}
                      </div>
                      <div style={{ color: '#333', fontSize: 11, marginTop: 2 }}>Total today</div>
                    </div>
                  )}

                  {!isIn && completedMs === 0 && (
                    <div style={{ color: '#333', fontSize: 12, marginBottom: 10 }}>Not clocked in today</div>
                  )}

                  {/* Clock in / Clock out button */}
                  <button
                    onClick={() => isIn ? clockOut(open!.id) : clockIn(s.username)}
                    style={{
                      padding: '7px 16px', borderRadius: 8, cursor: 'pointer',
                      fontSize: 12, fontWeight: 700,
                      background: isIn ? 'rgba(239,68,68,0.12)' : 'rgba(34,197,94,0.12)',
                      border: isIn ? '1px solid rgba(239,68,68,0.3)' : '1px solid rgba(34,197,94,0.3)',
                      color: isIn ? '#ef4444' : '#22C55E',
                    }}
                  >
                    {isIn ? '⏹ Clock Out' : '▶ Clock In'}
                  </button>

                  {/* Today's shift log */}
                  {events.length > 0 && (
                    <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 4 }}>
                      {events.map(e => (
                        <div key={e.id} style={{
                          display: 'flex', alignItems: 'center', gap: 6,
                          fontSize: 11, color: '#444',
                        }}>
                          <span style={{ fontFamily: 'monospace' }}>
                            {formatTime(e.clock_in)} → {e.clock_out ? formatTime(e.clock_out) : '…'}
                          </span>
                          {e.clock_out && (
                            <span style={{ color: '#2a2a2a' }}>({formatDuration(e.clock_in, e.clock_out)})</span>
                          )}
                          <button
                            onClick={() => deleteClockEvent(e.id)}
                            title="Remove"
                            style={{
                              background: 'none', border: 'none', cursor: 'pointer',
                              color: '#2a2a2a', fontSize: 10, padding: '0 2px', lineHeight: 1,
                            }}
                          >✕</button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Tabs */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 0, marginBottom: 16, borderBottom: `1px solid ${BORDER}` }}>
        {[{ id: 'master', label: 'Master View', color: IG_COLOR }, ...staff.map(s => ({ id: s.username, label: s.name, color: s.color }))].map(t => (
          <button key={t.id} onClick={() => { setActiveTab(t.id); setStageFilter('') }} style={{
            padding: '10px 16px',
            background: 'transparent', border: 'none',
            borderBottom: activeTab === t.id ? `2px solid ${t.color}` : '2px solid transparent',
            color: activeTab === t.id ? t.color : '#555',
            fontSize: 13, fontWeight: activeTab === t.id ? 700 : 400, cursor: 'pointer',
            whiteSpace: 'nowrap',
          }}>{t.label}</button>
        ))}
      </div>

      {/* Stage filter pills */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 16, flexWrap: 'wrap', alignItems: 'center' }}>
        <span style={{ fontSize: 11, color: '#444', fontWeight: 600 }}>Filter:</span>
        <button onClick={() => setStageFilter('')} style={{
          padding: '3px 10px', borderRadius: 99, fontSize: 11, fontWeight: 600, cursor: 'pointer',
          background: !stageFilter ? 'rgba(255,255,255,0.08)' : 'transparent',
          border: `1px solid ${!stageFilter ? '#555' : '#2a2a2a'}`,
          color: !stageFilter ? '#eee' : '#555',
        }}>All</button>
        {STAGES.map(s => (
          <button key={s.label} onClick={() => setStageFilter(f => f === s.label ? '' : s.label)} style={{
            padding: '3px 10px', borderRadius: 99, fontSize: 11, fontWeight: 600, cursor: 'pointer',
            background: stageFilter === s.label ? s.bg : 'transparent',
            border: `1px solid ${stageFilter === s.label ? s.color + '60' : '#2a2a2a'}`,
            color: stageFilter === s.label ? s.color : '#555',
          }}>{s.label}</button>
        ))}
      </div>

      {/* Table */}
      {loading ? (
        <div style={{ color: '#444', fontSize: 14, padding: '40px 0', textAlign: 'center' }}>Loading…</div>
      ) : (
        <div style={{ overflowX: 'auto', borderRadius: 12, border: `1px solid ${BORDER}` }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 900, background: CARD }}>
            <thead>
              <tr style={{ borderBottom: `1px solid ${BORDER}` }}>
                {[
                  ['#', COL_W.container],
                  ['Model', COL_W.model],
                  ['Username', COL_W.username],
                  ['Email', COL_W.email],
                  ['Password', COL_W.password],
                  ['Stage', COL_W.stage],
                  ['Date Created', COL_W.date],
                  ['Notes', COL_W.notes],
                  ...(activeTab === 'master' ? [['Staff', COL_W.staff]] : []),
                  ['', COL_W.actions],
                ].map(([label, w], i) => (
                  <th key={i} style={{
                    width: Number(w), minWidth: Number(w),
                    padding: '10px 14px', textAlign: 'left',
                    fontSize: 10, fontWeight: 700, color: '#444',
                    textTransform: 'uppercase', letterSpacing: 0.8,
                    whiteSpace: 'nowrap', position: 'sticky', top: 0,
                    background: '#0d0d0d',
                  }}>{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={activeTab === 'master' ? 10 : 9} style={{ padding: '40px 0', textAlign: 'center', color: '#333', fontSize: 13 }}>
                    No accounts yet — click <strong style={{ color: '#666' }}>+ Add Account</strong> to log the first one
                  </td>
                </tr>
              )}
              {filtered.map((a, idx) => {
                const staffMember = staff.find(s => s.username === a.staff_username)
                return (
                  <tr key={a.id} style={{
                    borderBottom: `1px solid ${BORDER}`,
                    background: idx % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.01)',
                  }}
                  onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.03)')}
                  onMouseLeave={e => (e.currentTarget.style.background = idx % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.01)')}
                  >
                    <td style={{ padding: '10px 14px', fontSize: 12, color: '#555', fontFamily: 'monospace' }}>
                      {a.container_number ?? '—'}
                    </td>
                    <td style={{ padding: '10px 14px', fontSize: 12, color: '#aaa', maxWidth: COL_W.model, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {a.model_name ?? <span style={{ color: '#333' }}>—</span>}
                    </td>
                    <td style={{ padding: '10px 14px', fontSize: 12, color: '#ddd', fontWeight: 500, maxWidth: COL_W.username, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {a.username
                        ? <a href={`https://instagram.com/${a.username}`} target="_blank" rel="noopener noreferrer" style={{ color: '#E1306C', textDecoration: 'none', fontWeight: 600 }} onMouseEnter={e => (e.currentTarget.style.textDecoration='underline')} onMouseLeave={e => (e.currentTarget.style.textDecoration='none')}>@{a.username}</a>
                        : <span style={{ color: '#333' }}>—</span>}
                    </td>
                    <td style={{ padding: '10px 14px', maxWidth: COL_W.email, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      <span style={{ fontSize: 12, color: '#888' }}>{a.email ?? <span style={{ color: '#333' }}>—</span>}</span>
                    </td>
                    <td style={{ padding: '10px 14px' }}>
                      <PasswordCell password={a.password} />
                    </td>
                    <td style={{ padding: '10px 14px' }}>
                      <StageDropdown account={a} onUpdate={quickStageUpdate} />
                    </td>
                    <td style={{ padding: '10px 14px', fontSize: 12, color: '#555', whiteSpace: 'nowrap' }}>
                      {a.date_created ?? '—'}
                    </td>
                    <td style={{ padding: '10px 14px', maxWidth: COL_W.notes, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      <span style={{ fontSize: 12, color: '#555' }}>{a.notes ?? ''}</span>
                    </td>
                    {activeTab === 'master' && (
                      <td style={{ padding: '10px 14px' }}>
                        {staffMember ? (
                          <span style={{
                            fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 6,
                            color: staffMember.color,
                            background: staffMember.color + '18',
                            border: `1px solid ${staffMember.color}30`,
                            whiteSpace: 'nowrap',
                          }}>{staffMember.name}</span>
                        ) : (
                          <span style={{ color: '#333', fontSize: 12 }}>{a.staff_username}</span>
                        )}
                      </td>
                    )}
                    <td style={{ padding: '10px 14px' }}>
                      <button onClick={() => openEdit(a)} style={{
                        background: 'transparent', border: `1px solid ${BORDER}`, borderRadius: 6,
                        padding: '4px 8px', color: '#555', cursor: 'pointer', fontSize: 11, fontWeight: 600,
                      }}>Edit</button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Row count */}
      {filtered.length > 0 && (
        <p style={{ color: '#333', fontSize: 12, margin: '10px 0 0', textAlign: 'right' }}>
          {filtered.length} account{filtered.length !== 1 ? 's' : ''}
          {stageFilter ? ` · ${stageFilter}` : ''}
          {activeTab !== 'master' ? ` · ${staff.find(s => s.username === activeTab)?.name}` : ''}
        </p>
      )}

      {/* ── Modals ── */}
      {modal && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 200,
          background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center',
          backdropFilter: 'blur(4px)',
        }} onClick={e => { if (e.target === e.currentTarget) setModal(null) }}>
          <div style={{
            background: CARD, border: `1px solid ${BORDER}`, borderRadius: 14,
            padding: 28, width: '100%', maxWidth: 520, maxHeight: '90vh', overflowY: 'auto',
            boxShadow: '0 24px 64px rgba(0,0,0,0.7)',
          }}>

            {/* Manage Staff modal */}
            {modal.type === 'manage_staff' && (
              <>
                <h2 style={{ color: '#eee', fontSize: 17, fontWeight: 700, margin: '0 0 20px' }}>Marketing Staff</h2>

                {/* Existing staff */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 20 }}>
                  {staff.length === 0 && <p style={{ color: '#333', fontSize: 13, margin: 0 }}>No staff added yet.</p>}
                  {staff.map(s => (
                    <div key={s.id} style={{
                      display: 'flex', alignItems: 'center', gap: 10,
                      background: CARD2, border: `1px solid ${BORDER}`, borderRadius: 8, padding: '10px 14px',
                    }}>
                      <div style={{ width: 10, height: 10, borderRadius: '50%', background: s.color, flexShrink: 0 }} />
                      <div style={{ flex: 1 }}>
                        <div style={{ color: '#ddd', fontSize: 13, fontWeight: 600 }}>{s.name}</div>
                        <div style={{ color: '#555', fontSize: 11 }}>@{s.username}</div>
                      </div>
                      <button onClick={() => deleteStaff(s.id, s.name)} style={{
                        background: 'none', border: 'none', color: '#3a1010', cursor: 'pointer', fontSize: 11, fontWeight: 600,
                      }}>Remove</button>
                    </div>
                  ))}
                </div>

                <button onClick={() => setModal(null)} style={{
                  marginTop: 14, width: '100%', padding: '9px 0', borderRadius: 8,
                  border: `1px solid ${BORDER}`, background: 'transparent', color: '#666', fontSize: 13, cursor: 'pointer',
                }}>Done</button>
              </>
            )}

            {/* Add / Edit Account modal */}
            {(modal.type === 'add_account' || modal.type === 'edit_account') && (
              <>
                <h2 style={{ color: '#eee', fontSize: 17, fontWeight: 700, margin: '0 0 6px' }}>
                  {modal.type === 'add_account' ? 'Log New Account' : 'Edit Account'}
                </h2>
                <p style={{ color: MUTED, fontSize: 12, margin: '0 0 22px' }}>Instagram warm-up account details</p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div style={{ display: 'flex', gap: 10 }}>
                    <div style={{ flex: 1 }}>
                      <FormInput label="Container #" value={af.container_number} onChange={v => setAccountForm(f => ({ ...f, container_number: v }))} placeholder="e.g. 14" />
                    </div>
                    <div style={{ flex: 1 }}>
                      <FormInput label="Model" value={af.model_name} onChange={v => setAccountForm(f => ({ ...f, model_name: v }))} placeholder="e.g. Lily" />
                    </div>
                  </div>
                  <FormInput label="Username" value={af.username} onChange={v => setAccountForm(f => ({ ...f, username: v }))} placeholder="@username" />
                  <FormInput label="Email" value={af.email} onChange={v => setAccountForm(f => ({ ...f, email: v }))} type="email" placeholder="icloud@hide.my.email" />
                  <FormInput label="Password" value={af.password} onChange={v => setAccountForm(f => ({ ...f, password: v }))} type="text" placeholder="Password" />
                  <FormSelect
                    label="Warm-Up Stage"
                    value={af.stage}
                    onChange={v => setAccountForm(f => ({ ...f, stage: v }))}
                    options={STAGES.map(s => ({ value: s.label, label: s.label }))}
                  />
                  <FormInput label="Date Created" value={af.date_created} onChange={v => setAccountForm(f => ({ ...f, date_created: v }))} type="date" />
                  <FormInput label="Notes" value={af.notes} onChange={v => setAccountForm(f => ({ ...f, notes: v }))} placeholder="Any extra notes" />
                </div>

                {modal.type === 'edit_account' && (
                  <div style={{ marginTop: 20, borderTop: `1px solid ${BORDER}`, paddingTop: 14 }}>
                    <button onClick={() => deleteAccount((modal as { account: IgAccount }).account.id)} style={{
                      width: '100%', padding: '8px 0', borderRadius: 8,
                      border: '1px solid #2a1010', background: 'transparent',
                      color: '#6b2020', fontSize: 12, cursor: 'pointer',
                    }}>Delete Record</button>
                  </div>
                )}

                {error && <p style={{ color: RED, fontSize: 12, marginTop: 12, marginBottom: 0 }}>{error}</p>}

                <div style={{ display: 'flex', gap: 10, marginTop: 22 }}>
                  <button onClick={() => setModal(null)} style={{
                    flex: 1, padding: '10px 0', borderRadius: 8,
                    border: `1px solid ${BORDER}`, background: 'transparent', color: '#666', fontSize: 13, cursor: 'pointer',
                  }}>Cancel</button>
                  <button onClick={saveAccount} disabled={saving} style={{
                    flex: 2, padding: '10px 0', borderRadius: 8, border: 'none',
                    background: `linear-gradient(135deg, ${IG_COLOR}, #833AB4)`,
                    color: '#fff', fontWeight: 700, fontSize: 13, cursor: 'pointer',
                    opacity: saving ? 0.6 : 1,
                  }}>{saving ? 'Saving…' : modal.type === 'add_account' ? 'Log Account' : 'Save Changes'}</button>
                </div>
              </>
            )}

          </div>
        </div>
      )}
    </div>
  )
}
