'use client'

import { useState, useEffect, useCallback, useRef } from 'react'

// ── Theme ──────────────────────────────────────────────────────────────────────
const BG     = '#0a0a0a'
const CARD   = '#111111'
const CARD2  = '#161616'
const BORDER = '#1e1e1e'
const ORANGE = '#F97316'
const GREEN  = '#22C55E'
const RED    = '#EF4444'
const MUTED  = '#555'

// ── Types ──────────────────────────────────────────────────────────────────────
interface DailyLog {
  id: string
  log_date: string
  hours: number
  revenue: number
  total_commission: number
  shift_bonus: number
  pay: number
  bonus_750: boolean
  bonus_1000: boolean
}

interface WeeklyPay {
  id: string
  year: number
  week_number: number
  week_label: string
  total_pay: number
  deductions: number | null
  deduction_note: string | null
  paid: boolean
}

// ── Helpers ────────────────────────────────────────────────────────────────────
const fmt  = (n: number) => '$' + (n || 0).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
const fmtG = (n: number) => '$' + (n || 0).toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ',')

function todayStr() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function formatDate(s: string) {
  const d = new Date(s + 'T12:00:00')
  return d.toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' })
}

function calcPay(grossRevenue: number, hours: number, teamType: string) {
  if (teamType === 'Serbians') {
    const net        = grossRevenue * 0.8
    const commission = net * 0.12
    return { net, commission, hourlyPay: 0, bonus: 0, total: commission }
  }
  if (teamType === 'Marketing') {
    const hourlyPay = hours * 2
    return { net: 0, commission: 0, hourlyPay, bonus: 0, total: hourlyPay }
  }
  // Chatting (default)
  const net        = grossRevenue * 0.8
  const commission = net * 0.03
  const hourlyPay  = hours * 2
  const bonus      = grossRevenue >= 1000 ? 25 : grossRevenue >= 750 ? 15 : 0
  const total      = commission + hourlyPay + bonus
  return { net, commission, hourlyPay, bonus, total }
}

