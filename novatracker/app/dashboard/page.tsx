'use client'

import { useState, useEffect, useCallback } from 'react'
import {
  Chart as ChartJS,
  CategoryScale, LinearScale, PointElement, LineElement,
  ArcElement, Filler, Tooltip, Legend,
} from 'chart.js'
import { Line, Doughnut } from 'react-chartjs-2'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, ArcElement, Filler, Tooltip, Legend)

const MODELS = ['Sabrina', 'Emily', 'Julia', 'Lily', 'Luna', 'Mia', 'Olivia', 'Rosa', 'Yasmin', 'Rina', 'Yasmin Shami'] as const
type ModelName = typeof MODELS[number]
type Period = 'day' | 'week' | 'month'
type HeroView = 'yesterday' | 'day' | 'week' | 'month' | 'last_month' | 'predict'

const MODEL_COLOURS: Record<string, string> = {
  Sabrina:      '#FF6B00',
  Emily:        '#3B82F6',
  Julia:        '#22C55E',
  Lily:         '#A855F7',
  Luna:         '#F59E0B',
  Mia:          '#EF4444',
  Olivia:       '#06B6D4',
  Rosa:         '#EC4899',
  Yasmin:       '#84CC16',
  Rina:         '#14B8A6',
  'Yasmin Shami': '#F43F5E',
}

interface GGDeal { package_price: number; start_date: string | null; created_at: string }

// Return the date string to use for period-bucketing a GG deal
function ggDate(d: GGDeal) { return d.start_date ?? d.created_at.slice(0, 10) }

function ggRevForRange(deals: GGDeal[], from: string, to: string) {
  return deals.filter(d => { const dt = ggDate(d); return dt >= from && dt <= to })
              .reduce((s, d) => s + Number(d.package_price), 0)
}

