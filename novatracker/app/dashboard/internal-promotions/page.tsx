'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { MODEL_COLORS } from '@/lib/models.config'

// ─── Types ────────────────────────────────────────────────────────────────────

interface RotaCreator {
  id: string
  creator_name: string
  mm_schedule: 'MWF' | 'TTS'
  join_date: string
  sort_order: number
}

interface Pairing {
  promoter: string
  promoted: string
  tracking_link: string | null
}

interface PromoImage {
  creator_name: string
  image_index: number
  image_url: string
}

interface Task {
  date: string
  promoter: string
  feed_post_done: boolean
  mass_message_done: boolean
}

// ─── Rota helpers ─────────────────────────────────────────────────────────────

const EPOCH = new Date('2024-01-01T00:00:00Z')

function dayOffset(dateStr: string): number {
  const d = new Date(dateStr + 'T00:00:00Z')
  return Math.floor((d.getTime() - EPOCH.getTime()) / 86400000)
}

function todayStr() { return new Date().toISOString().slice(0, 10) }

function addDays(dateStr: string, n: number): string {
  const d = new Date(dateStr + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

function getPromotion(creators: RotaCreator[], promoterIdx: number, d: number): string {
  const N = creators.length
  if (N < 2) return ''
  const shift = N > 2 ? d % (N - 1) : 0
  const idx   = (promoterIdx + 1 + shift) % N
  return creators[idx].creator_name
}

function getImageIdx(creator: RotaCreator, d: number): number {
  const joinD = dayOffset(creator.join_date)
  const since = Math.max(0, d - joinD)
  return (since % 3) + 1
}

function isMmDay(schedule: 'MWF' | 'TTS', dateStr: string): boolean {
  const dow = new Date(dateStr + 'T12:00:00Z').getUTCDay()
  return schedule === 'MWF' ? [1, 3, 5].includes(dow) : [2, 4, 6].includes(dow)
}

function fmtDate(dateStr: string): string {
  return new Date(dateStr + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
}

// ─── Lightbox ─────────────────────────────────────────────────────────────────

function Lightbox({ url, onClose }: { url: string; onClose: () => void }) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [onClose])

  return (
    <div
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.9)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 16 }}
      onClick={onClose}
    >
      <img src={url} alt="" style={{ maxWidth: '90vw', maxHeight: '80vh', objectFit: 'contain', borderRadius: 8 }} onClick={e => e.stopPropagation()} />
      <div style={{ display: 'flex', gap: 12 }} onClick={e => e.stopPropagation()}>
        <a href={url} download style={{ padding: '8px 20px', background: '#6366f1', color: '#fff', borderRadius: 6, fontSize: 13, fontWeight: 600, textDecoration: 'none' }}>Download</a>
        <button onClick={onClose} style={{ padding: '8px 20px', background: '#333', color: '#fff', borderRadius: 6, fontSize: 13, fontWeight: 600, border: 'none', cursor: 'pointer' }}>Close</button>
      </div>
    </div>
  )
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function InternalPromotions() {
  const [view, setView]           = useState<'board' | 'calendar' | 'pairings'>('board')
  const [creators, setCreators]           = useState<RotaCreator[]>([])
  const [pairings, setPairings]           = useState<Pairing[]>([])
  const [images, setImages]               = useState<PromoImage[]>([])
  const [tasks, setTasks]                 = useState<Task[]>([])
  const [activeCreators, setActiveCreators] = useState<Array<{ name: string; color: string }>>([])
  const [loading, setLoading]     = useState(true)

  // Feminine palette — assigned by rota position, ignoring whatever is in the DB
  const FEMININE_PALETTE = [
    '#f43f5e', // rose
    '#ec4899', // pink
    '#d946ef', // fuchsia
    '#a855f7', // purple
    '#c084fc', // lavender
    '#fb7185', // coral-pink
    '#f97316', // peach-orange
    '#facc15', // gold
    '#34d399', // mint
    '#22d3ee', // cyan
    '#818cf8', // indigo-lilac
    '#e879f9', // orchid
  ]
  function creatorColour(name: string): string {
    const idx = activeCreators.findIndex(c => c.name === name)
    if (idx >= 0) return FEMININE_PALETTE[idx % FEMININE_PALETTE.length]
    // Fallback for names not yet in activeCreators
    const fallbackIdx = creators.findIndex(c => c.creator_name === name)
    if (fallbackIdx >= 0) return FEMININE_PALETTE[fallbackIdx % FEMININE_PALETTE.length]
    return '#6366f1'
  }
  const [lightbox, setLightbox]   = useState<string | null>(null)
  const [copied, setCopied]       = useState<string | null>(null)
  const [editPairing, setEditPairing] = useState<{ promoter: string; promoted: string; value: string } | null>(null)

  // Add creator modal
  const DRAFT_KEY = 'novatracker_add_creator_draft'
  const [addOpen, setAddOpen]       = useState(false)
  const [addStage, setAddStage]     = useState(1)
  const [addName, setAddName]       = useState('')
  const [addOutbound, setAddOutbound] = useState<Record<string, string>>({})
  const [addInbound, setAddInbound]   = useState<Record<string, string>>({})
  const [addImages, setAddImages]     = useState<Record<number, { file: File; url: string }>>({})
  const [addLoading, setAddLoading]   = useState(false)
  const [addError, setAddError]       = useState('')
  const [imageErrors, setImageErrors] = useState<Record<number, string>>({})
  const [imageLoading, setImageLoading] = useState<Record<number, boolean>>({})
  const [imageSize, setImageSize] = useState<Record<number, string>>({})
  const [hasDraft, setHasDraft]   = useState(false)
  const fileRefs = [useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null)]

  // Check for a saved draft on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY)
      setHasDraft(!!raw)
    } catch { /* ignore */ }
  }, [])

  // Auto-save draft whenever key fields change
  useEffect(() => {
    if (!addOpen) return
    try {
      const draft = {
        addName,
        addStage,
        addOutbound,
        addInbound,
        // Only persist images that are already uploaded (have a URL)
        addImages: Object.fromEntries(
          Object.entries(addImages)
            .filter(([, v]) => v.url)
            .map(([k, v]) => [k, { url: v.url }])
        ),
      }
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
      setHasDraft(true)
    } catch { /* ignore */ }
  }, [addOpen, addName, addStage, addOutbound, addInbound, addImages])

  const today = todayStr()

  const load = useCallback(async () => {
    setLoading(true)
    const [rotaRes, tasksRes] = await Promise.all([
      fetch('/api/promotions/rota').then(r => r.json()),
      fetch(`/api/promotions/tasks?date=${today}`).then(r => r.json()),
    ])
    setCreators(rotaRes.creators ?? [])
    setPairings(rotaRes.pairings ?? [])
    setImages(rotaRes.images ?? [])
    setActiveCreators(rotaRes.activeCreators ?? [])
    setTasks(Array.isArray(tasksRes) ? tasksRes : [])
    setLoading(false)
  }, [today])

  useEffect(() => { load() }, [load])

  // ── Helpers ──────────────────────────────────────────────────────────────────

  function getTask(promoter: string, date = today): Task {
    return tasks.find(t => t.promoter === promoter && t.date === date) ?? { date, promoter, feed_post_done: false, mass_message_done: false }
  }

  function getImage(creatorName: string, idx: number): PromoImage | undefined {
    return images.find(i => i.creator_name === creatorName && i.image_index === idx)
  }

  function getPairing(promoter: string, promoted: string): Pairing | undefined {
    return pairings.find(p => p.promoter === promoter && p.promoted === promoted)
  }

  async function toggleTask(promoter: string, field: 'feed_post_done' | 'mass_message_done') {
    const task = getTask(promoter)
    const updated = { ...task, [field]: !task[field] }
    setTasks(prev => {
      const without = prev.filter(t => !(t.promoter === promoter && t.date === today))
      return [...without, updated]
    })
    await fetch('/api/promotions/tasks', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(updated),
    })
  }

  function copy(text: string, key: string) {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(key)
      setTimeout(() => setCopied(null), 2000)
    })
  }

  async function savePairing() {
    if (!editPairing) return
    await fetch('/api/promotions/rota', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ promoter: editPairing.promoter, promoted: editPairing.promoted, tracking_link: editPairing.value }),
    })
    setPairings(prev => prev.map(p =>
      p.promoter === editPairing.promoter && p.promoted === editPairing.promoted
        ? { ...p, tracking_link: editPairing.value }
        : p
    ))
    setEditPairing(null)
  }

  // ── Add creator modal ────────────────────────────────────────────────────────

  const availableCreators = activeCreators.filter(ac => !creators.find(c => c.creator_name === ac.name))

  function clearDraft() {
    try { localStorage.removeItem(DRAFT_KEY) } catch { /* ignore */ }
    setHasDraft(false)
  }

  function openAdd(resume = false) {
    setAddError('')
    setImageErrors({})
    setImageLoading({})
    setImageSize({})
    if (resume) {
      try {
        const raw = localStorage.getItem(DRAFT_KEY)
        if (raw) {
          const draft = JSON.parse(raw)
          setAddName(draft.addName ?? '')
          setAddStage(draft.addStage ?? 1)
          setAddOutbound(draft.addOutbound ?? {})
          setAddInbound(draft.addInbound ?? {})
          // Restore uploaded images (no File object — URL only)
          const imgs: Record<number, { file: File; url: string }> = {}
          for (const [k, v] of Object.entries(draft.addImages ?? {})) {
            imgs[Number(k)] = { file: new File([], 'restored.jpg'), url: (v as { url: string }).url }
          }
          setAddImages(imgs)
          setAddOpen(true)
          return
        }
      } catch { /* ignore */ }
    }
    setAddName('')
    setAddOutbound({})
    setAddInbound({})
    setAddImages({})
    setAddStage(1)
    setAddOpen(true)
  }

  function stage1Valid() {
    return creators.every(c => (addOutbound[c.creator_name] ?? '').trim().length > 0)
  }

  function stage2Valid() {
    return creators.every(c => (addInbound[c.creator_name] ?? '').trim().length > 0)
  }

  function stage3Valid() {
    return [1, 2, 3].every(i => addImages[i])
  }

  async function canvasCompress(source: Blob): Promise<Blob> {
    return new Promise((resolve, reject) => {
      const img = new Image()
      const url = URL.createObjectURL(source)
      img.onload = () => {
        URL.revokeObjectURL(url)
        const canvas = document.createElement('canvas')
        let { width, height } = img
        const maxDim = 1200
        if (width > maxDim || height > maxDim) {
          const scale = maxDim / Math.max(width, height)
          width  = Math.round(width * scale)
          height = Math.round(height * scale)
        }
        canvas.width  = width
        canvas.height = height
        canvas.getContext('2d')!.drawImage(img, 0, 0, width, height)
        canvas.toBlob(blob => {
          if (!blob) { reject(new Error('__canvas_failed__')); return }
          if (blob.size > 2 * 1024 * 1024) {
            canvas.toBlob(b2 => resolve(b2 ?? blob), 'image/jpeg', 0.5)
          } else {
            resolve(blob)
          }
        }, 'image/jpeg', 0.72)
      }
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('__canvas_failed__')) }
      img.src = url
    })
  }

  async function compressImage(file: File): Promise<Blob> {
    // First try canvas directly (works for JPEG/PNG/WebP)
    try {
      return await canvasCompress(file)
    } catch (e) {
      if ((e as Error).message !== '__canvas_failed__') throw e
    }

    // Canvas failed — could be HEIC with wrong extension. Try heic2any unconditionally.
    try {
      const heic2any = (await import('heic2any')).default
      const result   = await heic2any({ blob: file, toType: 'image/jpeg', quality: 0.85 })
      const jpeg     = Array.isArray(result) ? result[0] : result
      // Now canvas-compress the converted JPEG
      try {
        return await canvasCompress(jpeg)
      } catch {
        return jpeg // already JPEG, return as-is if canvas still fails
      }
    } catch {
      throw new Error('Could not read image format. Try right-clicking the image and saving it as JPEG, then upload that file.')
    }
  }

  async function handleImageUpload(idx: number, file: File) {
    setImageLoading(prev => ({ ...prev, [idx]: true }))
    setImageErrors(prev => ({ ...prev, [idx]: '' }))
    try {
      const blob = await compressImage(file)
      const sizeMB = (blob.size / 1024 / 1024).toFixed(2)
      setImageSize(prev => ({ ...prev, [idx]: `${sizeMB}MB` }))
      if (blob.size > 4 * 1024 * 1024) {
        throw new Error(`Compressed size ${sizeMB}MB is still too large. Try a smaller image.`)
      }
      const compressed = new File([blob], 'promo.jpg', { type: 'image/jpeg' })

      const form = new FormData()
      form.append('file', compressed)
      form.append('modelName', addName || 'promo')
      const res  = await fetch('/api/upload-photo', { method: 'POST', body: form })
      const text = await res.text()
      let json: { url?: string; error?: string }
      try {
        json = JSON.parse(text)
      } catch {
        throw new Error(`Server error (HTTP ${res.status}): ${text.slice(0, 200) || '(empty response — file may still be too large)'}`)
      }
      if (json.url) {
        setAddImages(prev => ({ ...prev, [idx]: { file: compressed, url: json.url! } }))
      } else {
        throw new Error(json.error ?? 'Upload failed')
      }
    } catch (e) {
      setImageErrors(prev => ({ ...prev, [idx]: (e as Error).message }))
    } finally {
      setImageLoading(prev => ({ ...prev, [idx]: false }))
    }
  }

  async function confirmAdd() {
    if (!addName) return
    setAddLoading(true)
    setAddError('')
    try {
      // Auto-assign MM schedule: whichever group has fewer
      const mwfCount = creators.filter(c => c.mm_schedule === 'MWF').length
      const ttsCount = creators.filter(c => c.mm_schedule === 'TTS').length
      const mm_schedule: 'MWF' | 'TTS' = mwfCount <= ttsCount ? 'MWF' : 'TTS'

      const outbound = creators.map(c => ({ promoter: addName, promoted: c.creator_name, tracking_link: addOutbound[c.creator_name] }))
      const inbound  = creators.map(c => ({ promoter: c.creator_name, promoted: addName, tracking_link: addInbound[c.creator_name] }))
      const imgs     = [1, 2, 3].map(i => ({ image_index: i, image_url: addImages[i].url }))

      const res = await fetch('/api/promotions/rota', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ creator_name: addName, mm_schedule, outbound, inbound, images: imgs }),
      })
      const json = await res.json()
      if (json.error) throw new Error(json.error)
      clearDraft()
      setAddOpen(false)
      await load()
    } catch (e) {
      setAddError((e as Error).message)
    } finally {
      setAddLoading(false)
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Render
  // ─────────────────────────────────────────────────────────────────────────────

  const d      = dayOffset(today)
  const N      = creators.length

  // Task board rows
  const boardRows = creators.map((cr, i) => {
    const promoted      = getPromotion(creators, i, d)
    const imgIdx        = getImageIdx(creators.find(c => c.creator_name === promoted) ?? cr, d)
    const image         = getImage(promoted, imgIdx)
    const pairing       = getPairing(cr.creator_name, promoted)
    const task          = getTask(cr.creator_name)
    const mmToday       = isMmDay(cr.mm_schedule, today)
    const feedDone      = task.feed_post_done
    const mmDone        = task.mass_message_done
    const complete      = feedDone && (!mmToday || mmDone)
    return { promoter: cr.creator_name, promoted, image, pairing, mmToday, feedDone, mmDone, complete }
  })

  return (
    <div style={{ padding: '24px 32px', maxWidth: 1100, margin: '0 auto', color: '#e5e5e5', fontFamily: 'inherit' }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 28 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700, color: '#fff', margin: 0 }}>Internal Promotions</h1>
          <p style={{ fontSize: 13, color: '#555', margin: '4px 0 0' }}>{fmtDate(today)} · {N} creators in rota</p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          {(['board', 'calendar', 'pairings'] as const).map(v => (
            <button key={v} onClick={() => setView(v)} style={{
              padding: '7px 16px', borderRadius: 6, fontSize: 13, fontWeight: 500, cursor: 'pointer', border: 'none',
              background: view === v ? '#6366f1' : '#1a1a1a',
              color: view === v ? '#fff' : '#888',
            }}>
              {v === 'board' ? 'Task Board' : v === 'calendar' ? '7-Day Calendar' : 'Pairings'}
            </button>
          ))}
          {hasDraft && (
            <button onClick={() => openAdd(true)} style={{ padding: '7px 16px', borderRadius: 6, fontSize: 13, fontWeight: 600, cursor: 'pointer', background: '#f59e0b', color: '#000', border: 'none' }}>
              ↩ Resume Draft
            </button>
          )}
          <button onClick={() => openAdd(false)} style={{ padding: '7px 16px', borderRadius: 6, fontSize: 13, fontWeight: 600, cursor: 'pointer', background: '#22c55e', color: '#000', border: 'none' }}>
            + Add Creator
          </button>
        </div>
      </div>

      {loading && <div style={{ color: '#555', fontSize: 14 }}>Loading…</div>}

      {!loading && N === 0 && (
        <div style={{ textAlign: 'center', padding: '60px 0', color: '#444' }}>
          No creators in the rota yet. Click <strong style={{ color: '#6366f1' }}>+ Add Creator</strong> to get started.
        </div>
      )}

      {/* ── Task Board ──────────────────────────────────────────────────────── */}
      {!loading && view === 'board' && N > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {boardRows.map(row => (
            <div key={row.promoter} style={{
              background: row.complete ? 'rgba(34,197,94,0.07)' : '#111',
              border: `1px solid ${row.complete ? '#22c55e44' : '#1e1e1e'}`,
              borderRadius: 10, padding: '16px 20px',
              display: 'grid', gridTemplateColumns: '140px 140px 80px 1fr 120px 180px',
              alignItems: 'center', gap: 16,
            }}>
              {/* Promoter */}
              <div>
                <div style={{ fontSize: 12, color: '#555', marginBottom: 2 }}>Promoting from</div>
                <div style={{ fontWeight: 600, color: creatorColour(row.promoter), fontSize: 14 }}>{row.promoter}</div>
              </div>

              {/* Promoted */}
              <div>
                <div style={{ fontSize: 12, color: '#555', marginBottom: 2 }}>Promoting</div>
                <div style={{ fontWeight: 600, color: creatorColour(row.promoted), fontSize: 14 }}>{row.promoted}</div>
              </div>

              {/* Promo image */}
              <div>
                {row.image ? (
                  <div style={{ position: 'relative', display: 'inline-block' }}>
                    <img
                      src={row.image.image_url}
                      alt=""
                      onClick={() => setLightbox(row.image!.image_url)}
                      style={{ width: 56, height: 56, objectFit: 'cover', borderRadius: 6, cursor: 'pointer', border: '1px solid #333' }}
                    />
                    <div style={{ fontSize: 10, color: '#555', textAlign: 'center', marginTop: 2 }}>Img {row.image.image_index}</div>
                  </div>
                ) : (
                  <div style={{ width: 56, height: 56, background: '#1a1a1a', borderRadius: 6, border: '1px dashed #333', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, color: '#444' }}>No img</div>
                )}
              </div>

              {/* Tracking link */}
              <div>
                <div style={{ fontSize: 12, color: '#555', marginBottom: 4 }}>Tracking link</div>
                {row.pairing?.tracking_link ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontSize: 12, color: '#aaa', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 200 }}>{row.pairing.tracking_link}</span>
                    <button
                      onClick={() => copy(row.pairing!.tracking_link!, `${row.promoter}-${row.promoted}`)}
                      style={{ flexShrink: 0, padding: '3px 8px', background: copied === `${row.promoter}-${row.promoted}` ? '#22c55e22' : '#1a1a1a', border: '1px solid #333', borderRadius: 4, fontSize: 11, color: copied === `${row.promoter}-${row.promoted}` ? '#22c55e' : '#888', cursor: 'pointer' }}
                    >
                      {copied === `${row.promoter}-${row.promoted}` ? '✓ Copied' : 'Copy'}
                    </button>
                  </div>
                ) : (
                  <span style={{ fontSize: 12, color: '#ef444488' }}>Missing link</span>
                )}
              </div>

              {/* MM badge */}
              <div style={{ textAlign: 'center' }}>
                <span style={{
                  display: 'inline-block', padding: '4px 10px', borderRadius: 20, fontSize: 11, fontWeight: 600,
                  background: row.mmToday ? '#22c55e22' : '#1a1a1a',
                  color: row.mmToday ? '#22c55e' : '#555',
                  border: `1px solid ${row.mmToday ? '#22c55e44' : '#2a2a2a'}`,
                }}>
                  {row.mmToday ? 'Send today' : 'Feed only'}
                </span>
              </div>

              {/* Checkboxes */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13 }}>
                  <input type="checkbox" checked={row.feedDone} onChange={() => toggleTask(row.promoter, 'feed_post_done')}
                    style={{ width: 15, height: 15, accentColor: '#6366f1', cursor: 'pointer' }} />
                  <span style={{ color: row.feedDone ? '#22c55e' : '#aaa' }}>Feed post scheduled</span>
                </label>
                {row.mmToday && (
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13 }}>
                    <input type="checkbox" checked={row.mmDone} onChange={() => toggleTask(row.promoter, 'mass_message_done')}
                      style={{ width: 15, height: 15, accentColor: '#6366f1', cursor: 'pointer' }} />
                    <span style={{ color: row.mmDone ? '#22c55e' : '#aaa' }}>Mass message sent</span>
                  </label>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── 7-Day Calendar ──────────────────────────────────────────────────── */}
      {!loading && view === 'calendar' && N > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 8, minWidth: 700 }}>
          {Array.from({ length: 7 }).map((_, di) => {
            const date    = addDays(today, di)
            const dOff    = dayOffset(date)
            const isToday = di === 0
            const dow     = new Date(date + 'T12:00:00Z').getUTCDay()
            const dayName = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][dow]
            const dayNum  = new Date(date + 'T12:00:00Z').getUTCDate()
            const mon     = new Date(date + 'T12:00:00Z').toLocaleDateString('en-GB', { month: 'short' })

            const promos = creators.map((cr, i) => ({
              promoter: cr.creator_name,
              promoted: getPromotion(creators, i, dOff),
              mmDay:    isMmDay(cr.mm_schedule, date),
            }))

            return (
              <div key={date} style={{
                background: isToday ? '#12122a' : '#0d0d0d',
                border: `1px solid ${isToday ? '#6366f1' : '#1e1e1e'}`,
                borderRadius: 10,
                overflow: 'hidden',
              }}>
                {/* Day header */}
                <div style={{
                  padding: '8px 10px',
                  background: isToday ? '#6366f1' : '#141414',
                  borderBottom: `1px solid ${isToday ? '#818cf8' : '#1e1e1e'}`,
                  textAlign: 'center',
                }}>
                  <div style={{ fontSize: 10, fontWeight: 700, color: isToday ? '#fff' : '#555', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{dayName}</div>
                  <div style={{ fontSize: 20, fontWeight: 800, color: isToday ? '#fff' : '#888', lineHeight: 1.2 }}>{dayNum}</div>
                  <div style={{ fontSize: 10, color: isToday ? '#c7d2fe' : '#444' }}>{mon}</div>
                </div>

                {/* Promotions */}
                <div style={{ padding: '8px 6px', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {promos.map(p => (
                    <div key={p.promoter} style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>

                      {/* Feed post card — always shown */}
                      <div style={{
                        padding: '5px 8px',
                        borderRadius: 5,
                        background: '#6366f114',
                        borderLeft: '3px solid #6366f1',
                      }}>
                        <div style={{ fontSize: 9, fontWeight: 800, color: '#6366f1', letterSpacing: '0.07em', textTransform: 'uppercase', marginBottom: 2 }}>Feed Post</div>
                        <div style={{ fontSize: 11, fontWeight: 700, color: creatorColour(p.promoter) }}>{p.promoter}</div>
                        <div style={{ fontSize: 10, color: '#555', marginTop: 1 }}>
                          → <span style={{ color: creatorColour(p.promoted), fontWeight: 600 }}>{p.promoted}</span>
                        </div>
                      </div>

                      {/* Mass message card — only on MM days */}
                      {p.mmDay && (
                        <div style={{
                          padding: '5px 8px',
                          borderRadius: 5,
                          background: '#f59e0b14',
                          borderLeft: '3px solid #f59e0b',
                        }}>
                          <div style={{ fontSize: 9, fontWeight: 800, color: '#f59e0b', letterSpacing: '0.07em', textTransform: 'uppercase', marginBottom: 2 }}>Mass Message</div>
                          <div style={{ fontSize: 11, fontWeight: 700, color: creatorColour(p.promoter) }}>{p.promoter}</div>
                        </div>
                      )}

                    </div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* ── Pairing Manager ─────────────────────────────────────────────────── */}
      {!loading && view === 'pairings' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 10 }}>
          {pairings.map(p => {
            const isEditing = editPairing?.promoter === p.promoter && editPairing?.promoted === p.promoted
            const missing   = !p.tracking_link
            return (
              <div key={`${p.promoter}-${p.promoted}`} style={{ background: '#111', border: `1px solid ${missing ? '#ef444433' : '#1e1e1e'}`, borderRadius: 8, padding: '14px 16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
                  <div>
                    <span style={{ fontSize: 13, fontWeight: 600, color: creatorColour(p.promoter) }}>{p.promoter}</span>
                    <span style={{ fontSize: 12, color: '#555', margin: '0 6px' }}>→</span>
                    <span style={{ fontSize: 13, fontWeight: 600, color: creatorColour(p.promoted) }}>{p.promoted}</span>
                  </div>
                  {missing && <span style={{ fontSize: 10, color: '#ef4444', fontWeight: 600, background: '#ef444415', padding: '2px 6px', borderRadius: 4 }}>Missing</span>}
                </div>
                {isEditing ? (
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input
                      autoFocus
                      value={editPairing.value}
                      onChange={e => setEditPairing({ ...editPairing, value: e.target.value })}
                      onKeyDown={e => { if (e.key === 'Enter') savePairing(); if (e.key === 'Escape') setEditPairing(null) }}
                      style={{ flex: 1, background: '#1a1a1a', border: '1px solid #6366f1', borderRadius: 5, padding: '6px 10px', color: '#fff', fontSize: 12 }}
                      placeholder="https://..."
                    />
                    <button onClick={savePairing} style={{ padding: '6px 12px', background: '#6366f1', border: 'none', borderRadius: 5, color: '#fff', fontSize: 12, cursor: 'pointer', fontWeight: 600 }}>Save</button>
                  </div>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ flex: 1, fontSize: 12, color: p.tracking_link ? '#aaa' : '#444', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {p.tracking_link ?? 'No link yet'}
                    </span>
                    <button onClick={() => setEditPairing({ promoter: p.promoter, promoted: p.promoted, value: p.tracking_link ?? '' })}
                      style={{ flexShrink: 0, padding: '4px 10px', background: '#1a1a1a', border: '1px solid #333', borderRadius: 4, fontSize: 11, color: '#888', cursor: 'pointer' }}>
                      Edit
                    </button>
                  </div>
                )}
              </div>
            )
          })}
          {pairings.length === 0 && <div style={{ color: '#444', fontSize: 13 }}>No pairings yet. Add at least 2 creators to generate pairings.</div>}
        </div>
      )}

      {/* ── Lightbox ────────────────────────────────────────────────────────── */}
      {lightbox && <Lightbox url={lightbox} onClose={() => setLightbox(null)} />}

      {/* ── Add Creator Modal ───────────────────────────────────────────────── */}
      {addOpen && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', zIndex: 9000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ background: '#111', border: '1px solid #2a2a2a', borderRadius: 12, padding: '28px 32px', width: 500, maxWidth: '92vw', maxHeight: '85vh', overflowY: 'auto' }}>

            {/* Stage indicator */}
            <div style={{ display: 'flex', gap: 8, marginBottom: 24, alignItems: 'center' }}>
              {[1, 2, 3].map(s => (
                <div key={s} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div style={{
                    width: 28, height: 28, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 12, fontWeight: 700,
                    background: addStage === s ? '#6366f1' : addStage > s ? '#22c55e' : '#1a1a1a',
                    color: addStage >= s ? '#fff' : '#555',
                    border: `1px solid ${addStage >= s ? 'transparent' : '#333'}`,
                  }}>{addStage > s ? '✓' : s}</div>
                  {s < 3 && <div style={{ width: 24, height: 1, background: '#2a2a2a' }} />}
                </div>
              ))}
              <span style={{ fontSize: 13, color: '#888', marginLeft: 8 }}>
                {addStage === 1 ? 'Outbound links' : addStage === 2 ? 'Inbound links' : 'Promo images'}
              </span>
            </div>

            {/* Creator picker (shown on stage 1) */}
            {addStage === 1 && (
              <div style={{ marginBottom: 20 }}>
                <label style={{ fontSize: 12, color: '#888', display: 'block', marginBottom: 6 }}>Creator</label>
                <select
                  value={addName}
                  onChange={e => setAddName(e.target.value)}
                  style={{ width: '100%', background: '#1a1a1a', border: '1px solid #333', borderRadius: 6, padding: '9px 12px', color: '#fff', fontSize: 14 }}
                >
                  <option value="">Select creator…</option>
                  {availableCreators.map(ac => <option key={ac.name} value={ac.name}>{ac.name}</option>)}
                </select>
              </div>
            )}

            {/* Stage 1: outbound tracking links */}
            {addStage === 1 && addName && creators.length > 0 && (
              <>
                <div style={{ fontSize: 13, fontWeight: 600, color: '#fff', marginBottom: 14 }}>Tracking links when <span style={{ color: creatorColour(addName) }}>{addName}</span> promotes…</div>
                {creators.map(c => (
                  <div key={c.creator_name} style={{ marginBottom: 16 }}>
                    <label style={{ fontSize: 12, color: '#aaa', display: 'block', marginBottom: 2, fontWeight: 500 }}>Promoting <span style={{ color: creatorColour(c.creator_name) }}>{c.creator_name}</span></label>
                    <div style={{ fontSize: 11, color: '#555', marginBottom: 6 }}>Go to <span style={{ color: creatorColour(c.creator_name) }}>{c.creator_name}</span>&apos;s page, create a tracking link, and give it to <span style={{ color: creatorColour(addName) }}>{addName}</span> to use when promoting <span style={{ color: creatorColour(c.creator_name) }}>{c.creator_name}</span>. Paste that link here.</div>
                    <input
                      value={addOutbound[c.creator_name] ?? ''}
                      onChange={e => setAddOutbound(prev => ({ ...prev, [c.creator_name]: e.target.value }))}
                      placeholder="https://..."
                      style={{ width: '100%', boxSizing: 'border-box', background: '#1a1a1a', border: `1px solid ${(addOutbound[c.creator_name] ?? '').trim() ? '#333' : '#ef444444'}`, borderRadius: 6, padding: '8px 12px', color: '#fff', fontSize: 13 }}
                    />
                  </div>
                ))}
              </>
            )}

            {addStage === 1 && addName && creators.length === 0 && (
              <div style={{ background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: 8, padding: '14px 16px', marginTop: 4 }}>
                <div style={{ fontSize: 13, color: '#aaa', fontWeight: 600, marginBottom: 4 }}>First creator in the rota</div>
                <div style={{ fontSize: 12, color: '#555' }}>No tracking links needed yet — those get set up when you add more creators. Click <strong style={{ color: '#6366f1' }}>Next</strong> to upload the promo images.</div>
              </div>
            )}

            {/* Stage 2: inbound tracking links */}
            {addStage === 2 && (
              <>
                <div style={{ fontSize: 13, fontWeight: 600, color: '#fff', marginBottom: 14 }}>Tracking links when others promote <span style={{ color: creatorColour(addName) }}>{addName}</span>…</div>
                {creators.map(c => (
                  <div key={c.creator_name} style={{ marginBottom: 16 }}>
                    <label style={{ fontSize: 12, color: '#aaa', display: 'block', marginBottom: 2, fontWeight: 500 }}><span style={{ color: creatorColour(c.creator_name) }}>{c.creator_name}</span> promotes <span style={{ color: creatorColour(addName) }}>{addName}</span></label>
                    <div style={{ fontSize: 11, color: '#555', marginBottom: 6 }}>Go to <span style={{ color: creatorColour(addName) }}>{addName}</span>&apos;s page, create a tracking link, and give it to <span style={{ color: creatorColour(c.creator_name) }}>{c.creator_name}</span> to use when promoting <span style={{ color: creatorColour(addName) }}>{addName}</span>. Paste that link here.</div>
                    <input
                      value={addInbound[c.creator_name] ?? ''}
                      onChange={e => setAddInbound(prev => ({ ...prev, [c.creator_name]: e.target.value }))}
                      placeholder="https://..."
                      style={{ width: '100%', boxSizing: 'border-box', background: '#1a1a1a', border: `1px solid ${(addInbound[c.creator_name] ?? '').trim() ? '#333' : '#ef444444'}`, borderRadius: 6, padding: '8px 12px', color: '#fff', fontSize: 13 }}
                    />
                  </div>
                ))}
              </>
            )}

            {/* Stage 3: promo images */}
            {addStage === 3 && (
              <>
                <div style={{ fontSize: 13, fontWeight: 600, color: '#fff', marginBottom: 14 }}>Promotional images for <span style={{ color: creatorColour(addName) }}>{addName}</span></div>
                {[1, 2, 3].map(idx => (
                  <div key={idx} style={{ marginBottom: 16 }}>
                    <div style={{ fontSize: 12, color: '#888', marginBottom: 6 }}>Image {idx}</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      {imageLoading[idx] ? (
                        <div style={{ flex: 1, padding: '24px 0', background: '#1a1a1a', border: '1px dashed #333', borderRadius: 8, color: '#6366f1', fontSize: 13, textAlign: 'center' }}>
                          Uploading{imageSize[idx] ? ` (${imageSize[idx]})` : '…'}
                        </div>
                      ) : addImages[idx] ? (
                        <>
                          <img src={addImages[idx].url} alt="" style={{ width: 64, height: 64, objectFit: 'cover', borderRadius: 6, border: '1px solid #333' }} />
                          <div style={{ flex: 1 }}>
                            <div style={{ fontSize: 12, color: '#22c55e', marginBottom: 4 }}>✓ Uploaded</div>
                            <button onClick={() => fileRefs[idx - 1].current?.click()} style={{ fontSize: 11, color: '#888', background: 'none', border: '1px solid #333', borderRadius: 4, padding: '3px 8px', cursor: 'pointer' }}>Replace</button>
                          </div>
                        </>
                      ) : (
                        <div style={{ flex: 1 }}>
                          <button onClick={() => fileRefs[idx - 1].current?.click()} style={{ width: '100%', padding: '24px 0', background: '#1a1a1a', border: `1px dashed ${imageErrors[idx] ? '#ef4444' : '#333'}`, borderRadius: 8, color: '#555', fontSize: 13, cursor: 'pointer' }}>
                            Click to upload
                          </button>
                          {imageErrors[idx] && <div style={{ fontSize: 11, color: '#ef4444', marginTop: 4 }}>{imageErrors[idx]}</div>}
                        </div>
                      )}
                      <input ref={fileRefs[idx - 1]} type="file" accept="image/*,image/heic,image/heif" style={{ display: 'none' }} onChange={e => { const f = e.target.files?.[0]; if (f) handleImageUpload(idx, f) }} />
                    </div>
                  </div>
                ))}
              </>
            )}

            {addError && <div style={{ fontSize: 12, color: '#ef4444', marginTop: 8 }}>{addError}</div>}

            {/* Footer buttons */}
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 24 }}>
              <button onClick={() => {
                if (addStage === 1) { setAddOpen(false); return }
                // If no existing rota members, skip stage 2 going back
                if (addStage === 3 && creators.length === 0) { setAddStage(1); return }
                setAddStage(s => s - 1)
              }} style={{ padding: '9px 20px', background: 'none', border: '1px solid #333', borderRadius: 6, color: '#888', fontSize: 13, cursor: 'pointer' }}>
                {addStage > 1 ? '← Back' : 'Cancel'}
              </button>
              {addStage < 3 ? (
                <button
                  disabled={!addName || (addStage === 1 && creators.length > 0 && !stage1Valid()) || (addStage === 2 && !stage2Valid())}
                  onClick={() => {
                    // If no existing rota members, skip stages 1 & 2 — go straight to images
                    if (addStage === 1 && creators.length === 0) { setAddStage(3); return }
                    setAddStage(s => s + 1)
                  }}
                  style={{ padding: '9px 20px', background: '#6366f1', border: 'none', borderRadius: 6, color: '#fff', fontSize: 13, fontWeight: 600, cursor: 'pointer', opacity: (!addName || (addStage === 1 && creators.length > 0 && !stage1Valid()) || (addStage === 2 && !stage2Valid())) ? 0.4 : 1 }}>
                  {addStage === 1 && creators.length === 0 ? 'Next → (skip to images)' : 'Next →'}
                </button>
              ) : (
                <button
                  disabled={!stage3Valid() || addLoading}
                  onClick={confirmAdd}
                  style={{ padding: '9px 20px', background: '#22c55e', border: 'none', borderRadius: 6, color: '#000', fontSize: 13, fontWeight: 700, cursor: 'pointer', opacity: (!stage3Valid() || addLoading) ? 0.4 : 1 }}>
                  {addLoading ? 'Adding…' : 'Confirm'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
