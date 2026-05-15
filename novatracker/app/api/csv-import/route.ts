import { NextRequest } from 'next/server'
import { supabase } from '@/lib/supabase'
import { format } from 'date-fns'

function routeLink(trackingLink: string): 'Paid GG' | 'GG Swap' | 'Paid Ads (OnlyFinder)' | 'Paid Ads (Reddit Ads)' | 'Paid Ads (Meta Ads)' | 'Miscellaneous' {
  const t = trackingLink.toUpperCase()
  if (t.startsWith('💰GG-') || t.includes('GG-') && !t.includes('GG SWAP')) return 'Paid GG'
  if (t.startsWith('GG SWAP') || t.includes('GG SWAP')) return 'GG Swap'
  if (t.includes('ONLYFINDER')) return 'Paid Ads (OnlyFinder)'
  if (t.includes('REDDIT')) return 'Paid Ads (Reddit Ads)'
  if (t.includes('META')) return 'Paid Ads (Meta Ads)'
  return 'Miscellaneous'
}

export async function POST(request: NextRequest) {
  const body = await request.json()
  const { rows, model, type } = body

  if (type === 'revenue') {
    const results = { imported: 0, errors: [] as string[] }
    for (const row of rows) {
      const { error } = await supabase.from('revenue_daily').upsert({
        date: row.date,
        model: model !== 'All Models' ? model : null,
        of_main: parseFloat(row.of_main) || 0,
        of_creator: parseFloat(row.of_creator) || 0,
        fansly: parseFloat(row.fansly) || 0,
      }, { onConflict: 'date,model' })
      if (error) results.errors.push(`Row ${row.date}: ${error.message}`)
      else results.imported++
    }
    return Response.json(results)
  }

  const results = {
    paidgg: 0,
    ggswap: 0,
    ads: 0,
    misc: 0,
    errors: [] as string[],
  }

  for (const row of rows) {
    const dest = routeLink(row.tracking_link || '')
    const now = format(new Date(), 'yyyy-MM-dd')

    try {
      if (dest === 'Paid GG') {
        const { error } = await supabase.from('paidgg').insert({
          provider_name: row.partner_or_provider || row.tracking_link,
          model,
          tracking_link: row.tracking_link,
          amount_spent: parseFloat(row.amount_spent) || 0,
          subs_promised: parseInt(row.subs_agreed_receive) || 0,
          subs_received: parseInt(row.subs_received) || 0,
          start_date: row.start_date || now,
          page_size: parseInt(row.page_size) || null,
          status: row.status || 'active',
        })
        if (error) results.errors.push(`${row.tracking_link}: ${error.message}`)
        else results.paidgg++
      } else if (dest === 'GG Swap') {
        const { error } = await supabase.from('swaps').insert({
          partner_name: row.partner_or_provider || row.tracking_link,
          model,
          tracking_link: row.tracking_link,
          subs_agreed_receive: parseInt(row.subs_agreed_receive) || 0,
          subs_agreed_deliver: parseInt(row.subs_agreed_deliver) || 0,
          subs_received: parseInt(row.subs_received) || 0,
          subs_delivered: parseInt(row.subs_delivered) || 0,
          start_date: row.start_date || now,
          page_size: parseInt(row.page_size) || null,
          status: row.status || 'active',
        })
        if (error) results.errors.push(`${row.tracking_link}: ${error.message}`)
        else results.ggswap++
      } else if (dest.startsWith('Paid Ads')) {
        const platform = dest === 'Paid Ads (OnlyFinder)' ? 'OnlyFinder'
          : dest === 'Paid Ads (Reddit Ads)' ? 'Reddit Ads'
          : dest === 'Paid Ads (Meta Ads)' ? 'Meta Ads' : 'Other'
        const { error } = await supabase.from('ads').insert({
          campaign_name: row.tracking_link,
          platform,
          model,
          tracking_link: row.tracking_link,
          total_spent: parseFloat(row.amount_spent) || 0,
          subs_received: parseInt(row.subs_received) || 0,
          start_date: row.start_date || now,
          status: row.status || 'active',
        })
        if (error) results.errors.push(`${row.tracking_link}: ${error.message}`)
        else results.ads++
      } else {
        const { error } = await supabase.from('miscellaneous').insert({
          tracking_link: row.tracking_link,
          model,
          imported_date: now,
          partner_or_provider: row.partner_or_provider,
          amount_spent: parseFloat(row.amount_spent) || 0,
          subs_received: parseInt(row.subs_received) || 0,
          subs_delivered: parseInt(row.subs_delivered) || 0,
          subs_agreed_receive: parseInt(row.subs_agreed_receive) || 0,
          subs_agreed_deliver: parseInt(row.subs_agreed_deliver) || 0,
          start_date: row.start_date || now,
          page_size: parseInt(row.page_size) || null,
          status: row.status || 'active',
        })
        if (error) results.errors.push(`${row.tracking_link}: ${error.message}`)
        else results.misc++
      }
    } catch (err) {
      results.errors.push(`${row.tracking_link}: ${String(err)}`)
    }
  }

  return Response.json(results)
}
