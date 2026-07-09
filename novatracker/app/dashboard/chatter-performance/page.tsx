'use client'

import { useEffect, useState, useMemo, useCallback } from 'react'

const ORANGE = '#FF6B00'
const PRESET_TEAMS = ['OF Team 1', 'OF Team 2', 'OF Team 3', 'OF Team 4', 'Unassigned']
const TEAM_COLORS: Record<string, string> = {
  'OF Team 1':  '#3B82F6',
  'OF Team 2':  '#8B5CF6',
  'OF Team 3':  '#EC4899',
  'OF Team 4':  '#F59E0B',
  'Unassigned': '#444',
}
function teamColor(team: string) { return TEAM_COLORS[team] ?? '#06B6D4' }

interface DailyRow {
  id: number; employee_name: string; date: string
  sales: number; ppv_sales: number; tips: number; direct_message_sales: number
  direct_messages_sent: number; direct_ppvs_sent: number; ppvs_unlocked: number
  fans_chatted: number; fans_who_spent: number; character_count: number
}

interface Summary {
  name: string; team: string
  total_sales: number; ppv_sales: number; tips: number
  messages_sent: number; ppvs_sent: number; golden_ratio: number
  ppvs_unlocked: number; unlock_rate: number
  fans_chatted: number; fans_who_spent: number; fan_cvr: number
  avg_earnings_per_fan: number; character_count: number
}

function getWeekStart(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00')
  const day = d.getDay()
  d.setDate(d.getDate() + (day === 0 ? -6 : 1 - day))
  return d.toISOString().slice(0, 10)
}
function weekLabel(ws: string): string {
  const s = new Date(ws + 'T00:00:00'), e = new Date(ws + 'T00:00:00')
  e.setDate(e.getDate() + 6)
  const fmt = (d: Date) => `${d.getDate()} ${d.toLocaleString('default', { month: 'short' })}`
  return `${fmt(s)} – ${fmt(e)}`
}

function aggregate(rows: DailyRow[], team: string): Summary {
  let sales = 0, ppv = 0, tips = 0, dms = 0, msgs = 0, ppvs = 0, unlocked = 0, fans = 0, spent = 0, chars = 0
  for (const r of rows) {
    sales    += Number(r.sales ?? 0)
    ppv      += Number(r.ppv_sales ?? 0)
    tips     += Number(r.tips ?? 0)
    dms      += Number(r.direct_message_sales ?? 0)
    msgs     += Number(r.direct_messages_sent ?? 0)
    ppvs     += Number(r.direct_ppvs_sent ?? 0)
    unlocked += Number(r.ppvs_unlocked ?? 0)
    fans     += Number(r.fans_chatted ?? 0)
    spent    += Number(r.fans_who_spent ?? 0)
    chars    += Number(r.character_count ?? 0)
  }
  return {
    name: rows[0].employee_name, team,
    total_sales: sales, ppv_sales: ppv, tips,
    messages_sent: msgs, ppvs_sent: ppvs, golden_ratio: msgs > 0 ? ppvs / msgs * 100 : 0,
    ppvs_unlocked: unlocked, unlock_rate: ppvs > 0 ? unlocked / ppvs * 100 : 0,
    fans_chatted: fans, fans_who_spent: spent, fan_cvr: fans > 0 ? spent / fans * 100 : 0,
    avg_earnings_per_fan: spent > 0 ? dms / spent : 0, character_count: chars,
  }
}

type SortCol = keyof Omit<Summary, 'name' | 'team'>
type SortDir = 'asc' | 'desc'

