'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { useRefreshKey } from '@/contexts/RefreshContext'

const MODELS = ['Sabrina', 'Emily', 'Julia', 'Lily', 'Luna', 'Mia', 'Olivia', 'Rosa', 'Yasmin', 'Rina', 'Yasmin Shami', 'Madison', 'Rose', 'Ami', 'Amira', 'Rosie']

interface TrackingRow {
  id: number
  tracking_link: string
  model: string | null
  start_date: string | null
  clicks: number
  subs_received: number
  subscription_cvr: string | null
  amount_spent: number
  earnings: number
  spending_cvr: string | null
  fans_who_spent: number
  profit: number
  cpc: number
  epc: number
  cps: number
  aeps: number
  roi: string | null
  source: string | null
  assigned_to: string | null
  imported_at: string
}

const DEST_LABELS: Record<string, string> = { paidgg: 'Paid GG', swap: 'GG Swap', ads: 'Paid Ads', internal_swap: 'Internal Swap' }
const DEST_COLOURS: Record<string, string> = { paidgg: '#FF6B00', swap: '#3B82F6', ads: '#22C55E', internal_swap: '#A855F7' }

const fmt2 = (n: number) => n ? `$${Number(n).toFixed(2)}` : '—'
const fmt4 = (n: number) => n ? `$${Number(n).toFixed(4)}` : '—'
const fmtN = (n: number) => n ?? 0

type SortCol = 'tracking_link' | 'start_date' | 'clicks' | 'subs_received' | 'subscription_cvr' |
  'amount_spent' | 'earnings' | 'profit' | 'roi' | 'cpc' | 'epc' | 'cps' | 'aeps' |
  'spending_cvr' | 'fans_who_spent' | 'imported_at'

// Columns that can be toggled on/off
const TOGGLE_COLS = [
  { key: 'clicks',         label: 'Clicks' },
  { key: 'subscription_cvr', label: 'Sub CVR' },
  { key: 'amount_spent',   label: 'Promo Cost' },
  { key: 'earnings',       label: 'Earnings' },
  { key: 'spending_cvr',   label: 'Spending CVR' },
  { key: 'fans_who_spent', label: 'Fans Spent' },
  { key: 'profit',         label: 'Profit' },
  { key: 'cpc',            label: 'CPC' },
  { key: 'epc',            label: 'EPC' },
  { key: 'cps',            label: 'CPS' },
  { key: 'aeps',           label: 'AEPS' },
  { key: 'roi',            label: 'ROI' },
  { key: 'source',         label: 'Source' },
] as const
type ToggleKey = typeof TOGGLE_COLS[number]['key']

const DEFAULT_VISIBLE: Set<ToggleKey> = new Set(['clicks', 'amount_spent', 'earnings', 'profit', 'roi', 'source'])

