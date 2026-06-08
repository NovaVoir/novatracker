'use client'

import { useEffect, useState, useCallback } from 'react'

// ── Theme ──────────────────────────────────────────────────────────────────────
const BG     = '#0a0a0a'
const CARD   = '#111111'
const CARD2  = '#161616'
const BORDER = '#1e1e1e'
const ORANGE = '#F97316'
const GREEN  = '#22C55E'
const RED    = '#EF4444'
const BLUE   = '#3B82F6'
const YELLOW = '#F59E0B'
const MUTED  = '#555'

// ── Types ──────────────────────────────────────────────────────────────────────
type Status = 'new' | 'reviewed' | 'approved' | 'rejected'

interface Application {
  id: string
  name: string
  profile_link: string
  monthly_earnings: string
  referral_interest: boolean
  source: string | null
  questions: string | null
  status: Status
  notes: string | null
  submitted_at: string
  reviewed_at: string | null
}

// ── Helpers ────────────────────────────────────────────────────────────────────
const STATUS_COLOR: Record<Status, string> = {
  new:      BLUE,
  reviewed: YELLOW,
  approved: GREEN,
  rejected: RED,
}
const STATUS_LABEL: Record<Status, string> = {
  new:      'New',
  reviewed: 'Reviewed',
  approved: 'Approved',
  rejected: 'Rejected',
}

