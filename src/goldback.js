// Preview only. Balances and redemption amounts use integer rupees.
// The loyalty service can replace this fixture and return a validated debit.
export const pointsPerRupee = 100
// Example eligible spend for the member shown in the preview. This and the
// loyalty period come from the member profile once the service is connected.
export const levels = [
  {name:'Bronze',minimum:0,rate:1,perks:'Birthday points and early sale access.'},
  {name:'Silver',minimum:50000,rate:2,perks:'Bronze perks, one free resizing a year, priority support and member previews.'},
  {name:'Gold',minimum:200000,rate:3,perks:'Silver perks, a free annual cleaning, a design consultation, a dedicated adviser and first access to new collections.'},
]
const openingSpend=87000

export function membership(spend) {
  const current=levels.reduce((found,tier)=>spend>=tier.minimum?tier:found,levels[0])
  const next=levels[levels.indexOf(current)+1]
  return {current,next,spend}
}
export const earnedValue=(amount,rate)=>Math.floor(amount*rate/100)
const openingActivity = [
  {title:'Baguette half eternity ring', date:'2026-12-14', amount:780, order:'MC-1028'},
  {title:'Used on a tennis bracelet', date:'2026-11-28', amount:-500, order:'MC-1007'},
  {title:'Pear diamond pendant', date:'2026-10-09', amount:550, order:'MC-0982'},
  {title:'Diamond stud earrings', date:'2026-08-22', amount:410, order:'MC-0916'},
]

export function goldback(activity = []) {
  const entries = [...activity, ...openingActivity].filter(entry =>
    Number.isSafeInteger(entry?.amount) && entry.amount !== 0 && typeof entry.title === 'string' &&
    Number.isFinite(Date.parse(entry.date)))
  const available = Math.max(0,entries.reduce((sum,item) => sum + item.amount,0))
  const spend=entries.reduce((sum,entry)=>Number.isSafeInteger(entry.eligibleSpend)&&entry.eligibleSpend>0
    ? sum+entry.eligibleSpend : sum,openingSpend)
  return {entries, available, points:available*pointsPerRupee, membership:membership(spend)}
}

export function rewardTotals(total, available, selected = 0, rate=membership(openingSpend).current.rate) {
  const eligible = Number.isSafeInteger(total) && total > 0
  const limit = eligible ? Math.max(0,Math.min(total,available)) : 0
  const used = Number.isSafeInteger(selected) ? Math.max(0,Math.min(limit,selected)) : 0
  const due = eligible ? total-used : total
  const earn = eligible ? earnedValue(due,rate) : 0
  return {limit,used,due,earn}
}

export function orderRewards(order,totals) {
  const meta = {date:new Date(order.created).toISOString(), order:order.id}
  const title = order.lines[0]?.name || 'Jewellery order'
  return [
    {...meta,title, amount:totals.earn, eligibleSpend:totals.due},
    {...meta,title:'Used on '+title, amount:-totals.used},
  ].filter(entry => entry.amount)
}

export const pointsLabel = rupees => (rupees*pointsPerRupee).toLocaleString('en-IN') + ' points'
