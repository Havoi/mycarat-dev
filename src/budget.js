import {gradeNames,quoteFor} from './pricing.js'

export const purityChoices=['9 KT','14 KT','18 KT','22 KT']

// Keep the same design and finish. Prefer changing one choice over several,
// then choose the estimate nearest the target without exceeding it.
export function budgetSuggestion(product,selection,cap) {
  if (!Number.isSafeInteger(cap)||cap<=0) return null
  const {preferences={},origin} = selection
  const quote = quoteFor(product,selection)
  if(!quote.total) return null
  const purity = preferences.purity || '18 KT'
  const grade = preferences.grade || 'Classic'
  const origins = product.material==='gold'?['']:['lab','natural']
  const purities = quote.detail?purityChoices:[purity]
  const tiers = product.material==='gold'?['Classic']:gradeNames
  let best
  for (const from of origins) for (const kt of purities) for (const tier of tiers) {
    const options = {...preferences,grade:tier,purity:kt}
    if (gradeNames.indexOf(tier)>gradeNames.indexOf(grade) || parseInt(kt)>parseInt(purity)) continue
    if (tier==='Classic') delete options.grade
    if (kt==='18 KT') delete options.purity
    if (tier!==grade || from!==origin) delete options.manual
    const next = {...selection,origin:from,preferences:options}
    const amount = quoteFor(product,next).total
    if (!amount || amount>cap) continue
    const changes = Number(from!==origin)+Number(tier!==grade)+Number(kt!==purity)
    if (!best || changes<best.changes || (changes===best.changes&&amount>best.amount)) {
      best={next,amount,changes}
    }
  }
  return best || null
}