const COLS: { key: SortCol; label: string; fmt: (c: Summary) => string; color?: () => string }[] = [
  { key: 'total_sales',          label: 'Total Sales',  fmt: c => `$${Math.round(c.total_sales).toLocaleString()}`, color: () => ORANGE },
  { key: 'ppv_sales',            label: 'PPV Sales',    fmt: c => `$${Math.round(c.ppv_sales).toLocaleString()}` },
  { key: 'tips',                 label: 'Tips',         fmt: c => `$${Math.round(c.tips).toLocaleString()}` },
  { key: 'messages_sent',        label: 'Msgs Sent',    fmt: c => c.messages_sent.toLocaleString() },
  { key: 'ppvs_sent',            label: 'PPVs Sent',    fmt: c => c.ppvs_sent.toLocaleString() },
  { key: 'golden_ratio',         label: 'Golden Ratio', fmt: c => `${c.golden_ratio.toFixed(2)}%` },
  { key: 'ppvs_unlocked',        label: 'Unlocked',     fmt: c => c.ppvs_unlocked.toLocaleString() },
  { key: 'unlock_rate',          label: 'Unlock Rate',  fmt: c => `${c.unlock_rate.toFixed(1)}%` },
  { key: 'fans_chatted',         label: 'Fans Chatted', fmt: c => c.fans_chatted.toLocaleString() },
  { key: 'fans_who_spent',       label: 'Fans Spent',   fmt: c => c.fans_who_spent.toLocaleString() },
  { key: 'fan_cvr',              label: 'Fan CVR',      fmt: c => `${c.fan_cvr.toFixed(1)}%`, color: () => '#22C55E' },
  { key: 'avg_earnings_per_fan', label: 'Avg $/Fan',    fmt: c => `$${c.avg_earnings_per_fan.toFixed(2)}` },
  { key: 'character_count',      label: 'Characters',   fmt: c => c.character_count.toLocaleString() },
]

function buildInsights(data: Summary[]): { label: string; text: string }[] {
  const active = data.filter(c => c.total_sales > 0 || c.messages_sent > 0)
  if (active.length < 2) return []
  const tips: { label: string; text: string }[] = []
  const top = (arr: Summary[], k: SortCol) => [...arr].sort((a, b) => (b[k] as number) - (a[k] as number))

  const bySales = top(active, 'total_sales')
  tips.push({ label: 'Sales', text: `Top earner: ${bySales[0].name} ($${Math.round(bySales[0].total_sales).toLocaleString()}) — lowest: ${bySales[bySales.length - 1].name} ($${Math.round(bySales[bySales.length - 1].total_sales).toLocaleString()}).` })

  const cvr = top(active.filter(c => c.fans_chatted >= 20), 'fan_cvr')
  if (cvr.length >= 2) tips.push({ label: 'Fan CVR', text: `Best: ${cvr[0].name} (${cvr[0].fan_cvr.toFixed(1)}%). Needs attention: ${cvr[cvr.length - 1].name} (${cvr[cvr.length - 1].fan_cvr.toFixed(1)}%).` })

  const ur = top(active.filter(c => c.ppvs_sent >= 10), 'unlock_rate')
  if (ur.length >= 2) tips.push({ label: 'Unlock Rate', text: `Best: ${ur[0].name} (${ur[0].unlock_rate.toFixed(1)}%). Lowest: ${ur[ur.length - 1].name} (${ur[ur.length - 1].unlock_rate.toFixed(1)}%).` })

  const ae = top(active.filter(c => c.fans_who_spent >= 5), 'avg_earnings_per_fan')
  if (ae.length >= 2) tips.push({ label: 'Avg $/Fan', text: `Highest: ${ae[0].name} ($${ae[0].avg_earnings_per_fan.toFixed(2)}). Lowest: ${ae[ae.length - 1].name} ($${ae[ae.length - 1].avg_earnings_per_fan.toFixed(2)}).` })

  return tips
}

