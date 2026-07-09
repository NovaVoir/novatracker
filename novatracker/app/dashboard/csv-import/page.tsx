'use client'

import { useState, useRef, useCallback } from 'react'

// ── Shared style constants ────────────────────────────────────────────────────
const CARD_STYLE: React.CSSProperties = {
  background: '#111111', border: '1px solid #222', borderRadius: 12, padding: 28, marginBottom: 20,
}
const DROP_IDLE: React.CSSProperties = {
  border: '2px dashed #333', borderRadius: 12, padding: '40px 20px',
  textAlign: 'center', cursor: 'pointer', background: 'transparent', transition: 'all 0.15s',
}
const DROP_ACTIVE: React.CSSProperties = {
  ...DROP_IDLE, border: '2px dashed #FF6B00', background: 'rgba(255,107,0,0.05)',
}

// ── Shared CSV helpers ────────────────────────────────────────────────────────

function parseCSVRow(line: string): string[] {
  const result: string[] = []
  let current = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (c === '"') { inQuotes = !inQuotes }
    else if (c === ',' && !inQuotes) { result.push(current); current = '' }
    else { current += c }
  }
  result.push(current)
  return result
}

function parseCSV(text: string): Record<string, string>[] {
  const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim().split('\n')
  if (lines.length < 2) return []
  const headers = parseCSVRow(lines[0]).map(h => h.trim().replace(/^"|"$/g, ''))
  return lines.slice(1)
    .map(line => {
      const values = parseCSVRow(line)
      const row: Record<string, string> = {}
      headers.forEach((h, i) => { row[h] = (values[i] ?? '').trim().replace(/^"|"$/g, '') })
      return row
    })
    .filter(row => Object.values(row).some(v => v !== ''))
}

function parseMoney(s: string): number {
  if (!s) return 0
  return parseFloat(s.replace(/[$,\s]/g, '')) || 0
}

function parseDate(s: string): string | null {
  if (!s) return null
  const dmy = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s
  const mdy = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (mdy) return `${mdy[3]}-${mdy[1].padStart(2, '0')}-${mdy[2].padStart(2, '0')}`
  return null
}

function parseBool(s: string): boolean {
  const v = (s ?? '').toLowerCase().trim()
  return v === 'checked' || v === 'true' || v === 'yes' || v === '✓' || v === '1'
}

function col(row: Record<string, string>, ...keys: string[]): string {
  for (const k of keys) {
    const found = Object.keys(row).find(r => r.toLowerCase() === k.toLowerCase())
    if (found) return row[found] ?? ''
  }
  return ''
}

function colIncludes(row: Record<string, string>, fragment: string): string {
  const found = Object.keys(row).find(r => r.toLowerCase().includes(fragment.toLowerCase()))
  return found ? (row[found] ?? '') : ''
}

// ── Revenue Tab ───────────────────────────────────────────────────────────────

interface ParsedRow {
  date: string; model_name: string; platform: string
  subscription_gross: number; tips_gross: number; message_gross: number
  posts_gross: number; refund_gross: number; total_earnings_gross: number
  new_fans: number; active_fans: number
}

interface ParseResult {
  rows: ParsedRow[]; total: number; models: string[]
  dateRange: string; unmatched: string[]; format?: string; needsModel?: boolean
}

const ALL_MODELS = ['Sabrina', 'Olivia', 'Yasmin', 'Rosa', 'Emily', 'Lily', 'Mia', 'Julia', 'Luna', 'Rina', 'Yasmin Shami', 'Madison', 'Rose', 'Ami', 'Amira', 'Rosie']

