'use client'

import { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { MODELS } from '@/lib/supabase'

type ImportType = 'links' | 'revenue'

const MODEL_OPTIONS = ['All Models', ...MODELS]

const LINKS_TEMPLATE = `tracking_link,subs_received,subs_delivered,subs_agreed_receive,subs_agreed_deliver,partner_or_provider,amount_spent,start_date,page_size,status
💰GG-ExamplePaidGG,50,0,100,0,Example Provider,150.00,2024-01-01,50000,active`

const REVENUE_TEMPLATE = `date,of_main,of_creator,fansly
2024-01-01,1250.00,380.00,620.00`

function routeLink(trackingLink: string): string {
  const t = trackingLink.toUpperCase()
  if (t.startsWith('💰GG-') || (t.includes('GG-') && !t.includes('GG SWAP'))) return 'Paid GG'
  if (t.startsWith('GG SWAP') || t.includes('GG SWAP')) return 'GG Swap'
  if (t.includes('ONLYFINDER')) return 'Paid Ads (OnlyFinder)'
  if (t.includes('REDDIT')) return 'Paid Ads (Reddit Ads)'
  if (t.includes('META')) return 'Paid Ads (Meta Ads)'
  return 'Miscellaneous'
}

function parseCSV(text: string): Record<string, string>[] {
  const lines = text.trim().split('\n').filter(l => l.trim())
  if (lines.length < 2) return []
  const headers = lines[0].split(',').map(h => h.trim())
  return lines.slice(1).map(line => {
    const vals = line.split(',').map(v => v.trim())
    const row: Record<string, string> = {}
    headers.forEach((h, i) => { row[h] = vals[i] || '' })
    return row
  })
}

function downloadCSV(content: string, filename: string) {
  const blob = new Blob([content], { type: 'text/csv' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = filename; a.click()
  URL.revokeObjectURL(url)
}

export default function CSVImportPage() {
  const [activeSection, setActiveSection] = useState<ImportType>('links')
  const [linksModel, setLinksModel] = useState('All Models')
  const [revenueModel, setRevenueModel] = useState('All Models')
  const [linksRows, setLinksRows] = useState<Record<string, string>[]>([])
  const [revenueRows, setRevenueRows] = useState<Record<string, string>[]>([])
  const [miscAssignments, setMiscAssignments] = useState<Record<number, string>>({})
  const [importing, setImporting] = useState(false)
  const [result, setResult] = useState<string | null>(null)

  const onDropLinks = useCallback((files: File[]) => {
    const file = files[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = e => {
      const text = e.target?.result as string
      const rows = parseCSV(text)
      setLinksRows(rows)
      setResult(null)
    }
    reader.readAsText(file)
  }, [])

  const onDropRevenue = useCallback((files: File[]) => {
    const file = files[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = e => {
      const text = e.target?.result as string
      const rows = parseCSV(text)
      setRevenueRows(rows)
      setResult(null)
    }
    reader.readAsText(file)
  }, [])

  const { getRootProps: getLinksRootProps, getInputProps: getLinksInputProps, isDragActive: isLinksDrag } = useDropzone({ onDrop: onDropLinks, accept: { 'text/csv': ['.csv'] } })
  const { getRootProps: getRevRootProps, getInputProps: getRevInputProps, isDragActive: isRevDrag } = useDropzone({ onDrop: onDropRevenue, accept: { 'text/csv': ['.csv'] } })

  async function handleImportLinks() {
    if (linksRows.length === 0) return
    setImporting(true)
    setResult(null)

    const processedRows = linksRows.map((row, i) => {
      const dest = routeLink(row.tracking_link || '')
      if (dest === 'Miscellaneous') {
        return { ...row, _override: miscAssignments[i] || 'Miscellaneous' }
      }
      return row
    }).filter(r => r._override !== 'Skip' && (routeLink(r.tracking_link || '') !== 'Miscellaneous' || r._override !== 'Skip'))

    try {
      const res = await fetch('/api/csv-import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rows: processedRows, model: linksModel !== 'All Models' ? linksModel : null, type: 'links' }),
      })
      const data = await res.json()
      const total = (data.paidgg || 0) + (data.ggswap || 0) + (data.ads || 0) + (data.misc || 0)
      const errMsg = data.errors?.length ? ` (${data.errors.length} error${data.errors.length > 1 ? 's' : ''})` : ''
      setResult(`✓ ${total} links imported — ${data.ggswap || 0} GG Swaps, ${data.paidgg || 0} Paid GGs, ${data.ads || 0} Paid Ads, ${data.misc || 0} Miscellaneous${errMsg}`)
      setLinksRows([])
    } finally {
      setImporting(false)
    }
  }

  async function handleImportRevenue() {
    if (revenueRows.length === 0) return
    setImporting(true)
    setResult(null)
    try {
      const res = await fetch('/api/csv-import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rows: revenueRows, model: revenueModel !== 'All Models' ? revenueModel : null, type: 'revenue' }),
      })
      const data = await res.json()
      const modelName = revenueModel !== 'All Models' ? revenueModel : 'all models'
      setResult(`✓ ${data.imported} days of revenue data imported for ${modelName}${data.errors?.length ? ` (${data.errors.length} error${data.errors.length > 1 ? 's' : ''})` : ''}`)
      setRevenueRows([])
    } finally {
      setImporting(false)
    }
  }

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ color: '#FF6B00', fontSize: 48, fontWeight: 800, textTransform: 'uppercase', margin: 0, lineHeight: 1, letterSpacing: -1 }}>CSV IMPORT</h1>
        <p style={{ color: '#ffffff', fontSize: 16, margin: '10px 0 0' }}>Upload tracking link data and revenue reports to populate your dashboard.</p>
      </div>

      {/* Section 1 — Tracking Links */}
      <div style={{ background: '#111111', border: '1px solid #222222', borderRadius: 12, padding: 28, marginBottom: 20 }}>
        <h2 style={{ color: '#ffffff', fontSize: 16, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, margin: '0 0 8px' }}>TRACKING LINKS</h2>
        <p style={{ color: '#888', fontSize: 13, margin: '0 0 20px' }}>
          Upload a CSV of tracking links. NovaTracker will automatically sort each link into the correct tab based on its name.
        </p>

        <div style={{ marginBottom: 16 }}>
          <p style={{ color: '#888', fontSize: 12, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.7 }}>Select Model</p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {MODEL_OPTIONS.map(m => (
              <button key={m} onClick={() => setLinksModel(m)} style={{
                padding: '6px 14px', borderRadius: 999, border: 'none', cursor: 'pointer', fontSize: 13,
                background: linksModel === m ? '#FF6B00' : '#222', color: linksModel === m ? '#fff' : '#888',
              }}>{m}</button>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
          <div {...getLinksRootProps()} style={{
            flex: 1, border: `2px dashed ${isLinksDrag ? '#FF6B00' : '#333'}`, borderRadius: 12,
            padding: '32px 20px', textAlign: 'center', cursor: 'pointer', transition: 'border-color 0.15s',
            background: isLinksDrag ? 'rgba(255,107,0,0.05)' : 'transparent',
          }}>
            <input {...getLinksInputProps()} />
            <p style={{ color: '#888', margin: 0, fontSize: 14 }}>
              {isLinksDrag ? 'Drop the CSV here...' : 'Drag & drop a CSV file, or click to select'}
            </p>
            <p style={{ color: '#555', margin: '8px 0 0', fontSize: 12 }}>Only .csv files accepted</p>
          </div>
          <button onClick={() => downloadCSV(LINKS_TEMPLATE, 'tracking_links_template.csv')} style={{
            background: '#1a1a1a', color: '#888', border: '1px solid #333', borderRadius: 8,
            padding: '12px 16px', fontSize: 13, cursor: 'pointer', whiteSpace: 'nowrap', alignSelf: 'center',
          }}>
            ↓ Template
          </button>
        </div>

        {linksRows.length > 0 && (
          <>
            <div style={{ background: '#1a1a1a', border: '1px solid #333', borderRadius: 8, padding: 16, marginBottom: 16, overflowX: 'auto' }}>
              <p style={{ color: '#888', fontSize: 12, margin: '0 0 10px', textTransform: 'uppercase', letterSpacing: 0.7 }}>Preview (first 5 rows)</p>
              <table style={{ borderCollapse: 'collapse', width: '100%', fontSize: 12 }}>
                <thead>
                  <tr>
                    {Object.keys(linksRows[0]).map(h => (
                      <th key={h} style={{ padding: '6px 10px', color: '#888', textAlign: 'left', borderBottom: '1px solid #333', whiteSpace: 'nowrap' }}>{h}</th>
                    ))}
                    <th style={{ padding: '6px 10px', color: '#FF6B00', textAlign: 'left', borderBottom: '1px solid #333' }}>→ Route</th>
                  </tr>
                </thead>
                <tbody>
                  {linksRows.slice(0, 5).map((row, i) => (
                    <tr key={i}>
                      {Object.values(row).map((v, j) => (
                        <td key={j} style={{ padding: '6px 10px', color: '#ccc', borderBottom: '1px solid #1a1a1a', whiteSpace: 'nowrap' }}>{v}</td>
                      ))}
                      <td style={{ padding: '6px 10px', color: '#FF6B00', borderBottom: '1px solid #1a1a1a', whiteSpace: 'nowrap' }}>
                        {routeLink(row.tracking_link || '')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Categorisation summary */}
            <div style={{ background: '#1a1a1a', border: '1px solid #333', borderRadius: 8, padding: 16, marginBottom: 16 }}>
              <p style={{ color: '#fff', fontSize: 13, fontWeight: 600, margin: '0 0 10px' }}>Categorisation Summary</p>
              <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                {['GG Swap', 'Paid GG', 'Paid Ads (OnlyFinder)', 'Paid Ads (Reddit Ads)', 'Paid Ads (Meta Ads)', 'Miscellaneous'].map(cat => {
                  const count = linksRows.filter(r => routeLink(r.tracking_link || '') === cat).length
                  if (count === 0) return null
                  return (
                    <div key={cat} style={{ background: '#222', borderRadius: 8, padding: '8px 14px' }}>
                      <span style={{ color: '#FF6B00', fontWeight: 700 }}>{count}</span>
                      <span style={{ color: '#888', fontSize: 13, marginLeft: 6 }}>→ {cat}</span>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Misc manual assignment */}
            {linksRows.some(r => routeLink(r.tracking_link || '') === 'Miscellaneous') && (
              <div style={{ background: '#1a1a1a', border: '1px solid #333', borderRadius: 8, padding: 16, marginBottom: 16 }}>
                <p style={{ color: '#fff', fontSize: 13, fontWeight: 600, margin: '0 0 10px' }}>Uncategorised Links — Assign Manually</p>
                {linksRows.map((row, i) => {
                  if (routeLink(row.tracking_link || '') !== 'Miscellaneous') return null
                  return (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
                      <span style={{ color: '#ccc', fontSize: 13, flex: 1 }}>{row.tracking_link}</span>
                      <select value={miscAssignments[i] || 'Miscellaneous'}
                        onChange={e => setMiscAssignments(s => ({ ...s, [i]: e.target.value }))}
                        style={{ background: '#111', border: '1px solid #333', borderRadius: 6, padding: '6px 10px', color: '#fff', fontSize: 13 }}>
                        <option value="GG Swap">GG Swap</option>
                        <option value="Paid GG">Paid GG</option>
                        <option value="Paid Ads">Paid Ads</option>
                        <option value="Miscellaneous">Miscellaneous</option>
                        <option value="Skip">Skip</option>
                      </select>
                    </div>
                  )
                })}
              </div>
            )}

            <button onClick={handleImportLinks} disabled={importing || linksModel === 'All Models'} style={{
              background: linksModel === 'All Models' ? '#333' : '#FF6B00',
              color: linksModel === 'All Models' ? '#888' : '#fff',
              border: 'none', borderRadius: 8, padding: '10px 24px', fontSize: 14, fontWeight: 600, cursor: linksModel === 'All Models' ? 'not-allowed' : 'pointer',
            }}>
              {importing ? 'Importing...' : linksModel === 'All Models' ? 'Select a model first' : `Confirm Import (${linksRows.length} links)`}
            </button>
          </>
        )}
      </div>

      {/* Section 2 — Revenue Report */}
      <div style={{ background: '#111111', border: '1px solid #222222', borderRadius: 12, padding: 28 }}>
        <h2 style={{ color: '#ffffff', fontSize: 16, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, margin: '0 0 8px' }}>REVENUE REPORT</h2>
        <p style={{ color: '#888', fontSize: 13, margin: '0 0 20px' }}>
          Upload a daily revenue CSV exported from Infloww or entered manually. This updates the Revenue Dashboard.
        </p>

        <div style={{ marginBottom: 16 }}>
          <p style={{ color: '#888', fontSize: 12, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.7 }}>Select Model</p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {MODEL_OPTIONS.map(m => (
              <button key={m} onClick={() => setRevenueModel(m)} style={{
                padding: '6px 14px', borderRadius: 999, border: 'none', cursor: 'pointer', fontSize: 13,
                background: revenueModel === m ? '#FF6B00' : '#222', color: revenueModel === m ? '#fff' : '#888',
              }}>{m}</button>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
          <div {...getRevRootProps()} style={{
            flex: 1, border: `2px dashed ${isRevDrag ? '#FF6B00' : '#333'}`, borderRadius: 12,
            padding: '32px 20px', textAlign: 'center', cursor: 'pointer', transition: 'border-color 0.15s',
            background: isRevDrag ? 'rgba(255,107,0,0.05)' : 'transparent',
          }}>
            <input {...getRevInputProps()} />
            <p style={{ color: '#888', margin: 0, fontSize: 14 }}>
              {isRevDrag ? 'Drop the CSV here...' : 'Drag & drop a CSV file, or click to select'}
            </p>
            <p style={{ color: '#555', margin: '8px 0 0', fontSize: 12 }}>Only .csv files accepted</p>
          </div>
          <button onClick={() => downloadCSV(REVENUE_TEMPLATE, 'revenue_template.csv')} style={{
            background: '#1a1a1a', color: '#888', border: '1px solid #333', borderRadius: 8,
            padding: '12px 16px', fontSize: 13, cursor: 'pointer', whiteSpace: 'nowrap', alignSelf: 'center',
          }}>
            ↓ Template
          </button>
        </div>

        {revenueRows.length > 0 && (
          <>
            <div style={{ background: '#1a1a1a', border: '1px solid #333', borderRadius: 8, padding: 16, marginBottom: 16, overflowX: 'auto' }}>
              <p style={{ color: '#888', fontSize: 12, margin: '0 0 10px', textTransform: 'uppercase', letterSpacing: 0.7 }}>Preview (first 5 rows)</p>
              <table style={{ borderCollapse: 'collapse', width: '100%', fontSize: 12 }}>
                <thead>
                  <tr>
                    {Object.keys(revenueRows[0]).map(h => (
                      <th key={h} style={{ padding: '6px 10px', color: '#888', textAlign: 'left', borderBottom: '1px solid #333' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {revenueRows.slice(0, 5).map((row, i) => (
                    <tr key={i}>
                      {Object.values(row).map((v, j) => (
                        <td key={j} style={{ padding: '6px 10px', color: '#ccc', borderBottom: '1px solid #1a1a1a' }}>{v}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button onClick={handleImportRevenue} disabled={importing} style={{
              background: '#FF6B00', color: '#fff', border: 'none', borderRadius: 8,
              padding: '10px 24px', fontSize: 14, fontWeight: 600, cursor: 'pointer',
            }}>
              {importing ? 'Importing...' : `Confirm Import (${revenueRows.length} rows)`}
            </button>
          </>
        )}
      </div>

      {result && (
        <div style={{ background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.3)', borderRadius: 8, padding: '14px 20px', marginTop: 20 }}>
          <p style={{ color: '#22C55E', fontSize: 14, margin: 0 }}>{result}</p>
        </div>
      )}
    </div>
  )
}
