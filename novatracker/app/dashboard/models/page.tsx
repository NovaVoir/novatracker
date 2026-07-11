'use client'

import { useState, useEffect, useCallback } from 'react'

const BG     = '#0a0a0a'
const CARD   = '#111111'
const CARD2  = '#161616'
const BORDER = '#1e1e1e'
const MUTED  = '#555'

const PRESET_COLORS = [
  '#EF4444', '#F97316', '#EAB308', '#22C55E', '#10B981',
  '#06B6D4', '#3B82F6', '#6366F1', '#8B5CF6', '#A855F7',
  '#EC4899', '#FF3EA5', '#84CC16', '#F59E0B', '#0EA5E9',
]

const PLATFORM_META: Record<string, { label: string; color: string }> = {
  onlyfans_1st: { label: 'OnlyFans',       color: '#00AFF0' },
  onlyfans_2nd: { label: 'OnlyFans (2nd)', color: '#9333EA' },
  onlyfans_3rd: { label: 'OnlyFans (3rd)', color: '#6366F1' },
  fansly_1st:   { label: 'Fansly',         color: '#FF3EA5' },
  fansly_2nd:   { label: 'Fansly (2nd)',   color: '#F59E0B' },
  fansly_3rd:   { label: 'Fansly (3rd)',   color: '#22C55E' },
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
  has_token: boolean
  active: boolean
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
  onboarding_triggered: boolean
  accounts: Account[]
}

const EMPTY_CREATOR = {
  name: '', status: 'active', type: 'revenue_share',
  salary_amount: '' as string | number,
  salary_frequency: 'monthly', salary_day: '' as string | number,
  infloww_name: '', color: PRESET_COLORS[5], notes: '', start_date: '',
  // First account
  acct_platform: 'onlyfans_1st',
  acct_persona: '',
  acct_email: '',
  acct_password: '',
}

const EMPTY_ACCOUNT = {
  platform: 'onlyfans_1st', persona_name: '', split_percentage: '' as string | number,
  username: '', email: '', password: '', fansly_token: '', infloww_name: '',
}

function Avatar({ name, photoUrl, color, size = 44 }: { name: string; photoUrl?: string | null; color: string; size?: number }) {
  return (
    <div style={{
      width: size, height: size, borderRadius: '50%', flexShrink: 0, overflow: 'hidden',
      background: `${color}22`, border: `2px solid ${color}55`,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    }}>
      {photoUrl
        ? <img src={photoUrl} alt={name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        : <span style={{ fontSize: size * 0.38, fontWeight: 800, color }}>{name[0] ?? '?'}</span>}
    </div>
  )
}

function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <div onClick={() => onChange(!on)} style={{
      width: 34, height: 18, borderRadius: 9, background: on ? '#22C55E' : '#333',
      position: 'relative', cursor: 'pointer', transition: 'background 0.2s', flexShrink: 0,
    }}>
      <div style={{
        position: 'absolute', top: 2, left: on ? 18 : 2, width: 14, height: 14,
        borderRadius: '50%', background: '#fff', transition: 'left 0.2s',
      }} />
    </div>
  )
}

function PlatformBadge({ platform }: { platform: string }) {
  const meta = PLATFORM_META[platform]
  if (!meta) return null
  return (
    <span style={{
      fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 4,
      background: `${meta.color}18`, color: meta.color, border: `1px solid ${meta.color}40`,
      letterSpacing: 0.2, whiteSpace: 'nowrap',
    }}>{meta.label}</span>
  )
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { color: string; bg: string }> = {
    active:   { color: '#22C55E', bg: 'rgba(34,197,94,0.12)'  },
    inactive: { color: '#888',    bg: 'rgba(136,136,136,0.12)' },
    churned:  { color: '#EF4444', bg: 'rgba(239,68,68,0.12)'  },
  }
  const s = map[status] ?? map.inactive
  return (
    <span style={{
      fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 4,
      background: s.bg, color: s.color, border: `1px solid ${s.color}40`,
    }}>{status.charAt(0).toUpperCase() + status.slice(1)}</span>
  )
}

