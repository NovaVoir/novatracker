'use client'

import { useState, useEffect, useCallback } from 'react'

// ── Design tokens ────────────────────────────────────────────────────────────
const BG     = '#0a0a0a'
const CARD   = '#111'
const CARD2  = '#161616'
const BORDER = '#1e1e1e'
const TEXT   = '#e5e5e5'
const MUTED  = '#666'
const GREEN  = '#22c55e'
const AMBER  = '#f59e0b'
const RED    = '#ef4444'
const BLUE   = '#3b82f6'
const PURPLE = '#8b5cf6'

// ── Types ────────────────────────────────────────────────────────────────────
type RadarAccount = {
  id: string
  username: string
  display_name: string
  category: string
  is_active: boolean
  last_scraped_at?: string | null
}

type RadarTweet = {
  id: string
  account_id: string
  tweet_text: string
  views: number
  likes: number
  reposts: number
  replies: number
  performance_score: number
  avg_views_at_scrape: number
  posted_at: string | null
  radar_accounts: { username: string; display_name: string; category: string }
}

type XCreator = {
  id: string
  display_name: string
  x_handle: string
  voice_profile: VoiceProfile | null
  voice_last_updated: string | null
}

type VoiceProfile = {
  vocabulary: string[]
  tone: string[]
  themes: string[]
  audience_address: string
  never_says: string[]
  voice_summary: string
}

type CaptionLog = {
  id: string
  creator_id: string
  intent: string
  visual_context: string | null
  generated_captions: string[]
  selected_caption: string | null
  created_at: string
}

const CATEGORIES = ['Mainstream Creator', 'Gaming/Cosplay', 'Lifestyle/Personality', 'X-Native']

const INTENTS = [
  { id: 'stop-scroll',          label: 'Stop the Scroll',        desc: 'Hook in the first line. Creates tension that makes someone pause.' },
  { id: 'push-to-bio',          label: 'Push to Bio',            desc: 'Soft CTA to link in bio. Natural, not salesy. Short.' },
  { id: 'implicit-engagement',  label: 'Implicit Engagement',    desc: 'Invites replies without asking. No direct CTAs.' },
  { id: 'parasocial',           label: 'Parasocial',             desc: 'Real and present. A thought, a moment. Builds connection.' },
  { id: 'tease',                label: 'Tease',                  desc: 'Anticipation for upcoming content. Vague but genuine.' },
]

function fmtDate(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

function daysSince(iso: string | null): number {
  if (!iso) return 999
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86400000)
}

function truncate(text: string, len: number): string {
  return text.length <= len ? text : text.slice(0, len) + '…'
}

// ── Collapsible section shell ────────────────────────────────────────────────
function Section({ title, icon, children, defaultOpen = true }: {
  title: string; icon: string; children: React.ReactNode; defaultOpen?: boolean
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div style={{ border: `1px solid ${BORDER}`, borderRadius: 12, overflow: 'hidden', marginBottom: 20 }}>
      <button
        onClick={() => setOpen(o => !o)}
        style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 12, padding: '16px 20px', background: CARD, border: 'none', cursor: 'pointer', textAlign: 'left' }}
      >
        <span style={{ fontSize: 20 }}>{icon}</span>
        <span style={{ fontSize: 16, fontWeight: 700, color: TEXT, flex: 1 }}>{title}</span>
        <span style={{ color: MUTED, fontSize: 14, transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }}>▼</span>
      </button>
      {open && <div style={{ background: BG, padding: '20px' }}>{children}</div>}
    </div>
  )
}

