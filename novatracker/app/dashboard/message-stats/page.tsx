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

interface AutoMsg {
  automatedMessageId: string
  status: string
  includeListNames: string[]
  excludeListNames: string[]
  collections: MsgCollection[]
  totalNumberOfTimeSent: string
  totalNumberOfPurchases: string
  totalNumberOfViewed?: string
  totalRevenue: string
  sentTime: number
  trigger: number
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
  autoMsgs: AutoMsg[]
  pmms: PMM[]
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function stripHtml(html: string): string {
  return (html ?? '').replace(/<[^>]*>/g, '').replace(/&[^;]+;/g, ' ').trim()
}

function num(s: string | number): number {
  return Number(s ?? 0)
}

function rev(s: string | number): number {
  // Revenue comes as cents from Infloww
  return num(s) / 100
}

function cvr(sends: string | number, purchases: string | number): number {
  const s = num(sends), p = num(purchases)
  return s > 0 ? (p / s) * 100 : 0
}

function rps(sends: string | number, revenue: string | number): number {
  const s = num(sends), r = rev(revenue)
  return s > 0 ? r / s : 0
}

const fmt$ = (n: number) => `$${n.toFixed(2)}`
const fmtN = (n: number) => n.toLocaleString()
const fmtP = (n: number) => `${n.toFixed(1)}%`

const TRIGGER_LABELS: Record<number, string> = {
  1: 'New Sub',
  2: 'Renewal',
  3: 'PPV Unlock',
  4: 'Tip',
  5: 'Like',
}

const STATUS_COLOR: Record<string, string> = {
  Active:    '#22c55e',
  Scheduled: '#f59e0b',
  Canceled:  '#6b7280',
  Completed: '#3b82f6',
}

type SortKey = 'revenue' | 'purchases' | 'sends' | 'cvr' | 'rps'
type MsgTab  = 'auto' | 'pmm'

// ── CSV export ────────────────────────────────────────────────────────────────

function escCsv(v: string | number): string {
  const s = String(v ?? '')
  return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s.replace(/"/g, '""')}"` : s
}

function buildCsv(rows: string[][]): string {
  return rows.map(r => r.map(escCsv).join(',')).join('\n')
}

function triggerDownload(csv: string, filename: string) {
  const blob = new Blob([csv], { type: 'text/csv' })
  const url  = URL.createObjectURL(blob)
  const a    = Object.assign(document.createElement('a'), { href: url, download: filename })
  document.body.appendChild(a); a.click()
  setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url) }, 100)
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function MessageStatsPage() {
  const [activeModel, setActiveModel] = useState<string>(MODEL_NAMES[0])
  const [data, setData]               = useState<ModelData | null>(null)
  const [loading, setLoading]         = useState(false)
  const [error, setError]             = useState<string | null>(null)
  const [msgTab, setMsgTab]           = useState<MsgTab>('auto')
  const [sortKey, setSortKey]         = useState<SortKey>('revenue')
  const [expandedId, setExpandedId]   = useState<string | null>(null)
  const [exporting, setExporting]     = useState(false)
  const [exportProgress, setExportProgress] = useState('')

  async function downloadAllCSV() {
    setExporting(true)
    try {
      const header = ['Model', 'Type', 'Status', 'Trigger', 'Sent Date', 'Lists (Include)', 'Lists (Exclude)', 'Preview', 'Sends', 'Viewed', 'Purchases', 'Conv Rate %', 'Revenue $', 'Rev/Send $']
      const rows: string[][] = [header]

      for (let i = 0; i < MODEL_NAMES.length; i++) {
        const model = MODEL_NAMES[i]
        setExportProgress(`Fetching ${model} (${i + 1}/${MODEL_NAMES.length})…`)
        try {
          const res  = await fetch(`/api/message-stats?model=${encodeURIComponent(model)}`)
          const json = await res.json() as ModelData & { error?: string }
          if (json.error) continue

          const addMsgs = (msgs: (AutoMsg | PMM)[], type: string) => {
            for (const msg of msgs) {
              const trigger = type === 'Automated' && 'trigger' in msg
                ? (TRIGGER_LABELS[(msg as AutoMsg).trigger] ?? `Trigger ${(msg as AutoMsg).trigger}`)
                : ''
              const preview = msg.collections?.[0]?.messages?.[0]?.messageContent
                ? stripHtml(msg.collections[0].messages[0].messageContent).slice(0, 200)
                : ''
              const sends   = num(msg.totalNumberOfTimeSent)
              const viewed  = msg.totalNumberOfViewed != null ? num(msg.totalNumberOfViewed) : ''
              const purch   = num(msg.totalNumberOfPurchases)
              const revenue = rev(msg.totalRevenue)
              const sentDate = msg.sentTime ? new Date(msg.sentTime).toISOString().slice(0, 10) : ''
              rows.push([
                model, type, msg.status, trigger, sentDate,
                (msg.includeListNames ?? []).join('; '),
                (msg.excludeListNames ?? []).join('; '),
                preview,
                String(sends), String(viewed), String(purch),
                cvr(sends, purch).toFixed(2),
                revenue.toFixed(2),
                rps(sends, revenue).toFixed(4),
              ])
            }
          }

          addMsgs(json.autoMsgs ?? [], 'Automated')
          addMsgs(json.pmms ?? [], 'PMM')
        } catch { /* skip model on error */ }
      }

      const date = new Date().toISOString().slice(0, 10)
      triggerDownload(buildCsv(rows), `message-stats-${date}.csv`)
    } finally {
      setExporting(false)
      setExportProgress('')
    }
  }

  const load = useCallback(async (model: string) => {
    setLoading(true)
    setError(null)
    setData(null)
    setExpandedId(null)
    try {
      const res  = await fetch(`/api/message-stats?model=${encodeURIComponent(model)}`)
      const json = await res.json()
      if (json.error) throw new Error(json.error)
      setData(json)
    } catch (e) {
      setError(String(e))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load(activeModel) }, [activeModel, load])

  function sortMsgs<T extends { totalRevenue: string; totalNumberOfPurchases: string; totalNumberOfTimeSent: string }>(msgs: T[]): T[] {
    return [...msgs].sort((a, b) => {
      if (sortKey === 'revenue')   return rev(b.totalRevenue) - rev(a.totalRevenue)
      if (sortKey === 'purchases') return num(b.totalNumberOfPurchases) - num(a.totalNumberOfPurchases)
      if (sortKey === 'sends')     return num(b.totalNumberOfTimeSent) - num(a.totalNumberOfTimeSent)
      if (sortKey === 'cvr')       return cvr(b.totalNumberOfTimeSent, b.totalNumberOfPurchases) - cvr(a.totalNumberOfTimeSent, a.totalNumberOfPurchases)
      if (sortKey === 'rps')       return rps(b.totalNumberOfTimeSent, b.totalRevenue) - rps(a.totalNumberOfTimeSent, a.totalRevenue)
      return 0
    })
  }

  const msgs   = data ? (msgTab === 'auto' ? sortMsgs(data.autoMsgs ?? []) : sortMsgs(data.pmms ?? [])) : []
  const noData = !loading && !error && msgs.length === 0

  const SORT_OPTS: { key: SortKey; label: string }[] = [
    { key: 'revenue',   label: 'Revenue' },
    { key: 'purchases', label: 'Purchases' },
    { key: 'cvr',       label: 'Conv. Rate' },
    { key: 'rps',       label: 'Rev / Send' },
    { key: 'sends',     label: 'Sends' },
  ]

  const CARD = '#0f0f0f'
  const BORDER = '#1a1a1a'

  return (
    <div style={{ paddingBottom: 40 }}>

      {/* Header */}
      <div style={{ marginBottom: 24, display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ color: '#fff', fontSize: 22, fontWeight: 700, margin: '0 0 4px' }}>Message Stats</h1>
          <p style={{ color: '#666', fontSize: 13, margin: 0 }}>
            Automated message and PMM performance — last 90 days
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {exportProgress && (
            <span style={{ fontSize: 12, color: '#555' }}>{exportProgress}</span>
          )}
          <button
            onClick={downloadAllCSV}
            disabled={exporting}
            style={{
              padding: '8px 16px', borderRadius: 8, border: '1px solid #333',
              background: exporting ? '#111' : 'transparent',
              color: exporting ? '#444' : '#aaa',
              cursor: exporting ? 'not-allowed' : 'pointer',
              fontSize: 13, display: 'flex', alignItems: 'center', gap: 6,
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            {exporting ? 'Exporting…' : 'Download All CSV'}
          </button>
        </div>
      </div>

      {/* Model tabs */}
      <div style={{ display: 'flex', gap: 2, marginBottom: 24, borderBottom: '1px solid #1a1a1a', flexWrap: 'wrap' }}>
        {MODEL_NAMES.map(m => (
          <button key={m} onClick={() => setActiveModel(m)} style={{
            padding: '9px 16px', border: 'none', background: 'transparent', cursor: 'pointer',
            fontSize: 13, fontWeight: activeModel === m ? 700 : 400,
            color: activeModel === m ? '#06B6D4' : '#555',
            borderBottom: activeModel === m ? '2px solid #06B6D4' : '2px solid transparent',
            transition: 'color 0.15s',
          }}>
            {m}
          </button>
        ))}
      </div>

      {/* Controls */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 20, alignItems: 'center', flexWrap: 'wrap' }}>
        {/* Message type tabs */}
        <div style={{ display: 'flex', border: '1px solid #222', borderRadius: 8, overflow: 'hidden' }}>
          {(['auto', 'pmm'] as MsgTab[]).map(t => (
            <button key={t} onClick={() => setMsgTab(t)} style={{
              padding: '7px 16px', border: 'none', cursor: 'pointer', fontSize: 13,
              background: msgTab === t ? '#06B6D4' : '#111',
              color: msgTab === t ? '#000' : '#666',
              fontWeight: msgTab === t ? 700 : 400,
            }}>
              {t === 'auto' ? 'Automated' : 'Mass Messages (PMM)'}
            </button>
          ))}
        </div>

        {/* Sort */}
        <div style={{ display: 'flex', gap: 6, marginLeft: 'auto', alignItems: 'center' }}>
          <span style={{ fontSize: 12, color: '#444' }}>Sort by</span>
          {SORT_OPTS.map(o => (
            <button key={o.key} onClick={() => setSortKey(o.key)} style={{
              padding: '6px 12px', borderRadius: 6, border: `1px solid ${sortKey === o.key ? '#06B6D4' : '#222'}`,
              background: sortKey === o.key ? 'rgba(6,182,212,0.12)' : 'transparent',
              color: sortKey === o.key ? '#06B6D4' : '#555',
              fontSize: 12, cursor: 'pointer', fontWeight: sortKey === o.key ? 700 : 400,
            }}>
              {o.label}
            </button>
          ))}
        </div>
      </div>

      {/* States */}
      {loading && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 200, color: '#555', fontSize: 14 }}>
          Loading…
        </div>
      )}
      {error && (
        <div style={{ padding: 16, background: '#1a0a0a', border: '1px solid #3d1515', borderRadius: 8, color: '#ef4444', fontSize: 13 }}>
          {error.includes('No Infloww creator') ? `No Infloww account linked for ${activeModel} yet.` : error}
        </div>
      )}

      {noData && !error && (
        <div style={{ padding: 32, textAlign: 'center', color: '#555', fontSize: 14 }}>
          No {msgTab === 'auto' ? 'automated messages' : 'mass messages'} found for {activeModel} in the last 90 days.
        </div>
      )}

      {/* Leaderboard */}
      {!loading && msgs.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {msgs.map((msg, i) => {
            const id       = 'automatedMessageId' in msg ? (msg as AutoMsg).automatedMessageId : (msg as PMM).priorityMassMessageId
            const isExpand = expandedId === id
            const sends    = num(msg.totalNumberOfTimeSent)
            const purch    = num(msg.totalNumberOfPurchases)
            const revenue  = rev(msg.totalRevenue)
            const cvrVal   = cvr(msg.totalNumberOfTimeSent, msg.totalNumberOfPurchases)
            const rpsVal   = rps(msg.totalNumberOfTimeSent, msg.totalRevenue)
            const trigger  = 'trigger' in msg ? TRIGGER_LABELS[(msg as AutoMsg).trigger] ?? `Trigger ${(msg as AutoMsg).trigger}` : null
            const statusColor = STATUS_COLOR[msg.status] ?? '#888'

            // Get first message content for preview
            const collections = msg.collections ?? []
            const preview = collections[0]?.messages?.[0]?.messageContent
              ? stripHtml(collections[0].messages[0].messageContent)
              : '—'

            return (
              <div key={id} style={{
                background: CARD,
                border: `1px solid ${i === 0 ? 'rgba(6,182,212,0.3)' : BORDER}`,
                borderRadius: 10,
                overflow: 'hidden',
                borderLeft: i < 3 ? `3px solid ${i === 0 ? '#06B6D4' : i === 1 ? '#22c55e' : '#f59e0b'}` : `1px solid ${BORDER}`,
              }}>
                {/* Card header */}
                <div
                  onClick={() => setExpandedId(isExpand ? null : id)}
                  style={{ padding: '14px 18px', cursor: 'pointer', display: 'flex', alignItems: 'flex-start', gap: 14 }}
                >
                  {/* Rank */}
                  <div style={{
                    width: 28, height: 28, borderRadius: '50%', flexShrink: 0,
                    background: i === 0 ? '#06B6D4' : i === 1 ? '#22c55e' : i === 2 ? '#f59e0b' : '#1a1a1a',
                    color: i < 3 ? '#000' : '#555',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 12, fontWeight: 800,
                  }}>
                    {i + 1}
                  </div>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    {/* Top line: status + trigger + lists */}
                    <div style={{ display: 'flex', gap: 6, marginBottom: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                      <span style={{
                        fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px',
                        color: statusColor, background: `${statusColor}18`, padding: '2px 8px', borderRadius: 10,
                      }}>
                        {msg.status}
                      </span>
                      {trigger && (
                        <span style={{ fontSize: 10, color: '#888', background: '#161616', padding: '2px 8px', borderRadius: 10, border: '1px solid #222' }}>
                          {trigger}
                        </span>
                      )}
                      {(msg.includeListNames ?? []).map(l => (
                        <span key={l} style={{ fontSize: 10, color: '#555', background: '#111', padding: '2px 7px', borderRadius: 10, border: '1px solid #1a1a1a' }}>
                          {l}
                        </span>
                      ))}
                    </div>

                    {/* Message preview */}
                    <p style={{ margin: '0 0 10px', fontSize: 13, color: '#aaa', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {preview}
                    </p>

                    {/* Stats row */}
                    <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
                      {[
                        { label: 'Revenue',    value: fmt$(revenue),  highlight: sortKey === 'revenue'   },
                        { label: 'Purchases',  value: fmtN(purch),    highlight: sortKey === 'purchases'  },
                        { label: 'Conv. Rate', value: fmtP(cvrVal),   highlight: sortKey === 'cvr'        },
                        { label: 'Rev/Send',   value: fmt$(rpsVal),   highlight: sortKey === 'rps'        },
                        { label: 'Sends',      value: fmtN(sends),    highlight: sortKey === 'sends'      },
                        ...(msg.totalNumberOfViewed != null ? [{ label: 'Viewed', value: fmtN(num(msg.totalNumberOfViewed)), highlight: false }] : []),
                      ].map(s => (
                        <div key={s.label}>
                          <div style={{ fontSize: 10, color: s.highlight ? '#06B6D4' : '#444', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 2 }}>
                            {s.label}
                          </div>
                          <div style={{ fontSize: 15, fontWeight: s.highlight ? 800 : 600, color: s.highlight ? '#fff' : '#999' }}>
                            {s.value}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <span style={{ color: '#333', fontSize: 14, flexShrink: 0 }}>{isExpand ? '▲' : '▼'}</span>
                </div>

                {/* Expanded: collection variants */}
                {isExpand && collections.length > 0 && (
                  <div style={{ borderTop: '1px solid #1a1a1a', padding: '14px 18px' }}>
                    <div style={{ fontSize: 11, color: '#444', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: 12 }}>
                      Message Variants
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {collections.map(col => {
                        const cSends = num(col.numberOfTimesSent)
                        const cPurch = num(col.numberOfPurchases)
                        const cRev   = rev(col.revenue)
                        const cCvr   = cvr(col.numberOfTimesSent, col.numberOfPurchases)
                        const content = (col.messages ?? []).map(m => stripHtml(m.messageContent)).join(' / ')
                        return (
                          <div key={col.collectionNo} style={{
                            background: '#0a0a0a', border: '1px solid #1a1a1a', borderRadius: 8, padding: '12px 14px',
                          }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                              <div style={{ flex: 1 }}>
                                <div style={{ fontSize: 10, color: '#444', marginBottom: 4 }}>Variant {col.collectionNo}</div>
                                <p style={{ margin: 0, fontSize: 13, color: '#888', lineHeight: 1.4 }}>{content || '—'}</p>
                              </div>
                              <div style={{ display: 'flex', gap: 16, flexShrink: 0 }}>
                                <div style={{ textAlign: 'right' }}>
                                  <div style={{ fontSize: 10, color: '#444' }}>Sends</div>
                                  <div style={{ fontSize: 14, color: '#ccc', fontWeight: 700 }}>{fmtN(cSends)}</div>
                                </div>
                                <div style={{ textAlign: 'right' }}>
                                  <div style={{ fontSize: 10, color: '#444' }}>Purchases</div>
                                  <div style={{ fontSize: 14, color: '#ccc', fontWeight: 700 }}>{fmtN(cPurch)}</div>
                                </div>
                                <div style={{ textAlign: 'right' }}>
                                  <div style={{ fontSize: 10, color: '#444' }}>CVR</div>
                                  <div style={{ fontSize: 14, color: cCvr > 0 ? '#22c55e' : '#555', fontWeight: 700 }}>{fmtP(cCvr)}</div>
                                </div>
                                <div style={{ textAlign: 'right' }}>
                                  <div style={{ fontSize: 10, color: '#444' }}>Revenue</div>
                                  <div style={{ fontSize: 14, color: cRev > 0 ? '#06B6D4' : '#555', fontWeight: 700 }}>{fmt$(cRev)}</div>
                                </div>
                              </div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
