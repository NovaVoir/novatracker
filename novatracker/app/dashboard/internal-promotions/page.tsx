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
  tone?: string
  concept_offset?: number
  leave_date?: string | null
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

interface Caption {
  id: number
  concept_number: number
  tone: string
  format: string
  template_text: string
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

// ─── Progress Ring ────────────────────────────────────────────────────────────

function ProgressRing({ completed, total }: { completed: number; total: number }) {
  const pct  = total === 0 ? 0 : Math.round((completed / total) * 100)
  const r    = 36
  const circ = 2 * Math.PI * r
  const dash = (pct / 100) * circ
  const done = pct === 100
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: 24 }}>
      <div style={{ position: 'relative', width: 100, height: 100 }}>
        <svg width="100" height="100" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r={r} fill="none" stroke="#1e1e1e" strokeWidth="8" />
          <circle cx="50" cy="50" r={r} fill="none" stroke={done ? '#22c55e' : '#6366f1'} strokeWidth="8"
            strokeDasharray={`${dash} ${circ - dash}`} strokeLinecap="round" transform="rotate(-90 50 50)" />
        </svg>
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <span style={{ fontSize: 20, fontWeight: 800, color: done ? '#22c55e' : '#fff' }}>{pct}%</span>
        </div>
      </div>
      {done && (
        <div style={{ marginTop: 10, background: '#22c55e18', border: '1px solid #22c55e44', borderRadius: 8, padding: '8px 20px', color: '#22c55e', fontWeight: 700, fontSize: 14 }}>
          ✓ All posts scheduled for today
        </div>
      )}
    </div>
  )
}

// ─── Main page ────────────────────────────────────────────────────────────────

// MODEL_COLORS imported but unused — kept to avoid import error if used elsewhere
void MODEL_COLORS