// ── Viral Radar ──────────────────────────────────────────────────────────────
function ViralRadar() {
  const [accounts, setAccounts]     = useState<RadarAccount[]>([])
  const [tweets, setTweets]         = useState<RadarTweet[]>([])
  const [period, setPeriod]         = useState<'this' | 'last'>('this')
  const [loading, setLoading]       = useState(false)
  const [scraping, setScraping]     = useState(false)
  const [scrapeMsg, setScrapeMsg]   = useState('')
  const [scrapeErrors, setScrapeErrors] = useState<string[]>([])
  const [expanded, setExpanded]     = useState<string | null>(null)
  const [showWatchlist, setShowWatchlist] = useState(false)
  const [addForm, setAddForm]       = useState({ username: '', display_name: '', category: CATEGORIES[0] })
  const [adding, setAdding]         = useState(false)

  const loadAccounts = useCallback(() => {
    fetch('/api/x-ops/accounts').then(r => r.json()).then(d => setAccounts(Array.isArray(d) ? d : []))
  }, [])

  const loadTweets = useCallback((p: 'this' | 'last') => {
    setLoading(true)
    fetch(`/api/x-ops/tweets?period=${p}&limit=10`)
      .then(r => r.json())
      .then(d => setTweets(Array.isArray(d) ? d : []))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { loadAccounts() }, [loadAccounts])
  useEffect(() => { loadTweets(period) }, [period, loadTweets])

  async function runScrape() {
    setScraping(true)
    setScrapeMsg('')
    const res = await fetch('/api/x-ops/scrape', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({}) })
    const d = await res.json()
    setScraping(false)
    if (d.error) {
      setScrapeMsg(`Error: ${d.error}`)
      setScrapeErrors([])
    } else {
      setScrapeMsg(`Scraped ${d.scraped} account(s)${d.errors?.length ? ` · ${d.errors.length} failed` : ''}`)
      setScrapeErrors(d.errors ?? [])
      loadTweets(period)
      loadAccounts()
    }
  }

  async function toggleActive(id: string, current: boolean) {
    const activeCount = accounts.filter(a => a.is_active).length
    if (!current && activeCount >= 20) { alert('Maximum 20 active accounts'); return }
    const updated = await fetch(`/api/x-ops/accounts/${id}`, {
      method: 'PATCH', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ is_active: !current }),
    }).then(r => r.json())
    setAccounts(prev => prev.map(a => a.id === id ? updated : a))
  }

  async function removeAccount(id: string) {
    if (!confirm('Remove this account from the watchlist?')) return
    await fetch(`/api/x-ops/accounts/${id}`, { method: 'DELETE' })
    setAccounts(prev => prev.filter(a => a.id !== id))
  }

  async function addAccount() {
    if (!addForm.username.trim()) return
    setAdding(true)
    const res = await fetch('/api/x-ops/accounts', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...addForm, username: addForm.username.replace('@', '') }),
    })
    const d = await res.json()
    setAdding(false)
    if (d.error) { alert(d.error); return }
    setAccounts(prev => [...prev, d])
    setAddForm({ username: '', display_name: '', category: CATEGORIES[0] })
  }

  const lastScraped = accounts.filter(a => a.last_scraped_at).sort((a, b) =>
    new Date(b.last_scraped_at!).getTime() - new Date(a.last_scraped_at!).getTime()
  )[0]?.last_scraped_at

  return (
    <div>
      {/* Controls */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', background: CARD2, borderRadius: 8, border: `1px solid ${BORDER}`, overflow: 'hidden' }}>
          {(['this', 'last'] as const).map(p => (
            <button key={p} onClick={() => setPeriod(p)}
              style={{ padding: '8px 18px', border: 'none', background: period === p ? PURPLE : 'transparent', color: period === p ? '#fff' : MUTED, cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>
              {p === 'this' ? 'This week' : 'Last week'}
            </button>
          ))}
        </div>
        <div style={{ flex: 1 }} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {lastScraped && <span style={{ fontSize: 12, color: MUTED }}>Last scraped: {fmtDate(lastScraped)}</span>}
          <button onClick={runScrape} disabled={scraping}
            style={{ padding: '8px 16px', background: scraping ? CARD2 : PURPLE, color: '#fff', border: 'none', borderRadius: 8, cursor: scraping ? 'default' : 'pointer', fontSize: 13, fontWeight: 600 }}>
            {scraping ? 'Scraping…' : '▶ Run scrape now'}
          </button>
        </div>
      </div>
      {scrapeMsg && <div style={{ marginBottom: 4, fontSize: 13, color: scrapeMsg.startsWith('Error') ? RED : GREEN }}>{scrapeMsg}</div>}
      {scrapeErrors.length > 0 && (
        <div style={{ marginBottom: 12, fontSize: 11, color: '#555', display: 'flex', flexDirection: 'column', gap: 2 }}>
          {scrapeErrors.slice(0, 3).map((e, i) => <div key={i}>{e}</div>)}
          {scrapeErrors.length > 3 && <div>…and {scrapeErrors.length - 3} more</div>}
        </div>
      )}

      {/* Top 10 digest */}
      {loading ? (
        <div style={{ color: MUTED, fontSize: 14, textAlign: 'center', padding: 40 }}>Loading…</div>
      ) : tweets.length === 0 ? (
        <div style={{ color: MUTED, fontSize: 14, textAlign: 'center', padding: 40, border: `1px dashed ${BORDER}`, borderRadius: 10 }}>
          Add accounts to your watchlist and run your first scrape to populate Viral Radar.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {tweets.map((t, i) => {
            const pct = t.performance_score
            const pctOver = pct - 100
            const isExpanded = expanded === t.id
            return (
              <div key={t.id} style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 10, padding: '12px 16px' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                  <div style={{ fontSize: 12, color: MUTED, fontWeight: 700, minWidth: 20 }}>{i + 1}</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 13, fontWeight: 700, color: TEXT }}>@{t.radar_accounts?.username}</span>
                      <span style={{ fontSize: 11, color: MUTED, background: '#1a1a1a', padding: '2px 8px', borderRadius: 4 }}>{t.radar_accounts?.category}</span>
                    </div>
                    <div
                      onClick={() => setExpanded(isExpanded ? null : t.id)}
                      style={{ fontSize: 13, color: TEXT, lineHeight: 1.5, cursor: 'pointer', marginBottom: 8 }}
                    >
                      {isExpanded ? t.tweet_text : truncate(t.tweet_text, 100)}
                      {t.tweet_text.length > 100 && (
                        <span style={{ color: PURPLE, marginLeft: 4, fontSize: 12 }}>{isExpanded ? ' less' : ' more'}</span>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: 12, color: MUTED }}>
                      {t.views > 0 && <span>👁 {t.views.toLocaleString()}</span>}
                      <span>❤️ {t.likes.toLocaleString()}</span>
                      <span>🔁 {t.reposts.toLocaleString()}</span>
                      {t.avg_views_at_scrape > 0 && <span style={{ color: MUTED }}>avg {t.avg_views_at_scrape.toLocaleString()} views</span>}
                      <span style={{ color: GREEN, fontWeight: 700 }}>
                        {pctOver >= 0 ? `+${pctOver}%` : `${pctOver}%`} above avg
                      </span>
                      <span>{fmtDate(t.posted_at)}</span>
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Watchlist manager */}
      <div style={{ marginTop: 24 }}>
        <button onClick={() => setShowWatchlist(o => !o)}
          style={{ background: 'none', border: `1px solid ${BORDER}`, borderRadius: 8, padding: '8px 16px', color: MUTED, cursor: 'pointer', fontSize: 13, marginBottom: showWatchlist ? 16 : 0 }}>
          {showWatchlist ? '▲' : '▼'} Watchlist ({accounts.filter(a => a.is_active).length}/{accounts.length} active)
        </button>
        {showWatchlist && (
          <div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 16 }}>
              {accounts.map(a => (
                <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', background: CARD, border: `1px solid ${BORDER}`, borderRadius: 8 }}>
                  <span style={{ fontSize: 13, fontWeight: 600, color: TEXT, flex: 1 }}>@{a.username}</span>
                  <span style={{ fontSize: 12, color: MUTED, flex: 1 }}>{a.display_name}</span>
                  <span style={{ fontSize: 11, color: MUTED, background: '#1a1a1a', padding: '2px 8px', borderRadius: 4 }}>{a.category}</span>
                  <button onClick={() => toggleActive(a.id, a.is_active)}
                    style={{ padding: '4px 12px', borderRadius: 6, border: 'none', background: a.is_active ? '#16a34a22' : '#1a1a1a', color: a.is_active ? GREEN : MUTED, cursor: 'pointer', fontSize: 12, fontWeight: 600 }}>
                    {a.is_active ? 'Active' : 'Inactive'}
                  </button>
                  <button onClick={() => removeAccount(a.id)}
                    style={{ background: 'none', border: 'none', color: RED, cursor: 'pointer', fontSize: 16, padding: '0 4px' }}>✕</button>
                </div>
              ))}
            </div>
            {accounts.filter(a => a.is_active).length >= 20 && (
              <div style={{ color: AMBER, fontSize: 13, marginBottom: 12 }}>⚠ Maximum 20 active accounts reached.</div>
            )}
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
              <input value={addForm.username} onChange={e => setAddForm(f => ({ ...f, username: e.target.value }))}
                placeholder="@handle" style={inputStyle} />
              <input value={addForm.display_name} onChange={e => setAddForm(f => ({ ...f, display_name: e.target.value }))}
                placeholder="Display name" style={inputStyle} />
              <select value={addForm.category} onChange={e => setAddForm(f => ({ ...f, category: e.target.value }))}
                style={{ ...inputStyle, width: 'auto' }}>
                {CATEGORIES.map(c => <option key={c}>{c}</option>)}
              </select>
              <button onClick={addAccount} disabled={adding || !addForm.username.trim()}
                style={{ padding: '9px 18px', background: PURPLE, color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>
                {adding ? 'Adding…' : '+ Add account'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// ── Caption Generator ────────────────────────────────────────────────────────
function CaptionGenerator() {
  const [creators, setCreators]       = useState<XCreator[]>([])
  const [selectedId, setSelectedId]   = useState<string>('')
  const [intent, setIntent]           = useState(INTENTS[0].id)
  const [visualCtx, setVisualCtx]     = useState('')
  const [generating, setGenerating]   = useState(false)
  const [captions, setCaptions]       = useState<string[]>([])
  const [logId, setLogId]             = useState<string | null>(null)
  const [copied, setCopied]           = useState<number | null>(null)
  const [refreshing, setRefreshing]   = useState(false)
  const [refreshMsg, setRefreshMsg]   = useState('')
  const [showProfile, setShowProfile] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const [history, setHistory]         = useState<CaptionLog[]>([])
  const [genError, setGenError]       = useState('')
  const [showAddCreator, setShowAddCreator] = useState(false)
  const [newCreator, setNewCreator]   = useState({ display_name: '', x_handle: '' })
  const [adding, setAdding]           = useState(false)

  const creator = creators.find(c => c.id === selectedId) ?? null

  useEffect(() => {
    fetch('/api/x-ops/creators').then(r => r.json()).then(d => {
      const list = Array.isArray(d) ? d : []
      setCreators(list)
      if (list.length > 0 && !selectedId) setSelectedId(list[0].id)
    })
  }, [])

  useEffect(() => {
    if (!selectedId) return
    fetch(`/api/x-ops/captions?creator_id=${selectedId}`).then(r => r.json()).then(d => setHistory(Array.isArray(d) ? d : []))
  }, [selectedId])

  async function refreshVoice() {
    if (!creator) return
    setRefreshing(true)
    setRefreshMsg('')
    const res = await fetch('/api/x-ops/creators', {
      method: 'PATCH', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: creator.id, action: 'refresh_voice' }),
    })
    const d = await res.json()
    setRefreshing(false)
    if (d.error) { setRefreshMsg(`Error: ${d.error}`); return }
    setCreators(prev => prev.map(c => c.id === creator.id ? d : c))
    setRefreshMsg('Voice profile updated')
  }

  async function generate() {
    if (!creator) return
    setGenerating(true)
    setGenError('')
    setCaptions([])
    const res = await fetch('/api/x-ops/captions', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ creator_id: creator.id, intent, visual_context: visualCtx || undefined }),
    })
    const d = await res.json()
    setGenerating(false)
    if (d.error) { setGenError(d.error); return }
    setCaptions(d.captions ?? [])
    setLogId(d.log_id ?? null)
    // Refresh history
    fetch(`/api/x-ops/captions?creator_id=${creator.id}`).then(r => r.json()).then(hd => setHistory(Array.isArray(hd) ? hd : []))
  }

  function copyCaption(text: string, idx: number) {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(idx)
      setTimeout(() => setCopied(null), 2000)
      if (logId) {
        fetch('/api/x-ops/captions', {
          method: 'PATCH', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ log_id: logId, selected_caption: text }),
        })
      }
    })
  }

  async function addCreator() {
    if (!newCreator.display_name || !newCreator.x_handle) return
    setAdding(true)
    const res = await fetch('/api/x-ops/creators', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...newCreator, x_handle: newCreator.x_handle.replace('@', '') }),
    })
    const d = await res.json()
    setAdding(false)
    if (d.error) { alert(d.error); return }
    setCreators(prev => [...prev, d])
    setSelectedId(d.id)
    setNewCreator({ display_name: '', x_handle: '' })
    setShowAddCreator(false)
  }

  const vp = creator?.voice_profile as VoiceProfile | null
  const staleVoice = daysSince(creator?.voice_last_updated ?? null) >= 30

  return (
    <div>
      {/* Creator selector */}
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 20, flexWrap: 'wrap' }}>
        <select value={selectedId} onChange={e => { setSelectedId(e.target.value); setCaptions([]); setLogId(null) }}
          style={{ ...inputStyle, minWidth: 180 }}>
          {creators.map(c => <option key={c.id} value={c.id}>{c.display_name} (@{c.x_handle})</option>)}
        </select>
        {creator && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {creator.voice_last_updated ? (
              <span style={{ fontSize: 12, color: staleVoice ? AMBER : MUTED }}>
                {staleVoice && '⚠ '}Voice: {fmtDate(creator.voice_last_updated)}
              </span>
            ) : (
              <span style={{ fontSize: 12, color: RED }}>No voice profile</span>
            )}
            <button onClick={refreshVoice} disabled={refreshing}
              style={{ padding: '5px 12px', background: '#1a1a1a', color: MUTED, border: `1px solid ${BORDER}`, borderRadius: 6, cursor: refreshing ? 'default' : 'pointer', fontSize: 12 }}>
              {refreshing ? 'Refreshing…' : '↺ Refresh'}
            </button>
          </div>
        )}
        <button onClick={() => setShowAddCreator(o => !o)}
          style={{ padding: '7px 14px', background: 'none', border: `1px solid ${BORDER}`, borderRadius: 8, color: MUTED, cursor: 'pointer', fontSize: 13 }}>
          + Add creator
        </button>
      </div>
      {refreshMsg && <div style={{ fontSize: 13, color: refreshMsg.startsWith('Error') ? RED : GREEN, marginBottom: 12 }}>{refreshMsg}</div>}

      {/* Add creator form */}
      {showAddCreator && (
        <div style={{ background: CARD2, border: `1px solid ${BORDER}`, borderRadius: 10, padding: 16, marginBottom: 20, display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <input value={newCreator.display_name} onChange={e => setNewCreator(f => ({ ...f, display_name: e.target.value }))}
            placeholder="Display name" style={inputStyle} />
          <input value={newCreator.x_handle} onChange={e => setNewCreator(f => ({ ...f, x_handle: e.target.value }))}
            placeholder="@handle" style={inputStyle} />
          <button onClick={addCreator} disabled={adding}
            style={{ padding: '9px 18px', background: PURPLE, color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>
            {adding ? 'Adding…' : 'Add'}
          </button>
          <button onClick={() => setShowAddCreator(false)}
            style={{ padding: '9px 14px', background: 'none', border: `1px solid ${BORDER}`, borderRadius: 8, color: MUTED, cursor: 'pointer', fontSize: 13 }}>
            Cancel
          </button>
        </div>
      )}

      {/* Voice profile panel */}
      {creator && vp && (
        <div style={{ marginBottom: 20 }}>
          <button onClick={() => setShowProfile(o => !o)}
            style={{ background: 'none', border: `1px solid ${BORDER}`, borderRadius: 8, padding: '8px 16px', color: MUTED, cursor: 'pointer', fontSize: 13, marginBottom: showProfile ? 12 : 0 }}>
            {showProfile ? '▲' : '▼'} Voice profile
          </button>
          {showProfile && (
            <div style={{ background: CARD2, border: `1px solid ${BORDER}`, borderRadius: 10, padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div>
                <span style={{ fontSize: 11, color: MUTED, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1 }}>Tone</span>
                <div style={{ marginTop: 4, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {vp.tone?.map(t => <span key={t} style={{ background: '#1a1a1a', border: `1px solid ${BORDER}`, padding: '3px 10px', borderRadius: 20, fontSize: 12, color: TEXT }}>{t}</span>)}
                </div>
              </div>
              <div>
                <span style={{ fontSize: 11, color: MUTED, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1 }}>Themes</span>
                <div style={{ marginTop: 4, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {vp.themes?.map(t => <span key={t} style={{ background: '#1a1a1a', border: `1px solid ${BORDER}`, padding: '3px 10px', borderRadius: 20, fontSize: 12, color: TEXT }}>{t}</span>)}
                </div>
              </div>
              <div>
                <span style={{ fontSize: 11, color: MUTED, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1 }}>Vocabulary</span>
                <div style={{ marginTop: 4, fontSize: 13, color: MUTED }}>{vp.vocabulary?.join(', ')}</div>
              </div>
              <div>
                <span style={{ fontSize: 11, color: MUTED, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1 }}>Addresses fans as</span>
                <div style={{ marginTop: 4, fontSize: 13, color: TEXT }}>{vp.audience_address}</div>
              </div>
              <div>
                <span style={{ fontSize: 11, color: MUTED, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1 }}>Never says</span>
                <div style={{ marginTop: 4, fontSize: 13, color: MUTED }}>{vp.never_says?.join(', ')}</div>
              </div>
              <div>
                <span style={{ fontSize: 11, color: MUTED, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1 }}>Summary</span>
                <div style={{ marginTop: 4, fontSize: 13, color: TEXT, lineHeight: 1.6 }}>{vp.voice_summary}</div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Intent selector */}
      <div style={{ marginBottom: 16 }}>
        <div style={{ fontSize: 12, color: MUTED, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 10 }}>Intent</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {INTENTS.map(it => (
            <button key={it.id} onClick={() => setIntent(it.id)}
              style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '12px 16px', background: intent === it.id ? '#1a1033' : CARD, border: `1px solid ${intent === it.id ? PURPLE : BORDER}`, borderRadius: 10, cursor: 'pointer', textAlign: 'left' }}>
              <div style={{ width: 10, height: 10, borderRadius: '50%', background: intent === it.id ? PURPLE : '#333', marginTop: 3, flexShrink: 0 }} />
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: intent === it.id ? '#c4b5fd' : TEXT, marginBottom: 3 }}>{it.label}</div>
                <div style={{ fontSize: 12, color: MUTED }}>{it.desc}</div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Visual context */}
      <div style={{ marginBottom: 20 }}>
        <div style={{ fontSize: 12, color: MUTED, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>Visual context (optional)</div>
        <input value={visualCtx} onChange={e => setVisualCtx(e.target.value)}
          placeholder="e.g. cosplay set, candid photo, video clip"
          style={{ ...inputStyle, width: '100%' }} />
      </div>

      {/* Generate button */}
      <button onClick={generate} disabled={generating || !creator || !creator.voice_profile}
        style={{ width: '100%', padding: '13px', background: (generating || !creator?.voice_profile) ? '#1a1a1a' : PURPLE, color: '#fff', border: 'none', borderRadius: 10, cursor: (generating || !creator?.voice_profile) ? 'default' : 'pointer', fontSize: 15, fontWeight: 700, marginBottom: 16 }}>
        {generating ? 'Generating…' : !creator?.voice_profile ? 'Refresh voice profile first' : 'Generate captions'}
      </button>
      {genError && <div style={{ color: RED, fontSize: 13, marginBottom: 12 }}>{genError}</div>}

      {/* Caption output */}
      {captions.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 20 }}>
          {captions.map((cap, i) => (
            <div key={i} style={{ background: CARD2, border: `1px solid ${BORDER}`, borderRadius: 10, padding: '14px 16px', display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <div style={{ flex: 1, fontSize: 14, color: TEXT, lineHeight: 1.7, whiteSpace: 'pre-wrap' }}>{cap}</div>
              <button onClick={() => copyCaption(cap, i)}
                style={{ padding: '6px 14px', background: copied === i ? '#16a34a22' : '#1a1a1a', border: `1px solid ${copied === i ? '#22c55e44' : BORDER}`, borderRadius: 6, color: copied === i ? GREEN : MUTED, cursor: 'pointer', fontSize: 12, flexShrink: 0 }}>
                {copied === i ? '✓ Copied' : 'Copy'}
              </button>
            </div>
          ))}
          <button onClick={generate} disabled={generating}
            style={{ alignSelf: 'flex-start', padding: '8px 16px', background: 'none', border: `1px solid ${BORDER}`, borderRadius: 8, color: MUTED, cursor: 'pointer', fontSize: 13 }}>
            ↺ Regenerate
          </button>
        </div>
      )}

      {/* Generation history */}
      {history.length > 0 && (
        <div>
          <button onClick={() => setShowHistory(o => !o)}
            style={{ background: 'none', border: `1px solid ${BORDER}`, borderRadius: 8, padding: '8px 16px', color: MUTED, cursor: 'pointer', fontSize: 13, marginBottom: showHistory ? 12 : 0 }}>
            {showHistory ? '▲' : '▼'} History (last {history.length})
          </button>
          {showHistory && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {history.map(h => (
                <div key={h.id} style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 10, padding: '12px 16px' }}>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8 }}>
                    <span style={{ fontSize: 11, background: '#1a1a1a', padding: '2px 8px', borderRadius: 4, color: MUTED }}>{h.intent}</span>
                    {h.visual_context && <span style={{ fontSize: 11, color: MUTED }}>· {h.visual_context}</span>}
                    <span style={{ fontSize: 11, color: MUTED, marginLeft: 'auto' }}>{fmtDate(h.created_at)}</span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {(h.generated_captions as string[]).map((cap, i) => (
                      <div key={i} style={{ fontSize: 12, color: h.selected_caption === cap ? TEXT : MUTED, padding: '6px 10px', background: h.selected_caption === cap ? '#1a1a1a' : 'transparent', borderRadius: 6, whiteSpace: 'pre-wrap' }}>
                        {h.selected_caption === cap && <span style={{ color: GREEN, marginRight: 6 }}>✓</span>}
                        {cap}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ── Shared style ─────────────────────────────────────────────────────────────
const inputStyle: React.CSSProperties = {
  padding: '8px 12px',
  background: CARD,
  border: `1px solid ${BORDER}`,
  borderRadius: 8,
  color: TEXT,
  fontSize: 13,
  outline: 'none',
  minWidth: 160,
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default function XOperationsPage() {
  return (
    <div style={{ minHeight: '100vh', background: BG, padding: '24px 24px 60px', fontFamily: 'system-ui, sans-serif' }}>
      <div style={{ maxWidth: 900, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 28 }}>
          <div style={{ width: 36, height: 36, background: '#111', border: `1px solid ${BORDER}`, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>✕</div>
          <div>
            <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: TEXT }}>X Operations</h1>
            <p style={{ margin: 0, fontSize: 13, color: MUTED }}>Viral radar · Caption generator</p>
          </div>
        </div>

        <Section title="Viral Radar" icon="📡">
          <ViralRadar />
        </Section>

        <Section title="Caption Generator" icon="✍️" defaultOpen={false}>
          <CaptionGenerator />
        </Section>
      </div>
    </div>
  )
}