// Compute date ranges once — reused below
function todayStr()          { return new Date().toISOString().slice(0, 10) }
function yesterdayStr()      { const d = new Date(); d.setDate(d.getDate()-1); return d.toISOString().slice(0, 10) }
function weekStartStr()      { const d = new Date(); d.setDate(d.getDate() - (d.getDay() === 0 ? 6 : d.getDay()-1)); return d.toISOString().slice(0, 10) }
function monthStartStr()     { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-01` }
function lastMonthStartStr() { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth()-1); return d.toISOString().slice(0,10) }
function lastMonthEndStr()   { const d = new Date(); d.setDate(0); return d.toISOString().slice(0,10) }  // day 0 = last day of prev month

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
  const [platforms, setPlatforms] = useState<string[]>(['onlyfans_main', 'onlyfans_2nd', 'fansly'])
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
    if (!res.ok) { setError('Failed to load data.'); setLoading(false); return }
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

  const heroRows = heroView === 'yesterday' ? yesterdayData
    : heroView === 'day'        ? todayData
    : heroView === 'week'       ? weekData
    : heroView === 'last_month' ? lastMonthData
    : monthData

  // GG raw revenue for the currently selected hero time window
  const ggHeroRaw = showGG ? (
    heroView === 'yesterday'  ? ggRevForRange(ggDeals, yesterdayStr(),    yesterdayStr())  :
    heroView === 'day'        ? ggRevForRange(ggDeals, todayStr(),         todayStr())      :
    heroView === 'week'       ? ggRevForRange(ggDeals, weekStartStr(),     todayStr())      :
    heroView === 'last_month' ? ggRevForRange(ggDeals, lastMonthStartStr(), lastMonthEndStr()) :
                                ggRevForRange(ggDeals, monthStartStr(),    todayStr())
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
  // GG revenue for the month-to-date window (used in prediction)
  const ggMonthRaw = showGG ? ggRevForRange(ggDeals, monthStartStr(), todayStr()) : 0
  const mtdEarnings = (monthData.reduce((s, r) => s + r.total_earnings_gross, 0) + ggMonthRaw) * apply
  const dailyAvg = dayOfMonth > 0 ? mtdEarnings / dayOfMonth : 0
  const predictedTotal = dailyAvg * daysInMonth
  const monthProgress = Math.round((dayOfMonth / daysInMonth) * 100)

  function togglePlatform(p: string) {
    setPlatforms(prev => prev.includes(p) ? prev.filter(x => x !== p) : [...prev, p])
  }

  const rows = data?.rows ?? []
  const trendRows = data?.trendRows ?? []

  // GG revenue for the period selector window (day/week/month)
  const ggPeriodRaw = showGG ? (
    period === 'day'   ? ggRevForRange(ggDeals, todayStr(),     todayStr())    :
    period === 'week'  ? ggRevForRange(ggDeals, weekStartStr(),  todayStr())   :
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

  let lineDatasets
  if (model === 'all') {
    const modelNames = Array.from(new Set(trendRows.map(r => r.model_name))).sort()
    lineDatasets = modelNames.map(m => {
      const byDate: Record<string, number> = {}
      trendRows.filter(r => r.model_name === m).forEach(r => { byDate[r.date] = (byDate[r.date] ?? 0) + r.total_earnings_gross * apply })
      return {
        label: m,
        data: allDates.map(d => byDate[d] ?? 0),
        borderColor: MODEL_COLOURS[m] ?? '#888',
        backgroundColor: 'transparent',
        tension: 0.4,
        pointRadius: 3,
        pointHoverRadius: 5,
      }
    })
  } else {
    const byDate: Record<string, number> = {}
    trendRows.forEach(r => { byDate[r.date] = (byDate[r.date] ?? 0) + r.total_earnings_gross * apply })
    lineDatasets = [{
      label: model,
      data: allDates.map(d => byDate[d] ?? 0),
      borderColor: MODEL_COLOURS[model] ?? '#FF6B00',
      backgroundColor: (ctx: { chart: ChartJS }) => {
        const gradient = ctx.chart.ctx.createLinearGradient(0, 0, 0, 280)
        gradient.addColorStop(0, `${MODEL_COLOURS[model] ?? '#FF6B00'}40`)
        gradient.addColorStop(1, `${MODEL_COLOURS[model] ?? '#FF6B00'}05`)
        return gradient
      },
      fill: true,
      tension: 0.4,
      pointRadius: 3,
      pointHoverRadius: 5,
    }]
  }

  const areaData = { labels: chartLabels, datasets: lineDatasets }
  const areaOptions = {
    responsive: true, maintainAspectRatio: false,
    plugins: {
      legend: { display: model === 'all', labels: { color: '#888', boxWidth: 12, font: { size: 11 } } },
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
    const platLabel = (p: string) => p === 'onlyfans_main' ? 'OnlyFans Main' : p === 'onlyfans_2nd' ? 'OnlyFans 2nd' : p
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

      {/* Controls */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', marginBottom: 28 }}>

        {/* Model pills */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button onClick={() => setModel('all')} style={pillBtn(model === 'all')}>All Models</button>
          {MODELS.map(m => (
            <button key={m} onClick={() => setModel(m)} style={pillBtn(model === m)}>{m}</button>
          ))}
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
            { id: 'onlyfans_main', label: 'OnlyFans' },
            { id: 'onlyfans_2nd', label: 'OnlyFans 2nd' },
            { id: 'fansly', label: 'Fansly' },
          ].map(pl => (
            <button key={pl.id} onClick={() => togglePlatform(pl.id)} style={{
              padding: '6px 14px', borderRadius: 999, border: `1px solid ${platforms.includes(pl.id) ? '#FF6B00' : '#333'}`,
              cursor: 'pointer', fontSize: 13, background: platforms.includes(pl.id) ? 'rgba(255,107,0,0.1)' : 'transparent',
              color: platforms.includes(pl.id) ? '#FF6B00' : '#555',
            }}>{pl.label}</button>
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
      </div>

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
            <div style={{ background: '#111111', border: '1px solid #222', borderRadius: 12, padding: 24 }}>
              <p style={{ color: '#888', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.7, margin: '0 0 20px' }}>30-Day Trend</p>
              <div style={{ height: 280 }}>
                {allDates.length > 0
                  ? <Line data={areaData} options={areaOptions as Parameters<typeof Line>[0]['options']} />
                  : <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: '#555', fontSize: 13 }}>No trend data</div>
                }
              </div>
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
    </div>
  )
}