function fmtDate(s: string) {
  return new Date(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}
function fmtDateTime(s: string) {
  return new Date(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

// ── Page ───────────────────────────────────────────────────────────────────────
export default function ApplicationsPage() {
  const [apps, setApps]           = useState<Application[]>([])
  const [loading, setLoading]     = useState(true)
  const [filter, setFilter]       = useState<'all' | Status>('all')
  const [selected, setSelected]   = useState<Application | null>(null)
  const [statusMap, setStatusMap] = useState<Record<string, Status>>({})
  const [notesMap, setNotesMap]   = useState<Record<string, string>>({})
  const [saving, setSaving]       = useState<string | null>(null)
  const [notesSaving, setNotesSaving] = useState(false)

  const loadApps = useCallback(async () => {
    setLoading(true)
    const res  = await fetch('/api/applications')
    const json = await res.json()
    setApps(json.applications ?? [])
    setLoading(false)
  }, [])

  useEffect(() => { loadApps() }, [loadApps])

  const getStatus = (a: Application): Status => statusMap[a.id] ?? a.status
  const getNotes  = (a: Application): string  =>
    a.id in notesMap ? notesMap[a.id] : (a.notes ?? '')

  const counts: Record<string, number> = { all: apps.length }
  for (const s of ['new', 'reviewed', 'approved', 'rejected'] as Status[]) {
    counts[s] = apps.filter(a => getStatus(a) === s).length
  }

  const visible = filter === 'all' ? apps : apps.filter(a => getStatus(a) === filter)

  async function updateStatus(a: Application, newStatus: Status) {
    setSaving(a.id)
    try {
      const res = await fetch(`/api/applications/${a.id}`, {
        method:  'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ status: newStatus }),
      })
      if (res.ok) {
        setStatusMap(prev => ({ ...prev, [a.id]: newStatus }))
        if (selected?.id === a.id) setSelected({ ...a, status: newStatus })
      }
    } finally {
      setSaving(null)
    }
  }

  async function saveNotes(a: Application) {
    const notes = getNotes(a)
    setNotesSaving(true)
    try {
      await fetch(`/api/applications/${a.id}`, {
        method:  'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ notes }),
      })
    } finally {
      setNotesSaving(false)
    }
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div style={{ background: BG, minHeight: '100vh', color: '#fff', fontFamily: 'system-ui, sans-serif', padding: '32px 32px 60px' }}>

      {/* Header */}
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800, letterSpacing: -0.5 }}>Model Applications</h1>
        <p style={{ color: MUTED, fontSize: 13, margin: '4px 0 0' }}>Incoming applications from the NovaVoir marketing site</p>
      </div>

      {/* Status filter tabs */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 20, flexWrap: 'wrap' }}>
        {(['all', 'new', 'reviewed', 'approved', 'rejected'] as const).map(f => {
          const col = f === 'all' ? ORANGE : STATUS_COLOR[f as Status]
          const active = filter === f
          return (
            <button key={f} onClick={() => setFilter(f)} style={{
              padding: '6px 14px', borderRadius: 999, border: 'none', cursor: 'pointer',
              background: active ? col : '#1a1a1a',
              color:      active ? '#fff' : '#666',
              fontSize: 12, fontWeight: 700, transition: 'all 0.15s',
              display: 'flex', alignItems: 'center', gap: 6,
            }}>
              {f === 'all' ? 'All' : STATUS_LABEL[f as Status]}
              <span style={{
                background: active ? 'rgba(255,255,255,0.25)' : '#2a2a2a',
                borderRadius: 999, padding: '1px 7px', fontSize: 10,
              }}>
                {counts[f] ?? 0}
              </span>
            </button>
          )
        })}

        <button onClick={loadApps} style={{
          marginLeft: 'auto', padding: '6px 14px', borderRadius: 8,
          border: `1px solid ${BORDER}`, background: 'transparent',
          color: MUTED, cursor: 'pointer', fontSize: 12,
        }}>
          Refresh
        </button>
      </div>

      {loading ? (
        <div style={{ color: MUTED, padding: '80px 0', textAlign: 'center', fontSize: 14 }}>Loading applications…</div>
      ) : apps.length === 0 ? (
        <div style={{ color: MUTED, padding: '80px 0', textAlign: 'center', fontSize: 14 }}>No applications yet.</div>
      ) : (
        <div style={{ display: 'flex', gap: 20, alignItems: 'flex-start' }}>

          {/* ── Left: list ── */}
          <div style={{ width: 380, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {visible.length === 0 ? (
              <div style={{ color: MUTED, padding: '40px 0', textAlign: 'center', fontSize: 13 }}>
                No {filter} applications.
              </div>
            ) : visible.map(app => {
              const status = getStatus(app)
              const col    = STATUS_COLOR[status]
              const isSelected = selected?.id === app.id
              return (
                <button
                  key={app.id}
                  onClick={() => setSelected(app)}
                  style={{
                    width: '100%', textAlign: 'left', padding: '14px 16px',
                    background: isSelected ? `${ORANGE}08` : CARD,
                    border: `1px solid ${isSelected ? ORANGE + '44' : BORDER}`,
                    borderRadius: 12, cursor: 'pointer', transition: 'all 0.15s',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}>
                    <span style={{ color: '#fff', fontSize: 14, fontWeight: 700 }}>{app.name}</span>
                    <span style={{
                      background: col + '18', color: col,
                      border: `1px solid ${col}33`,
                      borderRadius: 999, padding: '2px 9px',
                      fontSize: 10, fontWeight: 700, whiteSpace: 'nowrap', flexShrink: 0,
                    }}>
                      {STATUS_LABEL[status]}
                    </span>
                  </div>
                  <p style={{ color: '#777', fontSize: 11, margin: '0 0 6px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {app.profile_link}
                  </p>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 11, color: MUTED }}>
                    <span>{app.monthly_earnings}</span>
                    {app.referral_interest && (
                      <span style={{ color: ORANGE, fontWeight: 600 }}>+ Referral</span>
                    )}
                    <span style={{ marginLeft: 'auto' }}>{fmtDate(app.submitted_at)}</span>
                  </div>
                </button>
              )
            })}
          </div>

          {/* ── Right: detail ── */}
          <div style={{ flex: 1, minWidth: 0 }}>
            {!selected ? (
              <div style={{
                background: CARD, border: `1px solid ${BORDER}`, borderRadius: 14,
                padding: '80px 40px', textAlign: 'center',
              }}>
                <p style={{ fontSize: 28, margin: '0 0 12px' }}>📋</p>
                <p style={{ color: MUTED, fontSize: 14, margin: 0 }}>Select an application to view details</p>
              </div>
            ) : (() => {
              const status = getStatus(selected)
              const col    = STATUS_COLOR[status]
              return (
                <div style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 14, overflow: 'hidden' }}>

                  {/* Detail header */}
                  <div style={{ padding: '20px 24px', borderBottom: `1px solid ${BORDER}`, display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>{selected.name}</h2>
                      <a href={selected.profile_link} target="_blank" rel="noopener noreferrer"
                        style={{ color: ORANGE, fontSize: 12, textDecoration: 'none', wordBreak: 'break-all' }}>
                        {selected.profile_link}
                      </a>
                    </div>
                    <span style={{
                      background: col + '18', color: col,
                      border: `1px solid ${col}33`,
                      borderRadius: 999, padding: '4px 14px',
                      fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap', flexShrink: 0,
                    }}>
                      {STATUS_LABEL[status]}
                    </span>
                  </div>

                  <div style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 20 }}>

                    {/* Info grid */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                      {[
                        { label: 'Monthly Earnings',  value: selected.monthly_earnings,                     color: '#fff'   },
                        { label: 'Referral Interest', value: selected.referral_interest ? 'Yes' : 'No',     color: selected.referral_interest ? GREEN : MUTED },
                        { label: 'How They Found Us', value: selected.source || '—',                        color: '#aaa'   },
                        { label: 'Submitted',         value: fmtDateTime(selected.submitted_at),            color: '#aaa'   },
                      ].map(row => (
                        <div key={row.label} style={{ background: CARD2, borderRadius: 10, padding: '12px 14px' }}>
                          <p style={{ color: MUTED, fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.6, margin: '0 0 4px', fontWeight: 700 }}>{row.label}</p>
                          <p style={{ color: row.color, fontSize: 13, fontWeight: 600, margin: 0 }}>{row.value}</p>
                        </div>
                      ))}
                    </div>

                    {/* Questions */}
                    {selected.questions && (
                      <div>
                        <p style={{ color: MUTED, fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.6, fontWeight: 700, margin: '0 0 8px' }}>Their Questions</p>
                        <div style={{ background: CARD2, borderRadius: 10, padding: '12px 14px', fontSize: 13, color: '#ddd', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>
                          {selected.questions}
                        </div>
                      </div>
                    )}

                    {/* Status actions */}
                    <div>
                      <p style={{ color: MUTED, fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.6, fontWeight: 700, margin: '0 0 10px' }}>Update Status</p>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        {(['new', 'reviewed', 'approved', 'rejected'] as Status[]).map(s => {
                          const sc      = STATUS_COLOR[s]
                          const current = getStatus(selected) === s
                          return (
                            <button
                              key={s}
                              onClick={() => updateStatus(selected, s)}
                              disabled={saving === selected.id || current}
                              style={{
                                padding: '8px 18px', borderRadius: 8, fontSize: 12, fontWeight: 700,
                                cursor: current || saving === selected.id ? 'default' : 'pointer',
                                border: `1px solid ${current ? sc + '55' : BORDER}`,
                                background: current ? sc + '18' : 'transparent',
                                color:  current ? sc : MUTED,
                                opacity: saving === selected.id && !current ? 0.5 : 1,
                                transition: 'all 0.15s',
                              }}
                            >
                              {saving === selected.id && !current ? '…' : STATUS_LABEL[s]}
                            </button>
                          )
                        })}
                      </div>
                    </div>

                    {/* Internal notes */}
                    <div>
                      <p style={{ color: MUTED, fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.6, fontWeight: 700, margin: '0 0 8px' }}>Internal Notes</p>
                      <textarea
                        value={getNotes(selected)}
                        onChange={e => setNotesMap(prev => ({ ...prev, [selected.id]: e.target.value }))}
                        onBlur={() => saveNotes(selected)}
                        placeholder="Add private notes about this applicant…"
                        rows={4}
                        style={{
                          width: '100%', background: CARD2,
                          border: `1px solid ${BORDER}`, borderRadius: 10,
                          color: '#fff', fontSize: 13, padding: '12px 14px',
                          outline: 'none', resize: 'vertical', lineHeight: 1.6,
                          fontFamily: 'inherit', boxSizing: 'border-box',
                        }}
                        onFocus={e => (e.currentTarget.style.borderColor = ORANGE + '88')}
                        onBlurCapture={e => (e.currentTarget.style.borderColor = BORDER)}
                      />
                      <p style={{ color: MUTED, fontSize: 11, margin: '6px 0 0', display: 'flex', justifyContent: 'space-between' }}>
                        <span>Auto-saves on click away</span>
                        {notesSaving && <span style={{ color: ORANGE }}>Saving…</span>}
                      </p>
                    </div>

                  </div>
                </div>
              )
            })()}
          </div>

        </div>
      )}
    </div>
  )
}
