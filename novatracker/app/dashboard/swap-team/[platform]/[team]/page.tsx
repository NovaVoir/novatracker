'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { useParams } from 'next/navigation'

// ── Constants ─────────────────────────────────────────────────────────────────
const ORANGE  = '#FF6B00'
const GREEN   = '#22C55E'
const PURPLE  = '#A855F7'
const OF_COLOR = '#00AFF0'
const FL_COLOR = '#FF69B4'
const BG_PAGE = '#0d0d0d'
const BG_CARD = '#111111'
const BORDER  = '#1a1a1a'

const SLOTS = [
  { index: 0, label: 'Pinned Post',  emoji: '📌', color: PURPLE },
  { index: 1, label: 'Story Post 1', emoji: '📸', color: ORANGE },
  { index: 2, label: 'Story Post 2', emoji: '📸', color: ORANGE },
  { index: 3, label: 'Story Post 3', emoji: '📸', color: ORANGE },
]

const SLOT_CAPTION_TYPE: Record<number, CaptionType> = {
  0: 'pinned',
  1: 'story',
  2: 'story',
  3: 'story',
}

const CAPTION_TYPES: { key: CaptionType; label: string }[] = [
  { key: 'story',   label: 'Story Caption' },
  { key: 'pinned',  label: 'Pinned Post Caption' },
  { key: 'mass_dm', label: 'Mass Message Caption' },
]

// ── Rotation algorithm ────────────────────────────────────────────────────────
const CYCLE_EPOCH = new Date('2024-01-01T00:00:00').getTime()

function getDayIndex(date: Date): number {
  const midnight = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
  return Math.floor((midnight - CYCLE_EPOCH) / 86400000)
}

// Returns 4 model names for a model's daily slots (slot 0 = Pinned Post, 1-3 = Story Posts)
function getDailySlots(members: string[], modelName: string, date: Date): string[] {
  const others = members.filter(m => m !== modelName)
  if (others.length === 0) return []
  const numSlots = Math.min(members.length, 4)
  const queueLen = others.length
  const dayIdx = getDayIndex(date)
  return Array.from({ length: numSlots }, (_, slot) => others[(dayIdx * numSlots + slot) % queueLen])
}

// Cycle progress
function getCycleProgress(membersCount: number, date: Date): { current: number; total: number } {
  const queueLen = Math.max(membersCount - 1, 1)
  const total = Math.ceil(queueLen / 4)
  const dayIdx = getDayIndex(date)
  const cyclePos = (dayIdx % Math.max(queueLen, 1))
  const cycleDay = Math.floor(cyclePos / 4) + 1
  return { current: cycleDay, total }
}

