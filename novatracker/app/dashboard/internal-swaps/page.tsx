'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { useRefreshKey } from '@/contexts/RefreshContext'

// ── Constants ─────────────────────────────────────────────────────────────────
const ORANGE  = '#FF6B00'
const GREEN   = '#22C55E'
const PURPLE  = '#A855F7'
const BLUE    = '#3B82F6'
const BG_PAGE = '#0d0d0d'
const BG_CARD = '#111111'
const BORDER  = '#1a1a1a'

const MODELS = [
  'Sabrina', 'Emily', 'Julia', 'Lily', 'Luna',
  'Mia', 'Olivia', 'Rosa', 'Yasmin', 'Rina', 'Yasmin Shami', 'Madison',
  'Rose', 'Ami', 'Amira', 'Rosie',
]

const SLOTS = [
  { index: 0, label: 'Pinned Post',  emoji: '📌', color: PURPLE },
  { index: 1, label: 'Mass DM 1',    emoji: '💬', color: BLUE   },
  { index: 2, label: 'Mass DM 2',    emoji: '💬', color: BLUE   },
  { index: 3, label: 'Mass DM 3',    emoji: '💬', color: BLUE   },
  { index: 4, label: 'Story Post 1', emoji: '📸', color: ORANGE },
  { index: 5, label: 'Story Post 2', emoji: '📸', color: ORANGE },
  { index: 6, label: 'Story Post 3', emoji: '📸', color: ORANGE },
  { index: 7, label: 'Story Post 4', emoji: '📸', color: ORANGE },
]

// Maps slot index → caption type
const SLOT_CAPTION_TYPE: Record<number, CaptionType> = {
  0: 'pinned',
  1: 'mass_dm',
  2: 'mass_dm',
  3: 'mass_dm',
  4: 'story',
  5: 'story',
  6: 'story',
  7: 'story',
}

const CAPTION_TYPES: { key: CaptionType; label: string; emoji: string; color: string; desc: string }[] = [
  { key: 'story',   label: 'Story Caption',       emoji: '📸', color: ORANGE,  desc: 'Short & sweet — used for Story Post promos' },
  { key: 'pinned',  label: 'Pinned Post Caption',  emoji: '📌', color: PURPLE,  desc: 'Used when pinning a post to the top of the feed' },
  { key: 'mass_dm', label: 'Mass Message Caption', emoji: '💬', color: BLUE,    desc: 'Used for Mass DM promotions' },
]

const ROTATION: number[][] = [
  [0, 1, 2, 3, 4, 5, 6, 7],
  [1, 2, 3, 4, 5, 6, 7, 0],
  [2, 3, 4, 5, 6, 7, 0, 1],
  [3, 4, 5, 6, 7, 0, 1, 2],
  [4, 5, 6, 7, 0, 1, 2, 3],
  [5, 6, 7, 0, 1, 2, 3, 4],
  [6, 7, 0, 1, 2, 3, 4, 5],
  [7, 0, 1, 2, 3, 4, 5, 6],
  [3, 5, 7, 1, 6, 2, 0, 4],
]

const CYCLE_EPOCH = new Date('2024-01-01T00:00:00').getTime()

function getCycleDay(date: Date): number {
  const localMidnight = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
  const days = Math.floor((localMidnight - CYCLE_EPOCH) / 86400000)
  return ((days % 9) + 9) % 9
}

function getPromotedModel(accountIdx: number, slotIdx: number, cycleDay: number): string {
  const others = MODELS.filter((_, i) => i !== accountIdx)
  return others[ROTATION[cycleDay][slotIdx]]
}