function FormInput({ label, value, onChange, type = 'text', placeholder = '' }: {
  label: string; value: string; onChange: (v: string) => void; type?: string; placeholder?: string
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <label style={{ fontSize: 11, color: MUTED, fontWeight: 600, letterSpacing: 0.5, textTransform: 'uppercase' }}>{label}</label>
      <input
        type={type} value={value} placeholder={placeholder} onChange={e => onChange(e.target.value)}
        style={{
          background: CARD2, border: `1px solid ${BORDER}`, borderRadius: 8,
          padding: '8px 12px', color: '#eee', fontSize: 13, outline: 'none', width: '100%', boxSizing: 'border-box',
        }}
      />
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
          <div
            key={c}
            onClick={() => onChange(c)}
            style={{
              width: 26, height: 26, borderRadius: '50%', background: c, cursor: 'pointer',
              border: value === c ? `3px solid #fff` : '3px solid transparent',
              boxSizing: 'border-box', flexShrink: 0,
              boxShadow: value === c ? `0 0 0 2px ${c}` : 'none',
              transition: 'transform 0.1s',
            }}
          />
        ))}
      </div>
    </div>
  )
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function ModelsPage() {
  const [creators, setCreators] = useState<Creator[]>([])
  const [loading, setLoading]   = useState(true)
  const [saving, setSaving]     = useState(false)
  const [error, setError]       = useState<string | null>(null)

  type Modal =
    | { type: 'add_creator' }
    | { type: 'edit_creator'; creator: Creator }
    | { type: 'add_account'; creator: Creator }
    | { type: 'edit_account'; creator: Creator; account: Account }
    | null

  const [modal, setModal]             = useState<Modal>(null)
  const [creatorForm, setCreatorForm] = useState({ ...EMPTY_CREATOR })
  const [accountForm, setAccountForm] = useState({ ...EMPTY_ACCOUNT })

  const load = useCallback(async () => {
    setLoading(true)
    const res  = await fetch('/api/creators')
    const json = await res.json()
    setCreators(json.creators ?? [])
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  function openAddCreator() {
    setCreatorForm({ ...EMPTY_CREATOR })
    setError(null)
    setModal({ type: 'add_creator' })
  }

  function openEditCreator(c: Creator) {
    setCreatorForm({
      name: c.name, status: c.status, type: c.type,
      salary_amount: c.salary_amount ?? '',
      salary_frequency: c.salary_frequency ?? 'monthly',
      salary_day: c.salary_day ?? '',
      infloww_name: c.infloww_name ?? '', color: c.color,
      notes: c.notes ?? '', start_date: c.start_date ?? '',
      acct_platform: 'onlyfans_1st', acct_persona: '', acct_email: '', acct_password: '',
    })
    setError(null)
    setModal({ type: 'edit_creator', creator: c })
  }

  function openAddAccount(creator: Creator) {
    const used = new Set(creator.accounts.map(a => a.platform))
    const next = ALL_PLATFORMS.find(p => !used.has(p)) ?? 'onlyfans_1st'
    setAccountForm({ ...EMPTY_ACCOUNT, platform: next, persona_name: creator.name })
    setError(null)
    setModal({ type: 'add_account', creator })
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
      infloww_name: (account as Account & { infloww_name?: string }).infloww_name ?? '',
    })
    setError(null)
    setModal({ type: 'edit_account', creator, account })
  }

  async function saveCreator() {
    if (!creatorForm.name.trim()) { setError('Name is required'); return }
    setSaving(true); setError(null)
    const isEdit = modal?.type === 'edit_creator'
    const body = {
      ...(isEdit ? { id: (modal as { type: 'edit_creator'; creator: Creator }).creator.id } : {}),
      name: creatorForm.name.trim(),
      status: creatorForm.status,
      type: creatorForm.type,
      salary_amount: creatorForm.type === 'salary' ? (Number(creatorForm.salary_amount) || null) : null,
      salary_frequency: creatorForm.type === 'salary' ? creatorForm.salary_frequency : null,
      salary_day: creatorForm.type === 'salary' && creatorForm.salary_frequency === 'monthly' ? (Number(creatorForm.salary_day) || null) : null,
      infloww_name: creatorForm.infloww_name.trim() || null,
      color: creatorForm.color,
      notes: creatorForm.notes.trim() || null,
      start_date: creatorForm.start_date || null,
    }
    const res  = await fetch('/api/creators', { method: isEdit ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const json = await res.json()
    if (json.error) { setError(json.error); setSaving(false); return }

    // If adding a creator with a first account, create the account too
    if (!isEdit && creatorForm.acct_email.trim()) {
      const creatorId = json.creator?.id
      if (creatorId) {
        await fetch('/api/accounts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            creator_id: creatorId,
            platform: creatorForm.acct_platform,
            persona_name: creatorForm.acct_persona.trim() || creatorForm.name.trim() || null,
            email: creatorForm.acct_email.trim(),
            password: creatorForm.acct_password || null,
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
          ...(accountForm.password    ? { password:     accountForm.password    } : {}),
          ...(accountForm.fansly_token ? { fansly_token: accountForm.fansly_token } : {}),
        }
      : {
          creator_id: creator.id,
          platform: accountForm.platform,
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
    if (json.error) { setError(json.error); setSaving(false); return }
    setModal(null); setSaving(false); load()
  }

  async function toggleAccount(account: Account, active: boolean) {
    await fetch('/api/accounts', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: account.id, active }) })
    load()
  }

  async function deleteAccount(accountId: string) {
    if (!confirm('Remove this account slot?')) return
    await fetch(`/api/accounts?id=${accountId}`, { method: 'DELETE' })
    load()
  }

  const cf = creatorForm
  const af = accountForm
  const isFanslyAcct = af.platform.startsWith('fansly')
  const isFanslyNew  = cf.acct_platform.startsWith('fansly')

  return (
    <div style={{ minHeight: '100vh', background: BG, padding: '32px 24px', fontFamily: 'system-ui, sans-serif' }}>
      <div style={{ maxWidth: 900, margin: '0 auto' }}>

        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 32 }}>
          <div>
            <h1 style={{ color: '#eee', fontSize: 24, fontWeight: 800, margin: 0 }}>Models</h1>
            <p style={{ color: MUTED, fontSize: 13, margin: '4px 0 0' }}>
              {creators.length} creator{creators.length !== 1 ? 's' : ''} · {creators.reduce((s, c) => s + c.accounts.filter(a => a.active).length, 0)} active accounts
            </p>
          </div>
          <button onClick={openAddCreator} style={{
            padding: '9px 18px', borderRadius: 8, border: 'none',
            background: '#FF6B00', color: '#fff', fontWeight: 700, fontSize: 13, cursor: 'pointer',
          }}>+ Add Model</button>
        </div>

        {loading && <p style={{ color: MUTED, textAlign: 'center', padding: 60 }}>Loading…</p>}

        {/* Creator list */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {creators.map(creator => {
            const used      = new Set(creator.accounts.map(a => a.platform))
            const canAdd    = creator.accounts.length < 6
            const ordered   = [...creator.accounts].sort((a, b) => a.platform.localeCompare(b.platform))
            const available = ALL_PLATFORMS.filter(p => !used.has(p))

            return (
              <div key={creator.id} style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 14, overflow: 'hidden' }}>

                {/* Creator header */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '16px 20px', borderBottom: ordered.length ? `1px solid ${BORDER}` : 'none' }}>
                  <div style={{ width: 4, height: 44, borderRadius: 2, background: creator.color, flexShrink: 0 }} />
                  <Avatar name={creator.name} photoUrl={creator.photo_url} color={creator.color} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span style={{ color: '#eee', fontWeight: 700, fontSize: 16 }}>{creator.name}</span>
                      <StatusBadge status={creator.status} />
                      <span style={{
                        fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 4,
                        background: creator.type === 'salary' ? 'rgba(249,115,22,0.12)' : 'rgba(168,85,247,0.12)',
                        color: creator.type === 'salary' ? '#F97316' : '#A855F7',
                        border: `1px solid ${creator.type === 'salary' ? '#F9731640' : '#A855F740'}`,
                      }}>
                        {creator.type === 'salary'
                          ? `Salary $${creator.salary_amount?.toLocaleString() ?? '—'}${creator.salary_frequency === 'weekly' ? '/wk' : '/mo'}`
                          : 'Revenue Share'}
                      </span>
                    </div>
                    {/* Infloww sync tag */}
                    {creator.infloww_name && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 4 }}>
                        <span style={{ fontSize: 10, color: '#22C55E', fontWeight: 700 }}>⟳</span>
                        <span style={{ fontSize: 11, color: '#3a6b3a' }}>Synced account:</span>
                        <span style={{ fontSize: 11, color: '#22C55E', fontWeight: 600 }}>{creator.infloww_name}</span>
                      </div>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                    {canAdd && (
                      <button onClick={() => openAddAccount(creator)} style={{
                        padding: '5px 10px', borderRadius: 6, border: `1px solid ${BORDER}`,
                        background: 'transparent', color: '#555', fontSize: 11, cursor: 'pointer',
                      }}>+ Account</button>
                    )}
                    <button onClick={() => openEditCreator(creator)} style={{
                      padding: '5px 10px', borderRadius: 6, border: `1px solid ${BORDER}`,
                      background: 'transparent', color: '#555', fontSize: 11, cursor: 'pointer',
                    }}>Edit</button>
                  </div>
                </div>

                {/* Account slots */}
                {ordered.length > 0 && (
                  <div style={{ padding: '12px 20px 14px', display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {ordered.map(account => {
                      const meta = PLATFORM_META[account.platform]
                      return (
                        <div key={account.id} style={{
                          display: 'flex', alignItems: 'center', gap: 10,
                          padding: '10px 14px', background: CARD2, borderRadius: 8,
                          border: `1px solid ${account.active ? BORDER : '#111'}`,
                          opacity: account.active ? 1 : 0.5,
                        }}>
                          <Toggle on={account.active} onChange={v => toggleAccount(account, v)} />
                          <PlatformBadge platform={account.platform} />
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ color: account.active ? '#ccc' : '#555', fontSize: 13, fontWeight: 600 }}>
                              {account.persona_name ?? creator.name}
                            </div>
                            {account.email && (
                              <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
                                <span style={{ fontSize: 10, color: meta?.color ?? '#555', fontWeight: 700 }}>↳</span>
                                <span style={{ fontSize: 11, color: '#444' }}>{account.email}</span>
                              </div>
                            )}
                          </div>
                          {account.username && <span style={{ fontSize: 11, color: '#444' }}>@{account.username}</span>}
                          {account.platform.startsWith('fansly') && (
                            <span style={{
                              fontSize: 10, padding: '2px 6px', borderRadius: 4,
                              background: account.has_token ? 'rgba(34,197,94,0.12)' : 'rgba(85,85,85,0.12)',
                              color: account.has_token ? '#22C55E' : '#444',
                              border: `1px solid ${account.has_token ? '#22C55E40' : '#2a2a2a'}`,
                            }}>{account.has_token ? '⚡ Token' : 'No token'}</span>
                          )}
                          {account.split_percentage != null && (
                            <span style={{ fontSize: 11, color: meta?.color ?? '#888' }}>
                              {Math.round(account.split_percentage * 100)}%
                            </span>
                          )}
                          <button onClick={() => openEditAccount(creator, account)} style={{
                            padding: '3px 8px', borderRadius: 5, border: `1px solid ${BORDER}`,
                            background: 'transparent', color: '#444', fontSize: 10, cursor: 'pointer',
                          }}>Edit</button>
                          <button onClick={() => deleteAccount(account.id)} style={{
                            padding: '3px 8px', borderRadius: 5, border: '1px solid #2a1010',
                            background: 'transparent', color: '#6b2020', fontSize: 10, cursor: 'pointer',
                          }}>✕</button>
                        </div>
                      )
                    })}

                    {/* Available slot hints */}
                    {available.length > 0 && (
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
                        {available.map(p => {
                          const meta = PLATFORM_META[p]
                          return (
                            <button key={p} onClick={() => {
                              setAccountForm({ ...EMPTY_ACCOUNT, platform: p, persona_name: creator.name })
                              setError(null)
                              setModal({ type: 'add_account', creator })
                            }} style={{
                              padding: '3px 10px', borderRadius: 6, fontSize: 10,
                              border: `1px dashed ${meta.color}40`, background: 'transparent',
                              color: `${meta.color}70`, cursor: 'pointer',
                            }}>+ {meta.label}</button>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* ── Modal ────────────────────────────────────────────────────────── */}
      {modal && (
        <div onClick={() => setModal(null)} style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 20,
        }}>
          <div onClick={e => e.stopPropagation()} style={{
            background: '#131313', border: '1px solid #252525', borderRadius: 16,
            padding: 28, width: '100%', maxWidth: 500, maxHeight: '90vh', overflowY: 'auto',
          }}>

            {/* ── Creator form (add / edit) ── */}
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
                        <FormInput label="Payment Day (day of month)" value={String(cf.salary_day)} onChange={v => setCreatorForm(f => ({ ...f, salary_day: v }))} type="number" placeholder="e.g. 15" />
                      )}
                    </>
                  )}
                  <FormInput label="Infloww Name (for syncing revenue CSV)" value={cf.infloww_name} onChange={v => setCreatorForm(f => ({ ...f, infloww_name: v }))} placeholder="Exact name as it appears in Infloww" />
                  <ColorPicker value={cf.color} onChange={v => setCreatorForm(f => ({ ...f, color: v }))} />
                  <FormInput label="Notes" value={cf.notes} onChange={v => setCreatorForm(f => ({ ...f, notes: v }))} />
                  <FormInput label="Start Date" value={cf.start_date} onChange={v => setCreatorForm(f => ({ ...f, start_date: v }))} type="date" />
                </div>

                {/* First account section — only on add */}
                {modal.type === 'add_creator' && (
                  <>
                    <div style={{ borderTop: `1px solid ${BORDER}`, margin: '22px 0 18px' }} />
                    <p style={{ color: '#444', fontSize: 12, margin: '0 0 14px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                      First Account <span style={{ color: '#333', fontWeight: 400, textTransform: 'none', letterSpacing: 0 }}>(optional — add more after saving)</span>
                    </p>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                      <FormSelect label="Platform" value={cf.acct_platform} onChange={v => setCreatorForm(f => ({ ...f, acct_platform: v }))} options={
                        ALL_PLATFORMS.map(p => ({ value: p, label: PLATFORM_META[p]?.label ?? p }))
                      } />
                      <FormInput label="Account Name / Persona" value={cf.acct_persona} onChange={v => setCreatorForm(f => ({ ...f, acct_persona: v }))} placeholder={cf.name || 'Display name on this account'} />
                      <FormInput label="Login Email" value={cf.acct_email} onChange={v => setCreatorForm(f => ({ ...f, acct_email: v }))} type="email" placeholder="login@example.com" />
                      <FormInput label="Password" value={cf.acct_password} onChange={v => setCreatorForm(f => ({ ...f, acct_password: v }))} type="password" />
                      {isFanslyNew && (
                        <p style={{ fontSize: 11, color: '#444', margin: 0 }}>
                          Fansly token can be added later by editing the account slot.
                        </p>
                      )}
                    </div>
                  </>
                )}
              </>
            )}

            {/* ── Account form (add / edit) ── */}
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
                    : 'Select which platform slot this account belongs to'}
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {modal.type === 'add_account' ? (
                    <FormSelect label="Platform Slot" value={af.platform} onChange={v => setAccountForm(f => ({ ...f, platform: v }))} options={
                      ALL_PLATFORMS
                        .filter(p => !(modal as { creator: Creator }).creator.accounts.find(a => a.platform === p))
                        .map(p => ({ value: p, label: PLATFORM_META[p]?.label ?? p }))
                    } />
                  ) : (
                    <div style={{ padding: '8px 12px', background: CARD2, borderRadius: 8, border: `1px solid ${BORDER}` }}>
                      <PlatformBadge platform={(modal as { account: Account }).account.platform} />
                    </div>
                  )}
                  <FormInput label="Account Name / Persona" value={af.persona_name} onChange={v => setAccountForm(f => ({ ...f, persona_name: v }))}
                    placeholder={modal.type === 'add_account' ? (modal as { creator: Creator }).creator.name : ''} />
                  <FormInput label="Username" value={af.username} onChange={v => setAccountForm(f => ({ ...f, username: v }))} placeholder="@username" />
                  <FormInput label="Login Email" value={af.email} onChange={v => setAccountForm(f => ({ ...f, email: v }))} type="email" placeholder="login@example.com" />
                  <FormInput label="Password" value={af.password} onChange={v => setAccountForm(f => ({ ...f, password: v }))} type="password"
                    placeholder={modal.type === 'edit_account' ? '(leave blank to keep existing)' : ''} />
                  {isFanslyAcct && (
                    <FormInput label="Fansly Token (optional)" value={af.fansly_token} onChange={v => setAccountForm(f => ({ ...f, fansly_token: v }))}
                      placeholder={modal.type === 'edit_account' ? '(leave blank to keep existing)' : 'Paste from browser DevTools'} />
                  )}
                  <FormInput
                    label="Infloww Name (if tracked separately in Infloww)"
                    value={af.infloww_name}
                    onChange={v => setAccountForm(f => ({ ...f, infloww_name: v }))}
                    placeholder="e.g. Arianabirch"
                  />
                  <FormInput
                    label="Revenue Split (e.g. 0.50 = 50%)"
                    value={String(af.split_percentage)}
                    onChange={v => setAccountForm(f => ({ ...f, split_percentage: v }))}
                    type="number"
                    placeholder="Leave blank for salary models"
                  />
                </div>
              </>
            )}

            {error && <p style={{ color: '#ef4444', fontSize: 12, marginTop: 14, marginBottom: 0 }}>{error}</p>}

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
                  background: '#FF6B00', color: '#fff', fontWeight: 700, fontSize: 13,
                  cursor: saving ? 'not-allowed' : 'pointer', opacity: saving ? 0.6 : 1,
                }}
              >{saving ? 'Saving…' : 'Save'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