function toDateStr(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function getTodayPromoSlot(): number {
  return Math.floor(Date.now() / 86400000) % 5
}

const DAY_NAMES_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTH_NAMES_SHORT = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
const DAY_NAMES   = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday']
const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December']

async function downloadImage(url: string, fileName: string) {
  try {
    const res = await fetch(url); const blob = await res.blob()
    const obj = URL.createObjectURL(blob)
    const a = document.createElement('a'); a.href = obj; a.download = fileName
    document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(obj)
  } catch { window.open(url, '_blank') }
}

// ── Types ─────────────────────────────────────────────────────────────────────
type CaptionType = 'story' | 'pinned' | 'mass_dm'
type CaptionMap  = Record<string, Record<CaptionType, string>>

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

interface SwapGroupMember { id: string; group_id: string; model_name: string }
interface SwapGroup { id: string; team_number: number; platform: string; members: SwapGroupMember[] }

// ── Page ─────────────────────────────────────────────────────────────────────
export default function SwapTeamPage() {
  const params    = useParams()
  const teamNum   = Number(params.team)
  const platform  = (params.platform as string) ?? 'onlyfans'

  const platformColor = platform === 'fansly' ? FL_COLOR : OF_COLOR
  const platformLabel = platform === 'fansly' ? 'Fansly' : 'OnlyFans'

  const today    = new Date()
  const todayStr = toDateStr(today)

  const [members,      setMembers]      = useState<string[]>([])
  const [completions,  setCompletions]  = useState<CompMap>({})
  const [photos,       setPhotos]       = useState<Record<string, string | null>>({})
  const [promoImages,  setPromoImages]  = useState<PromoMap>({})
  const [modelLinks,   setModelLinks]   = useState<LinkMap>({})
  const [captions,     setCaptions]     = useState<CaptionMap>({})
  const [loading,      setLoading]      = useState(true)
  const [teamExists,   setTeamExists]   = useState(true)
  const [apiError,     setApiError]     = useState<string | null>(null)

  const saveTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({})

  const loadData = useCallback(() => {
    setLoading(true)
    Promise.all([
      fetch('/api/swap-groups').then(r => r.ok ? r.json() : { groups: [] }),
      fetch('/api/models').then(r => r.ok ? r.json() : { models: [] }),
    ]).then(([gj, mj]) => {
      const found = (gj.groups ?? []).find(
        (g: SwapGroup) => g.team_number === teamNum && g.platform === platform
      ) ?? null
      if (!found) {
        setTeamExists(false)
        setLoading(false)
        return
      }
      const teamMembers: string[] = (found.members ?? []).map((m: SwapGroupMember) => m.model_name)
      setMembers(teamMembers)

      const photoMap: Record<string, string | null> = {}
      for (const m of (mj.models ?? [])) photoMap[m.name] = m.photo_url ?? null
      setPhotos(photoMap)

      Promise.all([
        fetch(`/api/internal-swaps?date=${todayStr}`)
          .then(r => r.ok ? r.json() : { completions: [] })
          .then(j => {
            const map: CompMap = {}
            for (const c of (j.completions ?? [])) {
              if (teamMembers.includes(c.account_model)) {
                map[`${c.account_model}_${c.slot_index}`] = c
              }
            }
            setCompletions(map)
          })
          .catch(() => setApiError('Could not load today\'s data.')),

        Promise.all(
          teamMembers.map(name =>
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
    }).catch(() => {
      setApiError('Failed to load team data.')
      setLoading(false)
    })
  }, [teamNum, platform, todayStr])

  useEffect(() => { loadData() }, [loadData])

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

  const numSlotsForTeam = Math.min(members.length, 4)
  const activeSlots = SLOTS.slice(0, numSlotsForTeam)
  const totalSlots = members.length * numSlotsForTeam
  const doneCount  = Object.values(completions).filter(c => c.done).length
  const pct        = totalSlots > 0 ? Math.round((doneCount / totalSlots) * 100) : 0
  const dateLabel  = `${DAY_NAMES[today.getDay()]}, ${today.getDate()} ${MONTH_NAMES[today.getMonth()]} ${today.getFullYear()}`
  const todaySlot  = getTodayPromoSlot()
  const cycleProgress = getCycleProgress(members.length, today)

  const accent = platformColor

  return (
    <div style={{ background: BG_PAGE, minHeight: '100vh', padding: '32px 28px', color: '#fff' }}>

      {/* ── Page Header ── */}
      <div style={{
        background: BG_CARD, border: `1.5px solid ${accent}`, borderRadius: 14,
        padding: '20px 24px', marginBottom: 24,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{
            width: 44, height: 44, borderRadius: 10, flexShrink: 0,
            background: `${accent}18`, border: `1px solid ${accent}35`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 12, fontWeight: 900, color: accent,
          }}>
            {platform === 'fansly' ? 'FL' : 'OF'}
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <h1 style={{ color: '#fff', fontSize: 22, fontWeight: 800, margin: 0, letterSpacing: -0.5 }}>
                Swap Team {teamNum}
              </h1>
              <span style={{
                fontSize: 11, fontWeight: 800, padding: '2px 9px', borderRadius: 999,
                background: `${accent}20`, border: `1px solid ${accent}40`, color: accent,
              }}>
                {platformLabel}
              </span>
            </div>
            <p style={{ color: '#888', fontSize: 13, margin: '2px 0 0' }}>{dateLabel}</p>
          </div>
        </div>
        <div style={{
          background: `${accent}12`, border: `1px solid ${accent}35`,
          borderRadius: 12, padding: '10px 20px', textAlign: 'center', flexShrink: 0,
        }}>
          <div style={{ color: accent, fontSize: 28, fontWeight: 800, lineHeight: 1 }}>{cycleProgress.current}</div>
          <div style={{ color: '#666', fontSize: 11, marginTop: 3, textTransform: 'uppercase', letterSpacing: 0.8 }}>
            of {cycleProgress.total} day cycle
          </div>
        </div>
      </div>

      {loading && <div style={{ textAlign: 'center', color: '#555', fontSize: 14, padding: 60 }}>Loading team schedule…</div>}

      {!loading && !teamExists && (
        <div style={{ textAlign: 'center', padding: 60 }}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>🏗️</div>
          <p style={{ color: '#555', fontSize: 15 }}>{platformLabel} Swap Team {teamNum} hasn&apos;t been created yet.</p>
          <p style={{ color: '#444', fontSize: 13 }}>Go to Internal Swaps → Swap Groups to set it up.</p>
        </div>
      )}

      {!loading && teamExists && members.length < 2 && (
        <div style={{ textAlign: 'center', padding: 60 }}>
          <p style={{ color: '#555', fontSize: 14 }}>Add at least 2 models in Internal Swaps → Swap Groups to see the rotation.</p>
        </div>
      )}

      {!loading && teamExists && members.length >= 2 && (
        <>
          {/* Progress bar */}
          <div style={{ background: BG_CARD, border: `1px solid ${BORDER}`, borderRadius: 12, padding: '16px 20px', marginBottom: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ color: '#ccc', fontSize: 14, fontWeight: 600 }}>Daily Progress</span>
                <span style={{ color: '#555', fontSize: 13 }}>{doneCount} / {totalSlots} promotions completed</span>
              </div>
              <span style={{ color: pct === 100 ? GREEN : accent, fontSize: 20, fontWeight: 800 }}>{pct}%</span>
            </div>
            <div style={{ background: '#1e1e1e', borderRadius: 999, height: 10, overflow: 'hidden' }}>
              <div style={{ width: `${pct}%`, height: '100%', background: pct === 100 ? GREEN : accent, borderRadius: 999, transition: 'width 0.4s ease' }} />
            </div>
          </div>

          {apiError && (
            <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 10, padding: '14px 18px', marginBottom: 24, color: '#EF4444', fontSize: 13 }}>
              <strong>Setup needed:</strong> {apiError}
            </div>
          )}

          {/* Account cards */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {members.map(model => {
              const dailySlots      = getDailySlots(members, model, today)
              const accountDone     = activeSlots.filter(s => completions[`${model}_${s.index}`]?.done).length
              const accountComplete = accountDone === activeSlots.length
              return (
                <TeamAccountTable
                  key={model}
                  model={model}
                  members={members}
                  activeSlots={activeSlots}
                  dailySlots={dailySlots}
                  today={today}
                  completions={completions}
                  accountDone={accountDone}
                  accountComplete={accountComplete}
                  photos={photos}
                  promoImages={promoImages}
                  modelLinks={modelLinks}
                  captions={captions}
                  todaySlot={todaySlot}
                  onSave={save}
                />
              )
            })}
          </div>

          {/* 7-Day Calendar */}
          <SevenDayCalendar members={members} photos={photos} today={today} />
        </>
      )}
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

// ── Team Account Table ────────────────────────────────────────────────────────
function TeamAccountTable({
  model, members, activeSlots, dailySlots, today, completions, accountDone, accountComplete,
  photos, promoImages, modelLinks, captions, todaySlot, onSave,
}: {
  model: string; members: string[]; activeSlots: typeof SLOTS; dailySlots: string[]; today: Date
  completions: CompMap; accountDone: number; accountComplete: boolean
  photos: Record<string, string | null>
  promoImages: PromoMap; modelLinks: LinkMap; captions: CaptionMap; todaySlot: number
  onSave: (accountModel: string, slotIndex: number, patch: Partial<Completion>, immediate?: boolean) => void
}) {
  const [linkDrafts, setLinkDrafts] = useState<Record<number, string>>({})
  const [copiedSlot, setCopiedSlot] = useState<number | null>(null)

  useEffect(() => {
    const drafts: Record<number, string> = {}
    for (const slot of activeSlots) {
      const comp     = completions[`${model}_${slot.index}`]
      const promoted = dailySlots[slot.index] ?? ''
      const stored   = modelLinks[`${promoted}__${model}`]?.tracking_link ?? ''
      drafts[slot.index] = comp?.promo_link || stored
    }
    setLinkDrafts(drafts)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model, modelLinks, dailySlots])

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
          <span style={{ color: '#555', fontSize: 12 }}>{accountDone} / {activeSlots.length} done</span>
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
          {activeSlots.map((slot, si) => {
            const promoted  = dailySlots[slot.index] ?? ''
            const comp      = completions[`${model}_${slot.index}`]
            const isDone    = comp?.done ?? false
            const isLast    = si === activeSlots.length - 1

            const promotedImgs = promoImages[promoted] ?? []
            const todayImg     = promotedImgs.find(img => img.slot_index === todaySlot)

            const storedLink   = modelLinks[`${promoted}__${model}`]?.tracking_link ?? ''
            const isAutoFilled = !comp?.promo_link && !!storedLink && linkDrafts[slot.index] === storedLink

            const captType    = SLOT_CAPTION_TYPE[slot.index]
            const captionText = captions[promoted]?.[captType] ?? ''
            const hasCap      = !!captionText
            const isCopied    = copiedSlot === slot.index
            const captLabel   = CAPTION_TYPES.find(c => c.key === captType)?.label ?? ''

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
                  {promoted ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <ModelAvatar name={promoted} photoUrl={photos[promoted]} size={24} />
                      <span style={{ color: isDone ? '#2e5c3a' : ORANGE, fontSize: 13, fontWeight: 600 }}>{promoted}</span>
                    </div>
                  ) : (
                    <span style={{ color: '#333', fontSize: 12 }}>—</span>
                  )}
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
                    title={hasCap ? `Copy ${captLabel} for ${promoted}` : `No ${captType} caption saved for ${promoted} yet`}
                    style={{
                      display: 'inline-flex', alignItems: 'center', gap: 5,
                      padding: '5px 10px', borderRadius: 6, cursor: hasCap ? 'pointer' : 'not-allowed',
                      background: isCopied
                        ? 'rgba(34,197,94,0.15)'
                        : hasCap
                          ? `rgba(${captType === 'pinned' ? '168,85,247' : '255,107,0'},0.12)`
                          : '#1a1a1a',
                      border: `1px solid ${isCopied ? 'rgba(34,197,94,0.3)' : hasCap ? `rgba(${captType === 'pinned' ? '168,85,247' : '255,107,0'},0.25)` : '#222'}`,
                      color: isCopied ? GREEN : hasCap ? (captType === 'pinned' ? PURPLE : ORANGE) : '#333',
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

// ── 7-Day Calendar ────────────────────────────────────────────────────────────
function SevenDayCalendar({ members, photos, today }: {
  members: string[]
  photos: Record<string, string | null>
  today: Date
}) {
  // Build 7 days starting from today
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i)
    return d
  })

  return (
    <div style={{ marginTop: 32, background: BG_CARD, border: `1px solid ${BORDER}`, borderRadius: 14, overflow: 'hidden' }}>
      <div style={{ padding: '16px 20px', borderBottom: `1px solid ${BORDER}` }}>
        <h2 style={{ color: '#fff', fontSize: 16, fontWeight: 800, margin: 0 }}>7-Day Schedule</h2>
        <p style={{ color: '#555', fontSize: 12, margin: '4px 0 0' }}>Pinned Post target per model per day</p>
      </div>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 600 }}>
          <thead>
            <tr style={{ background: '#0d0d0d' }}>
              <th style={{
                padding: '10px 16px', fontSize: 10, fontWeight: 700, color: '#555',
                textTransform: 'uppercase', letterSpacing: 0.8, textAlign: 'left',
                borderBottom: '1px solid #1e1e1e', whiteSpace: 'nowrap', width: 120,
              }}>
                Model
              </th>
              {days.map((d, i) => {
                const isToday = i === 0
                return (
                  <th key={i} style={{
                    padding: '10px 12px', fontSize: 10, fontWeight: 700,
                    textTransform: 'uppercase', letterSpacing: 0.8, textAlign: 'center',
                    borderBottom: '1px solid #1e1e1e', whiteSpace: 'nowrap',
                    color: isToday ? ORANGE : '#555',
                    background: isToday ? 'rgba(255,107,0,0.06)' : 'transparent',
                    borderLeft: isToday ? '1px solid rgba(255,107,0,0.2)' : '1px solid #1a1a1a',
                    borderRight: isToday ? '1px solid rgba(255,107,0,0.2)' : 'none',
                  }}>
                    <div>{DAY_NAMES_SHORT[d.getDay()]}</div>
                    <div style={{ fontSize: 9, fontWeight: 600, color: isToday ? ORANGE : '#444', marginTop: 2 }}>
                      {d.getDate()} {MONTH_NAMES_SHORT[d.getMonth()]}
                    </div>
                    {isToday && <div style={{ fontSize: 8, color: ORANGE, marginTop: 1, letterSpacing: 0.5 }}>TODAY</div>}
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {members.map((model, mi) => {
              const isLast = mi === members.length - 1
              return (
                <tr key={model} style={{ borderBottom: isLast ? 'none' : '1px solid #161616' }}>
                  <td style={{ padding: '10px 16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <ModelAvatar name={model} photoUrl={photos[model]} size={24} />
                      <span style={{ color: '#ccc', fontSize: 12, fontWeight: 600 }}>{model.split(' ')[0]}</span>
                    </div>
                  </td>
                  {days.map((d, di) => {
                    const slots = getDailySlots(members, model, d)
                    const pinnedTarget = slots[0] ?? ''
                    const isToday = di === 0
                    return (
                      <td key={di} style={{
                        padding: '8px 12px', textAlign: 'center',
                        background: isToday ? 'rgba(255,107,0,0.04)' : 'transparent',
                        borderLeft: isToday ? '1px solid rgba(255,107,0,0.15)' : '1px solid #161616',
                        borderRight: isToday ? '1px solid rgba(255,107,0,0.15)' : 'none',
                      }}>
                        {pinnedTarget ? (
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
                            <ModelAvatar name={pinnedTarget} photoUrl={photos[pinnedTarget]} size={24} />
                            <span style={{ fontSize: 9, color: '#666', fontWeight: 600 }}>{pinnedTarget.split(' ')[0]}</span>
                          </div>
                        ) : (
                          <span style={{ color: '#333', fontSize: 11 }}>—</span>
                        )}
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
