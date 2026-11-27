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
  tweet_date: string
  account: string
  tweet_text: string
  tweet_link: string | null
  views: number
  likes: number
  comments: number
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
  const [filterDate, setFilterDate]   = useState('')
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
    tweet_date: thisMonday,
    account: WATCHLIST[0],
    tweet_text: '',
    tweet_link: '',
    views: '',
    likes: '',
    comments: '',
    explanation: '',
  })

  useEffect(() => {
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
        tweet_date: form.tweet_date,
        account: form.account,
        tweet_text: form.tweet_text.trim(),
        tweet_link: form.tweet_link.trim() || null,
        views: parseInt(form.views) || 0,
        likes: parseInt(form.likes) || 0,
        comments: parseInt(form.comments) || 0,
        explanation: form.explanation.trim() || null,
      }),
    })
    const d = await res.json()
    setSaving(false)
    if (d.error) { setSaveMsg(`Error: ${d.error}`); return }
    setSaveMsg('Saved')
    setTimeout(() => setSaveMsg(''), 2000)
    setForm(f => ({ ...f, tweet_text: '', tweet_link: '', views: '', likes: '', comments: '', explanation: '' }))
    loadEntries()
  }

  async function deleteEntry(id: string) {
    if (!confirm('Delete this entry?')) return
    await fetch(`/api/x-ops/research?id=${id}`, { method: 'DELETE' })
    setEntries(prev => prev.filter(e => e.id !== id))
  }

  const filtered = entries.filter(e => {
    if (filterDate && e.tweet_date !== filterDate) return false
    return true
  })

  const uniqueDates = [...new Set(entries.map(e => e.tweet_date))].sort().reverse()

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

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 14 }}>
            <Field>
              <Label>Tweet date</Label>
              <input type="date" value={form.tweet_date} onChange={e => setForm(f => ({ ...f, tweet_date: e.target.value }))} style={inputStyle} />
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

          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr', gap: 14, marginBottom: 14 }}>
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
            <Field>
              <Label>Comments</Label>
              <input type="number" value={form.comments} onChange={e => setForm(f => ({ ...f, comments: e.target.value }))}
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
              <Label>Filter by date</Label>
              <select value={filterDate} onChange={e => setFilterDate(e.target.value)}
                style={{ ...inputStyle, width: 180 }}>
                <option value="">All dates</option>
                {uniqueDates.map(d => <option key={d} value={d}>{fmtWeek(d)}</option>)}
              </select>
            </div>
            {filterDate && (
              <button onClick={() => setFilterDate('')}
                style={{ padding: '9px 14px', background: 'none', border: `1px solid ${BORDER}`, borderRadius: 8, color: MUTED, cursor: 'pointer', fontSize: 13 }}>
                Clear filter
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
                    <div style={{ fontSize: 11, color: MUTED, minWidth: 90, flexShrink: 0 }}>{fmtWeek(entry.tweet_date)}</div>
                    <div style={{ fontSize: 12, color: AMBER, minWidth: 100, flexShrink: 0 }}>{entry.account}</div>
                    <div style={{ fontSize: 13, color: TEXT, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {entry.tweet_text}
                    </div>
                    <div style={{ display: 'flex', gap: 16, flexShrink: 0, fontSize: 12, color: MUTED }}>
                      {entry.views > 0 && <span>👁 {entry.views.toLocaleString()}</span>}
                      {entry.likes > 0 && <span>❤️ {entry.likes.toLocaleString()}</span>}
                      {entry.comments > 0 && <span>💬 {entry.comments.toLocaleString()}</span>}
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
                        {entry.comments > 0 && <span style={{ fontSize: 12, color: MUTED }}>💬 {entry.comments.toLocaleString()} comments</span>}
                      </div>
                      {entry.explanation && (
                        <div style={{ fontSize: 13, color: '#aaa', padding: '8px 12px', background: '#0d0d0d', borderRadius: 7, borderLeft: `3px solid ${AMBER}`, marginBottom: 12 }}>
                          {entry.explanation}
                        </div>
                      )}
                      <button onClick={() => deleteEntry(entry.id)}
                        style={{ background: 'none', border: `1px solid ${RED}40`, borderRadius: 6, color: RED, cursor: 'pointer', fontSize: 12, padding: '5px 12px' }}>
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

const ACCOUNT_COLORS: Record<string, string> = {
  '@sophieraiin':   '#ec4899',
  '@pinkchyu':      '#f43f5e',
  '@SKYWAlFU':      '#8b5cf6',
  '@aishahsofey':   '#3b82f6',
  '@daphwaifu':     '#06b6d4',
  '@BellaRamaTV':   '#22c55e',
  '@akariphobiaa':  '#f59e0b',
  '@PiperRockelle': '#f97316',
  '@juliafilippo_': '#ef4444',
  '@cherrycrushTV': '#a855f7',
  '@swfx_waifu':    '#14b8a6',
}

function accountColor(account: string) {
  return ACCOUNT_COLORS[account] ?? MUTED
}

// ── Viral Database ────────────────────────────────────────────────────────────
function ViralDatabase() {
  const [entries, setEntries] = useState<ResearchEntry[]>([])
  const [filterAccount, setFilterAccount] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/x-ops/research')
      .then(r => r.json())
      .then(d => { setEntries(Array.isArray(d) ? d : []); setLoading(false) })
  }, [])

  const accounts = [...new Set(entries.map(e => e.account))].sort()
  const filtered = filterAccount ? entries.filter(e => e.account === filterAccount) : entries

  function fmtDate(iso: string) {
    return new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
  }

  if (loading) {
    return <div style={{ textAlign: 'center', padding: '60px 20px', color: MUTED, fontSize: 14 }}>Loading…</div>
  }

  if (entries.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 20px', border: `1px dashed ${BORDER}`, borderRadius: 12, color: MUTED, fontSize: 14 }}>
        No entries yet. Log tweets in the Research tab first.
      </div>
    )
  }

  return (
    <div>
      {/* Account filter pills */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 24 }}>
        <button
          onClick={() => setFilterAccount('')}
          style={{
            padding: '6px 14px', borderRadius: 20, fontSize: 12, fontWeight: 700, cursor: 'pointer',
            background: !filterAccount ? '#fff' : 'transparent',
            color: !filterAccount ? '#000' : MUTED,
            border: `1px solid ${!filterAccount ? '#fff' : BORDER}`,
          }}
        >
          All ({entries.length})
        </button>
        {accounts.map(acc => {
          const color = accountColor(acc)
          const count = entries.filter(e => e.account === acc).length
          const active = filterAccount === acc
          return (
            <button
              key={acc}
              onClick={() => setFilterAccount(active ? '' : acc)}
              style={{
                padding: '6px 14px', borderRadius: 20, fontSize: 12, fontWeight: 700, cursor: 'pointer',
                background: active ? color + '22' : 'transparent',
                color: active ? color : MUTED,
                border: `1px solid ${active ? color + '60' : BORDER}`,
              }}
            >
              {acc} ({count})
            </button>
          )
        })}
      </div>

      {/* Cards grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 16 }}>
        {filtered.map(entry => {
          const color = accountColor(entry.account)
          return (
            <div key={entry.id} style={{
              background: CARD,
              border: `1px solid ${BORDER}`,
              borderTop: `3px solid ${color}`,
              borderRadius: 10,
              padding: 18,
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}>
              {/* Header */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{
                  fontSize: 12, fontWeight: 700, color,
                  background: color + '15', border: `1px solid ${color}30`,
                  padding: '3px 10px', borderRadius: 20,
                }}>
                  {entry.account}
                </span>
                <span style={{ fontSize: 11, color: MUTED }}>{fmtDate(entry.tweet_date)}</span>
              </div>

              {/* Tweet text */}
              <div style={{ fontSize: 13, color: TEXT, lineHeight: 1.7, whiteSpace: 'pre-wrap' }}>
                {entry.tweet_text}
              </div>

              {/* Stats */}
              <div style={{ display: 'flex', gap: 16, fontSize: 12, color: MUTED }}>
                {entry.views > 0 && <span>👁 {entry.views.toLocaleString()}</span>}
                {entry.likes > 0 && <span>❤️ {entry.likes.toLocaleString()}</span>}
                {entry.comments > 0 && <span>💬 {entry.comments.toLocaleString()}</span>}
              </div>

              {/* Why it worked */}
              {entry.explanation && (
                <div style={{
                  fontSize: 12, color: '#aaa', lineHeight: 1.6,
                  padding: '8px 12px', background: '#0d0d0d',
                  borderRadius: 7, borderLeft: `3px solid ${color}`,
                }}>
                  {entry.explanation}
                </div>
              )}

              {/* Link */}
              {entry.tweet_link && (
                <a href={entry.tweet_link} target="_blank" rel="noreferrer"
                  style={{ fontSize: 12, color: BLUE, textDecoration: 'none', marginTop: 'auto' }}>
                  → View on X
                </a>
              )}
            </div>
          )
        })}
      </div>

      {filtered.length === 0 && (
        <div style={{ textAlign: 'center', padding: '40px 20px', border: `1px dashed ${BORDER}`, borderRadius: 10, color: MUTED, fontSize: 14 }}>
          No entries for this account.
        </div>
      )}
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
  const [tab, setTab] = useState<'research' | 'database'>('research')

  const tabs = [
    { id: 'research' as const,  label: 'Research',              color: BLUE },
    { id: 'database' as const,  label: 'Viral Content Database', color: PURPLE },
  ]

  return (
    <div style={{ minHeight: '100vh', background: BG, padding: '28px 24px 80px', fontFamily: 'system-ui, sans-serif' }}>
      <div style={{ maxWidth: 980, margin: '0 auto' }}>

        {/* Page header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 28, paddingBottom: 24, borderBottom: `1px solid ${BORDER}` }}>
          <div style={{ width: 40, height: 40, background: '#111', border: `1px solid #2a2a2a`, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22 }}>✕</div>
          <div>
            <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800, color: TEXT, letterSpacing: '-0.02em' }}>X Operations</h1>
            <p style={{ margin: '3px 0 0', fontSize: 13, color: MUTED }}>Neil's workflow guide and Monday research log</p>
          </div>
        </div>

        {/* Tab switcher */}
        <div style={{ display: 'flex', gap: 4, marginBottom: 32, borderBottom: `1px solid ${BORDER}`, paddingBottom: 0 }}>
          {tabs.map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              style={{
                padding: '10px 20px',
                background: 'none',
                border: 'none',
                borderBottom: tab === t.id ? `2px solid ${t.color}` : '2px solid transparent',
                color: tab === t.id ? t.color : MUTED,
                fontSize: 13,
                fontWeight: tab === t.id ? 700 : 500,
                cursor: 'pointer',
                marginBottom: -1,
                transition: 'color .15s',
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Research tab */}
        {tab === 'research' && (
          <>
            <div style={{ marginBottom: 40 }}>
              <SectionLabel number="1" label="X Operations Guide" color={BLUE} />
              <GuidePanel />
            </div>
            <div style={{ height: 1, background: `linear-gradient(to right, ${BORDER}, transparent)`, marginBottom: 40 }} />
            <div>
              <SectionLabel number="2" label="Viral Content Research Sheet" color={PURPLE} />
              <ResearchSheet />
            </div>
          </>
        )}

        {/* Database tab */}
        {tab === 'database' && (
          <div>
            <SectionLabel number="" label="Viral Content Database" color={PURPLE} />
            <ViralDatabase />
          </div>
        )}

      </div>
    </div>
  )
}
