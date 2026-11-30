'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { Report, SectionAData, SectionBCData, downloadReportPDF } from './reportUtils'
import { SectionAForm, SectionBCForm } from './ReportForms'
import OnboardingPanel, { OnboardingBadge, type OnboardingSubmission } from '@/components/OnboardingPanel'
import OnboardingChecklist from './OnboardingChecklist'

// Public NovaOnboard portal. Per-model links add ?model=<creator id> so submissions auto-link.
const ONBOARD_URL = (process.env.NEXT_PUBLIC_ONBOARD_URL || 'https://novaonboard.vercel.app').replace(/\/$/, '')

const BG     = '#0a0a0a'
const CARD   = '#111111'
const CARD2  = '#161616'
const BORDER = '#1e1e1e'
const MUTED  = '#555'
const RED    = '#ef4444'
const GREEN  = '#22c55e'

const OF_COLOR     = '#00AFF0'
const FANSLY_COLOR = '#FF3EA5'

const PRESET_COLORS = [
  '#EF4444', '#F97316', '#EAB308', '#22C55E', '#10B981',
  '#06B6D4', '#3B82F6', '#6366F1', '#8B5CF6', '#A855F7',
  '#EC4899', '#FF3EA5', '#84CC16', '#F59E0B', '#0EA5E9',
]

const PLATFORM_META: Record<string, { label: string; color: string; slot: string }> = {
  onlyfans_1st: { label: 'OnlyFans',       color: OF_COLOR,      slot: 'Primary'  },
  onlyfans_2nd: { label: 'OnlyFans (2nd)', color: '#9333EA',     slot: '2nd Acct' },
  onlyfans_3rd: { label: 'OnlyFans (3rd)', color: '#6366F1',     slot: '3rd Acct' },
  fansly_1st:   { label: 'Fansly',         color: FANSLY_COLOR,  slot: 'Primary'  },
  fansly_2nd:   { label: 'Fansly (2nd)',   color: '#F59E0B',     slot: '2nd Acct' },
  fansly_3rd:   { label: 'Fansly (3rd)',   color: '#22C55E',     slot: '3rd Acct' },
}

const ALL_PLATFORMS = ['onlyfans_1st', 'onlyfans_2nd', 'onlyfans_3rd', 'fansly_1st', 'fansly_2nd', 'fansly_3rd']

interface Account {
  id: string
  creator_id: string
  platform: string
  persona_name: string | null
  split_percentage: number | null
  username: string | null
  email: string | null
  infloww_name: string | null
  has_token: boolean
  has_password: boolean
  active: boolean
}

interface InflowwCreator {
  id: number
  name: string
  nickName: string
  userName: string
}

interface Creator {
  id: string
  name: string
  status: string
  type: string
  salary_amount: number | null
  salary_frequency: string | null
  salary_day: number | null
  infloww_name: string | null
  photo_url: string | null
  color: string
  notes: string | null
  start_date: string | null
  dropped_date: string | null
  onboarding_triggered: boolean
  instagram_url: string | null
  x_url: string | null
  accounts: Account[]
}

interface CurrentUser { username: string; role: string }

const EMPTY_CREATOR = {
  name: '', status: 'active', type: 'revenue_share',
  salary_amount: '' as string | number,
  salary_frequency: 'monthly', salary_day: '' as string | number,
  infloww_name: '', color: PRESET_COLORS[5], notes: '', start_date: '',
  instagram_url: '', x_url: '',
  acct_platform: 'onlyfans_1st', acct_persona: '', acct_email: '', acct_password: '',
}

const EMPTY_ACCOUNT = {
  platform: 'onlyfans_1st', persona_name: '', split_percentage: '' as string | number,
  username: '', email: '', password: '', fansly_token: '', infloww_name: '',
}

async function resizeImage(file: File, maxPx: number): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxPx / Math.max(bitmap.width || 1, bitmap.height || 1))
  const w = Math.max(1, Math.round(bitmap.width  * scale))
  const h = Math.max(1, Math.round(bitmap.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width  = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(bitmap, 0, 0, w, h)
  bitmap.close()
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      blob => blob ? resolve(blob) : reject(new Error('Canvas encode failed')),
      'image/jpeg',
      0.88
    )
  })
}

function FormInput({ label, value, onChange, type = 'text', placeholder = '', autoComplete }: {
  label: string; value: string; onChange: (v: string) => void; type?: string; placeholder?: string; autoComplete?: string
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <label style={{ fontSize: 11, color: MUTED, fontWeight: 600, letterSpacing: 0.5, textTransform: 'uppercase' }}>{label}</label>
      <input
        type={type} value={value} placeholder={placeholder} onChange={e => onChange(e.target.value)}
        autoComplete={autoComplete}
        style={{
          background: CARD2, border: `1px solid ${BORDER}`, borderRadius: 8,
          padding: '8px 12px', color: '#eee', fontSize: 13, outline: 'none', width: '100%', boxSizing: 'border-box',
        }}
      />
    </div>
  )
}

function PasswordInput({ label, value, onChange, placeholder = '' }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string
}) {
  const [show, setShow] = useState(false)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <label style={{ fontSize: 11, color: MUTED, fontWeight: 600, letterSpacing: 0.5, textTransform: 'uppercase' }}>{label}</label>
        {value.length > 0 && (
          <span style={{ fontSize: 11, color: GREEN, fontWeight: 600 }}>{value.length} chars entered</span>
        )}
      </div>
      <div style={{ position: 'relative' }}>
        <input
          type={show ? 'text' : 'password'}
          value={value}
          placeholder={placeholder}
          onChange={e => onChange(e.target.value)}
          autoComplete="off"
          style={{
            background: CARD2, border: `1px solid ${BORDER}`, borderRadius: 8,
            padding: '8px 40px 8px 12px', color: '#eee', fontSize: 13, outline: 'none',
            width: '100%', boxSizing: 'border-box',
          }}
        />
        <button
          type="button"
          onClick={() => setShow(s => !s)}
          style={{
            position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)',
            background: 'none', border: 'none', cursor: 'pointer', color: MUTED,
            fontSize: 13, padding: 2,
          }}
        >
          {show ? '🙈' : '👁'}
        </button>
      </div>
    </div>
  )
}

function FormSelect({ label, value, onChange, options }: {
  label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[]
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <label style={{ fontSize: 11, color: MUTED, fontWeight: 600, letterSpacing: 0.5, textTransform: 'uppercase' }}>{label}</label>
      <select value={value} onChange={e => onChange(e.target.value)} style={{
        background: CARD2, border: `1px solid ${BORDER}`, borderRadius: 8,
        padding: '8px 12px', color: '#eee', fontSize: 13, outline: 'none', width: '100%',
      }}>
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  )
}

function ColorPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <label style={{ fontSize: 11, color: MUTED, fontWeight: 600, letterSpacing: 0.5, textTransform: 'uppercase' }}>Colour</label>
      <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
        {PRESET_COLORS.map(c => (
          <div key={c} onClick={() => onChange(c)} style={{
            width: 26, height: 26, borderRadius: '50%', background: c, cursor: 'pointer',
            border: value === c ? '3px solid #fff' : '3px solid transparent',
            boxSizing: 'border-box', flexShrink: 0,
            boxShadow: value === c ? `0 0 0 2px ${c}` : 'none',
          }} />
        ))}
      </div>
    </div>
  )
}

// ── Account tile ──────────────────────────────────────────────────────────────