function toDateStr(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function getTodayPromoSlot(): number {
  return Math.floor(Date.now() / 86400000) % 5
}

// ── Types ─────────────────────────────────────────────────────────────────────
type CaptionType = 'story' | 'pinned' | 'mass_dm'
type CaptionMap  = Record<string, Record<CaptionType, string>> // model → type → text

interface Completion {
  date: string
  account_model: string
  slot_index: number
  promo_link: string
  done: boolean
}
type CompMap = Record<string, Completion>

interface PromoImage {
  id: string
  model_id: string
  storage_path: string
  file_name: string
  slot_index: number
  url: string
}
type PromoMap = Record<string, PromoImage[]>

interface ModelLink {
  promoted_model: string
  on_account: string
  tracking_link: string
  label: string
}
type LinkMap = Record<string, ModelLink>

const DAY_NAMES    = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday']
const MONTH_NAMES  = ['January','February','March','April','May','June','July','August','September','October','November','December']
const SLOT_LABELS  = ['Image 1','Image 2','Image 3','Image 4','Image 5']
const DAYS_OF_WEEK = ['Monday','Tuesday','Wednesday','Thursday','Friday']

async function downloadImage(url: string, fileName: string) {
  try {
    const res = await fetch(url); const blob = await res.blob()
    const obj = URL.createObjectURL(blob)
    const a = document.createElement('a'); a.href = obj; a.download = fileName
    document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(obj)
  } catch { window.open(url, '_blank') }
}

// ── Page ─────────────────────────────────────────────────────────────────────
export default function InternalSwapsPage() {
  const today    = new Date()
  const todayStr = toDateStr(today)
  const cycleDay = getCycleDay(today)

  const [section, setSection]         = useState<'promo' | 'links' | 'captions' | 'groups'>('groups')
  const [completions, setCompletions]   = useState<CompMap>({})
  const [photos, setPhotos]             = useState<Record<string, string | null>>({})
  const [promoImages, setPromoImages]   = useState<PromoMap>({})
  const [modelLinks, setModelLinks]     = useState<LinkMap>({})
  const [captions, setCaptions]         = useState<CaptionMap>({})
  const [loading, setLoading]           = useState(true)
  const [apiError, setApiError]       = useState<string | null>(null)
  const saveTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({})

  const loadData = useCallback(() => {
    setLoading(true)
    Promise.all([
      fetch(`/api/internal-swaps?date=${todayStr}`)
        .then(r => r.ok ? r.json() : Promise.reject(r))
        .then(j => {
          const map: CompMap = {}
          for (const c of (j.completions ?? [])) map[`${c.account_model}_${c.slot_index}`] = c
          setCompletions(map)
        })
        .catch(() => setApiError('Could not load today\'s data.')),

      fetch('/api/models')
        .then(r => r.ok ? r.json() : { models: [] })
        .then(j => {
          const map: Record<string, string | null> = {}
          for (const m of (j.models ?? [])) map[m.name] = m.photo_url ?? null
          setPhotos(map)
        })
        .catch(() => {}),

      Promise.all(
        MODELS.map(name =>
          fetch(`/api/promo-images?model_id=${encodeURIComponent(name)}`)
            .then(r => r.ok ? r.json() : [])
            .then((imgs: PromoImage[]) => ({ name, imgs }))
            .catch(() => ({ name, imgs: [] }))
        )
      ).then(results => {
        const map: PromoMap = {}
        for (const { name, imgs } of results) map[name] = imgs
        setPromoImages(map)
      }),

      fetch('/api/model-links')
        .then(r => r.ok ? r.json() : [])
        .then((rows: ModelLink[]) => {
          const map: LinkMap = {}
          for (const row of rows) map[`${row.promoted_model}__${row.on_account}`] = row
          setModelLinks(map)
        })
        .catch(() => {}),

      fetch('/api/model-captions')
        .then(r => r.ok ? r.json() : [])
        .then((rows: { model: string; caption_type: CaptionType; caption_text: string }[]) => {
          const map: CaptionMap = {} as CaptionMap
          for (const row of rows) {
            if (!map[row.model]) map[row.model] = { story: '', pinned: '', mass_dm: '' }
            map[row.model][row.caption_type] = row.caption_text ?? ''
          }
          setCaptions(map)
        })
        .catch(() => {}),

    ]).finally(() => setLoading(false))
  }, [todayStr])

  const refreshKey = useRefreshKey()
  useEffect(() => { loadData() }, [loadData, refreshKey])

  const save = useCallback((accountModel: string, slotIndex: number, patch: Partial<Completion>, immediate = false) => {
    const key = `${accountModel}_${slotIndex}`
    setCompletions(prev => {
      const current = prev[key] ?? { date: todayStr, account_model: accountModel, slot_index: slotIndex, promo_link: '', done: false }
      return { ...prev, [key]: { ...current, ...patch } }
    })
    clearTimeout(saveTimers.current[key])
    const delay = immediate ? 0 : 700
    saveTimers.current[key] = setTimeout(() => {
      setCompletions(snap => {
        const row = snap[key]; if (!row) return snap
        fetch('/api/internal-swaps', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(row), keepalive: true })
        return snap
      })
    }, delay)
  }, [todayStr])

  function updateCaption(model: string, type: CaptionType, text: string) {
    setCaptions(prev => ({
      ...prev,
      [model]: { ...(prev[model] ?? { story: '', pinned: '', mass_dm: '' }), [type]: text },
    }))
  }

  function updatePromoImages(modelName: string, imgs: PromoImage[]) {
    setPromoImages(prev => ({ ...prev, [modelName]: imgs }))
  }

  function updateModelLink(link: ModelLink) {
    const key = `${link.promoted_model}__${link.on_account}`
    setModelLinks(prev => ({ ...prev, [key]: link }))
  }

  const totalSlots = MODELS.length * SLOTS.length
  const doneCount  = Object.values(completions).filter(c => c.done).length
  const pct        = totalSlots > 0 ? Math.round((doneCount / totalSlots) * 100) : 0
  const dateLabel  = `${DAY_NAMES[today.getDay()]}, ${today.getDate()} ${MONTH_NAMES[today.getMonth()]} ${today.getFullYear()}`
  const todaySlot  = getTodayPromoSlot()
  const totalLinks  = MODELS.length * (MODELS.length - 1)
  const linksCount  = Object.values(modelLinks).filter(l => l.tracking_link).length

  // Caption fill count
  const captionsFilled = MODELS.reduce((n, m) => {
    const mc = captions[m]
    return n + (mc?.story ? 1 : 0) + (mc?.pinned ? 1 : 0) + (mc?.mass_dm ? 1 : 0)
  }, 0)
  const captionsTotal = MODELS.length * 3

  const tabBtn = (active: boolean): React.CSSProperties => ({
    padding: '8px 20px', borderRadius: 8, border: 'none', cursor: 'pointer',
    fontSize: 13, fontWeight: 700, transition: 'all 0.15s',
    background: active ? ORANGE : 'transparent',
    color: active ? '#fff' : '#666',
  })

  return (
    <div style={{ background: BG_PAGE, minHeight: '100vh', padding: '32px 28px', color: '#fff' }}>

      {/* ── Page Header ── */}
      <div style={{
        background: BG_CARD, border: `1.5px solid ${ORANGE}`, borderRadius: 14,
        padding: '20px 24px', marginBottom: 16,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{
            width: 44, height: 44, borderRadius: 10, flexShrink: 0,
            background: 'rgba(255,107,0,0.15)', border: '1px solid rgba(255,107,0,0.3)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={ORANGE} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M7 16V4m0 0L3 8m4-4l4 4"/><path d="M17 8v12m0 0l4-4m-4 4l-4-4"/>
            </svg>
          </div>
          <div>
            <h1 style={{ color: '#fff', fontSize: 22, fontWeight: 800, margin: 0, letterSpacing: -0.5 }}>Internal Swaps</h1>
            <p style={{ color: '#888', fontSize: 13, margin: '2px 0 0' }}>{dateLabel}</p>
          </div>
        </div>
        <div style={{
          background: 'rgba(255,107,0,0.12)', border: '1px solid rgba(255,107,0,0.3)',
          borderRadius: 12, padding: '10px 20px', textAlign: 'center', flexShrink: 0,
        }}>
          <div style={{ color: ORANGE, fontSize: 28, fontWeight: 800, lineHeight: 1 }}>{cycleDay + 1}</div>
          <div style={{ color: '#666', fontSize: 11, marginTop: 3, textTransform: 'uppercase', letterSpacing: 0.8 }}>of 9 day cycle</div>
        </div>
      </div>

      {/* ── Section Tabs ── */}
      <div style={{
        display: 'flex', gap: 4, padding: 4,
        background: '#111', border: `1px solid ${BORDER}`, borderRadius: 12,
        width: 'fit-content', marginBottom: 20, flexWrap: 'wrap',
      }}>
        <button style={tabBtn(section === 'promo')} onClick={() => setSection('promo')}>
          🖼️ Promo Images
          {MODELS.some(m => (promoImages[m] ?? []).length < 5) && (
            <span style={{ display: 'inline-block', width: 7, height: 7, borderRadius: '50%', background: '#F59E0B', marginLeft: 6, verticalAlign: 'middle' }} />
          )}
        </button>
        <button style={tabBtn(section === 'links')} onClick={() => setSection('links')}>
          🔗 Tracking Links
          <span style={{
            marginLeft: 8, padding: '1px 7px', borderRadius: 999, fontSize: 10, fontWeight: 800,
            background: linksCount === totalLinks ? 'rgba(34,197,94,0.2)' : 'rgba(255,107,0,0.2)',
            color: linksCount === totalLinks ? GREEN : ORANGE,
          }}>
            {linksCount}/{totalLinks}
          </span>
        </button>
        <button style={tabBtn(section === 'captions')} onClick={() => setSection('captions')}>
          ✍️ Captions
          <span style={{
            marginLeft: 8, padding: '1px 7px', borderRadius: 999, fontSize: 10, fontWeight: 800,
            background: captionsFilled === captionsTotal ? 'rgba(34,197,94,0.2)' : 'rgba(168,85,247,0.2)',
            color: captionsFilled === captionsTotal ? GREEN : PURPLE,
          }}>
            {captionsFilled}/{captionsTotal}
          </span>
        </button>
        <button style={tabBtn(section === 'groups')} onClick={() => setSection('groups')}>👥 Swap Groups</button>
        <a href="/dashboard/swap-performance" style={{ ...tabBtn(false), textDecoration: 'none' }}>
          📊 Performance ↗
        </a>
      </div>

      {/* ══════ PROMO IMAGES ══════ */}
      {section === 'promo' && (
        <PromoImagesSection promoImages={promoImages} todaySlot={todaySlot} onUpdate={updatePromoImages} />
      )}

      {/* ══════ TRACKING LINKS ══════ */}
      {section === 'links' && (
        <TrackingLinksSection modelLinks={modelLinks} photos={photos} onUpdate={updateModelLink} />
      )}

      {/* ══════ CAPTIONS ══════ */}
      {section === 'captions' && (
        <CaptionsSection captions={captions} photos={photos} onUpdate={updateCaption} />
      )}

      {/* ══════ SWAP GROUPS ══════ */}
      {section === 'groups' && (
        <SwapGroupsSection />
      )}

      {/* ══════ PERFORMANCE ══════ */}
    </div>
  )
}

// ── Model Avatar ──────────────────────────────────────────────────────────────
function ModelAvatar({ name, photoUrl, size = 32 }: { name: string; photoUrl: string | null | undefined; size?: number }) {
  return (
    <div style={{
      width: size, height: size, borderRadius: '50%', flexShrink: 0, overflow: 'hidden',
      background: 'rgba(255,107,0,0.15)', border: '1.5px solid rgba(255,107,0,0.25)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    }}>
      {photoUrl
        ? <img src={photoUrl} alt={name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        : <span style={{ fontSize: size * 0.36, fontWeight: 800, color: ORANGE }}>{name[0]}</span>
      }
    </div>
  )
}

// ── Account Table ─────────────────────────────────────────────────────────────
function AccountTable({
  model, accountIdx, cycleDay, completions, accountDone, accountComplete,
  photos, promoImages, modelLinks, captions, todaySlot, onSave,
}: {
  model: string; accountIdx: number; cycleDay: number
  completions: CompMap; accountDone: number; accountComplete: boolean
  photos: Record<string, string | null>
  promoImages: PromoMap; modelLinks: LinkMap; captions: CaptionMap; todaySlot: number
  onSave: (accountModel: string, slotIndex: number, patch: Partial<Completion>, immediate?: boolean) => void
}) {
  const [linkDrafts, setLinkDrafts] = useState<Record<number, string>>({})
  const [copiedSlot, setCopiedSlot] = useState<number | null>(null)

  useEffect(() => {
    const drafts: Record<number, string> = {}
    for (const slot of SLOTS) {
      const comp       = completions[`${model}_${slot.index}`]
      const promoted   = getPromotedModel(MODELS.indexOf(model), slot.index, cycleDay)
      const storedLink = modelLinks[`${promoted}__${model}`]?.tracking_link ?? ''
      drafts[slot.index] = comp?.promo_link || storedLink
    }
    setLinkDrafts(drafts)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model, modelLinks])

  function copyCaption(slotIndex: number, promotedModel: string) {
    const captType = SLOT_CAPTION_TYPE[slotIndex]
    const text = captions[promotedModel]?.[captType] ?? ''
    if (!text) return
    navigator.clipboard.writeText(text).then(() => {
      setCopiedSlot(slotIndex)
      setTimeout(() => setCopiedSlot(s => s === slotIndex ? null : s), 2000)
    }).catch(() => {})
  }

  const thStyle: React.CSSProperties = {
    padding: '9px 16px', fontSize: 10, fontWeight: 700, color: '#555',
    textTransform: 'uppercase', letterSpacing: 0.8, textAlign: 'left',
    borderBottom: '1px solid #1e1e1e', whiteSpace: 'nowrap',
  }

  return (
    <div style={{
      background: BG_CARD,
      border: `1px solid ${accountComplete ? 'rgba(34,197,94,0.3)' : BORDER}`,
      borderRadius: 12, overflow: 'hidden', transition: 'border-color 0.3s',
    }}>
      <div style={{ padding: '14px 20px', borderBottom: `1px solid ${BORDER}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <ModelAvatar name={model} photoUrl={photos[model]} size={36} />
          <span style={{ color: '#fff', fontSize: 15, fontWeight: 700 }}>{model}&apos;s Account</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ color: '#555', fontSize: 12 }}>{accountDone} / {SLOTS.length}</span>
          {accountComplete && (
            <span style={{ background: 'rgba(34,197,94,0.15)', border: '1px solid rgba(34,197,94,0.3)', borderRadius: 999, padding: '3px 10px', color: GREEN, fontSize: 11, fontWeight: 700 }}>✓ Complete</span>
          )}
        </div>
      </div>

      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr style={{ background: '#0d0d0d' }}>
            <th style={{ ...thStyle, width: 140 }}>Channel</th>
            <th style={{ ...thStyle, width: 130 }}>Promoting</th>
            <th style={{ ...thStyle, width: 80, textAlign: 'center' }}>Today&apos;s Promo</th>
            <th style={thStyle}>Promo Content Link</th>
            <th style={{ ...thStyle, width: 80, textAlign: 'center' }}>Caption</th>
            <th style={{ ...thStyle, width: 72, textAlign: 'center' }}>Done</th>
          </tr>
        </thead>
        <tbody>
          {SLOTS.map((slot, si) => {
            const accountIdx = MODELS.indexOf(model)
            const promoted   = getPromotedModel(accountIdx, slot.index, cycleDay)
            const comp       = completions[`${model}_${slot.index}`]
            const isDone     = comp?.done ?? false
            const isLast     = si === SLOTS.length - 1

            const promotedImgs = promoImages[promoted] ?? []
            const todayImg     = promotedImgs.find(img => img.slot_index === todaySlot)

            const storedLink   = modelLinks[`${promoted}__${model}`]?.tracking_link ?? ''
            const isAutoFilled = !comp?.promo_link && !!storedLink && linkDrafts[slot.index] === storedLink

            // Caption availability for this slot
            const captType    = SLOT_CAPTION_TYPE[slot.index]
            const captionText = captions[promoted]?.[captType] ?? ''
            const hasCap      = !!captionText
            const isCopied    = copiedSlot === slot.index

            return (
              <tr key={slot.index} style={{
                background: isDone ? 'rgba(34,197,94,0.05)' : 'transparent',
                borderBottom: isLast ? 'none' : '1px solid #161616',
                transition: 'background 0.2s',
              }}>
                {/* Channel */}
                <td style={{ padding: '10px 16px', whiteSpace: 'nowrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ display: 'inline-block', width: 6, height: 6, borderRadius: '50%', background: slot.color, flexShrink: 0 }} />
                    <span style={{ color: isDone ? '#3a3a3a' : '#ccc', fontSize: 13 }}>{slot.emoji} {slot.label}</span>
                  </div>
                </td>

                {/* Promoting */}
                <td style={{ padding: '8px 16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <ModelAvatar name={promoted} photoUrl={photos[promoted]} size={24} />
                    <span style={{ color: isDone ? '#2e5c3a' : ORANGE, fontSize: 13, fontWeight: 600 }}>{promoted}</span>
                  </div>
                </td>

                {/* Today's promo image */}
                <td style={{ padding: '6px 16px', textAlign: 'center' }}>
                  {todayImg ? (
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                      <img src={todayImg.url} alt="promo" style={{ width: 32, height: 32, borderRadius: 6, objectFit: 'cover', border: '1px solid #333', flexShrink: 0 }} />
                      <button
                        onClick={() => downloadImage(todayImg.url, todayImg.file_name)}
                        title="Download promo image"
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#555', padding: 4, borderRadius: 4, lineHeight: 1 }}
                        onMouseEnter={e => (e.currentTarget.style.color = ORANGE)}
                        onMouseLeave={e => (e.currentTarget.style.color = '#555')}
                      >
                        <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor">
                          <path d="M8 12L3 7l1.4-1.4L7 8.2V1h2v7.2l2.6-2.6L13 7l-5 5zM2 14v-2h12v2H2z"/>
                        </svg>
                      </button>
                    </div>
                  ) : (
                    <span style={{ color: '#333', fontSize: 11 }}>—</span>
                  )}
                </td>

                {/* Promo link */}
                <td style={{ padding: '6px 12px' }}>
                  <div style={{ position: 'relative' }}>
                    <input
                      type="url"
                      value={linkDrafts[slot.index] ?? ''}
                      placeholder="Paste promo link..."
                      onChange={e => {
                        setLinkDrafts(prev => ({ ...prev, [slot.index]: e.target.value }))
                        onSave(model, slot.index, { promo_link: e.target.value }, false)
                      }}
                      style={{
                        width: '100%', background: 'transparent',
                        border: `1px solid ${isAutoFilled ? 'rgba(255,107,0,0.2)' : 'transparent'}`,
                        borderRadius: 6, padding: '6px 10px',
                        paddingRight: isAutoFilled ? 52 : 10,
                        color: isDone ? '#3a3a3a' : isAutoFilled ? '#FF6B00BB' : '#888',
                        fontSize: 12, outline: 'none', boxSizing: 'border-box', transition: 'all 0.15s',
                      }}
                      onFocus={e => { e.currentTarget.style.borderColor = '#333' }}
                      onBlur={e => { e.currentTarget.style.borderColor = isAutoFilled ? 'rgba(255,107,0,0.2)' : 'transparent' }}
                    />
                    {isAutoFilled && (
                      <span style={{
                        position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)',
                        fontSize: 9, fontWeight: 700, color: ORANGE,
                        background: 'rgba(255,107,0,0.12)', border: '1px solid rgba(255,107,0,0.25)',
                        borderRadius: 4, padding: '1px 5px', letterSpacing: 0.3, pointerEvents: 'none',
                      }}>AUTO</span>
                    )}
                  </div>
                </td>

                {/* Caption copy button */}
                <td style={{ padding: '6px 16px', textAlign: 'center' }}>
                  <button
                    onClick={() => copyCaption(slot.index, promoted)}
                    disabled={!hasCap}
                    title={hasCap ? `Copy ${CAPTION_TYPES.find(c => c.key === captType)?.label} for ${promoted}` : `No ${captType} caption saved for ${promoted} yet`}
                    style={{
                      display: 'inline-flex', alignItems: 'center', gap: 5,
                      padding: '5px 10px', borderRadius: 6, cursor: hasCap ? 'pointer' : 'not-allowed',
                      background: isCopied
                        ? 'rgba(34,197,94,0.15)'
                        : hasCap
                          ? `rgba(${captType === 'pinned' ? '168,85,247' : captType === 'mass_dm' ? '59,130,246' : '255,107,0'},0.12)`
                          : '#1a1a1a',
                      border: `1px solid ${isCopied ? 'rgba(34,197,94,0.3)' : hasCap ? `rgba(${captType === 'pinned' ? '168,85,247' : captType === 'mass_dm' ? '59,130,246' : '255,107,0'},0.25)` : '#222'}`,
                      color: isCopied ? GREEN : hasCap ? (captType === 'pinned' ? PURPLE : captType === 'mass_dm' ? BLUE : ORANGE) : '#333',
                      fontSize: 11, fontWeight: 700, transition: 'all 0.15s', flexShrink: 0,
                    }}
                  >
                    {isCopied ? (
                      <>
                        <svg width="11" height="11" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd"/></svg>
                        Copied
                      </>
                    ) : (
                      <>
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/>
                        </svg>
                        {hasCap ? 'Copy' : '—'}
                      </>
                    )}
                  </button>
                </td>

                {/* Done */}
                <td style={{ padding: '10px 16px', textAlign: 'center' }}>
                  <button
                    onClick={() => onSave(model, slot.index, { done: !isDone }, true)}
                    style={{
                      width: 26, height: 26, borderRadius: 6,
                      border: `2px solid ${isDone ? GREEN : '#333'}`,
                      background: isDone ? GREEN : 'transparent',
                      cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                      transition: 'all 0.15s', flexShrink: 0,
                    }}
                  >
                    {isDone && (
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12"/>
                      </svg>
                    )}
                  </button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

// ── Captions Section ──────────────────────────────────────────────────────────
function CaptionsSection({ captions, photos, onUpdate }: {
  captions: CaptionMap
  photos: Record<string, string | null>
  onUpdate: (model: string, type: CaptionType, text: string) => void
}) {
  const [activeModel, setActiveModel] = useState(MODELS[0])
  const [saving, setSaving]   = useState<Record<string, boolean>>({})
  const [saved, setSaved]     = useState<Record<string, boolean>>({})
  const [copied, setCopied]   = useState<Record<string, boolean>>({})
  const [drafts, setDrafts]   = useState<Record<string, string>>({})
  const [error, setError]     = useState<string | null>(null)

  // Sync drafts when captions or activeModel changes
  useEffect(() => {
    const next: Record<string, string> = {}
    for (const ct of CAPTION_TYPES) {
      const key = `${activeModel}__${ct.key}`
      next[key] = captions[activeModel]?.[ct.key] ?? ''
    }
    setDrafts(prev => ({ ...prev, ...next }))
  }, [activeModel, captions])

  async function saveCaption(model: string, type: CaptionType) {
    const key  = `${model}__${type}`
    const text = drafts[key] ?? ''
    setSaving(prev => ({ ...prev, [key]: true }))
    setError(null)

    const res = await fetch('/api/model-captions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, caption_type: type, caption_text: text }),
    })
    setSaving(prev => ({ ...prev, [key]: false }))

    if (!res.ok) { const j = await res.json(); setError(j.error ?? 'Save failed'); return }
    onUpdate(model, type, text)
    setSaved(prev => ({ ...prev, [key]: true }))
    setTimeout(() => setSaved(prev => ({ ...prev, [key]: false })), 2500)
  }

  function copyCaption(model: string, type: CaptionType) {
    const key  = `${model}__${type}`
    const text = drafts[key] ?? captions[model]?.[type] ?? ''
    if (!text) return
    navigator.clipboard.writeText(text).then(() => {
      setCopied(prev => ({ ...prev, [key]: true }))
      setTimeout(() => setCopied(prev => ({ ...prev, [key]: false })), 2000)
    }).catch(() => {})
  }

  // Count filled captions for this model
  const modelFilled = CAPTION_TYPES.filter(ct => captions[activeModel]?.[ct.key]).length

  return (
    <div>
      {/* Header */}
      <div style={{ marginBottom: 20 }}>
        <h2 style={{ color: '#fff', fontSize: 18, fontWeight: 800, margin: '0 0 6px' }}>Promo Captions</h2>
        <p style={{ color: '#555', fontSize: 13, margin: 0 }}>
          Write up 3 caption variations per model — story, pinned post and mass message. These will appear as copy buttons on the Swaps tab so your assistant can grab the right caption for each promo.
        </p>
      </div>

      {error && (
        <div style={{ padding: '10px 16px', borderRadius: 8, marginBottom: 16, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#EF4444', fontSize: 13 }}>
          {error}
        </div>
      )}

      {/* Model tabs */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 24 }}>
        {MODELS.map(m => {
          const filled  = CAPTION_TYPES.filter(ct => captions[m]?.[ct.key]).length
          const isActive = m === activeModel
          return (
            <button key={m} onClick={() => { setActiveModel(m); setError(null) }} style={{
              padding: '7px 14px', borderRadius: 8, cursor: 'pointer',
              border: `1px solid ${isActive ? PURPLE : '#333'}`,
              background: isActive ? 'rgba(168,85,247,0.12)' : 'transparent',
              color: isActive ? PURPLE : '#666', fontSize: 13, fontWeight: 600,
              display: 'flex', alignItems: 'center', gap: 7,
            }}>
              <ModelAvatar name={m} photoUrl={photos[m]} size={18} />
              {m}
              <span style={{
                fontSize: 10, fontWeight: 800, padding: '1px 6px', borderRadius: 999,
                background: filled === 3 ? 'rgba(34,197,94,0.2)' : 'rgba(168,85,247,0.15)',
                color: filled === 3 ? GREEN : '#aaa',
              }}>
                {filled}/3
              </span>
            </button>
          )
        })}
      </div>

      {/* Caption cards */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
        <ModelAvatar name={activeModel} photoUrl={photos[activeModel]} size={38} />
        <div>
          <p style={{ color: '#fff', fontSize: 16, fontWeight: 800, margin: 0 }}>{activeModel}</p>
          <p style={{ color: '#555', fontSize: 12, margin: '2px 0 0' }}>{modelFilled}/3 captions saved</p>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {CAPTION_TYPES.map(ct => {
          const key       = `${activeModel}__${ct.key}`
          const draft     = drafts[key] ?? ''
          const isSaving  = saving[key]
          const isSaved   = saved[key]
          const isCopied  = copied[key]
          const hasSaved  = !!captions[activeModel]?.[ct.key]
          const charCount = draft.length

          return (
            <div key={ct.key} style={{
              background: BG_CARD,
              border: `1px solid ${hasSaved ? ct.color + '30' : BORDER}`,
              borderRadius: 14, overflow: 'hidden',
              boxShadow: hasSaved ? `0 0 0 1px ${ct.color}18` : 'none',
            }}>
              {/* Card header */}
              <div style={{
                padding: '14px 20px', borderBottom: `1px solid ${BORDER}`,
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                background: ct.color + '08',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{
                    width: 34, height: 34, borderRadius: 8, flexShrink: 0,
                    background: ct.color + '18', border: `1px solid ${ct.color}35`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 17,
                  }}>
                    {ct.emoji}
                  </div>
                  <div>
                    <p style={{ color: '#fff', fontSize: 14, fontWeight: 800, margin: 0 }}>{ct.label}</p>
                    <p style={{ color: '#555', fontSize: 11, margin: '2px 0 0' }}>{ct.desc}</p>
                  </div>
                </div>
                {hasSaved && (
                  <span style={{
                    fontSize: 10, fontWeight: 700, color: ct.color,
                    background: ct.color + '18', border: `1px solid ${ct.color}30`,
                    borderRadius: 999, padding: '3px 10px',
                  }}>✓ Saved</span>
                )}
              </div>

              {/* Textarea */}
              <div style={{ padding: '16px 20px' }}>
                <textarea
                  value={draft}
                  placeholder={`Write the ${ct.label.toLowerCase()} for ${activeModel} here...`}
                  rows={ct.key === 'story' ? 3 : 5}
                  onChange={e => setDrafts(prev => ({ ...prev, [key]: e.target.value }))}
                  style={{
                    width: '100%', background: '#0d0d0d',
                    border: `1px solid ${draft ? ct.color + '35' : '#222'}`,
                    borderRadius: 10, padding: '12px 14px',
                    color: '#fff', fontSize: 14, lineHeight: 1.6,
                    outline: 'none', resize: 'vertical', boxSizing: 'border-box',
                    fontFamily: 'inherit', transition: 'border-color 0.15s',
                  }}
                  onFocus={e => (e.currentTarget.style.borderColor = ct.color + '70')}
                  onBlur={e => (e.currentTarget.style.borderColor = draft ? ct.color + '35' : '#222')}
                />
              </div>

              {/* Footer bar */}
              <div style={{
                padding: '10px 20px 14px', display: 'flex', alignItems: 'center',
                justifyContent: 'space-between', gap: 12,
              }}>
                <span style={{ color: '#444', fontSize: 11 }}>{charCount} characters</span>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {/* Copy button */}
                  <button
                    onClick={() => copyCaption(activeModel, ct.key)}
                    disabled={!draft}
                    style={{
                      display: 'inline-flex', alignItems: 'center', gap: 6,
                      padding: '7px 16px', borderRadius: 8, cursor: draft ? 'pointer' : 'not-allowed',
                      background: isCopied ? 'rgba(34,197,94,0.15)' : draft ? '#1a1a1a' : '#131313',
                      border: `1px solid ${isCopied ? 'rgba(34,197,94,0.3)' : '#2a2a2a'}`,
                      color: isCopied ? GREEN : draft ? '#aaa' : '#333',
                      fontSize: 12, fontWeight: 700, transition: 'all 0.15s',
                    }}
                  >
                    {isCopied ? (
                      <><svg width="12" height="12" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd"/></svg>Copied!</>
                    ) : (
                      <><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>Copy</>
                    )}
                  </button>

                  {/* Save button */}
                  <button
                    onClick={() => saveCaption(activeModel, ct.key)}
                    disabled={isSaving || !draft}
                    style={{
                      display: 'inline-flex', alignItems: 'center', gap: 6,
                      padding: '7px 20px', borderRadius: 8,
                      cursor: isSaving || !draft ? 'not-allowed' : 'pointer',
                      background: isSaved ? 'rgba(34,197,94,0.15)' : draft ? ct.color : '#1a1a1a',
                      border: `1px solid ${isSaved ? 'rgba(34,197,94,0.3)' : draft ? ct.color : '#222'}`,
                      color: isSaved ? GREEN : '#fff',
                      fontSize: 12, fontWeight: 800, transition: 'all 0.15s',
                      opacity: isSaving || !draft ? 0.5 : 1,
                    }}
                  >
                    {isSaving ? '…' : isSaved ? '✓ Saved' : 'Save'}
                  </button>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ── Tracking Links Section ────────────────────────────────────────────────────
function TrackingLinksSection({ modelLinks, photos, onUpdate }: {
  modelLinks: LinkMap
  photos: Record<string, string | null>
  onUpdate: (link: ModelLink) => void
}) {
  const [activeModel, setActiveModel] = useState(MODELS[0])
  const [drafts, setDrafts] = useState<Record<string, string>>(() => {
    const d: Record<string, string> = {}
    for (const pm of MODELS) {
      for (const acc of MODELS) {
        if (pm === acc) continue
        const key = `${pm}__${acc}`
        d[key] = modelLinks[key]?.tracking_link ?? ''
      }
    }
    return d
  })
  const [saving, setSaving]               = useState<Record<string, boolean>>({})
  const [importedLinks, setImportedLinks] = useState<{ tracking_link: string; model: string | null; subs_received: number }[]>([])
  const [linksLoading, setLinksLoading]   = useState(true)

  useEffect(() => {
    setLinksLoading(true)
    fetch('/api/tracking-links')
      .then(r => r.json())
      .then(d => {
        const rows: { tracking_link: string; model: string | null; subs_received: number }[] = d.rows ?? []
        // Deduplicate by tracking_link — keep first occurrence
        const seen = new Set<string>()
        const deduped = rows.filter(r => { if (!r.tracking_link || seen.has(r.tracking_link)) return false; seen.add(r.tracking_link); return true })
        setImportedLinks(deduped)
      })
      .catch(() => {})
      .finally(() => setLinksLoading(false))
  }, [])
  const [saved,  setSaved]  = useState<Record<string, boolean>>({})
  const [error,  setError]  = useState<string | null>(null)

  useEffect(() => {
    setDrafts(prev => {
      const next = { ...prev }
      for (const [key, link] of Object.entries(modelLinks)) {
        if (!prev[key] && link.tracking_link) next[key] = link.tracking_link
      }
      return next
    })
  }, [modelLinks])

  async function saveLink(promotedModel: string, onAccount: string) {
    setError(null)
    const key = `${promotedModel}__${onAccount}`
    setSaving(prev => ({ ...prev, [key]: true }))

    const res = await fetch('/api/model-links', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ promoted_model: promotedModel, on_account: onAccount, tracking_link: drafts[key] ?? '', label: '' }),
    })
    const json = await res.json()
    setSaving(prev => ({ ...prev, [key]: false }))

    if (!res.ok) { setError(json.error ?? 'Save failed'); return }
    onUpdate({ promoted_model: promotedModel, on_account: onAccount, tracking_link: drafts[key] ?? '', label: '' })
    setSaved(prev => ({ ...prev, [key]: true }))
    setTimeout(() => setSaved(prev => ({ ...prev, [key]: false })), 2000)
  }

  async function saveAllForModel(promotedModel: string) {
    setError(null)
    const accounts = MODELS.filter(m => m !== promotedModel)
    await Promise.all(accounts.map(acc => saveLink(promotedModel, acc)))
  }

  const otherModels    = MODELS.filter(m => m !== activeModel)
  const filledForActive = otherModels.filter(acc => drafts[`${activeModel}__${acc}`]).length
  const totalLinks     = MODELS.length * (MODELS.length - 1)
  const filledTotal    = Object.values(drafts).filter(Boolean).length

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2 style={{ color: '#fff', fontSize: 18, fontWeight: 800, margin: '0 0 4px' }}>Tracking Links</h2>
          <p style={{ color: '#555', fontSize: 13, margin: 0 }}>
            Each model needs a unique link per account they&apos;re promoted on — so you can track exactly which account brought the subs.
          </p>
        </div>
        <span style={{ fontSize: 12, color: filledTotal === totalLinks ? GREEN : '#F59E0B', fontWeight: 700 }}>
          {filledTotal}/{totalLinks} links saved
        </span>
      </div>

      {error && (
        <div style={{ padding: '10px 16px', borderRadius: 8, marginBottom: 16, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#EF4444', fontSize: 13 }}>
          {error}
        </div>
      )}

      <div style={{ padding: '12px 18px', borderRadius: 10, marginBottom: 20, background: 'rgba(255,107,0,0.06)', border: '1px solid rgba(255,107,0,0.15)', display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        <span style={{ fontSize: 18, flexShrink: 0 }}>💡</span>
        <p style={{ color: '#888', fontSize: 13, margin: 0, lineHeight: 1.6 }}>
          Select a model below, then paste their tracking link for each account they&apos;ll be promoted on. Once saved, the <strong style={{ color: '#ccc' }}>Promo Content Link</strong> column auto-fills on the Swaps tab (shown as <span style={{ color: ORANGE, fontWeight: 700 }}>AUTO</span>).
        </p>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 20 }}>
        {MODELS.map(m => {
          const filled = MODELS.filter(acc => acc !== m && drafts[`${m}__${acc}`]).length
          const isActive = m === activeModel
          return (
            <button key={m} onClick={() => { setActiveModel(m); setError(null) }} style={{
              padding: '7px 14px', borderRadius: 8, cursor: 'pointer',
              border: `1px solid ${isActive ? ORANGE : '#333'}`,
              background: isActive ? 'rgba(255,107,0,0.12)' : 'transparent',
              color: isActive ? ORANGE : '#666', fontSize: 13, fontWeight: 600,
              display: 'flex', alignItems: 'center', gap: 7,
            }}>
              <ModelAvatar name={m} photoUrl={photos[m]} size={18} />
              {m}
              <span style={{
                fontSize: 10, fontWeight: 800, padding: '1px 6px', borderRadius: 999,
                background: filled === 8 ? 'rgba(34,197,94,0.2)' : 'rgba(255,107,0,0.15)',
                color: filled === 8 ? GREEN : '#aaa',
              }}>
                {filled}/8
              </span>
            </button>
          )
        })}
      </div>

      <div style={{ background: BG_CARD, border: `1px solid ${BORDER}`, borderRadius: 14, overflow: 'hidden', marginBottom: 16 }}>
        <div style={{ padding: '14px 20px', borderBottom: `1px solid ${BORDER}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ModelAvatar name={activeModel} photoUrl={photos[activeModel]} size={32} />
            <div>
              <p style={{ color: '#fff', fontSize: 14, fontWeight: 700, margin: 0 }}>{activeModel}&apos;s tracking links</p>
              <p style={{ color: '#555', fontSize: 12, margin: '2px 0 0' }}>{filledForActive}/8 links saved · one unique link per account</p>
            </div>
          </div>
          <button
            onClick={() => saveAllForModel(activeModel)}
            style={{ padding: '8px 18px', borderRadius: 8, border: 'none', cursor: 'pointer', background: ORANGE, color: '#fff', fontSize: 12, fontWeight: 800 }}
          >
            Save all for {activeModel}
          </button>
        </div>

        {otherModels.map((account, i) => {
          const key      = `${activeModel}__${account}`
          const val      = drafts[key] ?? ''
          const isSaving = saving[key]
          const isSaved  = saved[key]
          const hasLink  = !!val
          const isLast   = i === otherModels.length - 1

          return (
            <div key={account} style={{
              display: 'flex', alignItems: 'center', gap: 14, padding: '12px 20px',
              borderBottom: isLast ? 'none' : `1px solid ${BORDER}`,
              background: hasLink ? 'rgba(255,107,0,0.02)' : 'transparent',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, width: 130, flexShrink: 0 }}>
                <ModelAvatar name={account} photoUrl={photos[account]} size={26} />
                <div>
                  <p style={{ color: '#ccc', fontSize: 12, fontWeight: 600, margin: 0 }}>On {account}</p>
                  <p style={{ color: '#444', fontSize: 10, margin: '1px 0 0' }}>{account}&apos;s account</p>
                </div>
              </div>

              <input
                type="text"
                value={val}
                placeholder={`${activeModel.toLowerCase()}'s link for ${account}'s fans...`}
                onChange={e => setDrafts(prev => ({ ...prev, [key]: e.target.value }))}
                onKeyDown={e => { if (e.key === 'Enter') saveLink(activeModel, account) }}
                style={{
                  flex: 1, background: '#0d0d0d',
                  border: `1px solid ${hasLink ? 'rgba(255,107,0,0.3)' : '#222'}`,
                  borderRadius: 7, padding: '7px 12px',
                  color: hasLink ? '#fff' : '#555', fontSize: 12, outline: 'none', boxSizing: 'border-box',
                }}
                onFocus={e => (e.currentTarget.style.borderColor = ORANGE)}
                onBlur={e => (e.currentTarget.style.borderColor = hasLink ? 'rgba(255,107,0,0.3)' : '#222')}
              />
              <select
                value=""
                onChange={e => { if (e.target.value) setDrafts(prev => ({ ...prev, [key]: e.target.value })) }}
                disabled={linksLoading || importedLinks.length === 0}
                style={{
                  background: '#111', border: '1px solid #2a2a2a', borderRadius: 7,
                  color: importedLinks.length === 0 ? '#444' : '#888', fontSize: 11, padding: '7px 10px',
                  cursor: importedLinks.length === 0 ? 'not-allowed' : 'pointer',
                  flexShrink: 0, maxWidth: 170,
                }}
              >
                <option value="">{linksLoading ? 'Loading…' : importedLinks.length === 0 ? 'No imports yet' : 'Pick imported…'}</option>
                {/* Model-matching links first */}
                {importedLinks.filter(l => l.model?.toLowerCase() === activeModel.toLowerCase()).length > 0 && (
                  <optgroup label={`— ${activeModel}'s links —`}>
                    {importedLinks.filter(l => l.model?.toLowerCase() === activeModel.toLowerCase()).map(l => (
                      <option key={l.tracking_link} value={l.tracking_link}>
                        {l.tracking_link.slice(0, 38)}{l.subs_received > 0 ? ` (${l.subs_received})` : ''}
                      </option>
                    ))}
                  </optgroup>
                )}
                {/* Then all other links */}
                {importedLinks.filter(l => l.model?.toLowerCase() !== activeModel.toLowerCase()).length > 0 && (
                  <optgroup label="— other links —">
                    {importedLinks.filter(l => l.model?.toLowerCase() !== activeModel.toLowerCase()).map(l => (
                      <option key={l.tracking_link} value={l.tracking_link}>
                        {l.model ? `[${l.model}] ` : ''}{l.tracking_link.slice(0, 32)}{l.subs_received > 0 ? ` (${l.subs_received})` : ''}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>

              {hasLink && !isSaving && (
                <svg width="14" height="14" viewBox="0 0 20 20" fill={isSaved ? GREEN : '#333'} style={{ flexShrink: 0, transition: 'fill 0.2s' }}>
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd"/>
                </svg>
              )}

              <button
                onClick={() => saveLink(activeModel, account)}
                disabled={isSaving}
                style={{
                  padding: '6px 16px', borderRadius: 7, cursor: isSaving ? 'not-allowed' : 'pointer',
                  background: isSaved ? 'rgba(34,197,94,0.15)' : 'rgba(255,107,0,0.12)',
                  border: `1px solid ${isSaved ? 'rgba(34,197,94,0.3)' : 'rgba(255,107,0,0.25)'}`,
                  color: isSaved ? GREEN : ORANGE,
                  fontSize: 12, fontWeight: 700, flexShrink: 0, transition: 'all 0.15s',
                  opacity: isSaving ? 0.6 : 1,
                } as React.CSSProperties}
              >
                {isSaving ? '…' : isSaved ? '✓' : 'Save'}
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ── Promo Images Section ──────────────────────────────────────────────────────
function PromoImagesSection({ promoImages, todaySlot, onUpdate }: {
  promoImages: PromoMap; todaySlot: number
  onUpdate: (modelName: string, imgs: PromoImage[]) => void
}) {
  const [activeModel, setActiveModel] = useState(MODELS[0])
  const [uploading, setUploading]     = useState<Record<number, boolean>>({})
  const [deleting, setDeleting]       = useState<Record<string, boolean>>({})
  const [error, setError]             = useState<string | null>(null)
  const fileRefs                      = useRef<(HTMLInputElement | null)[]>([])

  const images  = promoImages[activeModel] ?? []
  const slotMap = Object.fromEntries(images.map(img => [img.slot_index, img]))
  const isReady = images.length >= 5

  async function handleUpload(slotIndex: number, file: File) {
    setError(null)
    if (!file.type.startsWith('image/')) { setError('Images only.'); return }
    if (file.size > 20 * 1024 * 1024)   { setError('Max 20 MB.');    return }
    setUploading(prev => ({ ...prev, [slotIndex]: true }))
    const fd = new FormData()
    fd.append('file', file); fd.append('model_id', activeModel); fd.append('slot_index', String(slotIndex))
    const res = await fetch('/api/promo-images', { method: 'POST', body: fd })
    const json = await res.json()
    setUploading(prev => ({ ...prev, [slotIndex]: false }))
    if (!res.ok) { setError(json.error ?? 'Upload failed'); return }
    const next = [...images.filter(i => i.slot_index !== slotIndex), json as PromoImage].sort((a, b) => a.slot_index - b.slot_index)
    onUpdate(activeModel, next)
  }

  async function handleDelete(img: PromoImage) {
    setDeleting(prev => ({ ...prev, [img.id]: true }))
    const res = await fetch(`/api/promo-images/${img.id}`, { method: 'DELETE' })
    setDeleting(prev => ({ ...prev, [img.id]: false }))
    if (!res.ok) { const j = await res.json(); setError(j.error ?? 'Delete failed'); return }
    onUpdate(activeModel, images.filter(i => i.id !== img.id))
  }

  return (
    <div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 20 }}>
        {MODELS.map(m => (
          <button key={m} onClick={() => { setActiveModel(m); setError(null) }} style={{
            padding: '7px 16px', borderRadius: 8,
            border: `1px solid ${m === activeModel ? ORANGE : '#333'}`,
            background: m === activeModel ? 'rgba(255,107,0,0.12)' : 'transparent',
            color: m === activeModel ? ORANGE : '#666', fontSize: 13, fontWeight: 600, cursor: 'pointer',
            display: 'flex', alignItems: 'center', gap: 6,
          }}>
            {m}
            {(promoImages[m] ?? []).length < 5 && (
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#F59E0B', display: 'inline-block' }} />
            )}
          </button>
        ))}
      </div>

      <div style={{
        padding: '12px 18px', borderRadius: 10, marginBottom: 20,
        background: isReady ? 'rgba(34,197,94,0.08)' : 'rgba(245,158,11,0.08)',
        border: `1px solid ${isReady ? 'rgba(34,197,94,0.25)' : 'rgba(245,158,11,0.25)'}`,
        color: isReady ? GREEN : '#F59E0B', fontSize: 13, fontWeight: 600,
        display: 'flex', alignItems: 'center', gap: 10,
      }}>
        {images.length}/5 images for {activeModel}
        {isReady
          ? <span style={{ color: '#666', fontWeight: 400 }}>· Image {todaySlot + 1} is today&apos;s</span>
          : <span style={{ color: '#666', fontWeight: 400 }}>· Upload all 5 to activate rotation</span>
        }
      </div>

      {error && (
        <div style={{ padding: '10px 16px', borderRadius: 8, marginBottom: 16, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#EF4444', fontSize: 13 }}>{error}</div>
      )}

      {isReady && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8, marginBottom: 16 }}>
          {DAYS_OF_WEEK.map((day, i) => (
            <div key={i} style={{
              textAlign: 'center', padding: '6px 4px', borderRadius: 8, fontSize: 11, fontWeight: 700,
              background: i === todaySlot ? 'rgba(255,107,0,0.12)' : '#111',
              border: `1px solid ${i === todaySlot ? 'rgba(255,107,0,0.4)' : '#222'}`,
              color: i === todaySlot ? ORANGE : '#444',
            }}>
              {day}{i === todaySlot && <div style={{ fontSize: 10, color: ORANGE, marginTop: 2 }}>TODAY</div>}
            </div>
          ))}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 12 }}>
        {[0,1,2,3,4].map(slotIndex => {
          const existing    = slotMap[slotIndex] as PromoImage | undefined
          const isUploading = uploading[slotIndex]
          const isToday     = slotIndex === todaySlot
          const isDel       = existing ? deleting[existing.id] : false

          return (
            <div key={slotIndex}>
              <div style={{ marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#888' }}>{SLOT_LABELS[slotIndex]}</span>
                {isToday && isReady && (
                  <span style={{ fontSize: 10, fontWeight: 800, background: ORANGE, color: '#fff', borderRadius: 999, padding: '1px 7px' }}>TODAY</span>
                )}
              </div>
              <div
                onClick={() => !existing && !isUploading && fileRefs.current[slotIndex]?.click()}
                style={{
                  position: 'relative', aspectRatio: '1', borderRadius: 10,
                  border: `2px ${existing ? 'solid #222' : 'dashed #333'}`,
                  overflow: 'hidden', cursor: existing ? 'default' : 'pointer', background: '#111',
                  outline: isToday && isReady ? `2px solid ${ORANGE}` : 'none', outlineOffset: 2,
                }}
                onDragOver={e => { if (!existing) e.preventDefault() }}
                onDrop={e => { if (existing) return; e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) handleUpload(slotIndex, f) }}
              >
                {existing ? (
                  <>
                    <img src={existing.url} alt={existing.file_name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, opacity: 0, transition: 'opacity 0.15s' }}
                      onMouseEnter={e => (e.currentTarget.style.opacity = '1')}
                      onMouseLeave={e => (e.currentTarget.style.opacity = '0')}
                    >
                      <button onClick={() => fileRefs.current[slotIndex]?.click()} style={{ padding: '5px 14px', borderRadius: 6, border: '1px solid rgba(255,255,255,0.2)', background: 'rgba(255,255,255,0.1)', color: '#fff', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>Replace</button>
                      <button onClick={() => handleDelete(existing)} disabled={isDel} style={{ padding: '5px 14px', borderRadius: 6, border: '1px solid rgba(239,68,68,0.3)', background: 'rgba(239,68,68,0.15)', color: '#EF4444', fontSize: 12, fontWeight: 600, cursor: isDel ? 'not-allowed' : 'pointer', opacity: isDel ? 0.5 : 1 }}>{isDel ? 'Removing…' : 'Remove'}</button>
                    </div>
                  </>
                ) : isUploading ? (
                  <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                    <div style={{ width: 24, height: 24, border: `3px solid ${ORANGE}`, borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
                    <span style={{ color: '#555', fontSize: 11 }}>Uploading…</span>
                  </div>
                ) : (
                  <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6, color: '#333' }}>
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5"/>
                    </svg>
                    <span style={{ fontSize: 11 }}>Upload</span>
                  </div>
                )}
                <input ref={el => { fileRefs.current[slotIndex] = el }} type="file" accept="image/*" style={{ display: 'none' }}
                  onChange={e => { const f = e.target.files?.[0]; if (f) handleUpload(slotIndex, f); e.target.value = '' }} />
              </div>
              {existing && (
                <p style={{ fontSize: 10, color: '#444', marginTop: 5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={existing.file_name}>{existing.file_name}</p>
              )}
            </div>
          )
        })}
      </div>

      <div style={{ marginTop: 32, padding: '16px 20px', borderRadius: 12, background: '#111', border: '1px solid #1e1e1e' }}>
        <p style={{ color: '#555', fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, margin: '0 0 10px' }}>How the rotation works</p>
        <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 6 }}>
          {['Upload 5 images per model — one for each day of the week.','Every day, all accounts promote using the same image for that model.','After 5 days it loops back to Image 1, keeping content fresh.','Download today\'s image from the Swaps tab using the ↓ button on each row.'].map((text, i) => (
            <li key={i} style={{ color: '#666', fontSize: 13, display: 'flex', gap: 8 }}><span style={{ color: ORANGE, flexShrink: 0 }}>·</span>{text}</li>
          ))}
        </ul>
      </div>
      <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
    </div>
  )
}

// ── Swap Groups Section ───────────────────────────────────────────────────────

const OF_COLOR = '#00AFF0'
const FL_COLOR = '#FF69B4'

interface SwapGroupMember {
  id: string
  group_id: string
  model_name: string
  platform: string
}

interface SwapGroup {
  id: string
  team_number: number
  platform: string
  members: SwapGroupMember[]
}

const DAY_INDEX = Math.floor(Date.now() / 86400000)

function getGroupRotation(members: string[]): { from: string; to: string; type: string; emoji: string; color: string }[] {
  const n = members.length
  if (n < 2) return []

  const assignments: { from: string; to: string; type: string; emoji: string; color: string }[] = []

  if (n === 2) {
    const [A, B] = members
    assignments.push({ from: A, to: B, type: 'Pinned Post', emoji: '📌', color: PURPLE })
    assignments.push({ from: B, to: A, type: 'Pinned Post', emoji: '📌', color: PURPLE })
    return assignments
  }

  // 3+ members
  const dayMod = DAY_INDEX % 2
  for (let i = 0; i < n; i++) {
    const from = members[i]
    const others = members.filter((_, j) => j !== i)
    // Pinned: alternates each day
    const pinnedIdx   = dayMod % others.length
    // Mass DM: the other from the top
    const massDMIdx   = (dayMod + 1) % others.length
    const remaining   = others.filter((_, j) => j !== pinnedIdx && j !== massDMIdx)

    assignments.push({ from, to: others[pinnedIdx], type: 'Pinned Post', emoji: '📌', color: PURPLE })
    assignments.push({ from, to: others[massDMIdx], type: 'Mass DM',    emoji: '💬', color: BLUE })
    for (const r of remaining) {
      assignments.push({ from, to: r, type: 'Story Post', emoji: '📸', color: ORANGE })
    }
  }
  return assignments
}

function SwapGroupsSection() {
  const [groups, setGroups]     = useState<SwapGroup[]>([])
  const [dbModels, setDbModels] = useState<{ name: string; photo_url: string | null; platform: string }[]>([])
  const [loading, setLoading]   = useState(true)
  const [addSelects, setAddSelects] = useState<Record<string, string>>({})
  const [working, setWorking]   = useState<Record<string, boolean>>({})

  function load() {
    setLoading(true)
    Promise.all([
      fetch('/api/swap-groups').then(r => r.json()),
      fetch('/api/models').then(r => r.json()),
    ]).then(([gj, mj]) => {
      setGroups(gj.groups ?? [])
      setDbModels((mj.models ?? []).map((m: { name: string; photo_url: string | null; platform: string }) => ({
        name: m.name,
        photo_url: m.photo_url ?? null,
        platform: m.platform ?? 'onlyfans',
      })))
    }).catch(() => {}).finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  async function createGroup(teamNumber: number, platform: string) {
    const key = `create_${platform}_${teamNumber}`
    setWorking(w => ({ ...w, [key]: true }))
    const res = await fetch('/api/swap-groups', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ team_number: teamNumber, platform }),
    })
    if (!res.ok) {
      const err = await res.json().catch(() => ({}))
      alert(`Failed to create team: ${err.error ?? res.statusText}`)
    }
    setWorking(w => ({ ...w, [key]: false }))
    load()
  }

  async function addMember(groupId: string, modelName: string, platform: string) {
    if (!modelName) return
    const key = `add_${groupId}`
    setWorking(w => ({ ...w, [key]: true }))
    await fetch('/api/swap-groups', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ group_id: groupId, model_name: modelName, platform }),
    })
    setAddSelects(s => ({ ...s, [groupId]: '' }))
    setWorking(w => ({ ...w, [key]: false }))
    load()
  }

  async function removeMember(groupId: string, modelName: string) {
    const key = `remove_${groupId}_${modelName}`
    setWorking(w => ({ ...w, [key]: true }))
    await fetch(`/api/swap-groups?group_id=${encodeURIComponent(groupId)}&model_name=${encodeURIComponent(modelName)}`, { method: 'DELETE' })
    setWorking(w => ({ ...w, [key]: false }))
    load()
  }

  const TEAM_SLOTS = [1, 2, 3]

  function PlatformTeamsGrid({ platform }: { platform: 'onlyfans' | 'fansly' }) {
    const accent = platform === 'onlyfans' ? OF_COLOR : FL_COLOR
    const label  = platform === 'onlyfans' ? 'OnlyFans' : 'Fansly'
    const badge  = platform === 'onlyfans' ? 'OF' : 'FL'

    // Models for this platform
    const platformModels = dbModels.filter(m => m.platform === platform)
    // Groups for this platform
    const platformGroups = groups.filter(g => g.platform === platform)
    // All model names assigned to any group of this platform
    const assignedInPlatform = new Set(platformGroups.flatMap(g => g.members.map(m => m.model_name)))

    return (
      <div style={{ marginBottom: 36 }}>
        {/* Platform header */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16,
          paddingBottom: 12, borderBottom: `1px solid ${accent}25`,
        }}>
          <div style={{
            width: 34, height: 34, borderRadius: 8, flexShrink: 0,
            background: `${accent}18`, border: `1.5px solid ${accent}40`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 12, fontWeight: 900, color: accent,
          }}>
            {badge}
          </div>
          <h3 style={{ color: '#fff', fontSize: 16, fontWeight: 800, margin: 0 }}>{label} Teams</h3>
          <span style={{
            fontSize: 11, fontWeight: 700, padding: '2px 9px', borderRadius: 999,
            background: `${accent}18`, border: `1px solid ${accent}35`, color: accent,
          }}>
            {platformModels.length} models
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14 }}>
          {TEAM_SLOTS.map(teamNum => {
            const group     = platformGroups.find(g => g.team_number === teamNum)
            const createKey = `create_${platform}_${teamNum}`
            const accentBg  = `${accent}12`
            const accentBdr = `${accent}30`

            return (
              <div key={teamNum} style={{
                background: BG_CARD,
                border: `1.5px solid ${group ? accentBdr : BORDER}`,
                borderRadius: 16, overflow: 'hidden',
                minHeight: 280,
                display: 'flex', flexDirection: 'column',
                transition: 'border-color 0.2s',
              }}>
                {/* Card header */}
                <div style={{
                  padding: '16px 18px 12px',
                  borderBottom: `1px solid ${BORDER}`,
                  background: accentBg,
                  display: 'flex', alignItems: 'center', gap: 10,
                }}>
                  <div style={{
                    width: 32, height: 32, borderRadius: 8, flexShrink: 0,
                    background: `${accent}20`, border: `1.5px solid ${accent}50`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: accent, fontSize: 14, fontWeight: 900,
                  }}>
                    {teamNum}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <p style={{ color: '#fff', fontSize: 14, fontWeight: 800, margin: 0 }}>Team {teamNum}</p>
                      <span style={{
                        fontSize: 9, fontWeight: 800, padding: '1px 6px', borderRadius: 999,
                        background: `${accent}20`, border: `1px solid ${accent}40`, color: accent,
                        letterSpacing: 0.3,
                      }}>{badge}</span>
                    </div>
                    {group && (
                      <p style={{ color: accent, fontSize: 11, margin: '2px 0 0', fontWeight: 600 }}>
                        {group.members.length} model{group.members.length !== 1 ? 's' : ''}
                      </p>
                    )}
                  </div>
                  {group && (
                    <a
                      href={`/dashboard/swap-team/${platform}/${teamNum}`}
                      style={{
                        flexShrink: 0, padding: '4px 10px', borderRadius: 6, textDecoration: 'none',
                        background: `${accent}18`, border: `1px solid ${accent}35`,
                        color: accent, fontSize: 10, fontWeight: 700,
                      }}
                    >
                      View ↗
                    </a>
                  )}
                </div>

                {!group ? (
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 28, gap: 12 }}>
                    <div style={{ width: 46, height: 46, borderRadius: 12, background: '#1a1a1a', border: '1px dashed #333', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>
                      👥
                    </div>
                    <p style={{ color: '#444', fontSize: 12, margin: 0, textAlign: 'center' }}>Not created yet</p>
                    <button
                      onClick={() => createGroup(teamNum, platform)}
                      disabled={working[createKey]}
                      style={{
                        padding: '8px 18px', borderRadius: 8, border: `1.5px solid ${accent}`,
                        background: accentBg, color: accent,
                        fontSize: 12, fontWeight: 700, cursor: working[createKey] ? 'not-allowed' : 'pointer',
                        transition: 'all 0.15s',
                      }}
                    >
                      {working[createKey] ? 'Creating…' : `Create Team ${teamNum}`}
                    </button>
                  </div>
                ) : (
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: '14px 18px', gap: 12 }}>
                    {group.members.length === 0 ? (
                      <p style={{ color: '#333', fontSize: 12, margin: 0, flex: 1 }}>No models yet. Add below.</p>
                    ) : (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, flex: 1, alignContent: 'flex-start' }}>
                        {group.members.map(m => {
                          const rmKey = `remove_${group.id}_${m.model_name}`
                          const memberPhoto = platformModels.find(dm => dm.name === m.model_name)?.photo_url ?? null
                          return (
                            <div key={m.model_name} style={{ position: 'relative', display: 'inline-flex' }} title={m.model_name}>
                              <div style={{
                                width: 44, height: 44, borderRadius: '50%', flexShrink: 0, overflow: 'hidden',
                                background: `${accent}18`, border: `2px solid ${accent}40`,
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                color: accent, fontSize: 15, fontWeight: 800,
                              }}>
                                {memberPhoto
                                  ? <img src={memberPhoto} alt={m.model_name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                  : m.model_name[0]}
                              </div>
                              <div style={{ position: 'absolute', bottom: -16, left: '50%', transform: 'translateX(-50%)', whiteSpace: 'nowrap' }}>
                                <span style={{ fontSize: 8, color: '#666', fontWeight: 600 }}>{m.model_name.split(' ')[0]}</span>
                              </div>
                              <button
                                onClick={() => removeMember(group.id, m.model_name)}
                                disabled={working[rmKey]}
                                title={`Remove ${m.model_name}`}
                                style={{
                                  position: 'absolute', top: -4, right: -4,
                                  width: 16, height: 16, borderRadius: '50%',
                                  background: '#1e1e1e', border: '1.5px solid #333',
                                  color: '#666', display: 'flex', alignItems: 'center', justifyContent: 'center',
                                  cursor: working[rmKey] ? 'not-allowed' : 'pointer', padding: 0,
                                  fontSize: 9, fontWeight: 900, lineHeight: 1,
                                  transition: 'all 0.12s',
                                }}
                                onMouseEnter={e => { e.currentTarget.style.background = 'rgba(239,68,68,0.2)'; e.currentTarget.style.borderColor = '#EF4444'; e.currentTarget.style.color = '#EF4444' }}
                                onMouseLeave={e => { e.currentTarget.style.background = '#1e1e1e'; e.currentTarget.style.borderColor = '#333'; e.currentTarget.style.color = '#666' }}
                              >
                                ×
                              </button>
                            </div>
                          )
                        })}
                      </div>
                    )}

                    <div style={{ marginTop: group.members.length > 0 ? 22 : 0 }} />

                    {/* Add model area */}
                    {(() => {
                      const availableToAdd = platformModels.filter(m => !assignedInPlatform.has(m.name))
                      const addKey         = `add_${group.id}`
                      const selectedVal    = addSelects[group.id] ?? ''
                      return (
                        <div style={{ borderTop: `1px solid ${BORDER}`, paddingTop: 12, display: 'flex', gap: 8, alignItems: 'center' }}>
                          <div style={{ flex: 1, position: 'relative' }}>
                            <select
                              value={selectedVal}
                              onChange={e => setAddSelects(s => ({ ...s, [group.id]: e.target.value }))}
                              style={{
                                width: '100%', appearance: 'none',
                                background: '#0d0d0d', border: `1px solid ${selectedVal ? accent + '50' : '#2a2a2a'}`,
                                borderRadius: 8, color: selectedVal ? '#fff' : '#555',
                                fontSize: 11, padding: '7px 26px 7px 10px',
                                cursor: 'pointer', outline: 'none', transition: 'border-color 0.15s',
                              }}
                            >
                              <option value="">Add model…</option>
                              {availableToAdd.map(m => <option key={m.name} value={m.name}>{m.name}</option>)}
                            </select>
                            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#555" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
                              style={{ position: 'absolute', right: 9, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}>
                              <polyline points="6 9 12 15 18 9"/>
                            </svg>
                          </div>
                          <button
                            onClick={() => addMember(group.id, selectedVal, platform)}
                            disabled={!selectedVal || working[addKey]}
                            style={{
                              width: 30, height: 30, borderRadius: 8, border: 'none', cursor: selectedVal ? 'pointer' : 'not-allowed',
                              background: selectedVal ? accent : '#1a1a1a',
                              color: selectedVal ? '#fff' : '#444',
                              fontSize: 18, fontWeight: 700, flexShrink: 0,
                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                              transition: 'all 0.15s',
                            }}
                          >
                            +
                          </button>
                        </div>
                      )
                    })()}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h2 style={{ color: '#fff', fontSize: 18, fontWeight: 800, margin: '0 0 6px' }}>Swap Groups</h2>
        <p style={{ color: '#555', fontSize: 13, margin: 0 }}>
          Organise models into teams for their daily internal swap rotations. OnlyFans and Fansly each have their own 3 teams.
        </p>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', color: '#555', padding: 40 }}>Loading groups…</div>
      ) : (
        <>
          <PlatformTeamsGrid platform="onlyfans" />
          <PlatformTeamsGrid platform="fansly" />
        </>
      )}
    </div>
  )
}

// (Promo Performance moved to /dashboard/swap-performance)

