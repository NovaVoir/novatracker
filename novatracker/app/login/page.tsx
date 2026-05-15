'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function LoginPage() {
  const router = useRouter()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      })

      if (res.ok) {
        router.push('/dashboard')
        router.refresh()
      } else {
        const data = await res.json()
        setError(data.error || 'Invalid credentials')
      }
    } catch {
      setError('Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: '#0a0a0a' }}>
      <div className="w-full max-w-sm">
        <div className="text-center mb-10">
          <h1 style={{ color: '#FF6B00', fontSize: 40, fontWeight: 800, letterSpacing: 2 }}>
            NOVATRACKER
          </h1>
          <p style={{ color: '#888888', marginTop: 8, fontSize: 14 }}>
            Agency Command Centre
          </p>
        </div>

        <form onSubmit={handleSubmit} style={{
          background: '#111111',
          border: '1px solid #222222',
          borderRadius: 12,
          padding: 32,
        }}>
          <div style={{ marginBottom: 20 }}>
            <label style={{ display: 'block', color: '#888888', fontSize: 12, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 1 }}>
              Username
            </label>
            <input
              type="text"
              value={username}
              onChange={e => setUsername(e.target.value)}
              required
              autoComplete="username"
              style={{
                width: '100%',
                background: '#1a1a1a',
                border: '1px solid #333333',
                borderRadius: 8,
                padding: '12px 14px',
                color: '#ffffff',
                fontSize: 14,
                outline: 'none',
              }}
              onFocus={e => (e.target.style.borderColor = '#FF6B00')}
              onBlur={e => (e.target.style.borderColor = '#333333')}
            />
          </div>

          <div style={{ marginBottom: 24 }}>
            <label style={{ display: 'block', color: '#888888', fontSize: 12, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 1 }}>
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              style={{
                width: '100%',
                background: '#1a1a1a',
                border: '1px solid #333333',
                borderRadius: 8,
                padding: '12px 14px',
                color: '#ffffff',
                fontSize: 14,
                outline: 'none',
              }}
              onFocus={e => (e.target.style.borderColor = '#FF6B00')}
              onBlur={e => (e.target.style.borderColor = '#333333')}
            />
          </div>

          {error && (
            <p style={{ color: '#EF4444', fontSize: 13, marginBottom: 16, textAlign: 'center' }}>
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{
              width: '100%',
              background: '#FF6B00',
              color: '#ffffff',
              border: 'none',
              borderRadius: 8,
              padding: '13px',
              fontSize: 14,
              fontWeight: 600,
              cursor: loading ? 'not-allowed' : 'pointer',
              opacity: loading ? 0.7 : 1,
              transition: 'opacity 0.15s',
            }}
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  )
}
