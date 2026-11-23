import { createHash } from 'crypto'
import { getSupabaseAdmin as getSupabase } from '@/lib/supabase'

const FANSLY_CLIENT_ID = '0d3633c7-70f9-4291-a0f3-e95b68b89572'

function fanslyHeaders(token: string) {
  const ts = Date.now().toString()
  const check = createHash('md5')
    .update(FANSLY_CLIENT_ID.replace(/-/g, '').toLowerCase() + ts + '0200000')
    .digest('hex')
  return {
    'authorization':       token,
    'fansly-client-id':    FANSLY_CLIENT_ID,
    'fansly-client-ts':    ts,
    'fansly-client-check': check,
    'origin':  'https://fansly.com',
    'referer': 'https://fansly.com/',
    'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  }
}

export async function GET() {
  const sb = getSupabase()

  // List all Fansly accounts and their token status
  const { data: accts } = await sb
    .from('accounts')
    .select('id, platform, persona_name, fansly_token, creators(name)')
    .in('platform', ['fansly_1st', 'fansly_2nd', 'fansly_3rd'])
    .eq('active', true)

  const accountSummary = (accts ?? []).map((a: Record<string, unknown>) => ({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    name: (a.creators as any)?.name ?? a.persona_name ?? 'unknown',
    platform: a.platform,
    has_token: !!(a.fansly_token as string | null),
    token_prefix: (a.fansly_token as string | null)?.slice(0, 12) ?? null,
  }))

  // Test the first account with a token against the real API
  const withToken = (accts ?? []).find((a: Record<string, unknown>) => a.fansly_token)
  if (!withToken) {
    return Response.json({ accounts: accountSummary, api_test: null, error: 'No accounts have a fansly_token stored' })
  }

  const token = withToken.fansly_token as string
  const hdrs  = fanslyHeaders(token)

  const url = `https://apiv3.fansly.com/api/v1/account/wallets/earnings/transactions?before=&after=&limit=10&offset=0&ngsw-bypass=true`
  const res = await fetch(url, { headers: hdrs })
  const rawText = await res.text()

  let parsed: unknown = null
  try { parsed = JSON.parse(rawText) } catch { /* not JSON */ }

  return Response.json({
    accounts: accountSummary,
    api_test: {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      account: (withToken.creators as any)?.name ?? withToken.persona_name,
      status: res.status,
      ok: res.ok,
      headers_sent: { ...hdrs, authorization: `${token.slice(0, 12)}…` },
      response_keys: parsed && typeof parsed === 'object' ? Object.keys(parsed as object) : null,
      response_preview: rawText.slice(0, 800),
    }
  })
}