function RevenueCard({ platform, title, description, requiresModel }: {
  platform: 'onlyfans_1st' | 'onlyfans_2nd'
  title: string; description: string; requiresModel?: boolean
}) {
  const [dragging, setDragging]         = useState(false)
  const [parseResult, setParseResult]   = useState<ParseResult | null>(null)
  const [parseError, setParseError]     = useState<string | null>(null)
  const [importing, setImporting]       = useState(false)
  const [importSuccess, setImportSuccess] = useState<string | null>(null)
  const [newModelsNotice, setNewModelsNotice] = useState<string | null>(null)
  const [selectedModel, setSelectedModel] = useState<string>('')
  const fileRef = useRef<HTMLInputElement>(null)

  async function handleFile(file: File) {
    setParseResult(null); setParseError(null); setImportSuccess(null); setNewModelsNotice(null)
    const fd = new FormData()
    fd.append('file', file)
    fd.append('platform', platform)
    if (selectedModel) fd.append('model', selectedModel)
    const res = await fetch('/api/csv-import/parse', { method: 'POST', body: fd })
    const json = await res.json()
    if (!res.ok) {
      setParseError(json.needsModel ? 'Please select a model above before uploading this file.' : (json.error ?? 'Parse failed'))
      return
    }
    setParseResult(json as ParseResult)
  }

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault(); setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) handleFile(file)
  }, [platform, selectedModel])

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
    if (!res.ok || json.errors?.length) { setParseError(json.errors?.[0] ?? json.error ?? 'Import failed'); return }
    const modelsList = (json.models as string[]).join(', ')
    setImportSuccess(`Import complete — ${json.imported} rows imported${modelsList ? ` for ${modelsList}` : ''}. Revenue Dashboard is now updated.`)
    if (json.newModels?.length > 0) {
      setNewModelsNotice(`${json.newModels.length} new model${json.newModels.length > 1 ? 's' : ''} were auto-added: ${(json.newModels as string[]).join(', ')}`)
    }
    setParseResult(null)
  }

  const preview = parseResult?.rows.slice(0, 15) ?? []

  return (
    <div style={CARD_STYLE}>
      <h2 style={{ color: '#fff', fontSize: 15, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, margin: '0 0 6px' }}>{title}</h2>
      <p style={{ color: '#888', fontSize: 13, margin: '0 0 20px' }}>{description}</p>

      {requiresModel && !parseResult && !importSuccess && (
        <div style={{ marginBottom: 20 }}>
          <label style={{ color: '#aaa', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.5, display: 'block', marginBottom: 8 }}>
            Model for this account <span style={{ color: '#EF4444' }}>*</span>
          </label>
          <select value={selectedModel} onChange={e => { setSelectedModel(e.target.value); setParseError(null) }}
            style={{ background: '#1a1a1a', border: `1px solid ${selectedModel ? '#FF6B00' : '#333'}`, borderRadius: 8, color: selectedModel ? '#fff' : '#666', padding: '10px 14px', fontSize: 14, width: '100%', maxWidth: 280, cursor: 'pointer', outline: 'none' }}>
            <option value="">— Select model —</option>
            {ALL_MODELS.map(m => <option key={m} value={m}>{m}</option>)}
          </select>
          {!selectedModel && <p style={{ color: '#666', fontSize: 12, margin: '6px 0 0' }}>Select a model before uploading the OnlyFans earnings export.</p>}
        </div>
      )}

      {importSuccess && (
        <div style={{ background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.3)', borderRadius: 8, padding: '12px 16px', marginBottom: 16 }}>
          <p style={{ color: '#22C55E', fontSize: 13, margin: 0 }}>✓ {importSuccess}</p>
        </div>
      )}
      {newModelsNotice && (
        <div style={{ background: 'rgba(168,85,247,0.1)', border: '1px solid rgba(168,85,247,0.3)', borderRadius: 8, padding: '12px 16px', marginBottom: 16 }}>
          <p style={{ color: '#A855F7', fontSize: 13, margin: 0 }}>✨ {newModelsNotice}</p>
        </div>
      )}
      {parseError && (
        <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 8, padding: '12px 16px', marginBottom: 16 }}>
          <p style={{ color: '#EF4444', fontSize: 13, margin: 0 }}>{parseError}</p>
        </div>
      )}

      {!parseResult && !importSuccess && (
        <div style={{ ...(dragging ? DROP_ACTIVE : DROP_IDLE), opacity: requiresModel && !selectedModel ? 0.4 : 1, pointerEvents: requiresModel && !selectedModel ? 'none' : 'auto' }}
          onDragOver={e => { e.preventDefault(); setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          onClick={() => fileRef.current?.click()}>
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
              <thead><tr style={{ background: '#1a1a1a' }}>
                {['Date', 'Model', 'Subscriptions', 'Tips', 'Messages', 'Total Earnings', 'New Fans'].map(h => (
                  <th key={h} style={{ padding: '8px 12px', color: '#888', textAlign: 'left', borderBottom: '1px solid #222', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr></thead>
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
            <button onClick={confirmImport} disabled={importing} style={{ background: importing ? '#555' : '#FF6B00', color: '#fff', border: 'none', borderRadius: 8, padding: '10px 24px', fontSize: 14, fontWeight: 700, cursor: importing ? 'not-allowed' : 'pointer', textTransform: 'uppercase', letterSpacing: 0.5 }}>
              {importing ? 'Importing…' : 'Confirm Import'}
            </button>
            <button onClick={() => { setParseResult(null); setParseError(null) }} style={{ background: 'transparent', color: '#888', border: '1px solid #333', borderRadius: 8, padding: '10px 16px', fontSize: 13, cursor: 'pointer' }}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  )
}

// ── Tracking Card ─────────────────────────────────────────────────────────────

interface ParsedTrackingRow {
  tracking_link: string; subs_received: number; amount_spent: number
  start_date: string; _detected_model: string | null
}

function TrackingCard() {
  const [dragging, setDragging]         = useState(false)
  const [rows, setRows]                 = useState<ParsedTrackingRow[]>([])
  const [parseError, setParseError]     = useState<string | null>(null)
  const [importing, setImporting]       = useState(false)
  const [importSuccess, setImportSuccess] = useState<string | null>(null)
  const [formatLabel, setFormatLabel]   = useState<string | null>(null)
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
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'tracking', rows }),
    })
    const json = await res.json()
    setImporting(false)
    if (!res.ok || json.errors?.length) { setParseError(json.errors?.[0] ?? json.error ?? 'Import failed'); return }
    setImportSuccess(`${json.imported} links saved to Tracking Links — go there to assign them to Paid GGs, GG Swaps, or Paid Ads.`)
    setRows([])
  }

  return (
    <div style={CARD_STYLE}>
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
        <div style={dragging ? DROP_ACTIVE : DROP_IDLE}
          onDragOver={e => { e.preventDefault(); setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          onClick={() => fileRef.current?.click()}>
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
              <thead><tr style={{ background: '#1a1a1a' }}>
                {['Tracking Link', 'Model', 'Subs', 'Amount Spent', 'Start Date'].map(h => (
                  <th key={h} style={{ padding: '8px 12px', color: '#888', textAlign: 'left', borderBottom: '1px solid #222', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr></thead>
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
            <button onClick={confirmImport} disabled={importing} style={{ background: importing ? '#555' : '#FF6B00', color: '#fff', border: 'none', borderRadius: 8, padding: '10px 24px', fontSize: 14, fontWeight: 700, cursor: importing ? 'not-allowed' : 'pointer', textTransform: 'uppercase', letterSpacing: 0.5 }}>
              {importing ? 'Importing…' : `Import All ${rows.length} Links`}
            </button>
            <button onClick={() => { setRows([]); setParseError(null); setFormatLabel(null) }} style={{ background: 'transparent', color: '#888', border: '1px solid #333', borderRadius: 8, padding: '10px 16px', fontSize: 13, cursor: 'pointer' }}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  )
}

// ── Script/Tutorial helpers (unchanged) ───────────────────────────────────────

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
console.log("Export complete! Check your downloads.")`

function OFEarningsTutorial() {
  const [copied, setCopied] = useState(false)

  function copyCode() {
    navigator.clipboard.writeText(OF_SCRIPT).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000) })
  }

  const steps: { label: string; body: React.ReactNode }[] = [
    { label: 'Log in & navigate', body: <span>Log into OnlyFans on your computer. Go to <strong style={{ color: '#fff' }}>Statements → Earnings</strong> tab.</span> },
    { label: 'Scroll to load all transactions', body: <span>Scroll all the way to the <strong style={{ color: '#fff' }}>bottom</strong> of the Earnings page so every transaction loads. <span style={{ color: '#666', fontSize: 12 }}>(OnlyFans loads them in batches as you scroll.)</span></span> },
    {
      label: 'Open your browser console',
      body: (
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <span style={{ fontSize: 16 }}>🍎</span><span style={{ color: '#aaa', fontSize: 13 }}>Mac</span>
            <kbd style={{ background: '#1e1e1e', border: '1px solid #3a3a3a', borderRadius: 6, padding: '3px 10px', fontFamily: 'monospace', fontSize: 12, color: '#ddd', boxShadow: '0 1px 0 #000' }}>⌥ Option + ⌘ Cmd + J</kbd>
          </div>
          <p style={{ color: '#888', fontSize: 13, margin: 0 }}>Hit <strong style={{ color: '#FF6B00' }}>Copy code</strong> above, paste it into the console, press <kbd style={{ background: '#1e1e1e', border: '1px solid #333', borderRadius: 4, padding: '1px 7px', fontFamily: 'monospace', fontSize: 11 }}>Enter</kbd>. Your CSV downloads instantly.</p>
        </div>
      ),
    },
  ]

  return (
    <div style={{ background: '#111', border: '1px solid #222', borderRadius: 12, padding: 24, marginBottom: 28 }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 16, gap: 12 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
            <h2 style={{ color: '#fff', fontSize: 15, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, margin: 0 }}>OnlyFans Earnings Export</h2>
            <span style={{ background: 'rgba(255,107,0,0.15)', border: '1px solid rgba(255,107,0,0.35)', color: '#FF6B00', borderRadius: 999, padding: '1px 9px', fontSize: 10, fontWeight: 700, letterSpacing: 0.5 }}>SCRIPT</span>
          </div>
          <p style={{ color: '#555', fontSize: 13, margin: 0 }}>Paste into browser console</p>
        </div>
      </div>
      <div style={{ position: 'relative', marginBottom: 24 }}>
        <pre style={{ background: '#0d0d0d', border: '1px solid #2a2a2a', borderRadius: 10, padding: '18px 18px 18px 18px', margin: 0, fontFamily: "'Menlo', 'Monaco', 'Consolas', monospace", fontSize: 12, lineHeight: 1.7, color: '#a8b4c4', overflowX: 'auto', whiteSpace: 'pre' }}>{OF_SCRIPT}</pre>
        <button onClick={copyCode} style={{ position: 'absolute', top: 10, right: 10, background: copied ? 'rgba(34,197,94,0.15)' : 'rgba(255,107,0,0.12)', border: `1px solid ${copied ? 'rgba(34,197,94,0.4)' : 'rgba(255,107,0,0.35)'}`, borderRadius: 7, color: copied ? '#22C55E' : '#FF6B00', padding: '5px 12px', fontSize: 11, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5, transition: 'all 0.15s', letterSpacing: 0.3 }}>
          {copied ? (<><svg width="11" height="11" viewBox="0 0 12 12" fill="none"><path d="M2 6.5l3 3 5-5" stroke="#22C55E" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>Copied!</>) : (<><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg>Copy code</>)}
        </button>
      </div>
      <div>
        <p style={{ color: '#888', fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, margin: '0 0 14px' }}>How to use it</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
          {steps.map((step, i) => (
            <div key={i} style={{ display: 'flex', gap: 16, paddingBottom: i < steps.length - 1 ? 18 : 0 }}>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flexShrink: 0 }}>
                <div style={{ width: 26, height: 26, borderRadius: '50%', background: 'rgba(255,107,0,0.15)', border: '1px solid rgba(255,107,0,0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#FF6B00', fontSize: 11, fontWeight: 800, flexShrink: 0 }}>{i + 1}</div>
                {i < steps.length - 1 && <div style={{ width: 1, flex: 1, background: '#222', marginTop: 6 }} />}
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

const FANSLY_COMMAND = 'cd ~/Desktop/fansly-playwright && node scraper.js'

function FanslyTerminalTutorial() {
  const [copied, setCopied] = useState(false)
  function copyCommand() { navigator.clipboard.writeText(FANSLY_COMMAND).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000) }) }

  const steps: { label: string; body: React.ReactNode }[] = [
    { label: 'Open terminal', body: <span>Open the <strong style={{ color: '#fff' }}>fansly-playwright</strong> terminal on your Mac.</span> },
    { label: 'Run the command', body: <span>Hit <strong style={{ color: '#34D399' }}>Copy command</strong> above, paste it into the terminal, press <kbd style={{ background: '#1e1e1e', border: '1px solid #333', borderRadius: 4, padding: '1px 7px', fontFamily: 'monospace', fontSize: 11 }}>Enter</kbd>.</span> },
    { label: 'Done — data uploads automatically', body: <span>The scraper logs into each Fansly account, pulls the latest earnings, and uploads directly to the NovaTracker dashboard. No CSV needed.</span> },
  ]

  return (
    <div style={{ background: '#111', border: '1px solid #222', borderRadius: 12, padding: 24, marginBottom: 28 }}>
      <div style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
          <h2 style={{ color: '#fff', fontSize: 15, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, margin: 0 }}>Fansly Data Scraper</h2>
          <span style={{ background: 'rgba(52,211,153,0.12)', border: '1px solid rgba(52,211,153,0.35)', color: '#34D399', borderRadius: 999, padding: '1px 9px', fontSize: 10, fontWeight: 700, letterSpacing: 0.5 }}>TERMINAL</span>
        </div>
        <p style={{ color: '#555', fontSize: 13, margin: 0 }}>Run in terminal — uploads directly to dashboard</p>
      </div>
      <div style={{ position: 'relative', marginBottom: 24 }}>
        <div style={{ background: '#0d0d0d', border: '1px solid #2a2a2a', borderRadius: 10, padding: '16px 120px 16px 18px', fontFamily: "'Menlo', 'Monaco', 'Consolas', monospace", fontSize: 13, lineHeight: 1.5, color: '#34D399', whiteSpace: 'nowrap', overflowX: 'auto' }}>
          <span style={{ color: '#555', userSelect: 'none' }}>% </span>{FANSLY_COMMAND}
        </div>
        <button onClick={copyCommand} style={{ position: 'absolute', top: '50%', right: 10, transform: 'translateY(-50%)', background: copied ? 'rgba(34,197,94,0.15)' : 'rgba(52,211,153,0.1)', border: `1px solid ${copied ? 'rgba(34,197,94,0.4)' : 'rgba(52,211,153,0.3)'}`, borderRadius: 7, color: copied ? '#22C55E' : '#34D399', padding: '5px 12px', fontSize: 11, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5, transition: 'all 0.15s', letterSpacing: 0.3, whiteSpace: 'nowrap' }}>
          {copied ? (<><svg width="11" height="11" viewBox="0 0 12 12" fill="none"><path d="M2 6.5l3 3 5-5" stroke="#22C55E" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>Copied!</>) : (<><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg>Copy command</>)}
        </button>
      </div>
      <div>
        <p style={{ color: '#888', fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, margin: '0 0 14px' }}>How to use it</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
          {steps.map((step, i) => (
            <div key={i} style={{ display: 'flex', gap: 16, paddingBottom: i < steps.length - 1 ? 18 : 0 }}>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flexShrink: 0 }}>
                <div style={{ width: 26, height: 26, borderRadius: '50%', background: 'rgba(52,211,153,0.12)', border: '1px solid rgba(52,211,153,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#34D399', fontSize: 11, fontWeight: 800, flexShrink: 0 }}>{i + 1}</div>
                {i < steps.length - 1 && <div style={{ width: 1, flex: 1, background: '#222', marginTop: 6 }} />}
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

// ── Revenue Tab (combined) ─────────────────────────────────────────────────────

function RevenueTab() {
  return (
    <div>
      <RevenueCard platform="onlyfans_1st" title="ONLYFANS — 1ST ACCOUNT" description="Upload your Infloww Creator Statistics Detail export (.xlsx or .csv). All models are imported automatically from a single file." />
      <RevenueCard platform="onlyfans_2nd" title="ONLYFANS — 2ND ACCOUNT (Will)" description="Upload an OnlyFans direct earnings export (.csv with Date, Gross Amount, Description columns). Select the model this account belongs to before uploading." requiresModel />
      <OFEarningsTutorial />
      <FanslyTerminalTutorial />
      <TrackingCard />
    </div>
  )
}

// ══════════════════════════════════════════════════════════════════════════════
// ── Staff Data Tab ────────────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════

type StaffType = 'chatting' | 'reddit' | 'instagram-video' | 'twitter-followers' | 'twitter-setup' | 'instagram-followers' | 'instagram-setup'

const STAFF_TYPE_LABELS: Record<StaffType, string> = {
  'chatting':            'Chatting Staff',
  'reddit':              'Reddit Marketing (Neil, Bev)',
  'instagram-video':     'Instagram Video (Carla)',
  'twitter-followers':   'Twitter Followers',
  'twitter-setup':       'Twitter Account Setup (Paul)',
  'instagram-followers': 'Instagram Followers (Ryan etc.)',
  'instagram-setup':     'Instagram Account Setup (Dot)',
}

const STAFF_TYPE_COLS: Record<StaffType, string> = {
  'chatting':            'Date, Hours, Revenue, Shift Total, $750 Bonus?, $1,000 Bonus?, Shift Bonus, Total Commission, Bonus Pay, Total Weekly Pay, Pay',
  'reddit':              'Date, Hours, Payout',
  'instagram-video':     'Date, Posts Completed, Payout',
  'twitter-followers':   'Date, Follows Completed, Start Date, Follow Tracker Form, Payout',
  'twitter-setup':       'Date, Hours, Payout',
  'instagram-followers': 'Date, Follows Completed, Payout',
  'instagram-setup':     'Date, Hours, Payout',
}

// Parse chatting staff row (full format)
function parseChattingRow(row: Record<string, string>, staffName: string) {
  const log_date = parseDate(col(row, 'date'))
  if (!log_date) return null
  const hours   = parseMoney(col(row, 'hours'))
  const revenue = parseMoney(col(row, 'revenue'))
  const pay     = parseMoney(col(row, 'pay'))
  if (hours === 0 && revenue === 0 && pay === 0) return null
  return {
    staff_name:       staffName,
    staff_type:       'chatting',
    log_date,
    hours,
    revenue,
    shift_total:      parseMoney(col(row, 'shift total')),
    bonus_750:        parseBool(colIncludes(row, '750')),
    bonus_1000:       parseBool(colIncludes(row, '1,000') || colIncludes(row, '1000')),
    shift_bonus:      parseMoney(col(row, 'shift bonus')),
    total_commission: parseMoney(colIncludes(row, 'commission')),
    bonus_pay:        parseMoney(col(row, 'bonus pay')),
    total_weekly_pay: parseMoney(col(row, 'total weekly pay')),
    pay,
    posts_completed:  0,
    follows_completed: 0,
  }
}

// Parse hours + payout staff (reddit, twitter-setup, instagram-setup)
function parseHoursPayoutRow(row: Record<string, string>, staffName: string, staffType: StaffType) {
  const log_date = parseDate(col(row, 'date'))
  if (!log_date) return null
  const hours  = parseMoney(col(row, 'hours'))
  const payout = parseMoney(col(row, 'payout'))
  if (hours === 0 && payout === 0) return null
  return { staff_name: staffName, staff_type: staffType, log_date, hours, pay: payout, revenue: 0, posts_completed: 0, follows_completed: 0 }
}

// Parse posts_completed + payout (instagram-video)
function parsePostsRow(row: Record<string, string>, staffName: string) {
  const log_date = parseDate(col(row, 'date'))
  if (!log_date) return null
  const posts  = parseInt(colIncludes(row, 'posts') || '0') || 0
  const payout = parseMoney(col(row, 'payout'))
  if (posts === 0 && payout === 0) return null
  return { staff_name: staffName, staff_type: 'instagram-video', log_date, posts_completed: posts, pay: payout, hours: 0, revenue: 0, follows_completed: 0 }
}

// Parse follows_completed + payout (twitter-followers, instagram-followers)
function parseFollowsRow(row: Record<string, string>, staffName: string, staffType: StaffType) {
  const log_date = parseDate(col(row, 'date'))
  if (!log_date) return null
  const follows = parseInt(colIncludes(row, 'follows') || '0') || 0
  const payout  = parseMoney(col(row, 'payout'))
  if (follows === 0 && payout === 0) return null
  return { staff_name: staffName, staff_type: staffType, log_date, follows_completed: follows, pay: payout, hours: 0, revenue: 0, posts_completed: 0 }
}

function parseDailyByType(row: Record<string, string>, staffName: string, staffType: StaffType) {
  switch (staffType) {
    case 'chatting':            return parseChattingRow(row, staffName)
    case 'reddit':
    case 'twitter-setup':
    case 'instagram-setup':     return parseHoursPayoutRow(row, staffName, staffType)
    case 'instagram-video':     return parsePostsRow(row, staffName)
    case 'twitter-followers':
    case 'instagram-followers': return parseFollowsRow(row, staffName, staffType)
    default:                    return null
  }
}

// Weekly totals row parser (same as staff-pay page)
interface WeeklyRecord {
  staff_name: string; year: number; week_number: number; week_label: string
  team: string | null; payment_method: string | null; total_pay: number
  crypto_address: string | null; paid: boolean; month_key: string | null; accounting_date: string | null
}

function parseWeeklyLabel(label: string): { staff_name: string; year: number; week_number: number } | null {
  const m = label.match(/^(.+?)\s*\|\s*(\d{4})\s+week\s+(\d+)$/i)
  if (!m) return null
  return { staff_name: m[1].trim(), year: parseInt(m[2]), week_number: parseInt(m[3]) }
}

function parseWeeklyRow(row: Record<string, string>): WeeklyRecord | null {
  const labelKey = Object.keys(row).find(k => k.toLowerCase() === 'label' || k.toLowerCase() === 'name') ?? ''
  const label = row[labelKey] ?? ''
  const parsed = parseWeeklyLabel(label)
  if (!parsed) return null

  return {
    ...parsed,
    week_label:      label,
    team:            colIncludes(row, 'team') || null,
    payment_method:  col(row, 'payment') || 'Crypto',
    total_pay:       parseMoney(colIncludes(row, 'total weekly pay') || colIncludes(row, 'total pay') || '0'),
    crypto_address:  colIncludes(row, 'crypto') || null,
    paid:            parseBool(col(row, 'paid?') || col(row, 'paid')),
    month_key:       colIncludes(row, 'month sort') || null,
    accounting_date: parseDate(colIncludes(row, 'accounting') || '') || null,
  }
}

// Running costs row parser — matches Airtable "Running Costs" export format
// Columns: Label, Label copy, Expense Type, Date Of Cost, Amount, Month, ...
function parseRunningCostRow(row: Record<string, string>) {
  // "Label copy" = clean name (e.g. "SpooferBot"), "Label" = name + week suffix
  const name = col(row, 'label copy', 'label', 'name', 'cost name', 'item', 'description')
  const amountStr = col(row, 'amount', 'cost', 'value', 'price')
  const amount = parseMoney(amountStr)
  // Skip error rows and rows with no name or zero amount
  if (!name || name.startsWith('#') || amount === 0) return null

  const rawDate = col(row, 'date of cost', 'date', 'cost date', 'start date')
  const cost_date = parseDate(rawDate) ?? new Date().toISOString().slice(0, 10)

  // All imported costs default to monthly (Expense Type is a category, not a frequency)
  const frequency = 'monthly'

  return {
    name,
    amount,
    cost_type:  'general',
    model_name: null,
    frequency,
    notes:      col(row, 'notes', 'note') || '',
    cost_date,
    active:     true,
  }
}

// ── Staff Weekly Totals Card ───────────────────────────────────────────────────

function WeeklyTotalsCard() {
  const [dragging, setDragging]   = useState(false)
  const [file, setFile]           = useState<File | null>(null)
  const [parsed, setParsed]       = useState<WeeklyRecord[]>([])
  const [preview, setPreview]     = useState<Record<string, string>[]>([])
  const [skipped, setSkipped]     = useState(0)
  const [importing, setImporting] = useState(false)
  const [status, setStatus]       = useState<{ type: 'success' | 'error'; msg: string } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  function handleFile(f: File) {
    setFile(f); setStatus(null)
    const reader = new FileReader()
    reader.onload = e => {
      const rows = parseCSV(e.target?.result as string)
      setPreview(rows.slice(0, 5))
      let skippedCount = 0
      const records: WeeklyRecord[] = []
      for (const r of rows) {
        const p = parseWeeklyRow(r)
        if (p) records.push(p); else skippedCount++
      }
      setParsed(records)
      setSkipped(skippedCount)
    }
    reader.readAsText(f)
  }

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault(); setDragging(false)
    const f = e.dataTransfer.files[0]; if (f) handleFile(f)
  }, [])

  async function doImport() {
    if (!parsed.length) return
    setImporting(true); setStatus(null)
    let total = 0
    for (let i = 0; i < parsed.length; i += 200) {
      const batch = parsed.slice(i, i + 200)
      const res = await fetch('/api/staff-pay', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ records: batch }) })
      const json = await res.json()
      if (json.error) { setStatus({ type: 'error', msg: json.error }); setImporting(false); return }
      total += batch.length
    }
    setImporting(false)
    setStatus({ type: 'success', msg: `✓ Imported ${total} weekly pay records` })
    setFile(null); setParsed([]); setPreview([])
    if (fileRef.current) fileRef.current.value = ''
  }

  return (
    <div style={CARD_STYLE}>
      <h2 style={{ color: '#fff', fontSize: 15, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, margin: '0 0 6px' }}>Staff Weekly Totals</h2>
      <p style={{ color: '#888', fontSize: 13, margin: '0 0 16px' }}>
        Export your <strong style={{ color: '#ccc' }}>Staff Weekly Totals</strong> table from Airtable (click ··· → Download CSV) and upload here. All staff will be imported together.
      </p>

      {status && (
        <div style={{ background: status.type === 'success' ? 'rgba(34,197,94,0.1)' : 'rgba(239,68,68,0.1)', border: `1px solid ${status.type === 'success' ? 'rgba(34,197,94,0.3)' : 'rgba(239,68,68,0.3)'}`, borderRadius: 8, padding: '10px 14px', marginBottom: 14 }}>
          <p style={{ color: status.type === 'success' ? '#22C55E' : '#EF4444', fontSize: 13, margin: 0 }}>{status.msg}</p>
        </div>
      )}

      {!file && (
        <div style={dragging ? DROP_ACTIVE : DROP_IDLE}
          onDragOver={e => { e.preventDefault(); setDragging(true) }} onDragLeave={() => setDragging(false)}
          onDrop={onDrop} onClick={() => fileRef.current?.click()}>
          <p style={{ color: '#888', margin: 0, fontSize: 14 }}>Drop CSV here or <span style={{ color: '#FF6B00' }}>browse</span></p>
          <p style={{ color: '#555', margin: '6px 0 0', fontSize: 12 }}>Airtable CSV export — includes all staff</p>
          <input ref={fileRef} type="file" accept=".csv" style={{ display: 'none' }} onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f) }} />
        </div>
      )}

      {file && (
        <div>
          <div style={{ background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.25)', borderRadius: 8, padding: '10px 14px', marginBottom: 14 }}>
            <p style={{ color: '#22C55E', fontSize: 13, margin: 0 }}>
              {file.name} — <strong>{parsed.length}</strong> valid weekly pay records{skipped > 0 && <span style={{ color: '#F59E0B' }}> ({skipped} rows skipped)</span>}
            </p>
          </div>

          {preview.length > 0 && (
            <div style={{ overflowX: 'auto', border: '1px solid #222', borderRadius: 8, marginBottom: 14 }}>
              <table style={{ borderCollapse: 'collapse', width: '100%', fontSize: 11 }}>
                <thead><tr style={{ background: '#1a1a1a' }}>
                  {Object.keys(preview[0]).slice(0, 6).map(h => (
                    <th key={h} style={{ padding: '7px 10px', color: '#666', textAlign: 'left', borderBottom: '1px solid #222', whiteSpace: 'nowrap' }}>{h}</th>
                  ))}
                </tr></thead>
                <tbody>
                  {preview.map((row, i) => (
                    <tr key={i} style={{ borderBottom: '1px solid #1a1a1a' }}>
                      {Object.values(row).slice(0, 6).map((v, j) => (
                        <td key={j} style={{ padding: '6px 10px', color: '#888', maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{v || '—'}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div style={{ display: 'flex', gap: 10 }}>
            <button onClick={doImport} disabled={importing || parsed.length === 0} style={{ background: parsed.length > 0 ? '#FF6B00' : '#333', color: '#fff', border: 'none', borderRadius: 8, padding: '10px 22px', fontSize: 13, fontWeight: 700, cursor: parsed.length > 0 && !importing ? 'pointer' : 'not-allowed' }}>
              {importing ? 'Importing…' : `Import ${parsed.length} Records`}
            </button>
            <button onClick={() => { setFile(null); setParsed([]); setPreview([]); setStatus(null); if (fileRef.current) fileRef.current.value = '' }} style={{ background: 'transparent', color: '#888', border: '1px solid #333', borderRadius: 8, padding: '10px 16px', fontSize: 13, cursor: 'pointer' }}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  )
}

// ── Daily Logs Card ────────────────────────────────────────────────────────────

function DailyLogsCard() {
  const [dragging, setDragging]   = useState(false)
  const [file, setFile]           = useState<File | null>(null)
  const [parsed, setParsed]       = useState<Record<string, unknown>[]>([])
  const [preview, setPreview]     = useState<Record<string, string>[]>([])
  const [skipped, setSkipped]     = useState(0)
  const [staffName, setStaffName] = useState('')
  const [staffType, setStaffType] = useState<StaffType>('chatting')
  const [importing, setImporting] = useState(false)
  const [status, setStatus]       = useState<{ type: 'success' | 'error'; msg: string } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  function handleFile(f: File) {
    if (!staffName.trim()) { setStatus({ type: 'error', msg: 'Enter the staff member\'s name before uploading' }); return }
    setFile(f); setStatus(null)
    const reader = new FileReader()
    reader.onload = e => {
      const rows = parseCSV(e.target?.result as string)
      setPreview(rows.slice(0, 5))
      let skippedCount = 0
      const records: Record<string, unknown>[] = []
      for (const r of rows) {
        const p = parseDailyByType(r, staffName.trim(), staffType)
        if (p) records.push(p as Record<string, unknown>); else skippedCount++
      }
      setParsed(records)
      setSkipped(skippedCount)
    }
    reader.readAsText(f)
  }

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault(); setDragging(false)
    const f = e.dataTransfer.files[0]; if (f) handleFile(f)
  }, [staffName, staffType])

  async function doImport() {
    if (!parsed.length) return
    setImporting(true); setStatus(null)
    let total = 0
    for (let i = 0; i < parsed.length; i += 200) {
      const batch = parsed.slice(i, i + 200)
      const res = await fetch('/api/staff-daily', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ records: batch }) })
      const json = await res.json()
      if (json.error) { setStatus({ type: 'error', msg: json.error }); setImporting(false); return }
      total += batch.length
    }
    setImporting(false)
    setStatus({ type: 'success', msg: `✓ Imported ${total} daily log entries for ${staffName}` })
    setFile(null); setParsed([]); setPreview([])
    if (fileRef.current) fileRef.current.value = ''
  }

  function reset() { setFile(null); setParsed([]); setPreview([]); setStatus(null); if (fileRef.current) fileRef.current.value = '' }

  const inputStyle: React.CSSProperties = { background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: 8, color: '#fff', fontSize: 13, padding: '9px 12px', outline: 'none', boxSizing: 'border-box', width: '100%' }
  const labelStyle: React.CSSProperties = { display: 'block', color: '#666', fontSize: 11, fontWeight: 600, marginBottom: 5, textTransform: 'uppercase', letterSpacing: 0.8 }

  return (
    <div style={CARD_STYLE}>
      <h2 style={{ color: '#fff', fontSize: 15, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, margin: '0 0 6px' }}>Individual Daily Logs</h2>
      <p style={{ color: '#888', fontSize: 13, margin: '0 0 18px' }}>
        Export each staff member's individual Airtable table as CSV and upload one at a time. Select their role to match the correct column format.
      </p>

      {/* Staff name + type selectors */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
        <div>
          <label style={labelStyle}>Staff Name</label>
          <input value={staffName} onChange={e => { setStaffName(e.target.value); reset() }} placeholder="e.g. Yves" style={inputStyle} />
        </div>
        <div>
          <label style={labelStyle}>Staff Role / Table Type</label>
          <select value={staffType} onChange={e => { setStaffType(e.target.value as StaffType); reset() }}
            style={{ ...inputStyle, cursor: 'pointer', color: '#ccc' }}>
            {(Object.entries(STAFF_TYPE_LABELS) as [StaffType, string][]).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Column hint */}
      <div style={{ background: '#0d1117', border: '1px solid #1a2332', borderRadius: 8, padding: '10px 14px', marginBottom: 16 }}>
        <p style={{ color: '#3B82F6', fontSize: 11, fontWeight: 700, margin: '0 0 4px', textTransform: 'uppercase', letterSpacing: 0.8 }}>Expected columns for this role</p>
        <p style={{ color: '#6b8099', fontSize: 12, margin: 0, fontFamily: 'monospace' }}>{STAFF_TYPE_COLS[staffType]}</p>
      </div>

      {status && (
        <div style={{ background: status.type === 'success' ? 'rgba(34,197,94,0.1)' : 'rgba(239,68,68,0.1)', border: `1px solid ${status.type === 'success' ? 'rgba(34,197,94,0.3)' : 'rgba(239,68,68,0.3)'}`, borderRadius: 8, padding: '10px 14px', marginBottom: 14 }}>
          <p style={{ color: status.type === 'success' ? '#22C55E' : '#EF4444', fontSize: 13, margin: 0 }}>{status.msg}</p>
        </div>
      )}

      {!file && (
        <div style={{ ...(dragging ? DROP_ACTIVE : DROP_IDLE), opacity: !staffName.trim() ? 0.4 : 1, pointerEvents: !staffName.trim() ? 'none' : 'auto' }}
          onDragOver={e => { e.preventDefault(); setDragging(true) }} onDragLeave={() => setDragging(false)}
          onDrop={onDrop} onClick={() => fileRef.current?.click()}>
          <p style={{ color: '#888', margin: 0, fontSize: 14 }}>Drop CSV here or <span style={{ color: '#FF6B00' }}>browse</span></p>
          {!staffName.trim() && <p style={{ color: '#555', margin: '6px 0 0', fontSize: 12 }}>Enter staff name above first</p>}
          <input ref={fileRef} type="file" accept=".csv" style={{ display: 'none' }} onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f) }} />
        </div>
      )}

      {file && (
        <div>
          <div style={{ background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.25)', borderRadius: 8, padding: '10px 14px', marginBottom: 14 }}>
            <p style={{ color: '#22C55E', fontSize: 13, margin: 0 }}>
              {file.name} — <strong>{parsed.length}</strong> valid rows for <strong>{staffName}</strong>{skipped > 0 && <span style={{ color: '#F59E0B' }}> ({skipped} rows skipped)</span>}
            </p>
          </div>

          {preview.length > 0 && (
            <div style={{ overflowX: 'auto', border: '1px solid #222', borderRadius: 8, marginBottom: 14 }}>
              <table style={{ borderCollapse: 'collapse', width: '100%', fontSize: 11 }}>
                <thead><tr style={{ background: '#1a1a1a' }}>
                  {Object.keys(preview[0]).slice(0, 6).map(h => (
                    <th key={h} style={{ padding: '7px 10px', color: '#666', textAlign: 'left', borderBottom: '1px solid #222', whiteSpace: 'nowrap' }}>{h}</th>
                  ))}
                </tr></thead>
                <tbody>
                  {preview.map((row, i) => (
                    <tr key={i} style={{ borderBottom: '1px solid #1a1a1a' }}>
                      {Object.values(row).slice(0, 6).map((v, j) => (
                        <td key={j} style={{ padding: '6px 10px', color: '#888', maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{v || '—'}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div style={{ display: 'flex', gap: 10 }}>
            <button onClick={doImport} disabled={importing || parsed.length === 0} style={{ background: parsed.length > 0 ? '#FF6B00' : '#333', color: '#fff', border: 'none', borderRadius: 8, padding: '10px 22px', fontSize: 13, fontWeight: 700, cursor: parsed.length > 0 && !importing ? 'pointer' : 'not-allowed' }}>
              {importing ? 'Importing…' : `Import ${parsed.length} Rows`}
            </button>
            <button onClick={reset} style={{ background: 'transparent', color: '#888', border: '1px solid #333', borderRadius: 8, padding: '10px 16px', fontSize: 13, cursor: 'pointer' }}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  )
}

// ── Running Costs Card ────────────────────────────────────────────────────────

function RunningCostsCard() {
  const [dragging, setDragging]   = useState(false)
  const [file, setFile]           = useState<File | null>(null)
  const [parsed, setParsed]       = useState<Record<string, unknown>[]>([])
  const [preview, setPreview]     = useState<Record<string, string>[]>([])
  const [skipped, setSkipped]     = useState(0)
  const [importing, setImporting] = useState(false)
  const [status, setStatus]       = useState<{ type: 'success' | 'error'; msg: string } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  function handleFile(f: File) {
    setFile(f); setStatus(null)
    const reader = new FileReader()
    reader.onload = e => {
      const rows = parseCSV(e.target?.result as string)
      setPreview(rows.slice(0, 5))
      let skippedCount = 0
      const records: Record<string, unknown>[] = []
      for (const r of rows) {
        const p = parseRunningCostRow(r)
        if (p) records.push(p as Record<string, unknown>); else skippedCount++
      }
      setParsed(records)
      setSkipped(skippedCount)
    }
    reader.readAsText(f)
  }

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault(); setDragging(false)
    const f = e.dataTransfer.files[0]; if (f) handleFile(f)
  }, [])

  async function doImport() {
    if (!parsed.length) return
    setImporting(true); setStatus(null)
    const res = await fetch('/api/running-costs', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ records: parsed }),
    })
    const json = await res.json()
    setImporting(false)
    if (json.error) { setStatus({ type: 'error', msg: json.error }); return }
    setStatus({ type: 'success', msg: `✓ Imported ${parsed.length} running cost entries` })
    setFile(null); setParsed([]); setPreview([])
    if (fileRef.current) fileRef.current.value = ''
  }

  function reset() { setFile(null); setParsed([]); setPreview([]); setStatus(null); if (fileRef.current) fileRef.current.value = '' }

  return (
    <div style={CARD_STYLE}>
      <h2 style={{ color: '#fff', fontSize: 15, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, margin: '0 0 6px' }}>Running Costs</h2>
      <p style={{ color: '#888', fontSize: 13, margin: '0 0 16px' }}>
        Export your <strong style={{ color: '#ccc' }}>Running Costs</strong> table from Airtable (··· → Download CSV) and upload here. Columns detected automatically.
      </p>

      {/* Column hint */}
      <div style={{ background: '#0d1117', border: '1px solid #1a2332', borderRadius: 8, padding: '10px 14px', marginBottom: 16 }}>
        <p style={{ color: '#3B82F6', fontSize: 11, fontWeight: 700, margin: '0 0 4px', textTransform: 'uppercase', letterSpacing: 0.8 }}>Columns matched automatically</p>
        <p style={{ color: '#6b8099', fontSize: 12, margin: 0, fontFamily: 'monospace' }}>Name, Amount, Type (general/model), Model, Frequency, Date, Notes</p>
      </div>

      {status && (
        <div style={{ background: status.type === 'success' ? 'rgba(34,197,94,0.1)' : 'rgba(239,68,68,0.1)', border: `1px solid ${status.type === 'success' ? 'rgba(34,197,94,0.3)' : 'rgba(239,68,68,0.3)'}`, borderRadius: 8, padding: '10px 14px', marginBottom: 14 }}>
          <p style={{ color: status.type === 'success' ? '#22C55E' : '#EF4444', fontSize: 13, margin: 0 }}>{status.msg}</p>
        </div>
      )}

      {!file && (
        <div style={dragging ? DROP_ACTIVE : DROP_IDLE}
          onDragOver={e => { e.preventDefault(); setDragging(true) }} onDragLeave={() => setDragging(false)}
          onDrop={onDrop} onClick={() => fileRef.current?.click()}>
          <p style={{ color: '#888', margin: 0, fontSize: 14 }}>Drop CSV here or <span style={{ color: '#FF6B00' }}>browse</span></p>
          <p style={{ color: '#555', margin: '6px 0 0', fontSize: 12 }}>Airtable CSV export from Running Costs table</p>
          <input ref={fileRef} type="file" accept=".csv" style={{ display: 'none' }} onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f) }} />
        </div>
      )}

      {file && (
        <div>
          <div style={{ background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.25)', borderRadius: 8, padding: '10px 14px', marginBottom: 14 }}>
            <p style={{ color: '#22C55E', fontSize: 13, margin: 0 }}>
              {file.name} — <strong>{parsed.length}</strong> valid cost records{skipped > 0 && <span style={{ color: '#F59E0B' }}> ({skipped} rows skipped — no name or zero amount)</span>}
            </p>
          </div>

          {preview.length > 0 && (
            <div style={{ overflowX: 'auto', border: '1px solid #222', borderRadius: 8, marginBottom: 14 }}>
              <table style={{ borderCollapse: 'collapse', width: '100%', fontSize: 11 }}>
                <thead><tr style={{ background: '#1a1a1a' }}>
                  {Object.keys(preview[0]).slice(0, 6).map(h => (
                    <th key={h} style={{ padding: '7px 10px', color: '#666', textAlign: 'left', borderBottom: '1px solid #222', whiteSpace: 'nowrap' }}>{h}</th>
                  ))}
                </tr></thead>
                <tbody>
                  {preview.map((row, i) => (
                    <tr key={i} style={{ borderBottom: '1px solid #1a1a1a' }}>
                      {Object.values(row).slice(0, 6).map((v, j) => (
                        <td key={j} style={{ padding: '6px 10px', color: '#888', maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{v || '—'}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div style={{ display: 'flex', gap: 10 }}>
            <button onClick={doImport} disabled={importing || parsed.length === 0} style={{ background: parsed.length > 0 ? '#FF6B00' : '#333', color: '#fff', border: 'none', borderRadius: 8, padding: '10px 22px', fontSize: 13, fontWeight: 700, cursor: parsed.length > 0 && !importing ? 'pointer' : 'not-allowed' }}>
              {importing ? 'Importing…' : `Import ${parsed.length} Entries`}
            </button>
            <button onClick={reset} style={{ background: 'transparent', color: '#888', border: '1px solid #333', borderRadius: 8, padding: '10px 16px', fontSize: 13, cursor: 'pointer' }}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  )
}

// ── Staff Data Tab ─────────────────────────────────────────────────────────────

function StaffTab() {
  return (
    <div>
      <WeeklyTotalsCard />
      <DailyLogsCard />
      <RunningCostsCard />
    </div>
  )
}

// ── Chatter Import Card ───────────────────────────────────────────────────────

function ChatterImportCard() {
  const [dragging, setDragging]       = useState(false)
  const [parsed, setParsed]           = useState<{ rows: Record<string, unknown>[]; total: number; employees: string[] } | null>(null)
  const [parseError, setParseError]   = useState<string | null>(null)
  const [importing, setImporting]     = useState(false)
  const [importSuccess, setImportSuccess] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  async function handleFile(file: File) {
    setParsed(null); setParseError(null); setImportSuccess(null)
    const fd = new FormData()
    fd.append('file', file)
    const res = await fetch('/api/csv-import/parse-chatter', { method: 'POST', body: fd })
    const json = await res.json()
    if (!res.ok) { setParseError(json.error ?? 'Parse failed'); return }
    setParsed(json)
  }

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault(); setDragging(false)
    const file = e.dataTransfer.files[0]; if (file) handleFile(file)
  }, [])

  async function confirmImport() {
    if (!parsed) return
    setImporting(true)
    const res = await fetch('/api/chatter-stats', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rows: parsed.rows }),
    })
    const json = await res.json()
    setImporting(false)
    if (json.errors?.length) { setParseError(json.errors[0]); return }
    setImportSuccess(`${json.imported} daily records imported for ${parsed.employees.length} chatters. Chatter Performance dashboard is now updated.`)
    setParsed(null)
  }

  return (
    <div style={CARD_STYLE}>
      <h2 style={{ color: '#fff', fontSize: 15, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, margin: '0 0 6px' }}>CHATTER PERFORMANCE</h2>
      <p style={{ color: '#888', fontSize: 13, margin: '0 0 20px' }}>
        Upload your Infloww <strong style={{ color: '#ccc' }}>Employee Statistics</strong> export (.xlsx). Upload daily to keep chatter performance data up to date. Existing rows are updated automatically.
      </p>

      {importSuccess && (
        <div style={{ background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.3)', borderRadius: 8, padding: '12px 16px', marginBottom: 16 }}>
          <p style={{ color: '#22C55E', fontSize: 13, margin: '0 0 6px' }}>✓ {importSuccess}</p>
          <a href="/dashboard/chatter-performance" style={{ color: '#FF6B00', fontSize: 13, fontWeight: 600 }}>View Chatter Performance →</a>
        </div>
      )}
      {parseError && (
        <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 8, padding: '12px 16px', marginBottom: 16 }}>
          <p style={{ color: '#EF4444', fontSize: 13, margin: 0 }}>{parseError}</p>
        </div>
      )}

      {!parsed && !importSuccess && (
        <div style={dragging ? DROP_ACTIVE : DROP_IDLE}
          onDragOver={e => { e.preventDefault(); setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          onClick={() => fileRef.current?.click()}>
          <p style={{ color: '#888', margin: 0, fontSize: 14 }}>Drag & drop or <span style={{ color: '#FF6B00' }}>browse</span></p>
          <p style={{ color: '#555', margin: '8px 0 0', fontSize: 12 }}>Infloww Employee Statistics .xlsx</p>
          <input ref={fileRef} type="file" accept=".xlsx,.xls" style={{ display: 'none' }}
            onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f) }} />
        </div>
      )}

      {parsed && (
        <div>
          <div style={{ background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.3)', borderRadius: 8, padding: '10px 14px', marginBottom: 14 }}>
            <p style={{ color: '#22C55E', fontSize: 13, margin: 0 }}>
              ✓ {parsed.employees.length} chatters detected — {parsed.total.toLocaleString()} active daily records ready to import.
            </p>
            <p style={{ color: '#555', fontSize: 12, margin: '6px 0 0' }}>
              {parsed.employees.join(', ')}
            </p>
          </div>
          <div style={{ display: 'flex', gap: 12 }}>
            <button onClick={confirmImport} disabled={importing} style={{
              background: importing ? '#555' : '#FF6B00', color: '#fff', border: 'none', borderRadius: 8,
              padding: '10px 24px', fontSize: 14, fontWeight: 700, cursor: importing ? 'not-allowed' : 'pointer',
              textTransform: 'uppercase', letterSpacing: 0.5,
            }}>
              {importing ? 'Importing…' : `Import ${parsed.total.toLocaleString()} Records`}
            </button>
            <button onClick={() => { setParsed(null); setParseError(null) }} style={{
              background: 'transparent', color: '#888', border: '1px solid #333', borderRadius: 8,
              padding: '10px 16px', fontSize: 13, cursor: 'pointer',
            }}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  )
}

function ChatterTab() {
  return (
    <div>
      <ChatterImportCard />
    </div>
  )
}

// ── Main Page ──────────────────────────────────────────────────────────────────

export default function CSVImportPage() {
  const [mainTab, setMainTab] = useState<'revenue' | 'staff' | 'chatter'>('revenue')

  return (
    <div>
      {/* Page header */}
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ color: '#FF6B00', fontSize: 48, fontWeight: 800, textTransform: 'uppercase', margin: 0, lineHeight: 1, letterSpacing: -1 }}>
          CSV IMPORT
        </h1>
        <p style={{ color: '#fff', fontSize: 16, margin: '10px 0 0' }}>
          Upload data from Airtable and OnlyFans to populate your dashboard.
        </p>
      </div>

      {/* Tab switcher */}
      <div style={{ display: 'flex', border: '1px solid #222', borderRadius: 10, overflow: 'hidden', marginBottom: 28, width: 'fit-content' }}>
        {([
          { key: 'revenue', label: 'Revenue Data' },
          { key: 'staff',   label: 'Staff Data' },
          { key: 'chatter', label: 'Chatter Data' },
        ] as const).map(t => (
          <button
            key={t.key}
            onClick={() => setMainTab(t.key)}
            style={{
              padding: '11px 28px', border: 'none', cursor: 'pointer', fontSize: 14, fontWeight: 700,
              background: mainTab === t.key ? '#FF6B00' : '#111',
              color: mainTab === t.key ? '#fff' : '#666',
              transition: 'all 0.15s',
              letterSpacing: 0.3,
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {mainTab === 'revenue' ? <RevenueTab /> : mainTab === 'staff' ? <StaffTab /> : <ChatterTab />}
    </div>
  )
}
