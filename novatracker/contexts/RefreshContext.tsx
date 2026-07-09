'use client'

/**
 * Global refresh context — keeps every page in sync across all users.
 *
 * Three mechanisms, in order of speed:
 *   1. Supabase Realtime — instant push the moment any row changes in the DB
 *   2. Visibility change  — refetch when the user switches back to this tab
 *   3. 30-second poll     — safety net in case realtime is unavailable
 *
 * Usage in any page:
 *   const refreshKey = useRefreshKey()
 *   useEffect(() => { loadData() }, [loadData, refreshKey])
 */

import { createContext, useContext, useState, useEffect, ReactNode } from 'react'
import { getSupabase } from '@/lib/supabase'

const RefreshContext = createContext(0)

export function RefreshProvider({ children }: { children: ReactNode }) {
  const [key, setKey] = useState(0)

  useEffect(() => {
    const bump = () => setKey(k => k + 1)
    const sb   = getSupabase()

    // ── 1. Supabase Realtime — subscribe to every table in the public schema
    const channel = sb
      .channel('nova-global-refresh')
      .on('postgres_changes', { event: '*', schema: 'public' }, bump)
      .subscribe()

    // ── 2. Tab visibility — fire when the user switches back to the tab
    const onVis = () => { if (document.visibilityState === 'visible') bump() }
    document.addEventListener('visibilitychange', onVis)

    // ── 3. Polling fallback every 30 seconds
    const timer = setInterval(bump, 30_000)

    return () => {
      sb.removeChannel(channel)
      document.removeEventListener('visibilitychange', onVis)
      clearInterval(timer)
    }
  }, [])

  return (
    <RefreshContext.Provider value={key}>
      {children}
    </RefreshContext.Provider>
  )
}

export const useRefreshKey = () => useContext(RefreshContext)
