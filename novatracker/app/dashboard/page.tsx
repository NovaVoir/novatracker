'use client'

import { useState, useEffect, useCallback } from 'react'
import { MODEL_NAMES, MODEL_COLORS as MODEL_COLOUR_MAP } from '@/lib/models.config'
import {
  Chart as ChartJS,
  CategoryScale, LinearScale, PointElement, LineElement,
  ArcElement, Filler, Tooltip, Legend, BarElement, BarController,
} from 'chart.js'
import { Line, Doughnut, Bar } from 'react-chartjs-2'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, ArcElement, Filler, Tooltip, Legend, BarElement, BarController)

const MODELS = MODEL_NAMES as unknown as readonly string[]
type ModelName = string
type Period = 'day' | 'week' | 'month'
type HeroView = 'yesterday' | 'day' | 'week' | 'month' | 'last_month' | 'predict'

const MODEL_COLOURS: Record<string, string> = MODEL_COLOUR_MAP

interface GGDeal { package_price: number; sale_date: string | null; created_at: string }

function ggDate(d: GGDeal) { return d.sale_date ?? d.created_at.slice(0, 10) }
function ggRevForRange(deals: GGDeal[], from: string, to: string) {
  return deals.filter(d => { const dt = ggDate(d); return dt >= from && dt <= to })
              .reduce((s, d) => s + Number(d.package_price), 0)
}
function todayStr()          { return new Date().toISOString().slice(0, 10) }
function yesterdayStr()      { const d = new Date(); d.setDate(d.getDate()-1); return d.toISOString().slice(0, 10) }
function weekStartStr()      { const d = new Date(); d.setDate(d.getDate() - (d.getDay() === 0 ? 6 : d.getDay()-1)); return d.toISOString().slice(0, 10) }
function monthStartStr()     { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-01` }
function lastMonthStartStr() { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth()-1); return d.toISOString().slice(0,10) }
function lastMonthEndStr()   { const d = new Date(); d.setDate(0); return d.toISOString().slice(0,10) }


interface RevenueRow {
  date: string
  model_name: string
  platform: string
  subscription_gross: number
  tips_gross: number
  message_gross: number
  posts_gross: number
  refund_gross: number
  total_earnings_gross: number
  new_fans: number
  active_fans: number
}

interface ApiResponse {
  rows: RevenueRow[]
  trendRows: RevenueRow[]
  dateFrom: string
  dateTo: string
}

const fmt = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`
const fmtDec = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export default function RevenueDashboard() {

  const [period, setPeriod] = useState<Period>('month')
  const [model, setModel] = useState<ModelName | 'all'>('all')
  const [platforms, setPlatforms] = useState<string[]>(['onlyfans_1st', 'onlyfans_2nd', 'onlyfans_3rd', 'fansly_1st', 'fansly_2nd', 'fansly_3rd'])
  const [isNet, setIsNet] = useState(false)
  const [data, setData] = useState<ApiResponse | null>(null)
  const [yesterdayData, setYesterdayData] = useState<RevenueRow[]>([])
  const [todayData, setTodayData] = useState<RevenueRow[]>([])
  const [weekData, setWeekData] = useState<RevenueRow[]>([])
  const [monthData, setMonthData] = useState<RevenueRow[]>([])
  const [lastMonthData, setLastMonthData] = useState<RevenueRow[]>([])
  const [heroView, setHeroView] = useState<HeroView>('day')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showGG, setShowGG] = useState(false)
  const [ggDeals, setGgDeals] = useState<GGDeal[]>([])
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'done' | 'error'>('idle')
  const [syncErrMsg, setSyncErrMsg] = useState<string>('')
  const [lastSynced, setLastSynced] = useState<Date | null>(null)
  const [syncLabel, setSyncLabel] = useState<string>('')
  const [fanslySyncStatus, setFanslySyncStatus] = useState<'idle' | 'syncing' | 'done' | 'error'>('idle')
  const [fanslyProgress, setFanslyProgress] = useState(0)   // 0-100
  const [fanslyMsg, setFanslyMsg] = useState<string>('')

  type TwoFAEntry = { id: string; platform: string; modelName: string; twofa_token: string }
  const [twoFAAccounts, setTwoFAAccounts] = useState<TwoFAEntry[]>([])
  const [twoFACodes, setTwoFACodes] = useState<Record<string, string>>({})
  const [twoFALoading, setTwoFALoading] = useState(false)
  const [skippedAccounts, setSkippedAccounts] = useState<string[]>([])
  const [ofProgress,     setOfProgress]     = useState(0)   // 0-100 (timer-animated)
  const [modelsOpen, setModelsOpen] = useState(false)

  // 30-day trend model selector — empty means "All"
  const [trendSelected, setTrendSelected] = useState<string[]>([])
  const [trendDropOpen, setTrendDropOpen] = useState(false)
  const [trendSearch,   setTrendSearch]   = useState('')

  type DashTab = 'overview' | 'creator_reports'
  const [dashTab, setDashTab] = useState<DashTab>('overview')
  // Creator Reports date range — default: first of current month → today
  const [crFrom, setCrFrom] = useState(() => new Date().toISOString().slice(0, 7) + '-01')
  const [crTo, setCrTo] = useState(() => new Date().toISOString().slice(0, 10))
  const [crRows, setCrRows] = useState<RevenueRow[]>([])
  const [crLoading, setCrLoading] = useState(false)
  const [crClickDetail, setCrClickDetail] = useState<{ date: string; platformLabel: string; value: number; color: string } | null>(null)

  const apply = isNet ? 0.8 : 1

  const fetchData = useCallback(async () => {
    setLoading(true)
    setError(null)
    const base = `model=${model}&platforms=${platforms.join(',')}`
    const params = new URLSearchParams({ period, model, platforms: platforms.join(',') })
    const [res, yesterdayRes, dayRes, weekRes, monthRes, lastMonthRes] = await Promise.all([
      fetch(`/api/revenue?${params}`),
      fetch(`/api/revenue?period=yesterday&${base}`),
      fetch(`/api/revenue?period=day&${base}`),
      fetch(`/api/revenue?period=week&${base}`),
      fetch(`/api/revenue?period=month&${base}`),
      fetch(`/api/revenue?period=last_month&${base}`),
    ])
    if (res.status === 401) { window.location.href = '/login'; return }
    if (!res.ok) { setError('Failed to load data. Try refreshing the page.'); setLoading(false); return }
    const json = await res.json() as ApiResponse
    setData(json)
    if (yesterdayRes.ok) setYesterdayData((await yesterdayRes.json() as ApiResponse).rows)
    if (dayRes.ok) setTodayData((await dayRes.json() as ApiResponse).rows)
    if (weekRes.ok) setWeekData((await weekRes.json() as ApiResponse).rows)
    if (monthRes.ok) setMonthData((await monthRes.json() as ApiResponse).rows)
    if (lastMonthRes.ok) setLastMonthData((await lastMonthRes.json() as ApiResponse).rows)
    setLoading(false)
  }, [period, model, platforms])

  useEffect(() => { fetchData() }, [fetchData])

  // Fetch GG deals once on mount (independent of platform/period filters)
  useEffect(() => {
    fetch('/api/gg-selling')
      .then(r => r.json())
      .then(d => setGgDeals(d.deals ?? []))
      .catch(() => {})
  }, [])

  // Auto-sync from Infloww on load if >20 min since last sync
  const syncRevenue = useCallback(async (manual = false) => {
    const THRESHOLD = 20 * 60 * 1000
    const storedStr = localStorage.getItem('infloww_last_revenue_sync')
    const stored    = storedStr ? new Date(storedStr) : null
    if (!manual && stored && Date.now() - stored.getTime() < THRESHOLD) {
      setLastSynced(stored)
      return
    }
    setSyncStatus('syncing')
    setOfProgress(5)
    // Animate progress bar while waiting for Infloww API
    let pct = 5
    const ticker = setInterval(() => {
      pct = Math.min(90, pct + Math.random() * 8)
      setOfProgress(Math.round(pct))
    }, 800)
    try {
      const res  = await fetch('/api/infloww/sync-revenue?days=5', { redirect: 'manual' })
      clearInterval(ticker)
      if (res.type === 'opaqueredirect' || res.status === 307 || res.status === 308) {
        throw new Error('Session expired — please refresh the page')
      }
      if (res.status === 401) { window.location.href = '/login'; return }
      if (!res.ok) {
        const text = await res.text().catch(() => '')
        throw new Error(`HTTP ${res.status}: ${text.slice(0, 120)}`)
      }
      const ct = res.headers.get('content-type') ?? ''
      if (!ct.includes('json')) {
        const text = await res.text().catch(() => '')
        throw new Error(`Expected JSON, got: ${text.slice(0, 80)}`)
      }
      const json = await res.json()
      if (json.error) throw new Error(json.error)
      if (Array.isArray(json.skipped) && json.skipped.length > 0) setSkippedAccounts(json.skipped)
      else setSkippedAccounts([])
      const now = new Date()
      localStorage.setItem('infloww_last_revenue_sync', now.toISOString())
      setLastSynced(now)
      setOfProgress(100)
      setSyncStatus('done')
      setSyncErrMsg('')
      await fetchData()
      setTimeout(() => { setSyncStatus('idle'); setOfProgress(0) }, 3000)
    } catch (err) {
      clearInterval(ticker)
      setOfProgress(0)
      const msg = String(err).replace('Error: ', '')
      console.error('[syncRevenue] failed:', msg)
      setSyncErrMsg(msg)
      setSyncStatus('error')
      setTimeout(() => setSyncStatus('idle'), 4000)
    }
  }, [fetchData])

  useEffect(() => { syncRevenue() }, [syncRevenue])

  const runFanslySync = useCallback(async () => {
    const res = await fetch('/api/fansly/sync-revenue?days=7')
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const json = await res.json()
    const displayErrors = (json.errors ?? []).filter((e: string) => !e.includes('__needs_login__'))
    if (displayErrors.length) setFanslyMsg(displayErrors.join(' | '))
    else if (json.synced?.length) setFanslyMsg(`Updated: ${json.synced.join(', ')}`)
    return json
  }, [])

  const submitTwoFA = useCallback(async () => {
    setTwoFALoading(true)
    setFanslyMsg('')
    try {
      const payload = twoFAAccounts.map(a => ({
        id: a.id,
        twofa_token: a.twofa_token,
        code: twoFACodes[a.id] ?? '',
      }))
      const res  = await fetch('/api/fansly/complete-login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const json = await res.json()
      setTwoFAAccounts([])
      setTwoFACodes({})
      if (json.errors?.length && !json.saved?.length) {
        // All 2FA attempts failed — show error and stop
        setFanslyMsg(json.errors.join(' | '))
        setFanslySyncStatus('error')
        setTimeout(() => setFanslySyncStatus('idle'), 5000)
        return
      }
      if (json.errors?.length) setFanslyMsg(json.errors.join(' | '))
      // Now run the sync with the fresh tokens
      setFanslySyncStatus('syncing')
      await runFanslySync()
      setFanslyProgress(100)
      setFanslySyncStatus('done')
      await fetchData()
      setTimeout(() => { setFanslySyncStatus('idle'); setFanslyProgress(0) }, 4000)
    } catch (e) {
      setFanslyMsg(String(e))
      setFanslySyncStatus('error')
      setTimeout(() => setFanslySyncStatus('idle'), 4000)
    } finally {
      setTwoFALoading(false)
    }
  }, [twoFAAccounts, twoFACodes, runFanslySync, fetchData])

  const syncFansly = useCallback(async () => {
    setFanslySyncStatus('syncing')
    setFanslyProgress(0)
    setFanslyMsg('')
    setTwoFAAccounts([])
    setTwoFACodes({})
    try {
      // Step 1: try sync with stored tokens
      const syncRes  = await fetch('/api/fansly/sync-revenue?days=7')
      const syncJson = await syncRes.json()

      const needsLogin = (syncJson.errors ?? [])
        .filter((e: string) => e.includes('__needs_login__'))
        .map((e: string) => e.replace(': __needs_login__', ''))

      const realErrors = (syncJson.errors ?? []).filter((e: string) => !e.includes('__needs_login__'))

      if (!needsLogin.length) {
        // All tokens valid — sync complete
        if (realErrors.length) setFanslyMsg(realErrors.join(' | '))
        setFanslyProgress(100)
        setFanslySyncStatus('done')
        await fetchData()
        setTimeout(() => { setFanslySyncStatus('idle'); setFanslyProgress(0) }, 4000)
        return
      }

      // Step 2: some tokens expired/missing — initiate login only for those
      const initRes  = await fetch('/api/fansly/initiate-login')
      const initJson = await initRes.json()

      if (initJson.errors?.length) {
        setFanslyMsg(`Login failed: ${initJson.errors.join(' | ')}`)
      }

      if (initJson.needs2fa?.length) {
        setTwoFAAccounts(initJson.needs2fa)
        setFanslySyncStatus('idle')
        setFanslyProgress(0)
        return
      }

      // Login succeeded without 2FA (shouldn't happen but handle it)
      await runFanslySync()
      setFanslyProgress(100)
      setFanslySyncStatus('done')
      await fetchData()
      setTimeout(() => { setFanslySyncStatus('idle'); setFanslyProgress(0) }, 4000)
    } catch (e) {
      setFanslyMsg(String(e))
      setFanslySyncStatus('error')
      setFanslyProgress(0)
      setTimeout(() => setFanslySyncStatus('idle'), 4000)
    }
  }, [fetchData, runFanslySync])

  // Update "X min ago" label every minute
  useEffect(() => {
    function updateLabel() {
      if (!lastSynced) { setSyncLabel(''); return }
      const mins = Math.floor((Date.now() - lastSynced.getTime()) / 60000)
      setSyncLabel(mins < 1 ? 'just now' : `${mins}m ago`)
    }
    updateLabel()
    const t = setInterval(updateLabel, 60000)
    return () => clearInterval(t)
  }, [lastSynced])

  useEffect(() => {
    if (dashTab !== 'creator_reports') return
    setCrLoading(true)
    fetch(`/api/revenue?from=${crFrom}&to=${crTo}&model=all&platforms=onlyfans_1st,onlyfans_2nd,onlyfans_3rd,fansly_1st,fansly_2nd,fansly_3rd`)
      .then(r => r.json())
      .then(d => { setCrRows(d.rows ?? []); setCrLoading(false) })
      .catch(() => setCrLoading(false))
  }, [crFrom, crTo, dashTab])

  const heroRows = heroView === 'yesterday' ? yesterdayData
    : heroView === 'day'        ? todayData
    : heroView === 'week'       ? weekData
    : heroView === 'last_month' ? lastMonthData
    : monthData

  const ggHeroRaw = showGG ? (
    heroView === 'yesterday'  ? ggRevForRange(ggDeals, yesterdayStr(),     yesterdayStr())     :
    heroView === 'day'        ? ggRevForRange(ggDeals, todayStr(),          todayStr())         :
    heroView === 'week'       ? ggRevForRange(ggDeals, weekStartStr(),      todayStr())         :
    heroView === 'last_month' ? ggRevForRange(ggDeals, lastMonthStartStr(), lastMonthEndStr())  :
                                ggRevForRange(ggDeals, monthStartStr(),     todayStr())
  ) : 0

  const heroEarnings = (heroRows.reduce((s, r) => s + r.total_earnings_gross, 0) + ggHeroRaw) * apply
  const heroSubs = heroRows.reduce((s, r) => s + r.subscription_gross, 0) * apply
  const heroTips = heroRows.reduce((s, r) => s + r.tips_gross, 0) * apply
  const heroMessages = heroRows.reduce((s, r) => s + r.message_gross, 0) * apply
  const heroNewFans = heroRows.reduce((s, r) => s + r.new_fans, 0)

  // Revenue prediction
  const now = new Date()
  const dayOfMonth = now.getDate()
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
  const daysRemaining = daysInMonth - dayOfMonth
  const ggMonthRaw = showGG ? ggRevForRange(ggDeals, monthStartStr(), todayStr()) : 0
  const ggTodayRaw = showGG ? ggRevForRange(ggDeals, todayStr(), todayStr()) : 0
  const mtdEarnings = (monthData.reduce((s, r) => s + r.total_earnings_gross, 0) + ggMonthRaw) * apply
  const todayEarningsRaw = todayData.reduce((s, r) => s + r.total_earnings_gross, 0)
  const completedDays = Math.max(dayOfMonth - 1, 1)
  const mtdExcludingToday = ((monthData.reduce((s, r) => s + r.total_earnings_gross, 0) - todayEarningsRaw) + (ggMonthRaw - ggTodayRaw)) * apply
  const dailyAvg = mtdExcludingToday / completedDays
  const predictedTotal = dailyAvg * daysInMonth
  const monthProgress = Math.round((dayOfMonth / daysInMonth) * 100)

  function togglePlatform(p: string) {
    setPlatforms(prev => prev.includes(p) ? prev.filter(x => x !== p) : [...prev, p])
  }

  const rows = data?.rows ?? []
  const trendRows = data?.trendRows ?? []

  const ggPeriodRaw = showGG ? (
    period === 'day'  ? ggRevForRange(ggDeals, todayStr(),    todayStr())   :
    period === 'week' ? ggRevForRange(ggDeals, weekStartStr(), todayStr())  :
                        ggRevForRange(ggDeals, monthStartStr(), todayStr())
  ) : 0

  const totalEarnings = (rows.reduce((s, r) => s + r.total_earnings_gross, 0) + ggPeriodRaw) * apply
  const totalSubs = rows.reduce((s, r) => s + r.subscription_gross, 0) * apply
  const totalTips = rows.reduce((s, r) => s + r.tips_gross, 0) * apply
  const totalMessages = rows.reduce((s, r) => s + r.message_gross, 0) * apply
  const totalNewFans = rows.reduce((s, r) => s + r.new_fans, 0)

  // Area chart — 30-day trend
  const allDates = Array.from(new Set(trendRows.map(r => r.date))).sort()
  const chartLabels = allDates.map(d => d.slice(5)) // MM-DD

  // All model names present in trend data
  const trendModelNames = Array.from(new Set(trendRows.map(r => r.model_name))).sort()
  // Which models to display: trendSelected (if non-empty) else all
  const trendVisible = trendSelected.length > 0
    ? trendSelected.filter(m => trendModelNames.includes(m))
    : trendModelNames
  const trendIsSolo  = trendVisible.length === 1

  // Normalize hex to always 6-char so alpha suffix is valid (#888 → #888888)
  function safeHex(h: string) {
    const raw = (h ?? '#888888').replace('#', '')
    return '#' + (raw.length === 3 ? raw.split('').map(c => c + c).join('') : raw.padEnd(6, '0'))
  }

  const lineDatasets = trendVisible.map(m => {
    const byDate: Record<string, number> = {}
    trendRows.filter(r => r.model_name === m).forEach(r => { byDate[r.date] = (byDate[r.date] ?? 0) + r.total_earnings_gross * apply })
    const colour = safeHex(MODEL_COLOURS[m] ?? '#888888')
    return {
      label: m,
      data: allDates.map(d => byDate[d] ?? 0),
      borderColor: colour,
      // Static rgba fill — no canvas callback, no crash risk
      backgroundColor: trendIsSolo ? `${colour}22` : 'transparent',
      fill: trendIsSolo,
      tension: 0.4,
      pointRadius: trendIsSolo ? 3 : 2,
      pointHoverRadius: 5,
      borderWidth: trendIsSolo ? 2 : 1.5,
    }
  })

  const areaData = { labels: chartLabels, datasets: lineDatasets }
  const areaOptions = {
    responsive: true, maintainAspectRatio: false,
    animation: false as const,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#1a1a1a', borderColor: '#333', borderWidth: 1,
        titleColor: '#888', bodyColor: '#fff',
        callbacks: { label: (ctx: { dataset: { label: string }; parsed: { y: number } }) => ` ${ctx.dataset.label}: ${fmtDec(ctx.parsed.y)}` },
      },
    },
    scales: {
      x: { grid: { color: '#1a1a1a' }, ticks: { color: '#666', maxTicksLimit: 10 } },
      y: { grid: { color: '#1a1a1a' }, ticks: { color: '#666', callback: (v: number | string) => fmt(Number(v)) } },
    },
  }

  // Donut chart
  let donutLabels: string[]
  let donutValues: number[]
  let donutColours: string[]

  if (model === 'all') {
    const byModel: Record<string, number> = {}
    rows.forEach(r => { byModel[r.model_name] = (byModel[r.model_name] ?? 0) + r.total_earnings_gross * apply })
    const entries = Object.entries(byModel).sort((a, b) => b[1] - a[1])
    donutLabels = entries.map(([m]) => m)
    donutValues = entries.map(([, v]) => v)
    donutColours = donutLabels.map(m => MODEL_COLOURS[m] ?? '#888')
  } else {
    const byPlatform: Record<string, number> = {}
    rows.forEach(r => { byPlatform[r.platform] = (byPlatform[r.platform] ?? 0) + r.total_earnings_gross * apply })
    const platLabel = (p: string) => p === 'onlyfans_1st' ? 'OnlyFans' : p === 'onlyfans_2nd' ? 'OnlyFans (2nd)' : p === 'onlyfans_3rd' ? 'OnlyFans (3rd)' : p === 'fansly_1st' ? 'Fansly' : p === 'fansly_2nd' ? 'Fansly (2nd)' : p === 'fansly_3rd' ? 'Fansly (3rd)' : p
    const entries = Object.entries(byPlatform).sort((a, b) => b[1] - a[1])
    donutLabels = entries.map(([p]) => platLabel(p))
    donutValues = entries.map(([, v]) => v)
    donutColours = ['#FF6B00', '#3B82F6', '#22C55E']
  }

  const donutData = {
    labels: donutLabels,
    datasets: [{ data: donutValues, backgroundColor: donutColours, borderColor: '#111111', borderWidth: 3 }],
  }
  const donutOptions = {
    responsive: true, maintainAspectRatio: false,
    plugins: {
      legend: { position: 'bottom' as const, labels: { color: '#888', padding: 16, font: { size: 12 } } },
      tooltip: {
        backgroundColor: '#1a1a1a', borderColor: '#333', borderWidth: 1, bodyColor: '#fff',
        callbacks: {
          label: (ctx: { label: string; parsed: number; dataset: { data: number[] } }) => {
            const total = ctx.dataset.data.reduce((a: number, b: number) => a + b, 0)
            const pct = total > 0 ? (ctx.parsed / total * 100).toFixed(1) : '0.0'
            return ` ${ctx.label}: ${fmtDec(ctx.parsed)} (${pct}%)`
          },
        },
      },
    },
  }

  const hasData = rows.length > 0

  const pillBtn = (active: boolean): React.CSSProperties => ({
    padding: '6px 14px', borderRadius: 999, border: 'none', cursor: 'pointer', fontSize: 13,
    background: active ? '#FF6B00' : '#1a1a1a', color: active ? '#fff' : '#888', transition: 'all 0.15s',
  })
  const segBtn = (active: boolean): React.CSSProperties => ({
    padding: '7px 16px', border: 'none', cursor: 'pointer', fontSize: 13,
    background: active ? '#FF6B00' : '#111111', color: active ? '#fff' : '#888',
  })

  const todayDate = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

  return (
    <div>
      {/* Earnings hero */}
      <div style={{
        background: heroView === 'predict'
          ? 'linear-gradient(135deg, rgba(168,85,247,0.12) 0%, rgba(168,85,247,0.03) 60%)'
          : 'linear-gradient(135deg, rgba(255,107,0,0.12) 0%, rgba(255,107,0,0.03) 60%)',
        border: `1px solid ${heroView === 'predict' ? 'rgba(168,85,247,0.25)' : 'rgba(255,107,0,0.2)'}`,
        borderRadius: 16, padding: '28px 32px', marginBottom: 28, transition: 'all 0.2s',
      }}>
        {/* Period switcher */}
        <div style={{ display: 'flex', gap: 4, marginBottom: 20, flexWrap: 'wrap' }}>
          {([['yesterday', 'Yesterday'], ['day', 'Today'], ['week', 'This Week'], ['last_month', 'Last Month'], ['month', 'This Month']] as const).map(([key, label]) => (
            <button key={key} onClick={() => setHeroView(key)} style={{
              padding: '5px 14px', borderRadius: 999, border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 600,
              background: heroView === key ? '#FF6B00' : 'rgba(255,107,0,0.08)',
              color: heroView === key ? '#fff' : '#FF6B00',
              transition: 'all 0.15s',
            }}>{label}</button>
          ))}
          <button onClick={() => setHeroView('predict')} style={{
            padding: '5px 14px', borderRadius: 999, border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 600,
            background: heroView === 'predict' ? '#A855F7' : 'rgba(168,85,247,0.08)',
            color: heroView === 'predict' ? '#fff' : '#A855F7',
            transition: 'all 0.15s', marginLeft: 4,
          }}>Predicted</button>
        </div>

        {heroView !== 'predict' ? (
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 20 }}>
            <div>
              <p style={{ color: '#666', fontSize: 12, textTransform: 'uppercase', letterSpacing: 1, margin: '0 0 8px' }}>
                Total earnings — {heroView === 'yesterday' ? 'yesterday' : heroView === 'day' ? 'today' : heroView === 'week' ? 'this week' : heroView === 'last_month' ? 'last month' : 'this month'}
              </p>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 12 }}>
                <span style={{ color: '#FF6B00', fontSize: 56, fontWeight: 800, fontFamily: 'monospace', lineHeight: 1, letterSpacing: -2 }}>
                  {fmtDec(heroEarnings)}
                </span>
                {isNet && <span style={{ color: '#555', fontSize: 14 }}>net</span>}
              </div>
              <p style={{ color: '#555', fontSize: 12, margin: '8px 0 0' }}>{todayDate}</p>
            </div>
            <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>
              {[
                { label: 'Subscriptions', value: fmtDec(heroSubs) },
                { label: 'Tips', value: fmtDec(heroTips) },
                { label: 'Messages', value: fmtDec(heroMessages) },
                { label: 'New Fans', value: heroNewFans.toLocaleString() },
              ].map(({ label, value }) => (
                <div key={label} style={{ textAlign: 'right' }}>
                  <p style={{ color: '#555', fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.7, margin: '0 0 4px' }}>{label}</p>
                  <p style={{ color: '#ccc', fontSize: 18, fontWeight: 700, fontFamily: 'monospace', margin: 0 }}>{value}</p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          /* ── Prediction view ── */
          <div>
            <p style={{ color: 'rgba(168,85,247,0.7)', fontSize: 12, textTransform: 'uppercase', letterSpacing: 1, margin: '0 0 8px' }}>
              Projected month-end revenue — {now.toLocaleString('en-US', { month: 'long', year: 'numeric' })}
            </p>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 24 }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 12 }}>
                  <span style={{ color: '#A855F7', fontSize: 56, fontWeight: 800, fontFamily: 'monospace', lineHeight: 1, letterSpacing: -2 }}>
                    {fmtDec(predictedTotal)}
                  </span>
                  {isNet && <span style={{ color: '#555', fontSize: 14 }}>net</span>}
                </div>
                <p style={{ color: '#666', fontSize: 12, margin: '10px 0 16px' }}>
                  Based on {fmtDec(dailyAvg)}/day avg over {dayOfMonth} day{dayOfMonth !== 1 ? 's' : ''} · {daysRemaining} day{daysRemaining !== 1 ? 's' : ''} remaining
                </p>
                {/* Progress bar */}
                <div style={{ width: 320 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span style={{ color: '#666', fontSize: 11 }}>Day {dayOfMonth} of {daysInMonth}</span>
                    <span style={{ color: '#A855F7', fontSize: 11, fontWeight: 600 }}>{monthProgress}% through month</span>
                  </div>
                  <div style={{ background: 'rgba(168,85,247,0.12)', borderRadius: 999, height: 6, overflow: 'hidden' }}>
                    <div style={{
                      background: 'linear-gradient(90deg, #A855F7, #C084FC)',
                      width: `${monthProgress}%`, height: '100%', borderRadius: 999,
                      transition: 'width 0.4s ease',
                    }} />
                  </div>
                  {/* Predicted fill overlay label */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6 }}>
                    <span style={{ color: '#555', fontSize: 11 }}>{fmtDec(mtdEarnings)} earned</span>
                    <span style={{ color: '#555', fontSize: 11 }}>{fmtDec(predictedTotal - mtdEarnings)} projected remaining</span>
                  </div>
                </div>
              </div>

              {/* Right side stat pills */}
              <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'flex-start' }}>
                {[
                  { label: 'MTD Actual', value: fmtDec(mtdEarnings), accent: false },
                  { label: 'Daily Avg', value: fmtDec(dailyAvg), accent: false },
                  { label: 'Days Left', value: String(daysRemaining), accent: false },
                  { label: 'Days in Month', value: String(daysInMonth), accent: false },
                ].map(({ label, value }) => (
                  <div key={label} style={{
                    background: 'rgba(168,85,247,0.08)', border: '1px solid rgba(168,85,247,0.2)',
                    borderRadius: 10, padding: '12px 18px', textAlign: 'center',
                  }}>
                    <p style={{ color: 'rgba(168,85,247,0.6)', fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.7, margin: '0 0 4px' }}>{label}</p>
                    <p style={{ color: '#ddd', fontSize: 18, fontWeight: 700, fontFamily: 'monospace', margin: 0 }}>{value}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Tab bar */}
      <div style={{ display: 'flex', gap: 0, marginBottom: 24, borderBottom: '1px solid #1e1e1e' }}>
        {([['overview', 'Overview'], ['creator_reports', 'Creator Reports']] as const).map(([key, label]) => (
          <button key={key} onClick={() => setDashTab(key)} style={{
            padding: '10px 20px', border: 'none', background: 'transparent', cursor: 'pointer',
            fontSize: 14, fontWeight: dashTab === key ? 700 : 400,
            color: dashTab === key ? '#FF6B00' : '#666',
            borderBottom: `2px solid ${dashTab === key ? '#FF6B00' : 'transparent'}`,
            transition: 'all 0.15s', marginBottom: -1,
          }}>{label}</button>
        ))}
      </div>

      {dashTab === 'overview' && (
      <>
      {/* Controls */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', marginBottom: 28 }}>

        {/* Model dropdown */}
        <div style={{ position: 'relative' }}>
          <button
            onClick={() => setModelsOpen(o => !o)}
            style={{
              padding: '6px 14px', borderRadius: 999, border: 'none', cursor: 'pointer', fontSize: 13,
              background: model !== 'all' ? '#FF6B00' : '#1a1a1a',
              color: model !== 'all' ? '#fff' : '#888',
              display: 'flex', alignItems: 'center', gap: 6,
            }}
          >
            {model === 'all' ? 'All Models' : model}
            <span style={{ fontSize: 10, opacity: 0.7 }}>{modelsOpen ? '▲' : '▼'}</span>
          </button>
          {modelsOpen && (
            <div style={{
              position: 'absolute', top: '110%', left: 0, zIndex: 100,
              background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: 10,
              padding: '6px 0', minWidth: 160, boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
            }}>
              <button onClick={() => { setModel('all'); setModelsOpen(false) }} style={{
                display: 'block', width: '100%', textAlign: 'left', padding: '8px 16px',
                border: 'none', background: model === 'all' ? 'rgba(255,107,0,0.15)' : 'transparent',
                color: model === 'all' ? '#FF6B00' : '#aaa', cursor: 'pointer', fontSize: 13,
              }}>All Models</button>
              {MODELS.map(m => (
                <button key={m} onClick={() => { setModel(m); setModelsOpen(false) }} style={{
                  display: 'block', width: '100%', textAlign: 'left', padding: '8px 16px',
                  border: 'none', background: model === m ? 'rgba(255,107,0,0.15)' : 'transparent',
                  color: model === m ? '#FF6B00' : '#aaa', cursor: 'pointer', fontSize: 13,
                }}>{m}</button>
              ))}
            </div>
          )}
        </div>

        {/* Period toggle */}
        <div style={{ display: 'flex', border: '1px solid #222', borderRadius: 8, overflow: 'hidden' }}>
          {(['day', 'week', 'month'] as Period[]).map(p => (
            <button key={p} onClick={() => setPeriod(p)} style={segBtn(period === p)}>
              {p.charAt(0).toUpperCase() + p.slice(1)}
            </button>
          ))}
        </div>

        {/* Platform pills */}
        <div style={{ display: 'flex', gap: 6 }}>
          {[
            { id: 'onlyfans_1st', label: 'OnlyFans',       logo: '/onlyfans-logo.png' },
            { id: 'onlyfans_2nd', label: 'OnlyFans (2nd)', logo: '/onlyfans-logo.png' },
            { id: 'onlyfans_3rd', label: 'OnlyFans (3rd)', logo: '/onlyfans-logo.png' },
            { id: 'fansly_1st',   label: 'Fansly',         logo: '/fansly-logo.png'  },
            { id: 'fansly_2nd',   label: 'Fansly (2nd)',   logo: '/fansly-logo.png'  },
            { id: 'fansly_3rd',   label: 'Fansly (3rd)',   logo: '/fansly-logo.png'  },
          ].map(pl => (
            <button key={pl.id} onClick={() => togglePlatform(pl.id)} style={{
              padding: '6px 14px', borderRadius: 999, border: `1px solid ${platforms.includes(pl.id) ? '#FF6B00' : '#333'}`,
              cursor: 'pointer', fontSize: 13, background: platforms.includes(pl.id) ? 'rgba(255,107,0,0.1)' : 'transparent',
              color: platforms.includes(pl.id) ? '#FF6B00' : '#555',
              display: 'flex', alignItems: 'center', gap: 6,
            }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={pl.logo} alt={pl.label} width={14} height={14} style={{ objectFit: 'contain', opacity: platforms.includes(pl.id) ? 1 : 0.4 }} />
              {pl.label}
            </button>
          ))}
          {/* GG Selling toggle */}
          <button onClick={() => setShowGG(prev => !prev)} style={{
            padding: '6px 14px', borderRadius: 999,
            border: `1px solid ${showGG ? '#EAB308' : '#333'}`,
            cursor: 'pointer', fontSize: 13,
            background: showGG ? 'rgba(234,179,8,0.12)' : 'transparent',
            color: showGG ? '#EAB308' : '#555',
            fontWeight: showGG ? 600 : 400,
            transition: 'all 0.15s',
          }}>GG&apos;s</button>
        </div>

        {/* Gross / Net */}
        <div style={{ display: 'flex', border: '1px solid #222', borderRadius: 8, overflow: 'hidden', marginLeft: 'auto' }}>
          <button onClick={() => setIsNet(false)} style={segBtn(!isNet)}>Gross</button>
          <button onClick={() => setIsNet(true)} style={segBtn(isNet)}>Net</button>
        </div>

        {/* Sync progress buttons */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {/* OnlyFans sync — blue progress bar */}
          <div style={{ position: 'relative' }}>
            <button
              onClick={() => syncRevenue(true)}
              disabled={syncStatus === 'syncing'}
              style={{
                position: 'relative', overflow: 'hidden',
                padding: '7px 14px', borderRadius: 8,
                border: `1px solid ${syncStatus === 'error' ? '#ef4444' : syncStatus === 'done' ? '#22c55e' : '#222'}`,
                background: '#111', cursor: syncStatus === 'syncing' ? 'not-allowed' : 'pointer',
                fontSize: 12, color: syncStatus === 'error' ? '#ef4444' : syncStatus === 'done' ? '#22c55e' : '#aaa',
                display: 'flex', alignItems: 'center', gap: 7, minWidth: 148,
              }}
            >
              {/* Progress fill */}
              {syncStatus === 'syncing' && (
                <span style={{
                  position: 'absolute', left: 0, top: 0, height: '100%',
                  width: `${ofProgress}%`, background: 'rgba(0,175,240,0.18)',
                  transition: 'width 0.6s ease', pointerEvents: 'none',
                }} />
              )}
              {syncStatus === 'done' && (
                <span style={{
                  position: 'absolute', left: 0, top: 0, height: '100%', width: '100%',
                  background: 'rgba(34,197,94,0.12)', pointerEvents: 'none',
                }} />
              )}
              {/* OnlyFans logo */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/onlyfans-logo.png" alt="OnlyFans" width={16} height={16} style={{ flexShrink: 0, position: 'relative', objectFit: 'contain' }} />
              <span style={{ position: 'relative' }}>
                {syncStatus === 'syncing'
                  ? `Updating… ${ofProgress}%`
                  : syncStatus === 'done' ? '✓ Updated'
                  : syncStatus === 'error' ? (syncErrMsg ? `✕ ${syncErrMsg.slice(0, 40)}` : '✕ Failed')
                  : 'Update OnlyFans'}
              </span>
            </button>
            {lastSynced && syncStatus === 'idle' && (
              <div style={{ fontSize: 10, color: '#444', textAlign: 'center', marginTop: 2 }}>{syncLabel}</div>
            )}
            {syncErrMsg && syncStatus === 'idle' && (
              <div style={{ fontSize: 10, color: '#ef4444', textAlign: 'center', marginTop: 2, maxWidth: 200, wordBreak: 'break-word' }}>{syncErrMsg}</div>
            )}
            {skippedAccounts.length > 0 && syncStatus === 'idle' && (
              <div style={{
                fontSize: 10, color: '#f59e0b', marginTop: 4, maxWidth: 220,
                background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.2)',
                borderRadius: 6, padding: '5px 8px',
              }}>
                <div style={{ fontWeight: 700, marginBottom: 2 }}>⚠ {skippedAccounts.length} account{skippedAccounts.length > 1 ? 's' : ''} not matched:</div>
                {skippedAccounts.map(a => <div key={a} style={{ color: '#888' }}>· {a}</div>)}
              </div>
            )}
          </div>

          {/* Fansly sync — pink progress bar */}
          <button
            onClick={syncFansly}
            disabled={fanslySyncStatus === 'syncing'}
            style={{
              position: 'relative', overflow: 'hidden',
              padding: '7px 14px', borderRadius: 8,
              border: `1px solid ${fanslySyncStatus === 'error' ? '#ef4444' : fanslySyncStatus === 'done' ? '#22c55e' : '#222'}`,
              background: '#111', cursor: fanslySyncStatus === 'syncing' ? 'not-allowed' : 'pointer',
              fontSize: 12, color: fanslySyncStatus === 'error' ? '#ef4444' : fanslySyncStatus === 'done' ? '#22c55e' : '#aaa',
              display: 'flex', alignItems: 'center', gap: 7, minWidth: 136,
            }}
          >
            {/* Progress fill */}
            {fanslySyncStatus === 'syncing' && (
              <span style={{
                position: 'absolute', left: 0, top: 0, height: '100%',
                width: `${fanslyProgress}%`, background: 'rgba(255,62,165,0.18)',
                transition: 'width 0.6s ease', pointerEvents: 'none',
              }} />
            )}
            {fanslySyncStatus === 'done' && (
              <span style={{
                position: 'absolute', left: 0, top: 0, height: '100%', width: '100%',
                background: 'rgba(34,197,94,0.12)', pointerEvents: 'none',
              }} />
            )}
            {/* Fansly logo */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/fansly-logo.png" alt="Fansly" width={16} height={16} style={{ flexShrink: 0, position: 'relative', objectFit: 'contain' }} />
            <span style={{ position: 'relative' }}>
              {fanslySyncStatus === 'syncing'
                ? `Updating… ${fanslyProgress}%`
                : fanslySyncStatus === 'done' ? '✓ Updated'
                : fanslySyncStatus === 'error' ? '✕ Failed'
                : 'Update Fansly'}
            </span>
          </button>
          {fanslyMsg && (fanslySyncStatus === 'done' || fanslySyncStatus === 'error' || fanslySyncStatus === 'idle') && (
            <div style={{ fontSize: 11, color: fanslySyncStatus === 'error' ? '#ef4444' : '#666', marginTop: 4, maxWidth: 280 }}>
              {fanslyMsg}
            </div>
          )}
        </div>
      </div>

      {/* 2FA modal */}
      {twoFAAccounts.length > 0 && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999,
        }}>
          <div style={{
            background: '#111', border: '1px solid #2a2a2a', borderRadius: 12,
            padding: '28px 32px', width: 420, maxWidth: '90vw',
          }}>
            <div style={{ fontSize: 15, fontWeight: 600, color: '#fff', marginBottom: 6 }}>Fansly 2FA Required</div>
            <div style={{ fontSize: 12, color: '#666', marginBottom: 20 }}>
              Enter the 2FA code from each account&apos;s authenticator app.
            </div>
            {twoFAAccounts.map(a => (
              <div key={a.id} style={{ marginBottom: 14 }}>
                <div style={{ fontSize: 12, color: '#aaa', marginBottom: 4 }}>
                  {a.modelName} <span style={{ color: '#555' }}>({a.platform})</span>
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={8}
                  placeholder="000000"
                  value={twoFACodes[a.id] ?? ''}
                  onChange={e => setTwoFACodes(prev => ({ ...prev, [a.id]: e.target.value }))}
                  style={{
                    width: '100%', background: '#1a1a1a', border: '1px solid #333',
                    borderRadius: 6, padding: '8px 12px', color: '#fff',
                    fontSize: 18, letterSpacing: 4, fontFamily: 'monospace',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
            ))}
            <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
              <button
                onClick={submitTwoFA}
                disabled={twoFALoading}
                style={{
                  flex: 1, background: '#8b5cf6', border: 'none', borderRadius: 6,
                  padding: '10px 0', color: '#fff', fontWeight: 600, fontSize: 13,
                  cursor: twoFALoading ? 'not-allowed' : 'pointer', opacity: twoFALoading ? 0.6 : 1,
                }}
              >
                {twoFALoading ? 'Verifying…' : 'Confirm & Sync'}
              </button>
              <button
                onClick={() => { setTwoFAAccounts([]); setTwoFACodes({}) }}
                style={{
                  background: 'none', border: '1px solid #333', borderRadius: 6,
                  padding: '10px 16px', color: '#666', fontSize: 13, cursor: 'pointer',
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {loading && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 200, color: '#555', fontSize: 14 }}>
          Loading…
        </div>
      )}

      {error && (
        <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 8, padding: '14px 20px' }}>
          <p style={{ color: '#EF4444', fontSize: 14, margin: 0 }}>{error}</p>
        </div>
      )}

      {!loading && !error && !hasData && (
        <div style={{ background: '#111111', border: '1px solid #222', borderRadius: 12, padding: 60, textAlign: 'center' }}>
          <p style={{ color: '#555', fontSize: 32, margin: '0 0 12px' }}>📊</p>
          <p style={{ color: '#888', fontSize: 15, fontWeight: 600, margin: '0 0 6px' }}>No data for this period</p>
          <p style={{ color: '#555', fontSize: 13, margin: '0 0 20px' }}>Upload a file in CSV Import to get started.</p>
          <a href="/dashboard/csv-import" style={{
            background: '#FF6B00', color: '#fff', borderRadius: 8,
            padding: '10px 20px', fontSize: 14, fontWeight: 600, textDecoration: 'none',
          }}>Go to CSV Import</a>
        </div>
      )}

      {!loading && !error && hasData && (
        <div>
          {/* Metric cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 16, marginBottom: 24 }}>
            {[
              { label: 'Total Earnings', value: fmt(totalEarnings), sub: isNet ? 'after 20% fee' : 'gross' },
              { label: 'Subscriptions', value: fmt(totalSubs), sub: undefined },
              { label: 'Tips', value: fmt(totalTips), sub: undefined },
              { label: 'Messages', value: fmt(totalMessages), sub: undefined },
              { label: 'New Fans', value: totalNewFans.toLocaleString(), sub: undefined },
            ].map(m => (
              <div key={m.label} style={{ background: '#111111', border: '1px solid #222', borderRadius: 12, padding: '18px 20px' }}>
                <p style={{ color: '#666', fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.7, margin: '0 0 6px' }}>{m.label}</p>
                <p style={{ color: '#fff', fontSize: 22, fontWeight: 700, fontFamily: 'monospace', margin: 0 }}>{m.value}</p>
                {m.sub && <p style={{ color: '#555', fontSize: 11, margin: '4px 0 0' }}>{m.sub}</p>}
              </div>
            ))}
          </div>

          {/* Charts */}
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 20 }}>
            {/* Area chart */}
            <div style={{ background: '#111111', border: '1px solid #222', borderRadius: 12, padding: 24, position: 'relative' }}>
              {/* Header row */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                <p style={{ color: '#888', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.7, margin: 0 }}>30-Day Trend</p>

                {/* Model selector */}
                <div style={{ position: 'relative' }}>
                  <button
                    onClick={() => { setTrendDropOpen(v => !v); setTrendSearch('') }}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 8,
                      background: '#1a1a1a', border: '1px solid #2a2a2a',
                      borderRadius: 8, padding: '6px 12px', cursor: 'pointer',
                      fontSize: 12, color: '#ccc', minWidth: 160,
                    }}
                  >
                    {trendSelected.length === 0
                      ? <span style={{ color: '#888' }}>All models</span>
                      : trendSelected.length === 1
                        ? <><span style={{ width: 8, height: 8, borderRadius: '50%', background: MODEL_COLOURS[trendSelected[0]] ?? '#888', flexShrink: 0 }} />{trendSelected[0]}</>
                        : <span>{trendSelected.length} selected</span>
                    }
                    <span style={{ marginLeft: 'auto', color: '#555', fontSize: 10 }}>▾</span>
                  </button>

                  {trendDropOpen && (
                    <>
                      <div onClick={() => setTrendDropOpen(false)} style={{ position: 'fixed', inset: 0, zIndex: 99 }} />
                    <div style={{
                      position: 'absolute', right: 0, top: '110%', zIndex: 100,
                      background: '#161616', border: '1px solid #2a2a2a', borderRadius: 10,
                      minWidth: 220, maxHeight: 320, overflow: 'hidden',
                      display: 'flex', flexDirection: 'column',
                      boxShadow: '0 8px 32px rgba(0,0,0,0.6)',
                    }}>
                      {/* Search */}
                      <div style={{ padding: '10px 12px', borderBottom: '1px solid #222' }}>
                        <input
                          autoFocus
                          placeholder="Search model…"
                          value={trendSearch}
                          onChange={e => setTrendSearch(e.target.value)}
                          style={{
                            width: '100%', background: '#1a1a1a', border: '1px solid #2a2a2a',
                            borderRadius: 6, color: '#fff', fontSize: 12, padding: '6px 10px',
                            outline: 'none', boxSizing: 'border-box',
                          }}
                        />
                      </div>

                      {/* All option */}
                      <button
                        onClick={() => { setTrendSelected([]); setTrendDropOpen(false) }}
                        style={{
                          display: 'flex', alignItems: 'center', gap: 10,
                          padding: '9px 14px', border: 'none', cursor: 'pointer', textAlign: 'left',
                          background: trendSelected.length === 0 ? 'rgba(255,107,0,0.12)' : 'transparent',
                          color: trendSelected.length === 0 ? '#FF6B00' : '#aaa',
                          fontSize: 12, fontWeight: trendSelected.length === 0 ? 700 : 400,
                          borderBottom: '1px solid #1e1e1e',
                        }}
                      >
                        <span style={{ width: 8, height: 8, borderRadius: '50%', background: trendSelected.length === 0 ? '#FF6B00' : '#333', flexShrink: 0 }} />
                        All models
                      </button>

                      {/* Model list */}
                      <div style={{ overflowY: 'auto', flex: 1 }}>
                        {trendModelNames
                          .filter(m => m.toLowerCase().includes(trendSearch.toLowerCase()))
                          .map(m => {
                            const isOn = trendSelected.includes(m)
                            const colour = MODEL_COLOURS[m] ?? '#888'
                            return (
                              <button
                                key={m}
                                onClick={() => {
                                  setTrendSelected(prev =>
                                    prev.includes(m) ? prev.filter(x => x !== m) : [...prev, m]
                                  )
                                }}
                                style={{
                                  display: 'flex', alignItems: 'center', gap: 10, width: '100%',
                                  padding: '8px 14px', border: 'none', cursor: 'pointer', textAlign: 'left',
                                  background: isOn ? `${colour}14` : 'transparent',
                                  color: isOn ? '#fff' : '#888',
                                  fontSize: 12, fontWeight: isOn ? 600 : 400,
                                }}
                              >
                                <span style={{ width: 8, height: 8, borderRadius: '50%', background: isOn ? colour : '#333', flexShrink: 0, transition: 'background 0.15s' }} />
                                {m}
                                {isOn && <span style={{ marginLeft: 'auto', color: colour, fontSize: 10 }}>✓</span>}
                              </button>
                            )
                          })
                        }
                      </div>
                    </div>
                    </>
                  )}
                </div>
              </div>

              {/* Selected model pills */}
              {trendSelected.length > 1 && (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
                  {trendSelected.map(m => (
                    <button
                      key={m}
                      onClick={() => setTrendSelected(prev => prev.filter(x => x !== m))}
                      style={{
                        display: 'inline-flex', alignItems: 'center', gap: 5,
                        background: `${MODEL_COLOURS[m] ?? '#888'}18`,
                        border: `1px solid ${MODEL_COLOURS[m] ?? '#888'}40`,
                        borderRadius: 999, padding: '3px 10px 3px 8px',
                        fontSize: 11, color: MODEL_COLOURS[m] ?? '#888', cursor: 'pointer',
                      }}
                    >
                      <span style={{ width: 6, height: 6, borderRadius: '50%', background: MODEL_COLOURS[m] ?? '#888' }} />
                      {m}
                      <span style={{ color: 'rgba(255,255,255,0.3)', marginLeft: 2 }}>×</span>
                    </button>
                  ))}
                </div>
              )}

              <div style={{ height: 260 }}>
                {allDates.length > 0
                  ? <Line key={trendVisible.join('|')} data={areaData} options={areaOptions as Parameters<typeof Line>[0]['options']} />
                  : <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: '#555', fontSize: 13 }}>No trend data</div>
                }
              </div>

              {/* Inline legend (when showing all or multiple) */}
              {trendVisible.length > 1 && (
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 14, paddingTop: 12, borderTop: '1px solid #1a1a1a' }}>
                  {trendVisible.map(m => (
                    <button
                      key={m}
                      onClick={() => setTrendSelected([m])}
                      style={{
                        display: 'inline-flex', alignItems: 'center', gap: 5,
                        background: 'transparent', border: 'none', cursor: 'pointer',
                        padding: '2px 6px', borderRadius: 4,
                        fontSize: 10, color: '#666',
                      }}
                      title={`Click to isolate ${m}`}
                    >
                      <span style={{ width: 18, height: 2, background: MODEL_COLOURS[m] ?? '#888', borderRadius: 1, display: 'inline-block' }} />
                      {m}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Donut chart */}
            <div style={{ background: '#111111', border: '1px solid #222', borderRadius: 12, padding: 24 }}>
              <p style={{ color: '#888', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.7, margin: '0 0 20px' }}>
                {model === 'all' ? 'By Model' : 'By Platform'}
              </p>
              <div style={{ height: 280 }}>
                {donutValues.length > 0
                  ? <Doughnut data={donutData} options={donutOptions as Parameters<typeof Doughnut>[0]['options']} />
                  : <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: '#555', fontSize: 13 }}>No data</div>
                }
              </div>
            </div>
          </div>
        </div>
      )}
      </>
      )}

      {dashTab === 'creator_reports' && (
        <div>
          {/* Controls row */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap', marginBottom: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <label style={{ color: '#666', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.7 }}>From</label>
              <input type="date" value={crFrom} onChange={e => setCrFrom(e.target.value)} style={{
                background: '#111', border: '1px solid #222', borderRadius: 8, color: '#fff', fontSize: 13, padding: '7px 12px', outline: 'none',
              }} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <label style={{ color: '#666', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.7 }}>To</label>
              <input type="date" value={crTo} onChange={e => setCrTo(e.target.value)} style={{
                background: '#111', border: '1px solid #222', borderRadius: 8, color: '#fff', fontSize: 13, padding: '7px 12px', outline: 'none',
              }} />
            </div>
            {/* Gross/Net toggle — reuse isNet */}
            <div style={{ display: 'flex', border: '1px solid #222', borderRadius: 8, overflow: 'hidden', marginLeft: 'auto' }}>
              <button onClick={() => setIsNet(false)} style={{ padding: '7px 16px', border: 'none', cursor: 'pointer', fontSize: 13, background: !isNet ? '#FF6B00' : '#111', color: !isNet ? '#fff' : '#888' }}>Gross</button>
              <button onClick={() => setIsNet(true)} style={{ padding: '7px 16px', border: 'none', cursor: 'pointer', fontSize: 13, background: isNet ? '#FF6B00' : '#111', color: isNet ? '#fff' : '#888' }}>Net</button>
            </div>
          </div>

          {/* Legend */}
          <div style={{ display: 'flex', gap: 20, marginBottom: 20 }}>
            {[
              { label: 'OnlyFans', color: '#00AFF0' },
              { label: 'Fansly', color: '#FF3EA5' },
              { label: 'OnlyFans (2nd)', color: '#9333EA' },
              { label: 'OnlyFans (3rd)', color: '#F97316' },
              { label: 'Fansly (2nd)', color: '#e11d7a' },
              { label: 'Fansly (3rd)', color: '#9f1259' },
            ].map(({ label, color }) => (
              <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <div style={{ width: 12, height: 12, borderRadius: 3, background: color }} />
                <span style={{ color: '#888', fontSize: 12 }}>{label}</span>
              </div>
            ))}
          </div>

          {/* Bar chart */}
          <div style={{ background: '#111', border: '1px solid #222', borderRadius: 12, padding: 24 }}>
            {crLoading ? (
              <div style={{ height: 360, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#555', fontSize: 14 }}>Loading…</div>
            ) : crRows.length === 0 ? (
              <div style={{ height: 360, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#555', fontSize: 14 }}>No data for selected range</div>
            ) : (() => {
              const allDays = Array.from(new Set(crRows.map(r => r.date))).sort()
              const sum = (plat: string) => allDays.map(d =>
                crRows.filter(r => r.date === d && r.platform === plat)
                      .reduce((s, r) => s + r.total_earnings_gross * apply, 0)
              )
              const crBarData = {
                labels: allDays.map(d => {
                  const [, m, day] = d.split('-')
                  return `${day}/${m}`
                }),
                datasets: [
                  { label: 'OnlyFans',       data: sum('onlyfans_1st'), backgroundColor: '#00AFF0', stack: 'combined', borderRadius: 0 },
                  { label: 'Fansly',         data: sum('fansly_1st'),   backgroundColor: '#FF3EA5', stack: 'combined', borderRadius: 0 },
                  { label: 'OnlyFans (2nd)', data: sum('onlyfans_2nd'), backgroundColor: '#9333EA', stack: 'combined', borderRadius: 0 },
                  { label: 'OnlyFans (3rd)', data: sum('onlyfans_3rd'), backgroundColor: '#F97316', stack: 'combined', borderRadius: 0 },
                  { label: 'Fansly (2nd)',   data: sum('fansly_2nd'),   backgroundColor: '#e11d7a', stack: 'combined', borderRadius: 0 },
                  { label: 'Fansly (3rd)',   data: sum('fansly_3rd'),   backgroundColor: '#9f1259', stack: 'combined', borderRadius: 0 },
                ],
              }
              const PLAT_META = [
                { key: 'onlyfans_1st', label: 'OnlyFans',       color: '#00AFF0' },
                { key: 'fansly_1st',   label: 'Fansly',         color: '#FF3EA5' },
                { key: 'onlyfans_2nd', label: 'OnlyFans (2nd)', color: '#9333EA' },
                { key: 'onlyfans_3rd', label: 'OnlyFans (3rd)', color: '#F97316' },
                { key: 'fansly_2nd',   label: 'Fansly (2nd)',   color: '#e11d7a' },
                { key: 'fansly_3rd',   label: 'Fansly (3rd)',   color: '#9f1259' },
              ]
              const crBarOptions = {
                responsive: true, maintainAspectRatio: false,
                onClick: (_: unknown, elements: { datasetIndex: number; index: number }[]) => {
                  if (!elements.length) { setCrClickDetail(null); return }
                  const { datasetIndex, index } = elements[0]
                  const meta = PLAT_META[datasetIndex]
                  setCrClickDetail({
                    date: allDays[index],
                    platformLabel: meta.label,
                    value: (crBarData.datasets[datasetIndex].data[index] as number) ?? 0,
                    color: meta.color,
                  })
                },
                plugins: {
                  legend: { display: false },
                  tooltip: {
                    mode: 'index' as const,
                    intersect: false,
                    backgroundColor: '#1a1a1a', borderColor: '#333', borderWidth: 1,
                    titleColor: '#888', bodyColor: '#fff', padding: 12,
                    filter: (item: { datasetIndex: number }) => item.datasetIndex === 0,
                    callbacks: {
                      title: (items: { label: string }[]) => items[0]?.label ?? '',
                      label: (ctx: { dataIndex: number; chart: { data: { datasets: { data: number[] }[] } } }) => {
                        const total = ctx.chart.data.datasets.reduce((s, ds) => s + ((ds.data[ctx.dataIndex] as number) ?? 0), 0)
                        return `Total: ${fmtDec(total)}`
                      },
                      afterLabel: () => 'Click a segment for platform detail',
                    },
                  },
                },
                scales: {
                  x: { stacked: true, grid: { color: '#1a1a1a' }, ticks: { color: '#666', maxTicksLimit: 20 } },
                  y: { stacked: true, grid: { color: '#1a1a1a' }, ticks: { color: '#666', callback: (v: number | string) => fmt(Number(v)) } },
                },
              }
              return (
                <>
                  <div style={{ height: 360 }}>
                    <Bar data={crBarData} options={crBarOptions as Parameters<typeof Bar>[0]['options']} />
                  </div>
                  {crClickDetail && (
                    <div style={{
                      marginTop: 16, padding: '14px 20px',
                      background: `${crClickDetail.color}12`,
                      border: `1px solid ${crClickDetail.color}40`,
                      borderLeft: `4px solid ${crClickDetail.color}`,
                      borderRadius: 10,
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    }}>
                      <div>
                        <span style={{ color: '#888', fontSize: 12 }}>{crClickDetail.date}</span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
                          <div style={{ width: 10, height: 10, borderRadius: 2, background: crClickDetail.color }} />
                          <span style={{ color: '#ccc', fontSize: 14, fontWeight: 600 }}>{crClickDetail.platformLabel}</span>
                        </div>
                      </div>
                      <span style={{ color: crClickDetail.color, fontSize: 26, fontWeight: 800, fontFamily: 'monospace' }}>
                        {fmtDec(crClickDetail.value)}
                      </span>
                      <button onClick={() => setCrClickDetail(null)} style={{ background: 'none', border: 'none', color: '#555', cursor: 'pointer', fontSize: 18, lineHeight: 1 }}>×</button>
                    </div>
                  )}
                </>
              )
            })()}
          </div>

          {/* Summary stat row */}
          {!crLoading && crRows.length > 0 && (() => {
            const totals = {
              onlyfans_1st: crRows.filter(r => r.platform === 'onlyfans_1st').reduce((s, r) => s + r.total_earnings_gross * apply, 0),
              fansly_1st:   crRows.filter(r => r.platform === 'fansly_1st').reduce((s, r) => s + r.total_earnings_gross * apply, 0),
              onlyfans_2nd: crRows.filter(r => r.platform === 'onlyfans_2nd').reduce((s, r) => s + r.total_earnings_gross * apply, 0),
              onlyfans_3rd: crRows.filter(r => r.platform === 'onlyfans_3rd').reduce((s, r) => s + r.total_earnings_gross * apply, 0),
              fansly_2nd:   crRows.filter(r => r.platform === 'fansly_2nd').reduce((s, r) => s + r.total_earnings_gross * apply, 0),
              fansly_3rd:   crRows.filter(r => r.platform === 'fansly_3rd').reduce((s, r) => s + r.total_earnings_gross * apply, 0),
            }
            const grandTotal = Object.values(totals).reduce((s, v) => s + v, 0)
            return (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 16, marginTop: 20 }}>
                {[
                  { label: 'Total',             value: grandTotal,           color: '#FF6B00' },
                  { label: 'OnlyFans',          value: totals.onlyfans_1st,  color: '#00AFF0' },
                  { label: 'Fansly',            value: totals.fansly_1st,    color: '#FF3EA5' },
                  { label: 'OnlyFans (2nd)',    value: totals.onlyfans_2nd,  color: '#9333EA' },
                  { label: 'OnlyFans (3rd)',    value: totals.onlyfans_3rd,  color: '#F97316' },
                  { label: 'Fansly (2nd)',      value: totals.fansly_2nd,    color: '#e11d7a' },
                  { label: 'Fansly (3rd)',      value: totals.fansly_3rd,    color: '#9f1259' },
                ].map(({ label, value, color }) => (
                  <div key={label} style={{ background: '#111', border: `1px solid #222`, borderRadius: 12, padding: '18px 20px', borderTop: `3px solid ${color}` }}>
                    <p style={{ color: '#666', fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.7, margin: '0 0 6px' }}>{label}</p>
                    <p style={{ color: '#fff', fontSize: 22, fontWeight: 700, fontFamily: 'monospace', margin: 0 }}>{fmtDec(value)}</p>
                    {grandTotal > 0 && <p style={{ color: '#555', fontSize: 11, margin: '4px 0 0' }}>{(value / grandTotal * 100).toFixed(1)}% of total</p>}
                  </div>
                ))}
              </div>
            )
          })()}
        </div>
      )}
    </div>
  )
}
