'use client'

import { useEffect, useState } from 'react'

const BG     = '#0a0a0a'
const CARD   = '#111111'
const CARD2  = '#161616'
const BORDER = '#1e1e1e'
const MUTED  = '#555'
const ACCENT = '#EAB308'
const ORANGE = '#FF6B00'

const MODELS = ['Sabrina', 'Emily', 'Julia', 'Lily', 'Luna', 'Mia', 'Olivia', 'Rosa', 'Yasmin', 'Rina', 'Yasmin Shami', 'Madison', 'Rose', 'Ami', 'Amira', 'Rosie']

type Deal = {
  id: string
  model: string
  partner_name: string
  telegram_handle?: string
  onlyfans_username?: string
  tracking_link?: string
  content_url?: string
  content_url_2?: string
  caption?: string
  agreed_gg?: number
  subs_agreed_receive?: number
  subs_received?: number
  subs_delivered?: number
  start_date?: string
  end_date?: string
  status?: string
  stop_reason?: string
  subs_updated_at?: string
  created_at?: string
}

type FormState = {
  model: string
  telegram_handle: string
  onlyfans_username: string
  tracking_link: string
  content_url: string
  content_url_2: string
  caption: string
  agreed_gg: string
  start_date: string
  end_date: string
}

const EMPTY_FORM: FormState = {
  model: 'Sabrina',
  telegram_handle: '',
  onlyfans_username: '',
  tracking_link: '',
  content_url: '',
  content_url_2: '',
  caption: '',
  agreed_gg: '',
  start_date: '',
  end_date: '',
}

function todayStr() {
  return new Date().toISOString().slice(0, 10)
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  return `${Math.floor(hrs / 24)}d ago`
}

function isUpdatedToday(iso?: string): boolean {
  if (!iso) return false
  return iso.slice(0, 10) === todayStr()
}

