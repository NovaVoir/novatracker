'use client'

import { useEffect, useState, useCallback } from 'react'

const BG     = '#0a0a0a'
const CARD   = '#111111'
const CARD2  = '#161616'
const BORDER = '#1e1e1e'
const MUTED  = '#555'

interface CreatorRow {
  name:             string
  type:             string
  salary_amount:    number | null
  salary_frequency: string | null
  salary_day:       number | null
  color:            string
}

type WeeklyModel  = { model: string; amount: number }
type MonthlyModel = { model: string; amount: number; day: number }

const COIN_OPTIONS = ['USDT', 'BTC', 'ETH', 'SOL', 'BNB', 'USDC']
const NETWORK_OPTIONS: Record<string, string[]> = {
  USDT: ['TRC20', 'ERC20', 'BEP20', 'SOL'], BTC: ['Bitcoin'],
  ETH:  ['ERC20'], SOL: ['Solana'], BNB: ['BEP20'], USDC: ['ERC20', 'SOL', 'TRC20'],
}

type Tab = 'overview' | 'weekly' | 'monthly' | 'wallets'

interface PaidRecord   { model_name: string; payment_date: string; paid_at: string | null }
interface WalletRecord { model_name: string; wallet_address: string; coin_type: string; network: string }

// ── Date helpers ──────────────────────────────────────────────────────────────
function todayUTC() {
  const n = new Date()
  return new Date(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()))
}
function toYMD(d: Date) { return d.toISOString().split('T')[0] }

function upcomingFridays(count: number) {
  const today = todayUTC()
  const diff  = (5 - today.getUTCDay() + 7) % 7
  const first = new Date(today)
  first.setUTCDate(today.getUTCDate() + (diff === 0 ? 0 : diff))
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(first); d.setUTCDate(first.getUTCDate() + i * 7); return d
  })
}

function nextMonthlyDate(day: number) {
  const today = todayUTC()
  let d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), day))
  if (d < today) d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, day))
  return d
}

// Returns all payment obligations that fell in the last `daysBack` days
function recentDuePayments(
  daysBack: number,
  weeklyModels: WeeklyModel[],
  monthlyModels: MonthlyModel[],
) {
  const today = todayUTC()
  const from  = new Date(today); from.setUTCDate(today.getUTCDate() - daysBack)

  const rows: { model: string; date: string; amount: number; kind: string }[] = []

  // Weekly: find any Fridays in range (including today)
  const cursor = new Date(from)
  while (cursor <= today) {
    if (cursor.getUTCDay() === 5) {
      const dateStr = toYMD(cursor)
      weeklyModels.forEach(m => rows.push({ model: m.model, date: dateStr, amount: m.amount, kind: 'Weekly' }))
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }

  // Monthly: check current and previous month for any payment day that landed in range
  ;[-1, 0].forEach(offset => {
    monthlyModels.forEach(m => {
      const payDate = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + offset, m.day))
      if (payDate >= from && payDate <= today)
        rows.push({ model: m.model, date: toYMD(payDate), amount: m.amount, kind: 'Monthly' })
    })
  })

  return rows.sort((a, b) => a.date.localeCompare(b.date) || a.model.localeCompare(b.model))
}

function daysUntil(dateStr: string) {
  return Math.round((new Date(dateStr + 'T00:00:00Z').getTime() - todayUTC().getTime()) / 86400000)
}

function chip(days: number, paid: boolean): { text: string; bg: string; color: string } {
  if (paid)      return { text: 'Paid',      bg: 'rgba(34,197,94,0.15)',  color: '#22C55E' }
  if (days === 0) return { text: 'Today',    bg: 'rgba(249,115,22,0.15)', color: '#F97316' }
  if (days === 1) return { text: 'Tomorrow', bg: 'rgba(249,115,22,0.12)', color: '#F97316' }
  if (days <= 3)  return { text: `${days}d`, bg: 'rgba(234,179,8,0.12)',  color: '#EAB308' }
  return { text: `${days}d`, bg: 'rgba(255,255,255,0.06)', color: '#777' }
}