export default function TrackingLinksPage() {
  const refreshKey = useRefreshKey()
  const [rows, setRows] = useState<TrackingRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState<Record<number, { assigned_to: string; model: string }>>({})
  const [saving, setSaving] = useState<Record<number, boolean>>({})
  const [saved, setSaved] = useState<Record<number, boolean>>({})
  const [activeModel, setActiveModel] = useState<string>('All')
  const [filterAssigned, setFilterAssigned] = useState<'all' | 'unassigned' | 'assigned'>('all')
  const [sortCol, setSortCol] = useState<SortCol>('start_date')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')

  // Multi-select
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())
  const [bulkDest, setBulkDest] = useState<string>('')
  const [bulkSaving, setBulkSaving] = useState(false)
  const [bulkSuccess, setBulkSuccess] = useState<string | null>(null)

  // Delete
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null)
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false)

  // Column visibility
  const [visibleCols, setVisibleCols] = useState<Set<ToggleKey>>(new Set(DEFAULT_VISIBLE))
  const [colPanelOpen, setColPanelOpen] = useState(false)
  const colPanelRef = useRef<HTMLDivElement>(null)

  // Close column panel on outside click
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (colPanelRef.current && !colPanelRef.current.contains(e.target as Node)) {
        setColPanelOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const [linkSyncStatus, setLinkSyncStatus] = useState<'idle' | 'syncing' | 'done' | 'error'>('idle')
  const [linkLastSynced, setLinkLastSynced] = useState<Date | null>(null)
  const [linkSyncLabel, setLinkSyncLabel] = useState('')

  const fetchRows = useCallback(async () => {
    setLoading(true)
    setError(null)
    const res = await fetch('/api/tracking-links')
    if (!res.ok) { setError('Failed to load tracking links.'); setLoading(false); return }
    const json = await res.json()
    setRows(json.rows)
    setSelectedIds(new Set())
    setLoading(false)
  }, [])

  const syncLinks = useCallback(async (manual = false) => {
    const THRESHOLD = 60 * 60 * 1000 // 1 hour (Infloww links have 2hr delay so no point more frequent)
    const storedStr = localStorage.getItem('infloww_last_links_sync')
    const stored    = storedStr ? new Date(storedStr) : null
    if (!manual && stored && Date.now() - stored.getTime() < THRESHOLD) {
      setLinkLastSynced(stored)
      return
    }
    setLinkSyncStatus('syncing')
    try {
      const res  = await fetch('/api/infloww/sync-links')
      const json = await res.json()
      if (json.error) throw new Error(json.error)
      const now = new Date()
      localStorage.setItem('infloww_last_links_sync', now.toISOString())
      setLinkLastSynced(now)
      setLinkSyncStatus('done')
      await fetchRows()
      setTimeout(() => setLinkSyncStatus('idle'), 3000)
    } catch {
      setLinkSyncStatus('error')
      setTimeout(() => setLinkSyncStatus('idle'), 4000)
    }
  }, [fetchRows])

  useEffect(() => { fetchRows() }, [fetchRows, refreshKey])
  useEffect(() => { syncLinks() }, [syncLinks])

  useEffect(() => {
    function update() {
      if (!linkLastSynced) { setLinkSyncLabel(''); return }
      const mins = Math.floor((Date.now() - linkLastSynced.getTime()) / 60000)
      setLinkSyncLabel(mins < 1 ? 'just now' : `${mins}m ago`)
    }
    update()
    const t = setInterval(update, 60000)
    return () => clearInterval(t)
  }, [linkLastSynced])

  function getPending(row: TrackingRow) {
    return pending[row.id] ?? { assigned_to: row.assigned_to ?? '', model: row.model ?? '' }
  }
  function setPendingField(id: number, field: 'assigned_to' | 'model', value: string) {
    setPending(prev => ({ ...prev, [id]: { ...getPending({ id } as TrackingRow), [field]: value } }))
  }

  async function assignRow(row: TrackingRow) {
    const p = getPending(row)
    if (!p.assigned_to) return
    setSaving(prev => ({ ...prev, [row.id]: true }))
    const res = await fetch('/api/tracking-links', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: row.id, assigned_to: p.assigned_to, model: p.model || null }),
    })
    setSaving(prev => ({ ...prev, [row.id]: false }))
    if (res.ok) {
      setSaved(prev => ({ ...prev, [row.id]: true }))
      setTimeout(() => setSaved(prev => ({ ...prev, [row.id]: false })), 2000)
      setRows(prev => prev.map(r => r.id === row.id ? { ...r, assigned_to: p.assigned_to, model: p.model || r.model } : r))
    }
  }

  async function deleteRow(id: number) {
    setDeletingId(id)
    await fetch(`/api/tracking-links?id=${id}`, { method: 'DELETE' })
    setRows(prev => prev.filter(r => r.id !== id))
    setDeleteConfirmId(null)
    setDeletingId(null)
  }

  async function bulkDelete() {
    const ids = Array.from(selectedIds)
    setBulkSaving(true)
    await fetch('/api/tracking-links', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids }),
    })
    setRows(prev => prev.filter(r => !selectedIds.has(r.id)))
    setSelectedIds(new Set())
    setBulkDeleteConfirm(false)
    setBulkSaving(false)
    setBulkSuccess(`${ids.length} link${ids.length !== 1 ? 's' : ''} deleted`)
    setTimeout(() => setBulkSuccess(null), 3000)
  }

  async function bulkAssign() {
    if (!bulkDest || selectedIds.size === 0) return
    setBulkSaving(true)
    setBulkSuccess(null)
    const ids = Array.from(selectedIds)
    const res = await fetch('/api/tracking-links', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids, assigned_to: bulkDest }),
    })
    setBulkSaving(false)
    if (res.ok) {
      setRows(prev => prev.map(r => selectedIds.has(r.id) ? { ...r, assigned_to: bulkDest } : r))
      setBulkSuccess(`${ids.length} link${ids.length !== 1 ? 's' : ''} assigned to ${DEST_LABELS[bulkDest]}`)
      setSelectedIds(new Set())
      setBulkDest('')
      setTimeout(() => setBulkSuccess(null), 3000)
    }
  }

  function toggleSort(col: SortCol) {
    if (sortCol === col) setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else { setSortCol(col); setSortDir('desc') }
  }

  function toggleCol(key: ToggleKey) {
    setVisibleCols(prev => {
      const next = new Set(prev)
      next.has(key) ? next.delete(key) : next.add(key)
      return next
    })
  }

  const modelRows = activeModel === 'All' ? rows
    : activeModel === 'No Model' ? rows.filter(r => !r.model)
    : rows.filter(r => r.model === activeModel)

  const filtered = modelRows.filter(r => {
    if (filterAssigned === 'unassigned') return !r.assigned_to
    if (filterAssigned === 'assigned') return !!r.assigned_to
    return true
  })

  const sorted = [...filtered].sort((a, b) => {
    const dir = sortDir === 'asc' ? 1 : -1
    const numCols = ['clicks', 'subs_received', 'amount_spent', 'earnings', 'fans_who_spent', 'profit', 'cpc', 'epc', 'cps', 'aeps']
    if (numCols.includes(sortCol)) return ((Number(a[sortCol as keyof TrackingRow]) ?? 0) - (Number(b[sortCol as keyof TrackingRow]) ?? 0)) * dir
    return String(a[sortCol as keyof TrackingRow] ?? '').localeCompare(String(b[sortCol as keyof TrackingRow] ?? '')) * dir
  })

  const allSelected = sorted.length > 0 && sorted.every(r => selectedIds.has(r.id))
  const someSelected = sorted.some(r => selectedIds.has(r.id))
  const selectAllRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (selectAllRef.current) selectAllRef.current.indeterminate = someSelected && !allSelected
  }, [someSelected, allSelected])

  function toggleSelectAll() {
    if (allSelected) {
      setSelectedIds(prev => { const next = new Set(prev); sorted.forEach(r => next.delete(r.id)); return next })
    } else {
      setSelectedIds(prev => new Set([...prev, ...sorted.map(r => r.id)]))
    }
  }
  function toggleRow(id: number) {
    setSelectedIds(prev => { const next = new Set(prev); next.has(id) ? next.delete(id) : next.add(id); return next })
  }

  const presentModels = MODELS.filter(m => rows.some(r => r.model === m))
  const hasNoModel = rows.some(r => !r.model)
  const unassignedCount = modelRows.filter(r => !r.assigned_to).length
  const assignedCount = modelRows.filter(r => !!r.assigned_to).length
  const selectionCount = selectedIds.size
  const hiddenCount = TOGGLE_COLS.length - visibleCols.size

  const pillBtn = (active: boolean): React.CSSProperties => ({
    padding: '6px 14px', borderRadius: 999, border: 'none', cursor: 'pointer', fontSize: 13,
    background: active ? '#FF6B00' : '#1a1a1a', color: active ? '#fff' : '#888', transition: 'all 0.15s',
  })

  const show = (key: ToggleKey) => visibleCols.has(key)

  const SortTh = ({ label, col, right }: { label: string; col: SortCol | null; right?: boolean }) => (
    <th onClick={col ? () => toggleSort(col) : undefined} style={{
      padding: '10px 14px', color: col && sortCol === col ? '#FF6B00' : '#555',
      fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.7,
      textAlign: right ? 'right' : 'left', fontWeight: 600, whiteSpace: 'nowrap',
      cursor: col ? 'pointer' : 'default', userSelect: 'none', background: '#0d0d0d',
      position: 'sticky', top: 0,
    }}>
      {label}
      {col && <span style={{ marginLeft: 3, opacity: sortCol === col ? 1 : 0.2 }}>{sortCol === col ? (sortDir === 'asc' ? '↑' : '↓') : '↕'}</span>}
    </th>
  )

  return (
    <div style={{ paddingBottom: selectionCount > 0 ? 88 : 0 }}>
      <div style={{ marginBottom: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h1 style={{ color: '#fff', fontSize: 22, fontWeight: 700, margin: '0 0 4px' }}>Tracking Links</h1>
          <p style={{ color: '#666', fontSize: 13, margin: 0 }}>
            Tick rows to bulk-assign, or use the dropdown on each row individually.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            onClick={() => syncLinks(true)}
            disabled={linkSyncStatus === 'syncing'}
            style={{
              padding: '7px 14px', borderRadius: 8, border: '1px solid #222',
              background: linkSyncStatus === 'done' ? '#052e16' : linkSyncStatus === 'error' ? '#2d0a0a' : '#111',
              color: linkSyncStatus === 'done' ? '#22c55e' : linkSyncStatus === 'error' ? '#ef4444' : '#aaa',
              fontSize: 12, cursor: linkSyncStatus === 'syncing' ? 'not-allowed' : 'pointer',
              opacity: linkSyncStatus === 'syncing' ? 0.6 : 1,
            }}
          >
            {linkSyncStatus === 'syncing' ? '⟳ Syncing…' : linkSyncStatus === 'done' ? '✓ Synced' : linkSyncStatus === 'error' ? '✕ Sync failed' : '⟳ Sync'}
          </button>
          {linkLastSynced && linkSyncStatus === 'idle' && (
            <span style={{ fontSize: 11, color: '#444' }}>{linkSyncLabel}</span>
          )}
        </div>
      </div>

      {/* Model tabs */}
      <div style={{ display: 'flex', gap: 2, marginBottom: 24, borderBottom: '1px solid #222', flexWrap: 'wrap' }}>
        {['All', ...presentModels, ...(hasNoModel ? ['No Model'] : [])].map(m => {
          const count = m === 'All' ? rows.length : m === 'No Model' ? rows.filter(r => !r.model).length : rows.filter(r => r.model === m).length
          const isActive = activeModel === m
          return (
            <button key={m} onClick={() => { setActiveModel(m); setFilterAssigned('all'); setSelectedIds(new Set()) }} style={{
              padding: '9px 18px', border: 'none', background: 'transparent', cursor: 'pointer',
              fontSize: 13, fontWeight: isActive ? 700 : 400,
              color: isActive ? '#FF6B00' : '#666',
              borderBottom: isActive ? '2px solid #FF6B00' : '2px solid transparent',
              marginBottom: -1, transition: 'all 0.15s', whiteSpace: 'nowrap',
            }}>
              {m} <span style={{ fontSize: 11, color: isActive ? '#FF6B00' : '#444', marginLeft: 4 }}>{count}</span>
            </button>
          )
        })}
      </div>

      {/* Filter row */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20, flexWrap: 'wrap' }}>
        {/* Assignment filter pills */}
        <div style={{ display: 'flex', gap: 8 }}>
          {[
            { key: 'all', label: `All (${modelRows.length})` },
            { key: 'unassigned', label: `Unassigned (${unassignedCount})` },
            { key: 'assigned', label: `Assigned (${assignedCount})` },
          ].map(f => (
            <button key={f.key} onClick={() => { setFilterAssigned(f.key as typeof filterAssigned); setSelectedIds(new Set()) }} style={pillBtn(filterAssigned === f.key)}>
              {f.label}
            </button>
          ))}
        </div>

        {/* Column visibility toggle */}
        <div ref={colPanelRef} style={{ position: 'relative', marginLeft: 'auto' }}>
          <button
            onClick={() => setColPanelOpen(v => !v)}
            style={{
              padding: '6px 14px', borderRadius: 8,
              border: `1px solid ${colPanelOpen ? '#FF6B00' : '#333'}`,
              background: colPanelOpen ? 'rgba(255,107,0,0.08)' : 'transparent',
              color: colPanelOpen ? '#FF6B00' : '#888',
              cursor: 'pointer', fontSize: 13, display: 'flex', alignItems: 'center', gap: 7,
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/></svg>
            Columns
            {hiddenCount > 0 && (
              <span style={{ background: '#FF6B00', color: '#fff', borderRadius: 999, padding: '1px 6px', fontSize: 10, fontWeight: 700 }}>
                {hiddenCount} hidden
              </span>
            )}
          </button>

          {colPanelOpen && (
            <div style={{
              position: 'absolute', top: '100%', right: 0, marginTop: 6,
              background: '#1a1a1a', border: '1px solid #333', borderRadius: 10,
              padding: 16, zIndex: 50, width: 220,
              boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <span style={{ color: '#aaa', fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.7, fontWeight: 600 }}>Toggle columns</span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button onClick={() => setVisibleCols(new Set(TOGGLE_COLS.map(c => c.key)))} style={{ fontSize: 10, color: '#FF6B00', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>All</button>
                  <span style={{ color: '#444', fontSize: 10 }}>·</span>
                  <button onClick={() => setVisibleCols(new Set())} style={{ fontSize: 10, color: '#666', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>None</button>
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {TOGGLE_COLS.map(col => {
                  const on = visibleCols.has(col.key)
                  return (
                    <label key={col.key} style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', padding: '4px 6px', borderRadius: 6, background: on ? 'rgba(255,107,0,0.06)' : 'transparent' }}>
                      {/* Toggle switch */}
                      <div
                        onClick={() => toggleCol(col.key)}
                        style={{
                          width: 32, height: 18, borderRadius: 999, position: 'relative', flexShrink: 0,
                          background: on ? '#FF6B00' : '#333', transition: 'background 0.15s', cursor: 'pointer',
                        }}
                      >
                        <div style={{
                          position: 'absolute', top: 3, left: on ? 17 : 3,
                          width: 12, height: 12, borderRadius: '50%', background: '#fff',
                          transition: 'left 0.15s',
                        }} />
                      </div>
                      <span style={{ color: on ? '#ddd' : '#555', fontSize: 13, userSelect: 'none' }} onClick={() => toggleCol(col.key)}>
                        {col.label}
                      </span>
                    </label>
                  )
                })}
              </div>
            </div>
          )}
        </div>

        <button onClick={fetchRows} style={{ padding: '6px 14px', borderRadius: 8, border: '1px solid #333', background: 'transparent', color: '#888', cursor: 'pointer', fontSize: 13 }}>
          Refresh
        </button>
      </div>

      {/* Bulk success toast */}
      {bulkSuccess && (
        <div style={{ background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.3)', borderRadius: 8, padding: '10px 16px', marginBottom: 16 }}>
          <p style={{ color: '#22C55E', fontSize: 13, margin: 0 }}>✓ {bulkSuccess}</p>
        </div>
      )}

      {loading && <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 200, color: '#555', fontSize: 14 }}>Loading…</div>}
      {error && <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 8, padding: '14px 20px', marginBottom: 16 }}><p style={{ color: '#EF4444', fontSize: 14, margin: 0 }}>{error}</p></div>}

      {!loading && !error && rows.length === 0 && (
        <div style={{ background: '#111111', border: '1px solid #222', borderRadius: 12, padding: 60, textAlign: 'center' }}>
          <p style={{ color: '#555', fontSize: 32, margin: '0 0 12px' }}>🔗</p>
          <p style={{ color: '#888', fontSize: 15, fontWeight: 600, margin: '0 0 6px' }}>No tracking links yet</p>
          <p style={{ color: '#555', fontSize: 13, margin: '0 0 20px' }}>Import a tracking links file from CSV Import.</p>
          <a href="/dashboard/csv-import" style={{ background: '#FF6B00', color: '#fff', borderRadius: 8, padding: '10px 20px', fontSize: 14, fontWeight: 600, textDecoration: 'none' }}>Go to CSV Import</a>
        </div>
      )}

      {!loading && !error && filtered.length === 0 && rows.length > 0 && (
        <div style={{ background: '#111111', border: '1px solid #222', borderRadius: 12, padding: 40, textAlign: 'center' }}>
          <p style={{ color: '#666', fontSize: 14, margin: 0 }}>No links match this filter.</p>
        </div>
      )}

      {!loading && !error && sorted.length > 0 && (
        <div style={{ background: '#111111', border: '1px solid #222', borderRadius: 12, overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #222' }}>
                  <th style={{ padding: '10px 14px', background: '#0d0d0d', position: 'sticky', top: 0, width: 36 }}>
                    <input
                      ref={selectAllRef}
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleSelectAll}
                      style={{ cursor: 'pointer', accentColor: '#FF6B00', width: 14, height: 14 }}
                    />
                  </th>
                  <SortTh label="Tracking Link" col="tracking_link" />
                  <SortTh label="Model" col={null} />
                  <SortTh label="Date" col="start_date" />
                  <SortTh label="Subs" col="subs_received" right />
                  {show('clicks') && <SortTh label="Clicks" col="clicks" right />}
                  {show('subscription_cvr') && <SortTh label="Sub CVR" col="subscription_cvr" right />}
                  {show('amount_spent') && <SortTh label="Promo Cost" col="amount_spent" right />}
                  {show('earnings') && <SortTh label="Earnings" col="earnings" right />}
                  {show('spending_cvr') && <SortTh label="Spending CVR" col="spending_cvr" right />}
                  {show('fans_who_spent') && <SortTh label="Fans Spent" col="fans_who_spent" right />}
                  {show('profit') && <SortTh label="Profit" col="profit" right />}
                  {show('cpc') && <SortTh label="CPC" col="cpc" right />}
                  {show('epc') && <SortTh label="EPC" col="epc" right />}
                  {show('cps') && <SortTh label="CPS" col="cps" right />}
                  {show('aeps') && <SortTh label="AEPS" col="aeps" right />}
                  {show('roi') && <SortTh label="ROI" col="roi" right />}
                  {show('source') && <SortTh label="Source" col={null} />}
                  <th style={{ padding: '10px 14px', background: '#0d0d0d', position: 'sticky', right: 90, whiteSpace: 'nowrap', color: '#555', fontSize: 11, fontWeight: 600, textAlign: 'left', boxShadow: '-2px 0 6px rgba(0,0,0,0.4)' }}>Assign To</th>
                  <th style={{ padding: '10px 14px', background: '#0d0d0d', position: 'sticky', right: 0, width: 80, boxShadow: '-2px 0 6px rgba(0,0,0,0.4)' }} />
                </tr>
              </thead>
              <tbody>
                {sorted.map((row, i) => {
                  const p = getPending(row)
                  const isSaving = saving[row.id]
                  const isSaved = saved[row.id]
                  const isAssigned = !!row.assigned_to
                  const isSelected = selectedIds.has(row.id)
                  const profitNum = Number(row.profit ?? 0)

                  return (
                    <tr key={row.id} style={{
                      borderBottom: i < sorted.length - 1 ? '1px solid #1a1a1a' : 'none',
                      background: isSelected ? 'rgba(255,107,0,0.06)' : isAssigned ? 'rgba(255,255,255,0.02)' : 'transparent',
                      opacity: isAssigned && !isSelected ? 0.7 : 1,
                    }}>
                      {/* Checkbox — all rows */}
                      <td style={{ padding: '10px 14px', textAlign: 'center' }}>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleRow(row.id)}
                          style={{ cursor: 'pointer', accentColor: '#FF6B00', width: 14, height: 14 }}
                        />
                      </td>

                      {/* Tracking link */}
                      <td style={{ padding: '10px 14px', minWidth: 200, maxWidth: 260 }}>
                        <div style={{ color: '#ddd', wordBreak: 'break-all', lineHeight: 1.4 }}>{row.tracking_link}</div>
                        {isAssigned && (
                          <span style={{ display: 'inline-block', marginTop: 3, padding: '1px 7px', borderRadius: 999, fontSize: 10, fontWeight: 600, background: `${DEST_COLOURS[row.assigned_to!]}22`, color: DEST_COLOURS[row.assigned_to!] }}>
                            → {DEST_LABELS[row.assigned_to!]}
                          </span>
                        )}
                      </td>

                      {/* Model */}
                      <td style={{ padding: '10px 14px' }}>
                        <select value={p.model} onChange={e => setPendingField(row.id, 'model', e.target.value)} style={{ background: '#1a1a1a', border: '1px solid #333', borderRadius: 6, color: p.model ? '#fff' : '#666', fontSize: 11, padding: '4px 7px', cursor: 'pointer', width: 90 }}>
                          <option value="">—</option>
                          {MODELS.map(m => <option key={m} value={m}>{m}</option>)}
                        </select>
                      </td>

                      <td style={{ padding: '10px 14px', color: '#666', whiteSpace: 'nowrap' }}>{row.start_date ? row.start_date.slice(0, 10) : '—'}</td>
                      <td style={{ padding: '10px 14px', color: '#fff', textAlign: 'right', fontFamily: 'monospace', fontWeight: 600 }}>{fmtN(row.subs_received)}</td>
                      {show('clicks') && <td style={{ padding: '10px 14px', color: '#aaa', textAlign: 'right', fontFamily: 'monospace' }}>{fmtN(row.clicks)}</td>}
                      {show('subscription_cvr') && <td style={{ padding: '10px 14px', color: '#888', textAlign: 'right', fontFamily: 'monospace' }}>{row.subscription_cvr || '—'}</td>}
                      {show('amount_spent') && <td style={{ padding: '10px 14px', color: '#EF4444', textAlign: 'right', fontFamily: 'monospace' }}>{fmt2(row.amount_spent)}</td>}
                      {show('earnings') && <td style={{ padding: '10px 14px', color: '#22C55E', textAlign: 'right', fontFamily: 'monospace' }}>{fmt2(row.earnings)}</td>}
                      {show('spending_cvr') && <td style={{ padding: '10px 14px', color: '#888', textAlign: 'right', fontFamily: 'monospace' }}>{row.spending_cvr || '—'}</td>}
                      {show('fans_who_spent') && <td style={{ padding: '10px 14px', color: '#aaa', textAlign: 'right', fontFamily: 'monospace' }}>{fmtN(row.fans_who_spent)}</td>}
                      {show('profit') && <td style={{ padding: '10px 14px', textAlign: 'right', fontFamily: 'monospace', fontWeight: 600, color: profitNum >= 0 ? '#22C55E' : '#EF4444' }}>{fmt2(row.profit)}</td>}
                      {show('cpc') && <td style={{ padding: '10px 14px', color: '#888', textAlign: 'right', fontFamily: 'monospace' }}>{fmt4(row.cpc)}</td>}
                      {show('epc') && <td style={{ padding: '10px 14px', color: '#888', textAlign: 'right', fontFamily: 'monospace' }}>{fmt4(row.epc)}</td>}
                      {show('cps') && <td style={{ padding: '10px 14px', color: '#888', textAlign: 'right', fontFamily: 'monospace' }}>{fmt4(row.cps)}</td>}
                      {show('aeps') && <td style={{ padding: '10px 14px', color: '#888', textAlign: 'right', fontFamily: 'monospace' }}>{fmt4(row.aeps)}</td>}
                      {show('roi') && <td style={{ padding: '10px 14px', color: '#888', textAlign: 'right', fontFamily: 'monospace' }}>{row.roi || '—'}</td>}
                      {show('source') && <td style={{ padding: '10px 14px', color: '#666', whiteSpace: 'nowrap' }}>{row.source || '—'}</td>}

                      {/* Assign dropdown — sticky right */}
                      <td style={{ padding: '10px 14px', position: 'sticky', right: 90, background: isSelected ? '#1a0f00' : '#111111', boxShadow: '-2px 0 6px rgba(0,0,0,0.4)' }}>
                        <select value={p.assigned_to} onChange={e => setPendingField(row.id, 'assigned_to', e.target.value)} style={{ background: '#1a1a1a', border: `1px solid ${p.assigned_to ? DEST_COLOURS[p.assigned_to] + '88' : '#333'}`, borderRadius: 6, color: p.assigned_to ? DEST_COLOURS[p.assigned_to] : '#666', fontSize: 11, padding: '4px 7px', cursor: 'pointer', width: 120 }}>
                          <option value="">Select…</option>
                          <option value="internal_swap">Internal Swap</option>
                          <option value="paidgg">Paid GG</option>
                          <option value="swap">GG Swap</option>
                          <option value="ads">Paid Ads</option>
                        </select>
                      </td>

                      {/* Assign + delete — sticky right */}
                      <td style={{ padding: '10px 14px', position: 'sticky', right: 0, background: isSelected ? '#1a0f00' : '#111111', boxShadow: '-2px 0 6px rgba(0,0,0,0.4)' }}>
                        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                          <button onClick={() => assignRow(row)} disabled={!p.assigned_to || isSaving} style={{ padding: '5px 12px', borderRadius: 6, border: 'none', cursor: p.assigned_to ? 'pointer' : 'not-allowed', background: isSaved ? '#22C55E' : p.assigned_to ? '#FF6B00' : '#1a1a1a', color: p.assigned_to ? '#fff' : '#444', fontSize: 11, fontWeight: 600, transition: 'all 0.15s', whiteSpace: 'nowrap' }}>
                            {isSaving ? 'Saving…' : isSaved ? 'Saved ✓' : isAssigned ? 'Reassign' : 'Assign'}
                          </button>
                          <button
                            onClick={() => setDeleteConfirmId(row.id)}
                            title="Delete this link"
                            style={{ padding: '5px 8px', borderRadius: 6, border: '1px solid rgba(239,68,68,0.2)', background: 'rgba(239,68,68,0.07)', color: '#EF4444', cursor: 'pointer', fontSize: 11, flexShrink: 0, lineHeight: 1 }}
                          >
                            ✕
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── Floating bulk-assign toolbar ── */}
      {selectionCount > 0 && (
        <div style={{
          position: 'fixed', bottom: 24, left: '50%', transform: 'translateX(-50%)',
          background: '#1a1a1a', border: '1px solid #333', borderRadius: 14,
          padding: '14px 20px', display: 'flex', alignItems: 'center', gap: 14,
          boxShadow: '0 8px 32px rgba(0,0,0,0.6)', zIndex: 100, whiteSpace: 'nowrap',
          animation: 'slideUp 0.15s ease',
        }}>
          <style>{`@keyframes slideUp { from { opacity:0; transform:translateX(-50%) translateY(12px) } to { opacity:1; transform:translateX(-50%) translateY(0) } }`}</style>

          <span style={{ background: '#FF6B00', color: '#fff', borderRadius: 999, padding: '3px 10px', fontSize: 12, fontWeight: 700 }}>
            {selectionCount} selected
          </span>

          <span style={{ color: '#555', fontSize: 13 }}>Assign to</span>

          <div style={{ display: 'flex', gap: 6 }}>
            {[
              { value: 'internal_swap', label: 'Internal Swap', colour: '#A855F7' },
              { value: 'paidgg', label: 'Paid GG', colour: '#FF6B00' },
              { value: 'swap', label: 'GG Swap', colour: '#3B82F6' },
              { value: 'ads', label: 'Paid Ads', colour: '#22C55E' },
            ].map(d => (
              <button
                key={d.value}
                onClick={() => setBulkDest(prev => prev === d.value ? '' : d.value)}
                style={{
                  padding: '6px 14px', borderRadius: 8, border: `1px solid ${bulkDest === d.value ? d.colour : '#333'}`,
                  background: bulkDest === d.value ? `${d.colour}22` : 'transparent',
                  color: bulkDest === d.value ? d.colour : '#888',
                  fontSize: 12, fontWeight: 600, cursor: 'pointer', transition: 'all 0.12s',
                }}
              >
                {d.label}
              </button>
            ))}
          </div>

          <button
            onClick={bulkAssign}
            disabled={!bulkDest || bulkSaving}
            style={{
              padding: '8px 20px', borderRadius: 8, border: 'none',
              background: bulkDest ? '#FF6B00' : '#333',
              color: bulkDest ? '#fff' : '#555',
              fontSize: 13, fontWeight: 700, cursor: bulkDest ? 'pointer' : 'not-allowed',
              transition: 'all 0.12s',
            }}
          >
            {bulkSaving ? 'Saving…' : 'Confirm'}
          </button>

          <button
            onClick={() => setBulkDeleteConfirm(true)}
            style={{ padding: '8px 16px', borderRadius: 8, border: '1px solid rgba(239,68,68,0.3)', background: 'rgba(239,68,68,0.1)', color: '#EF4444', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
          >
            Delete
          </button>

          <button
            onClick={() => { setSelectedIds(new Set()); setBulkDest('') }}
            style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid #333', background: 'transparent', color: '#666', fontSize: 12, cursor: 'pointer' }}
          >
            ✕ Clear
          </button>
        </div>
      )}

      {/* Single-row delete confirm */}
      {deleteConfirmId !== null && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 300, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 20px' }}>
          <div style={{ background: '#111', border: '1px solid #222', borderRadius: 14, padding: '28px 32px', maxWidth: 380, width: '100%' }}>
            <h3 style={{ margin: '0 0 8px', fontSize: 17, fontWeight: 700, color: '#fff' }}>Delete this tracking link?</h3>
            <p style={{ color: '#555', fontSize: 13, margin: '0 0 24px' }}>This cannot be undone.</p>
            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={() => setDeleteConfirmId(null)} style={{ flex: 1, padding: '11px', background: 'transparent', border: '1px solid #222', borderRadius: 8, color: '#aaa', cursor: 'pointer', fontSize: 13 }}>Cancel</button>
              <button
                onClick={() => deleteRow(deleteConfirmId)}
                disabled={deletingId === deleteConfirmId}
                style={{ flex: 1, padding: '11px', background: '#EF4444', border: 'none', borderRadius: 8, color: '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700 }}
              >
                {deletingId === deleteConfirmId ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk delete confirm */}
      {bulkDeleteConfirm && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 300, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 20px' }}>
          <div style={{ background: '#111', border: '1px solid #222', borderRadius: 14, padding: '28px 32px', maxWidth: 380, width: '100%' }}>
            <h3 style={{ margin: '0 0 8px', fontSize: 17, fontWeight: 700, color: '#fff' }}>Delete {selectedIds.size} link{selectedIds.size !== 1 ? 's' : ''}?</h3>
            <p style={{ color: '#555', fontSize: 13, margin: '0 0 24px' }}>This cannot be undone.</p>
            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={() => setBulkDeleteConfirm(false)} style={{ flex: 1, padding: '11px', background: 'transparent', border: '1px solid #222', borderRadius: 8, color: '#aaa', cursor: 'pointer', fontSize: 13 }}>Cancel</button>
              <button
                onClick={bulkDelete}
                disabled={bulkSaving}
                style={{ flex: 1, padding: '11px', background: '#EF4444', border: 'none', borderRadius: 8, color: '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700 }}
              >
                {bulkSaving ? 'Deleting…' : 'Delete All'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
