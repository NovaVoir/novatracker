import { useEffect, useRef } from 'react'
import { getSupabase } from '@/lib/supabase'

/**
 * Keeps page data fresh in three ways:
 *  1. Supabase Realtime — instant push when any of the watched tables change in the DB
 *  2. Visibility change — refetch the moment the user switches back to this tab
 *  3. Polling interval  — refetch every `intervalMs` ms as a safety net
 *
 * Usage:
 *   useRealtimeRefresh(loadData, ['model_tracking_links', 'internal_swaps_completions'])
 */
export function useRealtimeRefresh(
  refetch: () => void,
  tables: string[],
  intervalMs = 30_000,
) {
  // Keep a stable ref to refetch so we don't need it in effect deps
  const refetchRef = useRef(refetch)
  useEffect(() => { refetchRef.current = refetch }, [refetch])

  useEffect(() => {
    if (tables.length === 0) return

    // ── 1. Supabase Realtime subscription ──────────────────────────────────────
    const sb = getSupabase()
    const channel = sb.channel(`realtime-refresh-${tables.join('-')}`)

    for (const table of tables) {
      channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table },
        () => refetchRef.current(),
      )
    }

    channel.subscribe()

    // ── 2. Visibility change ───────────────────────────────────────────────────
    function onVisibility() {
      if (document.visibilityState === 'visible') refetchRef.current()
    }
    document.addEventListener('visibilitychange', onVisibility)

    // ── 3. Polling fallback ────────────────────────────────────────────────────
    const timer = setInterval(() => refetchRef.current(), intervalMs)

    return () => {
      sb.removeChannel(channel)
      document.removeEventListener('visibilitychange', onVisibility)
      clearInterval(timer)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intervalMs, tables.join(',')])
}
