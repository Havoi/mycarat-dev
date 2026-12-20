import {gradeNames,quoteFor,originName} from './pricing.js'

export const purityChoices=['9 KT','14 KT','18 KT','22 KT']
export const validBudget = amount => Number.isSafeInteger(amount) && amount > 0 && amount <= 99999999

// Keep the same design and finish. Prefer changing one choice over several,
// then choose the estimate nearest the target without exceeding it.
export function budgetSuggestion(product,selection,cap) {
  if (!validBudget(cap)) return null
  const {preferences={}} = selection
  const quote = quoteFor(product,selection)
  if(!quote.total) return null
  const budget=String(cap)
  const current=quote.total<=cap ? {next:{...selection,preferences:{...preferences,budget}},amount:quote.total,changes:0} : null
  if (current && (!quote.tier || !quote.detail)) return current
  const purity = preferences.purity || '18 KT'
  const grade = preferences.grade || 'Classic'
  const origin = product.material==='gold'?'':selection.origin||'lab'
  const origins = current || product.material==='gold' ? [origin] : ['lab','natural']
  const purities = quote.detail?purityChoices:[purity]
  const tiers = product.material==='gold'?['Classic']:gradeNames
  const matches=[]
  for (const from of origins) for (const kt of purities) for (const tier of tiers) {
    if (gradeNames.indexOf(tier)>gradeNames.indexOf(grade)) continue
    // If the current price fits, only look for a higher-purity alternative.
    if (current ? parseInt(kt)<=parseInt(purity) : parseInt(kt)>parseInt(purity)) continue
    const options = {...preferences,grade:tier,purity:kt,budget}
    if (tier==='Classic') delete options.grade
    if (kt==='18 KT') delete options.purity
    if (tier!==grade || from!==origin) delete options.manual
    const next = {...selection,origin:from,preferences:options}
    const amount = quoteFor(product,next).total
    if (!amount || amount>cap) continue
    const changes = Number(from!==origin)+Number(tier!==grade)+Number(kt!==purity)
    matches.push({next,amount,changes})
  }
  const best=current || matches.sort((a,b)=>a.changes-b.changes || b.amount-a.amount)[0]
  if (!best) return null
  // Offer a single trade-off at the same origin. Prefer the highest purity
  // that fits, then the highest available grade at that purity.
  const ktOf = match => parseInt(match.next.preferences.purity || '18 KT')
  const gradeOf = match => gradeNames.indexOf(match.next.preferences.grade || 'Classic')
  const alternative=matches.filter(m=>m.next.origin===(best.next.origin||'lab') && ktOf(m)>ktOf(best))
    .sort((a,b)=>ktOf(b)-ktOf(a) || gradeOf(b)-gradeOf(a))[0]
  return alternative && gradeOf(alternative)<gradeOf(best) ? {...best,alternative} : best
}

export function budgetChanges(piece,selection,next) {
  const previous=selection.preferences||{}
  const chosen=next.preferences||{}
  const changes=[]
  if ((previous.purity||'18 KT')!==(chosen.purity||'18 KT')) {
    changes.push(`${chosen.purity||'18 KT'} gold instead of ${previous.purity||'18 KT'}`)
  }
  if (piece.material!=='gold') {
    const stones=originName(next.origin,piece)
    const start=originName(selection.origin,piece)
    if (start!==stones) changes.push(`${stones} diamonds instead of ${start.toLowerCase()}`)
    const was=previous.manual||previous.grade||'Classic'
    const grade=chosen.manual||chosen.grade||'Classic'
    if(was!==grade) changes.push(`${grade} grade instead of ${was}`)
  }
  return changes
}