function fmtDate(d: string) {
  return new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

export default function GGDealsPage() {
  const [tab, setTab]               = useState<'daily' | 'deals'>('daily')
  const [modelFilter, setModelFilter] = useState('All')
  const [deals, setDeals]           = useState<Deal[]>([])
  const [trackingMap, setTrackingMap] = useState<Record<string, number>>({})
  const [loading, setLoading]       = useState(true)
  const [panelOpen, setPanelOpen]   = useState(false)
  const [editTarget, setEditTarget] = useState<Deal | null>(null)
  const [form, setForm]             = useState<FormState>(EMPTY_FORM)
  const [saving, setSaving]         = useState(false)
  const [deleteId, setDeleteId]     = useState<string | null>(null)
  const [copiedKey, setCopiedKey]   = useState<string | null>(null)
  const [givenInputs, setGivenInputs] = useState<Record<string, string>>({})
  const [savingId, setSavingId]     = useState<string | null>(null)
  const [savedId, setSavedId]       = useState<string | null>(null)
  const [lastRefreshed, setLastRefreshed] = useState<Date | null>(null)

  // Inline tracking link editing per card
  const [linkInputs, setLinkInputs]   = useState<Record<string, string>>({})
  const [savingLinkId, setSavingLinkId] = useState<string | null>(null)

  // Per-card internal tab state ('daily' | 'info')
  const [cardTabs, setCardTabs]     = useState<Record<string, 'daily' | 'info'>>({})

  // Stop promoting modal
  const [stopModal, setStopModal]   = useState<{ dealId: string; reason: string } | null>(null)
  const [stoppingId, setStoppingId] = useState<string | null>(null)

  // Mark complete confirm
  const [completeModal, setCompleteModal] = useState<{ dealId: string; date: string } | null>(null)

  useEffect(() => { load() }, [])

  // Auto-refresh every 30s so staff updates appear without reloading
  useEffect(() => {
    const id = setInterval(() => { load(true) }, 30000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    const initGiven: Record<string, string> = {}
    const initLinks: Record<string, string> = {}
    deals.forEach(d => {
      initGiven[d.id] = String(d.subs_delivered ?? 0)
      initLinks[d.id] = d.tracking_link ?? ''
    })
    setGivenInputs(initGiven)
    setLinkInputs(initLinks)
  }, [deals])

  async function load(silent = false) {
    if (!silent) setLoading(true)
    const [swapsRes, trackingRes] = await Promise.all([
      fetch('/api/swaps'),
      fetch('/api/tracking-links'),
    ])
    const swapsJson    = await swapsRes.json()
    const trackingJson = await trackingRes.json()

    const map: Record<string, number> = {}
    for (const row of trackingJson.rows ?? []) {
      if (row.tracking_link) map[row.tracking_link] = row.subs_received ?? 0
    }

    setDeals(swapsJson.data ?? [])
    setTrackingMap(map)
    if (!silent) setLoading(false)
    setLastRefreshed(new Date())
  }

  const filteredDeals  = modelFilter === 'All' ? deals : deals.filter(d => d.model === modelFilter)
  const activeDeals    = filteredDeals.filter(d => !d.end_date && d.status !== 'paused')
  const stoppedDeals   = filteredDeals.filter(d => d.status === 'paused')
  const completedDeals = filteredDeals.filter(d => !!d.end_date)
  const modelsWithDeals = ['All', ...MODELS.filter(m => deals.some(d => d.model === m))]

  const updatedCount = activeDeals.filter(d => isUpdatedToday(d.subs_updated_at)).length
  const pendingCount = activeDeals.length - updatedCount

  async function saveGiven(deal: Deal) {
    const val = parseInt(givenInputs[deal.id] ?? '0') || 0
    setSavingId(deal.id)
    const res = await fetch('/api/swaps', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: deal.id, subs_delivered: val }),
    })
    if (!res.ok) {
      const err = await res.json().catch(() => ({}))
      alert(`Failed to save: ${err.error ?? res.statusText}`)
      setSavingId(null)
      return
    }
    setDeals(prev => prev.map(d =>
      d.id === deal.id ? { ...d, subs_delivered: val } : d
    ))
    setSavingId(null)
    setSavedId(deal.id)
    setTimeout(() => setSavedId(null), 3000)
  }

  async function saveLink(dealId: string) {
    const val = linkInputs[dealId]?.trim() ?? ''
    setSavingLinkId(dealId)
    await fetch('/api/swaps', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: dealId, tracking_link: val || null }),
    })
    setDeals(prev => prev.map(d => d.id === dealId ? { ...d, tracking_link: val || undefined } : d))
    setSavingLinkId(null)
  }

  async function stopPromoting() {
    if (!stopModal) return
    setStoppingId(stopModal.dealId)
    await fetch('/api/swaps', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: stopModal.dealId, status: 'paused', stop_reason: stopModal.reason }),
    })
    setDeals(prev => prev.map(d =>
      d.id === stopModal.dealId ? { ...d, status: 'paused', stop_reason: stopModal.reason } : d
    ))
    setStopModal(null)
    setStoppingId(null)
  }

  async function resumePromoting(dealId: string) {
    await fetch('/api/swaps', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: dealId, status: 'active', stop_reason: null }),
    })
    setDeals(prev => prev.map(d => d.id === dealId ? { ...d, status: 'active', stop_reason: undefined } : d))
  }

  async function markComplete() {
    if (!completeModal) return
    const { dealId, date } = completeModal
    await fetch('/api/swaps', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: dealId, end_date: date, status: 'complete' }),
    })
    setDeals(prev => prev.map(d =>
      d.id === dealId ? { ...d, end_date: date, status: 'complete' } : d
    ))
    setCompleteModal(null)
  }

  function openAdd() {
    setEditTarget(null)
    setForm(EMPTY_FORM)
    setPanelOpen(true)
  }

  function openEdit(d: Deal) {
    setEditTarget(d)
    setForm({
      model:             d.model ?? 'Sabrina',
      telegram_handle:   d.telegram_handle ?? '',
      onlyfans_username: d.onlyfans_username ?? '',
      tracking_link:     d.tracking_link ?? '',
      content_url:       d.content_url ?? '',
      content_url_2:     d.content_url_2 ?? '',
      caption:           d.caption ?? '',
      agreed_gg:         d.agreed_gg != null ? String(d.agreed_gg) : '',
      start_date:        d.start_date ?? '',
      end_date:          d.end_date ?? '',
    })
    setPanelOpen(true)
  }

  async function save() {
    if (!form.telegram_handle) return
    setSaving(true)
    const body = {
      model:             form.model,
      partner_name:      form.telegram_handle,
      telegram_handle:   form.telegram_handle,
      onlyfans_username: form.onlyfans_username || null,
      tracking_link:     form.tracking_link || null,
      content_url:       form.content_url || null,
      content_url_2:     form.content_url_2 || null,
      caption:           form.caption || null,
      agreed_gg:         form.agreed_gg ? parseInt(form.agreed_gg) : null,
      subs_agreed_receive: form.agreed_gg ? parseInt(form.agreed_gg) : null,
      start_date:        form.start_date || null,
      end_date:          form.end_date || null,
    }
    if (editTarget) {
      await fetch('/api/swaps', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: editTarget.id, ...body }) })
    } else {
      await fetch('/api/swaps', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    }
    setSaving(false)
    setPanelOpen(false)
    load()
  }

  async function confirmDelete() {
    if (!deleteId) return
    await fetch(`/api/swaps?id=${deleteId}`, { method: 'DELETE' })
    setDeleteId(null)
    setDeals(prev => prev.filter(d => d.id !== deleteId))
  }

  function copy(key: string, text: string) {
    navigator.clipboard.writeText(text).catch(() => {})
    setCopiedKey(key)
    setTimeout(() => setCopiedKey(null), 2000)
  }

  function f<K extends keyof FormState>(k: K) {
    return (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm(p => ({ ...p, [k]: e.target.value }))
  }

  function getCardTab(id: string): 'daily' | 'info' {
    return cardTabs[id] ?? 'daily'
  }

  function setCardTab(id: string, t: 'daily' | 'info') {
    setCardTabs(p => ({ ...p, [id]: t }))
  }

  const inputStyle: React.CSSProperties = {
    width: '100%', background: CARD2, border: `1px solid ${BORDER}`, borderRadius: 8,
    padding: '10px 12px', color: '#fff', fontSize: 13, outline: 'none', boxSizing: 'border-box',
  }
  const labelStyle: React.CSSProperties = {
    display: 'block', fontSize: 11, color: MUTED, marginBottom: 5,
    textTransform: 'uppercase', letterSpacing: '0.8px', fontWeight: 600,
  }

  function renderDealCard(deal: Deal, dimmed = false) {
    const isPaused   = deal.status === 'paused'
    const isComplete = !!deal.end_date
    const isActive   = !isPaused && !isComplete
    const agreed     = deal.agreed_gg ?? deal.subs_agreed_receive ?? 0
    const given      = deal.subs_delivered ?? 0
    const received   = deal.tracking_link
      ? (trackingMap[deal.tracking_link] ?? deal.subs_received ?? 0)
      : (deal.subs_received ?? 0)
    const balance    = received - given
    const cardTab    = getCardTab(deal.id)

    const accentColor = isPaused ? '#EAB308' : isComplete ? '#3B82F6' : '#22C55E'
    const telegramDisplay = deal.telegram_handle
      ? (deal.telegram_handle.startsWith('@') ? deal.telegram_handle : `@${deal.telegram_handle}`)
      : deal.partner_name

    const cardBg     = isComplete ? '#0c0f15' : isPaused ? '#110f08' : CARD
    const cardBorder = isActive
      ? 'rgba(34,197,94,0.25)'
      : isPaused
      ? 'rgba(234,179,8,0.25)'
      : 'rgba(59,130,246,0.25)'

    return (
      <div key={deal.id} style={{
        background: cardBg,
        border: `1px solid ${cardBorder}`,
        borderRadius: 14, overflow: 'hidden',
        display: 'flex', flexDirection: 'column',
        opacity: isComplete ? 0.8 : 1,
      }}>
        {/* Top status stripe — thicker for active */}
        <div style={{ height: isActive ? 4 : 3, background: accentColor, flexShrink: 0 }} />

        {/* Card header */}
        <div style={{ padding: '18px 20px 14px', borderBottom: `1px solid ${BORDER}`, flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 16, fontWeight: 700, color: '#fff' }}>{telegramDisplay}</span>
                <span style={{ fontSize: 10, fontWeight: 700, color: ACCENT, background: 'rgba(234,179,8,0.1)', border: '1px solid rgba(234,179,8,0.2)', borderRadius: 20, padding: '2px 10px', flexShrink: 0 }}>
                  {deal.model}
                </span>
                {isActive && <span style={{ fontSize: 9, fontWeight: 800, color: '#22C55E', background: 'rgba(34,197,94,0.12)', border: '1px solid rgba(34,197,94,0.3)', borderRadius: 20, padding: '2px 10px', display: 'flex', alignItems: 'center', gap: 4 }}><span style={{ width: 5, height: 5, borderRadius: '50%', background: '#22C55E', display: 'inline-block' }} />ACTIVE</span>}
                {isPaused && <span style={{ fontSize: 9, fontWeight: 800, color: '#EAB308', background: 'rgba(234,179,8,0.12)', border: '1px solid rgba(234,179,8,0.3)', borderRadius: 20, padding: '2px 10px' }}>⏸ PAUSED</span>}
                {isComplete && <span style={{ fontSize: 9, fontWeight: 800, color: '#3B82F6', background: 'rgba(59,130,246,0.12)', border: '1px solid rgba(59,130,246,0.3)', borderRadius: 20, padding: '2px 10px' }}>✓ COMPLETE</span>}
              </div>
              {deal.onlyfans_username && (
                <div style={{ fontSize: 12, color: '#666', marginTop: 3 }}>@{deal.onlyfans_username}</div>
              )}
              {deal.start_date && (
                <div style={{ fontSize: 11, color: MUTED, marginTop: 4 }}>
                  Started {fmtDate(deal.start_date)}
                  {deal.end_date && ` · Ended ${fmtDate(deal.end_date)}`}
                </div>
              )}
              {isPaused && deal.stop_reason && (
                <div style={{ marginTop: 8, padding: '7px 11px', background: 'rgba(234,179,8,0.06)', border: '1px solid rgba(234,179,8,0.15)', borderRadius: 7, fontSize: 12, color: '#EAB308' }}>
                  ⏸ {deal.stop_reason}
                </div>
              )}
            </div>
            <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
              <button onClick={() => openEdit(deal)} style={{ padding: '6px 12px', background: 'rgba(255,255,255,0.05)', border: `1px solid ${BORDER}`, borderRadius: 7, color: '#999', cursor: 'pointer', fontSize: 11, fontWeight: 600 }}>Edit</button>
              <button onClick={() => setDeleteId(deal.id)} style={{ padding: '6px 8px', background: 'rgba(239,68,68,0.07)', border: '1px solid rgba(239,68,68,0.18)', borderRadius: 7, color: '#EF4444', cursor: 'pointer', fontSize: 11 }}>✕</button>
            </div>
          </div>
        </div>

        {/* Stats bar */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', borderBottom: `1px solid ${BORDER}`, flexShrink: 0 }}>
          {([
            { label: 'Agreed GG', value: agreed || '—', color: '#fff', sub: null },
            { label: 'Subs Given', value: given, color: '#fff', sub: null },
            { label: 'Subs Received', value: received, color: '#22C55E', sub: 'auto' },
            {
              label: 'Balance',
              value: given === 0 && received === 0 ? '—' : balance > 0 ? `+${balance}` : balance === 0 ? '=' : `${balance}`,
              color: given === 0 && received === 0 ? MUTED : balance > 0 ? '#22C55E' : balance === 0 ? '#888' : '#EF4444',
              sub: null,
            },
          ] as const).map((s, i) => (
            <div key={i} style={{ padding: '12px 14px', borderRight: i < 3 ? `1px solid ${BORDER}` : 'none' }}>
              <div style={{ fontSize: 9, color: MUTED, textTransform: 'uppercase', letterSpacing: '0.7px', fontWeight: 700, marginBottom: 5, display: 'flex', alignItems: 'center', gap: 4 }}>
                {s.label}
                {s.sub && <span style={{ background: 'rgba(59,130,246,0.15)', color: '#3B82F6', borderRadius: 3, padding: '1px 4px', fontSize: 8 }}>{s.sub}</span>}
              </div>
              <div style={{ fontSize: 20, fontWeight: 800, color: s.color, lineHeight: 1 }}>{String(s.value)}</div>
            </div>
          ))}
        </div>

        {/* For completed deals: show a closed banner + deal info only */}
        {isComplete ? (
          <>
            <div style={{ padding: '12px 20px', background: 'rgba(59,130,246,0.06)', borderBottom: `1px solid rgba(59,130,246,0.15)`, display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 18 }}>✓</span>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#3B82F6' }}>Deal Completed</div>
                <div style={{ fontSize: 11, color: '#3B82F680', marginTop: 1 }}>
                  {deal.start_date && deal.end_date ? `${fmtDate(deal.start_date)} → ${fmtDate(deal.end_date)}` : deal.end_date ? `Ended ${fmtDate(deal.end_date)}` : ''}
                </div>
              </div>
            </div>
            <div style={{ padding: '16px 20px', flex: 1, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
              <InfoRow label="Agreed GG" value={agreed ? `${agreed} subs each side` : '—'} />
              <InfoRow label="OF Username" value={deal.onlyfans_username ? `@${deal.onlyfans_username}` : '—'} />
              <InfoRow label="Start Date" value={deal.start_date ? fmtDate(deal.start_date) : '—'} />
              <InfoRow label="End Date" value={deal.end_date ? fmtDate(deal.end_date) : '—'} />
              {deal.stop_reason && (
                <div style={{ gridColumn: '1 / -1' }}>
                  <InfoRow label="Stop Reason" value={deal.stop_reason} />
                </div>
              )}
            </div>
          </>
        ) : (
          <>
            {/* Internal tab bar — active/paused deals only */}
            <div style={{ display: 'flex', borderBottom: `1px solid ${BORDER}`, background: CARD2, flexShrink: 0 }}>
              <button onClick={() => setCardTab(deal.id, 'daily')} style={{
                padding: '9px 18px', background: 'none', border: 'none', cursor: 'pointer',
                fontSize: 12, fontWeight: cardTab === 'daily' ? 700 : 400,
                color: cardTab === 'daily' ? ORANGE : MUTED,
                borderBottom: cardTab === 'daily' ? `2px solid ${ORANGE}` : '2px solid transparent',
                marginBottom: -1, transition: 'all 0.12s', display: 'flex', alignItems: 'center', gap: 5,
              }}>
                ⚡ Daily Use
              </button>
              <button onClick={() => setCardTab(deal.id, 'info')} style={{
                padding: '9px 18px', background: 'none', border: 'none', cursor: 'pointer',
                fontSize: 12, fontWeight: cardTab === 'info' ? 700 : 400,
                color: cardTab === 'info' ? '#fff' : MUTED,
                borderBottom: cardTab === 'info' ? '2px solid #fff' : '2px solid transparent',
                marginBottom: -1, transition: 'all 0.12s',
              }}>
                Deal Info
              </button>
            </div>

            {/* Daily Use panel */}
            {cardTab === 'daily' && (
              <div style={{ padding: '16px 20px', flex: 1, display: 'flex', flexDirection: 'column', gap: 12 }}>
                {isPaused && (
                  <div style={{ padding: '10px 14px', background: 'rgba(234,179,8,0.07)', border: '1px solid rgba(234,179,8,0.2)', borderRadius: 8, fontSize: 12, color: '#EAB308', fontWeight: 600 }}>
                    ⏸ Promoting is paused — resume to use daily assets
                  </div>
                )}
                <div style={{ fontSize: 11, color: ORANGE, display: 'flex', alignItems: 'center', gap: 5, marginBottom: 2 }}>
                  <span>⚡</span>
                  <span style={{ fontWeight: 500 }}>Grab these every day when creating promo posts</span>
                </div>

                {/* Tracking link — inline editable */}
                <DailyBlock label="Tracking Link" badge="Use in promo post">
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <input
                      type="url"
                      value={linkInputs[deal.id] ?? ''}
                      onChange={e => setLinkInputs(p => ({ ...p, [deal.id]: e.target.value }))}
                      placeholder="Paste tracking link here…"
                      style={{
                        flex: 1, background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,107,0,0.25)',
                        borderRadius: 7, padding: '8px 12px', color: '#fff', fontSize: 13,
                        outline: 'none', minWidth: 0,
                      }}
                    />
                    <button
                      onClick={() => saveLink(deal.id)}
                      disabled={savingLinkId === deal.id}
                      style={{
                        flexShrink: 0, padding: '8px 14px',
                        background: savingLinkId === deal.id ? 'rgba(255,255,255,0.04)' : 'rgba(255,107,0,0.12)',
                        border: `1px solid ${savingLinkId === deal.id ? BORDER : 'rgba(255,107,0,0.25)'}`,
                        borderRadius: 7, color: savingLinkId === deal.id ? MUTED : ORANGE,
                        cursor: savingLinkId === deal.id ? 'not-allowed' : 'pointer',
                        fontSize: 12, fontWeight: 700, transition: 'all 0.15s', whiteSpace: 'nowrap',
                      }}
                    >
                      {savingLinkId === deal.id ? 'Saving…' : 'Save'}
                    </button>
                    {(linkInputs[deal.id] ?? deal.tracking_link) && (
                      <CopyBtn ck={copiedKey} id={`link-${deal.id}`} text={linkInputs[deal.id] ?? deal.tracking_link ?? ''} onCopy={copy} />
                    )}
                  </div>
                </DailyBlock>

                {/* Promo content */}
                <DailyBlock label="Promo Content" badge="Upload to OF page">
                  {deal.content_url || deal.content_url_2 ? (
                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                      {([deal.content_url, deal.content_url_2] as (string | undefined)[]).filter(Boolean).map((url, idx) => (
                        <ContentThumb key={idx} url={url!} label={`Content ${idx + 1}`} />
                      ))}
                    </div>
                  ) : (
                    <EmptyHint label="No promo content" onAdd={() => openEdit(deal)} />
                  )}
                </DailyBlock>

                {/* Caption */}
                <DailyBlock label="Caption" badge="Copy for posts">
                  {deal.caption ? (
                    <div>
                      <div style={{ fontSize: 13, color: '#ccc', lineHeight: 1.55, marginBottom: 10, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                        {deal.caption}
                      </div>
                      <CopyBtn ck={copiedKey} id={`cap-${deal.id}`} text={deal.caption} onCopy={copy} label="Copy Caption" />
                    </div>
                  ) : (
                    <EmptyHint label="No caption" onAdd={() => openEdit(deal)} />
                  )}
                </DailyBlock>
              </div>
            )}

            {/* Deal Info panel */}
            {cardTab === 'info' && (
              <div style={{ padding: '18px 20px', flex: 1, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <InfoRow label="Agreed GG" value={agreed ? `${agreed} subs each side` : '—'} />
                <InfoRow label="OF Username" value={deal.onlyfans_username ? `@${deal.onlyfans_username}` : '—'} />
                <InfoRow label="Start Date" value={deal.start_date ? fmtDate(deal.start_date) : '—'} />
                <InfoRow label="End Date" value={deal.end_date ? fmtDate(deal.end_date) : 'Ongoing'} />
                {deal.stop_reason && (
                  <div style={{ gridColumn: '1 / -1' }}>
                    <InfoRow label="Stop Reason" value={deal.stop_reason} />
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {/* Footer actions */}
        {!isComplete && (
          <div style={{ padding: '12px 20px', borderTop: `1px solid ${BORDER}`, background: CARD2, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexShrink: 0 }}>
            {!isPaused ? (
              <button onClick={() => setStopModal({ dealId: deal.id, reason: '' })} style={{
                padding: '8px 16px', background: 'rgba(234,179,8,0.07)', border: '1px solid rgba(234,179,8,0.2)',
                borderRadius: 8, color: '#EAB308', cursor: 'pointer', fontSize: 12, fontWeight: 700,
                display: 'flex', alignItems: 'center', gap: 6,
              }}>
                ⏸ Stop Promoting
              </button>
            ) : (
              <button onClick={() => resumePromoting(deal.id)} style={{
                padding: '8px 16px', background: 'rgba(34,197,94,0.07)', border: '1px solid rgba(34,197,94,0.2)',
                borderRadius: 8, color: '#22C55E', cursor: 'pointer', fontSize: 12, fontWeight: 700,
              }}>
                ▶ Resume Promoting
              </button>
            )}
            <button onClick={() => setCompleteModal({ dealId: deal.id, date: todayStr() })} style={{
              padding: '8px 18px', background: 'rgba(59,130,246,0.1)', border: '1px solid rgba(59,130,246,0.22)',
              borderRadius: 8, color: '#3B82F6', cursor: 'pointer', fontSize: 12, fontWeight: 700,
              display: 'flex', alignItems: 'center', gap: 6,
            }}>
              ✓ Mark Complete
            </button>
          </div>
        )}
      </div>
    )
  }

  return (
    <div style={{ background: BG, minHeight: '100vh', fontFamily: 'inherit', color: '#fff' }}>

      {/* Header */}
      <div style={{ padding: '28px 32px 0', borderBottom: `1px solid ${BORDER}` }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 20 }}>
          <div>
            <h1 style={{ fontSize: 22, fontWeight: 700, margin: '0 0 4px' }}>Swap Deals</h1>
            <p style={{ color: MUTED, fontSize: 13, margin: 0 }}>
              {activeDeals.length} active &nbsp;·&nbsp;
              {stoppedDeals.length > 0 ? `${stoppedDeals.length} paused · ` : ''}
              {completedDeals.length} completed
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2 }}>
              <button
                onClick={() => load(true)}
                style={{ padding: '7px 14px', background: 'rgba(255,255,255,0.05)', border: `1px solid ${BORDER}`, borderRadius: 7, color: '#aaa', cursor: 'pointer', fontSize: 12, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
                Refresh
              </button>
              {lastRefreshed && (
                <span style={{ fontSize: 10, color: '#444' }}>Auto-refreshes every 30s</span>
              )}
            </div>
            {tab === 'deals' && (
              <button onClick={openAdd} style={{ padding: '10px 20px', background: ACCENT, color: '#000', border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8 }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                Add Deal
              </button>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div style={{ display: 'flex', gap: 0 }}>
            {([['daily', 'Daily Updates'], ['deals', 'Deal Log']] as const).map(([val, label]) => (
              <button key={val} onClick={() => setTab(val)} style={{
                padding: '10px 20px', background: 'none', border: 'none', cursor: 'pointer',
                fontSize: 13, fontWeight: tab === val ? 700 : 400,
                color: tab === val ? '#fff' : MUTED,
                borderBottom: tab === val ? `2px solid ${ACCENT}` : '2px solid transparent',
                marginBottom: -1, transition: 'all 0.15s',
              }}>
                {label}
                {val === 'daily' && pendingCount > 0 && (
                  <span style={{ marginLeft: 8, background: '#EF4444', color: '#fff', borderRadius: 10, padding: '1px 7px', fontSize: 10, fontWeight: 800 }}>{pendingCount}</span>
                )}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', paddingBottom: 10 }}>
            {modelsWithDeals.map(m => {
              const active = modelFilter === m
              return (
                <button key={m} onClick={() => setModelFilter(m)} style={{
                  padding: '5px 14px', borderRadius: 20, border: 'none', cursor: 'pointer',
                  fontSize: 12, fontWeight: active ? 700 : 400,
                  background: active ? ACCENT : CARD2,
                  color: active ? '#000' : MUTED,
                  transition: 'all 0.15s',
                }}>
                  {m}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* Daily Updates Tab */}
      {tab === 'daily' && (
        <div style={{ padding: '28px 32px' }}>
          <div style={{ display: 'flex', gap: 16, marginBottom: 28 }}>
            <StatChip value={updatedCount} label="Subs given updated today" color="#22C55E" icon="✓" />
            <StatChip value={pendingCount} label="Still need updating" color="#EF4444" icon="!" />
          </div>

          {loading ? (
            <div style={{ color: MUTED, textAlign: 'center', padding: '60px 0', fontSize: 14 }}>Loading...</div>
          ) : activeDeals.length === 0 ? (
            <div style={{ color: MUTED, textAlign: 'center', padding: '60px 0', fontSize: 14 }}>No active deals. Add one in Deal Log.</div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 16 }}>
              {activeDeals.map(deal => {
                const updated    = isUpdatedToday(deal.subs_updated_at)
                const agreed     = deal.agreed_gg ?? deal.subs_agreed_receive ?? 0
                const given      = deal.subs_delivered ?? 0
                const received   = deal.tracking_link
                  ? (trackingMap[deal.tracking_link] ?? deal.subs_received ?? 0)
                  : (deal.subs_received ?? 0)
                const discrepancy = given - received

                return (
                  <div key={deal.id} style={{
                    background: CARD,
                    border: `1px solid ${updated ? 'rgba(34,197,94,0.2)' : 'rgba(239,68,68,0.15)'}`,
                    borderRadius: 12, padding: '20px', position: 'relative', overflow: 'hidden',
                  }}>
                    <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: updated ? '#22C55E' : '#EF4444', borderRadius: '12px 12px 0 0' }} />

                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 4 }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 15, fontWeight: 700, color: '#fff' }}>
                          {deal.telegram_handle
                            ? (deal.telegram_handle.startsWith('@') ? deal.telegram_handle : `@${deal.telegram_handle}`)
                            : deal.partner_name}
                        </div>
                        <div style={{ fontSize: 12, color: ACCENT, fontWeight: 600, marginTop: 2 }}>{deal.model}</div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                        <button onClick={() => openEdit(deal)} title="Edit deal" style={{ background: 'rgba(255,255,255,0.06)', border: `1px solid ${BORDER}`, borderRadius: 6, padding: '5px 8px', cursor: 'pointer', color: '#888', display: 'flex', alignItems: 'center' }}>
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                        </button>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 5, background: updated ? 'rgba(34,197,94,0.08)' : 'rgba(239,68,68,0.08)', border: `1px solid ${updated ? 'rgba(34,197,94,0.25)' : 'rgba(239,68,68,0.25)'}`, borderRadius: 20, padding: '3px 10px' }}>
                          <div style={{ width: 5, height: 5, borderRadius: '50%', background: updated ? '#22C55E' : '#EF4444' }} />
                          <span style={{ fontSize: 10, fontWeight: 700, color: updated ? '#22C55E' : '#EF4444' }}>
                            {updated ? 'Updated today' : 'Not updated'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div style={{ fontSize: 11, color: MUTED, marginBottom: 16 }}>
                      {deal.subs_updated_at ? `Subs given last updated ${timeAgo(deal.subs_updated_at)}` : 'Subs given never updated'}
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14 }}>
                      <div style={{ background: CARD2, border: `1px solid ${BORDER}`, borderRadius: 8, padding: '12px 14px' }}>
                        <div style={{ fontSize: 10, color: MUTED, textTransform: 'uppercase', letterSpacing: '0.7px', fontWeight: 600, marginBottom: 6, display: 'flex', alignItems: 'center', gap: 5 }}>
                          Subs received
                          <span style={{ fontSize: 9, background: 'rgba(59,130,246,0.15)', color: '#3B82F6', borderRadius: 4, padding: '1px 5px' }}>auto</span>
                        </div>
                        <div style={{ fontSize: 22, fontWeight: 800, color: '#22C55E' }}>{received}</div>
                        {agreed > 0 && <div style={{ fontSize: 10, color: MUTED, marginTop: 2 }}>of {agreed} agreed</div>}
                      </div>

                      <div style={{ background: CARD2, border: `1px solid ${BORDER}`, borderRadius: 8, padding: '12px 14px' }}>
                        <div style={{ fontSize: 10, color: MUTED, textTransform: 'uppercase', letterSpacing: '0.7px', fontWeight: 600, marginBottom: 6 }}>Subs given</div>
                        <input
                          type="number" min={0}
                          value={givenInputs[deal.id] ?? '0'}
                          onChange={e => setGivenInputs(p => ({ ...p, [deal.id]: e.target.value }))}
                          style={{ width: '100%', background: 'transparent', border: 'none', color: '#fff', fontSize: 22, fontWeight: 800, outline: 'none', padding: 0, boxSizing: 'border-box' }}
                        />
                        {agreed > 0 && <div style={{ fontSize: 10, color: MUTED, marginTop: 2 }}>of {agreed} agreed</div>}
                      </div>
                    </div>

                    <DiscrepancyBanner given={given} received={received} />

                    <button onClick={() => saveGiven(deal)} disabled={savingId === deal.id || savedId === deal.id} style={{
                      width: '100%', marginTop: 12, padding: '10px',
                      background: savedId === deal.id ? '#22C55E' : savingId === deal.id ? '#1a1a1a' : ACCENT,
                      color: savedId === deal.id ? '#fff' : savingId === deal.id ? MUTED : '#000',
                      border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 700,
                      cursor: savingId === deal.id ? 'not-allowed' : 'pointer', transition: 'all 0.15s',
                    }}>
                      {savingId === deal.id ? 'Saving...' : savedId === deal.id ? '✓ Saved!' : 'Save Subs Given'}
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* Deal Log Tab */}
      {tab === 'deals' && (
        <div style={{ padding: '24px 32px' }}>
          {loading ? (
            <div style={{ color: MUTED, textAlign: 'center', padding: '60px 0', fontSize: 14 }}>Loading...</div>
          ) : deals.length === 0 ? (
            <div style={{ color: MUTED, textAlign: 'center', padding: '60px 0', fontSize: 14 }}>No deals yet. Click "Add Deal" to get started.</div>
          ) : (
            <>
              {activeDeals.length > 0 && (
                <div style={{ marginBottom: 40 }}>
                  <SectionLabel color="#22C55E" label="Active" count={activeDeals.length} icon="🟢" />
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(480px, 1fr))', gap: 16 }}>
                    {activeDeals.map(d => renderDealCard(d, false))}
                  </div>
                </div>
              )}
              {stoppedDeals.length > 0 && (
                <div style={{ marginBottom: 40 }}>
                  <SectionLabel color="#EAB308" label="Paused" count={stoppedDeals.length} icon="⏸" />
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(480px, 1fr))', gap: 16 }}>
                    {stoppedDeals.map(d => renderDealCard(d, false))}
                  </div>
                </div>
              )}
              {completedDeals.length > 0 && (
                <div>
                  <SectionLabel color="#3B82F6" label="Completed" count={completedDeals.length} icon="✓" />
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(480px, 1fr))', gap: 16 }}>
                    {completedDeals.map(d => renderDealCard(d, false))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Add/Edit Panel */}
      {panelOpen && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex' }}>
          <div style={{ flex: 1, background: 'rgba(0,0,0,0.6)' }} onClick={() => setPanelOpen(false)} />
          <div style={{ width: 520, background: '#0d0d0d', borderLeft: `1px solid ${BORDER}`, height: '100%', overflowY: 'auto', padding: '28px' }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 24 }}>
              <div>
                <h2 style={{ fontSize: 17, fontWeight: 700, margin: '0 0 4px' }}>
                  {editTarget ? 'Edit Deal' : 'Add New Deal'}
                </h2>
                {editTarget && (
                  <div style={{ fontSize: 12, color: MUTED }}>
                    {editTarget.telegram_handle || editTarget.partner_name} &nbsp;·&nbsp; {editTarget.model}
                  </div>
                )}
              </div>
              <button onClick={() => setPanelOpen(false)} style={{ background: 'none', border: 'none', color: MUTED, cursor: 'pointer', fontSize: 18, marginTop: 2 }}>✕</button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <label style={labelStyle}>Our Model</label>
                <select value={form.model} onChange={f('model')} style={inputStyle}>
                  {MODELS.map(m => <option key={m}>{m}</option>)}
                </select>
              </div>
              <div>
                <label style={labelStyle}>Telegram Handle *</label>
                <input value={form.telegram_handle} onChange={f('telegram_handle')} placeholder="@username" style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>OnlyFans Username</label>
                <input value={form.onlyfans_username} onChange={f('onlyfans_username')} placeholder="their_of_username" style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>Agreed GG (subs each side)</label>
                <input type="number" value={form.agreed_gg} onChange={f('agreed_gg')} placeholder="e.g. 100" style={inputStyle} />
              </div>

              <div style={{ borderTop: `1px solid ${BORDER}`, paddingTop: 16 }}>
                <div style={{ fontSize: 11, color: ORANGE, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
                  ⚡ Daily Use Assets
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div>
                    <label style={labelStyle}>Tracking Link</label>
                    <input value={form.tracking_link} onChange={f('tracking_link')} placeholder="https://onlyfans.com/..." style={inputStyle} />
                    <div style={{ fontSize: 11, color: MUTED, marginTop: 4 }}>Subs received auto-updates from daily CSV imports</div>
                  </div>
                  <div>
                    <label style={labelStyle}>Promo Content URL 1</label>
                    <input value={form.content_url} onChange={f('content_url')} placeholder="Link to promo image or video" style={inputStyle} />
                  </div>
                  <div>
                    <label style={labelStyle}>Promo Content URL 2</label>
                    <input value={form.content_url_2} onChange={f('content_url_2')} placeholder="Second promo image (optional)" style={inputStyle} />
                  </div>
                  <div>
                    <label style={labelStyle}>Caption</label>
                    <textarea value={form.caption} onChange={f('caption')} placeholder="Post caption..." rows={4} style={{ ...inputStyle, resize: 'vertical' }} />
                  </div>
                </div>
              </div>

              <div style={{ borderTop: `1px solid ${BORDER}`, paddingTop: 16, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label style={labelStyle}>Start Date</label>
                  <input type="date" value={form.start_date} onChange={f('start_date')} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>End Date</label>
                  <input type="date" value={form.end_date} onChange={f('end_date')} style={inputStyle} />
                  <div style={{ fontSize: 10, color: MUTED, marginTop: 4 }}>Setting this marks deal complete</div>
                </div>
              </div>

              <button onClick={save} disabled={saving || !form.telegram_handle} style={{
                width: '100%', padding: '13px',
                background: saving || !form.telegram_handle ? '#222' : ACCENT,
                color: saving || !form.telegram_handle ? MUTED : '#000',
                border: 'none', borderRadius: 8, fontSize: 14, fontWeight: 700,
                cursor: saving || !form.telegram_handle ? 'not-allowed' : 'pointer',
                marginTop: 8, transition: 'all 0.15s',
              }}>
                {saving ? 'Saving...' : editTarget ? 'Save Changes' : 'Add Deal'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Stop Promoting Modal */}
      {stopModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 200, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 20px' }}>
          <div style={{ background: '#111', border: `1px solid ${BORDER}`, borderRadius: 14, padding: '28px 32px', maxWidth: 440, width: '100%' }}>
            <h3 style={{ margin: '0 0 6px', fontSize: 17, fontWeight: 700 }}>Stop Promoting?</h3>
            <p style={{ color: MUTED, fontSize: 13, margin: '0 0 20px' }}>Enter a reason so you can reference it later. This deal will move to "Paused" and can be resumed.</p>
            <textarea
              autoFocus
              placeholder="e.g. Partner stopped responding, deal fulfilled on our side, etc."
              value={stopModal.reason}
              onChange={e => setStopModal(p => p ? { ...p, reason: e.target.value } : null)}
              rows={3}
              style={{ width: '100%', background: CARD2, border: `1px solid ${BORDER}`, borderRadius: 8, padding: '10px 12px', color: '#fff', fontSize: 13, outline: 'none', resize: 'vertical', boxSizing: 'border-box', marginBottom: 20 }}
            />
            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={() => setStopModal(null)} style={{ flex: 1, padding: '11px', background: 'transparent', border: `1px solid ${BORDER}`, borderRadius: 8, color: '#aaa', cursor: 'pointer', fontSize: 13 }}>Cancel</button>
              <button
                onClick={stopPromoting}
                disabled={!!stoppingId || !stopModal.reason.trim()}
                style={{
                  flex: 1, padding: '11px', background: stoppingId || !stopModal.reason.trim() ? '#222' : 'rgba(234,179,8,0.15)',
                  border: '1px solid rgba(234,179,8,0.3)', borderRadius: 8,
                  color: stoppingId || !stopModal.reason.trim() ? MUTED : '#EAB308',
                  cursor: stoppingId || !stopModal.reason.trim() ? 'not-allowed' : 'pointer',
                  fontSize: 13, fontWeight: 700, transition: 'all 0.15s',
                }}
              >
                {stoppingId ? 'Saving...' : '⏸ Stop Promoting'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mark Complete Confirm */}
      {completeModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 200, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 20px' }}>
          <div style={{ background: '#111', border: `1px solid ${BORDER}`, borderRadius: 14, padding: '28px 32px', maxWidth: 400, width: '100%' }}>
            <h3 style={{ margin: '0 0 6px', fontSize: 17, fontWeight: 700 }}>Mark deal as complete?</h3>
            <p style={{ color: MUTED, fontSize: 13, margin: '0 0 20px' }}>Both parties have fulfilled their side. Defaults to today — change if the deal actually ended on a different date.</p>
            <div style={{ marginBottom: 20 }}>
              <label style={{ display: 'block', fontSize: 11, color: MUTED, textTransform: 'uppercase', letterSpacing: '0.8px', fontWeight: 600, marginBottom: 6 }}>
                End Date
              </label>
              <input
                type="date"
                value={completeModal.date}
                onChange={e => setCompleteModal(p => p ? { ...p, date: e.target.value } : null)}
                style={{ width: '100%', background: CARD2, border: `1px solid ${BORDER}`, borderRadius: 8, padding: '10px 12px', color: '#fff', fontSize: 13, outline: 'none', boxSizing: 'border-box' }}
              />
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={() => setCompleteModal(null)} style={{ flex: 1, padding: '11px', background: 'transparent', border: `1px solid ${BORDER}`, borderRadius: 8, color: '#aaa', cursor: 'pointer', fontSize: 13 }}>Cancel</button>
              <button
                onClick={markComplete}
                disabled={!completeModal.date}
                style={{ flex: 1, padding: '11px', background: completeModal.date ? 'rgba(59,130,246,0.12)' : '#1a1a1a', border: '1px solid rgba(59,130,246,0.3)', borderRadius: 8, color: completeModal.date ? '#3B82F6' : MUTED, cursor: completeModal.date ? 'pointer' : 'not-allowed', fontSize: 13, fontWeight: 700 }}
              >
                ✓ Mark Complete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm */}
      {deleteId && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 200, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ background: '#111', border: `1px solid ${BORDER}`, borderRadius: 12, padding: '28px 32px', maxWidth: 380, width: '90%' }}>
            <h3 style={{ margin: '0 0 10px', fontSize: 16, fontWeight: 700 }}>Delete this deal?</h3>
            <p style={{ color: MUTED, fontSize: 13, margin: '0 0 24px' }}>This cannot be undone.</p>
            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={() => setDeleteId(null)} style={{ flex: 1, padding: '10px', background: 'transparent', border: `1px solid ${BORDER}`, borderRadius: 8, color: '#aaa', cursor: 'pointer', fontSize: 13 }}>Cancel</button>
              <button onClick={confirmDelete} style={{ flex: 1, padding: '10px', background: '#EF4444', border: 'none', borderRadius: 8, color: '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 700 }}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// Sub-components

function DailyBlock({ label, badge, children }: { label: string; badge: string; children: React.ReactNode }) {
  return (
    <div style={{ background: 'rgba(255,107,0,0.04)', border: '1px solid rgba(255,107,0,0.18)', borderRadius: 10, padding: '13px 15px' }}>
      <div style={{ fontSize: 10, color: ORANGE, textTransform: 'uppercase', letterSpacing: '0.8px', fontWeight: 700, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
        {label}
        <span style={{ fontSize: 9, background: 'rgba(255,107,0,0.1)', color: ORANGE, borderRadius: 4, padding: '1px 6px', fontWeight: 600, letterSpacing: '0.5px' }}>{badge}</span>
      </div>
      {children}
    </div>
  )
}

function CopyBtn({ ck, id, text, onCopy, label = 'Copy' }: { ck: string | null; id: string; text: string; onCopy: (k: string, t: string) => void; label?: string }) {
  const copied = ck === id
  return (
    <button onClick={() => onCopy(id, text)} style={{
      flexShrink: 0, padding: '6px 14px',
      background: copied ? 'rgba(34,197,94,0.12)' : 'rgba(255,107,0,0.1)',
      border: `1px solid ${copied ? 'rgba(34,197,94,0.25)' : 'rgba(255,107,0,0.22)'}`,
      borderRadius: 7, color: copied ? '#22C55E' : ORANGE,
      cursor: 'pointer', fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap',
      transition: 'all 0.15s',
    }}>
      {copied ? '✓ Copied' : label}
    </button>
  )
}

function ContentThumb({ url, label }: { url: string; label: string }) {
  const isImage = /\.(jpg|jpeg|png|gif|webp)(\?|$)/i.test(url)
  return (
    <div style={{ position: 'relative' }}>
      <a href={url} target="_blank" rel="noopener noreferrer">
        {isImage ? (
          <img src={url} alt={label} style={{ width: 120, height: 90, objectFit: 'cover', borderRadius: 8, border: '1px solid #1e1e1e', display: 'block' }} />
        ) : (
          <div style={{ width: 120, height: 90, background: '#161616', border: '1px solid #1e1e1e', borderRadius: 8, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
            <span style={{ fontSize: 22 }}>📁</span>
            <span style={{ fontSize: 10, color: '#555' }}>{label}</span>
          </div>
        )}
      </a>
      <a href={url} download target="_blank" rel="noopener noreferrer" style={{ position: 'absolute', bottom: 4, right: 4, background: 'rgba(0,0,0,0.75)', borderRadius: 4, padding: '3px 7px', fontSize: 9, color: '#fff', textDecoration: 'none', fontWeight: 700 }}>
        DL
      </a>
    </div>
  )
}

function EmptyHint({ label, onAdd }: { label: string; onAdd: () => void }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <span style={{ fontSize: 12, color: '#444', fontStyle: 'italic' }}>{label}</span>
      <button onClick={onAdd} style={{ fontSize: 11, color: ORANGE, background: 'none', border: 'none', cursor: 'pointer', textDecoration: 'underline', padding: 0 }}>Add</button>
    </div>
  )
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div style={{ fontSize: 10, color: MUTED, textTransform: 'uppercase', letterSpacing: '0.7px', fontWeight: 700, marginBottom: 4 }}>{label}</div>
      <div style={{ fontSize: 13, color: '#ddd', fontWeight: 500, lineHeight: 1.4 }}>{value}</div>
    </div>
  )
}

function StatChip({ value, label, color, icon }: { value: number; label: string; color: string; icon: string }) {
  return (
    <div style={{ background: `rgba(${hexRgb(color)},0.08)`, border: `1px solid rgba(${hexRgb(color)},0.2)`, borderRadius: 10, padding: '12px 20px', display: 'flex', alignItems: 'center', gap: 12 }}>
      <div style={{ width: 28, height: 28, borderRadius: '50%', background: `rgba(${hexRgb(color)},0.15)`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 800, color }}>
        {icon}
      </div>
      <div>
        <div style={{ fontSize: 22, fontWeight: 800, color, lineHeight: 1 }}>{value}</div>
        <div style={{ fontSize: 11, color, opacity: 0.7, marginTop: 2 }}>{label}</div>
      </div>
    </div>
  )
}

function DiscrepancyBanner({ given, received }: { given: number; received: number }) {
  const BORDER = '#1e1e1e'
  const diff   = given - received

  if (given === 0 && received === 0) {
    return (
      <div style={{ background: '#111', border: `1px solid ${BORDER}`, borderRadius: 8, padding: '10px 14px' }}>
        <span style={{ fontSize: 12, color: '#555' }}>No data yet</span>
      </div>
    )
  }

  const balanced  = diff === 0
  const theyOweUs = diff > 0
  const color     = balanced ? '#22C55E' : theyOweUs ? '#EF4444' : '#EAB308'
  const label     = balanced ? 'Balanced — even trade' : theyOweUs ? `They owe us ${diff} subs` : `We owe them ${Math.abs(diff)} subs`

  return (
    <div style={{ background: `rgba(${hexRgb(color)},0.06)`, border: `1px solid rgba(${hexRgb(color)},0.2)`, borderRadius: 8, padding: '10px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{ width: 6, height: 6, borderRadius: '50%', background: color, flexShrink: 0 }} />
        <span style={{ fontSize: 12, color, fontWeight: 600 }}>{label}</span>
      </div>
      <span style={{ fontSize: 16, fontWeight: 800, color }}>{balanced ? '=' : theyOweUs ? `+${diff}` : `${diff}`}</span>
    </div>
  )
}

function SectionLabel({ color, label, count, icon }: { color: string; label: string; count: number; icon: string }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16,
      padding: '10px 16px',
      background: `rgba(${hexRgb(color)},0.06)`,
      border: `1px solid rgba(${hexRgb(color)},0.18)`,
      borderLeft: `3px solid ${color}`,
      borderRadius: 8,
    }}>
      <span style={{ fontSize: 14 }}>{icon}</span>
      <span style={{ fontSize: 13, color, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.8px' }}>{label}</span>
      <span style={{ fontSize: 11, background: `rgba(${hexRgb(color)},0.15)`, color, borderRadius: 20, padding: '2px 10px', fontWeight: 700 }}>{count}</span>
    </div>
  )
}

function hexRgb(hex: string): string {
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  return `${r},${g},${b}`
}
