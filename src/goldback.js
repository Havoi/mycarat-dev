// Preview only. Balances and redemption amounts use integer rupees.
// The loyalty service can replace this fixture and return a validated debit.
export const pointsPerRupee = 100
export const earnPercent = 2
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
  return {entries, available, points:available*pointsPerRupee}
}

export function rewardTotals(total, available, selected = 0) {
  const eligible = Number.isSafeInteger(total) && total > 0
  const limit = eligible ? Math.max(0,Math.min(total,available)) : 0
  const used = Number.isSafeInteger(selected) ? Math.max(0,Math.min(limit,selected)) : 0
  const due = eligible ? total-used : total
  const earn = eligible ? Math.floor(due * earnPercent / 100) : 0
  return {limit,used,due,earn}
}

export function orderRewards(order,totals) {
  const meta = {date:new Date(order.created).toISOString(), order:order.id}
  const title = order.lines[0]?.name || 'Jewellery order'
  return [
    {...meta,title, amount:totals.earn},
    {...meta,title:'Used on '+title, amount:-totals.used},
  ].filter(entry => entry.amount)
}

export const pointsLabel = rupees => (rupees*pointsPerRupee).toLocaleString('en-IN') + ' points'
