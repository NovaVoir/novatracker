'use client'

import React, { useState, useEffect, useCallback, useRef } from 'react'
import { useRefreshKey } from '@/contexts/RefreshContext'

// ── Constants ────────────────────────────────────────────────────────────────
const PINK = '#EC4899'
const GREEN = '#22C55E'
const BG_PAGE = '#0d0d0d'
const BG_CARD = '#111'
const BORDER = '#222'

// ── OnlyFans: Model checklist ─────────────────────────────────────────────────
const OF_MODEL_CHECKLIST = [
  'Camera Roll Dump',
  'Profile Pic & Banner',
  'Feed Content (20 posts)',
  'SFS Promo Content',
  'Scripts x5',
  '10 Teaser Videos',
  '10 Solo Videos',
]

// ── OnlyFans: Content Manager checklist (grouped) ─────────────────────────────
const OF_CM_CHECKLIST: Record<string, string[]> = {
  'Content Acquisition & Quality Control': [
    'Camera roll content uploaded and organised into vault folders',
    'Profile picture and banner received and approved',
    '5 feed content posts edited and quality checked',
    'Promo content edited, quality checked and uploaded to Promo Content folder',
    '5 scripts completed, quality checked and uploaded to vault',
    '10 teaser videos quality checked and uploaded to PPV folder',
    '10 solo videos quality checked and uploaded to PPV folder',
  ],
  'Page Setup': [
    'Vault organised',
    'Scripts setup in Infloww script section',
    'Best 5 feed content posts posted and pinned to profile',
  ],
}

// ── OnlyFans: Manager checklist ───────────────────────────────────────────────
const OF_MGR_CHECKLIST = [
  'Contract sent & signed',
  'Client group chat created',
  'Model info questionnaire sent',
  'Page settings optimised',
  'Bio filled out',
  'Name filled out',
  'Google drive content folders created',
  'Account added to Infloww',
  'Email setup',
  'Email attached to account',
  'Client info doc updated',
  '2 factor authentication setup',
  'Pagos setup',
  'Pagos attached to account',
  'Aladdin messaged to setup SFS',
]

// ── Fansly: Model checklist ───────────────────────────────────────────────────
const FANSLY_MODEL_CHECKLIST = [
  'Sexting Sets (2+)',
  'Longer Solo Videos (5+)',
  'Premium Photos (30+ per category)',
  '60+ TikTok Videos',
]

// ── Helpers: complete-state builder & progress ────────────────────────────────
function buildCompleteState(
  updated: Record<string, boolean>,
  platform: 'onlyfans' | 'fansly'
): Record<string, boolean> {
  const out: Record<string, boolean> = {}
  if (platform === 'onlyfans') {
    for (const i of OF_MODEL_CHECKLIST) out[`m__${i}`] = updated[`m__${i}`] === true
    for (const items of Object.values(OF_CM_CHECKLIST))
      for (const i of items) out[`cm__${i}`] = updated[`cm__${i}`] === true
    for (const i of OF_MGR_CHECKLIST) out[`mgr__${i}`] = updated[`mgr__${i}`] === true
  } else {
    for (const i of FANSLY_MODEL_CHECKLIST) out[`m__${i}`] = updated[`m__${i}`] === true
  }
  return out
}

function getOnboardingStage(cl: Record<string, boolean> | undefined, platform: 'onlyfans' | 'fansly'): 0 | 1 | 2 | 3 {
  if (!cl) return 0
  if (platform === 'onlyfans') {
    const modelDone = OF_MODEL_CHECKLIST.every(i => cl[`m__${i}`] === true)
    if (!modelDone) return 0
    const cmDone = Object.values(OF_CM_CHECKLIST).flat().every(i => cl[`cm__${i}`] === true)
    if (!cmDone) return 1
    const mgrDone = OF_MGR_CHECKLIST.every(i => cl[`mgr__${i}`] === true)
    return mgrDone ? 3 : 2
  }
  return FANSLY_MODEL_CHECKLIST.every(i => cl[`m__${i}`] === true) ? 3 : 0
}

function getAwaitingText(stage: 0 | 1 | 2 | 3, platform: 'onlyfans' | 'fansly'): string | null {
  if (platform === 'onlyfans') {
    if (stage === 0) return 'Awaiting model to complete tasks'
    if (stage === 1) return 'Awaiting content manager to complete tasks'
    if (stage === 2) return 'Awaiting manager to complete tasks'
    return null
  }
  return stage === 3 ? null : 'Awaiting model to complete tasks'
}

const SUFFICIENCY_ITEMS = ['Photos', 'Videos', 'Reels/TikToks', 'Scripts', 'Promo Content']

// ── Types ────────────────────────────────────────────────────────────────────
interface Model {
  id: number
  name: string
  photo_url: string | null
  platform: 'onlyfans' | 'fansly' | 'both'
  onboarding_complete: boolean
}

type WeeklyStep =
  | 'idle' | 'opt_out' | 'opted_out'
  | 'step1' | 'step2' | 'generating_msg'
  | 'step3' | 'generating_checklist' | 'step4' | 'step5' | 'completed'

interface WeeklyTaskState {
  sufficient: string[]
  gaps: Record<string, string>
  generated: string | null
  phase1Touched: boolean
  // Wizard fields
  step: WeeklyStep
  lackingAreas: string[]
  focusText: string
  aiMessage: string
  summaryChecklist: string
  startDate: string
  optOutReason: string
}

// ── localStorage checklist cache (survives navigation) ───────────────────────
function lsKey(modelId: number, platform: string) {
  return `nt_ob_${modelId}_${platform}`
}
function lsGet(modelId: number, platform: string): Record<string, boolean> | null {
  try {
    const v = localStorage.getItem(lsKey(modelId, platform))
    return v ? JSON.parse(v) : null
  } catch { return null }
}
function lsSet(modelId: number, platform: string, items: Record<string, boolean>) {
  try { localStorage.setItem(lsKey(modelId, platform), JSON.stringify(items)) } catch {}
}

// ── Helpers ──────────────────────────────────────────────────────────────────
function getMondayOfCurrentWeek(): string {
  const d = new Date()
  const day = d.getDay()
  const diff = d.getDate() - day + (day === 0 ? -6 : 1)
  d.setDate(diff)
  return formatDate(d)
}

function getInitials(name: string): string {
  return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2)
}

// ── Shared style objects ──────────────────────────────────────────────────────
const cardStyle: React.CSSProperties = {
  background: BG_CARD,
  border: `1px solid ${BORDER}`,
  borderRadius: 12,
}

const btnPink: React.CSSProperties = {
  background: PINK,
  color: '#fff',
  border: 'none',
  borderRadius: 8,
  padding: '8px 18px',
  fontWeight: 700,
  cursor: 'pointer',
  fontSize: 13,
}

const btnOutline: React.CSSProperties = {
  background: 'transparent',
  border: `1px solid #333`,
  color: '#888',
  borderRadius: 8,
  padding: '8px 18px',
  fontWeight: 600,
  cursor: 'pointer',
  fontSize: 13,
}

const inputStyle: React.CSSProperties = {
  background: '#1a1a1a',
  border: '1px solid #333',
  borderRadius: 8,
  color: '#fff',
  fontSize: 13,
  padding: '8px 12px',
  width: '100%',
  boxSizing: 'border-box',
  outline: 'none',
}

