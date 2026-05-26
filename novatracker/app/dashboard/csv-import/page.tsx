'use client'

import { useState, useRef, useCallback } from 'react'


interface ParsedRow {
  date: string
  model_name: string
  platform: string
  subscription_gross: number
  tips_gross: number
  message_gross: number
  posts_gross: number
  refund_gross: number
  total_earnings_gross: number
  new_fans: number
  active_fans: number
}

interface ParseResult {
  rows: ParsedRow[]
  total: number
  models: string[]
  dateRange: string
  unmatched: string[]
  format?: string
  needsModel?: boolean
}

const ALL_MODELS = ['Sabrina', 'Olivia', 'Yasmin', 'Rosa', 'Emily', 'Lily', 'Mia', 'Julia', 'Luna']

// ── Revenue Card ──────────────────────────────────────────────────────────────

function RevenueCard({ platform, title, description, requiresModel }: {
  platform: 'onlyfans_main' | 'onlyfans_2nd'
  title: string
  description: string
  requiresModel?: boolean
}) {
  const [dragging, setDragging] = useState(false)
  const [parseResult, setParseResult] = useState<ParseResult | null>(null)
  const [parseError, setParseError] = useState<string | null>(null)
  const [importing, setImporting] = useState(false)
  const [importSuccess, setImportSuccess] = useState<string | null>(null)
  const [selectedModel, setSelectedModel] = useState<string>('')
  const fileRef = useRef<HTMLInputElement>(null)

  async function handleFile(file: File) {
    setParseResult(null)
    setParseError(null)
    setImportSuccess(null)
    const fd = new FormData()
    fd.append('file', file)
    fd.append('platform', platform)
    if (selectedModel) fd.append('model', selectedModel)
    const res = await fetch('/api/csv-import/parse', { method: 'POST', body: fd })
    const json = await res.json()
    if (!res.ok) {
      if (json.needsModel) {
        setParseError('Please select a model above before uploading this file.')
      } else {
        setParseError(json.error ?? 'Parse failed')
      }
      return
    }
    setParseResult(json as ParseResult)
  }

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) handleFile(file)
  }, [platform])

  async function confirmImport() {
    if (!parseResult) return
    setImporting(true)
    const res = await fetch('/api/csv-import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'revenue', rows: parseResult.rows }),
    })
    const json = await res.json()
    setImporting(false)
    if (!res.ok || json.errors?.length) {
      setParseError(json.errors?.[0] ?? json.error ?? 'Import failed')
      return
    }
    const modelsList = (json.models as string[]).join(', ')
    setImportSuccess(`Import complete — ${json.imported} rows imported${modelsList ? ` for ${modelsList}` : ''}. Revenue Dashboard is now updated.`)
    setParseResult(null)
  }

  const preview = parseResult?.rows.slice(0, 15) ?? []

  const cardStyle: React.CSSProperties = {
    background: '#111111', border: '1px solid #222', borderRadius: 12, padding: 28, marginBottom: 20,
  }
  const dropStyle: React.CSSProperties = {
    border: `2px dashed ${dragging ? '#FF6B00' : '#333'}`,
    borderRadius: 12, padding: '40px 20px', textAlign: 'center', cursor: 'pointer',
    background: dragging ? 'rgba(255,107,0,0.05)' : 'transparent', transition: 'all 0.15s',
  }

  return (
    <div style={cardStyle}>
      <h2 style={{ color: '#fff', fontSize: 15, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, margin: '0 0 6px' }}>{title}</h2>
      <p style={{ color: '#888', fontSize: 13, margin: '0 0 20px' }}>{description}</p>

      {requiresModel && !parseResult && !importSuccess && (
        <div style={{ marginBottom: 20 }}>
          <label style={{ color: '#aaa', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.5, display: 'block', marginBottom: 8 }}>
            Model for this account <span style={{ color: '#EF4444' }}>*</span>
          </label>
          <select
            value={selectedModel}
            onChange={e => { setSelectedModel(e.target.value); setParseError(null) }}
            style={{
              background: '#1a1a1a', border: `1px solid ${selectedModel ? '#FF6B00' : '#333'}`,
              borderRadius: 8, color: selectedModel ? '#fff' : '#666',
              padding: '10px 14px', fontSize: 14, width: '100%', maxWidth: 280, cursor: 'pointer', outline: 'none',
            }}
          >
            <option value="">— Select model —</option>
            {ALL_MODELS.map(m => <option key={m} value={m}>{m}</option>)}
          </select>
          {!selectedModel && (
            <p style={{ color: '#666', fontSize: 12, margin: '6px 0 0' }}>Select a model before uploading the OnlyFans earnings export.</p>
          )}
        </div>
      )}

      {importSuccess && (
        <div style={{ background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.3)', borderRadius: 8, padding: '12px 16px', marginBottom: 16 }}>
          <p style={{ color: '#22C55E', fontSize: 13, margin: 0 }}>✓ {importSuccess}</p>
        </div>
      )}

      {parseError && (
        <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 8, padding: '12px 16px', marginBottom: 16 }}>
          <p style={{ color: '#EF4444', fontSize: 13, margin: 0 }}>{parseError}</p>
        </div>
      )}

      {!parseResult && !importSuccess && (
        <div
          style={{ ...dropStyle, opacity: requiresModel && !selectedModel ? 0.4 : 1, pointerEvents: requiresModel && !selectedModel ? 'none' : 'auto' }}
          onDragOver={e => { e.preventDefault(); setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          onClick={() => fileRef.current?.click()}
        >
          <p style={{ color: '#888', margin: 0, fontSize: 14 }}>Drag & drop or <span style={{ color: '#FF6B00' }}>browse</span></p>
          <p style={{ color: '#555', margin: '8px 0 0', fontSize: 12 }}>.xlsx, .xls, .csv accepted</p>
          <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" style={{ display: 'none' }}
            onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f) }} />
        </div>
      )}

      {parseResult && (
        <div>
          <div style={{ background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.3)', borderRadius: 8, padding: '10px 14px', marginBottom: 16 }}>
            <p style={{ color: '#22C55E', fontSize: 13, margin: 0 }}>
              {parseResult.format === 'of_earnings'
                ? `✓ OnlyFans Earnings Export detected — transactions aggregated into ${parseResult.total} daily totals for ${parseResult.models[0] ?? selectedModel}.`
                : '✓ Infloww format detected — all models will be imported automatically.'}
            </p>
          </div>

          {parseResult.unmatched.length > 0 && (
            <div style={{ background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.3)', borderRadius: 8, padding: '10px 14px', marginBottom: 16 }}>
              <p style={{ color: '#F59E0B', fontSize: 13, margin: 0 }}>
                These creators were not matched to a model and will be skipped: <strong>{parseResult.unmatched.join(', ')}</strong>
              </p>
            </div>
          )}

          <div style={{ overflowX: 'auto', border: '1px solid #222', borderRadius: 8, marginBottom: 12 }}>
            <table style={{ borderCollapse: 'collapse', width: '100%', fontSize: 12 }}>
              <thead>
                <tr style={{ background: '#1a1a1a' }}>
                  {['Date', 'Model', 'Subscriptions', 'Tips', 'Messages', 'Total Earnings', 'New Fans'].map(h => (
                    <th key={h} style={{ padding: '8px 12px', color: '#888', textAlign: 'left', borderBottom: '1px solid #222', whiteSpace: 'nowrap' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {preview.map((row, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid #1a1a1a' }}>
                    <td style={{ padding: '7px 12px', color: '#ccc', fontFamily: 'monospace' }}>{row.date}</td>
                    <td style={{ padding: '7px 12px', color: '#fff' }}>{row.model_name}</td>
                    <td style={{ padding: '7px 12px', color: '#ccc', fontFamily: 'monospace' }}>${row.subscription_gross.toFixed(2)}</td>
                    <td style={{ padding: '7px 12px', color: '#ccc', fontFamily: 'monospace' }}>${row.tips_gross.toFixed(2)}</td>
                    <td style={{ padding: '7px 12px', color: '#ccc', fontFamily: 'monospace' }}>${row.message_gross.toFixed(2)}</td>
                    <td style={{ padding: '7px 12px', color: '#FF6B00', fontFamily: 'monospace', fontWeight: 700 }}>${row.total_earnings_gross.toFixed(2)}</td>
                    <td style={{ padding: '7px 12px', color: '#ccc', fontFamily: 'monospace' }}>{row.new_fans}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p style={{ color: '#555', fontSize: 12, marginBottom: 16 }}>
            {parseResult.total} rows parsed across {parseResult.models.length} models — {parseResult.dateRange}
            {parseResult.total > 15 ? ` (showing first 15)` : ''}
          </p>

          <div style={{ display: 'flex', gap: 12 }}>
            <button onClick={confirmImport} disabled={importing} style={{
              background: importing ? '#555' : '#FF6B00', color: '#fff', border: 'none', borderRadius: 8,
              padding: '10px 24px', fontSize: 14, fontWeight: 700, cursor: importing ? 'not-allowed' : 'pointer',
              textTransform: 'uppercase', letterSpacing: 0.5,
            }}>
              {importing ? 'Importing…' : 'Confirm Import'}
            </button>
            <button onClick={() => { setParseResult(null); setParseError(null) }} style={{
              background: 'transparent', color: '#888', border: '1px solid #333', borderRadius: 8,
              padding: '10px 16px', fontSize: 13, cursor: 'pointer',
            }}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  )
}

// ── Tracking Card ─────────────────────────────────────────────────────────────

interface ParsedTrackingRow {
  tracking_link: string
  subs_received: number
  amount_spent: number
  start_date: string
  _detected_model: string | null
}

function TrackingCard() {
  const [dragging, setDragging] = useState(false)
  const [rows, setRows] = useState<ParsedTrackingRow[]>([])
  const [parseError, setParseError] = useState<string | null>(null)
  const [importing, setImporting] = useState(false)
  const [importSuccess, setImportSuccess] = useState<string | null>(null)
  const [formatLabel, setFormatLabel] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  async function handleFile(file: File) {
    setParseError(null); setImportSuccess(null); setRows([])
    const fd = new FormData()
    fd.append('file', file)
    const res = await fetch('/api/csv-import/parse-tracking', { method: 'POST', body: fd })
    const json = await res.json()
    if (!res.ok) { setParseError(json.error ?? 'Parse failed'); return }
    setRows(json.rows as ParsedTrackingRow[])
    setFormatLabel(json.format === 'infloww' ? 'Infloww tracking export detected' : 'Standard CSV detected')
  }

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault(); setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) handleFile(file)
  }, [])

  async function confirmImport() {
    if (!rows.length) return
    setImporting(true)
    const res = await fetch('/api/csv-import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'tracking', rows }),
    })
    const json = await res.json()
    setImporting(false)
    if (!res.ok || json.errors?.length) { setParseError(json.errors?.[0] ?? json.error ?? 'Import failed'); return }
    setImportSuccess(`${json.imported} links saved to Tracking Links — go there to assign them to Paid GGs, GG Swaps, or Paid Ads.`)
    setRows([])
  }

  const cardStyle: React.CSSProperties = {
    background: '#111111', border: '1px solid #222', borderRadius: 12, padding: 28, marginBottom: 20,
  }
  const dropStyle: React.CSSProperties = {
    border: `2px dashed ${dragging ? '#FF6B00' : '#333'}`,
    borderRadius: 12, padding: '40px 20px', textAlign: 'center', cursor: 'pointer',
    background: dragging ? 'rgba(255,107,0,0.05)' : 'transparent', transition: 'all 0.15s',
  }

  return (
    <div style={cardStyle}>
      <h2 style={{ color: '#fff', fontSize: 15, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, margin: '0 0 6px' }}>TRACKING LINKS</h2>
      <p style={{ color: '#888', fontSize: 13, margin: '0 0 20px' }}>
        Upload your Infloww tracking links export (.xlsx) or a standard CSV. All links are saved to the Tracking Links tab where you can manually assign each one to Paid GGs, GG Swaps, or Paid Ads.
      </p>

      {importSuccess && (
        <div style={{ background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.3)', borderRadius: 8, padding: '12px 16px', marginBottom: 16 }}>
          <p style={{ color: '#22C55E', fontSize: 13, margin: '0 0 8px' }}>✓ {importSuccess}</p>
          <a href="/dashboard/tracking-links" style={{ color: '#FF6B00', fontSize: 13, fontWeight: 600 }}>Go to Tracking Links →</a>
        </div>
      )}
      {parseError && (
        <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 8, padding: '12px 16px', marginBottom: 16 }}>
          <p style={{ color: '#EF4444', fontSize: 13, margin: 0 }}>{parseError}</p>
        </div>
      )}

      {!rows.length && !importSuccess && (
        <div style={dropStyle}
          onDragOver={e => { e.preventDefault(); setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          onClick={() => fileRef.current?.click()}
        >
          <p style={{ color: '#888', margin: 0, fontSize: 14 }}>Drag & drop or <span style={{ color: '#FF6B00' }}>browse</span></p>
          <p style={{ color: '#555', margin: '8px 0 0', fontSize: 12 }}>.xlsx, .xls, .csv accepted</p>
          <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" style={{ display: 'none' }}
            onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f) }} />
        </div>
      )}

      {rows.length > 0 && (
        <div>
          {formatLabel && (
            <div style={{ background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.3)', borderRadius: 8, padding: '10px 14px', marginBottom: 16 }}>
              <p style={{ color: '#22C55E', fontSize: 13, margin: 0 }}>✓ {formatLabel} — {rows.length} links ready to import</p>
            </div>
          )}

          <div style={{ overflowX: 'auto', border: '1px solid #222', borderRadius: 8, marginBottom: 16 }}>
            <table style={{ borderCollapse: 'collapse', width: '100%', fontSize: 12 }}>
              <thead>
                <tr style={{ background: '#1a1a1a' }}>
                  {['Tracking Link', 'Model', 'Subs', 'Amount Spent', 'Start Date'].map(h => (
                    <th key={h} style={{ padding: '8px 12px', color: '#888', textAlign: 'left', borderBottom: '1px solid #222', whiteSpace: 'nowrap' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 8).map((row, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid #1a1a1a' }}>
                    <td style={{ padding: '7px 12px', color: '#888', fontFamily: 'monospace', maxWidth: 300, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{row.tracking_link}</td>
                    <td style={{ padding: '7px 12px', color: row._detected_model ? '#fff' : '#555' }}>{row._detected_model ?? '—'}</td>
                    <td style={{ padding: '7px 12px', color: '#ccc', fontFamily: 'monospace' }}>{row.subs_received}</td>
                    <td style={{ padding: '7px 12px', color: '#ccc', fontFamily: 'monospace' }}>{row.amount_spent ? `$${Number(row.amount_spent).toFixed(2)}` : '—'}</td>
                    <td style={{ padding: '7px 12px', color: '#666' }}>{row.start_date ? String(row.start_date).slice(0, 10) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length > 8 && <p style={{ color: '#555', fontSize: 12, marginBottom: 16 }}>…and {rows.length - 8} more rows</p>}

          <div style={{ display: 'flex', gap: 12 }}>
            <button onClick={confirmImport} disabled={importing} style={{
              background: importing ? '#555' : '#FF6B00',
              color: '#fff', border: 'none', borderRadius: 8, padding: '10px 24px',
              fontSize: 14, fontWeight: 700, cursor: importing ? 'not-allowed' : 'pointer',
              textTransform: 'uppercase', letterSpacing: 0.5,
            }}>
              {importing ? 'Importing…' : `Import All ${rows.length} Links`}
            </button>
            <button onClick={() => { setRows([]); setParseError(null); setFormatLabel(null) }} style={{
              background: 'transparent', color: '#888', border: '1px solid #333', borderRadius: 8,
              padding: '10px 16px', fontSize: 13, cursor: 'pointer',
            }}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  )
}

// ── Console Script Tutorial ───────────────────────────────────────────────────

// Single source of truth — used for both display and clipboard copy.
// \${ prevents template interpolation, producing the literal text ${…} in the output.
// \\n produces the literal two chars \n (needed inside the JS string literals in the script).
const OF_SCRIPT = `const rows = document.querySelectorAll('table.m-earnings tbody tr');
let csvContent = "Date,Gross Amount,Fee,Net,Description,Status\\n";

rows.forEach(row => {
  const date  = row.querySelector('.b-table__date')?.innerText.trim()   || "";
  const gross = row.querySelector('.b-table__amount')?.innerText.trim() || "";
  const fee   = row.querySelector('.b-table__fee')?.innerText.trim()    || "";
  const net   = row.querySelector('.b-table__net')?.innerText.trim()    || "";
  const desc  = row.querySelector('.b-table__desc')?.innerText.trim()   || "";
  const cleanDesc = desc.replace(/\\n/g, " ").replace(/"/g, '""');
  const cleanDate = date.replace(/\\n/g, " ");
  csvContent += \`"\${cleanDate}","\${gross}","\${fee}","\${net}","\${cleanDesc}",""\n\`;
});

const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
const url  = URL.createObjectURL(blob);
const link = document.createElement("a");
link.setAttribute("href", url);
link.setAttribute("download", "Earnings_Export.csv");
link.style.visibility = 'hidden';
document.body.appendChild(link);
link.click();
document.body.removeChild(link);
console.log("Export complete! Check your downloads.");`

function OFEarningsTutorial() {
  const [copied, setCopied] = useState(false)

  function copyCode() {
    navigator.clipboard.writeText(OF_SCRIPT).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }

  const steps: { label: string; body: React.ReactNode }[] = [
    {
      label: 'Log in & navigate',
      body: <span>Log into OnlyFans on your computer. Go to <strong style={{ color: '#fff' }}>Statements → Earnings</strong> tab.</span>,
    },
    {
      label: 'Scroll to load all transactions',
      body: <span>Scroll all the way to the <strong style={{ color: '#fff' }}>bottom</strong> of the Earnings page so every transaction loads. <span style={{ color: '#666', fontSize: 12 }}>(OnlyFans loads them in batches as you scroll.)</span></span>,
    },
    {
      label: 'Open your browser console',
      body: (
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <span style={{ fontSize: 16 }}>🍎</span>
            <span style={{ color: '#aaa', fontSize: 13 }}>Mac</span>
            <kbd style={{
              background: '#1e1e1e', border: '1px solid #3a3a3a', borderRadius: 6,
              padding: '3px 10px', fontFamily: 'monospace', fontSize: 12, color: '#ddd',
              boxShadow: '0 1px 0 #000',
            }}>⌥ Option + ⌘ Cmd + J</kbd>
          </div>
          <p style={{ color: '#888', fontSize: 13, margin: 0 }}>
            Hit <strong style={{ color: '#FF6B00' }}>Copy code</strong> above, paste it into the console, press <kbd style={{ background: '#1e1e1e', border: '1px solid #333', borderRadius: 4, padding: '1px 7px', fontFamily: 'monospace', fontSize: 11 }}>Enter</kbd>. Your CSV downloads instantly.
          </p>
        </div>
      ),
    },
  ]

  return (
    <div style={{ background: '#111', border: '1px solid #222', borderRadius: 12, padding: 24, marginBottom: 28 }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 16, gap: 12 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
            <h2 style={{ color: '#fff', fontSize: 15, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, margin: 0 }}>
              OnlyFans Earnings Export
            </h2>
            <span style={{
              background: 'rgba(255,107,0,0.15)', border: '1px solid rgba(255,107,0,0.35)',
              color: '#FF6B00', borderRadius: 999, padding: '1px 9px', fontSize: 10, fontWeight: 700, letterSpacing: 0.5,
            }}>
              SCRIPT
            </span>
          </div>
          <p style={{ color: '#555', fontSize: 13, margin: 0 }}>Paste into browser console</p>
        </div>
      </div>

      {/* Code block */}
      <div style={{ position: 'relative', marginBottom: 24 }}>
        <pre style={{
          background: '#0d0d0d', border: '1px solid #2a2a2a', borderRadius: 10,
          padding: '18px 18px 18px 18px', margin: 0,
          fontFamily: "'Menlo', 'Monaco', 'Consolas', monospace", fontSize: 12,
          lineHeight: 1.7, color: '#a8b4c4', overflowX: 'auto',
          whiteSpace: 'pre',
        }}>
          {OF_SCRIPT}
        </pre>
        <button
          onClick={copyCode}
          style={{
            position: 'absolute', top: 10, right: 10,
            background: copied ? 'rgba(34,197,94,0.15)' : 'rgba(255,107,0,0.12)',
            border: `1px solid ${copied ? 'rgba(34,197,94,0.4)' : 'rgba(255,107,0,0.35)'}`,
            borderRadius: 7, color: copied ? '#22C55E' : '#FF6B00',
            padding: '5px 12px', fontSize: 11, fontWeight: 700, cursor: 'pointer',
            display: 'flex', alignItems: 'center', gap: 5, transition: 'all 0.15s',
            letterSpacing: 0.3,
          }}
        >
          {copied ? (
            <>
              <svg width="11" height="11" viewBox="0 0 12 12" fill="none"><path d="M2 6.5l3 3 5-5" stroke="#22C55E" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
              Copied!
            </>
          ) : (
            <>
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
              </svg>
              Copy code
            </>
          )}
        </button>
      </div>

      {/* How to use it */}
      <div>
        <p style={{ color: '#888', fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, margin: '0 0 14px' }}>
          How to use it
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
          {steps.map((step, i) => (
            <div key={i} style={{ display: 'flex', gap: 16, paddingBottom: i < steps.length - 1 ? 18 : 0 }}>
              {/* Step number + connector line */}
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flexShrink: 0 }}>
                <div style={{
                  width: 26, height: 26, borderRadius: '50%',
                  background: 'rgba(255,107,0,0.15)', border: '1px solid rgba(255,107,0,0.35)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: '#FF6B00', fontSize: 11, fontWeight: 800, flexShrink: 0,
                }}>
                  {i + 1}
                </div>
                {i < steps.length - 1 && (
                  <div style={{ width: 1, flex: 1, background: '#222', marginTop: 6 }} />
                )}
              </div>
              {/* Content */}
              <div style={{ paddingTop: 4 }}>
                <p style={{ color: '#ccc', fontSize: 13, fontWeight: 600, margin: '0 0 5px' }}>{step.label}</p>
                <div style={{ color: '#888', fontSize: 13 }}>{step.body}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ── Fansly Terminal Tutorial ──────────────────────────────────────────────────

const FANSLY_COMMAND = 'cd ~/Desktop/fansly-playwright && node scraper.js'

function FanslyTerminalTutorial() {
  const [copied, setCopied] = useState(false)

  function copyCommand() {
    navigator.clipboard.writeText(FANSLY_COMMAND).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }

  const steps: { label: string; body: React.ReactNode }[] = [
    {
      label: 'Open terminal',
      body: <span>Open the <strong style={{ color: '#fff' }}>fansly-playwright</strong> terminal on your Mac.</span>,
    },
    {
      label: 'Run the command',
      body: (
        <span>
          Hit <strong style={{ color: '#34D399' }}>Copy command</strong> above, paste it into the terminal, press{' '}
          <kbd style={{ background: '#1e1e1e', border: '1px solid #333', borderRadius: 4, padding: '1px 7px', fontFamily: 'monospace', fontSize: 11 }}>Enter</kbd>.
        </span>
      ),
    },
    {
      label: 'Done — data uploads automatically',
      body: <span>The scraper logs into each Fansly account, pulls the latest earnings, and uploads directly to the NovaTracker dashboard. No CSV needed.</span>,
    },
  ]

  return (
    <div style={{ background: '#111', border: '1px solid #222', borderRadius: 12, padding: 24, marginBottom: 28 }}>
      {/* Header */}
      <div style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
          <h2 style={{ color: '#fff', fontSize: 15, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, margin: 0 }}>
            Fansly Data Scraper
          </h2>
          <span style={{
            background: 'rgba(52,211,153,0.12)', border: '1px solid rgba(52,211,153,0.35)',
            color: '#34D399', borderRadius: 999, padding: '1px 9px', fontSize: 10, fontWeight: 700, letterSpacing: 0.5,
          }}>
            TERMINAL
          </span>
        </div>
        <p style={{ color: '#555', fontSize: 13, margin: 0 }}>Run in terminal — uploads directly to dashboard</p>
      </div>

      {/* Command block */}
      <div style={{ position: 'relative', marginBottom: 24 }}>
        <div style={{
          background: '#0d0d0d', border: '1px solid #2a2a2a', borderRadius: 10,
          padding: '16px 120px 16px 18px',
          fontFamily: "'Menlo', 'Monaco', 'Consolas', monospace", fontSize: 13,
          lineHeight: 1.5, color: '#34D399',
          whiteSpace: 'nowrap', overflowX: 'auto',
        }}>
          <span style={{ color: '#555', userSelect: 'none' }}>% </span>{FANSLY_COMMAND}
        </div>
        <button
          onClick={copyCommand}
          style={{
            position: 'absolute', top: '50%', right: 10, transform: 'translateY(-50%)',
            background: copied ? 'rgba(34,197,94,0.15)' : 'rgba(52,211,153,0.1)',
            border: `1px solid ${copied ? 'rgba(34,197,94,0.4)' : 'rgba(52,211,153,0.3)'}`,
            borderRadius: 7, color: copied ? '#22C55E' : '#34D399',
            padding: '5px 12px', fontSize: 11, fontWeight: 700, cursor: 'pointer',
            display: 'flex', alignItems: 'center', gap: 5, transition: 'all 0.15s',
            letterSpacing: 0.3, whiteSpace: 'nowrap',
          }}
        >
          {copied ? (
            <>
              <svg width="11" height="11" viewBox="0 0 12 12" fill="none"><path d="M2 6.5l3 3 5-5" stroke="#22C55E" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
              Copied!
            </>
          ) : (
            <>
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
              </svg>
              Copy command
            </>
          )}
        </button>
      </div>

      {/* Steps */}
      <div>
        <p style={{ color: '#888', fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, margin: '0 0 14px' }}>
          How to use it
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
          {steps.map((step, i) => (
            <div key={i} style={{ display: 'flex', gap: 16, paddingBottom: i < steps.length - 1 ? 18 : 0 }}>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flexShrink: 0 }}>
                <div style={{
                  width: 26, height: 26, borderRadius: '50%',
                  background: 'rgba(52,211,153,0.12)', border: '1px solid rgba(52,211,153,0.3)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: '#34D399', fontSize: 11, fontWeight: 800, flexShrink: 0,
                }}>
                  {i + 1}
                </div>
                {i < steps.length - 1 && (
                  <div style={{ width: 1, flex: 1, background: '#222', marginTop: 6 }} />
                )}
              </div>
              <div style={{ paddingTop: 4 }}>
                <p style={{ color: '#ccc', fontSize: 13, fontWeight: 600, margin: '0 0 5px' }}>{step.label}</p>
                <div style={{ color: '#888', fontSize: 13 }}>{step.body}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function CSVImportPage() {
  return (
    <div>
      <div style={{ marginBottom: 32 }}>
        <h1 style={{ color: '#FF6B00', fontSize: 48, fontWeight: 800, textTransform: 'uppercase', margin: 0, lineHeight: 1, letterSpacing: -1 }}>
          CSV IMPORT
        </h1>
        <p style={{ color: '#fff', fontSize: 16, margin: '10px 0 0' }}>
          Upload your OnlyFans data to populate the Revenue Dashboard.
        </p>
      </div>

      {/* Card 1 — OnlyFans Main */}
      <RevenueCard
        platform="onlyfans_main"
        title="ONLYFANS — MAIN ACCOUNT"
        description="Upload your Infloww Creator Statistics Detail export (.xlsx or .csv). All models are imported automatically from a single file."
      />

      {/* Card 2 — OnlyFans 2nd + export tutorial */}
      <RevenueCard
        platform="onlyfans_2nd"
        title="ONLYFANS — 2ND ACCOUNT"
        description="Upload an OnlyFans direct earnings export (.csv with Date, Gross Amount, Description columns). Select the model this account belongs to before uploading."
        requiresModel
      />
      <OFEarningsTutorial />
      <FanslyTerminalTutorial />

      {/* Card 3 — Tracking Links */}
      <TrackingCard />
    </div>
  )
}