// ── Main Page ──────────────────────────────────────────────────────────────────
export default function StaffPortalPage() {
  const [step, setStep]             = useState<'login' | 'portal'>('login')
  const [username, setUsername]     = useState('')
  const [password, setPassword]     = useState('')
  const [showPw, setShowPw]         = useState(false)
  const [loginError, setLoginError] = useState('')
  const [loggingIn, setLoggingIn]   = useState(false)

  // Session
  const [staffName, setStaffName]   = useState('')
  const [cryptoAddr, setCryptoAddr] = useState('')
  const [team, setTeam]             = useState('Chatting')

  // Portal state
  const [dailyLogs, setDailyLogs]       = useState<DailyLog[]>([])
  const [weeklyPay, setWeeklyPay]       = useState<WeeklyPay[]>([])
  const [logDate, setLogDate]           = useState(todayStr)
  const [hours, setHours]               = useState('')
  const [revenue, setRevenue]           = useState('')
  const [submitting, setSubmitting]     = useState(false)
  const [submitResult, setSubmitResult] = useState<{ type: 'success' | 'error'; msg: string } | null>(null)
  const [copiedAddr, setCopiedAddr]     = useState(false)
  // Inline edit state
  const [editingLogId, setEditingLogId]   = useState<string | null>(null)
  const [editHoursVal, setEditHoursVal]   = useState('')
  const [editRevVal, setEditRevVal]       = useState('')
  const [editSaving, setEditSaving]       = useState(false)
  const [editingWallet, setEditingWallet] = useState(false)
  const [walletInput, setWalletInput]     = useState('')
  const [walletSaving, setWalletSaving]   = useState(false)
  const [walletStatus, setWalletStatus]   = useState<{ type: 'success' | 'error'; msg: string } | null>(null)

  // Manager-specific state
  const [mgTeam1, setMgTeam1]           = useState('')
  const [mgTeam2, setMgTeam2]           = useState('')
  const [mgTeam3, setMgTeam3]           = useState('')
  const [mgSubmitting, setMgSubmitting] = useState(false)
  const [mgResult, setMgResult]         = useState<{ type: 'success' | 'error'; msg: string } | null>(null)
  const [mgWeekOffset, setMgWeekOffset] = useState(0)

  const formRef = useRef<HTMLDivElement>(null)

  // Restore session from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem('staff-portal-session')
      if (saved) {
        const { name, address, team: savedTeam } = JSON.parse(saved)
        if (name) {
          setStaffName(name)
          setCryptoAddr(address ?? '')
          setTeam(savedTeam ?? 'Chatting')
          setStep('portal')
        }
      }
    } catch {}
  }, [])

  const loadPortalData = useCallback(async (name: string) => {
    const res  = await fetch(`/api/staff-portal?name=${encodeURIComponent(name)}`)
    const json = await res.json()
    if (!json.error) {
      setDailyLogs(json.dailyLogs ?? [])
      setWeeklyPay(json.weeklyPay ?? [])
      // Sync team from server — self-heals stale localStorage sessions
      if (json.team) {
        setTeam(json.team)
        try {
          const saved = localStorage.getItem('staff-portal-session')
          if (saved) {
            const session = JSON.parse(saved)
            localStorage.setItem('staff-portal-session', JSON.stringify({ ...session, team: json.team }))
          }
        } catch {}
      }
    }
  }, [])

  useEffect(() => {
    if (step === 'portal' && staffName) loadPortalData(staffName)
  }, [step, staffName, loadPortalData])

  // ── Login ──────────────────────────────────────────────────────────────────
  async function handleLogin() {
    if (!username.trim()) { setLoginError('Please enter your username.'); return }
    if (!password)        { setLoginError('Please enter your password.');  return }
    setLoginError('')
    setLoggingIn(true)
    const res  = await fetch('/api/staff-portal', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ action: 'login', username: username.trim(), password }),
    })
    const json = await res.json()
    setLoggingIn(false)

    if (!res.ok) {
      setLoginError(json.error ?? 'Login failed — check your username and password.')
      return
    }

    const name      = json.staff_name     as string
    const address   = json.crypto_address as string | null
    const userTeam  = (json.team as string | undefined) ?? 'Chatting'
    setStaffName(name)
    setCryptoAddr(address ?? '')
    setTeam(userTeam)
    localStorage.setItem('staff-portal-session', JSON.stringify({ name, address: address ?? '', team: userTeam }))
    setStep('portal')
  }

  function handleLogout() {
    localStorage.removeItem('staff-portal-session')
    setStep('login')
    setUsername(''); setPassword(''); setStaffName(''); setCryptoAddr(''); setTeam('Chatting')
    setDailyLogs([]); setWeeklyPay([])
  }

  // ── Update wallet ──────────────────────────────────────────────────────────
  async function saveWallet() {
    setWalletSaving(true)
    setWalletStatus(null)
    const res = await fetch('/api/staff-portal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'update_wallet', staff_name: staffName, crypto_address: walletInput }),
    })
    const json = await res.json()
    setWalletSaving(false)
    if (!res.ok) {
      setWalletStatus({ type: 'error', msg: json.error ?? 'Failed to save wallet' })
    } else {
      const newAddr = walletInput.trim()
      setCryptoAddr(newAddr)
      localStorage.setItem('staff-portal-session', JSON.stringify({ name: staffName, address: newAddr, team }))
      setEditingWallet(false)
      setWalletInput('')
      setWalletStatus({ type: 'success', msg: '✓ Wallet address updated' })
    }
  }

  // ── Inline edit helpers ────────────────────────────────────────────────────
  function startInlineEdit(log: DailyLog) {
    setEditingLogId(log.id)
    setEditHoursVal(log.hours > 0 ? String(log.hours) : '')
    setEditRevVal(log.revenue > 0 ? String(log.revenue) : '')
  }

  async function saveInlineEdit(log: DailyLog) {
    setEditSaving(true)
    const res = await fetch('/api/staff-portal', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({
        staff_name:     staffName,
        crypto_address: cryptoAddr,
        hours:          parseFloat(editHoursVal) || 0,
        revenue:        parseFloat(editRevVal)   || 0,
        log_date:       log.log_date,
        team,
      }),
    })
    setEditSaving(false)
    if (res.ok) {
      setEditingLogId(null)
      loadPortalData(staffName)
    }
  }

  // ── Submit daily log ───────────────────────────────────────────────────────
  async function handleSubmit() {
    setSubmitResult(null)
    if (!logDate) { setSubmitResult({ type: 'error', msg: 'Please select a date.' }); return }
    if (team === 'Marketing') {
      if (!hoursVal) { setSubmitResult({ type: 'error', msg: 'Please enter your hours worked.' }); return }
    } else if (team === 'Serbians') {
      if (!grossVal) { setSubmitResult({ type: 'error', msg: 'Please enter your revenue.' }); return }
    } else {
      if (!hoursVal && !grossVal) { setSubmitResult({ type: 'error', msg: 'Enter at least your hours or revenue.' }); return }
    }

    setSubmitting(true)
    const res  = await fetch('/api/staff-portal', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({
        staff_name:     staffName,
        crypto_address: cryptoAddr,
        hours:          parseFloat(hours)   || 0,
        revenue:        parseFloat(revenue) || 0,
        log_date:       logDate,
        team,
      }),
    })
    const json = await res.json()
    setSubmitting(false)

    if (!res.ok) {
      setSubmitResult({ type: 'error', msg: json.error ?? 'Submit failed' })
    } else {
      setSubmitResult({
        type: 'success',
        msg:  `Logged! Today's pay: ${fmt(json.dailyPay)} · Week total: ${fmt(json.weekTotal)}`,
      })
      setHours(''); setRevenue('')
      loadPortalData(staffName)
    }
  }

  // ── Manager helpers ────────────────────────────────────────────────────────
  function getISOWeek(date: Date): { year: number; week: number } {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
    d.setUTCDate(d.getUTCDate() + 3 - (d.getUTCDay() + 6) % 7)
    const jan4 = new Date(Date.UTC(d.getUTCFullYear(), 0, 4))
    const week = 1 + Math.round(((d.getTime() - jan4.getTime()) / 86400000 - 3 + (jan4.getUTCDay() + 6) % 7) / 7)
    return { year: d.getUTCFullYear(), week }
  }

  function isoWeekMonday(year: number, week: number): Date {
    const jan4 = new Date(Date.UTC(year, 0, 4))
    const dow  = jan4.getUTCDay() || 7
    return new Date(jan4.getTime() - (dow - 1) * 86400000 + (week - 1) * 7 * 86400000)
  }

  function weeksInMonth(year: number, month: number): number {
    let count = 0
    for (let w = 1; w <= 53; w++) {
      const mon = isoWeekMonday(year, w)
      if (mon.getUTCFullYear() > year) break
      if (mon.getUTCFullYear() === year && mon.getUTCMonth() === month) count++
    }
    return count || 4
  }

  function getMgWeek(): { year: number; week: number; monday: Date } {
    const base = new Date()
    base.setDate(base.getDate() + mgWeekOffset * 7)
    const { year, week } = getISOWeek(base)
    const monday = isoWeekMonday(year, week)
    return { year, week, monday }
  }

  async function submitManagerWeek() {
    const { year, week } = getMgWeek()
    setMgSubmitting(true)
    setMgResult(null)
    const res = await fetch('/api/staff-portal', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({
        action:      'manager_weekly',
        staff_name:  staffName,
        year,
        week_number: week,
        team1_sales: parseFloat(mgTeam1) || 0,
        team2_sales: parseFloat(mgTeam2) || 0,
        team3_sales: parseFloat(mgTeam3) || 0,
      }),
    })
    const json = await res.json()
    setMgSubmitting(false)
    if (!res.ok) {
      setMgResult({ type: 'error', msg: json.error ?? 'Submission failed' })
    } else {
      setMgResult({ type: 'success', msg: `Saved! Your pay this week: ${fmt(json.weekPay)} (${json.weeksInMonth} weeks in month)` })
      setMgTeam1(''); setMgTeam2(''); setMgTeam3('')
      loadPortalData(staffName)
    }
  }

  const MONTH_NAMES_SHORT = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']

  // ── Pay preview ────────────────────────────────────────────────────────────
  const grossVal  = parseFloat(revenue) || 0
  const hoursVal  = parseFloat(hours)   || 0
  const preview   = calcPay(grossVal, hoursVal, team)
  const hasInput  = team === 'Marketing' ? hoursVal > 0 : team === 'Serbians' ? grossVal > 0 : (grossVal > 0 || hoursVal > 0)
  const canSubmit = !submitting && hasInput

  const todayLog = dailyLogs.find(l => l.log_date === logDate)

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div style={{ background: BG, minHeight: '100vh', color: '#fff', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      <style>{`
        * { box-sizing: border-box; }
        input, select { font-family: inherit; }
        ::placeholder { color: #444; }
        @keyframes fadeIn { from { opacity:0; transform:translateY(8px) } to { opacity:1; transform:translateY(0) } }
        .fadein { animation: fadeIn 0.25s ease forwards; }
      `}</style>

      {/* ── LOGIN ── */}
      {step === 'login' && (
        <div style={{ maxWidth: 420, margin: '0 auto', padding: '60px 20px' }} className="fadein">

          {/* Logo */}
          <div style={{ textAlign: 'center', marginBottom: 36 }}>
            <div style={{
              width: 56, height: 56, borderRadius: 14,
              background: `${ORANGE}20`, border: `1.5px solid ${ORANGE}50`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              margin: '0 auto 14px', fontSize: 26,
            }}>💼</div>
            <h1 style={{ fontSize: 24, fontWeight: 800, margin: '0 0 6px', letterSpacing: -0.5 }}>Staff Portal</h1>
            <p style={{ color: MUTED, fontSize: 14, margin: 0 }}>Log your shifts and track your pay</p>
          </div>

          <div style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 16, padding: '28px 24px' }}>

            {/* Username */}
            <div style={{ marginBottom: 16 }}>
              <label style={lblStyle}>Username</label>
              <input
                type="text"
                value={username}
                onChange={e => setUsername(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleLogin()}
                placeholder="your username"
                style={{ ...inputStyle, textTransform: 'lowercase' }}
                autoFocus
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
              />
            </div>

            {/* Password */}
            <div style={{ marginBottom: 24 }}>
              <label style={lblStyle}>Password</label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showPw ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleLogin()}
                  placeholder="••••••••"
                  style={{ ...inputStyle, paddingRight: 44 }}
                />
                <button
                  type="button"
                  onClick={() => setShowPw(p => !p)}
                  style={{
                    position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)',
                    background: 'none', border: 'none', color: MUTED, cursor: 'pointer', fontSize: 13, padding: 4,
                  }}
                >
                  {showPw ? '🙈' : '👁'}
                </button>
              </div>
            </div>

            {loginError && (
              <div style={{
                background: `${RED}18`, border: `1px solid ${RED}44`,
                borderRadius: 8, padding: '10px 14px', marginBottom: 16,
                color: RED, fontSize: 13,
              }}>
                {loginError}
              </div>
            )}

            <button
              onClick={handleLogin}
              disabled={loggingIn}
              style={{
                width: '100%', padding: '13px', borderRadius: 10, border: 'none',
                background: loggingIn ? '#333' : ORANGE,
                color: '#fff', fontSize: 15, fontWeight: 800,
                cursor: loggingIn ? 'not-allowed' : 'pointer', letterSpacing: 0.2,
              }}
            >
              {loggingIn ? 'Signing in…' : 'Sign In →'}
            </button>

            <p style={{ color: MUTED, fontSize: 12, textAlign: 'center', margin: '16px 0 0' }}>
              Your login is set up by your manager. Contact them if you need access.
            </p>
          </div>
        </div>
      )}

      {/* ── PORTAL ── */}
      {step === 'portal' && (
        <div style={{ maxWidth: 600, margin: '0 auto', padding: '24px 16px 60px' }} className="fadein">

          {/* Header */}
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            marginBottom: 24, flexWrap: 'wrap', gap: 10,
          }}>
            <div>
              <h1 style={{ fontSize: 22, fontWeight: 800, margin: '0 0 4px', letterSpacing: -0.5 }}>
                👋 Hey, {staffName}
              </h1>
              <p style={{ color: MUTED, fontSize: 13, margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                Log your shift below to update your pay
                {team && (
                  <span style={{
                    background: team === 'Chatting' ? '#3B82F620' : team === 'Marketing' ? `${ORANGE}20` : `${GREEN}20`,
                    border: `1px solid ${team === 'Chatting' ? '#3B82F6' : team === 'Marketing' ? ORANGE : GREEN}44`,
                    borderRadius: 999, padding: '1px 9px',
                    color: team === 'Chatting' ? '#3B82F6' : team === 'Marketing' ? ORANGE : GREEN,
                    fontSize: 11, fontWeight: 700,
                  }}>
                    {team}
                  </span>
                )}
              </p>
            </div>
            <button
              onClick={handleLogout}
              style={{
                background: 'transparent', border: `1px solid ${BORDER}`,
                borderRadius: 8, color: MUTED, fontSize: 12, padding: '7px 14px', cursor: 'pointer',
              }}
            >
              Sign out
            </button>
          </div>

          {/* Wallet address chip + edit */}
          <div style={{
            background: CARD, border: `1px solid ${BORDER}`, borderRadius: 10,
            padding: '14px 16px', marginBottom: 20,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: cryptoAddr || editingWallet ? 10 : 0 }}>
              <p style={{ color: MUTED, fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, margin: 0 }}>Your Wallet</p>
              {!editingWallet && (
                <button
                  onClick={() => { setEditingWallet(true); setWalletInput(cryptoAddr); setWalletStatus(null) }}
                  style={{
                    background: 'transparent', border: `1px solid ${BORDER}`,
                    borderRadius: 6, color: MUTED, fontSize: 11, fontWeight: 600,
                    padding: '3px 10px', cursor: 'pointer',
                  }}
                >
                  {cryptoAddr ? 'Update' : '+ Add Wallet'}
                </button>
              )}
            </div>

            {walletStatus && !editingWallet && (
              <div style={{
                background: walletStatus.type === 'success' ? `${GREEN}18` : `${RED}18`,
                border: `1px solid ${walletStatus.type === 'success' ? GREEN : RED}44`,
                borderRadius: 7, padding: '8px 12px', marginBottom: 8,
                color: walletStatus.type === 'success' ? GREEN : RED, fontSize: 12, fontWeight: 600,
              }}>
                {walletStatus.msg}
              </div>
            )}

            {editingWallet ? (
              <div>
                <input
                  value={walletInput}
                  onChange={e => setWalletInput(e.target.value)}
                  placeholder="0x… or wallet address"
                  autoFocus
                  style={{
                    width: '100%', background: '#0d0d0d', border: `1px solid ${BORDER}`,
                    borderRadius: 8, color: '#fff', fontSize: 13, padding: '10px 12px',
                    outline: 'none', boxSizing: 'border-box', fontFamily: 'monospace',
                    marginBottom: 10,
                  }}
                />
                {walletStatus && (
                  <div style={{
                    background: walletStatus.type === 'success' ? `${GREEN}18` : `${RED}18`,
                    border: `1px solid ${walletStatus.type === 'success' ? GREEN : RED}44`,
                    borderRadius: 7, padding: '8px 12px', marginBottom: 10,
                    color: walletStatus.type === 'success' ? GREEN : RED, fontSize: 12, fontWeight: 600,
                  }}>
                    {walletStatus.msg}
                  </div>
                )}
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    onClick={saveWallet}
                    disabled={walletSaving}
                    style={{
                      background: ORANGE, color: '#fff', border: 'none',
                      borderRadius: 8, padding: '9px 20px', fontSize: 13, fontWeight: 700,
                      cursor: walletSaving ? 'not-allowed' : 'pointer',
                    }}
                  >
                    {walletSaving ? 'Saving…' : 'Save Wallet'}
                  </button>
                  <button
                    onClick={() => { setEditingWallet(false); setWalletStatus(null) }}
                    style={{
                      background: 'transparent', border: `1px solid ${BORDER}`,
                      borderRadius: 8, color: MUTED, fontSize: 13, fontWeight: 600,
                      padding: '9px 16px', cursor: 'pointer',
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : cryptoAddr ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <p style={{ color: '#aaa', fontSize: 12, fontFamily: 'monospace', margin: 0, wordBreak: 'break-all', lineHeight: 1.5, flex: 1 }}>{cryptoAddr}</p>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(cryptoAddr).then(() => {
                      setCopiedAddr(true)
                      setTimeout(() => setCopiedAddr(false), 2000)
                    })
                  }}
                  style={{
                    flexShrink: 0, padding: '6px 12px', borderRadius: 7, cursor: 'pointer',
                    background: copiedAddr ? `${GREEN}20` : '#1a1a1a',
                    border: `1px solid ${copiedAddr ? GREEN : BORDER}`,
                    color: copiedAddr ? GREEN : '#888',
                    fontSize: 12, fontWeight: 700, transition: 'all 0.15s',
                  }}
                >
                  {copiedAddr ? '✓ Copied' : 'Copy'}
                </button>
              </div>
            ) : (
              <p style={{ color: MUTED, fontSize: 13, margin: 0 }}>No wallet set — click &quot;+ Add Wallet&quot; to add yours.</p>
            )}
          </div>

          {/* ── Pay Summary ── */}
          {weeklyPay.length > 0 && (() => {
            const netPay   = (w: WeeklyPay) => w.total_pay - (w.deductions ?? 0)
            const unpaid   = weeklyPay.filter(w => !w.paid)
            const totalOwed = unpaid.reduce((s, w) => s + netPay(w), 0)
            return (
              <div style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 14, overflow: 'hidden', marginBottom: 20 }}>
                <div style={{ padding: '16px 20px', borderBottom: `1px solid ${BORDER}`, background: '#0d0d0d', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <h2 style={{ margin: 0, fontSize: 15, fontWeight: 800 }}>💰 Your Pay</h2>
                  {unpaid.length > 0 && (
                    <span style={{ background: `${ORANGE}18`, border: `1px solid ${ORANGE}44`, borderRadius: 999, padding: '3px 12px', color: ORANGE, fontSize: 12, fontWeight: 700 }}>
                      {unpaid.length} week{unpaid.length !== 1 ? 's' : ''} unpaid
                    </span>
                  )}
                </div>

                {/* Total owed hero */}
                {unpaid.length > 0 && (
                  <div style={{ padding: '20px', borderBottom: `1px solid ${BORDER}`, background: `${ORANGE}06` }}>
                    <p style={{ color: MUTED, fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, margin: '0 0 6px' }}>Total Owed to You</p>
                    <p style={{ color: ORANGE, fontSize: 40, fontWeight: 900, fontFamily: 'monospace', letterSpacing: -2, margin: 0, lineHeight: 1 }}>
                      {fmt(totalOwed)}
                    </p>
                    <p style={{ color: MUTED, fontSize: 12, margin: '6px 0 0' }}>Across {unpaid.length} unpaid week{unpaid.length !== 1 ? 's' : ''}</p>
                  </div>
                )}

                {/* Week-by-week rows */}
                <div>
                  {weeklyPay.map((w, i) => {
                    const isLast       = i === weeklyPay.length - 1
                    const hasDeduction = (w.deductions ?? 0) > 0
                    return (
                      <div key={w.id} style={{
                        padding: '14px 20px',
                        borderBottom: isLast ? 'none' : `1px solid ${BORDER}`,
                        display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12,
                        background: !w.paid && i === 0 ? `${ORANGE}05` : 'transparent',
                      }}>
                        <div>
                          <p style={{ color: '#fff', fontSize: 13, fontWeight: 700, margin: 0 }}>
                            {i === 0 ? 'This Week' : `Week ${w.week_number}, ${w.year}`}
                          </p>
                          <p style={{ color: MUTED, fontSize: 11, margin: '2px 0 0' }}>
                            {w.week_label?.split('|')[1]?.trim() ?? `${w.year} week ${w.week_number}`}
                          </p>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0 }}>
                          <div style={{ textAlign: 'right' }}>
                            {/* Earned (struck through if deduction) */}
                            {hasDeduction && (
                              <p style={{ color: MUTED, fontSize: 12, fontFamily: 'monospace', margin: '0 0 2px', textDecoration: 'line-through' }}>
                                {fmt(w.total_pay)}
                              </p>
                            )}
                            {/* Deduction line in red */}
                            {hasDeduction && (
                              <p style={{ color: RED, fontSize: 12, fontWeight: 700, fontFamily: 'monospace', margin: '0 0 2px' }}>
                                −{fmt(w.deductions ?? 0)} deduction
                                {w.deduction_note && (
                                  <span style={{ color: MUTED, fontWeight: 400, marginLeft: 4 }}>({w.deduction_note})</span>
                                )}
                              </p>
                            )}
                            {/* Net / total pay */}
                            <p style={{
                              color: w.paid ? GREEN : ORANGE,
                              fontSize: 20, fontWeight: 900, fontFamily: 'monospace', letterSpacing: -0.5, margin: 0,
                            }}>
                              {fmt(netPay(w))}
                            </p>
                          </div>
                          <span style={{
                            background: w.paid ? `${GREEN}20` : `${ORANGE}18`,
                            border: `1px solid ${w.paid ? GREEN : ORANGE}44`,
                            borderRadius: 999, padding: '3px 10px',
                            color: w.paid ? GREEN : ORANGE,
                            fontSize: 11, fontWeight: 700, whiteSpace: 'nowrap',
                          }}>
                            {w.paid ? '✓ Paid' : 'Pending'}
                          </span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })()}

          {/* ── Manager Weekly Form ── */}
          {team === 'Manager' && (() => {
            const { year, week, monday } = getMgWeek()
            const sunday      = new Date(monday.getTime() + 6 * 86400000)
            const fmtDay      = (d: Date) => `${d.getUTCDate()} ${MONTH_NAMES_SHORT[d.getUTCMonth()]}`
            const wks         = weeksInMonth(year, monday.getUTCMonth())
            const fixedPay    = Math.round((600 / wks) * 100) / 100
            const existing    = weeklyPay.find(w => w.year === year && w.week_number === week)

            const t1 = parseFloat(mgTeam1) || 0
            const t2 = parseFloat(mgTeam2) || 0
            const t3 = parseFloat(mgTeam3) || 0
            const commission  = Math.round(((t1 + t2 + t3) * 0.8 * 0.02) * 100) / 100
            const totalWeekPay = Math.round((fixedPay + commission) * 100) / 100
            const hasAnyInput = t1 > 0 || t2 > 0 || t3 > 0

            const numInputStyle = { width: '100%', background: '#0d0d0d', border: `1px solid ${BORDER}`, borderRadius: 8, color: '#fff', fontSize: 15, padding: '10px 12px 10px 28px', outline: 'none', boxSizing: 'border-box' as const }

            return (
              <div style={{ marginBottom: 20 }}>
                {/* Summary cards */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
                  <div style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 12, padding: '16px 20px' }}>
                    <p style={{ color: MUTED, fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, margin: '0 0 6px' }}>Fixed Monthly Salary</p>
                    <p style={{ color: ORANGE, fontSize: 28, fontWeight: 900, fontFamily: 'monospace', margin: 0 }}>$600.00</p>
                    <p style={{ color: MUTED, fontSize: 11, margin: '4px 0 0' }}>{MONTH_NAMES_SHORT[monday.getUTCMonth()]} has {wks} weeks → <strong style={{ color: '#ccc' }}>{fmt(fixedPay)}/week</strong></p>
                  </div>
                  <div style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 12, padding: '16px 20px' }}>
                    <p style={{ color: MUTED, fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, margin: '0 0 6px' }}>This Week&apos;s Pay</p>
                    <p style={{ color: GREEN, fontSize: 28, fontWeight: 900, fontFamily: 'monospace', margin: 0 }}>{fmt(hasAnyInput ? totalWeekPay : fixedPay)}</p>
                    <p style={{ color: MUTED, fontSize: 11, margin: '4px 0 0' }}>Week {week} · {fmtDay(monday)} – {fmtDay(sunday)}</p>
                  </div>
                </div>

                {/* Week selector + 3-team inputs */}
                <div style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 14, overflow: 'hidden', marginBottom: 12 }}>
                  <div style={{ padding: '16px 20px', borderBottom: `1px solid ${BORDER}`, background: '#0d0d0d', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <h2 style={{ margin: 0, fontSize: 15, fontWeight: 800 }}>Submit Team Sales</h2>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <button onClick={() => setMgWeekOffset(o => o - 1)} style={{ background: '#1a1a1a', border: `1px solid ${BORDER}`, borderRadius: 6, color: '#aaa', width: 28, height: 28, cursor: 'pointer', fontSize: 14 }}>‹</button>
                      <span style={{ color: '#ccc', fontSize: 13, fontWeight: 600, minWidth: 120, textAlign: 'center' }}>Week {week} · {fmtDay(monday)} – {fmtDay(sunday)}</span>
                      <button onClick={() => setMgWeekOffset(o => Math.min(o + 1, 0))} disabled={mgWeekOffset === 0} style={{ background: '#1a1a1a', border: `1px solid ${BORDER}`, borderRadius: 6, color: mgWeekOffset === 0 ? '#333' : '#aaa', width: 28, height: 28, cursor: mgWeekOffset === 0 ? 'default' : 'pointer', fontSize: 14 }}>›</button>
                    </div>
                  </div>
                  <div style={{ padding: '20px' }}>
                    {existing && (
                      <p style={{ color: '#F59E0B', fontSize: 12, margin: '0 0 14px' }}>⚠️ Already submitted for this week — submitting again will update it.</p>
                    )}

                    {/* 3 team inputs */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 20 }}>
                      {([
                        { label: 'Team 1 Gross Sales', val: mgTeam1, set: setMgTeam1 },
                        { label: 'Team 2 Gross Sales', val: mgTeam2, set: setMgTeam2 },
                        { label: 'Team 3 Gross Sales', val: mgTeam3, set: setMgTeam3 },
                      ] as { label: string; val: string; set: (v: string) => void }[]).map(({ label, val, set }) => (
                        <div key={label}>
                          <label style={{ display: 'block', color: MUTED, fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 6 }}>{label} (USD)</label>
                          <div style={{ position: 'relative' }}>
                            <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: MUTED, fontSize: 14, pointerEvents: 'none' }}>$</span>
                            <input type="number" value={val} onChange={e => set(e.target.value)} placeholder="0.00" min="0" step="0.01" style={numInputStyle} />
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Pay breakdown preview */}
                    {hasAnyInput && (
                      <div style={{ background: `${ORANGE}08`, border: `1px solid ${ORANGE}30`, borderRadius: 10, padding: '14px 16px', marginBottom: 16 }}>
                        <p style={{ color: MUTED, fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, margin: '0 0 10px' }}>Pay Breakdown</p>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                          {t1 > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}><span style={{ color: MUTED }}>Team 1 · {fmtG(t1)} × 80% × 2%</span><span style={{ color: '#ccc', fontFamily: 'monospace' }}>{fmt(t1 * 0.8 * 0.02)}</span></div>}
                          {t2 > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}><span style={{ color: MUTED }}>Team 2 · {fmtG(t2)} × 80% × 2%</span><span style={{ color: '#ccc', fontFamily: 'monospace' }}>{fmt(t2 * 0.8 * 0.02)}</span></div>}
                          {t3 > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}><span style={{ color: MUTED }}>Team 3 · {fmtG(t3)} × 80% × 2%</span><span style={{ color: '#ccc', fontFamily: 'monospace' }}>{fmt(t3 * 0.8 * 0.02)}</span></div>}
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}><span style={{ color: MUTED }}>Fixed weekly ({MONTH_NAMES_SHORT[monday.getUTCMonth()]} ÷ {wks} wks)</span><span style={{ color: '#ccc', fontFamily: 'monospace' }}>{fmt(fixedPay)}</span></div>
                          <div style={{ height: 1, background: BORDER, margin: '4px 0' }} />
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                            <span style={{ color: '#fff', fontSize: 14, fontWeight: 800 }}>Total This Week</span>
                            <span style={{ color: GREEN, fontSize: 22, fontWeight: 900, fontFamily: 'monospace', letterSpacing: -0.5 }}>{fmt(totalWeekPay)}</span>
                          </div>
                        </div>
                      </div>
                    )}

                    {mgResult && (
                      <div style={{ background: mgResult.type === 'success' ? `${GREEN}18` : `${RED}18`, border: `1px solid ${mgResult.type === 'success' ? GREEN : RED}44`, borderRadius: 8, padding: '10px 14px', marginBottom: 14, color: mgResult.type === 'success' ? GREEN : RED, fontSize: 13, fontWeight: 600 }}>
                        {mgResult.msg}
                      </div>
                    )}
                    <button
                      onClick={submitManagerWeek}
                      disabled={mgSubmitting}
                      style={{ background: mgSubmitting ? '#1e1e1e' : ORANGE, color: mgSubmitting ? MUTED : '#fff', border: 'none', borderRadius: 10, padding: '12px 28px', fontSize: 14, fontWeight: 800, cursor: mgSubmitting ? 'not-allowed' : 'pointer', width: '100%' }}
                    >
                      {mgSubmitting ? 'Saving…' : 'Submit Week'}
                    </button>
                  </div>
                </div>
              </div>
            )
          })()}

          {/* ── Daily Log Form — hidden for managers ── */}
          {team !== 'Manager' && <div ref={formRef} style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 14, overflow: 'hidden', marginBottom: 20 }}>

            <div style={{ padding: '16px 20px', borderBottom: `1px solid ${BORDER}`, background: '#0d0d0d' }}>
              <h2 style={{ margin: 0, fontSize: 15, fontWeight: 800 }}>Log a Shift</h2>
              {todayLog && (
                <p style={{ color: '#F59E0B', fontSize: 12, margin: '4px 0 0' }}>
                  ⚠️ You already have an entry for this date — submitting will update it.
                </p>
              )}
            </div>

            <div style={{ padding: '20px' }}>
              {/* Date */}
              <div style={{ marginBottom: 16 }}>
                <label style={lblStyle}>Date</label>
                <input
                  type="date"
                  value={logDate}
                  onChange={e => setLogDate(e.target.value)}
                  max={todayStr()}
                  style={inputStyle}
                />
              </div>

              {/* Hours + Revenue — layout depends on team */}
              {team === 'Chatting' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 20 }}>
                  <div>
                    <label style={lblStyle}>Hours Worked</label>
                    <input type="number" value={hours} onChange={e => setHours(e.target.value)} placeholder="e.g. 8" min="0" step="0.5" style={inputStyle} />
                  </div>
                  <div>
                    <label style={lblStyle}>Revenue Earned (USD)</label>
                    <div style={{ position: 'relative' }}>
                      <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: MUTED, fontSize: 14, pointerEvents: 'none' }}>$</span>
                      <input type="number" value={revenue} onChange={e => setRevenue(e.target.value)} placeholder="0.00" min="0" step="0.01" style={{ ...inputStyle, paddingLeft: 26 }} />
                    </div>
                  </div>
                </div>
              )}
              {team === 'Serbians' && (
                <div style={{ marginBottom: 20 }}>
                  <label style={lblStyle}>Revenue Earned (USD)</label>
                  <div style={{ position: 'relative' }}>
                    <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: MUTED, fontSize: 14, pointerEvents: 'none' }}>$</span>
                    <input type="number" value={revenue} onChange={e => setRevenue(e.target.value)} placeholder="0.00" min="0" step="0.01" style={{ ...inputStyle, paddingLeft: 26 }} />
                  </div>
                  <p style={{ color: MUTED, fontSize: 11, margin: '6px 0 0' }}>Your pay is 12% of net revenue (after OF's 20% cut)</p>
                </div>
              )}
              {team === 'Marketing' && (
                <div style={{ marginBottom: 20 }}>
                  <label style={lblStyle}>Hours Worked</label>
                  <input type="number" value={hours} onChange={e => setHours(e.target.value)} placeholder="e.g. 8" min="0" step="0.5" style={inputStyle} />
                  <p style={{ color: MUTED, fontSize: 11, margin: '6px 0 0' }}>Your pay is $2 per hour</p>
                </div>
              )}

              {/* Pay Breakdown Preview */}
              <div style={{
                background: hasInput ? `${ORANGE}08` : CARD2,
                border: `1px solid ${hasInput ? ORANGE + '30' : BORDER}`,
                borderRadius: 12, padding: '16px', marginBottom: 16, transition: 'all 0.2s',
              }}>
                <p style={{ color: MUTED, fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, margin: '0 0 12px' }}>Pay Breakdown</p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {/* Serbians: gross → net → 12% commission */}
                  {team === 'Serbians' && grossVal > 0 && (
                    <>
                      <BreakdownRow label="Gross Revenue"    value={fmtG(grossVal)}          note="what you earned"    color="#fff"   />
                      <BreakdownRow label="Net Revenue"      value={fmtG(preview.net)}        note="80% after OF fees"  color="#aaa"   />
                      <BreakdownRow label="Commission (12%)" value={fmt(preview.commission)}  note="12% of net"         color={ORANGE} />
                    </>
                  )}

                  {/* Marketing: hours × $2 */}
                  {team === 'Marketing' && hoursVal > 0 && (
                    <BreakdownRow label="Hourly Pay" value={fmt(preview.hourlyPay)} note={`${hoursVal}hr × $2`} color={ORANGE} />
                  )}

                  {/* Chatting: full breakdown */}
                  {team === 'Chatting' && grossVal > 0 && (
                    <>
                      <BreakdownRow label="Gross Revenue"    value={fmtG(grossVal)}          note="what you earned"    color="#fff"   />
                      <BreakdownRow label="Net Revenue"      value={fmtG(preview.net)}        note="80% after OF fees"  color="#aaa"   />
                      <BreakdownRow label="Commission (3%)"  value={fmt(preview.commission)}  note="3% of net"          color={ORANGE} />
                    </>
                  )}
                  {team === 'Chatting' && hoursVal > 0 && (
                    <BreakdownRow label="Hourly Pay" value={fmt(preview.hourlyPay)} note={`${hoursVal}hr × $2`} color={ORANGE} />
                  )}
                  {team === 'Chatting' && grossVal > 0 && (
                    <BreakdownRow
                      label="Shift Bonus"
                      value={preview.bonus > 0 ? `+$${preview.bonus}` : '—'}
                      note={
                        grossVal >= 1000 ? '$1,000+ shift 🎉' :
                        grossVal >= 750  ? '$750+ shift ⭐' :
                        `$${(750 - grossVal).toFixed(0)} more for $15 bonus`
                      }
                      color={preview.bonus > 0 ? GREEN : MUTED}
                    />
                  )}

                  <div style={{ height: 1, background: BORDER, margin: '4px 0' }} />

                  <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
                    <span style={{ color: '#fff', fontSize: 14, fontWeight: 800 }}>Today&apos;s Pay</span>
                    <span style={{
                      color: hasInput ? GREEN : MUTED,
                      fontSize: 24, fontWeight: 900, fontFamily: 'monospace', letterSpacing: -1,
                    }}>
                      {fmt(hasInput ? preview.total : 0)}
                    </span>
                  </div>
                </div>
              </div>

              {submitResult && (
                <div style={{
                  background: submitResult.type === 'success' ? `${GREEN}18` : `${RED}18`,
                  border: `1px solid ${submitResult.type === 'success' ? GREEN : RED}44`,
                  borderRadius: 8, padding: '10px 14px', marginBottom: 14,
                  color: submitResult.type === 'success' ? GREEN : RED, fontSize: 13, fontWeight: 600,
                }}>
                  {submitResult.msg}
                </div>
              )}

              <button
                onClick={handleSubmit}
                disabled={!canSubmit}
                style={{
                  width: '100%', padding: '13px', borderRadius: 10, border: 'none',
                  background: canSubmit ? ORANGE : '#1e1e1e',
                  color:      canSubmit ? '#fff'  : MUTED,
                  fontSize: 15, fontWeight: 800,
                  cursor: canSubmit ? 'pointer' : 'not-allowed',
                  transition: 'all 0.15s',
                }}
              >
                {submitting ? 'Saving…' : todayLog ? 'Update This Shift' : 'Submit Shift'}
              </button>
            </div>
          </div>}

          {/* ── Recent Entries ── */}
          {dailyLogs.length > 0 && team !== 'Manager' && (
            <div style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 14, overflow: 'hidden' }}>
              <div style={{ padding: '14px 20px', borderBottom: `1px solid ${BORDER}`, background: '#0d0d0d' }}>
                <h3 style={{ margin: 0, fontSize: 14, fontWeight: 700 }}>Recent Entries</h3>
              </div>
              <div>
                {dailyLogs.slice(0, 14).map((log, i) => {
                  const isInlineEditing = editingLogId === log.id
                  const inlineInputStyle: React.CSSProperties = {
                    background: '#0d0d0d', border: `1px solid ${ORANGE}60`, borderRadius: 7,
                    color: '#fff', fontSize: 14, padding: '8px 10px', width: '100%', outline: 'none',
                    boxSizing: 'border-box',
                  }
                  return (
                    <div key={log.id} style={{
                      borderBottom: i < Math.min(dailyLogs.length, 14) - 1 ? `1px solid ${BORDER}` : 'none',
                      background: isInlineEditing ? `${ORANGE}08` : 'transparent',
                      transition: 'background 0.15s',
                    }}>
                      {/* Summary row */}
                      <div style={{ padding: '14px 20px', display: 'flex', alignItems: 'center', gap: 14 }}>
                        <div style={{ minWidth: 90 }}>
                          <p style={{ color: '#fff', fontSize: 13, fontWeight: 700, margin: 0 }}>{formatDate(log.log_date)}</p>
                        </div>
                        <div style={{ flex: 1, display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                          {log.hours > 0    && <Stat label="Hours"      value={`${log.hours}h`}              color="#aaa"   />}
                          {log.revenue > 0  && <Stat label="Revenue"    value={fmtG(log.revenue)}             color="#fff"   />}
                          {log.total_commission > 0 && <Stat label="Commission" value={fmt(log.total_commission)} color={ORANGE} />}
                          {log.shift_bonus > 0 && <Stat label="Bonus"   value={`+$${log.shift_bonus}`}        color={GREEN}  />}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0 }}>
                          <div style={{ textAlign: 'right' }}>
                            <p style={{ color: GREEN, fontSize: 18, fontWeight: 900, fontFamily: 'monospace', margin: 0, letterSpacing: -0.5 }}>{fmt(log.pay)}</p>
                            {(log.bonus_750 || log.bonus_1000) && (
                              <p style={{ color: log.bonus_1000 ? GREEN : '#F59E0B', fontSize: 10, fontWeight: 700, margin: '2px 0 0' }}>
                                {log.bonus_1000 ? '🎉 $1k+' : '⭐ $750+'}
                              </p>
                            )}
                          </div>
                          <button
                            onClick={() => isInlineEditing ? setEditingLogId(null) : startInlineEdit(log)}
                            style={{
                              padding: '6px 12px', borderRadius: 7,
                              border: `1px solid ${isInlineEditing ? ORANGE : BORDER}`,
                              background: isInlineEditing ? `${ORANGE}18` : '#1a1a1a',
                              color: isInlineEditing ? ORANGE : '#888',
                              fontSize: 12, fontWeight: 700, cursor: 'pointer', flexShrink: 0,
                              transition: 'all 0.15s',
                            }}
                          >
                            {isInlineEditing ? '✕ Cancel' : '✎ Edit'}
                          </button>
                        </div>
                      </div>

                      {/* Inline edit panel */}
                      {isInlineEditing && (
                        <div style={{
                          padding: '0 20px 16px',
                          borderTop: `1px solid ${ORANGE}30`,
                          background: `${ORANGE}06`,
                        }}>
                          <p style={{ color: ORANGE, fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, margin: '12px 0 10px' }}>
                            Edit entry for {formatDate(log.log_date)}
                          </p>
                          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
                            {team !== 'Marketing' && (
                              <div style={{ flex: '1 1 120px', minWidth: 100 }}>
                                <label style={{ display: 'block', color: MUTED, fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 5 }}>Revenue (USD)</label>
                                <div style={{ position: 'relative' }}>
                                  <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: MUTED, fontSize: 13, pointerEvents: 'none' }}>$</span>
                                  <input
                                    type="number"
                                    value={editRevVal}
                                    onChange={e => setEditRevVal(e.target.value)}
                                    placeholder="0.00"
                                    min="0" step="0.01"
                                    style={{ ...inlineInputStyle, paddingLeft: 24 }}
                                    autoFocus
                                  />
                                </div>
                              </div>
                            )}
                            {team !== 'Serbians' && (
                              <div style={{ flex: '1 1 100px', minWidth: 80 }}>
                                <label style={{ display: 'block', color: MUTED, fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 5 }}>Hours</label>
                                <input
                                  type="number"
                                  value={editHoursVal}
                                  onChange={e => setEditHoursVal(e.target.value)}
                                  placeholder="0"
                                  min="0" step="0.5"
                                  style={inlineInputStyle}
                                  autoFocus={team === 'Serbians'}
                                />
                              </div>
                            )}
                            <button
                              onClick={() => saveInlineEdit(log)}
                              disabled={editSaving}
                              style={{
                                padding: '8px 18px', borderRadius: 7, border: 'none',
                                background: editSaving ? '#333' : ORANGE,
                                color: editSaving ? MUTED : '#fff',
                                fontSize: 13, fontWeight: 800, cursor: editSaving ? 'not-allowed' : 'pointer',
                                flexShrink: 0, height: 38, alignSelf: 'flex-end',
                              }}
                            >
                              {editSaving ? 'Saving…' : 'Save'}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>

            </div>
          )}

          {dailyLogs.length === 0 && (
            <div style={{
              background: CARD, border: `1px solid ${BORDER}`, borderRadius: 14,
              padding: '40px 20px', textAlign: 'center',
            }}>
              <p style={{ fontSize: 32, margin: '0 0 12px' }}>📋</p>
              <p style={{ color: MUTED, fontSize: 14, margin: 0 }}>No shifts logged yet — use the form above to log your first shift.</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ── Small components ───────────────────────────────────────────────────────────
function BreakdownRow({ label, value, note, color }: { label: string; value: string; note: string; color: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
      <div>
        <span style={{ color: '#888', fontSize: 13 }}>{label}</span>
        {note && <span style={{ color: MUTED, fontSize: 11, marginLeft: 6 }}>· {note}</span>}
      </div>
      <span style={{ color, fontSize: 15, fontWeight: 700, fontFamily: 'monospace', flexShrink: 0 }}>{value}</span>
    </div>
  )
}

function Stat({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div>
      <p style={{ color: MUTED, fontSize: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.7, margin: '0 0 2px' }}>{label}</p>
      <p style={{ color, fontSize: 13, fontWeight: 700, fontFamily: 'monospace', margin: 0 }}>{value}</p>
    </div>
  )
}

// ── Shared styles ──────────────────────────────────────────────────────────────
const lblStyle: React.CSSProperties = {
  display: 'block', color: MUTED, fontSize: 11, fontWeight: 600,
  marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.8,
}

const inputStyle: React.CSSProperties = {
  width: '100%', background: '#0d0d0d',
  border: `1px solid ${BORDER}`, borderRadius: 8,
  color: '#fff', fontSize: 14, padding: '11px 12px',
  outline: 'none', boxSizing: 'border-box' as const,
  WebkitAppearance: 'none',
}