function fmtLong(s: string)  { return new Date(s+'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'long',  day: 'numeric', month: 'long',  timeZone: 'UTC' }) }
function fmtShort(s: string) { return new Date(s+'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }) }
function fmtPaid(s: string)  { return new Date(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) }
function ordinal(n: number)  { return [,'1st','2nd','3rd'][n] ?? `${n}th` }

// ── Component ─────────────────────────────────────────────────────────────────
export default function SalaryTrackerPage() {
  const [tab, setTab]           = useState<Tab>('overview')
  const [paidMap, setPaidMap]   = useState<Map<string, string | null>>(new Map())
  const [wallets, setWallets]   = useState<WalletRecord[]>([])
  const [loading, setLoading]   = useState(true)
  const [toggling, setToggling] = useState<Set<string>>(new Set())
  const [editingWallet, setEditingWallet] = useState<string | null>(null)
  const [draft, setDraft]       = useState({ wallet_address: '', coin_type: 'USDT', network: 'TRC20' })
  const [savingWallet, setSavingWallet]   = useState(false)
  const [walletError, setWalletError]     = useState<string | null>(null)
  const [copiedKey, setCopiedKey]         = useState<string | null>(null)
  const [weeklyModels,  setWeeklyModels]  = useState<WeeklyModel[]>([])
  const [monthlyModels, setMonthlyModels] = useState<MonthlyModel[]>([])
  const [modelColor,    setModelColor]    = useState<Record<string, string>>({})

  const fridays      = upcomingFridays(6)
  const monthlyDates = monthlyModels.map(m => ({ ...m, date: toYMD(nextMonthlyDate(m.day)) }))

  const load = useCallback(async () => {
    setLoading(true)
    const [pj, wj, cj] = await Promise.all([
      fetch('/api/salary-payments').then(r => r.json()),
      fetch('/api/model-wallets').then(r => r.json()),
      fetch('/api/creators').then(r => r.json()),
    ])
    const paid: PaidRecord[] = pj.payments ?? []
    setPaidMap(new Map(paid.map(p => [`${p.model_name}|||${p.payment_date}`, p.paid_at])))
    if (Array.isArray(wj.wallets)) setWallets(wj.wallets)
    const creators: CreatorRow[] = cj.creators ?? []
    const weekly  = creators
      .filter(c => c.type === 'salary' && c.salary_frequency === 'weekly' && c.salary_amount)
      .map(c => ({ model: c.name, amount: Number(c.salary_amount) }))
    const monthly = creators
      .filter(c => c.type === 'salary' && c.salary_frequency === 'monthly' && c.salary_amount && c.salary_day)
      .map(c => ({ model: c.name, amount: Number(c.salary_amount), day: c.salary_day! }))
    setWeeklyModels(weekly)
    setMonthlyModels(monthly)
    const colors: Record<string, string> = {}
    creators.forEach(c => { colors[c.name] = c.color })
    setModelColor(colors)
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const allSalaryModels = [...weeklyModels.map(m => m.model), ...monthlyModels.map(m => m.model)]

  const isPaid = (model: string, date: string) => {
    const v = paidMap.get(`${model}|||${date}`); return v !== undefined && v !== null
  }
  const paidAt = (model: string, date: string) => paidMap.get(`${model}|||${date}`) ?? null

  const recentDue  = recentDuePayments(14, weeklyModels, monthlyModels)
  const pendingDue = recentDue.filter(r => !isPaid(r.model, r.date))

  async function toggle(model: string, date: string, amount: number) {
    const key = `${model}|||${date}`
    setToggling(p => new Set(p).add(key))
    await fetch('/api/salary-payments', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model_name: model, payment_date: date, amount, action: isPaid(model, date) ? 'unmark' : 'mark_paid' }),
    })
    await load()
    setToggling(p => { const n = new Set(p); n.delete(key); return n })
  }

  function openEdit(model: string) {
    const w = wallets.find(w => w.model_name === model)
    setDraft({ wallet_address: w?.wallet_address ?? '', coin_type: w?.coin_type ?? 'USDT', network: w?.network ?? 'TRC20' })
    setEditingWallet(model)
  }

  async function saveWallet() {
    if (!editingWallet) return
    setSavingWallet(true)
    setWalletError(null)
    try {
      const res  = await fetch('/api/model-wallets', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model_name: editingWallet, ...draft }),
      })
      const json = await res.json()
      if (!res.ok || json.error) {
        setWalletError(json.error ?? 'Save failed. Make sure the model_wallets table exists in Supabase.')
        setSavingWallet(false)
        return
      }
      await load()
      setEditingWallet(null)
    } catch (e) {
      setWalletError('Network error — could not save wallet.')
    } finally {
      setSavingWallet(false)
    }
  }

  function copy(model: string, addr: string) {
    navigator.clipboard.writeText(addr).catch(() => {})
    setCopiedKey(model); setTimeout(() => setCopiedKey(null), 2000)
  }

  const weeklyUnpaid  = weeklyModels.filter(m => !isPaid(m.model, toYMD(fridays[0]))).length
  const monthlyUnpaid = monthlyDates.filter(m => !isPaid(m.model, m.date)).length

  const TABS: { id: Tab; label: string; badge?: number }[] = [
    { id: 'overview', label: 'Pending',  badge: pendingDue.length > 0 ? pendingDue.length : undefined },
    { id: 'weekly',   label: 'Weekly',   badge: weeklyUnpaid  > 0 ? weeklyUnpaid  : undefined },
    { id: 'monthly',  label: 'Monthly',  badge: monthlyUnpaid > 0 ? monthlyUnpaid : undefined },
    { id: 'wallets',  label: 'Wallets' },
  ]

  if (loading) return <div style={{ background: BG, minHeight: '100vh', padding: 32, color: MUTED, fontSize: 14 }}>Loading…</div>

  return (
    <div style={{ background: BG, minHeight: '100vh', display: 'flex', flexDirection: 'column', fontFamily: 'inherit' }}>

      {/* ── Page header ────────────────────────────────────────────────────── */}
      <div style={{ padding: '28px 32px 0', borderBottom: `1px solid ${BORDER}` }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: '0 0 4px', color: '#fff' }}>Salary Tracker</h1>
        <p style={{ color: MUTED, margin: '0 0 20px', fontSize: 13 }}>Track model payments and crypto wallet addresses</p>

        {/* Stats row */}
        <div style={{ display: 'flex', gap: 24, marginBottom: 20 }}>
          <Stat label="This Friday" value={`$${weeklyModels.reduce((s,m)=>s+m.amount,0)}`} sub={fmtShort(toYMD(fridays[0]))} accent={weeklyUnpaid > 0 ? '#EC4899' : '#22C55E'} />
          <div style={{ width: 1, background: BORDER }} />
          <Stat label="Monthly unpaid" value={`${monthlyUnpaid} / ${monthlyModels.length}`} sub="models this cycle" accent={monthlyUnpaid > 0 ? '#F97316' : '#22C55E'} />
          <div style={{ width: 1, background: BORDER }} />
          <Stat label="Weekly total" value={`$${weeklyModels.reduce((s,m)=>s+m.amount,0)}`} sub="per Friday" accent="#888" />
          <div style={{ width: 1, background: BORDER }} />
          <Stat label="Monthly total" value={`$${monthlyModels.reduce((s,m)=>s+m.amount,0).toLocaleString()}`} sub="per month" accent="#888" />
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 2 }}>
          {TABS.map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              style={{
                padding: '10px 20px',
                background: 'none', border: 'none', cursor: 'pointer',
                fontSize: 13, fontWeight: tab === t.id ? 700 : 400,
                color: tab === t.id ? '#fff' : MUTED,
                borderBottom: tab === t.id ? '2px solid #F97316' : '2px solid transparent',
                marginBottom: -1,
                display: 'flex', alignItems: 'center', gap: 6,
                transition: 'color 0.15s',
              }}
            >
              {t.label}
              {t.badge !== undefined && (
                <span style={{ background: '#F97316', color: '#000', fontSize: 10, fontWeight: 800, borderRadius: 99, padding: '1px 5px', lineHeight: 1.4 }}>
                  {t.badge}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* ── Tab content ────────────────────────────────────────────────────── */}
      <div style={{ flex: 1, padding: '28px 32px', overflowY: 'auto' }}>

        {/* PENDING (last 2 weeks, unpaid only) ─────────────────────────── */}
        {tab === 'overview' && (
          <div>
            <p style={{ color: MUTED, fontSize: 13, margin: '0 0 18px' }}>
              Unpaid salaries from the last 2 weeks. Tick each one off once paid — it will then be hidden.
            </p>

            {pendingDue.length === 0 ? (
              <div style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 12, padding: '48px 24px', textAlign: 'center' }}>
                <div style={{ fontSize: 28, marginBottom: 10 }}>✅</div>
                <p style={{ color: '#22C55E', fontWeight: 700, fontSize: 15, margin: '0 0 4px' }}>All clear</p>
                <p style={{ color: MUTED, fontSize: 13, margin: 0 }}>No pending salaries in the last 2 weeks.</p>
              </div>
            ) : (
              <div style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 12, overflow: 'hidden' }}>
                {pendingDue.map((row, i) => {
                  const busy    = toggling.has(`${row.model}|||${row.date}`)
                  const wallet  = wallets.find(w => w.model_name === row.model)
                  const copyKey = `${row.model}-${row.date}`
                  const daysAgo = Math.abs(daysUntil(row.date))
                  const ageLabel = daysAgo === 0 ? 'Today' : daysAgo === 1 ? '1 day ago' : `${daysAgo} days ago`
                  return (
                    <div key={copyKey} style={{
                      display: 'flex', alignItems: 'center', gap: 14,
                      padding: '13px 18px',
                      borderBottom: i < pendingDue.length - 1 ? `1px solid ${BORDER}` : 'none',
                      borderLeft: `3px solid ${daysAgo > 7 ? '#EF4444' : daysAgo > 3 ? '#EAB308' : '#F97316'}`,
                    }}>
                      <Checkbox paid={false} busy={busy} onClick={() => toggle(row.model, row.date, row.amount)} />
                      <div style={{ width: 8, height: 8, borderRadius: '50%', background: modelColor[row.model] ?? '#888', flexShrink: 0 }} />
                      <span style={{ fontWeight: 700, fontSize: 14, minWidth: 72, color: '#fff' }}>{row.model}</span>
                      <span style={{ fontWeight: 700, fontSize: 14, minWidth: 52, color: '#fff' }}>${row.amount.toLocaleString()}</span>
                      <span style={{ fontSize: 12, color: '#aaa', minWidth: 100 }}>{fmtShort(row.date)}</span>
                      <span style={{ fontSize: 11, color: MUTED, minWidth: 48 }}>{row.kind}</span>
                      <span style={{
                        fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 4, minWidth: 80,
                        background: daysAgo > 7 ? 'rgba(239,68,68,0.12)' : daysAgo > 3 ? 'rgba(234,179,8,0.12)' : 'rgba(249,115,22,0.12)',
                        color: daysAgo > 7 ? '#EF4444' : daysAgo > 3 ? '#EAB308' : '#F97316',
                      }}>{ageLabel}</span>
                      {wallet?.wallet_address ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#161616', border: `1px solid #2a2a2a`, borderRadius: 8, padding: '6px 12px', flex: 1 }}>
                          <span style={{ fontSize: 11, color: '#8B5CF6', fontWeight: 700, flexShrink: 0 }}>{wallet.coin_type} · {wallet.network}</span>
                          <span style={{ fontFamily: 'monospace', fontSize: 12, color: '#ccc', flex: 1, textAlign: 'center', letterSpacing: '0.03em' }}>{wallet.wallet_address}</span>
                          <button
                            onClick={() => copy(copyKey, wallet.wallet_address)}
                            style={{ background: copiedKey === copyKey ? 'rgba(34,197,94,0.15)' : 'rgba(255,255,255,0.06)', border: 'none', borderRadius: 5, cursor: 'pointer', color: copiedKey === copyKey ? '#22C55E' : '#888', fontSize: 11, fontWeight: 700, padding: '4px 10px', flexShrink: 0, transition: 'all 0.15s' }}
                          >{copiedKey === copyKey ? '✓ Copied' : 'Copy'}</button>
                        </div>
                      ) : (
                        <span style={{ fontSize: 11, color: '#333', flex: 1, textAlign: 'center' }}>No wallet set</span>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {/* WEEKLY ───────────────────────────────────────────────────────── */}
        {tab === 'weekly' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {fridays.map(friday => {
              const dateStr = toYMD(friday)
              const days    = daysUntil(dateStr)
              const allPaid = weeklyModels.every(m => isPaid(m.model, dateStr))
              const c       = chip(days, allPaid)
              return (
                <div key={dateStr} style={{ background: allPaid ? 'rgba(34,197,94,0.05)' : CARD, border: `1px solid ${allPaid ? 'rgba(34,197,94,0.2)' : BORDER}`, borderRadius: 12, overflow: 'hidden' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '13px 18px', borderBottom: `1px solid ${BORDER}` }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <span style={{ fontSize: 14, fontWeight: 700 }}>{fmtLong(dateStr)}</span>
                      <span style={{ fontSize: 12, color: MUTED }}>${weeklyModels.reduce((s,m)=>s+m.amount,0).toLocaleString()} total</span>
                    </div>
                    <span style={{ fontSize: 11, fontWeight: 600, padding: '3px 10px', borderRadius: 4, background: c.bg, color: c.color }}>{allPaid ? 'All paid' : c.text}</span>
                  </div>
                  <div style={{ padding: '6px 0' }}>
                    {weeklyModels.map(m => {
                      const paid = isPaid(m.model, dateStr)
                      const at   = paidAt(m.model, dateStr)
                      const busy = toggling.has(`${m.model}|||${dateStr}`)
                      return (
                        <div key={m.model} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '11px 18px', opacity: paid ? 0.6 : 1 }}>
                          <Checkbox paid={paid} busy={busy} onClick={() => toggle(m.model, dateStr, m.amount)} />
                          <div style={{ width: 8, height: 8, borderRadius: '50%', background: modelColor[m.model] ?? '#888', flexShrink: 0 }} />
                          <span style={{ fontWeight: 600, fontSize: 14, minWidth: 80, textDecoration: paid ? 'line-through' : 'none', color: paid ? '#888' : '#fff' }}>{m.model}</span>
                          <span style={{ fontWeight: 700, fontSize: 14, color: paid ? '#888' : '#fff' }}>${m.amount.toLocaleString()}</span>
                          {paid && at && <span style={{ fontSize: 12, color: '#22C55E', marginLeft: 'auto' }}>✓ Paid {fmtPaid(at)}</span>}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* MONTHLY ──────────────────────────────────────────────────────── */}
        {tab === 'monthly' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {monthlyDates.map(m => {
              const paid = isPaid(m.model, m.date)
              const at   = paidAt(m.model, m.date)
              const busy = toggling.has(`${m.model}|||${m.date}`)
              const days = daysUntil(m.date)
              const c    = chip(days, paid)
              return (
                <div key={m.model} style={{ background: paid ? 'rgba(34,197,94,0.05)' : CARD, border: `1px solid ${paid ? 'rgba(34,197,94,0.2)' : BORDER}`, borderRadius: 10, padding: '16px 18px', display: 'flex', alignItems: 'center', gap: 14, opacity: paid ? 0.7 : 1 }}>
                  <Checkbox paid={paid} busy={busy} onClick={() => toggle(m.model, m.date, m.amount)} />
                  <div style={{ width: 10, height: 10, borderRadius: '50%', background: modelColor[m.model] ?? '#888', flexShrink: 0 }} />
                  <span style={{ fontWeight: 700, fontSize: 15, minWidth: 90, textDecoration: paid ? 'line-through' : 'none', color: paid ? '#888' : '#fff' }}>{m.model}</span>
                  <span style={{ fontWeight: 700, fontSize: 15, color: paid ? '#888' : '#fff', minWidth: 64 }}>${m.amount.toLocaleString()}</span>
                  <span style={{ fontSize: 12, color: MUTED, minWidth: 160 }}>Every {ordinal(m.day)} of the month</span>
                  <span style={{ fontSize: 13, color: '#aaa' }}>{fmtLong(m.date)}</span>
                  <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 10 }}>
                    {paid && at && <span style={{ fontSize: 12, color: '#22C55E' }}>✓ Paid {fmtPaid(at)}</span>}
                    <span style={{ fontSize: 11, fontWeight: 600, padding: '3px 10px', borderRadius: 4, background: c.bg, color: c.color }}>{c.text}</span>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* WALLETS ──────────────────────────────────────────────────────── */}
        {tab === 'wallets' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 14 }}>
            {allSalaryModels.map(model => {
              const wallet = wallets.find(w => w.model_name === model)
              const isEdit = editingWallet === model
              const copied = copiedKey === model

              return (
                <div key={model} style={{ background: CARD, border: `1px solid ${isEdit ? '#8B5CF6' : BORDER}`, borderRadius: 12, overflow: 'hidden', transition: 'border-color 0.15s' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '13px 16px', borderBottom: `1px solid ${BORDER}` }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div style={{ width: 8, height: 8, borderRadius: '50%', background: modelColor[model] ?? '#888' }} />
                      <span style={{ fontWeight: 700, fontSize: 14 }}>{model}</span>
                      {wallet?.coin_type && <span style={{ fontSize: 10, padding: '1px 7px', borderRadius: 3, background: 'rgba(139,92,246,0.15)', color: '#8B5CF6', fontWeight: 700 }}>{wallet.coin_type}</span>}
                      {wallet?.network  && <span style={{ fontSize: 10, color: MUTED }}>{wallet.network}</span>}
                    </div>
                    <button onClick={() => isEdit ? setEditingWallet(null) : openEdit(model)} style={{ fontSize: 12, color: isEdit ? '#EF4444' : '#8B5CF6', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600 }}>
                      {isEdit ? 'Cancel' : wallet?.wallet_address ? 'Edit' : '+ Add'}
                    </button>
                  </div>
                  <div style={{ padding: '14px 16px' }}>
                    {isEdit ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <select value={draft.coin_type} onChange={e => { const c = e.target.value; setDraft(d => ({ ...d, coin_type: c, network: (NETWORK_OPTIONS[c] ?? ['ERC20'])[0] })) }}
                            style={{ flex: 1, background: CARD2, border: `1px solid ${BORDER}`, borderRadius: 6, color: '#fff', padding: '7px 10px', fontSize: 13 }}>
                            {COIN_OPTIONS.map(c => <option key={c} value={c}>{c}</option>)}
                          </select>
                          <select value={draft.network} onChange={e => setDraft(d => ({ ...d, network: e.target.value }))}
                            style={{ flex: 1, background: CARD2, border: `1px solid ${BORDER}`, borderRadius: 6, color: '#fff', padding: '7px 10px', fontSize: 13 }}>
                            {(NETWORK_OPTIONS[draft.coin_type] ?? ['ERC20']).map(n => <option key={n} value={n}>{n}</option>)}
                          </select>
                        </div>
                        <input value={draft.wallet_address} onChange={e => setDraft(d => ({ ...d, wallet_address: e.target.value }))} placeholder="Wallet address"
                          style={{ background: CARD2, border: `1px solid ${BORDER}`, borderRadius: 6, color: '#fff', padding: '9px 10px', fontSize: 12, fontFamily: 'monospace', width: '100%', boxSizing: 'border-box' }} />
                        {walletError && editingWallet === model && (
                          <div style={{ fontSize: 12, color: '#EF4444', padding: '6px 10px', background: 'rgba(239,68,68,0.1)', borderRadius: 6, border: '1px solid rgba(239,68,68,0.25)' }}>
                            {walletError}
                          </div>
                        )}
                        <button onClick={saveWallet} disabled={savingWallet} style={{ background: '#8B5CF6', border: 'none', borderRadius: 6, color: '#fff', padding: '9px 0', fontSize: 13, fontWeight: 700, cursor: savingWallet ? 'wait' : 'pointer' }}>
                          {savingWallet ? 'Saving…' : 'Save Wallet'}
                        </button>
                      </div>
                    ) : wallet?.wallet_address ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontFamily: 'monospace', fontSize: 12, color: '#bbb', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{wallet.wallet_address}</span>
                        <button onClick={() => copy(model, wallet.wallet_address)} style={{ background: copied ? 'rgba(34,197,94,0.15)' : 'rgba(255,255,255,0.06)', border: 'none', borderRadius: 5, color: copied ? '#22C55E' : '#888', padding: '5px 10px', fontSize: 11, cursor: 'pointer', fontWeight: 600, flexShrink: 0, transition: 'all 0.15s' }}>
                          {copied ? '✓ Copied' : 'Copy'}
                        </button>
                      </div>
                    ) : (
                      <span style={{ fontSize: 12, color: MUTED }}>No wallet added — click + Add</span>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

// ── Shared sub-components ─────────────────────────────────────────────────────
function Checkbox({ paid, busy, onClick }: { paid: boolean; busy: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} disabled={busy} style={{ width: 22, height: 22, borderRadius: 5, border: `2px solid ${paid ? '#22C55E' : '#333'}`, background: paid ? '#22C55E' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: busy ? 'wait' : 'pointer', flexShrink: 0, transition: 'all 0.15s' }}>
      {paid && <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#000" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>}
    </button>
  )
}

function Stat({ label, value, sub, accent }: { label: string; value: string; sub: string; accent: string }) {
  return (
    <div>
      <div style={{ fontSize: 11, color: MUTED, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 4 }}>{label}</div>
      <div style={{ fontSize: 20, fontWeight: 700, color: accent }}>{value}</div>
      <div style={{ fontSize: 11, color: MUTED, marginTop: 2 }}>{sub}</div>
    </div>
  )
}