export default function InternalPromotions() {
  const [view, setView]           = useState<'board' | 'calendar' | 'pairings' | 'models' | 'tracker'>('board')
  const [boardOffset, setBoardOffset] = useState(1)
  const [trackerMonth, setTrackerMonth] = useState(() => new Date().toISOString().slice(0, 7))
  const [monthTasks, setMonthTasks]   = useState<Task[]>([])
  const [trackerDay, setTrackerDay]   = useState<string | null>(null)
  const [creators, setCreators]           = useState<RotaCreator[]>([])
  const [pairings, setPairings]           = useState<Pairing[]>([])
  const [images, setImages]               = useState<PromoImage[]>([])
  const [tasks, setTasks]                 = useState<Task[]>([])
  const [activeCreators, setActiveCreators] = useState<Array<{ name: string; color: string; photo_url: string | null }>>([])
  const [captions, setCaptions]           = useState<Caption[]>([])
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
  const [addTone, setAddTone]       = useState('')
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

  // Edit creator modal state
  const [editCreator, setEditCreator]           = useState<RotaCreator | null>(null)
  const [editTone, setEditTone]                 = useState('')
  const [editMmSchedule, setEditMmSchedule]     = useState<'MWF' | 'TTS'>('MWF')
  const [editOutbound, setEditOutbound]         = useState<Record<string, string>>({})
  const [editInbound, setEditInbound]           = useState<Record<string, string>>({})
  const [editImages, setEditImages]             = useState<Record<number, { url: string }>>({})
  const [editLoading, setEditLoading]           = useState(false)
  const [editError, setEditError]               = useState('')
  const [editImageLoading, setEditImageLoading] = useState<Record<number, boolean>>({})
  const [editImageErrors, setEditImageErrors]   = useState<Record<number, string>>({})
  const editFileRefs = [useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null)]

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
        addTone,
        addStage,
        addOutbound,
        addInbound,
        addImages: Object.fromEntries(
          Object.entries(addImages)
            .filter(([, v]) => v.url)
            .map(([k, v]) => [k, { url: v.url }])
        ),
      }
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
      setHasDraft(true)
    } catch { /* ignore */ }
  }, [addOpen, addName, addTone, addStage, addOutbound, addInbound, addImages])

  const today     = todayStr()
  const schedDate = addDays(today, boardOffset)

  const loadTasks = useCallback(async (date: string) => {
    const tasksRes = await fetch(`/api/promotions/tasks?date=${date}`).then(r => r.json())
    setTasks(Array.isArray(tasksRes) ? tasksRes : [])
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    const [rotaRes, tasksRes, captionsRes] = await Promise.all([
      fetch('/api/promotions/rota').then(r => r.json()),
      fetch(`/api/promotions/tasks?date=${addDays(today, boardOffset)}`).then(r => r.json()),
      fetch('/api/promotions/captions').then(r => r.json()),
    ])
    setCreators(rotaRes.creators ?? [])
    setPairings(rotaRes.pairings ?? [])
    setImages(rotaRes.images ?? [])
    setActiveCreators(rotaRes.activeCreators ?? [])
    setTasks(Array.isArray(tasksRes) ? tasksRes : [])
    setCaptions(Array.isArray(captionsRes) ? captionsRes : [])
    setLoading(false)
    // Seed captions DB if empty (fire-and-forget)
    fetch('/api/promotions/captions', { method: 'POST' }).catch(() => {/* ignore */})
  }, [today, boardOffset])

  useEffect(() => { load() }, [load])

  // Reload tasks when board date changes without full reload
  useEffect(() => {
    loadTasks(addDays(today, boardOffset))
  }, [boardOffset, today, loadTasks])

  // Load month tasks when tracker is open or month changes
  // We fetch the current month AND the next month's first day, because tasks are
  // stored 1 day ahead (work done on day 31 is saved under day 1 of next month)
  useEffect(() => {
    if (view !== 'tracker') return
    const [y, m] = trackerMonth.split('-').map(Number)
    const nextMonth = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`
    Promise.all([
      fetch(`/api/promotions/tasks?month=${trackerMonth}`).then(r => r.json()),
      fetch(`/api/promotions/tasks?month=${nextMonth}`).then(r => r.json()),
    ]).then(([cur, nxt]) => {
      const combined = [...(Array.isArray(cur) ? cur : []), ...(Array.isArray(nxt) ? nxt : [])]
      setMonthTasks(combined)
    })
  }, [view, trackerMonth])

  // ── Helpers ──────────────────────────────────────────────────────────────────

  function getTask(promoter: string, date = schedDate): Task {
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
      const without = prev.filter(t => !(t.promoter === promoter && t.date === schedDate))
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

  function getCaption(promoterTone: string, promoted: string, link: string | null, dOff: number, conceptOffset: number, format: 'feed' | 'dm'): string {
    const concept = ((dOff + conceptOffset) % 12) + 1
    const cap = captions.find(c => c.concept_number === concept && c.tone === promoterTone && c.format === format)
    if (!cap) return ''
    return cap.template_text
      .replace(/\[NAME\]/g, promoted)
      .replace(/\[LINK\]/g, link ?? '[tracking link]')
  }

  // Monthly tracker helpers
  function creatorsActiveOn(dateStr: string): RotaCreator[] {
    return creators.filter(cr => {
      if (cr.join_date && dateStr < cr.join_date) return false
      if (cr.leave_date && dateStr > cr.leave_date) return false
      return true
    })
  }

  function dayCompletion(dateStr: string): { pct: number; done: number; total: number } {
    const active = creatorsActiveOn(dateStr)
    if (active.length === 0) return { pct: 0, done: 0, total: 0 }
    // Tasks are saved under schedDate (1 day ahead), so the work done on dateStr
    // is stored under dateStr+1
    const taskDate = addDays(dateStr, 1)
    let total = 0, done = 0
    for (const cr of active) {
      total++ // feed post
      const task = monthTasks.find(t => t.promoter === cr.creator_name && t.date === taskDate)
      if (task?.feed_post_done) done++
      if (isMmDay(cr.mm_schedule, taskDate)) {
        total++
        if (task?.mass_message_done) done++
      }
    }
    const pct = total === 0 ? 0 : Math.round((done / total) * 100)
    return { pct, done, total }
  }

  async function downloadImg(url: string) {
    try {
      const res  = await fetch(url)
      const blob = await res.blob()
      const a    = document.createElement('a')
      a.href     = URL.createObjectURL(blob)
      a.download = url.split('/').pop()?.split('?')[0] ?? 'promo.jpg'
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    } catch { /* ignore */ }
  }

  // ── Edit creator modal ───────────────────────────────────────────────────────

  function openEdit(cr: RotaCreator) {
    setEditCreator(cr)
    setEditTone(cr.tone ?? 'A')
    setEditMmSchedule(cr.mm_schedule)
    const ob: Record<string, string> = {}
    creators.forEach(other => {
      if (other.creator_name === cr.creator_name) return
      const p = pairings.find(p => p.promoter === cr.creator_name && p.promoted === other.creator_name)
      ob[other.creator_name] = p?.tracking_link ?? ''
    })
    setEditOutbound(ob)
    const ib: Record<string, string> = {}
    creators.forEach(other => {
      if (other.creator_name === cr.creator_name) return
      const p = pairings.find(p => p.promoter === other.creator_name && p.promoted === cr.creator_name)
      ib[other.creator_name] = p?.tracking_link ?? ''
    })
    setEditInbound(ib)
    const imgs: Record<number, { url: string }> = {}
    ;[1, 2, 3].forEach(idx => {
      const img = images.find(i => i.creator_name === cr.creator_name && i.image_index === idx)
      if (img) imgs[idx] = { url: img.image_url }
    })
    setEditImages(imgs)
    setEditError('')
    setEditImageErrors({})
  }

  async function handleEditImageUpload(idx: number, file: File) {
    if (!editCreator) return
    setEditImageLoading(prev => ({ ...prev, [idx]: true }))
    setEditImageErrors(prev => ({ ...prev, [idx]: '' }))
    try {
      const compressed = await compressImage(file)
      const form = new FormData()
      form.append('file', compressed, `edit-${Date.now()}.jpg`)
      form.append('modelName', editCreator.creator_name)
      const res = await fetch('/api/upload-photo', { method: 'POST', body: form })
      if (!res.ok) {
        const txt = await res.text()
        throw new Error(`HTTP ${res.status}: ${txt.slice(0, 120)}`)
      }
      const { url, error } = await res.json()
      if (error) throw new Error(error)
      setEditImages(prev => ({ ...prev, [idx]: { url } }))
    } catch (e) {
      setEditImageErrors(prev => ({ ...prev, [idx]: (e as Error).message }))
    } finally {
      setEditImageLoading(prev => ({ ...prev, [idx]: false }))
    }
  }

  async function saveEdit() {
    if (!editCreator) return
    setEditLoading(true)
    setEditError('')
    try {
      const rotaRes = await fetch('/api/promotions/rota', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ creator_name: editCreator.creator_name, tone: editTone, mm_schedule: editMmSchedule }),
      })
      if (!rotaRes.ok) throw new Error('Failed to update creator settings')

      for (const [promoted, link] of Object.entries(editOutbound)) {
        if (!link) continue
        await fetch('/api/promotions/rota', {
          method: 'PATCH',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ promoter: editCreator.creator_name, promoted, tracking_link: link }),
        })
      }

      for (const [promoter, link] of Object.entries(editInbound)) {
        if (!link) continue
        await fetch('/api/promotions/rota', {
          method: 'PATCH',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ promoter, promoted: editCreator.creator_name, tracking_link: link }),
        })
      }

      for (const [idxStr, img] of Object.entries(editImages)) {
        const idx = parseInt(idxStr)
        await fetch('/api/promotions/images', {
          method: 'PUT',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ creator_name: editCreator.creator_name, image_index: idx, image_url: img.url }),
        })
      }

      await load()
      setEditCreator(null)
    } catch (e) {
      setEditError((e as Error).message)
    } finally {
      setEditLoading(false)
    }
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
          setAddTone(draft.addTone ?? '')
          setAddStage(draft.addStage ?? 1)
          setAddOutbound(draft.addOutbound ?? {})
          setAddInbound(draft.addInbound ?? {})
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
    setAddTone('')
    setAddOutbound({})
    setAddInbound({})
    setAddImages({})
    setAddStage(1)
    setAddOpen(true)
  }

  // Stage 1: creator + tone
  function stage1Valid() {
    return !!(addName && addTone)
  }

  // Stage 2: outbound tracking links
  function stage2Valid() {
    return creators.every(c => (addOutbound[c.creator_name] ?? '').trim().length > 0)
  }

  // Stage 3: inbound tracking links
  function stage3Valid() {
    return creators.every(c => (addInbound[c.creator_name] ?? '').trim().length > 0)
  }

  // Stage 4: promo images
  function stage4Valid() {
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
    try {
      return await canvasCompress(file)
    } catch (e) {
      if ((e as Error).message !== '__canvas_failed__') throw e
    }

    try {
      const heic2any = (await import('heic2any')).default
      const result   = await heic2any({ blob: file, toType: 'image/jpeg', quality: 0.85 })
      const jpeg     = Array.isArray(result) ? result[0] : result
      try {
        return await canvasCompress(jpeg)
      } catch {
        return jpeg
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
      const mwfCount = creators.filter(c => c.mm_schedule === 'MWF').length
      const ttsCount = creators.filter(c => c.mm_schedule === 'TTS').length
      const mm_schedule: 'MWF' | 'TTS' = mwfCount <= ttsCount ? 'MWF' : 'TTS'

      const toneCount  = creators.filter(c => c.tone === addTone).length
      const outbound   = creators.map(c => ({ promoter: addName, promoted: c.creator_name, tracking_link: addOutbound[c.creator_name] }))
      const inbound    = creators.map(c => ({ promoter: c.creator_name, promoted: addName, tracking_link: addInbound[c.creator_name] }))
      const imgs       = [1, 2, 3].map(i => ({ image_index: i, image_url: addImages[i].url }))

      const res = await fetch('/api/promotions/rota', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ creator_name: addName, mm_schedule, outbound, inbound, images: imgs, tone: addTone || 'A', concept_offset: toneCount }),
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

  const d = dayOffset(schedDate)
  const N = creators.length

  // Task board rows
  const boardRows = creators.map((cr, i) => {
    const promoted      = getPromotion(creators, i, d)
    const imgIdx        = getImageIdx(creators.find(c => c.creator_name === promoted) ?? cr, d)
    const image         = getImage(promoted, imgIdx)
    const pairing       = getPairing(cr.creator_name, promoted)
    const task          = getTask(cr.creator_name)
    const mmToday       = isMmDay(cr.mm_schedule, schedDate)
    const feedDone      = task.feed_post_done
    const mmDone        = task.mass_message_done
    const complete      = feedDone && (!mmToday || mmDone)
    const tone          = cr.tone ?? 'A'
    // Use rota position (i) as offset so each creator lands on a different concept on the same day
    const feedCaption   = getCaption(tone, promoted, pairing?.tracking_link ?? null, d, i, 'feed')
    const dmCaption     = getCaption(tone, promoted, pairing?.tracking_link ?? null, d, i, 'dm')
    return { promoter: cr.creator_name, promoted, image, pairing, mmToday, feedDone, mmDone, complete, feedCaption, dmCaption }
  })

  return (
    <div style={{ padding: '24px 32px', maxWidth: 1100, margin: '0 auto', color: '#e5e5e5', fontFamily: 'inherit' }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 28 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700, color: '#fff', margin: 0 }}>Internal Promotions</h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 4 }}>
            <button onClick={() => setBoardOffset(o => o - 1)} style={{ padding: '3px 10px', background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: 5, color: '#888', cursor: 'pointer', fontSize: 14, lineHeight: 1 }}>‹</button>
            <span style={{ fontSize: 13, color: '#555' }}>{fmtDate(schedDate)} · 1:00 AM UK / 9:00 AM PH · {N} creators</span>
            <button onClick={() => setBoardOffset(o => o + 1)} style={{ padding: '3px 10px', background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: 5, color: '#888', cursor: 'pointer', fontSize: 14, lineHeight: 1 }}>›</button>
            {boardOffset !== 1 && (
              <button onClick={() => setBoardOffset(1)} style={{ padding: '3px 8px', background: '#6366f118', border: '1px solid #6366f133', borderRadius: 5, color: '#a5b4fc', cursor: 'pointer', fontSize: 11, fontWeight: 600 }}>Today +1</button>
            )}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {(['board', 'calendar', 'pairings', 'models', 'tracker'] as const).map(v => (
            <button key={v} onClick={() => setView(v)} style={{
              padding: '7px 16px', borderRadius: 6, fontSize: 13, fontWeight: 500, cursor: 'pointer', border: 'none',
              background: view === v ? '#6366f1' : '#1a1a1a',
              color: view === v ? '#fff' : '#888',
            }}>
              {v === 'board' ? 'Task Board' : v === 'calendar' ? '7-Day Calendar' : v === 'pairings' ? 'Pairings' : v === 'models' ? 'Models' : 'Monthly Tracker'}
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

          {/* Progress ring */}
          {(() => {
            const totalTasks = boardRows.reduce((s, r) => s + 1 + (r.mmToday ? 1 : 0), 0)
            const doneTasks  = boardRows.reduce((s, r) => s + (r.feedDone ? 1 : 0) + (r.mmToday && r.mmDone ? 1 : 0), 0)
            return <ProgressRing completed={doneTasks} total={totalTasks} />
          })()}

          {boardRows.map(row => (
            <div key={row.promoter} style={{
              background: row.complete ? 'rgba(34,197,94,0.07)' : '#111',
              border: `1px solid ${row.complete ? '#22c55e44' : '#1e1e1e'}`,
              borderRadius: 10, padding: '18px 20px',
            }}>
              {/* Header */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
                <div style={{ fontSize: 15, fontWeight: 700, color: creatorColour(row.promoter) }}>{row.promoter}</div>
                <div style={{ fontSize: 13, color: '#555' }}>→ promoting</div>
                <div style={{ fontSize: 15, fontWeight: 700, color: creatorColour(row.promoted) }}>{row.promoted}</div>
                <div style={{ marginLeft: 'auto', display: 'flex', gap: 8, alignItems: 'center' }}>
                  {row.mmToday && (
                    <span style={{ fontSize: 11, fontWeight: 700, background: '#f59e0b18', color: '#f59e0b', border: '1px solid #f59e0b44', borderRadius: 20, padding: '3px 10px' }}>MM Day</span>
                  )}
                </div>
              </div>
              {/* Schedule label */}
              <div style={{ fontSize: 11, fontWeight: 700, color: '#6366f1', background: '#6366f10d', border: '1px solid #6366f122', borderRadius: 5, padding: '4px 10px', display: 'inline-block', marginBottom: 14, letterSpacing: '0.03em' }}>
                📅 Schedule for {fmtDate(schedDate)} · 1:00 AM UK / 9:00 AM PH
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: 20, alignItems: 'start' }}>
                {/* Image col */}
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                  {row.image ? (
                    <>
                      <img src={row.image.image_url} alt="" onClick={() => setLightbox(row.image!.image_url)}
                        style={{ width: 72, height: 72, objectFit: 'cover', borderRadius: 8, cursor: 'pointer', border: '1px solid #333' }} />
                      <button onClick={() => downloadImg(row.image!.image_url)}
                        style={{ fontSize: 10, color: '#6366f1', background: '#6366f118', border: '1px solid #6366f133', borderRadius: 4, padding: '3px 8px', cursor: 'pointer' }}>
                        ↓ Download
                      </button>
                    </>
                  ) : (
                    <div style={{ width: 72, height: 72, background: '#1a1a1a', borderRadius: 8, border: '1px dashed #333', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, color: '#444', textAlign: 'center' }}>No img</div>
                  )}
                </div>

                {/* Content col */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>

                  {/* Feed Caption */}
                  {row.feedCaption && (
                    <div style={{ background: '#6366f10d', border: '1px solid #6366f122', borderRadius: 8, padding: '10px 14px' }}>
                      <div style={{ fontSize: 10, fontWeight: 800, color: '#6366f1', letterSpacing: '0.07em', textTransform: 'uppercase', marginBottom: 6 }}>Feed Caption</div>
                      <div style={{ fontSize: 12, color: '#ccc', lineHeight: 1.6, whiteSpace: 'pre-wrap', marginBottom: 8 }}>{row.feedCaption}</div>
                      <button onClick={() => copy(row.feedCaption, `feed-${row.promoter}`)}
                        style={{ fontSize: 11, padding: '4px 12px', background: copied === `feed-${row.promoter}` ? '#22c55e22' : '#1a1a1a', border: `1px solid ${copied === `feed-${row.promoter}` ? '#22c55e44' : '#333'}`, borderRadius: 5, color: copied === `feed-${row.promoter}` ? '#22c55e' : '#888', cursor: 'pointer', fontWeight: 600 }}>
                        {copied === `feed-${row.promoter}` ? '✓ Copied' : 'Copy caption'}
                      </button>
                    </div>
                  )}

                  {/* Tracking link */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ fontSize: 10, fontWeight: 700, color: '#555', textTransform: 'uppercase', letterSpacing: '0.07em', flexShrink: 0 }}>Link:</div>
                    {row.pairing?.tracking_link ? (
                      <>
                        <span style={{ fontSize: 12, color: '#777', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>{row.pairing.tracking_link}</span>
                        <button onClick={() => copy(row.pairing!.tracking_link!, `link-${row.promoter}`)}
                          style={{ flexShrink: 0, fontSize: 11, padding: '3px 10px', background: copied === `link-${row.promoter}` ? '#22c55e22' : '#1a1a1a', border: `1px solid ${copied === `link-${row.promoter}` ? '#22c55e44' : '#333'}`, borderRadius: 4, color: copied === `link-${row.promoter}` ? '#22c55e' : '#888', cursor: 'pointer' }}>
                          {copied === `link-${row.promoter}` ? '✓ Copied' : 'Copy'}
                        </button>
                      </>
                    ) : (
                      <span style={{ fontSize: 12, color: '#ef444488' }}>Missing — add in Pairings tab</span>
                    )}
                  </div>

                  {/* MM Section */}
                  {row.mmToday && (
                    <div style={{ background: '#f59e0b0d', border: '1px solid #f59e0b22', borderRadius: 8, padding: '10px 14px' }}>
                      <div style={{ fontSize: 10, fontWeight: 800, color: '#f59e0b', letterSpacing: '0.07em', textTransform: 'uppercase', marginBottom: 6 }}>Mass Message Caption</div>
                      {row.dmCaption && (
                        <>
                          <div style={{ fontSize: 12, color: '#ccc', lineHeight: 1.6, marginBottom: 8 }}>{row.dmCaption}</div>
                          <button onClick={() => copy(row.dmCaption, `dm-${row.promoter}`)}
                            style={{ fontSize: 11, padding: '4px 12px', background: copied === `dm-${row.promoter}` ? '#22c55e22' : '#1a1a1a', border: `1px solid ${copied === `dm-${row.promoter}` ? '#22c55e44' : '#333'}`, borderRadius: 5, color: copied === `dm-${row.promoter}` ? '#22c55e' : '#888', cursor: 'pointer', fontWeight: 600, marginBottom: 10, display: 'block' }}>
                            {copied === `dm-${row.promoter}` ? '✓ Copied' : 'Copy caption'}
                          </button>
                        </>
                      )}
                      {/* Send to / Exclude lists */}
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 10 }}>
                        <div style={{ background: '#16a34a0d', border: '1px solid #16a34a22', borderRadius: 6, padding: '7px 10px' }}>
                          <div style={{ fontSize: 9, fontWeight: 800, color: '#4ade80', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 5 }}>✓ Include</div>
                          {['Following', 'Low spenders', 'Medium spenders'].map(l => (
                            <div key={l} style={{ fontSize: 11, color: '#86efac', marginBottom: 2 }}>· {l}</div>
                          ))}
                        </div>
                        <div style={{ background: '#dc26260d', border: '1px solid #dc262622', borderRadius: 6, padding: '7px 10px' }}>
                          <div style={{ fontSize: 9, fontWeight: 800, color: '#f87171', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 5 }}>✕ Exclude</div>
                          {['High spenders', 'Whales', 'Active chats'].map(l => (
                            <div key={l} style={{ fontSize: 11, color: '#fca5a5', marginBottom: 2 }}>· {l}</div>
                          ))}
                        </div>
                      </div>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13 }}>
                        <input type="checkbox" checked={row.mmDone} onChange={() => toggleTask(row.promoter, 'mass_message_done')}
                          style={{ width: 15, height: 15, accentColor: '#f59e0b', cursor: 'pointer' }} />
                        <span style={{ color: row.mmDone ? '#22c55e' : '#aaa' }}>Mass message sent</span>
                      </label>
                    </div>
                  )}

                  {/* Feed post checkbox */}
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13 }}>
                    <input type="checkbox" checked={row.feedDone} onChange={() => toggleTask(row.promoter, 'feed_post_done')}
                      style={{ width: 15, height: 15, accentColor: '#6366f1', cursor: 'pointer' }} />
                    <span style={{ color: row.feedDone ? '#22c55e' : '#aaa' }}>Feed post scheduled</span>
                  </label>
                </div>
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

                <div style={{ padding: '8px 6px', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {promos.map(p => (
                    <div key={p.promoter} style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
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

      {/* ── Models ──────────────────────────────────────────────────────────── */}
      {!loading && view === 'models' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 16 }}>
          {creators.length === 0 && <div style={{ color: '#444', fontSize: 13 }}>No creators in the rota yet.</div>}
          {creators.map(cr => {
            const ac = activeCreators.find(a => a.name === cr.creator_name)
            const photoUrl = ac?.photo_url ?? null
            const colour = creatorColour(cr.creator_name)
            const toneLabels: Record<string, string> = { A: 'Soft', B: 'Bubbly', C: 'Playful', D: 'Sweet', E: 'Cool' }
            const tone = cr.tone ?? 'A'
            return (
              <div key={cr.creator_name} style={{ background: '#111', border: '1px solid #1e1e1e', borderRadius: 12, overflow: 'hidden' }}>
                <div style={{ width: '100%', aspectRatio: '1', background: '#1a1a1a' }}>
                  {photoUrl ? (
                    <img src={photoUrl} alt={cr.creator_name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 48, fontWeight: 800, color: colour, opacity: 0.3 }}>
                      {cr.creator_name.charAt(0).toUpperCase()}
                    </div>
                  )}
                </div>
                <div style={{ padding: '14px 14px 16px' }}>
                  <div style={{ fontSize: 15, fontWeight: 800, color: colour, marginBottom: 8, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{cr.creator_name}</div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
                    <span style={{ fontSize: 11, fontWeight: 700, padding: '3px 8px', borderRadius: 20, background: '#6366f118', border: '1px solid #6366f133', color: '#a5b4fc' }}>{toneLabels[tone] ?? tone}</span>
                    <span style={{ fontSize: 11, fontWeight: 700, padding: '3px 8px', borderRadius: 20, background: '#f59e0b18', border: '1px solid #f59e0b33', color: '#fbbf24' }}>{cr.mm_schedule}</span>
                  </div>
                  <button onClick={() => openEdit(cr)}
                    style={{ width: '100%', padding: '8px 0', background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: 7, color: '#888', fontWeight: 600, fontSize: 13, cursor: 'pointer' }}>
                    Edit
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* ── Monthly Tracker ─────────────────────────────────────────────────── */}
      {!loading && view === 'tracker' && (() => {
        const [year, month] = trackerMonth.split('-').map(Number)
        const firstDay = new Date(Date.UTC(year, month - 1, 1))
        const lastDay  = new Date(Date.UTC(year, month, 0))
        const daysInMonth = lastDay.getUTCDate()
        // ISO week: Mon=1 … Sun=7; getUTCDay() returns Sun=0
        const startDow = (firstDay.getUTCDay() + 6) % 7 // Mon-based: 0=Mon, 6=Sun

        const prevMonth = () => {
          const d = new Date(Date.UTC(year, month - 2, 1))
          setTrackerMonth(d.toISOString().slice(0, 7))
          setTrackerDay(null)
        }
        const nextMonth = () => {
          const d = new Date(Date.UTC(year, month, 1))
          setTrackerMonth(d.toISOString().slice(0, 7))
          setTrackerDay(null)
        }
        const monthLabel = firstDay.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })

        const cells: (string | null)[] = Array(startDow).fill(null)
        for (let d = 1; d <= daysInMonth; d++) {
          cells.push(`${trackerMonth}-${String(d).padStart(2, '0')}`)
        }
        while (cells.length % 7 !== 0) cells.push(null)

        return (
          <div>
            {/* Month nav */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 20 }}>
              <button onClick={prevMonth} style={{ padding: '6px 14px', background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: 6, color: '#888', cursor: 'pointer', fontSize: 15 }}>‹</button>
              <span style={{ fontSize: 17, fontWeight: 700, color: '#fff', flex: 1, textAlign: 'center' }}>{monthLabel}</span>
              <button onClick={nextMonth} style={{ padding: '6px 14px', background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: 6, color: '#888', cursor: 'pointer', fontSize: 15 }}>›</button>
            </div>

            {/* Day-of-week headers */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, marginBottom: 4 }}>
              {['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d => (
                <div key={d} style={{ textAlign: 'center', fontSize: 11, fontWeight: 700, color: '#444', padding: '4px 0', textTransform: 'uppercase', letterSpacing: '0.07em' }}>{d}</div>
              ))}
            </div>

            {/* Calendar grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4 }}>
              {cells.map((dateStr, ci) => {
                if (!dateStr) return <div key={ci} />
                const { pct, total } = dayCompletion(dateStr)
                const isToday = dateStr === today
                const isSelected = dateStr === trackerDay
                const isFuture = dateStr > today
                const dayNum = parseInt(dateStr.split('-')[2])
                const bgColor = isFuture ? 'transparent'
                  : total === 0 ? '#0d0d0d'
                  : pct === 100 ? '#16a34a18'
                  : pct >= 50   ? '#f59e0b18'
                  : '#ef444418'
                const borderColor = isSelected ? '#6366f1'
                  : isToday ? '#6366f155'
                  : isFuture ? '#1a1a1a'
                  : total === 0 ? '#1e1e1e'
                  : pct === 100 ? '#16a34a44'
                  : pct >= 50   ? '#f59e0b44'
                  : '#ef444444'
                const pctColor = isFuture ? '#333'
                  : total === 0 ? '#444'
                  : pct === 100 ? '#4ade80'
                  : pct >= 50   ? '#fbbf24'
                  : '#f87171'
                return (
                  <div key={dateStr} onClick={() => !isFuture && setTrackerDay(isSelected ? null : dateStr)}
                    style={{ background: bgColor, border: `1px solid ${borderColor}`, borderRadius: 8, padding: '8px 6px', textAlign: 'center', cursor: isFuture ? 'default' : 'pointer', minHeight: 60, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                    <div style={{ fontSize: 14, fontWeight: 700, color: isToday ? '#a5b4fc' : '#ccc' }}>{dayNum}</div>
                    {!isFuture && total > 0 && (
                      <div style={{ fontSize: 12, fontWeight: 800, color: pctColor }}>{pct}%</div>
                    )}
                    {!isFuture && total === 0 && (
                      <div style={{ fontSize: 10, color: '#333' }}>—</div>
                    )}
                  </div>
                )
              })}
            </div>

            {/* Legend */}
            <div style={{ display: 'flex', gap: 16, marginTop: 16, flexWrap: 'wrap' }}>
              {[
                { color: '#4ade80', border: '#16a34a44', label: '100% complete' },
                { color: '#fbbf24', border: '#f59e0b44', label: '50–99%' },
                { color: '#f87171', border: '#ef444444', label: '1–49%' },
                { color: '#444',    border: '#1e1e1e',   label: 'No data' },
              ].map(l => (
                <div key={l.label} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <div style={{ width: 12, height: 12, borderRadius: 3, background: l.color + '22', border: `1px solid ${l.border}` }} />
                  <span style={{ fontSize: 11, color: '#555' }}>{l.label}</span>
                </div>
              ))}
            </div>

            {/* Day detail panel */}
            {trackerDay && (() => {
              const active = creatorsActiveOn(trackerDay)
              const dOff   = dayOffset(trackerDay)
              return (
                <div style={{ marginTop: 20, background: '#0d0d0d', border: '1px solid #2a2a2a', borderRadius: 10, padding: '18px 20px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', marginBottom: 16 }}>
                    <span style={{ fontSize: 15, fontWeight: 700, color: '#fff', flex: 1 }}>{fmtDate(trackerDay)}</span>
                    <button onClick={() => setTrackerDay(null)} style={{ background: 'none', border: 'none', color: '#555', fontSize: 18, cursor: 'pointer' }}>✕</button>
                  </div>
                  {active.length === 0 && <div style={{ color: '#444', fontSize: 13 }}>No creators active on this date.</div>}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {active.map((cr, i) => {
                      const taskLookupDate = addDays(trackerDay, 1)
                      const task     = monthTasks.find(t => t.promoter === cr.creator_name && t.date === taskLookupDate)
                      const mmDay    = isMmDay(cr.mm_schedule, taskLookupDate)
                      const promoted = getPromotion(active, i, dOff)
                      const feedDone = task?.feed_post_done ?? false
                      const mmDone   = task?.mass_message_done ?? false
                      return (
                        <div key={cr.creator_name} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', background: '#111', border: '1px solid #1e1e1e', borderRadius: 8 }}>
                          <div style={{ fontSize: 13, fontWeight: 700, color: creatorColour(cr.creator_name), flex: 1, minWidth: 80 }}>{cr.creator_name}</div>
                          <div style={{ fontSize: 12, color: '#555', flex: 2 }}>
                            <span style={{ color: feedDone ? '#4ade80' : '#555' }}>{feedDone ? '✓' : '✗'}</span>
                            <span style={{ marginLeft: 4, color: '#555' }}>Feed</span>
                            {promoted && <span style={{ color: '#444', marginLeft: 4 }}>→ <span style={{ color: creatorColour(promoted) }}>{promoted}</span></span>}
                          </div>
                          {mmDay && (
                            <div style={{ fontSize: 12 }}>
                              <span style={{ color: mmDone ? '#fbbf24' : '#555' }}>{mmDone ? '✓' : '✗'}</span>
                              <span style={{ color: '#555', marginLeft: 4 }}>MM</span>
                            </div>
                          )}
                          {!mmDay && <div style={{ fontSize: 11, color: '#2a2a2a' }}>No MM</div>}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })()}
          </div>
        )
      })()}

      {/* ── Lightbox ────────────────────────────────────────────────────────── */}
      {lightbox && <Lightbox url={lightbox} onClose={() => setLightbox(null)} />}

      {/* ── Edit Creator Modal ──────────────────────────────────────────────── */}
      {editCreator && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', zIndex: 9000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <div style={{ background: '#0d0d0d', border: '1px solid #2a2a2a', borderRadius: 12, width: '100%', maxWidth: 560, maxHeight: '90vh', overflowY: 'auto', padding: 28 }}>
            <div style={{ display: 'flex', alignItems: 'center', marginBottom: 24 }}>
              <h2 style={{ flex: 1, margin: 0, fontSize: 18, fontWeight: 800, color: creatorColour(editCreator.creator_name) }}>Edit — {editCreator.creator_name}</h2>
              <button onClick={() => setEditCreator(null)} style={{ background: 'none', border: 'none', color: '#555', fontSize: 20, cursor: 'pointer', lineHeight: 1 }}>✕</button>
            </div>

            {/* MM Schedule */}
            <div style={{ marginBottom: 20 }}>
              <label style={{ fontSize: 12, color: '#888', display: 'block', marginBottom: 8 }}>MM Schedule</label>
              <div style={{ display: 'flex', gap: 8 }}>
                {(['MWF', 'TTS'] as const).map(s => (
                  <button key={s} onClick={() => setEditMmSchedule(s)}
                    style={{ flex: 1, padding: '8px 0', borderRadius: 6, border: `1px solid ${editMmSchedule === s ? '#6366f1' : '#2a2a2a'}`, background: editMmSchedule === s ? '#6366f118' : '#1a1a1a', color: editMmSchedule === s ? '#a5b4fc' : '#777', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>
                    {s === 'MWF' ? 'Mon / Wed / Fri' : 'Tue / Thu / Sat'}
                  </button>
                ))}
              </div>
            </div>

            {/* Tone */}
            <div style={{ marginBottom: 20 }}>
              <label style={{ fontSize: 12, color: '#888', display: 'block', marginBottom: 8 }}>Tone profile</label>
              {[
                { value: 'A', label: 'Soft',    desc: 'warm, reserved, genuine' },
                { value: 'B', label: 'Bubbly',  desc: 'expressive, enthusiastic, emoji-heavy' },
                { value: 'C', label: 'Playful', desc: 'casual, brief, lighthearted' },
                { value: 'D', label: 'Sweet',   desc: 'warm, conversational, affectionate' },
                { value: 'E', label: 'Cool',    desc: 'understated, confident, minimal' },
              ].map(opt => (
                <label key={opt.value} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', marginBottom: 6, borderRadius: 6, cursor: 'pointer', background: editTone === opt.value ? '#6366f118' : '#1a1a1a', border: `1px solid ${editTone === opt.value ? '#6366f1' : '#2a2a2a'}` }}>
                  <input type="radio" name="editTone" value={opt.value} checked={editTone === opt.value} onChange={() => setEditTone(opt.value)} style={{ accentColor: '#6366f1' }} />
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: editTone === opt.value ? '#a5b4fc' : '#ccc' }}>{opt.label}</div>
                    <div style={{ fontSize: 11, color: '#555' }}>{opt.desc}</div>
                  </div>
                </label>
              ))}
            </div>

            {/* Outbound links */}
            {creators.filter(c => c.creator_name !== editCreator.creator_name).length > 0 && (
              <div style={{ marginBottom: 20 }}>
                <label style={{ fontSize: 12, color: '#888', display: 'block', marginBottom: 8 }}>Outbound tracking links <span style={{ color: '#444' }}>(you promote them)</span></label>
                {creators.filter(c => c.creator_name !== editCreator.creator_name).map(other => (
                  <div key={other.creator_name} style={{ marginBottom: 8 }}>
                    <div style={{ fontSize: 11, color: '#666', marginBottom: 4 }}>{other.creator_name}</div>
                    <input value={editOutbound[other.creator_name] ?? ''} onChange={e => setEditOutbound(prev => ({ ...prev, [other.creator_name]: e.target.value }))}
                      placeholder="https://onlyfans.com/..."
                      style={{ width: '100%', padding: '8px 10px', background: '#111', border: '1px solid #2a2a2a', borderRadius: 6, color: '#fff', fontSize: 12, boxSizing: 'border-box' }} />
                  </div>
                ))}
              </div>
            )}

            {/* Inbound links */}
            {creators.filter(c => c.creator_name !== editCreator.creator_name).length > 0 && (
              <div style={{ marginBottom: 20 }}>
                <label style={{ fontSize: 12, color: '#888', display: 'block', marginBottom: 8 }}>Inbound tracking links <span style={{ color: '#444' }}>(they promote you)</span></label>
                {creators.filter(c => c.creator_name !== editCreator.creator_name).map(other => (
                  <div key={other.creator_name} style={{ marginBottom: 8 }}>
                    <div style={{ fontSize: 11, color: '#666', marginBottom: 4 }}>{other.creator_name} → {editCreator.creator_name}</div>
                    <input value={editInbound[other.creator_name] ?? ''} onChange={e => setEditInbound(prev => ({ ...prev, [other.creator_name]: e.target.value }))}
                      placeholder="https://onlyfans.com/..."
                      style={{ width: '100%', padding: '8px 10px', background: '#111', border: '1px solid #2a2a2a', borderRadius: 6, color: '#fff', fontSize: 12, boxSizing: 'border-box' }} />
                  </div>
                ))}
              </div>
            )}

            {/* Images */}
            <div style={{ marginBottom: 24 }}>
              <label style={{ fontSize: 12, color: '#888', display: 'block', marginBottom: 8 }}>Promo images</label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
                {[1, 2, 3].map(idx => (
                  <div key={idx}>
                    <input type="file" accept="image/*,image/heic,image/heif" ref={editFileRefs[idx - 1]} style={{ display: 'none' }}
                      onChange={e => { const f = e.target.files?.[0]; if (f) handleEditImageUpload(idx, f) }} />
                    {editImages[idx] ? (
                      <div style={{ position: 'relative' }}>
                        <img src={editImages[idx].url} alt="" style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', borderRadius: 8, border: '1px solid #333' }} />
                        <button onClick={() => editFileRefs[idx - 1].current?.click()}
                          style={{ position: 'absolute', bottom: 6, right: 6, fontSize: 10, padding: '3px 8px', background: 'rgba(0,0,0,0.75)', border: '1px solid #444', borderRadius: 4, color: '#ccc', cursor: 'pointer' }}>
                          Replace
                        </button>
                      </div>
                    ) : (
                      <button onClick={() => editFileRefs[idx - 1].current?.click()} disabled={editImageLoading[idx]}
                        style={{ width: '100%', aspectRatio: '1', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#1a1a1a', border: '1px dashed #2a2a2a', borderRadius: 8, cursor: 'pointer', color: '#555', fontSize: 11 }}>
                        {editImageLoading[idx] ? 'Uploading…' : `Image ${idx}`}
                      </button>
                    )}
                    {editImageLoading[idx] && <div style={{ fontSize: 10, color: '#6366f1', marginTop: 4, textAlign: 'center' }}>Uploading…</div>}
                    {editImageErrors[idx] && <div style={{ fontSize: 10, color: '#ef4444', marginTop: 4 }}>{editImageErrors[idx]}</div>}
                  </div>
                ))}
              </div>
            </div>

            {editError && <div style={{ marginBottom: 12, padding: '8px 12px', background: '#ef444418', border: '1px solid #ef444433', borderRadius: 6, fontSize: 12, color: '#ef4444' }}>{editError}</div>}

            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={() => setEditCreator(null)} style={{ flex: 1, padding: '10px 0', background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: 7, color: '#777', fontWeight: 600, fontSize: 14, cursor: 'pointer' }}>Cancel</button>
              <button onClick={saveEdit} disabled={editLoading}
                style={{ flex: 2, padding: '10px 0', background: editLoading ? '#1e2048' : '#6366f1', border: 'none', borderRadius: 7, color: '#fff', fontWeight: 700, fontSize: 14, cursor: editLoading ? 'not-allowed' : 'pointer' }}>
                {editLoading ? 'Saving…' : 'Save changes'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Add Creator Modal ───────────────────────────────────────────────── */}
      {addOpen && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', zIndex: 9000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ background: '#111', border: '1px solid #2a2a2a', borderRadius: 12, padding: '28px 32px', width: 500, maxWidth: '92vw', maxHeight: '85vh', overflowY: 'auto' }}>

            {/* Stage indicator */}
            <div style={{ display: 'flex', gap: 8, marginBottom: 24, alignItems: 'center' }}>
              {[1, 2, 3, 4].map(s => (
                <div key={s} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div style={{
                    width: 28, height: 28, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 12, fontWeight: 700,
                    background: addStage === s ? '#6366f1' : addStage > s ? '#22c55e' : '#1a1a1a',
                    color: addStage >= s ? '#fff' : '#555',
                    border: `1px solid ${addStage >= s ? 'transparent' : '#333'}`,
                  }}>{addStage > s ? '✓' : s}</div>
                  {s < 4 && <div style={{ width: 24, height: 1, background: '#2a2a2a' }} />}
                </div>
              ))}
              <span style={{ fontSize: 13, color: '#888', marginLeft: 8 }}>
                {addStage === 1 ? 'Creator & tone' : addStage === 2 ? 'Outbound links' : addStage === 3 ? 'Inbound links' : 'Promo images'}
              </span>
            </div>

            {/* Stage 1: creator picker + tone */}
            {addStage === 1 && (
              <>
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

                {addName && (
                  <div style={{ marginBottom: 20 }}>
                    <label style={{ fontSize: 12, color: '#888', display: 'block', marginBottom: 8 }}>Tone profile</label>
                    {[
                      { value: 'A', label: 'Soft',    desc: 'warm, reserved, genuine' },
                      { value: 'B', label: 'Bubbly',  desc: 'expressive, enthusiastic, emoji-heavy' },
                      { value: 'C', label: 'Playful', desc: 'casual, brief, lighthearted' },
                      { value: 'D', label: 'Sweet',   desc: 'warm, conversational, affectionate' },
                      { value: 'E', label: 'Cool',    desc: 'understated, confident, minimal' },
                    ].map(opt => (
                      <label key={opt.value} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', marginBottom: 6, borderRadius: 6, cursor: 'pointer', background: addTone === opt.value ? '#6366f118' : '#1a1a1a', border: `1px solid ${addTone === opt.value ? '#6366f1' : '#2a2a2a'}` }}>
                        <input type="radio" name="tone" value={opt.value} checked={addTone === opt.value} onChange={() => setAddTone(opt.value)} style={{ accentColor: '#6366f1' }} />
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 600, color: addTone === opt.value ? '#a5b4fc' : '#ccc' }}>{opt.label}</div>
                          <div style={{ fontSize: 11, color: '#555' }}>{opt.desc}</div>
                        </div>
                      </label>
                    ))}
                  </div>
                )}

                {addName && creators.length === 0 && (
                  <div style={{ background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: 8, padding: '14px 16px', marginTop: 4 }}>
                    <div style={{ fontSize: 13, color: '#aaa', fontWeight: 600, marginBottom: 4 }}>First creator in the rota</div>
                    <div style={{ fontSize: 12, color: '#555' }}>No tracking links needed yet — those get set up when you add more creators. Click <strong style={{ color: '#6366f1' }}>Next</strong> to upload the promo images.</div>
                  </div>
                )}
              </>
            )}

            {/* Stage 2: outbound tracking links */}
            {addStage === 2 && (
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

            {/* Stage 3: inbound tracking links */}
            {addStage === 3 && (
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

            {/* Stage 4: promo images */}
            {addStage === 4 && (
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
                if (addStage === 4 && creators.length === 0) { setAddStage(1); return }
                setAddStage(s => s - 1)
              }} style={{ padding: '9px 20px', background: 'none', border: '1px solid #333', borderRadius: 6, color: '#888', fontSize: 13, cursor: 'pointer' }}>
                {addStage > 1 ? '← Back' : 'Cancel'}
              </button>
              {addStage < 4 ? (
                <button
                  disabled={
                    (addStage === 1 && !stage1Valid()) ||
                    (addStage === 2 && !stage2Valid()) ||
                    (addStage === 3 && !stage3Valid())
                  }
                  onClick={() => {
                    if (addStage === 1 && creators.length === 0) { setAddStage(4); return }
                    setAddStage(s => s + 1)
                  }}
                  style={{
                    padding: '9px 20px', background: '#6366f1', border: 'none', borderRadius: 6, color: '#fff', fontSize: 13, fontWeight: 600, cursor: 'pointer',
                    opacity: (
                      (addStage === 1 && !stage1Valid()) ||
                      (addStage === 2 && !stage2Valid()) ||
                      (addStage === 3 && !stage3Valid())
                    ) ? 0.4 : 1,
                  }}>
                  {addStage === 1 && creators.length === 0 ? 'Next → (skip to images)' : 'Next →'}
                </button>
              ) : (
                <button
                  disabled={!stage4Valid() || addLoading}
                  onClick={confirmAdd}
                  style={{ padding: '9px 20px', background: '#22c55e', border: 'none', borderRadius: 6, color: '#000', fontSize: 13, fontWeight: 700, cursor: 'pointer', opacity: (!stage4Valid() || addLoading) ? 0.4 : 1 }}>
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