function AccountTile({ account, creator, onEdit }: {
  account: Account
  creator: Creator
  onEdit: () => void
}) {
  const meta        = PLATFORM_META[account.platform]
  const displayName = account.persona_name ?? creator.name
  const accentColor = meta?.color ?? creator.color

  return (
    <div style={{
      background: CARD2, borderRadius: 12, overflow: 'hidden',
      border: `1px solid ${BORDER}`,
      display: 'flex', flexDirection: 'column',
      transition: 'border-color 0.15s',
      minWidth: 150, flex: '1 1 150px', maxWidth: 220,
    }}
    onMouseEnter={e => (e.currentTarget.style.borderColor = `${accentColor}40`)}
    onMouseLeave={e => (e.currentTarget.style.borderColor = BORDER)}
    >
      <div style={{ height: 3, background: `linear-gradient(90deg, ${accentColor}, ${accentColor}55)`, flexShrink: 0 }} />
      <div style={{ padding: '14px 14px 12px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, flex: 1 }}>
        <div style={{ textAlign: 'center', width: '100%' }}>
          <div style={{ color: '#ddd', fontWeight: 700, fontSize: 13 }}>{displayName}</div>
          <div style={{ marginTop: 4, fontSize: 9, fontWeight: 700, color: accentColor, opacity: 0.8 }}>{meta?.slot}</div>
        </div>
        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 2 }}>
          {account.username && <div style={{ fontSize: 10, color: '#555', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>@{account.username}</div>}
          {account.email && <div style={{ fontSize: 9, color: '#333', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{account.email}</div>}
          {account.platform.startsWith('fansly') && (
            <div style={{
              marginTop: 2, fontSize: 9, padding: '2px 6px', borderRadius: 4, display: 'inline-block',
              background: account.has_token ? 'rgba(34,197,94,0.12)' : 'rgba(85,85,85,0.1)',
              color: account.has_token ? GREEN : '#444',
              border: `1px solid ${account.has_token ? '#22C55E40' : '#2a2a2a'}`,
            }}>{account.has_token ? '⚡ Token' : 'No token'}</div>
          )}
          {account.platform.startsWith('onlyfans') && account.infloww_name && (
            <div style={{
              marginTop: 2, fontSize: 9, padding: '2px 6px', borderRadius: 4, display: 'inline-block',
              background: 'rgba(0,175,240,0.10)', color: OF_COLOR,
              border: '1px solid rgba(0,175,240,0.25)',
              overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%',
            }}>🔗 {account.infloww_name}</div>
          )}
        </div>
        <div style={{ flex: 1 }} />
        <button onClick={onEdit} style={{
          width: '100%', padding: '5px 0', borderRadius: 6,
          border: `1px solid ${BORDER}`, background: 'transparent',
          color: '#444', fontSize: 10, cursor: 'pointer', fontWeight: 600, marginTop: 4,
        }}>Edit</button>
      </div>
    </div>
  )
}

// ── Report badge ──────────────────────────────────────────────────────────────

const ORANGE = '#FF6B00'

function ReportBadge({ report, currentUser, onFill }: {
  report: Report
  currentUser: CurrentUser | null
  onFill: (r: Report) => void
}) {
  const aOk  = report.section_a_submitted
  const bcOk = report.section_bc_submitted
  const done = aOk && bcOk
  const count = (aOk ? 1 : 0) + (bcOk ? 1 : 0)

  const pendingText = !aOk && !bcOk ? 'Awaiting Danelle & Andrea'
    : !aOk ? 'Awaiting Danelle'
    : 'Awaiting Andrea'

  const canFill = !done && currentUser && (
    (currentUser.username === 'Danelle' && !aOk) ||
    (currentUser.username === 'Andrea'  && !bcOk)
  )

  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 10,
      padding: '8px 12px', borderRadius: 8,
      background: done ? 'rgba(34,197,94,0.06)' : '#0d0d0d',
      border: `1px solid ${done ? '#22c55e30' : BORDER}`,
    }}>
      <div style={{ display: 'flex', gap: 5, flexShrink: 0, alignItems: 'center' }}>
        {[0, 1].map(i => (
          <div key={i} style={{
            width: 7, height: 7, borderRadius: '50%',
            background: i === 0 ? (aOk ? GREEN : '#2a2a2a') : (bcOk ? GREEN : '#2a2a2a'),
            border: `1px solid ${i === 0 ? (aOk ? '#22c55e60' : '#333') : (bcOk ? '#22c55e60' : '#333')}`,
          }} />
        ))}
        <span style={{ fontSize: 10, fontWeight: 700, color: done ? GREEN : '#555', marginLeft: 2 }}>{count}/2</span>
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <span style={{ fontSize: 11, fontWeight: 600, color: done ? GREEN : '#666' }}>
          {done ? 'Complete' : pendingText}
        </span>
        <span style={{ fontSize: 10, color: '#333', marginLeft: 8 }}>
          {new Date(report.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
        </span>
      </div>
      {canFill && (
        <button onClick={() => onFill(report)} style={{
          fontSize: 10, fontWeight: 700, padding: '4px 10px', borderRadius: 6, cursor: 'pointer',
          border: `1px solid ${ORANGE}50`, background: `${ORANGE}10`, color: ORANGE, flexShrink: 0,
        }}>Fill my section</button>
      )}
      {done && (
        <button onClick={() => downloadReportPDF(report)} style={{
          fontSize: 10, fontWeight: 700, padding: '4px 10px', borderRadius: 6, cursor: 'pointer',
          border: '1px solid #22c55e40', background: 'rgba(34,197,94,0.08)', color: GREEN, flexShrink: 0,
        }}>↓ PDF</button>
      )}
    </div>
  )
}

// ── Active model card ─────────────────────────────────────────────────────────

function CopyLinkButton({ url, label = 'Onboarding link' }: { url: string; label?: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      onClick={async e => {
        e.stopPropagation()
        try { await navigator.clipboard.writeText(url) } catch { window.prompt('Copy this onboarding link:', url) }
        setCopied(true); setTimeout(() => setCopied(false), 1800)
      }}
      title={url}
      style={{
        padding: '5px 11px', borderRadius: 7, border: '1px solid rgba(255,107,0,0.3)',
        background: copied ? 'rgba(34,197,94,0.08)' : 'rgba(255,107,0,0.05)',
        color: copied ? GREEN : '#FF6B00', fontSize: 11, cursor: 'pointer', fontWeight: 600, whiteSpace: 'nowrap',
      }}
    >{copied ? '✓ Copied' : `🔗 ${label}`}</button>
  )
}

function ModelCard({ creator, submission, expanded, onToggle, onEditCreator, onEditAccount, onAddAccount, onPhotoUploaded, onDrop, reports, currentUser, onFillReport }: {
  creator: Creator
  submission: OnboardingSubmission | undefined
  expanded: boolean
  onToggle: (c: Creator) => void
  onEditCreator: (c: Creator) => void
  onEditAccount: (c: Creator, a: Account) => void
  onAddAccount: (c: Creator, platform?: string) => void
  onPhotoUploaded: (creatorId: string, url: string) => void
  onDrop: (c: Creator) => void
  reports: Report[]
  currentUser: CurrentUser | null
  onFillReport: (r: Report) => void
}) {
  const fileRef                   = useRef<HTMLInputElement>(null)
  const [avatarHover, setAvatarHover] = useState(false)
  const [uploading, setUpl]       = useState(false)
  const [uploadErr, setUploadErr] = useState<string | null>(null)
  const isNewOnboarding = submission?.status === 'completed' && !submission.reviewed_at

  const ofAccounts      = creator.accounts.filter(a => a.platform.startsWith('onlyfans')).sort((a, b) => a.platform.localeCompare(b.platform))
  const fanslyAccounts  = creator.accounts.filter(a => a.platform.startsWith('fansly')).sort((a, b) => a.platform.localeCompare(b.platform))
  const usedPlatforms   = new Set(creator.accounts.map(a => a.platform))
  const openOfSlots     = ALL_PLATFORMS.filter(p => p.startsWith('onlyfans') && !usedPlatforms.has(p))
  const openFanslySlots = ALL_PLATFORMS.filter(p => p.startsWith('fansly')   && !usedPlatforms.has(p))

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUpl(true); setUploadErr(null)
    try {
      let blob: Blob = file
      let filename   = file.name
      try {
        blob     = await resizeImage(file, 600)
        filename = `${creator.name.replace(/[^a-z0-9]/gi, '-').toLowerCase()}.jpg`
      } catch {
        if (file.size > 3.5 * 1024 * 1024) throw new Error('Photo is too large. Save as JPEG first.')
      }
      const fd = new FormData()
      fd.append('file', blob, filename)
      fd.append('modelName', creator.name)
      const res = await fetch('/api/upload-photo', { method: 'POST', body: fd })
      const text = await res.text()
      let json: { url?: string; error?: string } = {}
      try { json = JSON.parse(text) } catch { throw new Error(`Server error: ${text.slice(0, 100)}`) }
      if (json.error) throw new Error(json.error)
      if (!json.url)  throw new Error('No URL returned')
      await fetch('/api/creators', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: creator.id, photo_url: json.url }),
      })
      onPhotoUploaded(creator.id, json.url)
    } catch (err) {
      setUploadErr(String(err).replace('Error: ', '').slice(0, 120))
    } finally {
      setUpl(false); e.target.value = ''
    }
  }

  return (
    <div id={`model-${creator.id}`} style={{
      background: CARD, borderRadius: 16, overflow: 'hidden',
      border: `1px solid ${isNewOnboarding ? 'rgba(255,107,0,0.45)' : BORDER}`,
      boxShadow: isNewOnboarding ? '0 0 0 1px rgba(255,107,0,0.12), 0 4px 24px rgba(255,107,0,0.08)' : 'none',
      scrollMarginTop: 20,
    }}>
      {/* Creator header — click to expand the onboarding overview */}
      <div
        role="button"
        tabIndex={0}
        aria-expanded={expanded}
        onClick={() => onToggle(creator)}
        onKeyDown={e => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onToggle(creator) } }}
        style={{
          display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap',
          padding: '16px 22px', borderBottom: `1px solid ${BORDER}`,
          background: `${creator.color}06`, cursor: 'pointer',
        }}>
        <div style={{ width: 3, height: 42, borderRadius: 2, background: creator.color, flexShrink: 0 }} />
        <div
          style={{ position: 'relative', cursor: 'pointer', flexShrink: 0 }}
          onMouseEnter={() => setAvatarHover(true)}
          onMouseLeave={() => setAvatarHover(false)}
          onClick={e => { e.stopPropagation(); fileRef.current?.click() }}
        >
          <div style={{
            width: 42, height: 42, borderRadius: '50%', overflow: 'hidden',
            background: `${creator.color}22`, border: `2px solid ${creator.color}55`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            position: 'relative',
          }}>
            {creator.photo_url
              ? <img src={creator.photo_url} alt={creator.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              : <span style={{ fontSize: 16, fontWeight: 800, color: creator.color }}>{creator.name[0] ?? '?'}</span>}
            <div style={{
              position: 'absolute', inset: 0, borderRadius: '50%',
              background: 'rgba(0,0,0,0.6)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              opacity: avatarHover ? 1 : 0, transition: 'opacity 0.15s',
            }}>
              {uploading
                ? <span style={{ fontSize: 11, color: '#fff' }}>⟳</span>
                : <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
                    <circle cx="12" cy="13" r="4"/>
                  </svg>
              }
            </div>
          </div>
        </div>
        <input ref={fileRef} type="file" accept="image/*" onChange={handleFile} onClick={e => e.stopPropagation()} style={{ display: 'none' }} />
        <div style={{ flex: 1, minWidth: 180 }}>
          {uploadErr && <div style={{ fontSize: 10, color: RED, marginBottom: 4, wordBreak: 'break-word' }}>{uploadErr}</div>}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ color: '#eee', fontWeight: 800, fontSize: 16 }}>{creator.name}</span>
            <span style={{
              fontSize: 9, fontWeight: 700, padding: '2px 7px', borderRadius: 10,
              background: '#22C55E15', color: GREEN, border: '1px solid #22C55E30',
            }}>ACTIVE</span>
            <span style={{
              fontSize: 9, fontWeight: 700, padding: '2px 7px', borderRadius: 10,
              background: creator.type === 'salary' ? 'rgba(249,115,22,0.1)' : 'rgba(168,85,247,0.1)',
              color: creator.type === 'salary' ? '#F97316' : '#A855F7',
              border: `1px solid ${creator.type === 'salary' ? '#F9731630' : '#A855F730'}`,
            }}>
              {creator.type === 'salary'
                ? `$${creator.salary_amount?.toLocaleString() ?? '—'}${creator.salary_frequency === 'weekly' ? '/wk' : '/mo'}`
                : 'Rev Share'}
            </span>
            <OnboardingBadge s={submission} />
          </div>
          <div style={{ color: '#333', fontSize: 11, marginTop: 3 }}>
            {creator.accounts.length} account{creator.accounts.length !== 1 ? 's' : ''}
            <span style={{ color: '#444' }}> · {expanded ? 'Hide' : 'View'} onboarding profile</span>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 6, flexShrink: 0, alignItems: 'center' }} onClick={e => e.stopPropagation()}>
          {submission?.status !== 'completed' && <CopyLinkButton url={`${ONBOARD_URL}/?model=${creator.id}`} />}
          <button onClick={() => onAddAccount(creator)} style={{
            padding: '5px 11px', borderRadius: 7, border: `1px solid ${BORDER}`,
            background: 'transparent', color: '#444', fontSize: 11, cursor: 'pointer',
          }}>+ Account</button>
          <button onClick={() => onEditCreator(creator)} style={{
            padding: '5px 11px', borderRadius: 7, border: `1px solid ${BORDER}`,
            background: 'transparent', color: '#444', fontSize: 11, cursor: 'pointer',
          }}>Edit</button>
          <button onClick={() => onDrop(creator)} style={{
            padding: '5px 11px', borderRadius: 7, border: '1px solid rgba(239,68,68,0.3)',
            background: 'rgba(239,68,68,0.05)', color: '#ef4444', fontSize: 11, cursor: 'pointer', fontWeight: 600,
          }}>Drop</button>
          <button onClick={() => onToggle(creator)} aria-label={expanded ? 'Collapse onboarding profile' : 'Expand onboarding profile'} style={{
            width: 28, height: 28, borderRadius: 7, border: `1px solid ${BORDER}`, background: 'transparent',
            color: '#555', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
              style={{ transform: expanded ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }}>
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>
        </div>
      </div>

      {/* Onboarding overview (expanded) */}
      {expanded && (
        <div style={{ padding: '18px 22px', borderBottom: `1px solid ${BORDER}`, background: '#0b0b0b' }}>
          {submission ? <OnboardingPanel s={submission} /> : (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', padding: '6px 0' }}>
              <div>
                <div style={{ color: '#888', fontSize: 13, fontWeight: 600 }}>No onboarding submitted yet</div>
                <div style={{ color: '#444', fontSize: 12, marginTop: 3 }}>
                  Send {creator.name} their personal NovaOnboard link — answers will appear here automatically.
                </div>
              </div>
              <CopyLinkButton url={`${ONBOARD_URL}/?model=${creator.id}`} label="Copy onboarding link" />
            </div>
          )}
        </div>
      )}

      {/* Platform sections */}
      <div style={{ padding: '18px 22px', display: 'flex', flexDirection: 'column', gap: 20 }}>
        {(ofAccounts.length > 0 || openOfSlots.length < 3) && (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, paddingBottom: 10, borderBottom: `1px solid ${OF_COLOR}18` }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/onlyfans-logo.png" alt="OnlyFans" width={16} height={16} style={{ objectFit: 'contain', opacity: 0.9 }} />
              <span style={{ color: OF_COLOR, fontWeight: 700, fontSize: 12 }}>OnlyFans</span>
              <span style={{ color: '#2a2a2a', fontSize: 11 }}>· {ofAccounts.length} account{ofAccounts.length !== 1 ? 's' : ''}</span>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {ofAccounts.map(account => (
                <AccountTile key={account.id} account={account} creator={creator}
                  onEdit={() => onEditAccount(creator, account)} />
              ))}
              {openOfSlots.map(slot => (
                <button key={slot} onClick={() => onAddAccount(creator, slot)} style={{
                  minWidth: 150, flex: '1 1 150px', maxWidth: 220,
                  background: 'transparent', border: `1px dashed ${OF_COLOR}20`,
                  borderRadius: 12, padding: '14px', cursor: 'pointer',
                  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 130,
                  transition: 'border-color 0.15s, background 0.15s',
                }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = `${OF_COLOR}40`; e.currentTarget.style.background = `${OF_COLOR}05` }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = `${OF_COLOR}20`; e.currentTarget.style.background = 'transparent' }}>
                  <span style={{ fontSize: 20, color: `${OF_COLOR}30` }}>+</span>
                  <span style={{ fontSize: 10, color: `${OF_COLOR}40`, fontWeight: 600 }}>{PLATFORM_META[slot]?.slot}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {(fanslyAccounts.length > 0 || openFanslySlots.length < 3) && (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, paddingBottom: 10, borderBottom: `1px solid ${FANSLY_COLOR}18` }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/fansly-logo.png" alt="Fansly" width={16} height={16} style={{ objectFit: 'contain', opacity: 0.9 }} />
              <span style={{ color: FANSLY_COLOR, fontWeight: 700, fontSize: 12 }}>Fansly</span>
              <span style={{ color: '#2a2a2a', fontSize: 11 }}>· {fanslyAccounts.length} account{fanslyAccounts.length !== 1 ? 's' : ''}</span>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {fanslyAccounts.map(account => (
                <AccountTile key={account.id} account={account} creator={creator}
                  onEdit={() => onEditAccount(creator, account)} />
              ))}
              {openFanslySlots.map(slot => (
                <button key={slot} onClick={() => onAddAccount(creator, slot)} style={{
                  minWidth: 150, flex: '1 1 150px', maxWidth: 220,
                  background: 'transparent', border: `1px dashed ${FANSLY_COLOR}20`,
                  borderRadius: 12, padding: '14px', cursor: 'pointer',
                  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 130,
                  transition: 'border-color 0.15s, background 0.15s',
                }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = `${FANSLY_COLOR}40`; e.currentTarget.style.background = `${FANSLY_COLOR}05` }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = `${FANSLY_COLOR}20`; e.currentTarget.style.background = 'transparent' }}>
                  <span style={{ fontSize: 20, color: `${FANSLY_COLOR}30` }}>+</span>
                  <span style={{ fontSize: 10, color: `${FANSLY_COLOR}40`, fontWeight: 600 }}>{PLATFORM_META[slot]?.slot}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {creator.accounts.length === 0 && (
          <div style={{ display: 'flex', gap: 10 }}>
            {['onlyfans_1st', 'fansly_1st'].map(slot => {
              const isOF = slot === 'onlyfans_1st'
              const color = isOF ? OF_COLOR : FANSLY_COLOR
              return (
                <button key={slot} onClick={() => onAddAccount(creator, slot)} style={{
                  flex: 1, background: 'transparent', border: `1px dashed ${color}25`,
                  borderRadius: 12, padding: '20px', cursor: 'pointer',
                  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8,
                  transition: 'border-color 0.15s, background 0.15s',
                }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = `${color}50`; e.currentTarget.style.background = `${color}06` }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = `${color}25`; e.currentTarget.style.background = 'transparent' }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={isOF ? '/onlyfans-logo.png' : '/fansly-logo.png'} alt="" width={20} height={20} style={{ opacity: 0.3 }} />
                  <span style={{ fontSize: 11, color: `${color}40`, fontWeight: 600 }}>Add {isOF ? 'OnlyFans' : 'Fansly'}</span>
                </button>
              )
            })}
          </div>
        )}

        {/* Report History (completed only) */}
        {reports.filter(r => r.status === 'complete').length > 0 && (
          <div style={{ borderTop: `1px solid ${BORDER}`, paddingTop: 16, marginTop: 4 }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: '#444', letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: 8 }}>
              Report History ({reports.filter(r => r.status === 'complete').length})
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {reports.filter(r => r.status === 'complete').map(r => <ReportBadge key={r.id} report={r} currentUser={currentUser} onFill={onFillReport} />)}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// ── Archived model card ───────────────────────────────────────────────────────

function ArchivedCard({ creator, onRestore }: { creator: Creator; onRestore: (c: Creator) => void }) {
  const platforms = creator.accounts.map(a => PLATFORM_META[a.platform]?.label ?? a.platform)

  return (
    <div style={{
      background: '#0d0d0d', border: `1px solid ${BORDER}`, borderRadius: 12,
      padding: '14px 20px', display: 'flex', alignItems: 'center', gap: 16, opacity: 0.75,
    }}>
      {/* Avatar */}
      <div style={{
        width: 40, height: 40, borderRadius: '50%', flexShrink: 0, overflow: 'hidden',
        background: '#1a1a1a', border: `2px solid #2a2a2a`,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        filter: 'grayscale(1)',
      }}>
        {creator.photo_url
          ? <img src={creator.photo_url} alt={creator.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          : <span style={{ fontSize: 15, fontWeight: 800, color: '#444' }}>{creator.name[0] ?? '?'}</span>}
      </div>

      {/* Info */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ color: '#666', fontWeight: 700, fontSize: 15 }}>{creator.name}</span>
          <span style={{
            fontSize: 9, fontWeight: 700, padding: '2px 7px', borderRadius: 10,
            background: 'rgba(239,68,68,0.1)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.2)',
          }}>DROPPED</span>
        </div>
        <div style={{ fontSize: 11, color: '#3a3a3a', marginTop: 2 }}>
          {creator.dropped_date
            ? `Dropped ${new Date(creator.dropped_date + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`
            : 'Drop date unknown'}
          {platforms.length > 0 && ` · ${platforms.join(', ')}`}
        </div>
      </div>

      {/* Restore */}
      <button onClick={() => onRestore(creator)} style={{
        padding: '6px 14px', borderRadius: 7, border: `1px solid ${BORDER}`,
        background: 'transparent', color: '#555', fontSize: 11, cursor: 'pointer', fontWeight: 600, flexShrink: 0,
      }}>Restore</button>
    </div>
  )
}

// ── Report card (Reports tab) ─────────────────────────────────────────────────

function ReportCard({ report, currentUser, activeCreators, onFill, onAssign, onDelete }: {
  report: Report
  currentUser: CurrentUser | null
  activeCreators: Creator[]
  onFill: (r: Report, section: 'a' | 'bc') => void
  onAssign: (reportId: string, creatorId: string, name: string) => Promise<void>
  onDelete: (reportId: string) => Promise<void>
}) {
  const [openA,  setOpenA]  = useState(false)
  const [openBC, setOpenBC] = useState(false)

  const aOk  = report.section_a_submitted
  const bcOk = report.section_bc_submitted
  const done = aOk && bcOk

  const isAdmin   = currentUser?.role === 'admin'
  const canFillA  = !aOk  && (currentUser?.username === 'Danelle' || isAdmin)
  const canFillBC = !bcOk && (currentUser?.username === 'Andrea'  || isAdmin)

  // Read-only field renderer
  function RF({ label, value }: { label: string; value: string | number | boolean | string[] | null | undefined }) {
    if (value === null || value === undefined || value === '' || value === 0) return null
    const display = Array.isArray(value) ? value.join(', ')
      : typeof value === 'boolean' ? (value ? 'Yes' : 'No')
      : String(value)
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2, marginBottom: 10 }}>
        <span style={{ fontSize: 9, fontWeight: 700, color: '#3a3a3a', textTransform: 'uppercase', letterSpacing: 0.5 }}>{label}</span>
        <span style={{ fontSize: 12, color: '#aaa', lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>{display}</span>
      </div>
    )
  }

  function RBlock({ title }: { title: string }) {
    return (
      <div style={{ fontSize: 10, fontWeight: 700, color: '#555', textTransform: 'uppercase', letterSpacing: 0.6,
        paddingBottom: 6, marginTop: 14, marginBottom: 6, borderBottom: '1px solid #1a1a1a' }}>{title}</div>
    )
  }

  const a  = report.section_a_data
  const bc = report.section_bc_data

  return (
    <div style={{
      background: CARD, border: `1px solid ${done ? '#22c55e20' : BORDER}`,
      borderRadius: 12, overflow: 'hidden',
    }}>
      {/* Card header */}
      <div style={{ padding: '14px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <span style={{ color: '#ddd', fontWeight: 700, fontSize: 14 }}>
            {report.model_name ?? <span style={{ color: '#3a3a3a', fontStyle: 'italic' }}>Unassigned</span>}
          </span>
          <span style={{ color: '#3a3a3a', fontSize: 11, marginLeft: 10 }}>
            {new Date(report.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
          </span>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {done && (
            <button onClick={() => downloadReportPDF(report)} style={{
              fontSize: 11, fontWeight: 700, padding: '5px 12px', borderRadius: 7, cursor: 'pointer',
              border: '1px solid #22c55e40', background: 'rgba(34,197,94,0.08)', color: GREEN,
            }}>↓ PDF</button>
          )}
          {isAdmin && (
            <button onClick={() => onDelete(report.id)} style={{
              fontSize: 11, padding: '5px 10px', borderRadius: 7, cursor: 'pointer',
              border: `1px solid ${BORDER}`, background: 'transparent', color: '#3a3a3a',
            }}>✕</button>
          )}
        </div>
      </div>

      {/* Section rows — each independently expandable */}
      <div style={{ padding: '0 18px 14px', display: 'flex', flexDirection: 'column', gap: 6 }}>

        {/* Section A — Danelle */}
        <div style={{ borderRadius: 8, border: `1px solid ${openA ? `${ORANGE}30` : (aOk ? '#22c55e20' : '#1a1a1a')}`, overflow: 'hidden' }}>
          <div
            onClick={() => setOpenA(o => !o)}
            style={{
              display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', cursor: 'pointer',
              background: openA ? `${ORANGE}08` : (aOk ? 'rgba(34,197,94,0.04)' : '#0d0d0d'),
            }}
          >
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
              strokeLinecap="round" strokeLinejoin="round"
              style={{ color: '#444', flexShrink: 0, transform: openA ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }}>
              <polyline points="6 9 12 15 18 9" />
            </svg>
            <div style={{
              width: 7, height: 7, borderRadius: '50%', flexShrink: 0,
              background: aOk ? GREEN : '#2a2a2a', border: `1px solid ${aOk ? '#22c55e60' : '#333'}`,
            }} />
            <span style={{ fontSize: 10, fontWeight: 700, color: '#3a3a3a', letterSpacing: 0.4, minWidth: 80, textTransform: 'uppercase' }}>Section A</span>
            <span style={{
              fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 20, flexShrink: 0,
              background: `${ORANGE}10`, color: ORANGE, border: `1px solid ${ORANGE}30`,
            }}>Danelle</span>
            <span style={{ flex: 1, fontSize: 11, color: aOk ? GREEN : '#555' }}>
              {aOk
                ? `Submitted${report.section_a_submitted_at ? ' ' + new Date(report.section_a_submitted_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : ''}`
                : 'Awaiting'}
            </span>
            {canFillA && (
              <button onClick={e => { e.stopPropagation(); onFill(report, 'a') }} style={{
                fontSize: 10, fontWeight: 700, padding: '4px 10px', borderRadius: 6, cursor: 'pointer',
                border: `1px solid ${ORANGE}50`, background: `${ORANGE}10`, color: ORANGE, flexShrink: 0,
              }}>{isAdmin && currentUser?.username !== 'Danelle' ? 'Fill / Preview →' : 'Fill my section →'}</button>
            )}
          </div>

          {openA && (
            <div style={{ padding: '16px 16px 16px', borderTop: `1px solid ${ORANGE}20`, background: '#0c0c0c' }}>
              {a ? (
                <>
                  <RBlock title="Profile Picture" />
                  <RF label="Rating" value={a.profile_picture.rating ? `${a.profile_picture.rating} / 10` : null} />
                  <RF label="Notes" value={a.profile_picture.notes} />

                  <RBlock title="Banner" />
                  <RF label="Rating" value={a.banner.rating ? `${a.banner.rating} / 10` : null} />
                  <RF label="Notes" value={a.banner.notes} />

                  <RBlock title="Bio" />
                  <RF label="Rating" value={a.bio.rating ? `${a.bio.rating} / 10` : null} />
                  <RF label="Notes" value={a.bio.notes} />

                  <RBlock title="Welcome Message" />
                  <RF label="Set Up" value={a.welcome_message.has_one} />
                  {a.welcome_message.has_one && <>
                    <RF label="Message Text" value={a.welcome_message.text} />
                    <RF label="Rating" value={a.welcome_message.rating ? `${a.welcome_message.rating} / 10` : null} />
                    <RF label="Notes" value={a.welcome_message.notes} />
                  </>}

                  <RBlock title="Pinned Post" />
                  <RF label="Has Pinned Post" value={a.pinned_post.has_one} />
                  {a.pinned_post.has_one && <>
                    <RF label="What Is It" value={a.pinned_post.what_is_it} />
                    <RF label="Effective as First Impression" value={a.pinned_post.effective} />
                    <RF label="Notes" value={a.pinned_post.notes} />
                  </>}

                  <RBlock title="Feed Overview" />
                  <RF label="Total Posts" value={a.feed_overview.total_posts} />
                  <RF label="Usable Posts" value={a.feed_overview.usable_posts} />
                  <RF label="Posts to Delete / Archive" value={a.feed_overview.posts_to_delete} />
                  <RF label="Feed Aesthetic Rating" value={a.feed_overview.aesthetic_rating ? `${a.feed_overview.aesthetic_rating} / 10` : null} />
                  <RF label="Notes" value={a.feed_overview.notes} />

                  <RBlock title="Pricing" />
                  <RF label="Subscription Price" value={a.pricing.subscription_price} />
                  <RF label="Active Promotions / Trial Links" value={a.pricing.has_promotions} />
                  {a.pricing.has_promotions && <RF label="Promotion Details" value={a.pricing.promotion_details} />}
                  <RF label="Notes" value={a.pricing.notes} />

                  <RBlock title="Section A Overview" />
                  <RF label="Overall Profile Rating" value={a.section_overview.overall_rating ? `${a.section_overview.overall_rating} / 10` : null} />
                  <RF label="Biggest Immediate Improvement" value={a.section_overview.biggest_improvement} />
                  <RF label="Stands Out Positively" value={a.section_overview.standout} />
                  <RF label="Concerns / Red Flags" value={a.section_overview.concerns} />
                </>
              ) : (
                <div style={{ fontSize: 12, color: '#333', fontStyle: 'italic', padding: '4px 0 8px' }}>
                  Danelle hasn&apos;t submitted this section yet.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sections B&C — Andrea */}
        <div style={{ borderRadius: 8, border: `1px solid ${openBC ? 'rgba(6,182,212,0.3)' : (bcOk ? '#22c55e20' : '#1a1a1a')}`, overflow: 'hidden' }}>
          <div
            onClick={() => setOpenBC(o => !o)}
            style={{
              display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', cursor: 'pointer',
              background: openBC ? 'rgba(6,182,212,0.06)' : (bcOk ? 'rgba(34,197,94,0.04)' : '#0d0d0d'),
            }}
          >
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
              strokeLinecap="round" strokeLinejoin="round"
              style={{ color: '#444', flexShrink: 0, transform: openBC ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }}>
              <polyline points="6 9 12 15 18 9" />
            </svg>
            <div style={{
              width: 7, height: 7, borderRadius: '50%', flexShrink: 0,
              background: bcOk ? GREEN : '#2a2a2a', border: `1px solid ${bcOk ? '#22c55e60' : '#333'}`,
            }} />
            <span style={{ fontSize: 10, fontWeight: 700, color: '#3a3a3a', letterSpacing: 0.4, minWidth: 80, textTransform: 'uppercase' }}>Sections B&amp;C</span>
            <span style={{
              fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 20, flexShrink: 0,
              background: 'rgba(6,182,212,0.1)', color: '#06B6D4', border: '1px solid rgba(6,182,212,0.3)',
            }}>Andrea</span>
            <span style={{ flex: 1, fontSize: 11, color: bcOk ? GREEN : '#555' }}>
              {bcOk
                ? `Submitted${report.section_bc_submitted_at ? ' ' + new Date(report.section_bc_submitted_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : ''}`
                : 'Awaiting'}
            </span>
            {canFillBC && (
              <button onClick={e => { e.stopPropagation(); onFill(report, 'bc') }} style={{
                fontSize: 10, fontWeight: 700, padding: '4px 10px', borderRadius: 6, cursor: 'pointer',
                border: '1px solid rgba(6,182,212,0.4)', background: 'rgba(6,182,212,0.08)', color: '#06B6D4', flexShrink: 0,
              }}>{isAdmin && currentUser?.username !== 'Andrea' ? 'Fill / Preview →' : 'Fill my section →'}</button>
            )}
          </div>

          {openBC && (
            <div style={{ padding: '16px 16px 16px', borderTop: '1px solid rgba(6,182,212,0.15)', background: '#0c0c0c' }}>
              {bc ? (
                <>
                  <RBlock title="Vault" />
                  <RF label="Total Photos" value={bc.vault.total_photos} />
                  <RF label="Total Videos" value={bc.vault.total_videos} />
                  <RF label="Content Usability Notes" value={bc.vault.notes} />

                  <RBlock title="Scripts" />
                  <RF label="Total Scripts" value={bc.scripts.total} />
                  <RF label="Avg Parts per Script" value={bc.scripts.avg_parts_per_script} />
                  <RF label="Usable As-Is" value={bc.scripts.usable} />
                  <RF label="Notes" value={bc.scripts.notes} />

                  <RBlock title="Content Sets" />
                  <RF label="Total Sets" value={bc.content_sets.total} />
                  <RF label="Avg Parts per Set" value={bc.content_sets.avg_parts_per_set} />
                  <RF label="Usable" value={bc.content_sets.usable} />
                  <RF label="Notes" value={bc.content_sets.notes} />

                  <RBlock title="Content Quality" />
                  <RF label="Overall Quality" value={bc.content_quality.overall ? `${bc.content_quality.overall} / 10` : null} />
                  <RF label="Lighting" value={bc.content_quality.lighting ? `${bc.content_quality.lighting} / 10` : null} />
                  <RF label="Notes" value={bc.content_quality.notes} />

                  <RBlock title="Content Theme" />
                  <RF label="Primary Niche" value={bc.content_theme.primary_niche} />
                  <RF label="Secondary Niche" value={bc.content_theme.secondary_niche} />
                  <RF label="Model Type Summary" value={bc.content_theme.summary} />

                  <RBlock title="Content Gaps" />
                  <RF label="Missing Content Types" value={bc.content_gaps.missing} />
                  <RF label="Recommended Priorities" value={bc.content_gaps.priorities} />

                  <RBlock title="Subscriber Overview" />
                  <RF label="Active Subscribers" value={bc.subscriber_overview.active} />

                  <RBlock title="Revenue Overview" />
                  <RF label="Total Earnings to Date" value={bc.revenue_overview.total_earnings} />
                  <RF label="Earnings Last 30 Days" value={bc.revenue_overview.last_30_days} />
                  <RF label="Primary Revenue Sources" value={bc.revenue_overview.primary_sources} />

                  <RBlock title="Notable Spenders" />
                  <RF label="Any Whales / Big Spenders" value={bc.notable_spenders.has_spenders} />
                  {bc.notable_spenders.has_spenders && <RF label="Details" value={bc.notable_spenders.details} />}

                  <RBlock title="Subscribers Requiring Attention" />
                  <RF label="Details" value={bc.attention_needed.details} />

                  <RBlock title="DM Overview" />
                  <RF label="Unanswered Messages" value={bc.dm_overview.unanswered} />
                  {bc.dm_overview.unanswered && <>
                    <RF label="Approximate Count" value={bc.dm_overview.count} />
                    <RF label="Urgent Conversations" value={bc.dm_overview.urgent} />
                  </>}

                  <RBlock title="Section B&C Overview" />
                  <RF label="Overall Content Rating" value={bc.section_overview.overall_content_rating ? `${bc.section_overview.overall_content_rating} / 10` : null} />
                  <RF label="Biggest Content Priority (Week 1)" value={bc.section_overview.week_one_priority} />
                  <RF label="Revenue Opportunity" value={bc.section_overview.revenue_opportunity} />
                  <RF label="Concerns / Red Flags" value={bc.section_overview.concerns} />
                </>
              ) : (
                <div style={{ fontSize: 12, color: '#333', fontStyle: 'italic', padding: '4px 0 8px' }}>
                  Andrea hasn&apos;t submitted this section yet.
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Assign to model (if unassigned) */}
      {!report.creator_id && (
        <div style={{ padding: '0 18px 14px', display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 11, color: '#444' }}>Assign to model:</span>
          <select
            defaultValue=""
            onChange={async e => {
              if (!e.target.value) return
              const c = activeCreators.find(x => x.id === e.target.value)
              await onAssign(report.id, e.target.value, c?.name ?? '')
            }}
            style={{
              background: CARD2, border: `1px solid ${BORDER}`, borderRadius: 7,
              padding: '5px 10px', color: '#666', fontSize: 11, outline: 'none', cursor: 'pointer',
            }}
          >
            <option value="">Select model…</option>
            {activeCreators.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
      )}
    </div>
  )
}

// ── Drop modal ────────────────────────────────────────────────────────────────

function DropModal({ creator, onConfirm, onCancel }: {
  creator: Creator
  onConfirm: (date: string) => void
  onCancel: () => void
}) {
  const today = new Date().toISOString().slice(0, 10)
  const [date, setDate] = useState(today)

  return (
    <div onClick={onCancel} style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000, padding: 20,
    }}>
      <div onClick={e => e.stopPropagation()} style={{
        background: '#131313', border: '1px solid #252525', borderRadius: 16,
        padding: 28, width: '100%', maxWidth: 400,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 6 }}>
          <div style={{
            width: 36, height: 36, borderRadius: '50%', background: 'rgba(239,68,68,0.1)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
          }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
            </svg>
          </div>
          <div>
            <h2 style={{ color: '#eee', fontSize: 17, fontWeight: 700, margin: 0 }}>Drop {creator.name}</h2>
            <p style={{ color: '#555', fontSize: 12, margin: 0, marginTop: 2 }}>Select the date they left the agency</p>
          </div>
        </div>

        <div style={{ borderTop: '1px solid #1e1e1e', margin: '20px 0 18px' }} />

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 24 }}>
          <label style={{ fontSize: 11, color: MUTED, fontWeight: 600, letterSpacing: 0.5, textTransform: 'uppercase' }}>Drop Date</label>
          <input
            type="date"
            value={date}
            max={today}
            onChange={e => setDate(e.target.value)}
            style={{
              background: CARD2, border: `1px solid ${BORDER}`, borderRadius: 8,
              padding: '10px 14px', color: '#eee', fontSize: 14, outline: 'none',
              width: '100%', boxSizing: 'border-box',
            }}
          />
        </div>

        <div style={{ background: 'rgba(239,68,68,0.05)', border: '1px solid rgba(239,68,68,0.15)', borderRadius: 8, padding: '10px 14px', marginBottom: 22 }}>
          <div style={{ fontSize: 12, color: '#ef4444', fontWeight: 600, marginBottom: 4 }}>This will:</div>
          <div style={{ fontSize: 12, color: '#888', lineHeight: 1.6 }}>
            • Move {creator.name} to Archived tab<br />
            • Stop Fansly scraper for their accounts<br />
            • Remove them from active model lists<br />
            • Revenue history is retained
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          <button onClick={onCancel} style={{
            flex: 1, padding: '10px 0', borderRadius: 8, border: `1px solid ${BORDER}`,
            background: 'transparent', color: '#666', fontSize: 13, cursor: 'pointer',
          }}>Cancel</button>
          <button onClick={() => onConfirm(date)} style={{
            flex: 2, padding: '10px 0', borderRadius: 8, border: 'none',
            background: 'linear-gradient(135deg, #dc2626, #ef4444)',
            color: '#fff', fontWeight: 700, fontSize: 13, cursor: 'pointer',
          }}>Confirm Drop</button>
        </div>
      </div>
    </div>
  )
}

// ── New onboardings banner ────────────────────────────────────────────────────

function NewOnboardingsBanner({ items, creators, onOpen, onCreate, onLink, onDismiss }: {
  items: OnboardingSubmission[]
  creators: Creator[]
  onOpen: (s: OnboardingSubmission) => void
  onCreate: (s: OnboardingSubmission) => Promise<void>
  onLink: (s: OnboardingSubmission, creatorId: string) => Promise<void>
  onDismiss: (s: OnboardingSubmission) => void
}) {
  const [openId, setOpenId] = useState<string | null>(null)
  const [busy, setBusy]     = useState<string | null>(null)
  if (!items.length) return null
  const nameOf = (id: string | null) => creators.find(c => c.id === id)?.name

  return (
    <div style={{
      marginBottom: 20, borderRadius: 14, overflow: 'hidden',
      border: '1px solid rgba(255,107,0,0.35)', background: 'rgba(255,107,0,0.04)',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 18px', borderBottom: '1px solid rgba(255,107,0,0.15)' }}>
        <span style={{ fontSize: 15 }}>🔔</span>
        <span style={{ color: '#FF6B00', fontWeight: 700, fontSize: 13 }}>
          {items.length} new onboarding{items.length !== 1 ? 's' : ''} completed
        </span>
        <span style={{ color: '#555', fontSize: 12 }}>· submitted through NovaOnboard</span>
      </div>
      {items.map(s => {
        const linked = nameOf(s.creator_id)
        return (
          <div key={s.id} style={{ borderBottom: '1px solid #1a1a1a' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 18px', flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: 180 }}>
                <div style={{ color: '#eee', fontWeight: 700, fontSize: 14 }}>{s.full_name || 'Unnamed model'}</div>
                <div style={{ color: '#555', fontSize: 11, marginTop: 2 }}>
                  Completed {s.completed_at ? new Date(s.completed_at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''}
                  {' · '}{linked ? <span style={{ color: '#06B6D4' }}>Linked to {linked}</span> : <span style={{ color: '#EAB308' }}>Not linked to a model yet</span>}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                {linked ? (
                  <button onClick={() => onOpen(s)} style={bannerBtn(true)}>View profile</button>
                ) : (
                  <>
                    <button onClick={() => setOpenId(openId === s.id ? null : s.id)} style={bannerBtn(false)}>{openId === s.id ? 'Hide' : 'Preview'}</button>
                    <select
                      value=""
                      disabled={busy === s.id}
                      onChange={async e => { if (!e.target.value) return; setBusy(s.id); await onLink(s, e.target.value); setBusy(null) }}
                      style={{ ...bannerBtn(false), paddingRight: 8, background: CARD2 }}
                    >
                      <option value="">Link to existing…</option>
                      {creators.filter(c => c.status !== 'archived').map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                    <button disabled={busy === s.id} onClick={async () => { setBusy(s.id); await onCreate(s); setBusy(null) }} style={bannerBtn(true)}>
                      {busy === s.id ? 'Adding…' : '+ Add as model'}
                    </button>
                  </>
                )}
                <button onClick={() => onDismiss(s)} title="Mark as reviewed" style={{ ...bannerBtn(false), color: '#444' }}>✕</button>
              </div>
            </div>
            {openId === s.id && !linked && (
              <div style={{ padding: '4px 18px 18px' }}><OnboardingPanel s={s} /></div>
            )}
          </div>
        )
      })}
    </div>
  )
}

function bannerBtn(primary: boolean): React.CSSProperties {
  return primary
    ? { padding: '6px 13px', borderRadius: 7, border: 'none', background: 'linear-gradient(135deg, #FF6B00, #FF8C40)', color: '#fff', fontSize: 11, fontWeight: 700, cursor: 'pointer' }
    : { padding: '6px 11px', borderRadius: 7, border: `1px solid ${BORDER}`, background: 'transparent', color: '#888', fontSize: 11, fontWeight: 600, cursor: 'pointer' }
}

// Pick the submission to show for a creator: completed beats in-progress, newest first.
function pickSubmission(list: OnboardingSubmission[]) {
  return [...list].sort((a, b) =>
    (a.status === 'completed' ? 0 : 1) - (b.status === 'completed' ? 0 : 1) ||
    (b.updated_at ?? '').localeCompare(a.updated_at ?? ''))[0]
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function ModelsPage() {
  const [allCreators, setAllCreators]     = useState<Creator[]>([])
  const [loading, setLoading]             = useState(true)
  const [saving, setSaving]               = useState(false)
  const [error, setError]                 = useState<string | null>(null)
  const [tab, setTab]                     = useState<'active' | 'archived' | 'reports' | 'onboarding' | 'social'>('active')
  const [dropTarget, setDropTarget]       = useState<Creator | null>(null)
  const [inflowwCreators, setInflowwCreators] = useState<InflowwCreator[]>([])
  const [inflowwLoaded, setInflowwLoaded] = useState(false)

  type Modal =
    | { type: 'add_creator' }
    | { type: 'edit_creator'; creator: Creator }
    | { type: 'add_account'; creator: Creator; platform?: string }
    | { type: 'edit_account'; creator: Creator; account: Account }
    | null

  const [modal, setModal]             = useState<Modal>(null)
  const [creatorForm, setCreatorForm] = useState({ ...EMPTY_CREATOR })
  const [accountForm, setAccountForm] = useState({ ...EMPTY_ACCOUNT })

  const [submissions, setSubmissions] = useState<OnboardingSubmission[]>([])
  const [expanded, setExpanded]       = useState<Set<string>>(new Set())

  // ── Report system ──────────────────────────────────────────────────────────
  const [reports,      setReports]      = useState<Report[]>([])
  const [currentUser,  setCurrentUser]  = useState<CurrentUser | null>(null)
  const [reportSaving, setReportSaving] = useState(false)

  type ReportModal =
    | { type: 'initiate' }
    | { type: 'fill_a';  report: Report }
    | { type: 'fill_bc'; report: Report }
    | null

  const [reportModal,     setReportModal]     = useState<ReportModal>(null)
  const [initiateCreator, setInitiateCreator] = useState<string>('') // creator id or '' for unassigned

  const loadReports = useCallback(async () => {
    try {
      const res  = await fetch('/api/model-reports')
      const json = await res.json()
      setReports(json.reports ?? [])
    } catch { /* table not installed yet */ }
  }, [])

  const loadCurrentUser = useCallback(async () => {
    try {
      const res  = await fetch('/api/auth/me')
      const json = await res.json()
      setCurrentUser(json.user ?? null)
    } catch { /* ignore */ }
  }, [])

  const loadSubmissions = useCallback(async () => {
    try {
      const res  = await fetch('/api/onboarding-submissions')
      const json = await res.json()
      setSubmissions(json.submissions ?? [])
    } catch { /* onboarding table not installed yet — ignore */ }
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    const [res] = await Promise.all([fetch('/api/creators?include_archived=true'), loadSubmissions()])
    const json = await res.json()
    setAllCreators(json.creators ?? [])
    setLoading(false)
  }, [loadSubmissions])

  // Pick up new onboardings while the page is open
  useEffect(() => {
    const t = setInterval(loadSubmissions, 60_000)
    return () => clearInterval(t)
  }, [loadSubmissions])

  const submissionByCreator = new Map<string, OnboardingSubmission>()
  {
    const grouped = new Map<string, OnboardingSubmission[]>()
    for (const s of submissions) if (s.creator_id) grouped.set(s.creator_id, [...(grouped.get(s.creator_id) ?? []), s])
    grouped.forEach((list, id) => submissionByCreator.set(id, pickSubmission(list)))
  }
  const newOnboardings = submissions.filter(s => s.status === 'completed' && !s.reviewed_at)

  async function markReviewed(s: OnboardingSubmission) {
    setSubmissions(prev => prev.map(x => x.id === s.id ? { ...x, reviewed_at: new Date().toISOString() } : x))
    await fetch('/api/onboarding-submissions', {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: s.id, reviewed: true }),
    })
    window.dispatchEvent(new Event('onboarding-reviewed'))
  }

  function toggleExpanded(c: Creator) {
    setExpanded(prev => {
      const next = new Set(prev)
      if (next.has(c.id)) next.delete(c.id)
      else next.add(c.id)
      return next
    })
  }

  function openSubmission(s: OnboardingSubmission) {
    const c = allCreators.find(x => x.id === s.creator_id)
    if (!c) return
    if (c.status === 'archived') setTab('archived')
    else setTab('active')
    setExpanded(prev => new Set(prev).add(c.id))
    if (!s.reviewed_at) markReviewed(s)
    setTimeout(() => document.getElementById(`model-${c.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
  }

  async function createFromSubmission(s: OnboardingSubmission) {
    const res  = await fetch('/api/onboarding-submissions', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: s.id, action: 'create_creator' }),
    })
    const json = await res.json()
    if (json.error) { alert(`Couldn't add model: ${json.error}`); return }
    window.dispatchEvent(new Event('onboarding-reviewed'))
    await load()
    if (json.creator?.id) {
      setTab('active')
      setExpanded(prev => new Set(prev).add(json.creator.id))
      setTimeout(() => document.getElementById(`model-${json.creator.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80)
    }
  }

  async function linkSubmission(s: OnboardingSubmission, creatorId: string) {
    await fetch('/api/onboarding-submissions', {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: s.id, creator_id: creatorId }),
    })
    setSubmissions(prev => prev.map(x => x.id === s.id ? { ...x, creator_id: creatorId } : x))
  }

  async function loadInflowwCreators() {
    if (inflowwLoaded) return
    try {
      const res  = await fetch('/api/infloww-creators')
      const json = await res.json()
      setInflowwCreators(json.creators ?? [])
      setInflowwLoaded(true)
    } catch { /* silently ignore — linking is optional */ }
  }

  useEffect(() => { load(); loadReports(); loadCurrentUser() }, [load, loadReports, loadCurrentUser])

  const activeCreators   = allCreators.filter(c => c.status !== 'archived')
  const archivedCreators = allCreators.filter(c => c.status === 'archived')
    .sort((a, b) => (b.dropped_date ?? '').localeCompare(a.dropped_date ?? ''))
  const activeCount      = activeCreators.reduce((s, c) => s + c.accounts.filter(a => a.active).length, 0)

  // ── Drop ──────────────────────────────────────────────────────────────────

  async function confirmDrop(date: string) {
    if (!dropTarget) return
    setSaving(true)

    // Try with dropped_date first; fall back without it if the column doesn't exist yet
    let res = await fetch('/api/creators', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: dropTarget.id, status: 'archived', dropped_date: date }),
    })
    let json = await res.json()

    if (json.error && json.error.includes('dropped_date')) {
      // Column not yet added — update status only
      res = await fetch('/api/creators', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: dropTarget.id, status: 'archived' }),
      })
      json = await res.json()
    }

    if (json.error) {
      alert(`Drop failed: ${json.error}`)
      setSaving(false)
      return
    }

    setDropTarget(null)
    setSaving(false)
    await load()
    setTab('archived')
  }

  async function restoreCreator(creator: Creator) {
    await fetch('/api/creators', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: creator.id, status: 'active', dropped_date: null }),
    })
    await load()
    setTab('active')
  }

  // ── Creator modal helpers ─────────────────────────────────────────────────

  function openAddCreator() {
    setCreatorForm({ ...EMPTY_CREATOR }); setError(null); setModal({ type: 'add_creator' })
  }

  function openEditCreator(c: Creator) {
    setCreatorForm({
      name: c.name, status: c.status, type: c.type,
      salary_amount: c.salary_amount ?? '',
      salary_frequency: c.salary_frequency ?? 'monthly',
      salary_day: c.salary_day ?? '',
      infloww_name: c.infloww_name ?? '', color: c.color,
      notes: c.notes ?? '', start_date: c.start_date ?? '',
      instagram_url: c.instagram_url ?? '', x_url: c.x_url ?? '',
      acct_platform: 'onlyfans_1st', acct_persona: '', acct_email: '', acct_password: '',
    })
    setError(null); setModal({ type: 'edit_creator', creator: c })
  }

  function openAddAccount(creator: Creator, platform?: string) {
    const used = new Set(creator.accounts.map(a => a.platform))
    const next = platform ?? ALL_PLATFORMS.find(p => !used.has(p)) ?? 'onlyfans_1st'
    setAccountForm({ ...EMPTY_ACCOUNT, platform: next, persona_name: creator.name })
    setError(null); setModal({ type: 'add_account', creator, platform: next })
    loadInflowwCreators()
  }

  function openEditAccount(creator: Creator, account: Account) {
    setAccountForm({
      platform: account.platform,
      persona_name: account.persona_name ?? '',
      split_percentage: account.split_percentage ?? '',
      username: account.username ?? '',
      email: account.email ?? '',
      password: '',
      fansly_token: '',
      infloww_name: account.infloww_name ?? '',
    })
    setError(null); setModal({ type: 'edit_account', creator, account })
    loadInflowwCreators()
  }

  async function saveCreator() {
    if (!creatorForm.name.trim()) { setError('Name is required'); return }
    setSaving(true); setError(null)
    const isEdit = modal?.type === 'edit_creator'
    const body = {
      ...(isEdit ? { id: (modal as { type: 'edit_creator'; creator: Creator }).creator.id } : {}),
      name: creatorForm.name.trim(), status: creatorForm.status, type: creatorForm.type,
      salary_amount: creatorForm.type === 'salary' ? (Number(creatorForm.salary_amount) || null) : null,
      salary_frequency: creatorForm.type === 'salary' ? creatorForm.salary_frequency : null,
      salary_day: creatorForm.type === 'salary' && creatorForm.salary_frequency === 'monthly' ? (Number(creatorForm.salary_day) || null) : null,
      infloww_name: creatorForm.infloww_name.trim() || null,
      color: creatorForm.color, notes: creatorForm.notes.trim() || null,
      start_date: creatorForm.start_date || null,
      instagram_url: creatorForm.instagram_url.trim() || null,
      x_url: creatorForm.x_url.trim() || null,
    }
    const res  = await fetch('/api/creators', { method: isEdit ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const json = await res.json()
    if (json.error) { setError(json.error); setSaving(false); return }

    if (!isEdit && creatorForm.acct_email.trim()) {
      const cid = json.creator?.id
      if (cid) {
        await fetch('/api/accounts', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            creator_id: cid, platform: creatorForm.acct_platform,
            persona_name: creatorForm.acct_persona.trim() || creatorForm.name.trim() || null,
            email: creatorForm.acct_email.trim(), password: creatorForm.acct_password || null,
          }),
        })
      }
    }
    setModal(null); setSaving(false); load()
  }

  async function saveAccount() {
    setSaving(true); setError(null)
    const isEdit  = modal?.type === 'edit_account'
    const creator = (modal as { creator: Creator }).creator
    const account = isEdit ? (modal as { type: 'edit_account'; creator: Creator; account: Account }).account : null

    const body = isEdit
      ? {
          id: account!.id,
          persona_name: accountForm.persona_name.trim() || null,
          split_percentage: accountForm.split_percentage !== '' ? Number(accountForm.split_percentage) : null,
          username: accountForm.username.trim() || null,
          email: accountForm.email.trim() || null,
          infloww_name: accountForm.infloww_name.trim() || null,
          ...(accountForm.password     ? { password:     accountForm.password     } : {}),
          ...(accountForm.fansly_token ? { fansly_token: accountForm.fansly_token } : {}),
        }
      : {
          creator_id: creator.id, platform: accountForm.platform,
          persona_name: accountForm.persona_name.trim() || null,
          split_percentage: accountForm.split_percentage !== '' ? Number(accountForm.split_percentage) : null,
          username: accountForm.username.trim() || null,
          email: accountForm.email.trim() || null,
          password: accountForm.password || null,
          fansly_token: accountForm.fansly_token || null,
          infloww_name: accountForm.infloww_name.trim() || null,
        }

    const res  = await fetch('/api/accounts', { method: isEdit ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const json = await res.json()
    if (json.error) { setError(`${json.error} | debug: ${JSON.stringify(json.debug)}`); setSaving(false); return }
    if (json.debug) console.log('[saveAccount debug]', json.debug)
    if (isEdit && json.debug && !json.debug.passwordReceived) {
      setError('Password was not received by the server — please try again'); setSaving(false); return
    }
    setModal(null); setSaving(false); load()
  }

  async function deleteAccount(accountId: string) {
    if (!confirm('Remove this account slot?')) return
    await fetch(`/api/accounts?id=${accountId}`, { method: 'DELETE' })
    load()
  }

  function handlePhotoUploaded(creatorId: string, url: string) {
    setAllCreators(prev => prev.map(c => c.id === creatorId ? { ...c, photo_url: url } : c))
  }

  async function initiateReport() {
    const creator = allCreators.find(c => c.id === initiateCreator)
    const res = await fetch('/api/model-reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        creator_id:  creator?.id   ?? null,
        model_name:  creator?.name ?? null,
        created_by:  currentUser?.username ?? null,
      }),
    })
    const json = await res.json()
    if (json.error) { alert(`Failed: ${json.error}`); return }
    setReportModal(null)
    setInitiateCreator('')
    await loadReports()
  }

  async function submitSectionA(data: SectionAData) {
    if (reportModal?.type !== 'fill_a') return
    setReportSaving(true)
    await fetch('/api/model-reports', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: reportModal.report.id, section_a_data: data, section_a_submitted: true }),
    })
    setReportSaving(false)
    setReportModal(null)
    await loadReports()
  }

  async function submitSectionBC(data: SectionBCData) {
    if (reportModal?.type !== 'fill_bc') return
    setReportSaving(true)
    await fetch('/api/model-reports', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: reportModal.report.id, section_bc_data: data, section_bc_submitted: true }),
    })
    setReportSaving(false)
    setReportModal(null)
    await loadReports()
  }

  function openFillReport(r: Report, section?: 'a' | 'bc') {
    if (!currentUser) return
    const isAdm = currentUser.role === 'admin'
    if ((section === 'a'  || currentUser.username === 'Danelle') && !r.section_a_submitted)  setReportModal({ type: 'fill_a',  report: r })
    if ((section === 'bc' || currentUser.username === 'Andrea')  && !r.section_bc_submitted) setReportModal({ type: 'fill_bc', report: r })
    // admin with no section hint: pick whichever isn't submitted yet
    if (isAdm && !section) {
      if (!r.section_a_submitted)       setReportModal({ type: 'fill_a',  report: r })
      else if (!r.section_bc_submitted) setReportModal({ type: 'fill_bc', report: r })
    }
  }

  const reportsByCreator = new Map<string, Report[]>()
  for (const r of reports) {
    if (r.creator_id) {
      reportsByCreator.set(r.creator_id, [...(reportsByCreator.get(r.creator_id) ?? []), r])
    }
  }
  const unassignedReports = reports.filter(r => !r.creator_id)

  const cf = creatorForm
  const af = accountForm
  const isFanslyAcct   = af.platform.startsWith('fansly')
  const isOnlyFansAcct = af.platform.startsWith('onlyfans')

  return (
    <div style={{ minHeight: '100vh', background: BG, fontFamily: 'system-ui, sans-serif' }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 28 }}>
        <div>
          <h1 style={{ color: '#eee', fontSize: 22, fontWeight: 700, margin: 0 }}>Models</h1>
          <p style={{ color: '#555', fontSize: 13, margin: '4px 0 0' }}>
            {activeCreators.length} active · {activeCount} accounts
            {archivedCreators.length > 0 && ` · ${archivedCreators.length} archived`}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={openAddCreator} style={{
            padding: '9px 20px', borderRadius: 9, border: 'none',
            background: 'linear-gradient(135deg, #FF6B00, #FF8C40)',
            color: '#fff', fontWeight: 700, fontSize: 13, cursor: 'pointer',
            boxShadow: '0 2px 12px rgba(255,107,0,0.3)',
          }}>+ Add Model</button>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 4, marginBottom: 24, borderBottom: `1px solid ${BORDER}`, paddingBottom: 0 }}>
        {([
          ['active',      `Active (${activeCreators.length})`,        '#06B6D4'],
          ['archived',    `Archived (${archivedCreators.length})`,    RED],
          ['reports',     `Reports (${reports.length})`,              ORANGE],
          ['onboarding',  'Onboarding',                               GREEN],
          ['social',      'Social',                                   '#E1306C'],
        ] as const).map(([key, label, accent]) => (
          <button key={key} onClick={() => setTab(key)} style={{
            padding: '8px 18px', borderRadius: '8px 8px 0 0', border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 600,
            background: tab === key ? CARD : 'transparent',
            color: tab === key ? '#eee' : '#555',
            borderBottom: tab === key ? `2px solid ${accent}` : '2px solid transparent',
            marginBottom: -1,
          }}>{label}</button>
        ))}
      </div>

      {!loading && (
        <NewOnboardingsBanner
          items={newOnboardings}
          creators={allCreators}
          onOpen={openSubmission}
          onCreate={createFromSubmission}
          onLink={linkSubmission}
          onDismiss={markReviewed}
        />
      )}

      {loading && <div style={{ textAlign: 'center', padding: 80, color: MUTED }}>Loading…</div>}

      {/* Reports tab */}
      {!loading && tab === 'reports' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Tab sub-header */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 12, color: '#444', fontWeight: 600 }}>
              {reports.filter(r => r.status !== 'complete').length > 0
                ? `${reports.filter(r => r.status !== 'complete').length} in progress · ${reports.filter(r => r.status === 'complete').length} completed`
                : `${reports.filter(r => r.status === 'complete').length} completed`}
            </span>
            <button onClick={() => { setInitiateCreator(''); setReportModal({ type: 'initiate' }) }} style={{
              padding: '8px 16px', borderRadius: 9, border: `1px solid ${ORANGE}40`,
              background: `${ORANGE}08`, color: ORANGE, fontWeight: 700, fontSize: 13, cursor: 'pointer',
            }}>+ New Report</button>
          </div>

          {/* In Progress */}
          {reports.filter(r => r.status !== 'complete').length > 0 && (
            <div>
              <div style={{ fontSize: 10, fontWeight: 700, color: '#444', letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: 10 }}>
                In Progress ({reports.filter(r => r.status !== 'complete').length})
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {reports.filter(r => r.status !== 'complete').map(r => (
                  <ReportCard key={r.id} report={r} currentUser={currentUser} activeCreators={activeCreators}
                    onFill={openFillReport}
                    onAssign={async (rid, cid, name) => {
                      await fetch('/api/model-reports', {
                        method: 'PUT', headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ id: rid, creator_id: cid, model_name: name }),
                      })
                      await loadReports()
                    }}
                    onDelete={async rid => {
                      if (!confirm('Delete this report? This cannot be undone.')) return
                      await fetch(`/api/model-reports?id=${rid}`, { method: 'DELETE' })
                      await loadReports()
                    }}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Completed */}
          {reports.filter(r => r.status === 'complete').length > 0 && (
            <div>
              <div style={{ fontSize: 10, fontWeight: 700, color: '#444', letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: 10 }}>
                Completed ({reports.filter(r => r.status === 'complete').length})
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {reports.filter(r => r.status === 'complete').map(r => (
                  <ReportCard key={r.id} report={r} currentUser={currentUser} activeCreators={activeCreators}
                    onFill={openFillReport}
                    onAssign={async () => {}}
                    onDelete={async rid => {
                      if (!confirm('Delete this report? This cannot be undone.')) return
                      await fetch(`/api/model-reports?id=${rid}`, { method: 'DELETE' })
                      await loadReports()
                    }}
                  />
                ))}
              </div>
            </div>
          )}

          {reports.length === 0 && (
            <div style={{ textAlign: 'center', padding: '60px 0', color: '#333', fontSize: 13 }}>
              No reports yet — start one with "+ New Report".
            </div>
          )}
        </div>
      )}

      {/* Onboarding tab */}
      {!loading && tab === 'onboarding' && currentUser && (
        <OnboardingChecklist role={currentUser.role} username={currentUser.username} />
      )}

      {/* Social media quick-access */}
      {!loading && tab === 'social' && (
        <div>
          <p style={{ color: '#444', fontSize: 12, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.6, margin: '0 0 20px' }}>
            Click to open — edit via each model&apos;s profile
          </p>
          {activeCreators.filter(c => c.instagram_url || c.x_url).length === 0 ? (
            <div style={{ textAlign: 'center', padding: 60, color: MUTED }}>
              No social links yet. Edit a model to add their Instagram or X username.
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 16 }}>
              {activeCreators.filter(c => c.instagram_url || c.x_url).map(creator => (
                <div key={creator.id} style={{
                  background: CARD, border: `1px solid ${BORDER}`, borderRadius: 14,
                  padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 12,
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    {creator.photo_url
                      ? <img src={creator.photo_url} style={{ width: 36, height: 36, borderRadius: '50%', objectFit: 'cover', border: `2px solid ${creator.color}` }} alt="" />
                      : <div style={{ width: 36, height: 36, borderRadius: '50%', background: creator.color, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 700, color: '#fff' }}>{creator.name[0]}</div>
                    }
                    <span style={{ fontWeight: 700, fontSize: 15, color: '#eee' }}>{creator.name}</span>
                  </div>
                  <div style={{ display: 'flex', gap: 10 }}>
                    {creator.instagram_url && (
                      <a
                        href={creator.instagram_url.startsWith('http') ? creator.instagram_url : `https://instagram.com/${creator.instagram_url.replace(/^@/, '')}`}
                        target="_blank" rel="noopener noreferrer"
                        style={{
                          flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                          padding: '9px 12px', borderRadius: 10, textDecoration: 'none', fontWeight: 600, fontSize: 13,
                          background: 'linear-gradient(135deg, #f09433, #e6683c, #dc2743, #cc2366, #bc1888)',
                          color: '#fff',
                        }}
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z"/></svg>
                        Instagram
                      </a>
                    )}
                    {creator.x_url && (
                      <a
                        href={creator.x_url.startsWith('http') ? creator.x_url : `https://x.com/${creator.x_url.replace(/^@/, '')}`}
                        target="_blank" rel="noopener noreferrer"
                        style={{
                          flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                          padding: '9px 12px', borderRadius: 10, textDecoration: 'none', fontWeight: 600, fontSize: 13,
                          background: '#000', border: '1px solid #333', color: '#fff',
                        }}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.736l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
                        X
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Active models */}
      {!loading && tab === 'active' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {activeCreators.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 60, color: MUTED }}>No active models</div>
          ) : activeCreators.map(creator => (
            <ModelCard
              key={creator.id}
              creator={creator}
              submission={submissionByCreator.get(creator.id)}
              expanded={expanded.has(creator.id)}
              onToggle={toggleExpanded}
              onEditCreator={openEditCreator}
              onEditAccount={openEditAccount}
              onAddAccount={openAddAccount}
              onPhotoUploaded={handlePhotoUploaded}
              onDrop={setDropTarget}
              reports={reportsByCreator.get(creator.id) ?? []}
              currentUser={currentUser}
              onFillReport={openFillReport}
            />
          ))}
        </div>
      )}

      {/* Archived models */}
      {!loading && tab === 'archived' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {archivedCreators.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 60, color: MUTED }}>No archived models yet</div>
          ) : archivedCreators.map(creator => (
            <ArchivedCard key={creator.id} creator={creator} onRestore={restoreCreator} />
          ))}
        </div>
      )}

      {/* Drop modal */}
      {dropTarget && (
        <DropModal
          creator={dropTarget}
          onConfirm={confirmDrop}
          onCancel={() => setDropTarget(null)}
        />
      )}

      {/* Edit / Add modal */}
      {modal && (
        <div onClick={() => setModal(null)} style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 20,
        }}>
          <div onClick={e => e.stopPropagation()} style={{
            background: '#131313', border: '1px solid #252525', borderRadius: 16,
            padding: 28, width: '100%', maxWidth: 500, maxHeight: '90vh', overflowY: 'auto',
          }}>
            {(modal.type === 'add_creator' || modal.type === 'edit_creator') && (
              <>
                <h2 style={{ color: '#eee', fontSize: 17, fontWeight: 700, margin: '0 0 20px' }}>
                  {modal.type === 'add_creator' ? 'Add Model' : `Edit ${(modal as { creator: Creator }).creator.name}`}
                </h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <FormInput label="Name" value={cf.name} onChange={v => setCreatorForm(f => ({ ...f, name: v }))} placeholder="e.g. Sabrina" />
                  <FormSelect label="Status" value={cf.status} onChange={v => setCreatorForm(f => ({ ...f, status: v }))} options={[
                    { value: 'active', label: 'Active' },
                    { value: 'inactive', label: 'Inactive' },
                    { value: 'churned', label: 'Churned' },
                  ]} />
                  <FormSelect label="Deal Type" value={cf.type} onChange={v => setCreatorForm(f => ({ ...f, type: v }))} options={[
                    { value: 'revenue_share', label: 'Revenue Share (%)' },
                    { value: 'salary', label: 'Salary (fixed)' },
                  ]} />
                  {cf.type === 'salary' && (
                    <>
                      <FormSelect label="Pay Schedule" value={cf.salary_frequency} onChange={v => setCreatorForm(f => ({ ...f, salary_frequency: v }))} options={[
                        { value: 'monthly', label: 'Monthly' },
                        { value: 'weekly', label: 'Weekly (every Friday)' },
                      ]} />
                      <FormInput label={cf.salary_frequency === 'weekly' ? 'Weekly Amount ($)' : 'Monthly Amount ($)'} value={String(cf.salary_amount)} onChange={v => setCreatorForm(f => ({ ...f, salary_amount: v }))} type="number" placeholder="e.g. 1100" />
                      {cf.salary_frequency === 'monthly' && (
                        <FormInput label="Payment Day" value={String(cf.salary_day)} onChange={v => setCreatorForm(f => ({ ...f, salary_day: v }))} type="number" placeholder="e.g. 15" />
                      )}
                    </>
                  )}
                  <FormInput label="Infloww Name (for revenue sync)" value={cf.infloww_name} onChange={v => setCreatorForm(f => ({ ...f, infloww_name: v }))} placeholder="Exact name as in Infloww" />
                  <ColorPicker value={cf.color} onChange={v => setCreatorForm(f => ({ ...f, color: v }))} />
                  <FormInput label="Notes" value={cf.notes} onChange={v => setCreatorForm(f => ({ ...f, notes: v }))} />
                  <FormInput label="Start Date" value={cf.start_date} onChange={v => setCreatorForm(f => ({ ...f, start_date: v }))} type="date" />
                  <FormInput label="Instagram Username" value={cf.instagram_url} onChange={v => setCreatorForm(f => ({ ...f, instagram_url: v }))} placeholder="e.g. sabrina.nova" />
                  <FormInput label="X (Twitter) Username" value={cf.x_url} onChange={v => setCreatorForm(f => ({ ...f, x_url: v }))} placeholder="e.g. sabrina_nova" />
                </div>
                {modal.type === 'add_creator' && (
                  <>
                    <div style={{ borderTop: `1px solid ${BORDER}`, margin: '22px 0 18px' }} />
                    <p style={{ color: '#444', fontSize: 12, margin: '0 0 14px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                      First Account <span style={{ color: '#333', fontWeight: 400, textTransform: 'none' }}>(optional)</span>
                    </p>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                      <FormSelect label="Platform" value={cf.acct_platform} onChange={v => setCreatorForm(f => ({ ...f, acct_platform: v }))} options={ALL_PLATFORMS.map(p => ({ value: p, label: PLATFORM_META[p]?.label ?? p }))} />
                      <FormInput label="Account Name / Persona" value={cf.acct_persona} onChange={v => setCreatorForm(f => ({ ...f, acct_persona: v }))} placeholder={cf.name || 'Display name on this account'} />
                      <FormInput label="Login Email / Username" value={cf.acct_email} onChange={v => setCreatorForm(f => ({ ...f, acct_email: v }))} type="text" placeholder="email or username" autoComplete="off" />
                      <PasswordInput label="Password" value={cf.acct_password} onChange={v => setCreatorForm(f => ({ ...f, acct_password: v }))} />
                    </div>
                  </>
                )}
                {modal.type === 'edit_creator' && (
                  <div style={{ marginTop: 20 }}>
                    <div style={{ borderTop: `1px solid ${BORDER}`, marginBottom: 14 }} />
                    <button
                      onClick={async () => {
                        const c = (modal as { creator: Creator }).creator
                        if (!confirm(`Delete ${c.name} and all their accounts?`)) return
                        await fetch(`/api/creators?id=${c.id}`, { method: 'DELETE' })
                        setModal(null); load()
                      }}
                      style={{ width: '100%', padding: '8px 0', borderRadius: 8, border: '1px solid #2a1010', background: 'transparent', color: '#6b2020', fontSize: 12, cursor: 'pointer' }}
                    >Delete {(modal as { creator: Creator }).creator.name}</button>
                  </div>
                )}
              </>
            )}

            {(modal.type === 'add_account' || modal.type === 'edit_account') && (
              <>
                <h2 style={{ color: '#eee', fontSize: 17, fontWeight: 700, margin: '0 0 6px' }}>
                  {modal.type === 'add_account'
                    ? `Add Account — ${(modal as { creator: Creator }).creator.name}`
                    : `Edit Account — ${(modal as { account: Account }).account.persona_name ?? (modal as { creator: Creator }).creator.name}`}
                </h2>
                <p style={{ color: MUTED, fontSize: 12, margin: '0 0 20px' }}>
                  {modal.type === 'edit_account'
                    ? `Editing ${PLATFORM_META[(modal as { account: Account }).account.platform]?.label} slot`
                    : 'Select which platform this account belongs to'}
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {modal.type === 'add_account' ? (
                    <FormSelect label="Platform Slot" value={af.platform} onChange={v => setAccountForm(f => ({ ...f, platform: v }))} options={
                      ALL_PLATFORMS
                        .filter(p => !(modal as { creator: Creator }).creator.accounts.find(a => a.platform === p))
                        .map(p => ({ value: p, label: PLATFORM_META[p]?.label ?? p }))
                    } />
                  ) : (
                    <div style={{ padding: '8px 12px', background: CARD2, borderRadius: 8, border: `1px solid ${BORDER}`, fontSize: 12, color: '#888' }}>
                      {PLATFORM_META[(modal as { account: Account }).account.platform]?.label}
                    </div>
                  )}
                  <FormInput label="Account Name" value={af.persona_name} onChange={v => setAccountForm(f => ({ ...f, persona_name: v }))}
                    placeholder={modal.type === 'add_account' ? (modal as { creator: Creator }).creator.name : ''} />
                  <FormInput label="Login Email / Username" value={af.email} onChange={v => setAccountForm(f => ({ ...f, email: v }))} type="text" placeholder="email or username" autoComplete="off" />
                  <div>
                    <PasswordInput label="Password" value={af.password} onChange={v => setAccountForm(f => ({ ...f, password: v }))}
                      placeholder={modal.type === 'edit_account' ? 'leave blank to keep existing' : 'enter password'} />
                    {modal.type === 'edit_account' && (modal as { account: Account }).account.has_password && af.password === '' && (
                      <div style={{ marginTop: 6, fontSize: 11, color: GREEN, display: 'flex', alignItems: 'center', gap: 5 }}>
                        <span>✓</span> Password stored
                      </div>
                    )}
                    {modal.type === 'edit_account' && !(modal as { account: Account }).account.has_password && (
                      <div style={{ marginTop: 6, fontSize: 11, color: '#f59e0b', display: 'flex', alignItems: 'center', gap: 5 }}>
                        <span>⚠</span> No password stored — enter one to enable auto-login
                      </div>
                    )}
                  </div>
                  {((modal.type === 'edit_account' && (modal as { account: Account }).account.platform.startsWith('fansly')) ||
                    (modal.type === 'add_account' && af.platform.startsWith('fansly'))) && (
                    <div>
                      <PasswordInput label="Fansly Token (paste from browser)" value={af.fansly_token} onChange={v => setAccountForm(f => ({ ...f, fansly_token: v }))}
                        placeholder="paste token from DevTools → Network → any apiv3.fansly.com request → Authorization header" />
                      {modal.type === 'edit_account' && (modal as { account: Account }).account.has_token && af.fansly_token === '' && (
                        <div style={{ marginTop: 6, fontSize: 11, color: GREEN, display: 'flex', alignItems: 'center', gap: 5 }}>
                          <span>⚡</span> Token stored — leave blank to keep existing
                        </div>
                      )}
                      {modal.type === 'edit_account' && !(modal as { account: Account }).account.has_token && (
                        <div style={{ marginTop: 6, fontSize: 11, color: '#f59e0b', display: 'flex', alignItems: 'center', gap: 5 }}>
                          <span>⚠</span> No token — log into Fansly in browser, then paste from DevTools
                        </div>
                      )}
                    </div>
                  )}
                  <FormInput label="Revenue Split (e.g. 0.50 = 50%)" value={String(af.split_percentage)} onChange={v => setAccountForm(f => ({ ...f, split_percentage: v }))} type="number" placeholder="Leave blank for salary models" />
                </div>
                {modal.type === 'edit_account' && (
                  <div style={{ marginTop: 20 }}>
                    <div style={{ borderTop: `1px solid ${BORDER}`, marginBottom: 14 }} />
                    <button
                      onClick={async () => {
                        if (!confirm('Remove this account slot?')) return
                        await deleteAccount((modal as { account: Account }).account.id)
                        setModal(null)
                      }}
                      style={{ width: '100%', padding: '8px 0', borderRadius: 8, border: '1px solid #2a1010', background: 'transparent', color: '#6b2020', fontSize: 12, cursor: 'pointer' }}
                    >Remove Account Slot</button>
                  </div>
                )}
              </>
            )}

            {error && <p style={{ color: RED, fontSize: 12, marginTop: 14, marginBottom: 0 }}>{error}</p>}

            <div style={{ display: 'flex', gap: 10, marginTop: 22 }}>
              <button onClick={() => setModal(null)} style={{
                flex: 1, padding: '10px 0', borderRadius: 8, border: `1px solid ${BORDER}`,
                background: 'transparent', color: '#666', fontSize: 13, cursor: 'pointer',
              }}>Cancel</button>
              <button
                onClick={modal.type === 'add_creator' || modal.type === 'edit_creator' ? saveCreator : saveAccount}
                disabled={saving}
                style={{
                  flex: 2, padding: '10px 0', borderRadius: 8, border: 'none',
                  background: 'linear-gradient(135deg, #FF6B00, #FF8C40)',
                  color: '#fff', fontWeight: 700, fontSize: 13,
                  cursor: saving ? 'not-allowed' : 'pointer', opacity: saving ? 0.6 : 1,
                }}
              >{saving ? 'Saving…' : 'Save'}</button>
            </div>
          </div>
        </div>
      )}

      {/* ── Initiate report modal ──────────────────────────────────────────── */}
      {reportModal?.type === 'initiate' && (
        <div onClick={() => setReportModal(null)} style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000, padding: 20,
        }}>
          <div onClick={e => e.stopPropagation()} style={{
            background: '#131313', border: '1px solid #252525', borderRadius: 16,
            padding: 28, width: '100%', maxWidth: 440,
          }}>
            <h2 style={{ color: '#eee', fontSize: 17, fontWeight: 700, margin: '0 0 6px' }}>Initiate New Report</h2>
            <p style={{ color: MUTED, fontSize: 12, margin: '0 0 20px' }}>
              Danelle will receive Section A. Andrea will receive Sections B &amp; C.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 22 }}>
              <label style={{ fontSize: 10, color: MUTED, fontWeight: 700, letterSpacing: 0.5, textTransform: 'uppercase' }}>Select Model</label>
              <select
                value={initiateCreator}
                onChange={e => setInitiateCreator(e.target.value)}
                style={{
                  background: CARD2, border: `1px solid ${BORDER}`, borderRadius: 8,
                  padding: '10px 12px', color: '#eee', fontSize: 13, outline: 'none',
                }}
              >
                <option value="">Model not yet listed — assign later</option>
                {activeCreators.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={() => setReportModal(null)} style={{
                flex: 1, padding: '10px 0', borderRadius: 8, border: `1px solid ${BORDER}`,
                background: 'transparent', color: '#666', fontSize: 13, cursor: 'pointer',
              }}>Cancel</button>
              <button onClick={initiateReport} style={{
                flex: 2, padding: '10px 0', borderRadius: 8, border: 'none',
                background: 'linear-gradient(135deg, #FF6B00, #FF8C40)',
                color: '#fff', fontWeight: 700, fontSize: 13, cursor: 'pointer',
              }}>Create Report</button>
            </div>
          </div>
        </div>
      )}

      {/* ── Fill Section A modal (Danelle) ────────────────────────────────── */}
      {reportModal?.type === 'fill_a' && (
        <div onClick={() => setReportModal(null)} style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.9)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000, padding: 16,
        }}>
          <div onClick={e => e.stopPropagation()} style={{
            background: '#131313', border: '1px solid #252525', borderRadius: 16,
            padding: 28, width: '100%', maxWidth: 600, maxHeight: '92vh', overflowY: 'auto',
          }}>
            <div style={{ marginBottom: 20 }}>
              <h2 style={{ color: '#eee', fontSize: 17, fontWeight: 700, margin: '0 0 4px' }}>
                Section A — Profile &amp; Aesthetics
              </h2>
              <p style={{ color: MUTED, fontSize: 12, margin: 0 }}>
                {reportModal.report.model_name ?? 'Unassigned model'} · Your section — submit when complete
              </p>
            </div>
            <SectionAForm onSubmit={submitSectionA} submitting={reportSaving} />
          </div>
        </div>
      )}

      {/* ── Fill Sections B & C modal (Andrea) ───────────────────────────── */}
      {reportModal?.type === 'fill_bc' && (
        <div onClick={() => setReportModal(null)} style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.9)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000, padding: 16,
        }}>
          <div onClick={e => e.stopPropagation()} style={{
            background: '#131313', border: '1px solid #252525', borderRadius: 16,
            padding: 28, width: '100%', maxWidth: 600, maxHeight: '92vh', overflowY: 'auto',
          }}>
            <div style={{ marginBottom: 20 }}>
              <h2 style={{ color: '#eee', fontSize: 17, fontWeight: 700, margin: '0 0 4px' }}>
                Sections B &amp; C — Content, Subscribers &amp; Revenue
              </h2>
              <p style={{ color: MUTED, fontSize: 12, margin: 0 }}>
                {reportModal.report.model_name ?? 'Unassigned model'} · Your section — submit when complete
              </p>
            </div>
            <SectionBCForm onSubmit={submitSectionBC} submitting={reportSaving} />
          </div>
        </div>
      )}
    </div>
  )
}
