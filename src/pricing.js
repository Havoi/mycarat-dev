import {products as inventory} from './catalogue.js'
import {snapshot} from './quote-data.js'

export const catalogueDate = '17 December 2026'
export const products = inventory.map(piece => ({
  ...piece,
  // All budget filters and discovery entry points use the same displayed starting figure.
  price: snapshot[piece.id]?.byRequest?null:snapshot[piece.id]?.lab ?? piece.price,
  byRequest: snapshot[piece.id]?.byRequest===true,
}))

export const gradeNames = ['Classic', 'Radiant', 'Exquisite', 'Masterpiece']
export const grades = {
  lab: [['FG VS','E VS1'],['EF VS','E VVS2'],['EF VVS','E VVS1'],['EF VVS','D VVS1']],
  natural: [['GH VS','H VS2'],['FG VS','H VS1'],['FG VS','H VVS2'],['EF VVS','F VS2']],
}
export const originName = (origin, product) => product.material === 'gold' ? 'Gold' : origin === 'natural' ? 'Natural' : 'Lab-grown'
export const priceOptions = product => snapshot[product.id] || {}
export const hasDiamonds = (product, preferences) => product.material !== 'gold' && preferences?.stone !== 'None'

function individualQuote(product,origin,tier) {
  return {product:product.id,currency:'INR',basis:'request',date:catalogueDate,origin,tier,total:null,components:[],review:[]}
}

// Pure, synchronous read model for listing, compare, bag, receipts and offline use.
// Published totals anchor 18 KT. Other purities use a marked preview estimate.
export function quoteFor(product, {origin,preferences = {}} = {}) {
  const row = priceOptions(product)
  const gold = product.material === 'gold'
  // Removing the stones changes the setting itself. The pictured gold weight,
  // making charges and tax cannot be used to price that design.
  if (!gold && !hasDiamonds(product,preferences)) return individualQuote(product,'',null)
  const key = origin === 'natural' && !gold ? 'natural' : 'lab'
  const tier = gold ? 0 : Math.max(0, gradeNames.indexOf(preferences.grade))
  const prices = row[key+'Grades']
  // A different purity cannot be estimated without a gold component.
  const missingGold = preferences.purity && preferences.purity!=='18 KT' && !row[key+'Detail']
  if (row.byRequest || missingGold || (tier && !prices?.[tier])) return individualQuote(product,key,tier)
  const publishedBase = row[key] ?? product.price
  const publishedDetail = row[key+'Detail']
  let detail = publishedDetail
  let adjustment = 0
  const purity = Number(/^(9|14|18|22) KT$/.exec(preferences.purity)?.[1])
  if (purity && detail?.kt && purity !== detail.kt) {
    // Example metal replacement. Keep stone grade and making fixed.
    const gold = Math.round(detail.gold * purity / detail.kt)
    const taxDelta = Math.round((gold-detail.gold) * .03)
    adjustment = gold-detail.gold+taxDelta
    detail = {...detail, kt:purity, rate:Math.round(detail.rate*purity/detail.kt), gold, tax:detail.tax+taxDelta}
  }
  const base = publishedBase + adjustment
  const total = (prices?.[tier] ?? publishedBase) + adjustment
  const review = []
  if (preferences.purity && preferences.purity !== (publishedDetail?.kt || 18)+' KT') review.push('gold purity')
  if (preferences.engraving) review.push('engraving')
  if (preferences.shape) review.push('stone shape')
  if (preferences.stone && preferences.stone !== 'None') review.push('stone colour')
  if (preferences.manual) review.push('custom grade')
  if (preferences.size || preferences.measurement) review.push('fit')
  const components = []
  if (detail) {
    components.push({name:detail.kt+' KT gold',note:detail.grams.toFixed(2)+' g',amount:detail.gold})
    if (detail.stones) components.push({name:'Stones',note:detail.carats ? detail.carats+' ct' : '',amount:detail.stones})
    components.push({name:'Making & logistics',amount:detail.making},{name:'GST',amount:detail.tax})
    const diff = base - components.reduce((v,c)=>v+c.amount,0)
    if (diff) components.push({name:'Rounding',amount:diff})
  } else components.push({name:'Catalogue price',amount:base})
  if (total !== base) components.push({name:gradeNames[tier]+' grade',note:'Incl. tax',amount:total-base})
  return {product:product.id, currency:'INR', basis:adjustment?'preview':'snapshot', date:catalogueDate, origin:key, tier, total, base, review, detail, components}
}

// Replace this provider at the integration boundary, never in a click handler.
// It receives only quote inputs, never a photo, contact address or the inscription.
export function quoteRequest(product, selection) {
  const p = selection.preferences || {}
  const diamonds = hasDiamonds(product,p)
  return {id:product.id, variant:product.finishes.find(f=>f.id===selection.metal)?.variantId,
    origin:diamonds ? selection.origin || 'lab' : '', size:p.size, measurement:p.measurement, purity:p.purity,
    ...(diamonds ? {grade:p.grade, shape:p.shape, manual:p.manual} : {}),
    stone:p.stone, engravingLength:p.engraving?.length || 0, script:p.script}
}
export function quoteReader(load = async (request,{product,selection}) => quoteFor(product,selection)) {
  let revision=0, controller
  const cache = new Map()
  function cancel() { revision++; controller?.abort() }
  return {cancel, async read(product,selection,render) {
    cancel()
    const seq=revision
    const request=quoteRequest(product,selection)
    const key=JSON.stringify(request)
    if (cache.has(key)) return render({quote:cache.get(key)})
    controller=new AbortController()
    const signal=controller.signal
    render({pending:true})
    try {
      const quote=await load(request,{signal,product,selection})
      if (revision!==seq) return
      if (quote?.product!==product.id || quote.currency!=='INR' || (quote.basis==='request'?quote.total!==null:(!Number.isFinite(quote.total) || quote.total<=0))) throw new Error('Invalid quote')
      cache.set(key,quote)
      render({quote})
    } catch (e) {
      if (revision===seq && !signal.aborted) render({error:true})
    }
  }}
}
