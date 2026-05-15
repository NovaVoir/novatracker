'use client'

import { useState, useEffect, useRef } from 'react'
import { format, subDays } from 'date-fns'
import PageHeader from '@/components/PageHeader'
import {
  Chart as ChartJS,
  CategoryScale, LinearScale, PointElement, LineElement,
  ArcElement, Filler, Tooltip, Legend,
} from 'chart.js'
import { Line, Doughnut } from 'react-chartjs-2'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, ArcElement, Filler, Tooltip, Legend)

interface DayRevenue {
  date: string
  of_main: number
  of_creator: number
  fansly: number
}

interface FormValues {
  of_main: string
  of_creator: string
  fansly: string
}

const today = format(new Date(), 'yyyy-MM-dd')

export default function RevenueDashboard() {
  const [selectedDate, setSelectedDate] = useState(today)
  const [isNet, setIsNet] = useState(false)
  const [chartType, setChartType] = useState<'area' | 'donut'>('area')
  const [formOpen, setFormOpen] = useState(false)
  const [form, setForm] = useState<FormValues>({ of_main: '', of_creator: '', fansly: '' })
  const [saving, setSaving] = useState(false)
  const [dayData, setDayData] = useState<DayRevenue | null>(null)
  const [history, setHistory] = useState<DayRevenue[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchData()
  }, [selectedDate])

  async function fetchData() {
    setLoading(true)
    try {
      const [dayRes, histRes] = await Promise.all([
        fetch(`/api/revenue?date=${selectedDate}`),
        fetch(`/api/revenue?days=30`),
      ])
      if (dayRes.ok) {
        const d = await dayRes.json()
        setDayData(d.data || null)
        if (d.data) {
          setForm({
            of_main: String(d.data.of_main || ''),
            of_creator: String(d.data.of_creator || ''),
            fansly: String(d.data.fansly || ''),
          })
        } else {
          setForm({ of_main: '', of_creator: '', fansly: '' })
        }
      }
      if (histRes.ok) {
        const h = await histRes.json()
        setHistory(h.data || [])
      }
    } finally {
      setLoading(false)
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      const res = await fetch('/api/revenue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: selectedDate,
          of_main: parseFloat(form.of_main) || 0,
          of_creator: parseFloat(form.of_creator) || 0,
          fansly: parseFloat(form.fansly) || 0,
        }),
      })
      if (res.ok) {
        setFormOpen(false)
        fetchData()
      }
    } finally {
      setSaving(false)
    }
  }

  const NET = isNet ? 0.8 : 1

  const dayTotal = dayData
    ? ((dayData.of_main + dayData.of_creator + dayData.fansly) * NET)
    : 0

  const yesterday = history.find(h => h.date === format(subDays(new Date(selectedDate), 1), 'yyyy-MM-dd'))
  const yesterdayTotal = yesterday
    ? (yesterday.of_main + yesterday.of_creator + yesterday.fansly) * NET
    : null

  const dayChange = yesterdayTotal && yesterdayTotal > 0
    ? ((dayTotal - yesterdayTotal) / yesterdayTotal * 100).toFixed(1)
    : null

  const sorted30 = [...history].sort((a, b) => a.date.localeCompare(b.date)).slice(-30)
  const labels = sorted30.map(d => format(new Date(d.date + 'T00:00:00'), 'MMM d'))
  const totals = sorted30.map(d => ((d.of_main + d.of_creator + d.fansly) * NET))

  const areaData = {
    labels,
    datasets: [{
      label: 'Revenue',
      data: totals,
      fill: true,
      borderColor: '#FF6B00',
      backgroundColor: (ctx: { chart: ChartJS }) => {
        const gradient = ctx.chart.ctx.createLinearGradient(0, 0, 0, 300)
        gradient.addColorStop(0, 'rgba(255,107,0,0.4)')
        gradient.addColorStop(1, 'rgba(255,107,0,0.02)')
        return gradient
      },
      tension: 0.4,
      pointBackgroundColor: '#FF6B00',
      pointRadius: 4,
      pointHoverRadius: 6,
    }],
  }

  const areaOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#1a1a1a',
        borderColor: '#333',
        borderWidth: 1,
        titleColor: '#888',
        bodyColor: '#fff',
        callbacks: {
          label: (ctx: { parsed: { y: number } }) => `$${ctx.parsed.y.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        },
      },
    },
    scales: {
      x: { grid: { color: '#1a1a1a' }, ticks: { color: '#666' } },
      y: {
        grid: { color: '#1a1a1a' }, ticks: {
          color: '#666',
          callback: (v: number | string) => `$${Number(v).toLocaleString()}`,
        }
      },
    },
  }

  const donutData = {
    labels: ['OF Main', 'OF Creator', 'Fansly'],
    datasets: [{
      data: dayData
        ? [dayData.of_main * NET, dayData.of_creator * NET, dayData.fansly * NET]
        : [1, 1, 1],
      backgroundColor: ['#3B82F6', '#8B5CF6', '#FF6B00'],
      borderColor: '#111111',
      borderWidth: 3,
    }],
  }

  const donutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom' as const,
        labels: { color: '#888', padding: 20, font: { size: 13 } },
      },
      tooltip: {
        backgroundColor: '#1a1a1a',
        borderColor: '#333',
        borderWidth: 1,
        bodyColor: '#fff',
        callbacks: {
          label: (ctx: { label: string; parsed: number; dataset: { data: number[] } }) => {
            const total = ctx.dataset.data.reduce((a: number, b: number) => a + b, 0)
            const pct = total > 0 ? (ctx.parsed / total * 100).toFixed(1) : '0.0'
            return ` ${ctx.label}: $${ctx.parsed.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${pct}%)`
          },
        },
      },
    },
  }

  const fmt = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

  const metrics = [
    { label: 'Subscriptions', value: fmt(0), color: '#3B82F6' },
    { label: 'Posts Revenue', value: fmt(0), color: '#8B5CF6' },
    { label: 'Messages Revenue', value: fmt(0), color: '#22C55E' },
    { label: 'Tips', value: fmt(0), color: '#FFD700' },
    { label: 'Fansly Revenue', value: fmt(dayData ? dayData.fansly * NET : 0), color: '#FF6B00' },
    { label: 'Net Total', value: fmt(dayData ? (dayData.of_main + dayData.of_creator + dayData.fansly) * 0.8 : 0), color: '#22C55E' },
  ]

  return (
    <div>
      <PageHeader title="Revenue Dashboard" subtitle="Daily earnings across OnlyFans and Fansly." />

      {/* Controls */}
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 28, flexWrap: 'wrap' }}>
        <input
          type="date"
          value={selectedDate}
          onChange={e => setSelectedDate(e.target.value)}
          style={{
            background: '#111111', border: '1px solid #222', borderRadius: 8,
            padding: '8px 12px', color: '#fff', fontSize: 13,
          }}
        />
        <div style={{ display: 'flex', gap: 0, border: '1px solid #222', borderRadius: 8, overflow: 'hidden' }}>
          {(['gross', 'net'] as const).map(t => (
            <button
              key={t}
              onClick={() => setIsNet(t === 'net')}
              style={{
                padding: '8px 16px', border: 'none', cursor: 'pointer', fontSize: 13,
                background: (isNet ? 'net' : 'gross') === t ? '#FF6B00' : '#111111',
                color: (isNet ? 'net' : 'gross') === t ? '#fff' : '#888',
              }}
            >
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 0, border: '1px solid #222', borderRadius: 8, overflow: 'hidden' }}>
          {(['area', 'donut'] as const).map(t => (
            <button
              key={t}
              onClick={() => setChartType(t)}
              style={{
                padding: '8px 16px', border: 'none', cursor: 'pointer', fontSize: 13,
                background: chartType === t ? '#FF6B00' : '#111111',
                color: chartType === t ? '#fff' : '#888',
              }}
            >
              {t.charAt(0).toUpperCase() + t.slice(1)} Chart
            </button>
          ))}
        </div>
      </div>

      {/* Top row */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>
        {/* Total card */}
        <div style={{ background: '#111111', border: '1px solid #222', borderRadius: 12, padding: 28 }}>
          <p style={{ color: '#888', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.8, margin: '0 0 8px' }}>
            Total Earnings — {format(new Date(selectedDate + 'T00:00:00'), 'MMMM d, yyyy')}
          </p>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 12 }}>
            <span style={{ color: '#FF6B00', fontSize: 44, fontWeight: 800, lineHeight: 1 }}>
              {loading ? '—' : fmt(dayTotal)}
            </span>
            {dayChange !== null && (
              <span style={{ color: parseFloat(dayChange) >= 0 ? '#22C55E' : '#EF4444', fontSize: 14, fontWeight: 600 }}>
                {parseFloat(dayChange) >= 0 ? '↑' : '↓'} {Math.abs(parseFloat(dayChange))}%
              </span>
            )}
          </div>
          <div style={{ display: 'flex', gap: 20, marginTop: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#3B82F6', display: 'inline-block' }} />
              <span style={{ color: '#888', fontSize: 13 }}>OF Main</span>
              <span style={{ color: '#fff', fontSize: 13, fontWeight: 600, marginLeft: 4 }}>
                {dayData ? fmt(dayData.of_main * NET) : '$0.00'}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#8B5CF6', display: 'inline-block' }} />
              <span style={{ color: '#888', fontSize: 13 }}>OF Creator</span>
              <span style={{ color: '#fff', fontSize: 13, fontWeight: 600, marginLeft: 4 }}>
                {dayData ? fmt(dayData.of_creator * NET) : '$0.00'}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#FF6B00', display: 'inline-block' }} />
              <span style={{ color: '#888', fontSize: 13 }}>Fansly</span>
              <span style={{ color: '#fff', fontSize: 13, fontWeight: 600, marginLeft: 4 }}>
                {dayData ? fmt(dayData.fansly * NET) : '$0.00'}
              </span>
            </div>
          </div>
        </div>

        {/* Metric cards */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
          {metrics.map(m => (
            <div key={m.label} style={{ background: '#111111', border: '1px solid #222', borderRadius: 12, padding: '16px 18px' }}>
              <p style={{ color: '#888', fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.7, margin: '0 0 6px' }}>{m.label}</p>
              <p style={{ color: m.color, fontSize: 18, fontWeight: 700, margin: 0 }}>{m.value}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Manual Input */}
      <div style={{ background: '#111111', border: '1px solid #222', borderRadius: 12, marginBottom: 20, overflow: 'hidden' }}>
        <button
          onClick={() => setFormOpen(v => !v)}
          style={{
            width: '100%', padding: '16px 24px', background: 'none', border: 'none',
            color: '#fff', fontSize: 14, fontWeight: 600, cursor: 'pointer',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          }}
        >
          <span>Manual Input for {format(new Date(selectedDate + 'T00:00:00'), 'MMMM d, yyyy')}</span>
          <span style={{ color: '#888', fontSize: 18 }}>{formOpen ? '−' : '+'}</span>
        </button>
        {formOpen && (
          <form onSubmit={handleSave} style={{ padding: '0 24px 24px' }}>
            <div style={{ display: 'flex', gap: 16, marginBottom: 16 }}>
              {[
                { key: 'of_main', label: 'OnlyFans Main ($)' },
                { key: 'of_creator', label: 'OnlyFans Creator ($)' },
                { key: 'fansly', label: 'Fansly ($)' },
              ].map(({ key, label }) => (
                <div key={key} style={{ flex: 1 }}>
                  <label style={{ display: 'block', color: '#888', fontSize: 12, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.7 }}>
                    {label}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={form[key as keyof FormValues]}
                    onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))}
                    placeholder="0.00"
                    style={{
                      width: '100%', background: '#1a1a1a', border: '1px solid #333',
                      borderRadius: 8, padding: '10px 12px', color: '#fff', fontSize: 14,
                    }}
                  />
                </div>
              ))}
            </div>
            <button
              type="submit"
              disabled={saving}
              style={{
                background: '#FF6B00', color: '#fff', border: 'none', borderRadius: 8,
                padding: '10px 24px', fontSize: 14, fontWeight: 600, cursor: 'pointer',
                opacity: saving ? 0.7 : 1,
              }}
            >
              {saving ? 'Saving...' : 'Save'}
            </button>
          </form>
        )}
      </div>

      {/* Chart */}
      <div style={{ background: '#111111', border: '1px solid #222', borderRadius: 12, padding: 28 }}>
        <h3 style={{ color: '#fff', fontSize: 15, fontWeight: 600, margin: '0 0 20px' }}>
          {chartType === 'area' ? '30-Day Revenue' : `Revenue Split — ${format(new Date(selectedDate + 'T00:00:00'), 'MMMM d, yyyy')}`}
        </h3>
        <div style={{ height: 320 }}>
          {chartType === 'area'
            ? <Line data={areaData} options={areaOptions as Parameters<typeof Line>[0]['options']} />
            : <Doughnut data={donutData} options={donutOptions as Parameters<typeof Doughnut>[0]['options']} />
          }
        </div>
      </div>
    </div>
  )
}
