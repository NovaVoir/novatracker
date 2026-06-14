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

  // ── Edit an existing entry ─────────────────────────────────────────────────
  function editEntry(log: DailyLog) {
    setLogDate(log.log_date)
    setHours(log.hours > 0 ? String(log.hours) : '')
    setRevenue(log.revenue > 0 ? String(log.revenue) : '')
    setSubmitResult(null)
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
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

          {/* Wallet address chip */}
          {cryptoAddr && (
            <div style={{
              background: CARD, border: `1px solid ${BORDER}`, borderRadius: 10,
              padding: '12px 16px', marginBottom: 20,
              display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap',
            }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ color: MUTED, fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, margin: '0 0 4px' }}>Your Wallet</p>
                <p style={{ color: '#aaa', fontSize: 12, fontFamily: 'monospace', margin: 0, wordBreak: 'break-all', lineHeight: 1.5 }}>{cryptoAddr}</p>
              </div>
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
          )}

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

          {/* ── Daily Log Form ── */}
          <div ref={formRef} style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 14, overflow: 'hidden', marginBottom: 20 }}>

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
          </div>

          {/* ── Recent Entries ── */}
          {dailyLogs.length > 0 && (
            <div style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 14, overflow: 'hidden' }}>
              <div style={{ padding: '14px 20px', borderBottom: `1px solid ${BORDER}`, background: '#0d0d0d' }}>
                <h3 style={{ margin: 0, fontSize: 14, fontWeight: 700 }}>Recent Entries</h3>
              </div>
              <div>
                {dailyLogs.slice(0, 14).map((log, i) => {
                  const isEditing = logDate === log.log_date
                  return (
                    <div key={log.id} style={{
                      padding: '14px 20px',
                      borderBottom: i < Math.min(dailyLogs.length, 14) - 1 ? `1px solid ${BORDER}` : 'none',
                      display: 'flex', alignItems: 'center', gap: 14,
                      background: isEditing ? `${ORANGE}08` : 'transparent',
                      transition: 'background 0.15s',
                    }}>
                      <div style={{ minWidth: 90 }}>
                        <p style={{ color: '#fff', fontSize: 13, fontWeight: 700, margin: 0 }}>{formatDate(log.log_date)}</p>
                        {isEditing && <p style={{ color: ORANGE, fontSize: 10, fontWeight: 700, margin: '2px 0 0', textTransform: 'uppercase', letterSpacing: 0.5 }}>Editing</p>}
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
                          onClick={() => editEntry(log)}
                          style={{
                            padding: '6px 12px', borderRadius: 7, border: `1px solid ${isEditing ? ORANGE : BORDER}`,
                            background: isEditing ? `${ORANGE}18` : '#1a1a1a',
                            color: isEditing ? ORANGE : '#888',
                            fontSize: 12, fontWeight: 700, cursor: 'pointer', flexShrink: 0,
                            transition: 'all 0.15s',
                          }}
                        >
                          {isEditing ? 'Editing' : 'Edit'}
                        </button>
                      </div>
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
