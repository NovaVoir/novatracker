'use client'

import { useState, useEffect, useCallback } from 'react'
import { MODEL_NAMES } from '@/lib/models.config'

// ── Types ─────────────────────────────────────────────────────────────────────

interface MsgCollection {
  collectionNo: string
  messages: { messageContent: string; price: string }[]
  price: string
  numberOfTimesSent: string
  numberOfPurchases: string
  revenue: string
}

interface PMM {
  priorityMassMessageId: string
  status: string
  includeListNames: string[]
  excludeListNames: string[]
  collections: MsgCollection[]
  totalNumberOfTimeSent: string
  totalNumberOfPurchases: string
  totalNumberOfViewed?: string
  totalRevenue: string
  sentTime: number
}

interface ModelData {
  model: string
  creatorId: string
  pmms: PMM[]
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function stripHtml(html: string): string {
  return (html ?? '').replace(/<[^>]*>/g, '').replace(/&[^;]+;/g, ' ').trim()
}

function num(s: string | number | undefined | null): number {
  return Number(s ?? 0)
}

function cents(s: string | number | undefined | null): number {
  return num(s) / 100
}

function isPPV(pmm: PMM): boolean {
  return (pmm.collections ?? []).some(c => num(c.price) > 0)
}

function getPrice(pmm: PMM): number {
  const prices = (pmm.collections ?? []).map(c => num(c.price)).filter(p => p > 0)
  return prices.length ? Math.min(...prices) / 100 : 0
}

function getPreview(pmm: PMM): string {
  const content = pmm.collections?.[0]?.messages?.[0]?.messageContent ?? ''
  return stripHtml(content).slice(0, 160)
}

function fmtDate(ts: number): string {
  if (!ts) return '—'
  const d = new Date(ts)
  return `${d.getDate()} ${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][d.getMonth()]} ${d.getFullYear()}`
}

const fmt$  = (n: number) => `$${n.toFixed(2)}`
const fmtN  = (n: number) => n.toLocaleString()
const fmtPc = (n: number) => `${n.toFixed(1)}%`

// ── CSV ───────────────────────────────────────────────────────────────────────

function escCsv(v: string | number): string {
  const s = String(v ?? '')
  return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s.replace(/"/g, '""')}"` : s
}

function triggerDownload(rows: string[][], filename: string) {
  const csv  = rows.map(r => r.map(escCsv).join(',')).join('\n')
  const blob = new Blob([csv], { type: 'text/csv' })
  const url  = URL.createObjectURL(blob)
  const a    = Object.assign(document.createElement('a'), { href: url, download: filename })
  document.body.appendChild(a); a.click()
  setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url) }, 100)
}

// ── Sort types ────────────────────────────────────────────────────────────────

type FreeSort = 'date' | 'sends' | 'viewed'
type PPVSort  = 'date' | 'price' | 'sends' | 'viewed' | 'purchases' | 'revenue' | 'cvr'

// ── Sub-components ────────────────────────────────────────────────────────────

const CARD = '#0f0f0f'
const BORDER = '#1c1c1c'
const CYAN = '#06B6D4'
const GOLD = '#F59E0B'

function SortBtn({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} style={{
      padding: '4px 10px', borderRadius: 6, fontSize: 11, cursor: 'pointer', fontWeight: active ? 700 : 400,
      border: `1px solid ${active ? CYAN : '#252525'}`,
      background: active ? 'rgba(6,182,212,0.1)' : 'transparent',
      color: active ? CYAN : '#555',
    }}>
      {label}
    </button>
  )
}

function StatCell({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div style={{ minWidth: 52 }}>
      <div style={{ fontSize: 10, color: highlight ? CYAN : '#3a3a3a', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 2 }}>
        {label}
      </div>
      <div style={{ fontSize: 14, fontWeight: highlight ? 800 : 600, color: highlight ? '#fff' : '#888' }}>
        {value}
      </div>
    </div>
  )
}

// ── Free messages column ──────────────────────────────────────────────────────

function FreeMsgs({ msgs, sort, setSort }: { msgs: PMM[]; sort: FreeSort; setSort: (s: FreeSort) => void }) {
  const sorted = [...msgs].sort((a, b) => {
    if (sort === 'date')   return b.sentTime - a.sentTime
    if (sort === 'sends')  return num(b.totalNumberOfTimeSent) - num(a.totalNumberOfTimeSent)
    if (sort === 'viewed') return num(b.totalNumberOfViewed ?? 0) - num(a.totalNumberOfViewed ?? 0)
    return 0
  })

  return (
    <div style={{ flex: 1, minWidth: 0 }}>
      {/* Section header */}
      <div style={{ marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
          <div style={{ width: 3, height: 16, borderRadius: 999, background: CYAN }} />
          <span style={{ fontSize: 13, fontWeight: 800, color: '#fff', textTransform: 'uppercase', letterSpacing: '0.7px' }}>
            Mass Messages
          </span>
          <span style={{ fontSize: 11, color: '#444', marginLeft: 2 }}>
            ({msgs.length})
          </span>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 11, color: '#444', marginRight: 2, alignSelf: 'center' }}>Sort</span>
          {([['date','Date'],['sends','Sent To'],['viewed','Viewed']] as [FreeSort, string][]).map(([k, l]) => (
            <SortBtn key={k} active={sort === k} label={l} onClick={() => setSort(k)} />
          ))}
        </div>
      </div>

      {/* Rows */}
      {sorted.length === 0 && (
        <div style={{ padding: '32px 0', textAlign: 'center', color: '#333', fontSize: 13 }}>No free mass messages found</div>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {sorted.map((msg, i) => {
          const sends  = num(msg.totalNumberOfTimeSent)
          const viewed = msg.totalNumberOfViewed != null ? num(msg.totalNumberOfViewed) : null
          return (
            <div key={msg.priorityMassMessageId} style={{
              background: CARD, border: `1px solid ${BORDER}`, borderRadius: 10,
              borderLeft: `3px solid ${i === 0 ? CYAN : i === 1 ? '#22c55e' : i === 2 ? '#f59e0b' : '#1c1c1c'}`,
              padding: '12px 14px',
            }}>
              <div style={{ fontSize: 11, color: '#3a3a3a', marginBottom: 6 }}>{fmtDate(msg.sentTime)}</div>
              <p style={{
                margin: '0 0 10px', fontSize: 12, color: '#777', lineHeight: 1.4,
                display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
              }}>
                {getPreview(msg) || '—'}
              </p>
              <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap' }}>
                <StatCell label="Sent To" value={fmtN(sends)} highlight={sort === 'sends'} />
                {viewed !== null && <StatCell label="Viewed" value={fmtN(viewed)} highlight={sort === 'viewed'} />}
              </div>
              {(msg.includeListNames?.length ?? 0) > 0 && (
                <div style={{ marginTop: 8, display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                  {msg.includeListNames.map(l => (
                    <span key={l} style={{ fontSize: 10, color: '#444', background: '#141414', border: '1px solid #222', borderRadius: 8, padding: '1px 7px' }}>{l}</span>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ── PPV messages column ───────────────────────────────────────────────────────

function PPVMsgs({ msgs, sort, setSort }: { msgs: PMM[]; sort: PPVSort; setSort: (s: PPVSort) => void }) {
  const sorted = [...msgs].sort((a, b) => {
    if (sort === 'date')      return b.sentTime - a.sentTime
    if (sort === 'price')     return getPrice(b) - getPrice(a)
    if (sort === 'sends')     return num(b.totalNumberOfTimeSent) - num(a.totalNumberOfTimeSent)
    if (sort === 'viewed')    return num(b.totalNumberOfViewed ?? 0) - num(a.totalNumberOfViewed ?? 0)
    if (sort === 'purchases') return num(b.totalNumberOfPurchases) - num(a.totalNumberOfPurchases)
    if (sort === 'revenue')   return cents(b.totalRevenue) - cents(a.totalRevenue)
    if (sort === 'cvr') {
      const cvrA = num(a.totalNumberOfTimeSent) > 0 ? num(a.totalNumberOfPurchases) / num(a.totalNumberOfTimeSent) : 0
      const cvrB = num(b.totalNumberOfTimeSent) > 0 ? num(b.totalNumberOfPurchases) / num(b.totalNumberOfTimeSent) : 0
      return cvrB - cvrA
    }
    return 0
  })

  return (
    <div style={{ flex: 1, minWidth: 0 }}>
      {/* Section header */}
      <div style={{ marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
          <div style={{ width: 3, height: 16, borderRadius: 999, background: GOLD }} />
          <span style={{ fontSize: 13, fontWeight: 800, color: '#fff', textTransform: 'uppercase', letterSpacing: '0.7px' }}>
            Mass PPVs
          </span>
          <span style={{ fontSize: 11, color: '#444', marginLeft: 2 }}>
            ({msgs.length})
          </span>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 11, color: '#444', marginRight: 2, alignSelf: 'center' }}>Sort</span>
          {([['date','Date'],['price','Price'],['sends','Sent To'],['viewed','Viewed'],['purchases','Purchases'],['revenue','Revenue'],['cvr','CVR']] as [PPVSort, string][]).map(([k, l]) => (
            <SortBtn key={k} active={sort === k} label={l} onClick={() => setSort(k)} />
          ))}
        </div>
      </div>

      {/* Rows */}
      {sorted.length === 0 && (
        <div style={{ padding: '32px 0', textAlign: 'center', color: '#333', fontSize: 13 }}>No PPV mass messages found</div>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {sorted.map((msg, i) => {
          const sends    = num(msg.totalNumberOfTimeSent)
          const purch    = num(msg.totalNumberOfPurchases)
          const revenue  = cents(msg.totalRevenue)
          const price    = getPrice(msg)
          const viewed   = msg.totalNumberOfViewed != null ? num(msg.totalNumberOfViewed) : null
          const cvrVal   = sends > 0 ? (purch / sends) * 100 : 0
          return (
            <div key={msg.priorityMassMessageId} style={{
              background: CARD, border: `1px solid ${BORDER}`, borderRadius: 10,
              borderLeft: `3px solid ${i === 0 ? GOLD : i === 1 ? '#22c55e' : i === 2 ? CYAN : '#1c1c1c'}`,
              padding: '12px 14px',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <div style={{ fontSize: 11, color: '#3a3a3a' }}>{fmtDate(msg.sentTime)}</div>
                <span style={{
                  fontSize: 12, fontWeight: 800, color: GOLD,
                  background: 'rgba(245,158,11,0.12)', border: '1px solid rgba(245,158,11,0.25)',
                  borderRadius: 6, padding: '2px 8px',
                }}>
                  {fmt$(price)}
                </span>
              </div>
              <p style={{
                margin: '6px 0 10px', fontSize: 12, color: '#777', lineHeight: 1.4,
                display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
              }}>
                {getPreview(msg) || '—'}
              </p>
              <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
                <StatCell label="Sent To"   value={fmtN(sends)}   highlight={sort === 'sends'} />
                {viewed !== null && <StatCell label="Viewed" value={fmtN(viewed)} highlight={sort === 'viewed'} />}
                <StatCell label="Purchases" value={fmtN(purch)}   highlight={sort === 'purchases'} />
                <StatCell label="Revenue"   value={fmt$(revenue)} highlight={sort === 'revenue'} />
                <StatCell label="CVR"       value={fmtPc(cvrVal)} highlight={sort === 'cvr'} />
              </div>
              {(msg.includeListNames?.length ?? 0) > 0 && (
                <div style={{ marginTop: 8, display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                  {msg.includeListNames.map(l => (
                    <span key={l} style={{ fontSize: 10, color: '#555', background: '#141414', border: '1px solid #222', borderRadius: 8, padding: '1px 7px' }}>{l}</span>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function MassMessagesPage() {
  const [activeModel, setActiveModel] = useState(MODEL_NAMES[0])
  const [data, setData]               = useState<ModelData | null>(null)
  const [loading, setLoading]         = useState(false)
  const [error, setError]             = useState<string | null>(null)
  const [freeSort, setFreeSort]       = useState<FreeSort>('date')
  const [ppvSort, setPpvSort]         = useState<PPVSort>('date')
  const [exporting, setExporting]     = useState(false)
  const [exportProgress, setExportProgress] = useState('')

  const load = useCallback(async (model: string) => {
    setLoading(true); setError(null); setData(null)
    try {
      const res  = await fetch(`/api/message-stats?model=${encodeURIComponent(model)}`)
      const json = await res.json()
      if (json.error) throw new Error(json.error)
      setData(json)
    } catch (e) { setError(String(e)) }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { load(activeModel) }, [activeModel, load])

  const freeMsgs = (data?.pmms ?? []).filter(p => !isPPV(p))
  const ppvMsgs  = (data?.pmms ?? []).filter(p => isPPV(p))

  async function downloadCSV() {
    setExporting(true)
    const rows: string[][] = []

    // Free messages section
    rows.push(['=== MASS MESSAGES (No price point) ==='])
    rows.push(['Date', 'Sent To', 'Viewed', 'Lists', 'Message Preview'])
    for (const msg of freeMsgs) {
      rows.push([
        fmtDate(msg.sentTime),
        String(num(msg.totalNumberOfTimeSent)),
        msg.totalNumberOfViewed != null ? String(num(msg.totalNumberOfViewed)) : '',
        (msg.includeListNames ?? []).join('; '),
        getPreview(msg),
      ])
    }

    rows.push([]) // blank row separator

    // PPV section
    rows.push(['=== MASS PPVs (With price point) ==='])
    rows.push(['Date', 'Price $', 'Sent To', 'Viewed', 'Purchases', 'Revenue $', 'CVR %', 'Lists', 'Message Preview'])
    for (const msg of ppvMsgs) {
      const sends = num(msg.totalNumberOfTimeSent)
      const purch = num(msg.totalNumberOfPurchases)
      const cvrVal = sends > 0 ? ((purch / sends) * 100).toFixed(2) : '0.00'
      rows.push([
        fmtDate(msg.sentTime),
        getPrice(msg).toFixed(2),
        String(sends),
        msg.totalNumberOfViewed != null ? String(num(msg.totalNumberOfViewed)) : '',
        String(purch),
        cents(msg.totalRevenue).toFixed(2),
        cvrVal,
        (msg.includeListNames ?? []).join('; '),
        getPreview(msg),
      ])
    }

    triggerDownload(rows, `mass-messages-${activeModel}-${new Date().toISOString().slice(0,10)}.csv`)
    setExporting(false)
    setExportProgress('')
  }

  async function downloadAllCSV() {
    setExporting(true)
    const freeRows: string[][] = [['Model', 'Date', 'Sent To', 'Viewed', 'Lists', 'Message Preview']]
    const ppvRows: string[][]  = [['Model', 'Date', 'Price $', 'Sent To', 'Viewed', 'Purchases', 'Revenue $', 'CVR %', 'Lists', 'Message Preview']]

    for (let i = 0; i < MODEL_NAMES.length; i++) {
      const model = MODEL_NAMES[i]
      setExportProgress(`${model} (${i + 1}/${MODEL_NAMES.length})…`)
      try {
        const res  = await fetch(`/api/message-stats?model=${encodeURIComponent(model)}`)
        const json: ModelData & { error?: string } = await res.json()
        if (json.error) continue
        for (const msg of (json.pmms ?? []).filter(p => !isPPV(p))) {
          freeRows.push([model, fmtDate(msg.sentTime), String(num(msg.totalNumberOfTimeSent)),
            msg.totalNumberOfViewed != null ? String(num(msg.totalNumberOfViewed)) : '',
            (msg.includeListNames ?? []).join('; '), getPreview(msg)])
        }
        for (const msg of (json.pmms ?? []).filter(p => isPPV(p))) {
          const sends = num(msg.totalNumberOfTimeSent), purch = num(msg.totalNumberOfPurchases)
          const cvrVal = sends > 0 ? ((purch / sends) * 100).toFixed(2) : '0.00'
          ppvRows.push([model, fmtDate(msg.sentTime), getPrice(msg).toFixed(2), String(sends),
            msg.totalNumberOfViewed != null ? String(num(msg.totalNumberOfViewed)) : '',
            String(purch), cents(msg.totalRevenue).toFixed(2), cvrVal,
            (msg.includeListNames ?? []).join('; '), getPreview(msg)])
        }
      } catch { /* skip */ }
    }

    const combined = [
      ['=== MASS MESSAGES ==='], ...freeRows, [],
      ['=== MASS PPVs ==='],    ...ppvRows,
    ]
    triggerDownload(combined, `mass-messages-all-${new Date().toISOString().slice(0,10)}.csv`)
    setExporting(false); setExportProgress('')
  }

  return (
    <div style={{ paddingBottom: 48 }}>

      {/* Header */}
      <div style={{ marginBottom: 24, display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ color: '#fff', fontSize: 22, fontWeight: 700, margin: '0 0 4px' }}>Mass Messages</h1>
          <p style={{ color: '#555', fontSize: 13, margin: 0 }}>
            Last 90 days · split by free sends vs paid PPVs
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          {exportProgress && <span style={{ fontSize: 12, color: '#444' }}>{exportProgress}</span>}
          <button onClick={downloadCSV} disabled={exporting || !data} style={{
            padding: '7px 14px', borderRadius: 8, border: '1px solid #252525',
            background: 'transparent', color: exporting || !data ? '#333' : '#888',
            cursor: exporting || !data ? 'not-allowed' : 'pointer', fontSize: 12,
            display: 'flex', alignItems: 'center', gap: 6,
          }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
            </svg>
            This model
          </button>
          <button onClick={downloadAllCSV} disabled={exporting} style={{
            padding: '7px 14px', borderRadius: 8, border: '1px solid #252525',
            background: 'transparent', color: exporting ? '#333' : '#888',
            cursor: exporting ? 'not-allowed' : 'pointer', fontSize: 12,
            display: 'flex', alignItems: 'center', gap: 6,
          }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
            </svg>
            All models
          </button>
        </div>
      </div>

      {/* Model tabs */}
      <div style={{ display: 'flex', gap: 2, marginBottom: 28, borderBottom: '1px solid #1a1a1a', flexWrap: 'wrap' }}>
        {MODEL_NAMES.map(m => (
          <button key={m} onClick={() => setActiveModel(m)} style={{
            padding: '8px 16px', border: 'none', background: 'transparent', cursor: 'pointer',
            fontSize: 13, fontWeight: activeModel === m ? 700 : 400,
            color: activeModel === m ? CYAN : '#555',
            borderBottom: activeModel === m ? `2px solid ${CYAN}` : '2px solid transparent',
          }}>
            {m}
          </button>
        ))}
      </div>

      {/* Loading / Error */}
      {loading && (
        <div style={{ textAlign: 'center', color: '#444', padding: '60px 0', fontSize: 14 }}>Loading…</div>
      )}
      {error && (
        <div style={{ padding: 16, background: '#110a0a', border: '1px solid #3d1515', borderRadius: 8, color: '#ef4444', fontSize: 13 }}>
          {error.includes('No Infloww creator') ? `No Infloww account linked for ${activeModel} yet.` : error}
        </div>
      )}

      {/* Two-column layout */}
      {!loading && !error && data && (
        <div style={{ display: 'flex', gap: 24, alignItems: 'flex-start' }}>
          <FreeMsgs msgs={freeMsgs} sort={freeSort} setSort={setFreeSort} />
          <PPVMsgs  msgs={ppvMsgs}  sort={ppvSort}  setSort={setPpvSort} />
        </div>
      )}
    </div>
  )
}
