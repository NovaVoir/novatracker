'use client'

import { useState, useEffect, useCallback } from 'react'

interface Credential {
  id: string
  model_name: string
  linked_model_name: string | null
  platform: string
  email: string
  active: boolean
  has_token: boolean
  fansly_token?: string | null
  created_at: string
}

const PLATFORMS = [
  'onlyfans_1st', 'onlyfans_2nd', 'onlyfans_3rd',
  'fansly_1st', 'fansly_2nd', 'fansly_3rd',
]

const PLATFORM_LABELS: Record<string, string> = {
  onlyfans_1st: 'OnlyFans 1st',
  onlyfans_2nd: 'OnlyFans 2nd',
  onlyfans_3rd: 'OnlyFans 3rd',
  fansly_1st:   'Fansly 1st',
  fansly_2nd:   'Fansly 2nd',
  fansly_3rd:   'Fansly 3rd',
}

const PLATFORM_COLORS: Record<string, string> = {
  onlyfans_1st: '#00AFF0',
  onlyfans_2nd: '#9333EA',
  onlyfans_3rd: '#6366F1',
  fansly_1st:   '#FF3EA5',
  fansly_2nd:   '#F59E0B',
  fansly_3rd:   '#22C55E',
}

export default function ModelCredentialsPage() {
  const [credentials, setCredentials]   = useState<Credential[]>([])
  const [creatorNames, setCreatorNames] = useState<string[]>([])
  const [loading, setLoading]           = useState(true)
  const [saving, setSaving]             = useState(false)
  const [error, setError]               = useState<string | null>(null)
  const [success, setSuccess]           = useState(false)
  const [deletingId, setDeletingId]     = useState<string | null>(null)
  const [showTokens, setShowTokens]     = useState<Record<string, boolean>>({})
  const [tokensLoaded, setTokensLoaded] = useState(false)

  const [form, setForm] = useState({
    linked_model_name: '',
    platform:          'fansly_1st',
    email:             '',
    password:          '',
    fansly_token:      '',
  })

  const load = useCallback(async () => {
    setLoading(true)
    const [credsRes, creatorsRes] = await Promise.all([
      fetch('/api/model-credentials'),
      fetch('/api/creators'),
    ])
    const credsJson    = await credsRes.json()
    const creatorsJson = await creatorsRes.json()
    setCredentials(credsJson.credentials ?? [])
    const names = (creatorsJson.creators ?? []).map((c: { name: string }) => c.name).sort()
    setCreatorNames(names)
    if (!form.linked_model_name && names.length) {
      setForm(f => ({ ...f, linked_model_name: names[0] }))
    }
    setLoading(false)
  }, [form.linked_model_name])

  const loadWithTokens = useCallback(async () => {
    const res  = await fetch('/api/model-credentials?includeTokens=true')
    const json = await res.json()
    setCredentials(json.credentials ?? [])
    setTokensLoaded(true)
  }, [])

  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  function resetForm() {
    setForm(f => ({ ...f, email: '', password: '', fansly_token: '' }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    setSuccess(false)
    try {
      const payload: Record<string, unknown> = {
        model_name: form.linked_model_name,
        platform:   form.platform,
        email:      form.email,
        password:   form.password,
        ...(form.fansly_token ? { fansly_token: form.fansly_token.trim() } : {}),
      }

      const res  = await fetch('/api/model-credentials', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(payload),
      })
      const json = await res.json()
      if (json.error) throw new Error(json.error)

      setSuccess(true)
      resetForm()
      await load()
      setTimeout(() => setSuccess(false), 5000)
    } catch (err) {
      setError(String(err))
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(id: string) {
    setDeletingId(id)
    await fetch('/api/model-credentials', {
      method:  'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ id }),
    })
    await load()
    setDeletingId(null)
  }

  const grouped = PLATFORMS.reduce<Record<string, Credential[]>>((acc, p) => {
    acc[p] = credentials.filter(c => c.platform === p)
    return acc
  }, {})

  const CARD   = '#0f0f0f'
  const BORDER = '#1a1a1a'
  const INPUT  = {
    background: '#0a0a0a', border: '1px solid #222', borderRadius: 8,
    padding: '10px 14px', color: '#fff', fontSize: 13, width: '100%', outline: 'none',
  }

  return (
    <div style={{ paddingBottom: 40, maxWidth: 860 }}>

      {/* Header */}
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ color: '#fff', fontSize: 22, fontWeight: 700, margin: '0 0 4px' }}>Model Credentials</h1>
        <p style={{ color: '#555', fontSize: 13, margin: 0 }}>
          Login details stored here are automatically used by the Fansly scraper.
          To add a new model, go to the{' '}
          <a href="/dashboard/models" style={{ color: '#06B6D4', textDecoration: 'none' }}>Models tab</a> first.
        </p>
      </div>

      {/* Add / update form */}
      <div style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 12, padding: 24, marginBottom: 32 }}>
        <h2 style={{ color: '#fff', fontSize: 15, fontWeight: 700, margin: '0 0 18px' }}>Add / Update Credentials</h2>

        <form onSubmit={handleSubmit}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>

            <div>
              <label style={{ display: 'block', color: '#555', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 6 }}>
                Model
              </label>
              <select
                style={{ ...INPUT, cursor: 'pointer' }}
                value={form.linked_model_name}
                onChange={e => setForm(f => ({ ...f, linked_model_name: e.target.value }))}
              >
                {creatorNames.map(n => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </div>

            <div>
              <label style={{ display: 'block', color: '#555', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 6 }}>Platform</label>
              <select
                style={{ ...INPUT, cursor: 'pointer' }}
                value={form.platform}
                onChange={e => setForm(f => ({ ...f, platform: e.target.value }))}
              >
                {PLATFORMS.map(p => (
                  <option key={p} value={p}>{PLATFORM_LABELS[p]}</option>
                ))}
              </select>
            </div>

            <div>
              <label style={{ display: 'block', color: '#555', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 6 }}>Email</label>
              <input
                style={INPUT}
                type="email"
                placeholder="model@email.com"
                value={form.email}
                onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                required
              />
            </div>

            <div>
              <label style={{ display: 'block', color: '#555', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 6 }}>Password</label>
              <input
                style={INPUT}
                type="password"
                placeholder="Password"
                value={form.password}
                onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                required
              />
            </div>
          </div>

          {/* Fansly token — only for Fansly platforms */}
          {form.platform.startsWith('fansly') && (
            <div style={{ marginBottom: 12 }}>
              <label style={{ display: 'block', color: '#555', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 6 }}>
                Fansly Auth Token <span style={{ color: '#333', fontWeight: 400 }}>(optional — enables auto-sync)</span>
              </label>
              <input
                style={{ ...INPUT, fontFamily: 'monospace', fontSize: 11 }}
                placeholder="Paste token from browser DevTools"
                value={form.fansly_token}
                onChange={e => setForm(f => ({ ...f, fansly_token: e.target.value }))}
              />
              <div style={{ marginTop: 8, padding: '10px 14px', background: '#0a0a0a', border: '1px solid #1a1a1a', borderRadius: 8 }}>
                <p style={{ color: '#555', fontSize: 11, margin: '0 0 6px', fontWeight: 600 }}>How to get the token:</p>
                <ol style={{ color: '#444', fontSize: 11, margin: 0, paddingLeft: 18, lineHeight: 1.8 }}>
                  <li>Log into Fansly in Chrome as this model</li>
                  <li>Open DevTools → <strong style={{ color: '#555' }}>Network</strong> tab (F12)</li>
                  <li>Go to <strong style={{ color: '#555' }}>Earnings / Wallet</strong> page</li>
                  <li>Filter by <code style={{ color: '#06B6D4', background: '#111', padding: '1px 5px', borderRadius: 3 }}>transactions</code></li>
                  <li>Click any request → <strong style={{ color: '#555' }}>Headers</strong> → find <code style={{ color: '#06B6D4', background: '#111', padding: '1px 5px', borderRadius: 3 }}>authorization</code></li>
                  <li>Copy the value and paste it above</li>
                </ol>
              </div>
            </div>
          )}

          {error && (
            <div style={{ padding: '10px 14px', background: '#1a0a0a', border: '1px solid #3d1515', borderRadius: 8, color: '#ef4444', fontSize: 13, marginBottom: 12 }}>
              {error}
            </div>
          )}
          {success && (
            <div style={{ padding: '10px 14px', background: '#0a1a0a', border: '1px solid #153d15', borderRadius: 8, color: '#22c55e', fontSize: 13, marginBottom: 12 }}>
              Saved — scraper will pick this up on its next run.
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            style={{
              padding: '10px 24px', borderRadius: 8, border: 'none',
              background: saving ? '#1a1a1a' : '#06B6D4',
              color: saving ? '#555' : '#000',
              fontWeight: 700, fontSize: 13, cursor: saving ? 'default' : 'pointer',
            }}
          >
            {saving ? 'Saving…' : 'Save Credentials'}
          </button>
        </form>
      </div>

      {/* Existing credentials */}
      {loading ? (
        <div style={{ color: '#444', fontSize: 14 }}>Loading…</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
          {PLATFORMS.map(platform => {
            const rows = grouped[platform] ?? []
            if (!rows.length) return null
            const color = PLATFORM_COLORS[platform]
            return (
              <div key={platform}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                  <span style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', color, background: `${color}18`, padding: '3px 10px', borderRadius: 10 }}>
                    {PLATFORM_LABELS[platform]}
                  </span>
                  <span style={{ fontSize: 12, color: '#444' }}>{rows.length} model{rows.length !== 1 ? 's' : ''}</span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {rows.map(cred => (
                    <div key={cred.id} style={{
                      background: CARD, border: `1px solid ${BORDER}`, borderRadius: 10,
                      padding: '14px 18px', display: 'flex', alignItems: 'center', gap: 16,
                    }}>
                      <div style={{ width: 36, height: 36, borderRadius: '50%', background: `${color}20`, border: `1px solid ${color}40`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <span style={{ color, fontSize: 13, fontWeight: 800 }}>{(cred.model_name || '?')[0]}</span>
                      </div>

                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 2 }}>
                          <span style={{ color: '#fff', fontWeight: 700, fontSize: 14 }}>{cred.model_name}</span>
                          {cred.linked_model_name && cred.linked_model_name !== cred.model_name && (
                            <span style={{ color: '#555', fontSize: 11 }}>→ <span style={{ color: '#888' }}>{cred.linked_model_name}</span></span>
                          )}
                          {cred.platform.startsWith('fansly') && (
                            <span style={{
                              fontSize: 10, fontWeight: 600, padding: '2px 7px', borderRadius: 10,
                              background: cred.has_token ? '#052e16' : '#1a1a0a',
                              color: cred.has_token ? '#22c55e' : '#888',
                              border: `1px solid ${cred.has_token ? '#166534' : '#333'}`,
                            }}>
                              {cred.has_token ? '⚡ auto-sync' : 'no token'}
                            </span>
                          )}
                        </div>
                        <div style={{ color: '#555', fontSize: 12 }}>{cred.email}</div>
                      </div>

                      {cred.has_token && (
                        <button
                          onClick={async () => {
                            if (!tokensLoaded) await loadWithTokens()
                            setShowTokens(t => ({ ...t, [cred.id]: !t[cred.id] }))
                          }}
                          style={{ padding: '6px 12px', borderRadius: 6, border: '1px solid #222', background: 'transparent', color: '#555', fontSize: 11, cursor: 'pointer' }}
                        >
                          {showTokens[cred.id] ? 'Hide' : 'Show'} token
                        </button>
                      )}

                      {showTokens[cred.id] && cred.fansly_token && (
                        <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#22c55e', background: '#0a1a0a', padding: '4px 10px', borderRadius: 6, border: '1px solid #166534', maxWidth: 240, wordBreak: 'break-all' }}>
                          {cred.fansly_token}
                        </div>
                      )}

                      <button
                        onClick={() => {
                          setForm(f => ({ ...f, linked_model_name: cred.model_name, platform: cred.platform, email: cred.email, password: '', fansly_token: '' }))
                          window.scrollTo({ top: 0, behavior: 'smooth' })
                        }}
                        style={{ padding: '6px 12px', borderRadius: 6, border: '1px solid #222', background: 'transparent', color: '#888', fontSize: 11, cursor: 'pointer' }}
                      >
                        Edit
                      </button>

                      <button
                        onClick={() => handleDelete(cred.id)}
                        disabled={deletingId === cred.id}
                        style={{ padding: '6px 12px', borderRadius: 6, border: '1px solid #3d1515', background: 'transparent', color: '#ef4444', fontSize: 11, cursor: 'pointer' }}
                      >
                        {deletingId === cred.id ? '…' : 'Remove'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )
          })}

          {credentials.length === 0 && (
            <div style={{ color: '#444', fontSize: 14, textAlign: 'center', padding: 40 }}>
              No credentials saved yet — use the form above or manage via the{' '}
              <a href="/dashboard/models" style={{ color: '#06B6D4', textDecoration: 'none' }}>Models tab</a>.
            </div>
          )}
        </div>
      )}
    </div>
  )
}
