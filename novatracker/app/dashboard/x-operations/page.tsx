'use client'

import { useState, useEffect } from 'react'

// ── Design tokens ────────────────────────────────────────────────────────────
const BG     = '#0a0a0a'
const CARD   = '#111'
const CARD2  = '#161616'
const BORDER = '#1e1e1e'
const TEXT   = '#e5e5e5'
const MUTED  = '#555'
const GREEN  = '#22c55e'
const AMBER  = '#f59e0b'
const RED    = '#ef4444'
const BLUE   = '#3b82f6'
const PURPLE = '#8b5cf6'
const ORANGE = '#f97316'

const WATCHLIST = [
  '@sophieraiin','@pinkchyu','@SKYWAlFU','@aishahsofey','@daphwaifu',
  '@BellaRamaTV','@akariphobiaa','@PiperRockelle','@juliafilippo_',
  '@cherrycrushTV','@swfx_waifu',
]

type ResearchEntry = {
  id: string
  model_name: string
  week_start: string
  account: string
  tweet_text: string
  tweet_link: string | null
  views: number
  likes: number
  explanation: string | null
  created_at: string
}

const inputStyle: React.CSSProperties = {
  padding: '9px 12px',
  background: CARD2,
  border: `1px solid ${BORDER}`,
  borderRadius: 8,
  color: TEXT,
  fontSize: 13,
  outline: 'none',
  width: '100%',
  boxSizing: 'border-box',
}

function Label({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ fontSize: 11, color: MUTED, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6 }}>
      {children}
    </div>
  )
}

function Field({ children }: { children: React.ReactNode }) {
  return <div style={{ display: 'flex', flexDirection: 'column' }}>{children}</div>
}