// ── Avatar (clickable to upload photo) ───────────────────────────────────────
function Avatar({ model, size = 40, onPhotoUpdate }: { model: Model; size?: number; onPhotoUpdate?: (url: string) => void }) {
  const [uploading, setUploading] = useState(false)
  const [hover, setHover] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file || !onPhotoUpdate) return
    setUploading(true)
    try {
      const fd = new FormData()
      fd.append('photo', file)
      const res = await fetch(`/api/models/${model.id}/photo`, { method: 'POST', body: fd })
      const json = await res.json()
      if (json.photo_url) {
        onPhotoUpdate(json.photo_url)
      } else {
        alert(`Upload failed: ${json.error || 'Unknown error'}`)
      }
    } catch (err) {
      alert(`Upload error: ${err}`)
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  const inner = model.photo_url ? (
    <img
      src={model.photo_url}
      alt={model.name}
      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
    />
  ) : (
    <div style={{
      width: '100%', height: '100%', borderRadius: '50%',
      background: PINK + '33', border: `1px solid ${PINK}66`,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      color: PINK, fontSize: size * 0.35, fontWeight: 700,
    }}>
      {getInitials(model.name)}
    </div>
  )

  return (
    <div
      style={{ position: 'relative', flexShrink: 0, width: size, height: size, borderRadius: '50%', overflow: 'hidden', cursor: onPhotoUpdate ? 'pointer' : 'default' }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onClick={() => onPhotoUpdate && inputRef.current?.click()}
    >
      {inner}
      {onPhotoUpdate && (hover || uploading) && (
        <div style={{
          position: 'absolute', inset: 0, borderRadius: '50%',
          background: 'rgba(0,0,0,0.55)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          {uploading ? (
            <span style={{ color: '#fff', fontSize: 10, fontWeight: 700 }}>...</span>
          ) : (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
          )}
        </div>
      )}
      {onPhotoUpdate && (
        <input ref={inputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleFile} />
      )}
    </div>
  )
}

// ── Chevron SVG ───────────────────────────────────────────────────────────────
function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      width="16" height="16" viewBox="0 0 16 16" fill="none"
      style={{ transition: 'transform 0.2s', transform: open ? 'rotate(180deg)' : 'rotate(0deg)', flexShrink: 0 }}
    >
      <path d="M4 6l4 4 4-4" stroke="#888" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

// ── Onboarding Card ───────────────────────────────────────────────────────────
type ChecklistRole = 'model' | 'cm' | 'mgr'

function ChecklistItem({ label, checked, onToggle }: { label: string; checked: boolean; onToggle: (v: boolean) => void }) {
  return (
    <label style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', cursor: 'pointer', borderBottom: '1px solid #1a1a1a' }}>
      <input
        type="checkbox"
        checked={checked}
        onChange={e => onToggle(e.target.checked)}
        style={{ accentColor: PINK, width: 15, height: 15, flexShrink: 0 }}
      />
      <span style={{ color: checked ? '#555' : '#ddd', fontSize: 13, textDecoration: checked ? 'line-through' : 'none' }}>
        {label}
      </span>
    </label>
  )
}

function OnboardingCard({
  model,
  platform,
  checklist,
  onToggle,
  expanded,
  onToggleExpand,
  onPhotoUpdate,
}: {
  model: Model
  platform: 'onlyfans' | 'fansly'
  checklist: Record<string, boolean>
  onToggle: (item: string, val: boolean) => void
  expanded: boolean
  onToggleExpand: () => void
  onPhotoUpdate: (url: string) => void
}) {
  const [activeRole, setActiveRole] = useState<ChecklistRole>('model')
  const [obBonus, setObBonus] = useState<BonusDates>({ startDate: '', endDate: '' })

  // Load / save onboarding bonus dates from localStorage
  useEffect(() => {
    const saved = bonusLsGet(model.id, platform, 'onboarding')
    if (saved) setObBonus(saved)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model.id, platform])

  function setObBonusField(field: 'startDate' | 'endDate', value: string) {
    setObBonus(prev => {
      const updated = { ...prev, [field]: value }
      bonusLsSet(model.id, platform, 'onboarding', updated)
      return updated
    })
  }

  const stage = getOnboardingStage(checklist, platform)
  const awaitingText = getAwaitingText(stage, platform)
  const isOF = platform === 'onlyfans'

  // Model checklist completion check (for bonus)
  const modelItems = isOF ? OF_MODEL_CHECKLIST : FANSLY_MODEL_CHECKLIST
  const allModelDone = modelItems.every(item => checklist[`m__${item}`] === true)

  // Segment colours: 1=yellow, 2=orange, 3=green
  const segColour = (seg: 1 | 2 | 3) => {
    if (stage >= seg) return seg === 1 ? '#F59E0B' : seg === 2 ? '#F97316' : GREEN
    return '#1e1e1e'
  }

  return (
    <div style={{ ...cardStyle, overflow: 'hidden' }}>
      {/* ── Header ── */}
      <div onClick={onToggleExpand} style={{ padding: '18px 20px', cursor: 'pointer', userSelect: 'none' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
          <div onClick={e => e.stopPropagation()}>
            <Avatar model={model} size={42} onPhotoUpdate={onPhotoUpdate} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ color: '#fff', fontSize: 15, fontWeight: 700 }}>{model.name}</span>
              {stage === 3 && (
                <span style={{ background: GREEN, color: '#fff', borderRadius: 999, padding: '2px 10px', fontSize: 11, fontWeight: 700 }}>
                  Onboarded ✓
                </span>
              )}
            </div>
            {awaitingText && (
              <p style={{ color: '#666', fontSize: 11, margin: '3px 0 0', fontStyle: 'italic' }}>
                {awaitingText}
              </p>
            )}
          </div>
          <Chevron open={expanded} />
        </div>

        {/* 3-part progress bar (OF) or single bar (Fansly) */}
        {isOF ? (
          <div style={{ display: 'flex', gap: 4, height: 7, marginBottom: 6 }}>
            {([1, 2, 3] as const).map(seg => (
              <div key={seg} style={{ flex: 1, borderRadius: 4, background: segColour(seg), transition: 'background 0.4s' }} />
            ))}
          </div>
        ) : (
          <div style={{ background: '#1e1e1e', borderRadius: 4, height: 7, overflow: 'hidden', marginBottom: 6 }}>
            <div style={{ width: stage === 3 ? '100%' : '0%', height: '100%', background: GREEN, borderRadius: 4, transition: 'width 0.3s' }} />
          </div>
        )}
        <span style={{ color: '#555', fontSize: 11 }}>
          {isOF ? `${stage} / 3 stages complete` : stage === 3 ? 'Complete' : 'In progress'}
        </span>
      </div>

      {/* ── Expanded content ── */}
      {expanded && (
        <div style={{ borderTop: `1px solid ${BORDER}` }}>
          {/* Role tabs — only for OnlyFans */}
          {isOF && (
            <div style={{ display: 'flex', borderBottom: `1px solid ${BORDER}` }}>
              {([
                { key: 'model', label: 'Model Checklist' },
                { key: 'cm', label: 'Content Manager' },
                { key: 'mgr', label: 'Manager' },
              ] as { key: ChecklistRole; label: string }[]).map(({ key, label }) => (
                <button
                  key={key}
                  onClick={e => { e.stopPropagation(); setActiveRole(key) }}
                  style={{
                    flex: 1,
                    padding: '10px 4px',
                    fontSize: 11,
                    fontWeight: 600,
                    cursor: 'pointer',
                    border: 'none',
                    borderBottom: activeRole === key ? `2px solid ${PINK}` : '2px solid transparent',
                    background: 'transparent',
                    color: activeRole === key ? PINK : '#555',
                    transition: 'all 0.15s',
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          <div style={{ padding: '12px 20px' }}>
            {/* Model checklist */}
            {(!isOF || activeRole === 'model') && (() => {
              const obDiff = bonusDaysDiff(obBonus.startDate, obBonus.endDate)
              const obEarned = obDiff !== null && obDiff <= 10
              const obOver = obDiff !== null && obDiff > 10
              const bonusInp: React.CSSProperties = {
                background: '#0d0d0d', border: '1px solid #2a2a2a', borderRadius: 6,
                color: '#ccc', fontSize: 11, padding: '5px 8px', outline: 'none',
                colorScheme: 'dark', flex: 1, minWidth: 0,
              }
              return (
                <div>
                  {modelItems.map(item => (
                    <ChecklistItem
                      key={item}
                      label={item}
                      checked={checklist[`m__${item}`] === true}
                      onToggle={v => onToggle(`m__${item}`, v)}
                    />
                  ))}

                  {/* Bonus Window */}
                  <div style={{
                    marginTop: 14,
                    background: obEarned ? 'rgba(34,197,94,0.06)' : '#0d0d0d',
                    border: `1px solid ${obEarned ? 'rgba(34,197,94,0.25)' : '#1e1e1e'}`,
                    borderRadius: 10,
                    padding: '12px 14px',
                    transition: 'all 0.3s',
                  }}>
                    {/* Header row */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                        <span style={{ fontSize: 15 }}>💰</span>
                        <div>
                          <div style={{ color: '#ccc', fontSize: 12, fontWeight: 700 }}>$50 Completion Bonus</div>
                          <div style={{ color: '#444', fontSize: 10, marginTop: 1 }}>Earned if all tasks completed within 10 days</div>
                        </div>
                      </div>
                      {obEarned && (
                        <div style={{
                          background: 'rgba(34,197,94,0.15)', border: '1px solid rgba(34,197,94,0.35)',
                          borderRadius: 8, padding: '5px 12px',
                          color: GREEN, fontSize: 13, fontWeight: 800,
                        }}>
                          +$50 ✓
                        </div>
                      )}
                      {obOver && (
                        <div style={{
                          background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)',
                          borderRadius: 8, padding: '5px 12px',
                          color: '#555', fontSize: 12, fontWeight: 700,
                        }}>
                          {obDiff}d — no bonus
                        </div>
                      )}
                      {!allModelDone && !obEarned && !obOver && (
                        <span style={{ color: '#333', fontSize: 11 }}>Checklist incomplete</span>
                      )}
                    </div>

                    {/* Date inputs */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ color: '#555', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 4 }}>Started</div>
                        <input
                          type="date"
                          value={obBonus.startDate}
                          onChange={e => setObBonusField('startDate', e.target.value)}
                          style={bonusInp}
                        />
                      </div>
                      <div style={{ color: '#333', fontSize: 13, paddingTop: 18, flexShrink: 0 }}>→</div>
                      <div style={{ flex: 1 }}>
                        <div style={{ color: '#555', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 4 }}>Completed</div>
                        <input
                          type="date"
                          value={obBonus.endDate}
                          onChange={e => setObBonusField('endDate', e.target.value)}
                          style={bonusInp}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )
            })()}

            {/* Content Manager checklist (OF only) */}
            {isOF && activeRole === 'cm' && (
              <div>
                {Object.entries(OF_CM_CHECKLIST).map(([section, items]) => (
                  <div key={section} style={{ marginBottom: 16 }}>
                    <p style={{ color: '#888', fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, margin: '0 0 6px' }}>
                      {section}
                    </p>
                    {items.map(item => (
                      <ChecklistItem
                        key={item}
                        label={item}
                        checked={checklist[`cm__${item}`] === true}
                        onToggle={v => onToggle(`cm__${item}`, v)}
                      />
                    ))}
                  </div>
                ))}
              </div>
            )}

            {/* Manager checklist (OF only) */}
            {isOF && activeRole === 'mgr' && (
              <div>
                {OF_MGR_CHECKLIST.map(item => (
                  <ChecklistItem
                    key={item}
                    label={item}
                    checked={checklist[`mgr__${item}`] === true}
                    onToggle={v => onToggle(`mgr__${item}`, v)}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// ── Weekly Schedule Card ──────────────────────────────────────────────────────
const EMPTY_WEEKLY: WeeklyTaskState = {
  sufficient: [], gaps: {}, generated: null, phase1Touched: false,
  step: 'idle', lackingAreas: [], focusText: '', aiMessage: '',
  summaryChecklist: '', startDate: '', optOutReason: '',
}

function WeeklyCard({
  model, platform, expanded, onToggleExpand,
  weeklyState, onWeeklyStateChange, onPhotoUpdate,
}: {
  model: Model
  platform: 'onlyfans' | 'fansly'
  expanded: boolean
  onToggleExpand: () => void
  weeklyState: WeeklyTaskState
  onWeeklyStateChange: (next: WeeklyTaskState) => void
  onPhotoUpdate: (url: string) => void
}) {
  const [busy, setBusy] = useState(false)
  const msgRef = useRef<HTMLDivElement>(null)
  const checklistRef = useRef<HTMLDivElement>(null)
  const ws = { ...EMPTY_WEEKLY, ...weeklyState }
  const step = ws.step

  const update = (patch: Partial<WeeklyTaskState>) =>
    onWeeklyStateChange({ ...ws, ...patch })

  async function generateMessage() {
    setBusy(true)
    update({ step: 'generating_msg' })
    try {
      const res = await fetch('/api/message-generate', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model_name: model.name, platform, lacking_areas: ws.lackingAreas, focus_text: ws.focusText }),
      })
      const j = await res.json()
      if (j.error) {
        update({ step: 'step2' })
        alert(`Message generation failed: ${j.error}`)
      } else {
        update({ step: 'step3', aiMessage: j.message || '' })
      }
    } catch { update({ step: 'step2' }) }
    finally { setBusy(false) }
  }

  async function generateChecklist() {
    const msg = msgRef.current?.innerText || ws.aiMessage
    update({ aiMessage: msg, step: 'generating_checklist' })
    setBusy(true)
    try {
      const res = await fetch('/api/checklist-summarise', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: msg, model_name: model.name }),
      })
      const j = await res.json()
      update({ aiMessage: msg, step: 'step4', summaryChecklist: j.checklist || '' })
    } catch { update({ step: 'step3' }) }
    finally { setBusy(false) }
  }

  // Status badge
  const statusBadge = () => {
    if (step === 'opted_out') return <span style={{ fontSize: 11, color: '#666', background: '#1a1a1a', borderRadius: 999, padding: '3px 10px', fontWeight: 600 }}>💤 Exempt</span>
    if (step === 'completed') return <span style={{ fontSize: 11, color: GREEN, background: 'rgba(34,197,94,0.1)', borderRadius: 999, padding: '3px 10px', fontWeight: 600 }}>✓ Brief sent</span>
    if (step === 'idle') return <span style={{ fontSize: 11, color: '#555', background: '#1a1a1a', borderRadius: 999, padding: '3px 10px', fontWeight: 600 }}>Not started</span>
    return <span style={{ fontSize: 11, color: '#F59E0B', background: 'rgba(245,158,11,0.1)', borderRadius: 999, padding: '3px 10px', fontWeight: 600 }}>In progress</span>
  }

  const pad = { padding: '20px' }
  const btn = (onClick: () => void, label: string, primary = true, disabled = false) => (
    <button onClick={onClick} disabled={disabled} style={{
      ...(primary ? btnPink : btnOutline), opacity: disabled ? 0.5 : 1, fontSize: 13,
    }}>{label}</button>
  )

  const renderBody = () => {
    // ── Idle ──
    if (step === 'idle') return (
      <div style={{ ...pad, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <p style={{ color: '#888', fontSize: 13, margin: 0 }}>What would you like to do for {model.name} this week?</p>
        <div style={{ display: 'flex', gap: 10 }}>
          {btn(() => update({ step: 'step1' }), '📋 Start content brief')}
          {btn(() => update({ step: 'opt_out' }), '💤 Mark as exempt', false)}
        </div>
      </div>
    )

    // ── Opt-out ──
    if (step === 'opt_out') return (
      <div style={pad}>
        <p style={{ color: '#fff', fontSize: 14, fontWeight: 600, margin: '0 0 6px' }}>
          Why is {model.name} unable to create content this week?
        </p>
        <textarea
          value={ws.optOutReason}
          onChange={e => update({ optOutReason: e.target.value })}
          placeholder="Briefly summarise the reason..."
          rows={3}
          style={{ ...inputStyle, resize: 'vertical', marginBottom: 12 }}
        />
        <div style={{ display: 'flex', gap: 10 }}>
          {btn(() => update({ step: 'opted_out' }), 'Save', true, !ws.optOutReason.trim())}
          {btn(() => update({ step: 'idle' }), '← Back', false)}
        </div>
      </div>
    )

    // ── Opted out display ──
    if (step === 'opted_out') return (
      <div style={{ ...pad }}>
        <div style={{ background: '#1a1a1a', borderRadius: 10, padding: 14, marginBottom: 12 }}>
          <p style={{ color: '#666', fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.5, margin: '0 0 4px' }}>Reason</p>
          <p style={{ color: '#aaa', fontSize: 13, margin: 0 }}>{ws.optOutReason}</p>
        </div>
        {btn(() => update({ ...EMPTY_WEEKLY, step: 'idle' }), 'Reset', false)}
      </div>
    )

    // ── Step 1: area selection ──
    if (step === 'step1') return (
      <div style={pad}>
        <p style={{ color: '#fff', fontSize: 14, fontWeight: 600, margin: '0 0 4px' }}>
          Select the areas {model.name} is lacking and needs to work on this week
        </p>
        <p style={{ color: '#666', fontSize: 12, margin: '0 0 14px' }}>Select all that apply</p>
        {SUFFICIENCY_ITEMS.map(item => {
          const checked = ws.lackingAreas.includes(item)
          return (
            <label key={item} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', cursor: 'pointer', borderBottom: '1px solid #1a1a1a' }}>
              <input
                type="checkbox" checked={checked}
                onChange={() => update({ lackingAreas: checked ? ws.lackingAreas.filter(a => a !== item) : [...ws.lackingAreas, item] })}
                style={{ accentColor: PINK, width: 15, height: 15, flexShrink: 0 }}
              />
              <span style={{ color: checked ? PINK : '#ddd', fontSize: 13 }}>{item}</span>
            </label>
          )
        })}
        <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
          {btn(() => update({ step: 'step2' }), 'Next →', true, ws.lackingAreas.length === 0)}
          {btn(() => update({ step: 'idle' }), '← Back', false)}
        </div>
      </div>
    )

    // ── Step 2: specific focus ──
    if (step === 'step2') return (
      <div style={pad}>
        <p style={{ color: '#fff', fontSize: 14, fontWeight: 600, margin: '0 0 4px' }}>
          More specifically — what does {model.name} need to focus on creating this week?
        </p>
        <p style={{ color: '#666', fontSize: 12, margin: '0 0 10px' }}>
          Focusing on: <span style={{ color: PINK }}>{ws.lackingAreas.join(', ')}</span>
        </p>
        <textarea
          value={ws.focusText}
          onChange={e => update({ focusText: e.target.value })}
          placeholder={`e.g. She needs at least 10 short solo videos and 5 photo sets focused on...`}
          rows={4}
          style={{ ...inputStyle, resize: 'vertical', marginBottom: 14 }}
        />
        <div style={{ display: 'flex', gap: 10 }}>
          {btn(generateMessage, '✨ Generate message', true, busy || !ws.focusText.trim())}
          {btn(() => update({ step: 'step1' }), '← Back', false)}
        </div>
      </div>
    )

    // ── Generating message ──
    if (step === 'generating_msg') return (
      <div style={{ ...pad, textAlign: 'center', padding: 40 }}>
        <div style={{ fontSize: 28, marginBottom: 8 }}>✨</div>
        <p style={{ color: '#888', fontSize: 13 }}>Generating message for {model.name}...</p>
      </div>
    )

    // ── Step 3: iMessage preview ──
    if (step === 'step3') return (
      <div style={pad}>
        {/* Compact context tags */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginBottom: 14 }}>
          <span style={{ color: '#555', fontSize: 11 }}>Focusing on:</span>
          {ws.lackingAreas.map(a => (
            <span key={a} style={{ background: 'rgba(236,72,153,0.15)', color: PINK, borderRadius: 999, padding: '2px 10px', fontSize: 11, fontWeight: 600 }}>{a}</span>
          ))}
        </div>
        <p style={{ color: '#888', fontSize: 12, margin: '0 0 14px', fontStyle: 'italic' }}>
          Tap the bubble to edit, then confirm below
        </p>
        {/* iMessage — full width */}
        <div style={{ background: '#1c1c1e', borderRadius: 14, border: '1px solid #2a2a2a', overflow: 'hidden', marginBottom: 14 }}>
          {/* Phone chrome */}
          <div style={{ background: '#2c2c2e', padding: '9px 16px', display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#555' }} />
            <span style={{ color: '#999', fontSize: 12, flex: 1, textAlign: 'center', fontWeight: 500 }}>{model.name}</span>
          </div>
          <div style={{ padding: '16px 14px 16px' }}>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <div
                ref={msgRef}
                contentEditable
                suppressContentEditableWarning
                style={{
                  background: PINK,
                  color: '#fff',
                  borderRadius: '20px 20px 5px 20px',
                  padding: '14px 18px',
                  fontSize: 14.5,
                  lineHeight: 1.7,
                  maxWidth: '84%',
                  whiteSpace: 'pre-wrap',
                  outline: 'none',
                  cursor: 'text',
                  wordBreak: 'break-word',
                }}
                dangerouslySetInnerHTML={{ __html: ws.aiMessage.replace(/\n/g, '<br/>') }}
              />
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {btn(generateChecklist, 'Confirm & generate checklist →', true, busy)}
          <button onClick={() => navigator.clipboard.writeText(msgRef.current?.innerText || ws.aiMessage)} style={{ ...btnOutline, fontSize: 12 }}>Copy 📋</button>
          {btn(() => update({ step: 'step2' }), '← Revise', false)}
        </div>
      </div>
    )

    // ── Generating checklist ──
    if (step === 'generating_checklist') return (
      <div style={{ ...pad, textAlign: 'center', padding: 40 }}>
        <div style={{ fontSize: 28, marginBottom: 8 }}>📋</div>
        <p style={{ color: '#888', fontSize: 13 }}>Summarising checklist...</p>
      </div>
    )

    // ── Step 4: checklist edit ──
    if (step === 'step4') return (
      <div style={pad}>
        <p style={{ color: '#fff', fontSize: 14, fontWeight: 600, margin: '0 0 4px' }}>
          Summarised checklist for {model.name}
        </p>
        <p style={{ color: '#666', fontSize: 12, margin: '0 0 10px' }}>Edit if needed, then schedule</p>
        <div
          ref={checklistRef}
          contentEditable
          suppressContentEditableWarning
          style={{
            background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: 10,
            padding: '12px 14px', fontSize: 13, color: '#ddd', lineHeight: 1.7,
            whiteSpace: 'pre-wrap', outline: 'none', minHeight: 100, marginBottom: 14,
          }}
          dangerouslySetInnerHTML={{ __html: ws.summaryChecklist.replace(/\n/g, '<br/>') }}
        />
        <div style={{ display: 'flex', gap: 10 }}>
          {btn(() => {
            const cl = checklistRef.current?.innerText || ws.summaryChecklist
            update({ summaryChecklist: cl, step: 'step5' })
          }, 'Save & schedule →')}
          {btn(() => update({ step: 'step3' }), '← Edit message', false)}
        </div>
      </div>
    )

    // ── Step 5: date picker ──
    if (step === 'step5') return (
      <div style={pad}>
        <p style={{ color: '#fff', fontSize: 14, fontWeight: 600, margin: '0 0 4px' }}>
          Select content start date for {model.name}
        </p>
        <p style={{ color: '#666', fontSize: 12, margin: '0 0 12px' }}>When should she start creating this content?</p>
        <input
          type="date"
          value={ws.startDate}
          onChange={e => update({ startDate: e.target.value })}
          style={{ ...inputStyle, width: 200, marginBottom: 14 }}
        />
        <div style={{ display: 'flex', gap: 10 }}>
          {btn(() => update({ step: 'completed' }), '✓ Confirm & save', true, !ws.startDate)}
          {btn(() => update({ step: 'step4' }), '← Back', false)}
        </div>
      </div>
    )

    // ── Completed ──
    if (step === 'completed') return (
      <div style={pad}>
        <div style={{ background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.2)', borderRadius: 10, padding: 14, marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <span style={{ color: GREEN, fontSize: 13, fontWeight: 700 }}>✓ Brief sent</span>
            <span style={{ color: '#555', fontSize: 11 }}>—</span>
            <span style={{ color: '#666', fontSize: 11 }}>starting {ws.startDate}</span>
            <span style={{ background: 'rgba(34,197,94,0.15)', color: GREEN, fontSize: 10, borderRadius: 999, padding: '2px 8px', marginLeft: 'auto', fontWeight: 600 }}>
              Added to content list ✓
            </span>
          </div>
          <pre style={{ color: '#aaa', fontSize: 12, whiteSpace: 'pre-wrap', margin: 0, fontFamily: 'inherit', lineHeight: 1.6 }}>
            {ws.summaryChecklist}
          </pre>
        </div>
        <details style={{ marginBottom: 12 }}>
          <summary style={{ color: '#555', fontSize: 12, cursor: 'pointer' }}>View full message</summary>
          <div style={{ background: '#1a1a1a', borderRadius: 8, padding: 12, marginTop: 8 }}>
            <pre style={{ color: '#888', fontSize: 12, whiteSpace: 'pre-wrap', margin: 0, fontFamily: 'inherit' }}>{ws.aiMessage}</pre>
          </div>
        </details>
        {btn(() => update({ ...EMPTY_WEEKLY, step: 'idle' }), 'Reset / Edit', false)}
      </div>
    )

    return null
  }

  return (
    <div style={{ ...cardStyle }}>
      <div onClick={onToggleExpand} style={{ padding: '16px 20px', cursor: 'pointer', userSelect: 'none', display: 'flex', alignItems: 'center', gap: 12 }}>
        <div onClick={e => e.stopPropagation()}>
          <Avatar model={model} size={40} onPhotoUpdate={onPhotoUpdate} />
        </div>
        <span style={{ color: '#fff', fontSize: 15, fontWeight: 700, flex: 1 }}>{model.name}</span>
        {statusBadge()}
        <Chevron open={expanded} />
      </div>
      {expanded && <div style={{ borderTop: `1px solid ${BORDER}` }}>{renderBody()}</div>}
    </div>
  )
}

// ── Content List localStorage (manager checklist completion) ─────────────────
function clKey(modelId: number, platform: string, weekStart: string) {
  return `nt_cl_${modelId}_${platform}_${weekStart}`
}
function clGet(modelId: number, platform: string, weekStart: string): Record<number, boolean> {
  try { const v = localStorage.getItem(clKey(modelId, platform, weekStart)); return v ? JSON.parse(v) : {} } catch { return {} }
}
function clSet(modelId: number, platform: string, weekStart: string, val: Record<number, boolean>) {
  try { localStorage.setItem(clKey(modelId, platform, weekStart), JSON.stringify(val)) } catch {}
}

// ── Weekly brief localStorage cache (survives navigation) ────────────────────
interface WsLsData { step: string; summaryChecklist: string; startDate: string; optOutReason: string }
function wsLsKey(modelId: number, platform: string, weekStart: string) {
  return `nt_ws_${modelId}_${platform}_${weekStart}`
}
function wsLsGet(modelId: number, platform: string, weekStart: string): WsLsData | null {
  try { const v = localStorage.getItem(wsLsKey(modelId, platform, weekStart)); return v ? JSON.parse(v) : null } catch { return null }
}
function wsLsSet(modelId: number, platform: string, weekStart: string, d: WsLsData) {
  try { localStorage.setItem(wsLsKey(modelId, platform, weekStart), JSON.stringify(d)) } catch {}
}

function parseChecklistItems(text: string | null): string[] {
  if (!text) return []
  return text
    .split('\n')
    .map(l => l.trim())
    .filter(Boolean)
    // Strip any leading bullet character (•, -, *, ·) so the display is clean
    .map(l => l.replace(/^[•\-\*·]\s*/, ''))
    .filter(Boolean)
}

interface ContentListTask {
  model_id: number
  platform: string
  summary_checklist: string | null
  step: string
  opt_out: boolean
  opt_out_reason: string | null
  start_date: string | null
  lacking_areas: string[]
}

// ── Bonus window localStorage helpers ────────────────────────────────────────
interface BonusDates { startDate: string; endDate: string }
function bonusLsKey(modelId: number, platform: string, weekStart: string) {
  return `nt_bonus_${modelId}_${platform}_${weekStart}`
}
function bonusLsGet(modelId: number, platform: string, weekStart: string): BonusDates | null {
  try { const v = localStorage.getItem(bonusLsKey(modelId, platform, weekStart)); return v ? JSON.parse(v) : null } catch { return null }
}
function bonusLsSet(modelId: number, platform: string, weekStart: string, d: BonusDates) {
  try { localStorage.setItem(bonusLsKey(modelId, platform, weekStart), JSON.stringify(d)) } catch {}
}
function bonusDaysDiff(startDate: string, endDate: string): number | null {
  if (!startDate || !endDate) return null
  const s = new Date(startDate).getTime()
  const e = new Date(endDate).getTime()
  if (isNaN(s) || isNaN(e) || e < s) return null
  return Math.round((e - s) / 86400000)
}

// ── Content List Panel (right side of Weekly Schedule) ───────────────────────
function ContentListPanel({
  ofModels, fanslyModels, weeklyState, refreshKey, onResetWeeklyState,
}: {
  ofModels: Model[]
  fanslyModels: Model[]
  weeklyState: Record<string, WeeklyTaskState>
  refreshKey: number
  onResetWeeklyState: (modelId: number, platform: string) => void
}) {
  const [weekOffset, setWeekOffset] = useState(0)
  const [tasks, setTasks] = useState<Record<string, ContentListTask>>({})
  const [loadingPanel, setLoadingPanel] = useState(false)
  const [itemChecked, setItemChecked] = useState<Record<string, Record<number, boolean>>>({})
  const [bonusDates, setBonusDates] = useState<Record<string, BonusDates>>({})

  const currentWeekStart = getMondayOfCurrentWeek()
  const panelWeekStart = weekOffset === 0
    ? currentWeekStart
    : formatDate(addDays(parseDate(currentWeekStart), weekOffset * 7))
  const panelWeekStartDate = parseDate(panelWeekStart)
  const isCurrentWeek = weekOffset === 0

  const allModelPairs: { model: Model; platform: 'onlyfans' | 'fansly' }[] = [
    ...ofModels.map(m => ({ model: m, platform: 'onlyfans' as const })),
    ...fanslyModels.map(m => ({ model: m, platform: 'fansly' as const })),
  ]
  const pairIds = allModelPairs.map(({ model, platform }) => `${model.id}_${platform}`).join(',')

  // Always fetch from DB — this is the source of truth for persistence across navigation.
  // refreshKey re-triggers after wizard completion so newly-saved data appears.
  useEffect(() => {
    if (allModelPairs.length === 0) { setLoadingPanel(false); return }
    setLoadingPanel(true)
    Promise.all(
      allModelPairs.map(({ model, platform }) =>
        fetch(`/api/model-weekly-tasks?model_id=${model.id}&platform=${platform}&week_start=${panelWeekStart}`)
          .then(r => r.ok ? r.json() : { tasks: [] })
          .then(j => ({ key: `${model.id}_${platform}`, task: j.tasks?.[0] || null }))
          .catch(() => ({ key: `${model.id}_${platform}`, task: null }))
      )
    ).then(results => {
      const newTasks: Record<string, ContentListTask> = {}
      const newChecked: Record<string, Record<number, boolean>> = {}
      for (const { key, task } of results) {
        if (task) {
          newTasks[key] = task
          const [mid, plat] = key.split('_')
          newChecked[key] = clGet(parseInt(mid), plat, panelWeekStart)
        }
      }
      setTasks(newTasks)
      // Only update checked if we got actual results (don't wipe ticks on empty fetch)
      if (Object.keys(newTasks).length > 0 || !isCurrentWeek) {
        setItemChecked(prev => ({ ...prev, ...newChecked }))
      }
    }).finally(() => setLoadingPanel(false))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panelWeekStart, pairIds, refreshKey])

  // Also load localStorage ticks whenever the week key changes
  useEffect(() => {
    if (allModelPairs.length === 0) return
    const loaded: Record<string, Record<number, boolean>> = {}
    for (const { model, platform } of allModelPairs) {
      const saved = clGet(model.id, platform, panelWeekStart)
      if (Object.keys(saved).length > 0) {
        loaded[`${model.id}_${platform}`] = saved
      }
    }
    if (Object.keys(loaded).length > 0) {
      setItemChecked(prev => ({ ...prev, ...loaded }))
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panelWeekStart, pairIds])

  // Load bonus dates from localStorage whenever week or models change
  useEffect(() => {
    const loaded: Record<string, BonusDates> = {}
    for (const { model, platform } of allModelPairs) {
      const bd = bonusLsGet(model.id, platform, panelWeekStart)
      if (bd) loaded[`${model.id}_${platform}`] = bd
    }
    setBonusDates(loaded)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panelWeekStart, pairIds])

  function updateBonusDate(modelId: number, platform: string, field: 'startDate' | 'endDate', value: string) {
    const key = `${modelId}_${platform}`
    setBonusDates(prev => {
      const updated = { ...prev[key], [field]: value } as BonusDates
      bonusLsSet(modelId, platform, panelWeekStart, updated)
      return { ...prev, [key]: updated }
    })
  }

  // Get display data: localStorage cache > DB > in-memory state.
  // localStorage is written synchronously on wizard completion so it survives
  // navigation away and back without requiring a DB round-trip.
  function getDisplay(key: string): {
    checklistText: string | null
    isExempt: boolean
    optOutReason: string | null
    step: string
  } {
    const [mid, plat] = key.split('_')
    const lsData = wsLsGet(parseInt(mid), plat, panelWeekStart)

    // localStorage is source of truth — written the moment wizard completes
    if (lsData && (lsData.step === 'completed' || lsData.step === 'opted_out')) {
      return {
        checklistText: lsData.summaryChecklist || null,
        isExempt: lsData.step === 'opted_out',
        optOutReason: lsData.optOutReason || null,
        step: lsData.step,
      }
    }

    const dbTask = tasks[key] || null
    const memWs = isCurrentWeek ? (weeklyState[key] || null) : null

    // In-memory covers the window between wizard completion and DB fetch
    if (memWs && (memWs.step === 'completed' || memWs.step === 'opted_out') && memWs.summaryChecklist) {
      return {
        checklistText: memWs.summaryChecklist,
        isExempt: memWs.step === 'opted_out',
        optOutReason: memWs.optOutReason || null,
        step: memWs.step,
      }
    }

    if (dbTask) {
      return {
        checklistText: dbTask.summary_checklist,
        isExempt: !!dbTask.opt_out,
        optOutReason: dbTask.opt_out_reason,
        step: dbTask.step || 'idle',
      }
    }

    if (memWs) {
      return {
        checklistText: memWs.summaryChecklist || null,
        isExempt: memWs.step === 'opted_out',
        optOutReason: memWs.optOutReason || null,
        step: memWs.step,
      }
    }

    return { checklistText: null, isExempt: false, optOutReason: null, step: 'idle' }
  }

  function toggleItem(modelId: number, platform: string, idx: number) {
    const key = `${modelId}_${platform}`
    const current = itemChecked[key] || {}
    const updated = { ...current, [idx]: !current[idx] }
    setItemChecked(prev => ({ ...prev, [key]: updated }))
    clSet(modelId, platform, panelWeekStart, updated)
  }

  function deleteTaskList(modelId: number, platform: string) {
    const key = `${modelId}_${platform}`
    // Clear both localStorage caches immediately
    try { localStorage.removeItem(wsLsKey(modelId, platform, panelWeekStart)) } catch {}
    try { localStorage.removeItem(clKey(modelId, platform, panelWeekStart)) } catch {}
    // Clear local state
    setTasks(prev => { const n = { ...prev }; delete n[key]; return n })
    setItemChecked(prev => { const n = { ...prev }; delete n[key]; return n })
    // Reset the WeeklyCard in the parent back to idle so the wizard reappears
    onResetWeeklyState(modelId, platform)
    // Reset the DB row to idle so the wizard becomes available again
    fetch('/api/model-weekly-tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model_id: modelId, platform, week_start: panelWeekStart,
        step: 'idle', lacking_areas: [], focus_text: null,
        ai_message: null, summary_checklist: null,
        start_date: null, opt_out: false, opt_out_reason: null,
        sufficient_items: [], gap_descriptions: {}, generated_content_list: null,
      }),
      keepalive: true,
    })
  }

  const weekDisplay = `${panelWeekStartDate.getDate()} ${MONTH_NAMES[panelWeekStartDate.getMonth()]} ${panelWeekStartDate.getFullYear()}`

  const navBtn: React.CSSProperties = {
    background: 'transparent', border: '1px solid #2a2a2a', color: '#666',
    borderRadius: 8, padding: '4px 10px', cursor: 'pointer', fontSize: 15, lineHeight: 1,
  }

  return (
    <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', position: 'sticky', top: 24 }}>
      {/* Header */}
      <div style={{ padding: '16px 18px', borderBottom: '1px solid #1a1a1a' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 }}>
          <h2 style={{ color: '#fff', fontSize: 15, fontWeight: 700, margin: 0 }}>Content List</h2>
          <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
            <button style={navBtn} onClick={() => setWeekOffset(w => w - 1)}>‹</button>
            {!isCurrentWeek && (
              <button onClick={() => setWeekOffset(0)} style={{ ...navBtn, fontSize: 11, padding: '4px 8px', color: '#555' }}>Now</button>
            )}
            <button style={{ ...navBtn, opacity: isCurrentWeek ? 0.3 : 1, cursor: isCurrentWeek ? 'default' : 'pointer' }} onClick={() => setWeekOffset(w => Math.min(w + 1, 0))}>›</button>
          </div>
        </div>
        <p style={{ color: '#555', fontSize: 12, margin: 0 }}>
          Week starting <span style={{ color: isCurrentWeek ? PINK : '#888' }}>{weekDisplay}</span>
          {!isCurrentWeek && <span style={{ color: '#444', marginLeft: 6 }}>(past)</span>}
        </p>
      </div>

      {/* Model list */}
      <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8, overflowY: 'auto' }}>
        {loadingPanel ? (
          <div style={{ padding: 32, textAlign: 'center', color: '#555', fontSize: 13 }}>Loading...</div>
        ) : allModelPairs.length === 0 ? (
          <div style={{ padding: 24, textAlign: 'center', color: '#444', fontSize: 13, fontStyle: 'italic' }}>
            No models in weekly schedule yet.
          </div>
        ) : allModelPairs.map(({ model, platform }) => {
          const key = `${model.id}_${platform}`
          const { checklistText, isExempt, optOutReason, step } = getDisplay(key)
          const items = parseChecklistItems(checklistText)
          const checked = itemChecked[key] || {}
          const doneCount = items.filter((_, i) => checked[i]).length
          const allDone = items.length > 0 && doneCount === items.length
          const hasBrief = items.length > 0

          return (
            <div key={key} style={{
              background: '#161616',
              border: `1px solid ${allDone ? 'rgba(34,197,94,0.3)' : isExempt ? '#1e1e1e' : '#222'}`,
              borderRadius: 10, overflow: 'hidden',
            }}>
              {/* Row header */}
              <div style={{ padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 10, borderBottom: (hasBrief || isExempt) ? '1px solid #1e1e1e' : 'none' }}>
                <div style={{ width: 28, height: 28, borderRadius: '50%', overflow: 'hidden', flexShrink: 0, background: '#1a1a1a' }}>
                  {model.photo_url ? (
                    <img src={model.photo_url} alt={model.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 9, fontWeight: 700, color: PINK }}>
                      {getInitials(model.name)}
                    </div>
                  )}
                </div>
                <span style={{ color: '#fff', fontSize: 13, fontWeight: 700, flex: 1 }}>{model.name}</span>
                <span style={{ color: '#333', fontSize: 10, textTransform: 'uppercase' }}>{platform === 'onlyfans' ? 'OF' : 'FY'}</span>
                {allDone && <span style={{ fontSize: 16 }}>🎉</span>}
                {isExempt && <span style={{ fontSize: 11, color: '#555', background: '#111', borderRadius: 999, padding: '2px 8px' }}>💤</span>}
                {hasBrief && !allDone && (
                  <span style={{ fontSize: 11, color: '#555' }}>{doneCount}/{items.length}</span>
                )}
                {(hasBrief || isExempt || step !== 'idle') && (
                  <button
                    title="Delete task list"
                    onClick={() => deleteTaskList(model.id, platform)}
                    style={{
                      background: 'transparent', border: 'none', cursor: 'pointer',
                      color: '#3a3a3a', padding: '2px 4px', lineHeight: 1, borderRadius: 4,
                      fontSize: 14, display: 'flex', alignItems: 'center',
                      transition: 'color 0.15s',
                    }}
                    onMouseEnter={e => (e.currentTarget.style.color = '#EF4444')}
                    onMouseLeave={e => (e.currentTarget.style.color = '#3a3a3a')}
                  >
                    ✕
                  </button>
                )}
              </div>

              {/* Checklist items */}
              {hasBrief && (
                <div style={{ padding: '4px 14px 10px' }}>
                  {items.map((item, i) => (
                    <label key={i} style={{
                      display: 'flex', alignItems: 'flex-start', gap: 10,
                      padding: '7px 0', cursor: 'pointer',
                      borderBottom: i < items.length - 1 ? '1px solid #1a1a1a' : 'none',
                    }}>
                      <input
                        type="checkbox"
                        checked={!!checked[i]}
                        onChange={() => toggleItem(model.id, platform, i)}
                        style={{ accentColor: GREEN, width: 14, height: 14, flexShrink: 0, marginTop: 2 }}
                      />
                      <span style={{
                        color: checked[i] ? '#3a3a3a' : '#bbb',
                        fontSize: 12, lineHeight: 1.5,
                        textDecoration: checked[i] ? 'line-through' : 'none',
                      }}>
                        {item}
                      </span>
                    </label>
                  ))}
                </div>
              )}

              {/* Bonus Window */}
              {hasBrief && (() => {
                const bd = bonusDates[key] || { startDate: '', endDate: '' }
                const diff = bonusDaysDiff(bd.startDate, bd.endDate)
                const earned = diff !== null && diff <= 10
                const overWindow = diff !== null && diff > 10
                const bonusInp: React.CSSProperties = {
                  background: '#0d0d0d', border: '1px solid #2a2a2a', borderRadius: 6,
                  color: '#ccc', fontSize: 11, padding: '5px 8px', outline: 'none',
                  colorScheme: 'dark', flex: 1, minWidth: 0,
                }
                return (
                  <div style={{ padding: '8px 14px 10px', borderTop: '1px solid #1a1a1a' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 7 }}>
                      <span style={{ fontSize: 10, color: '#444', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8 }}>
                        Bonus Window
                      </span>
                      <span style={{ fontSize: 10, color: '#333' }}>· $50 if completed within 10 days</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <input
                        type="date"
                        value={bd.startDate}
                        onChange={e => updateBonusDate(model.id, platform, 'startDate', e.target.value)}
                        style={bonusInp}
                      />
                      <span style={{ color: '#333', fontSize: 11, flexShrink: 0 }}>→</span>
                      <input
                        type="date"
                        value={bd.endDate}
                        onChange={e => updateBonusDate(model.id, platform, 'endDate', e.target.value)}
                        style={bonusInp}
                      />
                      {earned && (
                        <div style={{
                          display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0,
                          background: 'rgba(34,197,94,0.12)', border: '1px solid rgba(34,197,94,0.3)',
                          borderRadius: 6, padding: '4px 8px',
                        }}>
                          <span style={{ fontSize: 14 }}>💰</span>
                          <span style={{ color: '#22C55E', fontSize: 11, fontWeight: 800 }}>+$50</span>
                        </div>
                      )}
                      {overWindow && (
                        <div style={{
                          display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0,
                          background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)',
                          borderRadius: 6, padding: '4px 8px',
                        }}>
                          <span style={{ fontSize: 11 }}>✕</span>
                          <span style={{ color: '#555', fontSize: 11 }}>{diff}d</span>
                        </div>
                      )}
                    </div>
                  </div>
                )
              })()}

              {isExempt && (
                <div style={{ padding: '8px 14px 10px' }}>
                  <p style={{ color: '#555', fontSize: 12, margin: 0, fontStyle: 'italic' }}>
                    {optOutReason || 'No reason provided'}
                  </p>
                </div>
              )}

              {!hasBrief && !isExempt && (
                <div style={{ padding: '10px 14px', color: '#333', fontSize: 12, fontStyle: 'italic' }}>
                  {step !== 'idle' ? 'Brief in progress...' : 'No brief sent yet'}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ── Monthly Overview ──────────────────────────────────────────────────────────

function getMondaysInMonth(monthDate: Date): Date[] {
  const year = monthDate.getFullYear()
  const month = monthDate.getMonth()
  const mondays: Date[] = []
  const d = new Date(year, month, 1)
  // Advance to first Monday
  while (d.getDay() !== 1) d.setDate(d.getDate() + 1)
  while (d.getMonth() === month) {
    mondays.push(new Date(d))
    d.setDate(d.getDate() + 7)
  }
  return mondays
}

function CompletionRing({ pct, color, size = 72 }: { pct: number; color: string; size?: number }) {
  const r = (size / 2) - 7
  const circ = 2 * Math.PI * r
  const filled = (pct / 100) * circ
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ flexShrink: 0 }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#1e1e1e" strokeWidth={7} />
      {pct > 0 && (
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none"
          stroke={color} strokeWidth={7}
          strokeDasharray={`${filled} ${circ}`}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: 'stroke-dasharray 0.4s ease' }}
        />
      )}
      <text
        x={size / 2} y={size / 2 + 5}
        textAnchor="middle" fill={pct === 0 ? '#333' : '#fff'}
        fontSize={size * 0.2} fontWeight={800}
        style={{ fontFamily: 'inherit' }}
      >
        {pct}%
      </text>
    </svg>
  )
}

function MonthlyOverview({ models }: { models: Model[] }) {
  const [monthOffset, setMonthOffset] = useState(0)
  const [entries, setEntries] = useState<CalendarEntry[]>([])
  const [loadingMo, setLoadingMo] = useState(false)

  const today = new Date()
  const monthDate = new Date(today.getFullYear(), today.getMonth() + monthOffset, 1)
  const mondays = getMondaysInMonth(monthDate)

  const fromDate = formatDate(new Date(monthDate.getFullYear(), monthDate.getMonth(), 1))
  const toDate = formatDate(new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0))

  useEffect(() => {
    setLoadingMo(true)
    fetch(`/api/calendar?from=${fromDate}&to=${toDate}`)
      .then(r => r.ok ? r.json() : { entries: [] })
      .then(j => setEntries(j.entries || []))
      .catch(() => setEntries([]))
      .finally(() => setLoadingMo(false))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromDate, toDate])

  // entryMap[modelId_platform][week_start] = entry
  const entryMap: Record<string, Record<string, CalendarEntry>> = {}
  for (const e of entries) {
    const k = `${e.model_id}_${e.platform}`
    if (!entryMap[k]) entryMap[k] = {}
    entryMap[k][e.week_start] = e
  }

  // One row per model — onlyfans takes priority; fansly-only models get fansly tag
  const modelPairs: { model: Model; platform: 'onlyfans' | 'fansly' }[] = models.map(m => ({
    model: m,
    platform: m.platform === 'fansly' ? 'fansly' : 'onlyfans',
  }))

  const isCurrentMonth = monthOffset === 0
  const monthLabel = `${MONTH_NAMES[monthDate.getMonth()]} ${monthDate.getFullYear()}`

  const navBtn: React.CSSProperties = {
    background: 'transparent', border: '1px solid #2a2a2a', color: '#666',
    borderRadius: 8, padding: '6px 14px', cursor: 'pointer', fontSize: 15, lineHeight: 1,
  }

  return (
    <div>
      {/* Month navigation */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 24 }}>
        <button style={navBtn} onClick={() => setMonthOffset(o => o - 1)}>‹</button>
        <span style={{ color: '#fff', fontSize: 16, fontWeight: 700, minWidth: 160, textAlign: 'center' }}>{monthLabel}</span>
        <button
          style={{ ...navBtn, opacity: isCurrentMonth ? 0.3 : 1, cursor: isCurrentMonth ? 'default' : 'pointer' }}
          onClick={() => setMonthOffset(o => Math.min(o + 1, 0))}
        >›</button>
        {!isCurrentMonth && (
          <button onClick={() => setMonthOffset(0)} style={{ ...navBtn, fontSize: 12, color: '#555', padding: '5px 10px' }}>This month</button>
        )}
        {/* Week header pills */}
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 6, alignItems: 'center' }}>
          {mondays.map((mon, i) => (
            <div key={i} style={{
              background: '#161616', border: '1px solid #2a2a2a', borderRadius: 6,
              padding: '3px 8px', fontSize: 10, color: '#444', fontWeight: 600,
            }}>
              Wk {i + 1} · {mon.getDate()} {MONTH_NAMES[mon.getMonth()].slice(0, 3)}
            </div>
          ))}
        </div>
      </div>

      {loadingMo ? (
        <div style={{ textAlign: 'center', color: '#555', padding: 60, fontSize: 13 }}>Loading...</div>
      ) : modelPairs.length === 0 ? (
        <div style={{ ...cardStyle, padding: 48, textAlign: 'center' }}>
          <p style={{ color: '#555', fontSize: 14 }}>No models yet.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {modelPairs.map(({ model, platform }) => {
            const key = `${model.id}_${platform}`
            const modelWeeks = entryMap[key] || {}
            const color = platform === 'onlyfans' ? PINK : '#A855F7'

            // Classify each Monday in the month
            const weekStats = mondays.map(mon => {
              const ws = formatDate(mon)
              const entry = modelWeeks[ws] || null
              const lsFallback = !entry ? wsLsGet(model.id, platform, ws) : null
              const step = entry?.step || lsFallback?.step || 'idle'
              const isOptOut = entry ? !!entry.opt_out : lsFallback?.step === 'opted_out'
              const isPast = mon <= today
              // A week is "done" only when ALL manager checklist items are ticked
              const checklistText = entry?.summary_checklist || lsFallback?.summaryChecklist || null
              const checklistItems = parseChecklistItems(checklistText)
              const ticks = clGet(model.id, platform, ws)
              const allTicked = checklistItems.length > 0 && checklistItems.every((_, i) => ticks[i] === true)
              return { ws, mon, step, isOptOut, isPast, allTicked, hasBrief: checklistItems.length > 0 }
            })

            // Denominator: past weeks that are NOT opted out
            const applicable = weekStats.filter(w => w.isPast && !w.isOptOut)
            const completed = applicable.filter(w => w.allTicked)
            const pct = applicable.length === 0 ? 0 : Math.round((completed.length / applicable.length) * 100)

            return (
              <div key={key} style={{
                ...cardStyle,
                padding: '18px 20px',
                display: 'flex', alignItems: 'center', gap: 20,
              }}>
                {/* Avatar + name */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, width: 180, flexShrink: 0 }}>
                  <div style={{ width: 40, height: 40, borderRadius: '50%', overflow: 'hidden', flexShrink: 0 }}>
                    {model.photo_url ? (
                      <img src={model.photo_url} alt={model.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      <div style={{ width: '100%', height: '100%', background: color + '22', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700, color }}>
                        {getInitials(model.name)}
                      </div>
                    )}
                  </div>
                  <div>
                    <div style={{ color: '#fff', fontSize: 14, fontWeight: 700, lineHeight: 1.2 }}>{model.name}</div>
                    <div style={{
                      display: 'inline-block', marginTop: 4,
                      background: color + '22', border: `1px solid ${color}55`,
                      borderRadius: 999, padding: '1px 7px',
                      fontSize: 10, fontWeight: 700, color, letterSpacing: 0.3,
                    }}>
                      {platform === 'onlyfans' ? 'OnlyFans' : 'Fansly'}
                    </div>
                  </div>
                </div>

                {/* Week pills */}
                <div style={{ display: 'flex', gap: 8, flex: 1 }}>
                  {weekStats.map(({ allTicked, hasBrief, isOptOut, isPast }, i) => {
                    let bg: string, border: string, icon: string, textCol: string
                    if (isOptOut) {
                      bg = '#1a1a1a'; border = '#2a2a2a'; icon = '💤'; textCol = '#555'
                    } else if (allTicked) {
                      bg = 'rgba(34,197,94,0.1)'; border = 'rgba(34,197,94,0.35)'; icon = '✓'; textCol = '#22C55E'
                    } else if (isPast && hasBrief) {
                      bg = 'rgba(239,68,68,0.08)'; border = 'rgba(239,68,68,0.25)'; icon = '✕'; textCol = '#666'
                    } else if (isPast) {
                      bg = '#141414'; border = '#222'; icon = '–'; textCol = '#333'
                    } else {
                      bg = '#141414'; border = '#1a1a1a'; icon = '·'; textCol = '#2a2a2a'
                    }
                    return (
                      <div key={i} style={{
                        flex: 1, minWidth: 0,
                        background: bg, border: `1px solid ${border}`, borderRadius: 8,
                        padding: '10px 8px', textAlign: 'center',
                      }}>
                        <div style={{ fontSize: isOptOut ? 14 : 13, marginBottom: 2, lineHeight: 1 }}>{icon}</div>
                        <div style={{ color: textCol, fontSize: 10, fontWeight: 700 }}>Wk {i + 1}</div>
                      </div>
                    )
                  })}
                </div>

                {/* Fraction */}
                <div style={{ textAlign: 'center', flexShrink: 0, width: 80 }}>
                  <div style={{ fontSize: 26, fontWeight: 800, color: pct === 100 ? '#22C55E' : pct > 0 ? '#fff' : '#333', lineHeight: 1 }}>
                    {completed.length}
                    <span style={{ color: '#333', fontSize: 18 }}>/</span>
                    {applicable.length}
                  </div>
                  <div style={{ color: '#555', fontSize: 11, marginTop: 3 }}>
                    {applicable.length === 0 ? 'No weeks yet' : 'weeks done'}
                  </div>
                </div>

                {/* Ring chart */}
                <CompletionRing pct={pct} color={pct === 100 ? '#22C55E' : color} />
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

// ── Content Calendar ──────────────────────────────────────────────────────────
function addDays(date: Date, n: number): Date {
  const d = new Date(date)
  d.setDate(d.getDate() + n)
  return d
}

// Always use LOCAL date components — toISOString() converts to UTC which flips
// dates by ±1 day for any timezone offset, corrupting week calculations.
function formatDate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

// Parse a YYYY-MM-DD string as local midnight (no T suffix needed)
function parseDate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

interface CalendarEntry {
  id: number
  model_id: number
  platform: string
  start_date: string | null
  week_start: string
  step: string
  opt_out: boolean
  opt_out_reason: string | null
  summary_checklist: string | null
  ai_message: string | null
  lacking_areas: string[]
  models: { id: number; name: string; photo_url: string | null; platform: string }
}

function ContentCalendar({ models, weeklyState }: { models: Model[]; weeklyState: Record<string, WeeklyTaskState> }) {
  const [viewMode, setViewMode] = useState<'week' | 'month'>('week')
  const [weekOffset, setWeekOffset] = useState(0)
  const [monthOffset, setMonthOffset] = useState(0)
  const [entries, setEntries] = useState<CalendarEntry[]>([])
  const [loadingCal, setLoadingCal] = useState(false)
  const [expanded, setExpanded] = useState<string | null>(null) // `${model_id}_${platform}`

  // Compute date range
  const today = new Date()
  const todayDay = today.getDay()
  const thisMonday = addDays(today, -(todayDay === 0 ? 6 : todayDay - 1))

  const weekStart = addDays(thisMonday, weekOffset * 7)
  const weekEnd = addDays(weekStart, 6)

  const monthDate = new Date(today.getFullYear(), today.getMonth() + monthOffset, 1)
  const monthStart = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1)
  const monthEnd = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0)

  const fromDate = viewMode === 'week' ? formatDate(weekStart) : formatDate(monthStart)
  const toDate = viewMode === 'week' ? formatDate(weekEnd) : formatDate(monthEnd)

  useEffect(() => {
    setLoadingCal(true)
    fetch(`/api/calendar?from=${fromDate}&to=${toDate}`)
      .then(r => r.ok ? r.json() : { entries: [] })
      .then(j => setEntries(j.entries || []))
      .catch(() => setEntries([]))
      .finally(() => setLoadingCal(false))
  }, [fromDate, toDate])

  // Map entries by model+platform key for quick lookup
  const entryMap: Record<string, CalendarEntry> = {}
  for (const e of entries) {
    const k = `${e.model_id}_${e.platform}`
    // prefer entry closest to start_date in range
    if (!entryMap[k] || (e.start_date && (!entryMap[k].start_date || e.start_date > entryMap[k].start_date))) {
      entryMap[k] = e
    }
  }

  // Models that appear on the calendar (have a weekly task in the period)
  // For each model, determine their platform(s) to show
  const calendarModels: { model: Model; platform: 'onlyfans' | 'fansly'; entry: CalendarEntry | null }[] = []
  for (const m of models) {
    if (m.platform === 'onlyfans' || m.platform === 'both') {
      calendarModels.push({ model: m, platform: 'onlyfans', entry: entryMap[`${m.id}_onlyfans`] || null })
    }
    if (m.platform === 'fansly') {
      calendarModels.push({ model: m, platform: 'fansly', entry: entryMap[`${m.id}_fansly`] || null })
    }
  }

  const navBtnStyle: React.CSSProperties = {
    background: 'transparent', border: '1px solid #333', color: '#888',
    borderRadius: 8, padding: '6px 12px', cursor: 'pointer', fontSize: 13,
  }

  // Chip for each model on a given day
  function ModelChip({ model, platform, entry }: { model: Model; platform: 'onlyfans' | 'fansly'; entry: CalendarEntry | null }) {
    const key = `${model.id}_${platform}`
    const isExempt = entry?.opt_out === true
    const isBriefed = entry?.step === 'completed'
    const chipColor = isExempt ? '#333' : PINK
    const textColor = isExempt ? '#555' : '#fff'
    const isOpen = expanded === key

    return (
      <div>
        <div
          onClick={() => setExpanded(isOpen ? null : key)}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 6,
            background: chipColor, borderRadius: 999,
            padding: '3px 10px 3px 4px', cursor: 'pointer',
            border: isOpen ? `1.5px solid ${isExempt ? '#555' : '#fff'}` : '1.5px solid transparent',
            marginBottom: 4, opacity: isExempt ? 0.7 : 1,
          }}
        >
          <div style={{ width: 22, height: 22, borderRadius: '50%', overflow: 'hidden', flexShrink: 0, background: '#111' }}>
            {model.photo_url ? (
              <img src={model.photo_url} alt={model.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            ) : (
              <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 9, fontWeight: 700, color: isExempt ? '#555' : PINK }}>
                {getInitials(model.name)}
              </div>
            )}
          </div>
          <span style={{ fontSize: 11, fontWeight: 600, color: textColor, whiteSpace: 'nowrap' }}>
            {model.name.split(' ')[0]}
          </span>
          {isBriefed && !isExempt && <span style={{ fontSize: 10 }}>✓</span>}
        </div>

        {/* Expanded detail panel */}
        {isOpen && (
          <div style={{
            background: '#161616', border: '1px solid #2a2a2a', borderRadius: 10,
            padding: 12, marginBottom: 8, marginTop: 2,
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span style={{ color: '#fff', fontSize: 13, fontWeight: 700 }}>{model.name}</span>
              <span style={{ fontSize: 10, color: '#555', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                {platform === 'onlyfans' ? 'OnlyFans' : 'Fansly'}
              </span>
            </div>
            {isExempt ? (
              <div>
                <p style={{ color: '#666', fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.5, margin: '0 0 4px' }}>Exempt this week</p>
                <p style={{ color: '#888', fontSize: 12, margin: 0 }}>{entry?.opt_out_reason || 'No reason provided'}</p>
              </div>
            ) : entry?.step === 'completed' || entry?.summary_checklist ? (
              <div>
                {entry.start_date && (
                  <p style={{ color: '#555', fontSize: 11, margin: '0 0 6px' }}>
                    Starting: <span style={{ color: PINK }}>{entry.start_date}</span>
                  </p>
                )}
                {entry.lacking_areas?.length > 0 && (
                  <div style={{ marginBottom: 6 }}>
                    {entry.lacking_areas.map(a => (
                      <span key={a} style={{ display: 'inline-block', background: 'rgba(236,72,153,0.12)', color: PINK, borderRadius: 999, padding: '1px 7px', fontSize: 10, margin: '0 3px 3px 0' }}>{a}</span>
                    ))}
                  </div>
                )}
                {entry.summary_checklist && (
                  <pre style={{ color: '#aaa', fontSize: 11, whiteSpace: 'pre-wrap', margin: 0, fontFamily: 'inherit', lineHeight: 1.6 }}>
                    {entry.summary_checklist}
                  </pre>
                )}
              </div>
            ) : (
              <p style={{ color: '#555', fontSize: 12, margin: 0, fontStyle: 'italic' }}>No brief set for this week</p>
            )}
          </div>
        )}
      </div>
    )
  }

  // ── Week view ──
  function WeekView() {
    const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))

    return (
      <div>
        <div style={{ display: 'grid', gridTemplateColumns: `120px repeat(7, 1fr)`, gap: 1, background: '#1a1a1a', borderRadius: 10, overflow: 'hidden', border: '1px solid #222' }}>
          {/* Header row */}
          <div style={{ background: '#111', padding: '10px 12px' }} />
          {days.map((d, i) => {
            const isToday = formatDate(d) === formatDate(today)
            return (
              <div key={i} style={{ background: '#111', padding: '10px 8px', textAlign: 'center', borderLeft: '1px solid #1a1a1a' }}>
                <div style={{ color: isToday ? PINK : '#555', fontSize: 11, fontWeight: 700, textTransform: 'uppercase' }}>{DAY_NAMES[i]}</div>
                <div style={{ color: isToday ? '#fff' : '#888', fontSize: 13, fontWeight: isToday ? 700 : 400 }}>{d.getDate()}</div>
              </div>
            )
          })}

          {/* Model rows */}
          {calendarModels.map(({ model, platform, entry }) => {
            const lsWeekStart = getMondayOfCurrentWeek()
            const lsFallback = !entry ? wsLsGet(model.id, platform, lsWeekStart) : null
            const chipDateStr = entry?.start_date || entry?.week_start || lsFallback?.startDate || null
            const isExemptFallback = !entry && lsFallback?.step === 'opted_out'
            const startD = chipDateStr ? parseDate(chipDateStr) : null
            return (
              <React.Fragment key={`${model.id}_${platform}`}>
                {/* Label column */}
                <div style={{ background: '#111', padding: '10px 12px', borderTop: '1px solid #1a1a1a', display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div style={{ width: 28, height: 28, borderRadius: '50%', overflow: 'hidden', flexShrink: 0 }}>
                    {model.photo_url ? (
                      <img src={model.photo_url} alt={model.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      <div style={{ width: '100%', height: '100%', background: '#1a1a1a', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 9, fontWeight: 700, color: PINK }}>
                        {getInitials(model.name)}
                      </div>
                    )}
                  </div>
                  <div>
                    <div style={{ color: '#ddd', fontSize: 11, fontWeight: 600 }}>{model.name.split(' ')[0]}</div>
                    <div style={{ color: '#444', fontSize: 10 }}>{platform === 'onlyfans' ? 'OF' : 'FY'}</div>
                  </div>
                </div>
                {/* Day cells */}
                {days.map((d, di) => {
                  const dateStr = formatDate(d)
                  const isStart = startD && formatDate(startD) === dateStr
                  const isExempt = entry?.opt_out || isExemptFallback
                  const inRange = startD && d >= startD
                  return (
                    <div
                      key={di}
                      style={{
                        background: inRange && !isExempt ? 'rgba(236,72,153,0.06)' : '#111',
                        borderLeft: '1px solid #1a1a1a', borderTop: '1px solid #1a1a1a',
                        padding: '8px 6px', minHeight: 44, position: 'relative',
                      }}
                    >
                      {isStart && (
                        <div
                          onClick={() => setExpanded(expanded === `${model.id}_${platform}` ? null : `${model.id}_${platform}`)}
                          style={{
                            background: isExempt ? '#333' : PINK,
                            borderRadius: 6, padding: '3px 8px', cursor: 'pointer',
                            fontSize: 10, color: isExempt ? '#666' : '#fff', fontWeight: 600,
                          }}
                        >
                          {isExempt ? '💤 Exempt' : '▶ Start'}
                        </div>
                      )}
                      {inRange && !isStart && !isExempt && (
                        <div style={{ width: '100%', height: 3, background: 'rgba(236,72,153,0.3)', borderRadius: 2, marginTop: 6 }} />
                      )}
                    </div>
                  )
                })}
              </React.Fragment>
            )
          })}
        </div>

        {/* Expanded detail panel below grid */}
        {expanded && (() => {
          const [eid, ep] = expanded.split('_')
          const em = models.find(m => m.id === parseInt(eid))
          const ee = entryMap[expanded]
          const lsWeekStartExp = getMondayOfCurrentWeek()
          const lsFallbackExp = !ee ? wsLsGet(parseInt(eid), ep, lsWeekStartExp) : null
          if (!em) return null
          const isExemptExp = ee?.opt_out || lsFallbackExp?.step === 'opted_out'
          const checklistExp = ee?.summary_checklist || lsFallbackExp?.summaryChecklist || null
          const startDateExp = ee?.start_date || lsFallbackExp?.startDate || null
          return (
            <div style={{ marginTop: 12, background: '#161616', border: '1px solid #2a2a2a', borderRadius: 10, padding: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
                <span style={{ color: '#fff', fontWeight: 700, fontSize: 14 }}>{em.name} — {ep === 'onlyfans' ? 'OnlyFans' : 'Fansly'}</span>
                <button onClick={() => setExpanded(null)} style={{ ...navBtnStyle, padding: '2px 8px', fontSize: 12 }}>✕</button>
              </div>
              {isExemptExp ? (
                <p style={{ color: '#888', fontSize: 13, margin: 0 }}>💤 Exempt: {ee?.opt_out_reason || lsFallbackExp?.optOutReason || 'No reason given'}</p>
              ) : checklistExp ? (
                <div>
                  {startDateExp && <p style={{ color: '#555', fontSize: 12, margin: '0 0 8px' }}>Starting: <span style={{ color: PINK }}>{startDateExp}</span></p>}
                  {ee?.lacking_areas?.length > 0 && (
                    <div style={{ marginBottom: 8 }}>
                      {ee.lacking_areas.map(a => (
                        <span key={a} style={{ display: 'inline-block', background: 'rgba(236,72,153,0.12)', color: PINK, borderRadius: 999, padding: '2px 8px', fontSize: 11, margin: '0 4px 4px 0' }}>{a}</span>
                      ))}
                    </div>
                  )}
                  <pre style={{ color: '#aaa', fontSize: 12, whiteSpace: 'pre-wrap', margin: 0, fontFamily: 'inherit', lineHeight: 1.7 }}>{checklistExp}</pre>
                </div>
              ) : (
                <p style={{ color: '#555', fontSize: 13, fontStyle: 'italic', margin: 0 }}>No brief set for this week</p>
              )}
            </div>
          )
        })()}
      </div>
    )
  }

  // ── Month view: simple chip-per-day grid ──
  function MonthView() {
    const firstDay = monthStart.getDay() // 0=Sun
    const startOffset = firstDay === 0 ? 6 : firstDay - 1 // Mon-start grid offset
    const daysInMonth = monthEnd.getDate()
    const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7

    return (
      <div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 1, background: '#1a1a1a', borderRadius: 10, overflow: 'hidden', border: '1px solid #222' }}>
          {DAY_NAMES.map(d => (
            <div key={d} style={{ background: '#111', padding: '8px 0', textAlign: 'center', color: '#555', fontSize: 11, fontWeight: 700, textTransform: 'uppercase' }}>{d}</div>
          ))}
          {Array.from({ length: totalCells }, (_, i) => {
            const dayNum = i - startOffset + 1
            if (dayNum < 1 || dayNum > daysInMonth) {
              return <div key={i} style={{ background: '#0d0d0d', minHeight: 80, borderLeft: '1px solid #1a1a1a', borderTop: '1px solid #1a1a1a' }} />
            }
            const d = new Date(monthDate.getFullYear(), monthDate.getMonth(), dayNum)
            const dateStr = formatDate(d)
            const isToday = dateStr === formatDate(today)

            // Find entries whose start_date (or week_start or localStorage startDate) is this day
            const lsCurrentWeek = getMondayOfCurrentWeek()
            const dayEntries = calendarModels.filter(({ model, platform, entry }) => {
              const lsFallbackM = !entry ? wsLsGet(model.id, platform, lsCurrentWeek) : null
              return (entry?.start_date || entry?.week_start || lsFallbackM?.startDate) === dateStr
            })

            return (
              <div key={i} style={{
                background: '#111', minHeight: 80, padding: '6px 6px',
                borderLeft: '1px solid #1a1a1a', borderTop: '1px solid #1a1a1a',
              }}>
                <div style={{ color: isToday ? PINK : '#555', fontSize: 12, fontWeight: isToday ? 700 : 400, marginBottom: 4 }}>{dayNum}</div>
                {dayEntries.map(({ model, platform, entry }) => (
                  <ModelChip key={`${model.id}_${platform}`} model={model} platform={platform} entry={entry} />
                ))}
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  return (
    <div>
      {/* Controls */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button style={navBtnStyle} onClick={() => viewMode === 'week' ? setWeekOffset(w => w - 1) : setMonthOffset(m => m - 1)}>‹</button>
          <span style={{ color: '#fff', fontSize: 14, fontWeight: 600, minWidth: 180, textAlign: 'center' }}>
            {viewMode === 'week'
              ? `${weekStart.getDate()} ${MONTH_NAMES[weekStart.getMonth()]} — ${weekEnd.getDate()} ${MONTH_NAMES[weekEnd.getMonth()]} ${weekEnd.getFullYear()}`
              : `${MONTH_NAMES[monthDate.getMonth()]} ${monthDate.getFullYear()}`
            }
          </span>
          <button style={navBtnStyle} onClick={() => viewMode === 'week' ? setWeekOffset(w => w + 1) : setMonthOffset(m => m + 1)}>›</button>
          <button style={{ ...navBtnStyle, color: '#555', fontSize: 12 }} onClick={() => { setWeekOffset(0); setMonthOffset(0) }}>Today</button>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          {(['week', 'month'] as const).map(v => (
            <button
              key={v}
              onClick={() => setViewMode(v)}
              style={{
                ...navBtnStyle,
                background: viewMode === v ? 'rgba(236,72,153,0.15)' : 'transparent',
                border: `1px solid ${viewMode === v ? PINK : '#333'}`,
                color: viewMode === v ? PINK : '#666',
                textTransform: 'capitalize',
              }}
            >
              {v}
            </button>
          ))}
        </div>
      </div>

      {loadingCal ? (
        <div style={{ textAlign: 'center', color: '#555', padding: 48 }}>Loading calendar...</div>
      ) : viewMode === 'week' ? <WeekView /> : <MonthView />}
    </div>
  )
}

// ── Content Quality Review ────────────────────────────────────────────────────

const CQR_OF_ITEMS = [
  'Camera roll dump uploaded',
  'Profile pic & banner uploaded',
  'Feed content uploaded (20+ posts)',
  'Promo content uploaded',
  'Scripts uploaded (x5)',
  'Teaser videos uploaded (10)',
  'Solo videos uploaded (10)',
  'All content quality checked',
]

const CQR_FANSLY_ITEMS = [
  'Sexting sets uploaded (2+)',
  'Solo videos uploaded (5+)',
  'Premium photos uploaded (30+ per category)',
  'Short-form content uploaded (60+)',
  'All content quality checked',
]

function cqrDriveKey(modelId: number, platform: string) { return `nt_drive_${modelId}_${platform}` }
function cqrReviewKey(modelId: number, platform: string) { return `nt_cqr_${modelId}_${platform}` }

function getFolderEmbedUrl(url: string): string | null {
  const match = url.match(/\/folders\/([a-zA-Z0-9_-]+)/)
  if (!match) return null
  return `https://drive.google.com/embeddedfolderview?id=${match[1]}#grid`
}

function ContentQualityReview({ models }: { models: Model[] }) {
  const [platform, setPlatform] = useState<'onlyfans' | 'fansly'>('onlyfans')
  const [selectedModelId, setSelectedModelId] = useState<number | null>(null)
  const [driveUrls, setDriveUrls] = useState<Record<string, string>>({})
  const [reviewState, setReviewState] = useState<Record<string, Record<number, boolean>>>({})
  const [isEditingUrl, setIsEditingUrl] = useState(false)
  const [editingUrlText, setEditingUrlText] = useState('')

  // Load all drive URLs and review state from localStorage on mount
  useEffect(() => {
    const urls: Record<string, string> = {}
    const reviews: Record<string, Record<number, boolean>> = {}
    for (const m of models) {
      for (const plat of ['onlyfans', 'fansly'] as const) {
        const url = localStorage.getItem(cqrDriveKey(m.id, plat)) || ''
        if (url) urls[`${m.id}_${plat}`] = url
        try {
          const rd = localStorage.getItem(cqrReviewKey(m.id, plat))
          if (rd) reviews[`${m.id}_${plat}`] = JSON.parse(rd)
        } catch {}
      }
    }
    setDriveUrls(urls)
    setReviewState(reviews)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [models.length])

  // Models available for each platform.
  // 'both' models appear under OnlyFans only — no duplication on Fansly tab.
  const platformModels = models.filter(m =>
    platform === 'onlyfans'
      ? (m.platform === 'onlyfans' || m.platform === 'both')
      : (m.platform === 'fansly')
  )

  // Auto-select first model when platform changes
  useEffect(() => {
    setSelectedModelId(platformModels[0]?.id ?? null)
    setIsEditingUrl(false)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [platform])

  // Auto-select on first load
  useEffect(() => {
    if (selectedModelId === null && platformModels.length > 0) {
      setSelectedModelId(platformModels[0].id)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [platformModels.length])

  const currentModel = models.find(m => m.id === selectedModelId) ?? null
  const stateKey = currentModel ? `${currentModel.id}_${platform}` : ''
  const currentDriveUrl = driveUrls[stateKey] || ''
  const currentReview = reviewState[stateKey] || {}
  const reviewItems = platform === 'onlyfans' ? CQR_OF_ITEMS : CQR_FANSLY_ITEMS
  const doneCount = reviewItems.filter((_, i) => currentReview[i]).length
  const allDone = doneCount === reviewItems.length && reviewItems.length > 0
  const embedUrl = currentDriveUrl ? getFolderEmbedUrl(currentDriveUrl) : null

  function saveUrl() {
    if (!currentModel) return
    const url = editingUrlText.trim()
    localStorage.setItem(cqrDriveKey(currentModel.id, platform), url)
    setDriveUrls(prev => ({ ...prev, [stateKey]: url }))
    setIsEditingUrl(false)
    setEditingUrlText('')
  }

  function toggleReview(idx: number) {
    if (!currentModel) return
    const updated = { ...currentReview, [idx]: !currentReview[idx] }
    setReviewState(prev => ({ ...prev, [stateKey]: updated }))
    localStorage.setItem(cqrReviewKey(currentModel.id, platform), JSON.stringify(updated))
  }

  const platPill = (p: 'onlyfans' | 'fansly'): React.CSSProperties => ({
    padding: '6px 20px', borderRadius: 999, cursor: 'pointer', fontWeight: 700, fontSize: 13,
    background: platform === p ? (p === 'onlyfans' ? PINK : '#A855F7') : 'transparent',
    border: `1px solid ${platform === p ? (p === 'onlyfans' ? PINK : '#A855F7') : '#333'}`,
    color: platform === p ? '#fff' : '#666',
    transition: 'all 0.15s',
  })

  return (
    <div>
      {/* Platform toggle */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
        <button style={platPill('onlyfans')} onClick={() => setPlatform('onlyfans')}>OnlyFans</button>
        <button style={platPill('fansly')} onClick={() => setPlatform('fansly')}>Fansly</button>
      </div>

      {platformModels.length === 0 ? (
        <div style={{ ...cardStyle, padding: 48, textAlign: 'center' }}>
          <p style={{ color: '#555', fontSize: 14 }}>No {platform === 'onlyfans' ? 'OnlyFans' : 'Fansly'} models yet.</p>
        </div>
      ) : (
        <>
          {/* Model tabs */}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 20 }}>
            {platformModels.map(m => {
              const mk = `${m.id}_${platform}`
              const rev = reviewState[mk] || {}
              const items = platform === 'onlyfans' ? CQR_OF_ITEMS : CQR_FANSLY_ITEMS
              const done = items.filter((_, i) => rev[i]).length
              const complete = done === items.length && items.length > 0
              const isSelected = selectedModelId === m.id
              const accentColor = platform === 'onlyfans' ? PINK : '#A855F7'
              return (
                <button
                  key={m.id}
                  onClick={() => { setSelectedModelId(m.id); setIsEditingUrl(false) }}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 8,
                    padding: '8px 16px', borderRadius: 9, cursor: 'pointer',
                    fontWeight: 600, fontSize: 13,
                    background: isSelected ? `${accentColor}22` : 'transparent',
                    border: `1px solid ${isSelected ? accentColor : '#2a2a2a'}`,
                    color: isSelected ? '#fff' : '#666',
                    transition: 'all 0.15s',
                  }}
                >
                  {complete && <span style={{ fontSize: 11 }}>✓</span>}
                  {m.name}
                  <span style={{
                    fontSize: 10, fontWeight: 700,
                    color: complete ? '#22C55E' : '#444',
                  }}>{done}/{items.length}</span>
                </button>
              )
            })}
          </div>

          {currentModel && (
            <div style={{ display: 'flex', gap: 20, alignItems: 'flex-start' }}>

              {/* ── Drive folder panel ── */}
              <div style={{ flex: 1, minWidth: 0, ...cardStyle, overflow: 'hidden' }}>
                {/* Header */}
                <div style={{ padding: '14px 18px', borderBottom: '1px solid #1a1a1a', display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: 16 }}>📁</span>
                      <span style={{ color: '#fff', fontSize: 14, fontWeight: 700 }}>
                        {currentModel.name} — {platform === 'onlyfans' ? 'OnlyFans' : 'Fansly'} Drive
                      </span>
                    </div>
                    <p style={{ color: '#555', fontSize: 12, margin: '2px 0 0' }}>
                      Content folder for review
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
                    {currentDriveUrl && (
                      <a
                        href={currentDriveUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          background: 'rgba(66,133,244,0.12)',
                          border: '1px solid rgba(66,133,244,0.35)',
                          color: '#4285F4', borderRadius: 7, padding: '5px 12px',
                          fontSize: 11, fontWeight: 700, textDecoration: 'none',
                          display: 'flex', alignItems: 'center', gap: 5,
                        }}
                      >
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                          <polyline points="15 3 21 3 21 9" /><line x1="10" y1="14" x2="21" y2="3" />
                        </svg>
                        Open in Drive
                      </a>
                    )}
                    <button
                      onClick={() => { setEditingUrlText(currentDriveUrl); setIsEditingUrl(v => !v) }}
                      style={{
                        background: 'transparent', border: '1px solid #2a2a2a', color: '#555',
                        borderRadius: 7, padding: '5px 10px', fontSize: 11, cursor: 'pointer',
                        fontWeight: 600,
                      }}
                    >
                      {currentDriveUrl ? '✎ Edit URL' : '+ Link folder'}
                    </button>
                  </div>
                </div>

                {/* URL input (collapsible) */}
                {isEditingUrl && (
                  <div style={{ padding: '12px 18px', borderBottom: '1px solid #1a1a1a', background: '#0d0d0d' }}>
                    <p style={{ color: '#666', fontSize: 12, margin: '0 0 8px' }}>
                      Paste the Google Drive folder URL for {currentModel.name}:
                    </p>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <input
                        type="text"
                        value={editingUrlText}
                        onChange={e => setEditingUrlText(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && saveUrl()}
                        placeholder="https://drive.google.com/drive/folders/..."
                        autoFocus
                        style={{ ...inputStyle, flex: 1, fontSize: 12 }}
                      />
                      <button onClick={saveUrl} style={{ ...btnPink, fontSize: 12, padding: '6px 14px' }}>Save</button>
                      <button onClick={() => setIsEditingUrl(false)} style={{ ...btnOutline, fontSize: 12, padding: '6px 12px' }}>Cancel</button>
                    </div>
                  </div>
                )}

                {/* Drive embed or empty state */}
                {embedUrl ? (
                  <iframe
                    key={embedUrl}
                    src={embedUrl}
                    style={{ width: '100%', height: 520, border: 'none', display: 'block', background: '#0d0d0d' }}
                    title={`${currentModel.name} ${platform} Drive`}
                  />
                ) : (
                  <div style={{ padding: '60px 24px', textAlign: 'center' }}>
                    <div style={{ fontSize: 40, marginBottom: 12 }}>📁</div>
                    <p style={{ color: '#555', fontSize: 14, margin: '0 0 6px' }}>No folder linked yet.</p>
                    <p style={{ color: '#333', fontSize: 12, margin: '0 0 20px' }}>
                      Paste the Google Drive folder URL to embed it here.
                    </p>
                    <button
                      onClick={() => { setEditingUrlText(''); setIsEditingUrl(true) }}
                      style={btnPink}
                    >
                      + Link Google Drive Folder
                    </button>
                  </div>
                )}
              </div>

              {/* ── Review checklist ── */}
              <div style={{ width: 260, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ ...cardStyle, padding: '16px 18px' }}>
                  {/* Header */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                    <div>
                      <h3 style={{ color: '#fff', fontSize: 13, fontWeight: 700, margin: 0 }}>Content Review</h3>
                      <p style={{ color: '#555', fontSize: 11, margin: '2px 0 0' }}>Tick when confirmed</p>
                    </div>
                    <span style={{
                      background: allDone ? 'rgba(34,197,94,0.15)' : '#161616',
                      border: `1px solid ${allDone ? 'rgba(34,197,94,0.4)' : '#2a2a2a'}`,
                      color: allDone ? '#22C55E' : '#555',
                      borderRadius: 999, padding: '3px 10px', fontSize: 11, fontWeight: 700,
                    }}>
                      {doneCount}/{reviewItems.length}
                    </span>
                  </div>

                  {allDone && (
                    <div style={{
                      background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.25)',
                      borderRadius: 8, padding: '8px 12px', marginBottom: 12, textAlign: 'center',
                    }}>
                      <span style={{ color: '#22C55E', fontSize: 12, fontWeight: 700 }}>🎉 Review complete!</span>
                    </div>
                  )}

                  <div>
                    {reviewItems.map((item, i) => (
                      <label key={i} style={{
                        display: 'flex', alignItems: 'flex-start', gap: 10,
                        padding: '9px 0', cursor: 'pointer',
                        borderBottom: i < reviewItems.length - 1 ? '1px solid #1a1a1a' : 'none',
                      }}>
                        <input
                          type="checkbox"
                          checked={!!currentReview[i]}
                          onChange={() => toggleReview(i)}
                          style={{ accentColor: GREEN, width: 14, height: 14, flexShrink: 0, marginTop: 2 }}
                        />
                        <span style={{
                          color: currentReview[i] ? '#3a3a3a' : '#bbb',
                          fontSize: 12, lineHeight: 1.5,
                          textDecoration: currentReview[i] ? 'line-through' : 'none',
                          transition: 'all 0.15s',
                        }}>
                          {item}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Model avatar card */}
                <div style={{ ...cardStyle, padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ width: 40, height: 40, borderRadius: '50%', overflow: 'hidden', flexShrink: 0, background: '#1a1a1a' }}>
                    {currentModel.photo_url ? (
                      <img src={currentModel.photo_url} alt={currentModel.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700, color: platform === 'onlyfans' ? PINK : '#A855F7' }}>
                        {getInitials(currentModel.name)}
                      </div>
                    )}
                  </div>
                  <div>
                    <div style={{ color: '#fff', fontSize: 13, fontWeight: 700 }}>{currentModel.name}</div>
                    <div style={{ color: '#555', fontSize: 11, marginTop: 2 }}>
                      {platform === 'onlyfans' ? 'OnlyFans' : 'Fansly'} · Onboarding review
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}

// ── Add Model Modal ──────────────────────────────────────────────────────────
interface AddModelFormData {
  name: string
  platform: 'onlyfans' | 'fansly' | 'both'
  pay_structure: 'split' | 'salary'
  split_percentage: string
  salary_amount: string
  start_date: string
  notes: string
  photo_url: string
}

const EMPTY_ADD_FORM: AddModelFormData = {
  name: '', platform: 'onlyfans', pay_structure: 'split',
  split_percentage: '', salary_amount: '', start_date: '', notes: '', photo_url: '',
}

function AddModelModal({ onClose, onSuccess }: { onClose: () => void; onSuccess: (model: Model) => void }) {
  const [form, setForm] = useState<AddModelFormData>(EMPTY_ADD_FORM)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function setField(field: keyof AddModelFormData, value: string) {
    setForm(prev => ({ ...prev, [field]: value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.name.trim()) { setError('Model name is required'); return }
    setSaving(true)
    setError(null)

    const body: Record<string, unknown> = {
      name: form.name.trim(),
      platform: form.platform,
      pay_structure: form.pay_structure,
      start_date: form.start_date || null,
      notes: form.notes.trim() || null,
      photo_url: form.photo_url.trim() || null,
    }
    if (form.pay_structure === 'split') {
      body.split_percentage = form.split_percentage ? parseFloat(form.split_percentage) : null
    } else {
      body.salary_amount = form.salary_amount ? parseFloat(form.salary_amount) : null
    }

    try {
      const res = await fetch('/api/models', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.error || 'Failed to add model'); setSaving(false); return }
      onSuccess(data.model)
    } catch {
      setError('Network error — please try again')
      setSaving(false)
    }
  }

  const inp: React.CSSProperties = {
    width: '100%', background: '#0d0d0d', border: '1px solid #333',
    borderRadius: 8, padding: '10px 12px', color: '#fff',
    fontSize: 14, outline: 'none', boxSizing: 'border-box',
  }
  const lbl: React.CSSProperties = {
    display: 'block', color: '#999', fontSize: 11, fontWeight: 700,
    textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 6,
  }
  const pillBtn = (active: boolean): React.CSSProperties => ({
    flex: 1, padding: '9px 0', borderRadius: 8,
    border: `1px solid ${active ? PINK : '#333'}`,
    background: active ? 'rgba(236,72,153,0.12)' : 'transparent',
    color: active ? PINK : '#666',
    fontSize: 13, fontWeight: 600, cursor: 'pointer',
  })

  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 1000,
        background: 'rgba(0,0,0,0.78)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24,
      }}
      onClick={e => { if (e.target === e.currentTarget) onClose() }}
    >
      <div style={{
        background: '#111', border: `1.5px solid ${PINK}`,
        borderRadius: 16, width: '100%', maxWidth: 520,
        maxHeight: '90vh', overflowY: 'auto', padding: 32,
      }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 28 }}>
          <div>
            <h2 style={{ color: '#fff', fontSize: 20, fontWeight: 800, margin: 0 }}>Add New Model</h2>
            <p style={{ color: '#666', fontSize: 13, margin: '4px 0 0' }}>Fill in the details to add this model to NovaTracker</p>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#555', cursor: 'pointer', fontSize: 24, lineHeight: 1, padding: 2 }}>×</button>
        </div>

        <form onSubmit={handleSubmit}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

            {/* Name */}
            <div>
              <label style={lbl}>Model Name <span style={{ color: PINK }}>*</span></label>
              <input type="text" value={form.name} onChange={e => setField('name', e.target.value)}
                placeholder="e.g. Madison" style={inp} autoFocus />
            </div>

            {/* Platform */}
            <div>
              <label style={lbl}>Platform <span style={{ color: PINK }}>*</span></label>
              <div style={{ display: 'flex', gap: 8 }}>
                {(['onlyfans', 'fansly', 'both'] as const).map(p => (
                  <button key={p} type="button" onClick={() => setField('platform', p)} style={pillBtn(form.platform === p)}>
                    {p === 'onlyfans' ? 'OnlyFans' : p === 'fansly' ? 'Fansly' : 'Both'}
                  </button>
                ))}
              </div>
            </div>

            {/* Pay Structure */}
            <div>
              <label style={lbl}>Pay Structure</label>
              <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
                {(['split', 'salary'] as const).map(ps => (
                  <button key={ps} type="button" onClick={() => setField('pay_structure', ps)} style={pillBtn(form.pay_structure === ps)}>
                    {ps === 'split' ? 'Revenue Split %' : 'Monthly Salary'}
                  </button>
                ))}
              </div>
              {form.pay_structure === 'split' ? (
                <div style={{ position: 'relative' }}>
                  <input type="number" min="0" max="100" value={form.split_percentage}
                    onChange={e => setField('split_percentage', e.target.value)}
                    placeholder="e.g. 20" style={{ ...inp, paddingRight: 36 }} />
                  <span style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', color: '#555', fontSize: 14 }}>%</span>
                </div>
              ) : (
                <div style={{ position: 'relative' }}>
                  <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#555', fontSize: 14 }}>$</span>
                  <input type="number" min="0" value={form.salary_amount}
                    onChange={e => setField('salary_amount', e.target.value)}
                    placeholder="e.g. 2000" style={{ ...inp, paddingLeft: 28 }} />
                </div>
              )}
            </div>

            {/* Start Date */}
            <div>
              <label style={lbl}>Start Date</label>
              <input type="date" value={form.start_date} onChange={e => setField('start_date', e.target.value)}
                style={{ ...inp, colorScheme: 'dark' }} />
            </div>

            {/* Photo URL */}
            <div>
              <label style={lbl}>
                Profile Photo URL{' '}
                <span style={{ color: '#555', fontWeight: 400, textTransform: 'none', fontSize: 11 }}>(optional — you can upload later)</span>
              </label>
              <input type="url" value={form.photo_url} onChange={e => setField('photo_url', e.target.value)}
                placeholder="https://..." style={inp} />
            </div>

            {/* Notes */}
            <div>
              <label style={lbl}>
                Notes{' '}
                <span style={{ color: '#555', fontWeight: 400, textTransform: 'none', fontSize: 11 }}>(optional)</span>
              </label>
              <textarea value={form.notes} onChange={e => setField('notes', e.target.value)}
                placeholder="Any additional info about this model..." rows={3}
                style={{ ...inp, resize: 'vertical', fontFamily: 'inherit' }} />
            </div>

            {/* Error */}
            {error && (
              <div style={{
                background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)',
                borderRadius: 8, padding: '10px 14px', color: '#EF4444', fontSize: 13,
              }}>
                {error}
              </div>
            )}

            {/* Actions */}
            <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
              <button type="button" onClick={onClose} style={{
                flex: 1, padding: '11px 0', borderRadius: 9,
                background: 'transparent', border: '1px solid #333',
                color: '#666', fontSize: 14, fontWeight: 600, cursor: 'pointer',
              }}>
                Cancel
              </button>
              <button type="submit" disabled={saving} style={{
                flex: 2, padding: '11px 0', borderRadius: 9,
                background: saving ? '#333' : PINK, border: 'none',
                color: saving ? '#666' : '#fff', fontSize: 14, fontWeight: 700,
                cursor: saving ? 'not-allowed' : 'pointer', transition: 'background 0.15s',
              }}>
                {saving ? 'Adding Model...' : 'Add Model'}
              </button>
            </div>

          </div>
        </form>
      </div>
    </div>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function ModelManagementPage() {
  const [sectionView, setSectionView] = useState<'planning' | 'quality'>('planning')
  const [activePlatform, setActivePlatform] = useState<'onlyfans' | 'fansly'>('onlyfans')
  const [activeTab, setActiveTab] = useState<'onboarding' | 'weekly' | 'calendar' | 'monthly'>('onboarding')
  const [models, setModels] = useState<Model[]>([])
  const [loading, setLoading] = useState(true)
  const [expandedModel, setExpandedModel] = useState<number | null>(null)
  const [showAddModel, setShowAddModel] = useState(false)
  const [addModelSuccess, setAddModelSuccess] = useState<string | null>(null)

  // checklist state: key = `${model_id}_${platform}`
  const [checklistState, setChecklistState] = useState<Record<string, Record<string, boolean>>>({})
  // weekly state: key = `${model_id}_${platform}`
  const [weeklyState, setWeeklyState] = useState<Record<string, WeeklyTaskState>>({})
  const [contentListRefreshKey, setContentListRefreshKey] = useState(0)

  const saveTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({})
  const fetchedOnboarding = useRef<Set<string>>(new Set())
  const pendingSaves = useRef<Record<string, { modelId: number; platform: string; items: Record<string, boolean> }>>({})
  const pendingWeeklySaves = useRef<Record<string, { modelId: number; platform: string; state: WeeklyTaskState; weekStart: string }>>({})

  // Flush any unsaved changes when navigating away
  useEffect(() => {
    return () => {
      // Onboarding checklist saves
      Object.values(pendingSaves.current).forEach(({ modelId, platform, items }) => {
        clearTimeout(saveTimers.current[`${modelId}_${platform}`])
        fetch('/api/model-onboarding', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ model_id: modelId, platform, checklist_items: items }),
          keepalive: true,
        })
      })
      // Weekly task saves
      Object.values(pendingWeeklySaves.current).forEach(({ modelId, platform, state, weekStart }) => {
        clearTimeout(saveTimers.current[`weekly_${modelId}_${platform}`])
        fetch('/api/model-weekly-tasks', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model_id: modelId, platform, week_start: weekStart,
            sufficient_items: state.sufficient, gap_descriptions: state.gaps,
            generated_content_list: state.generated,
            step: state.step, lacking_areas: state.lackingAreas,
            focus_text: state.focusText, ai_message: state.aiMessage,
            summary_checklist: state.summaryChecklist,
            start_date: state.startDate || null,
            opt_out: state.step === 'opted_out', opt_out_reason: state.optOutReason,
          }),
          keepalive: true,
        })
      })
    }
  }, [])
  const weekStart = getMondayOfCurrentWeek()

  // ── Load models ──
  const loadModels = useCallback(() => {
    fetch('/api/models')
      .then(r => r.ok ? r.json() : { models: [] })
      .then(j => {
        setModels(j.models || [])
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [])

  const refreshKey = useRefreshKey()

  // Re-run on any global DB change (Realtime / tab-focus / poll)
  useEffect(() => {
    loadModels()
    fetchedOnboarding.current.clear()
    setContentListRefreshKey(k => k + 1)
  }, [loadModels, refreshKey])

  // ── Update photo_url in local state after upload ──
  function updateModelPhoto(modelId: number, url: string) {
    setModels(prev => prev.map(m => m.id === modelId ? { ...m, photo_url: url } : m))
  }

  // ── Filtered models ──
  const platformModels = models.filter(m =>
    m.platform === activePlatform || m.platform === 'both'
  )
  const onboardedModels = platformModels.filter(m =>
    getOnboardingStage(checklistState[`${m.id}_${activePlatform}`], activePlatform) >= 2
  )

  // ── Load onboarding state (skips if already fetched) ──
  const loadOnboarding = useCallback(async (modelId: number, platform: string) => {
    const key = `${modelId}_${platform}`
    if (fetchedOnboarding.current.has(key)) return
    fetchedOnboarding.current.add(key)
    const res = await fetch(`/api/model-onboarding?model_id=${modelId}&platform=${platform}`)
    if (!res.ok) return
    const j = await res.json()
    const apiItems: Record<string, boolean> = j.onboarding?.[0]?.checklist_items || {}
    // localStorage is written synchronously on every tick, so it's always fresher than the API
    const localItems = lsGet(modelId, platform) || {}
    const items = { ...apiItems, ...localItems }
    // Also respect any in-memory ticks already made this session
    setChecklistState(prev => ({ ...prev, [key]: { ...items, ...(prev[key] || {}) } }))
  }, [])

  // ── Pre-load checklists ──
  useEffect(() => {
    if (models.length === 0) return
    if (activeTab === 'onboarding') {
      models
        .filter(m => m.platform === activePlatform || m.platform === 'both')
        .forEach(m => loadOnboarding(m.id, activePlatform))
    } else if (activeTab === 'weekly') {
      // Load both platforms so the stage calc works for every model
      models.forEach(m => {
        if (m.platform === 'onlyfans' || m.platform === 'both') loadOnboarding(m.id, 'onlyfans')
        if (m.platform === 'fansly' || m.platform === 'both') loadOnboarding(m.id, 'fansly')
      })
    }
  }, [activeTab, activePlatform, models, loadOnboarding])

  // ── Load weekly state when model expands (weekly tab) ──
  const loadWeekly = useCallback(async (modelId: number, platform: string) => {
    const key = `${modelId}_${platform}`
    if (weeklyState[key]) return // already loaded
    const res = await fetch(`/api/model-weekly-tasks?model_id=${modelId}&platform=${platform}&week_start=${weekStart}`)
    if (!res.ok) return
    const j = await res.json()
    const task = j.tasks?.[0] || j.task
    if (task) {
      setWeeklyState(prev => ({
        ...prev,
        [key]: {
          sufficient: task.sufficient_items || [],
          gaps: task.gap_descriptions || {},
          generated: task.generated_content_list || null,
          phase1Touched: (task.sufficient_items?.length > 0) || !!task.generated_content_list,
          step: (task.step as WeeklyStep) || 'idle',
          lackingAreas: task.lacking_areas || [],
          focusText: task.focus_text || '',
          aiMessage: task.ai_message || '',
          summaryChecklist: task.summary_checklist || '',
          startDate: task.start_date || '',
          optOutReason: task.opt_out_reason || '',
        },
      }))
    }
  }, [weekStart, weeklyState])

  // ── Handle expand ──
  function handleExpand(modelId: number) {
    const next = expandedModel === modelId ? null : modelId
    setExpandedModel(next)
    if (next !== null) {
      if (activeTab === 'onboarding') loadOnboarding(next, activePlatform)
      if (activeTab === 'weekly') loadWeekly(next, activePlatform)
    }
  }

  // ── When tab or platform changes, reset expansion & reload if needed ──
  useEffect(() => {
    setExpandedModel(null)
  }, [activeTab, activePlatform])

  // ── Toggle checklist item ──
  function toggleChecklist(modelId: number, item: string, val: boolean) {
    const key = `${modelId}_${activePlatform}`
    const current = checklistState[key] || {}
    const updated = { ...current, [item]: val }
    const complete = buildCompleteState(updated, activePlatform)
    setChecklistState(prev => ({ ...prev, [key]: complete }))

    // Write to localStorage synchronously — survives navigation regardless of API timing
    lsSet(modelId, activePlatform, complete)

    // Track as pending so unmount flush can fire it if user navigates before debounce
    pendingSaves.current[key] = { modelId, platform: activePlatform, items: complete }

    if (saveTimers.current[key]) clearTimeout(saveTimers.current[key])
    saveTimers.current[key] = setTimeout(() => {
      delete pendingSaves.current[key]
      fetch('/api/model-onboarding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model_id: modelId, platform: activePlatform, checklist_items: complete }),
        keepalive: true,
      })
    }, 300)
  }

  // ── Update weekly state and auto-save ──
  function updateWeeklyState(modelId: number, platform: 'onlyfans' | 'fansly', next: WeeklyTaskState) {
    const key = `${modelId}_${platform}`
    setWeeklyState(prev => ({ ...prev, [key]: next }))

    const body = JSON.stringify({
      model_id: modelId, platform, week_start: weekStart,
      sufficient_items: next.sufficient, gap_descriptions: next.gaps,
      generated_content_list: next.generated,
      step: next.step, lacking_areas: next.lackingAreas,
      focus_text: next.focusText, ai_message: next.aiMessage,
      summary_checklist: next.summaryChecklist,
      start_date: next.startDate || null,
      opt_out: next.step === 'opted_out', opt_out_reason: next.optOutReason,
    })

    const doSave = () => fetch('/api/model-weekly-tasks', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true,
    })

    if (saveTimers.current[`weekly_${key}`]) clearTimeout(saveTimers.current[`weekly_${key}`])

    if (next.step === 'completed' || next.step === 'opted_out') {
      // Write to localStorage synchronously so content list survives navigation away and back
      wsLsSet(modelId, platform, weekStart, {
        step: next.step,
        summaryChecklist: next.summaryChecklist,
        startDate: next.startDate,
        optOutReason: next.optOutReason,
      })
      // Terminal states: save to DB immediately, then re-fetch content list
      delete pendingWeeklySaves.current[key]
      doSave().then(() => {
        setTimeout(() => setContentListRefreshKey(k => k + 1), 800)
      })
    } else {
      // Intermediate steps: debounce to avoid excessive writes
      pendingWeeklySaves.current[key] = { modelId, platform, state: next, weekStart }
      saveTimers.current[`weekly_${key}`] = setTimeout(() => {
        delete pendingWeeklySaves.current[key]
        doSave()
      }, 400)
    }
  }

  // ── Styles ──
  const tabBtnStyle = (active: boolean): React.CSSProperties => ({
    flex: 1, height: 44, borderRadius: 10, cursor: 'pointer', fontWeight: 700, fontSize: 14,
    background: active ? PINK : 'transparent',
    border: active ? `1px solid ${PINK}` : '1px solid #333',
    color: active ? '#fff' : '#888',
    transition: 'all 0.15s',
  })

  const platformPillStyle = (active: boolean): React.CSSProperties => ({
    padding: '5px 16px', borderRadius: 999, cursor: 'pointer', fontWeight: 600, fontSize: 12,
    background: active ? 'rgba(236,72,153,0.15)' : 'transparent',
    border: `1px solid ${active ? PINK : '#333'}`,
    color: active ? PINK : '#666',
    transition: 'all 0.15s',
  })

  return (
    <div style={{ background: BG_PAGE, minHeight: '100vh', padding: '32px 28px', color: '#fff' }}>

      {/* ── Page Header Card ── */}
      <div style={{
        background: BG_CARD,
        border: `1.5px solid ${PINK}`,
        borderRadius: 14,
        padding: '20px 24px',
        marginBottom: 24,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 16,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{
            width: 44, height: 44, borderRadius: 10,
            background: 'rgba(236,72,153,0.15)',
            border: `1px solid rgba(236,72,153,0.3)`,
            display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
          }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={PINK} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
          </div>
          <div>
            <h1 style={{ color: '#fff', fontSize: 22, fontWeight: 800, margin: 0, letterSpacing: -0.5 }}>
              Model Management
            </h1>
            <p style={{ color: '#888', fontSize: 13, margin: '2px 0 0' }}>
              Onboarding &amp; weekly scheduling
            </p>
          </div>
        </div>
        <div style={{ textAlign: 'right', flexShrink: 0 }}>
          <div style={{ fontSize: 28, fontWeight: 800, color: PINK, lineHeight: 1 }}>
            {models.length}
          </div>
          <div style={{ fontSize: 11, color: '#888', marginTop: 2, textTransform: 'uppercase', letterSpacing: 0.5 }}>
            {models.length === 1 ? 'model' : 'models'} in agency
          </div>
        </div>
      </div>

      {/* ── Section Toggle ── */}
      <div style={{
        display: 'flex', gap: 0, marginBottom: 20,
        background: '#111', border: '1px solid #222', borderRadius: 12, padding: 4,
      }}>
        {([
          { key: 'planning', label: '📋  Onboarding & Weekly Planning' },
          { key: 'quality',  label: '✅  Content Quality Review' },
        ] as { key: 'planning' | 'quality'; label: string }[]).map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setSectionView(key)}
            style={{
              flex: 1, padding: '10px 20px', borderRadius: 9, cursor: 'pointer',
              background: sectionView === key ? '#1e1e1e' : 'transparent',
              border: 'none',
              color: sectionView === key ? '#fff' : '#555',
              fontSize: 13, fontWeight: 700, transition: 'all 0.15s',
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {/* ── Onboarding & Weekly Planning sub-tabs ── */}
      {sectionView === 'planning' && (
        <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
          <button style={tabBtnStyle(activeTab === 'onboarding')} onClick={() => setActiveTab('onboarding')}>
            Onboarding
          </button>
          <button style={tabBtnStyle(activeTab === 'weekly')} onClick={() => setActiveTab('weekly')}>
            Weekly Schedule
          </button>
          <button style={tabBtnStyle(activeTab === 'calendar')} onClick={() => setActiveTab('calendar')}>
            Content Calendar
          </button>
          <button style={tabBtnStyle(activeTab === 'monthly')} onClick={() => setActiveTab('monthly')}>
            Monthly Overview
          </button>
        </div>
      )}

      {/* ── Content Quality Review section ── */}
      {sectionView === 'quality' && !loading && (
        <ContentQualityReview models={models} />
      )}

      {/* ── Platform Toggle + Add Model (Onboarding only) ── */}
      {sectionView === 'planning' && activeTab === 'onboarding' && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <button style={platformPillStyle(activePlatform === 'onlyfans')} onClick={() => setActivePlatform('onlyfans')}>
              OnlyFans
            </button>
            <button style={platformPillStyle(activePlatform === 'fansly')} onClick={() => setActivePlatform('fansly')}>
              Fansly
            </button>
          </div>
          <button
            onClick={() => { setShowAddModel(true); setAddModelSuccess(null) }}
            style={{
              display: 'flex', alignItems: 'center', gap: 7,
              background: 'rgba(236,72,153,0.12)',
              border: `1px solid rgba(236,72,153,0.35)`,
              borderRadius: 9, padding: '8px 16px',
              color: PINK, fontSize: 13, fontWeight: 700, cursor: 'pointer',
              transition: 'all 0.15s',
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            Add Model
          </button>
        </div>
      )}

      {/* ── Add Model success flash ── */}
      {sectionView === 'planning' && activeTab === 'onboarding' && addModelSuccess && (
        <div style={{
          background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.3)',
          borderRadius: 10, padding: '10px 16px', marginBottom: 16,
          display: 'flex', alignItems: 'center', gap: 10,
          color: GREEN, fontSize: 13, fontWeight: 600,
        }}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
            <polyline points="22 4 12 14.01 9 11.01" />
          </svg>
          {addModelSuccess}
        </div>
      )}

      {/* ── Loading ── */}
      {sectionView === 'planning' && loading && (
        <div style={{ textAlign: 'center', color: '#555', fontSize: 14, padding: 60 }}>
          Loading models...
        </div>
      )}

      {/* ── Onboarding Tab ── */}
      {sectionView === 'planning' && !loading && activeTab === 'onboarding' && (
        <>
          {platformModels.length === 0 ? (
            <div style={{ ...cardStyle, padding: 48, textAlign: 'center' }}>
              <p style={{ color: '#555', fontSize: 14 }}>No models for this platform yet.</p>
            </div>
          ) : (() => {
            const modelStage = (m: Model) => getOnboardingStage(checklistState[`${m.id}_${activePlatform}`], activePlatform)
            const inProgress = platformModels.filter(m => modelStage(m) < 3)
            const completed = platformModels.filter(m => modelStage(m) === 3)

            const renderCard = (model: Model) => (
              <OnboardingCard
                key={model.id}
                model={model}
                platform={activePlatform}
                checklist={checklistState[`${model.id}_${activePlatform}`] || {}}
                onToggle={(item, val) => toggleChecklist(model.id, item, val)}
                expanded={expandedModel === model.id}
                onToggleExpand={() => handleExpand(model.id)}
                onPhotoUpdate={url => updateModelPhoto(model.id, url)}
              />
            )

            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
                {/* Onboarding section */}
                {inProgress.length > 0 && (
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#F59E0B" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ animation: 'spin 1s linear infinite' }}>
                        <path d="M21 12a9 9 0 1 1-6.219-8.56" />
                      </svg>
                      <span style={{ color: '#F59E0B', fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1 }}>
                        Onboarding...
                      </span>
                      <span style={{ color: '#555', fontSize: 12 }}>({inProgress.length})</span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {inProgress.map(renderCard)}
                    </div>
                  </div>
                )}

                {/* Onboarded section */}
                {completed.length > 0 && (
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#22C55E" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                        <polyline points="22 4 12 14.01 9 11.01" />
                      </svg>
                      <span style={{ color: '#22C55E', fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1 }}>
                        Onboarded
                      </span>
                      <span style={{ color: '#555', fontSize: 12 }}>({completed.length})</span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {completed.map(renderCard)}
                    </div>
                  </div>
                )}
              </div>
            )
          })()}
        </>
      )}

      {/* ── Weekly Schedule Tab ── */}
      {sectionView === 'planning' && !loading && activeTab === 'weekly' && (() => {
        const ofModels = models.filter(m =>
          (m.platform === 'onlyfans' || m.platform === 'both') &&
          getOnboardingStage(checklistState[`${m.id}_onlyfans`], 'onlyfans') >= 2
        )
        const fanslyModels = models.filter(m =>
          m.platform === 'fansly' &&
          getOnboardingStage(checklistState[`${m.id}_fansly`], 'fansly') >= 2
        )

        const renderWeeklyCard = (model: Model, platform: 'onlyfans' | 'fansly') => {
          const key = `${model.id}_${platform}`
          const state = weeklyState[key] || EMPTY_WEEKLY
          return (
            <WeeklyCard
              key={`${model.id}_${platform}`}
              model={model}
              platform={platform}
              expanded={expandedModel === model.id}
              onToggleExpand={() => {
                const next = expandedModel === model.id ? null : model.id
                setExpandedModel(next)
                if (next !== null) loadWeekly(next, platform)
              }}
              weeklyState={state}
              onWeeklyStateChange={next => updateWeeklyState(model.id, platform, next)}
              onPhotoUpdate={url => updateModelPhoto(model.id, url)}
            />
          )
        }

        const sectionLabel = (label: string, count: number, color: string) => (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <span style={{ color, fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1 }}>{label}</span>
            <span style={{ color: '#555', fontSize: 12 }}>({count})</span>
          </div>
        )

        if (ofModels.length === 0 && fanslyModels.length === 0) {
          return (
            <div style={{ ...cardStyle, padding: 48, textAlign: 'center' }}>
              <p style={{ color: '#666', fontSize: 14 }}>No models have completed onboarding yet.</p>
            </div>
          )
        }

        return (
          <div style={{ display: 'flex', gap: 20, alignItems: 'flex-start' }}>
            {/* Left: wizard cards */}
            <div style={{ flex: '0 0 560px', display: 'flex', flexDirection: 'column', gap: 28 }}>
              {ofModels.length > 0 && (
                <div>
                  {sectionLabel('OnlyFans Models', ofModels.length, PINK)}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {ofModels.map(m => renderWeeklyCard(m, 'onlyfans'))}
                  </div>
                </div>
              )}
              {fanslyModels.length > 0 && (
                <div>
                  {sectionLabel('Fansly Models', fanslyModels.length, '#A855F7')}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {fanslyModels.map(m => renderWeeklyCard(m, 'fansly'))}
                  </div>
                </div>
              )}
            </div>
            {/* Right: content list panel */}
            <div style={{ flex: 1, minWidth: 0 }}>
              <ContentListPanel
                ofModels={ofModels}
                fanslyModels={fanslyModels}
                weeklyState={weeklyState}
                refreshKey={contentListRefreshKey}
                onResetWeeklyState={(modelId, platform) => {
                  const key = `${modelId}_${platform}`
                  setWeeklyState(prev => ({ ...prev, [key]: EMPTY_WEEKLY }))
                }}
              />
            </div>
          </div>
        )
      })()}

      {/* ── Content Calendar Tab ── */}
      {sectionView === 'planning' && !loading && activeTab === 'calendar' && (
        <ContentCalendar models={models} weeklyState={weeklyState} />
      )}

      {/* ── Monthly Overview Tab ── */}
      {sectionView === 'planning' && !loading && activeTab === 'monthly' && (
        <MonthlyOverview models={models} />
      )}

      {/* ── Add Model Modal ── */}
      {showAddModel && (
        <AddModelModal
          onClose={() => setShowAddModel(false)}
          onSuccess={newModel => {
            setModels(prev => [...prev, newModel])
            setShowAddModel(false)
            setAddModelSuccess(`${newModel.name} has been added to NovaTracker!`)
            setTimeout(() => setAddModelSuccess(null), 4000)
          }}
        />
      )}
    </div>
  )
}