export default function ChatterPerformancePage() {
  const [rows, setRows]                 = useState<DailyRow[]>([])
  const [teamMap, setTeamMap]           = useState<Record<string, string>>({})
  const [loading, setLoading]           = useState(true)
  const [teamError, setTeamError]       = useState<string | null>(null)
  const [tab, setTab]                   = useState<'overview' | 'weekly'>('overview')
  const [sortCol, setSortCol]           = useState<SortCol>('total_sales')
  const [sortDir, setSortDir]           = useState<SortDir>('desc')
  const [wSortCol, setWSortCol]         = useState<SortCol>('total_sales')
  const [wSortDir, setWSortDir]         = useState<SortDir>('desc')
  const [selectedWeek, setSelectedWeek] = useState<string>('')
  const [deleteModal, setDeleteModal]   = useState<string | null>(null)
  const [deleting, setDeleting]         = useState(false)
  const [savingTeam, setSavingTeam]     = useState<string | null>(null)

  useEffect(() => {
    Promise.all([
      fetch('/api/chatter-stats').then(r => r.json()),
      fetch('/api/chatter-teams').then(r => r.json()),
    ]).then(([stats, teams]) => {
      setRows(stats.rows ?? [])
      if (teams.error) {
        setTeamError(teams.error)
      } else {
        const map: Record<string, string> = {}
        for (const t of (teams.teams ?? [])) map[t.employee_name] = t.team
        setTeamMap(map)
      }
      setLoading(false)
    }).catch(() => setLoading(false))
  }, [])

  const chatters = useMemo((): Summary[] => {
    const map = new Map<string, DailyRow[]>()
    for (const r of rows) { const l = map.get(r.employee_name) ?? []; l.push(r); map.set(r.employee_name, l) }
    return Array.from(map.entries()).map(([name, rs]) => aggregate(rs, teamMap[name] ?? 'Unassigned'))
  }, [rows, teamMap])

  const sorted = useMemo(() =>
    [...chatters].sort((a, b) => sortDir === 'desc'
      ? (b[sortCol] as number) - (a[sortCol] as number)
      : (a[sortCol] as number) - (b[sortCol] as number)
    ), [chatters, sortCol, sortDir])

  const weeks = useMemo(() => {
    const set = new Set<string>()
    for (const r of rows) set.add(getWeekStart(r.date))
    return Array.from(set).sort().reverse()
  }, [rows])

  useEffect(() => { if (weeks.length && !selectedWeek) setSelectedWeek(weeks[0]) }, [weeks, selectedWeek])

  const weeklyData = useMemo((): Summary[] => {
    if (!selectedWeek) return []
    const end = new Date(selectedWeek + 'T00:00:00')
    end.setDate(end.getDate() + 6)
    const endStr = end.toISOString().slice(0, 10)
    const weekRows = rows.filter(r => r.date >= selectedWeek && r.date <= endStr)
    const map = new Map<string, DailyRow[]>()
    for (const r of weekRows) { const l = map.get(r.employee_name) ?? []; l.push(r); map.set(r.employee_name, l) }
    return Array.from(map.entries()).map(([name, rs]) => aggregate(rs, teamMap[name] ?? 'Unassigned'))
  }, [rows, selectedWeek, teamMap])

  const sortedWeekly = useMemo(() =>
    [...weeklyData].sort((a, b) => wSortDir === 'desc'
      ? (b[wSortCol] as number) - (a[wSortCol] as number)
      : (a[wSortCol] as number) - (b[wSortCol] as number)
    ), [weeklyData, wSortCol, wSortDir])

  const overviewInsights = useMemo(() => buildInsights(chatters), [chatters])
  const weeklyInsights   = useMemo(() => buildInsights(weeklyData), [weeklyData])

  function toggleSort(col: SortCol) {
    if (sortCol === col) setSortDir(d => d === 'desc' ? 'asc' : 'desc')
    else { setSortCol(col); setSortDir('desc') }
  }
  function toggleWSort(col: SortCol) {
    if (wSortCol === col) setWSortDir(d => d === 'desc' ? 'asc' : 'desc')
    else { setWSortCol(col); setWSortDir('desc') }
  }

  const saveTeam = useCallback(async (name: string, team: string) => {
    setSavingTeam(name)
    setTeamMap(prev => ({ ...prev, [name]: team }))
    const res = await fetch('/api/chatter-teams', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ employee_name: name, team }),
    })
    const json = await res.json()
    if (json.error) setTeamError(json.error)
    setSavingTeam(null)
  }, [])

  async function deleteChatter() {
    if (!deleteModal) return
    setDeleting(true)
    await fetch(`/api/chatter-stats?employee=${encodeURIComponent(deleteModal)}`, { method: 'DELETE' })
    setRows(prev => prev.filter(r => r.employee_name !== deleteModal))
    setDeleting(false)
    setDeleteModal(null)
  }

  // Grouped sections used by both tabs
  function groupByTeam(data: Summary[]) {
    return PRESET_TEAMS
      .map(team => ({ team, chatters: data.filter(c => c.team === team) }))
      .filter(g => g.chatters.length > 0)
  }

  const TH = ({ col, current, dir, onClick }: { col: SortCol; current: SortCol; dir: SortDir; onClick: () => void }) => (
    <th onClick={onClick} style={{
      padding: '8px 12px', color: current === col ? ORANGE : '#555',
      textAlign: 'left', borderBottom: '1px solid #1a1a1a', whiteSpace: 'nowrap',
      cursor: 'pointer', fontSize: 11, fontWeight: 700, textTransform: 'uppercase',
      letterSpacing: 0.8, userSelect: 'none', background: '#0d0d0d',
    }}>
      {COLS.find(c => c.key === col)?.label ?? col} {current === col ? (dir === 'desc' ? '↓' : '↑') : ''}
    </th>
  )

  const TeamSection = ({ group, currentSort, currentDir, onToggle, showControls }: {
    group: { team: string; chatters: Summary[] }
    currentSort: SortCol; currentDir: SortDir; onToggle: (c: SortCol) => void
    showControls?: boolean
  }) => (
    <div style={{ marginBottom: 36 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
        <div style={{ width: 4, height: 20, borderRadius: 999, background: teamColor(group.team) }} />
        <h3 style={{ color: teamColor(group.team), fontSize: 14, fontWeight: 800, textTransform: 'uppercase', letterSpacing: 1.2, margin: 0 }}>
          {group.team}
        </h3>
        <span style={{ color: '#333', fontSize: 12 }}>{group.chatters.length} chatters</span>
      </div>
      <div style={{ background: '#111', border: `1px solid ${teamColor(group.team)}22`, borderRadius: 12, overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ borderCollapse: 'collapse', width: '100%' }}>
            <thead>
              <tr>
                <th style={{ padding: '8px 12px 8px 20px', color: '#555', textAlign: 'left', borderBottom: '1px solid #1a1a1a', fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, background: '#0d0d0d', whiteSpace: 'nowrap' }}>Chatter</th>
                {showControls && <th style={{ padding: '8px 12px', color: '#555', textAlign: 'left', borderBottom: '1px solid #1a1a1a', fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, background: '#0d0d0d', whiteSpace: 'nowrap' }}>Team</th>}
                {COLS.map(c => <TH key={c.key} col={c.key} current={currentSort} dir={currentDir} onClick={() => onToggle(c.key)} />)}
                {showControls && <th style={{ padding: '8px 12px', background: '#0d0d0d', borderBottom: '1px solid #1a1a1a' }} />}
              </tr>
            </thead>
            <tbody>
              {group.chatters.map((c, i) => (
                <tr key={c.name} style={{ background: i % 2 === 0 ? 'transparent' : '#0a0a0a' }}>
                  <td style={{ padding: '9px 12px 9px 20px', color: '#fff', fontWeight: 600, fontSize: 14, borderBottom: '1px solid #111', whiteSpace: 'nowrap' }}>{c.name}</td>
                  {showControls && (
                    <td style={{ padding: '9px 12px', borderBottom: '1px solid #111', whiteSpace: 'nowrap' }}>
                      <select
                        value={teamMap[c.name] ?? 'Unassigned'}
                        onChange={e => saveTeam(c.name, e.target.value)}
                        disabled={savingTeam === c.name}
                        style={{
                          background: '#1a1a1a', border: `1px solid ${teamColor(teamMap[c.name] ?? 'Unassigned')}55`,
                          borderRadius: 6, color: teamColor(teamMap[c.name] ?? 'Unassigned'),
                          fontSize: 12, fontWeight: 700, padding: '4px 8px', cursor: 'pointer', outline: 'none',
                        }}
                      >
                        {PRESET_TEAMS.map(t => <option key={t} value={t}>{t}</option>)}
                      </select>
                    </td>
                  )}
                  {COLS.map(col => (
                    <td key={col.key} style={{
                      padding: '9px 12px', fontFamily: 'monospace', fontSize: 13,
                      borderBottom: '1px solid #111', whiteSpace: 'nowrap',
                      color: col.color ? col.color() : '#ccc',
                      fontWeight: col.key === 'total_sales' ? 700 : 400,
                    }}>{col.fmt(c)}</td>
                  ))}
                  {showControls && (
                    <td style={{ padding: '9px 12px', borderBottom: '1px solid #111', textAlign: 'center' }}>
                      <button onClick={() => setDeleteModal(c.name)} style={{
                        background: 'none', border: '1px solid #2a2a2a', borderRadius: 6,
                        color: '#444', cursor: 'pointer', padding: '3px 8px', fontSize: 12,
                      }}>✕</button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )

  const InsightsPanel = ({ tips }: { tips: { label: string; text: string }[] }) => tips.length === 0 ? null : (
    <div style={{ background: '#0d1117', border: '1px solid #1a2332', borderRadius: 12, padding: '16px 20px', marginBottom: 24 }}>
      <p style={{ color: '#3B82F6', fontSize: 11, fontWeight: 700, margin: '0 0 12px', textTransform: 'uppercase', letterSpacing: 1 }}>Key Insights</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: 10 }}>
        {tips.map((tip, i) => (
          <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
            <span style={{ background: 'rgba(59,130,246,0.15)', border: '1px solid rgba(59,130,246,0.3)', borderRadius: 6, color: '#3B82F6', fontSize: 10, fontWeight: 800, padding: '2px 7px', flexShrink: 0, letterSpacing: 0.5, marginTop: 1 }}>{tip.label}</span>
            <p style={{ color: '#8ba3bb', fontSize: 13, margin: 0, lineHeight: 1.5 }}>{tip.text}</p>
          </div>
        ))}
      </div>
    </div>
  )

  if (loading) return <div style={{ color: '#555', padding: 40, fontSize: 14 }}>Loading chatter data…</div>

  return (
    <div>
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ color: ORANGE, fontSize: 48, fontWeight: 800, textTransform: 'uppercase', margin: 0, lineHeight: 1, letterSpacing: -1 }}>CHATTER PERFORMANCE</h1>
        <p style={{ color: '#fff', fontSize: 15, margin: '10px 0 0' }}>
          {rows.length === 0 ? 'No data yet' : `${chatters.length} chatters · ${rows.length.toLocaleString()} daily records`}
        </p>
      </div>

      {teamError && (
        <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 8, padding: '10px 16px', marginBottom: 20 }}>
          <p style={{ color: '#EF4444', fontSize: 13, margin: 0 }}>Team error: {teamError} — make sure you've run the chatter_teams SQL in Supabase.</p>
        </div>
      )}

      {rows.length === 0 ? (
        <div style={{ background: '#111', border: '1px solid #222', borderRadius: 12, padding: 48, textAlign: 'center' }}>
          <p style={{ color: '#555', fontSize: 14, margin: 0 }}>
            No chatter data yet. Upload the Infloww Employee Statistics export on the{' '}
            <a href="/dashboard/csv-import" style={{ color: ORANGE }}>CSV Import</a> page.
          </p>
        </div>
      ) : (
        <>
          {/* Tab switcher */}
          <div style={{ display: 'flex', border: '1px solid #222', borderRadius: 10, overflow: 'hidden', marginBottom: 28, width: 'fit-content' }}>
            {(['overview', 'weekly'] as const).map(t => (
              <button key={t} onClick={() => setTab(t)} style={{
                padding: '10px 28px', border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 700,
                background: tab === t ? ORANGE : '#111', color: tab === t ? '#fff' : '#666',
                textTransform: 'uppercase', letterSpacing: 0.5, transition: 'all 0.15s',
              }}>
                {t === 'overview' ? 'All-Time Overview' : 'Weekly Breakdown'}
              </button>
            ))}
          </div>

          {/* ── Overview: grouped by team ── */}
          {tab === 'overview' && (
            <>
              <InsightsPanel tips={overviewInsights} />
              {groupByTeam(sorted).map(group => (
                <TeamSection key={group.team} group={group} currentSort={sortCol} currentDir={sortDir} onToggle={toggleSort} showControls />
              ))}
            </>
          )}

          {/* ── Weekly: grouped by team ── */}
          {tab === 'weekly' && (
            <>
              <InsightsPanel tips={weeklyInsights} />
              <div style={{ marginBottom: 20, display: 'flex', alignItems: 'center', gap: 16 }}>
                <div>
                  <label style={{ color: '#666', fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, display: 'block', marginBottom: 6 }}>Select Week</label>
                  <select value={selectedWeek} onChange={e => setSelectedWeek(e.target.value)}
                    style={{ background: '#111', border: '1px solid #2a2a2a', borderRadius: 8, color: '#fff', padding: '10px 14px', fontSize: 13, cursor: 'pointer', outline: 'none', minWidth: 220 }}>
                    {weeks.map(w => <option key={w} value={w}>{weekLabel(w)}</option>)}
                  </select>
                </div>
                <span style={{ color: '#444', fontSize: 13, marginTop: 20 }}>{sortedWeekly.length} chatters active</span>
              </div>
              {groupByTeam(sortedWeekly).length === 0
                ? <div style={{ textAlign: 'center', color: '#555', padding: 32, fontSize: 14 }}>No activity recorded for this week</div>
                : groupByTeam(sortedWeekly).map(group => (
                  <TeamSection key={group.team} group={group} currentSort={wSortCol} currentDir={wSortDir} onToggle={toggleWSort} />
                ))
              }
            </>
          )}
        </>
      )}

      {deleteModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
          <div style={{ background: '#111', border: '1px solid #2a2a2a', borderRadius: 16, padding: 32, width: 380, maxWidth: '90vw' }}>
            <h3 style={{ color: '#fff', margin: '0 0 10px', fontSize: 17 }}>Remove {deleteModal}?</h3>
            <p style={{ color: '#888', fontSize: 13, margin: '0 0 24px', lineHeight: 1.6 }}>
              This will permanently delete all chatter data for <strong style={{ color: '#fff' }}>{deleteModal}</strong>.
            </p>
            <div style={{ display: 'flex', gap: 12 }}>
              <button onClick={deleteChatter} disabled={deleting} style={{ background: '#EF4444', color: '#fff', border: 'none', borderRadius: 8, padding: '10px 22px', fontWeight: 700, cursor: deleting ? 'not-allowed' : 'pointer', fontSize: 14 }}>
                {deleting ? 'Removing…' : 'Remove'}
              </button>
              <button onClick={() => setDeleteModal(null)} style={{ background: 'transparent', color: '#888', border: '1px solid #333', borderRadius: 8, padding: '10px 16px', cursor: 'pointer', fontSize: 13 }}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