// ── Guide panel ───────────────────────────────────────────────────────────────
function GuidePanel() {
  const [open, setOpen] = useState(false)

  const phases = [
    {
      num: '1',
      title: 'Account Warming',
      who: 'Colleen',
      color: PURPLE,
      content: [
        'Colleen works on a jailbroken mobile device.',
        'She warms 2 accounts simultaneously per model for 7 days.',
        'After the 7-day warming period, she moves into daily posting SOP on one of those accounts.',
        'The second warmed account is passed to Neil if needed.',
      ],
    },
    {
      num: '2',
      title: 'Main Account Management',
      who: 'Neil',
      color: BLUE,
      content: [
        'Neil works on desktop via Ads Power with multiple browser profiles.',
        'He manages the model\'s main X accounts.',
        'If a model cannot provide access to their main account, Neil takes over a warmed account passed from Colleen.',
        'He posts 3 times per day on each account.',
      ],
    },
    {
      num: '3',
      title: 'Daily Posting SOP',
      who: 'Neil',
      color: GREEN,
      content: null,
      posts: [
        {
          label: 'Post 1 — Morning',
          desc: 'Lifestyle or personality content. Fits the creator\'s brand. Not promotional. Stops the scroll.',
        },
        {
          label: 'Post 2 — Midday',
          desc: 'Soft push to bio. No link in the tweet. Short and natural.',
        },
        {
          label: 'Post 3 — Evening',
          desc: 'Implicit engagement post. A statement that creates debate or reaction without explicitly asking for likes, replies or follows. Never use phrases like "comment below", "tell me", or any direct call to action — X suppresses engagement farming.',
        },
      ],
    },
    {
      num: '4',
      title: 'Monday Research',
      who: 'Neil',
      color: AMBER,
      content: [
        'Every Monday Neil spends 45 minutes going through the 11 watchlist accounts.',
        'For each account he identifies the top 3 tweets from the last 10 posts by engagement.',
        'Logs them in the Viral Content Research Sheet below.',
        'Uses those formats to plan the week\'s captions.',
      ],
    },
  ]

  const rules = [
    'No hashtags on main accounts',
    'No direct links in tweets — push to bio only',
    'Never explicitly ask for likes, replies or follows',
    'Captions lowercase unless the creator\'s natural style uses capitals',
    'Midday post is always a push-to-bio',
    'Unsend mass messages at the 18-hour mark — log send time when sent',
  ]

  return (
    <div style={{ border: `1px solid ${BORDER}`, borderRadius: 12, overflow: 'hidden', marginBottom: 20 }}>
      <button
        onClick={() => setOpen(o => !o)}
        style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 12, padding: '14px 20px', background: CARD, border: 'none', cursor: 'pointer', textAlign: 'left' }}
      >
        <span style={{ fontSize: 14, color: MUTED, flex: 1 }}>{open ? 'Click to collapse' : 'Click to expand the full VA workflow guide'}</span>
        <span style={{ color: MUTED, fontSize: 12, transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }}>▼</span>
      </button>

      {open && (
        <div style={{ background: BG, padding: '24px 24px 20px' }}>
          {/* Phases */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginBottom: 24 }}>
            {phases.map(phase => (
              <div key={phase.num} style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 10, padding: '16px 20px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
                  <div style={{ width: 28, height: 28, borderRadius: 7, background: phase.color + '22', border: `1px solid ${phase.color}44`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 800, color: phase.color }}>
                    {phase.num}
                  </div>
                  <div>
                    <span style={{ fontSize: 14, fontWeight: 700, color: TEXT }}>{phase.title}</span>
                    <span style={{ fontSize: 12, color: MUTED, marginLeft: 10 }}>— {phase.who}</span>
                  </div>
                </div>
                {phase.content && (
                  <ul style={{ margin: 0, padding: '0 0 0 16px', display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {phase.content.map((line, i) => (
                      <li key={i} style={{ fontSize: 13, color: '#aaa', lineHeight: 1.6 }}>{line}</li>
                    ))}
                  </ul>
                )}
                {phase.posts && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {phase.posts.map((p, i) => (
                      <div key={i} style={{ padding: '10px 14px', background: CARD2, border: `1px solid ${BORDER}`, borderRadius: 8 }}>
                        <div style={{ fontSize: 12, fontWeight: 700, color: phase.color, marginBottom: 4 }}>{p.label}</div>
                        <div style={{ fontSize: 13, color: '#aaa', lineHeight: 1.6 }}>{p.desc}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Rules */}
          <div style={{ background: '#0d0d0d', border: `1px solid #1a1a1a`, borderRadius: 10, padding: '16px 20px' }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: MUTED, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 12 }}>Rules</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {rules.map((rule, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                  <div style={{ width: 5, height: 5, borderRadius: '50%', background: RED, marginTop: 6, flexShrink: 0 }} />
                  <span style={{ fontSize: 13, color: '#bbb', lineHeight: 1.6 }}>{rule}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ── Research sheet ────────────────────────────────────────────────────────────
function ResearchSheet() {
  const [entries, setEntries]     = useState<ResearchEntry[]>([])
  const [models, setModels]       = useState<string[]>([])
  const [filterModel, setFilterModel] = useState('')
  const [filterWeek, setFilterWeek]   = useState('')
  const [saving, setSaving]       = useState(false)
  const [saveMsg, setSaveMsg]     = useState('')
  const [expanded, setExpanded]   = useState<string | null>(null)

  // Monday of current week as default
  const thisMonday = (() => {
    const d = new Date()
    const day = d.getDay()
    const diff = d.getDate() - day + (day === 0 ? -6 : 1)
    d.setDate(diff)
    return d.toISOString().slice(0, 10)
  })()

  const [form, setForm] = useState({
    model_name: '',
    week_start: thisMonday,
    account: WATCHLIST[0],
    tweet_text: '',
    tweet_link: '',
    views: '',
    likes: '',
    explanation: '',
  })

  useEffect(() => {
    // Load models
    fetch('/api/models').then(r => r.json()).then(d => {
      const names = (Array.isArray(d.models) ? d.models : Array.isArray(d) ? d : [])
        .map((m: { name: string }) => m.name)
        .filter(Boolean)
        .sort()
      setModels(names)
      if (names.length > 0 && !form.model_name) setForm(f => ({ ...f, model_name: names[0] }))
    })
    // Load entries
    loadEntries()
  }, [])

  function loadEntries() {
    fetch('/api/x-ops/research').then(r => r.json()).then(d => setEntries(Array.isArray(d) ? d : []))
  }

  async function saveEntry() {
    if (!form.tweet_text.trim()) return
    setSaving(true)
    setSaveMsg('')
    const res = await fetch('/api/x-ops/research', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        model_name: form.model_name,
        week_start: form.week_start,
        account: form.account,
        tweet_text: form.tweet_text.trim(),
        tweet_link: form.tweet_link.trim() || null,
        views: parseInt(form.views) || 0,
        likes: parseInt(form.likes) || 0,
        explanation: form.explanation.trim() || null,
      }),
    })
    const d = await res.json()
    setSaving(false)
    if (d.error) { setSaveMsg(`Error: ${d.error}`); return }
    setSaveMsg('Saved')
    setTimeout(() => setSaveMsg(''), 2000)
    setForm(f => ({ ...f, tweet_text: '', tweet_link: '', views: '', likes: '', explanation: '' }))
    loadEntries()
  }

  async function deleteEntry(id: string) {
    if (!confirm('Delete this entry?')) return
    await fetch(`/api/x-ops/research?id=${id}`, { method: 'DELETE' })
    setEntries(prev => prev.filter(e => e.id !== id))
  }

  const filtered = entries.filter(e => {
    if (filterModel && e.model_name !== filterModel) return false
    if (filterWeek && e.week_start !== filterWeek) return false
    return true
  })

  const uniqueWeeks = [...new Set(entries.map(e => e.week_start))].sort().reverse()

  function fmtWeek(iso: string) {
    return new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
  }

  return (
    <div style={{ border: `1px solid ${BORDER}`, borderRadius: 12, overflow: 'hidden' }}>
      <div style={{ padding: '12px 20px', background: CARD, borderBottom: `1px solid ${BORDER}` }}>
        <span style={{ fontSize: 13, color: MUTED }}>Log the top 3 tweets per account every Monday. Click any entry to expand.</span>
      </div>

      <div style={{ background: BG, padding: 24 }}>
        {/* Entry form */}
        <div style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 10, padding: 20, marginBottom: 28 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: MUTED, marginBottom: 16, textTransform: 'uppercase', letterSpacing: '0.07em' }}>Log new entry</div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 14, marginBottom: 14 }}>
            <Field>
              <Label>Model</Label>
              <select value={form.model_name} onChange={e => setForm(f => ({ ...f, model_name: e.target.value }))} style={inputStyle}>
                {models.map(m => <option key={m}>{m}</option>)}
              </select>
            </Field>
            <Field>
              <Label>Week starting</Label>
              <input type="date" value={form.week_start} onChange={e => setForm(f => ({ ...f, week_start: e.target.value }))} style={inputStyle} />
            </Field>
            <Field>
              <Label>Account researched</Label>
              <select value={form.account} onChange={e => setForm(f => ({ ...f, account: e.target.value }))} style={inputStyle}>
                {WATCHLIST.map(a => <option key={a}>{a}</option>)}
              </select>
            </Field>
          </div>

          <div style={{ marginBottom: 14 }}>
            <Field>
              <Label>Tweet text</Label>
              <textarea value={form.tweet_text} onChange={e => setForm(f => ({ ...f, tweet_text: e.target.value }))}
                placeholder="Paste the full tweet here…" rows={3}
                style={{ ...inputStyle, resize: 'vertical', lineHeight: 1.6 }} />
            </Field>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 14, marginBottom: 14 }}>
            <Field>
              <Label>Tweet link</Label>
              <input value={form.tweet_link} onChange={e => setForm(f => ({ ...f, tweet_link: e.target.value }))}
                placeholder="https://x.com/…" style={inputStyle} />
            </Field>
            <Field>
              <Label>Views</Label>
              <input type="number" value={form.views} onChange={e => setForm(f => ({ ...f, views: e.target.value }))}
                placeholder="0" style={inputStyle} />
            </Field>
            <Field>
              <Label>Likes</Label>
              <input type="number" value={form.likes} onChange={e => setForm(f => ({ ...f, likes: e.target.value }))}
                placeholder="0" style={inputStyle} />
            </Field>
          </div>

          <div style={{ marginBottom: 16 }}>
            <Field>
              <Label>Why it worked (brief)</Label>
              <input value={form.explanation} onChange={e => setForm(f => ({ ...f, explanation: e.target.value }))}
                placeholder="e.g. relatable complaint, strong hook in line 1, parasocial moment" style={inputStyle} />
            </Field>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button onClick={saveEntry} disabled={saving || !form.tweet_text.trim()}
              style={{ padding: '10px 24px', background: (saving || !form.tweet_text.trim()) ? '#1a1a1a' : PURPLE, color: '#fff', border: 'none', borderRadius: 8, cursor: (saving || !form.tweet_text.trim()) ? 'default' : 'pointer', fontSize: 14, fontWeight: 700 }}>
              {saving ? 'Saving…' : '+ Log entry'}
            </button>
            {saveMsg && <span style={{ fontSize: 13, color: saveMsg.startsWith('Error') ? RED : GREEN }}>{saveMsg}</span>}
          </div>
        </div>

        {/* Filters */}
        {entries.length > 0 && (
          <div style={{ display: 'flex', gap: 12, marginBottom: 16, alignItems: 'flex-end', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <Label>Filter by model</Label>
              <select value={filterModel} onChange={e => setFilterModel(e.target.value)}
                style={{ ...inputStyle, width: 180 }}>
                <option value="">All models</option>
                {models.map(m => <option key={m}>{m}</option>)}
              </select>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <Label>Filter by week</Label>
              <select value={filterWeek} onChange={e => setFilterWeek(e.target.value)}
                style={{ ...inputStyle, width: 180 }}>
                <option value="">All weeks</option>
                {uniqueWeeks.map(w => <option key={w} value={w}>w/c {fmtWeek(w)}</option>)}
              </select>
            </div>
            {(filterModel || filterWeek) && (
              <button onClick={() => { setFilterModel(''); setFilterWeek('') }}
                style={{ padding: '9px 14px', background: 'none', border: `1px solid ${BORDER}`, borderRadius: 8, color: MUTED, cursor: 'pointer', fontSize: 13 }}>
                Clear filters
              </button>
            )}
            <span style={{ fontSize: 12, color: MUTED, marginLeft: 'auto', alignSelf: 'center' }}>{filtered.length} of {entries.length} entries</span>
          </div>
        )}

        {/* Table */}
        {entries.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px 20px', border: `1px dashed ${BORDER}`, borderRadius: 10, color: MUTED, fontSize: 14 }}>
            No entries yet. Log your first tweet above.
          </div>
        ) : filtered.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px 20px', border: `1px dashed ${BORDER}`, borderRadius: 10, color: MUTED, fontSize: 14 }}>
            No entries match the current filters.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {filtered.map(entry => {
              const isOpen = expanded === entry.id
              return (
                <div key={entry.id} style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 10, overflow: 'hidden' }}>
                  {/* Row header */}
                  <div
                    onClick={() => setExpanded(isOpen ? null : entry.id)}
                    style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '12px 16px', cursor: 'pointer' }}
                  >
                    <div style={{ fontSize: 12, fontWeight: 700, color: PURPLE, minWidth: 110, flexShrink: 0 }}>{entry.model_name}</div>
                    <div style={{ fontSize: 11, color: MUTED, minWidth: 90, flexShrink: 0 }}>w/c {fmtWeek(entry.week_start)}</div>
                    <div style={{ fontSize: 12, color: AMBER, minWidth: 100, flexShrink: 0 }}>{entry.account}</div>
                    <div style={{ fontSize: 13, color: TEXT, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {entry.tweet_text}
                    </div>
                    <div style={{ display: 'flex', gap: 16, flexShrink: 0, fontSize: 12, color: MUTED }}>
                      {entry.views > 0 && <span>👁 {entry.views.toLocaleString()}</span>}
                      {entry.likes > 0 && <span>❤️ {entry.likes.toLocaleString()}</span>}
                    </div>
                    <span style={{ color: MUTED, fontSize: 11, transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform .15s' }}>▼</span>
                  </div>

                  {/* Expanded detail */}
                  {isOpen && (
                    <div style={{ padding: '12px 16px 16px', borderTop: `1px solid ${BORDER}`, background: CARD2 }}>
                      <div style={{ fontSize: 13, color: TEXT, lineHeight: 1.7, whiteSpace: 'pre-wrap', marginBottom: 12 }}>
                        {entry.tweet_text}
                      </div>
                      <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', marginBottom: 12 }}>
                        {entry.tweet_link && (
                          <a href={entry.tweet_link} target="_blank" rel="noreferrer"
                            style={{ fontSize: 12, color: BLUE, textDecoration: 'none' }}>
                            → View on X
                          </a>
                        )}
                        {entry.views > 0 && <span style={{ fontSize: 12, color: MUTED }}>👁 {entry.views.toLocaleString()} views</span>}
                        {entry.likes > 0 && <span style={{ fontSize: 12, color: MUTED }}>❤️ {entry.likes.toLocaleString()} likes</span>}
                      </div>
                      {entry.explanation && (
                        <div style={{ fontSize: 13, color: '#aaa', padding: '8px 12px', background: '#0d0d0d', borderRadius: 7, borderLeft: `3px solid ${AMBER}`, marginBottom: 12 }}>
                          {entry.explanation}
                        </div>
                      )}
                      <button onClick={() => deleteEntry(entry.id)}
                        style={{ background: 'none', border: 'none', color: '#333', cursor: 'pointer', fontSize: 12 }}>
                        Delete entry
                      </button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

function SectionLabel({ number, label, color }: { number: string; label: string; color: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
      <div style={{
        width: 26, height: 26, borderRadius: 6,
        background: color + '20', border: `1px solid ${color}50`,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 12, fontWeight: 800, color, flexShrink: 0,
      }}>{number}</div>
      <span style={{ fontSize: 11, fontWeight: 700, color, textTransform: 'uppercase', letterSpacing: '0.1em' }}>{label}</span>
      <div style={{ flex: 1, height: 1, background: color + '20' }} />
    </div>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default function XOperationsPage() {
  return (
    <div style={{ minHeight: '100vh', background: BG, padding: '28px 24px 80px', fontFamily: 'system-ui, sans-serif' }}>
      <div style={{ maxWidth: 980, margin: '0 auto' }}>

        {/* Page header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 36, paddingBottom: 24, borderBottom: `1px solid ${BORDER}` }}>
          <div style={{ width: 40, height: 40, background: '#111', border: `1px solid #2a2a2a`, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22 }}>✕</div>
          <div>
            <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800, color: TEXT, letterSpacing: '-0.02em' }}>X Operations</h1>
            <p style={{ margin: '3px 0 0', fontSize: 13, color: MUTED }}>Neil's workflow guide and Monday research log</p>
          </div>
        </div>

        {/* Section 1 — Guide */}
        <div style={{ marginBottom: 40 }}>
          <SectionLabel number="1" label="X Operations Guide" color={BLUE} />
          <GuidePanel />
        </div>

        {/* Divider */}
        <div style={{ height: 1, background: `linear-gradient(to right, ${BORDER}, transparent)`, marginBottom: 40 }} />

        {/* Section 2 — Research sheet */}
        <div>
          <SectionLabel number="2" label="Viral Content Research Sheet" color={PURPLE} />
          <ResearchSheet />
        </div>

      </div>
    </div>
  )
}
