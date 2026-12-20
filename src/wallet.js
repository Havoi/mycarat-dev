import {icon, breadcrumbs, escapeHTML as esc, href, money} from './view.js'
import {bagEstimate, rewardsBalance, watchBag} from './commerce.js'
import {contextFor, paymentPreferences} from './value.js'
import {pointsLabel, rewardTotals} from './goldback.js'

import {redeemSheet} from './redemption.js'
const date = new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Kolkata'})

function entryMarkup(entry) {
  const credit = entry.amount > 0
  return `<li class="reward-row">
    <div class="reward-glyph ${credit?'':'reward-glyph--spent'}">${icon(credit?'shine':'bag',18)}</div>
    <div><strong>${esc(entry.title)}</strong>
      <small>${date.format(new Date(entry.date))} · ${esc(entry.order || '')}</small></div>
    <div><strong>${credit?'+':'−'}${money(Math.abs(entry.amount))}</strong>
      <small>${credit?'Earned':'Redeemed'}</small></div>
  </li>`
}

export function mountWallet(container,{products,route,notify}) {
  let filter = 'all'
  function draw() {
    const {available,entries,membership} = rewardsBalance()
    const bag = bagEstimate(products)
    const ctx = contextFor(route,products,bag)
    const totals = rewardTotals(bag,available,paymentPreferences().goldback,membership.current.rate)
    const used = totals.used
    const source = route.params.get('from')==='account'?'#/account':bag!==0?'#/bag':'#/shop'
    const action = used ? 'Edit redemption' : 'Redeem GoldBack'
    container.innerHTML=`<div class="shell goldback-page">
      ${breadcrumbs([['Home','#/'],['Account','#/account'],['GoldBack wallet']])}
      <header class="wallet-head"><h1>GoldBack <em>wallet</em></h1><span class="preview-tag">Preview</span></header>
      <div class="wallet-layout">
        <section aria-label="Available GoldBack">
          <div class="goldback-card">
            <div class="coin-portrait" aria-hidden="true"><span class="bloom-object bloom-coins"></span>${icon('shine',17)}${icon('shine',10)}</div>
            <p>Available GoldBack</p>
            <strong class="wallet-balance">${money(available)}</strong>
            <span class="wallet-points">${pointsLabel(available)}</span>
            <button class="button" data-redeem>${action} ${icon('arrow',19)}</button>
          </div>
          ${used?`<a class="wallet-applied" href="#/bag">${icon('tick',17)} ${money(used)} applied · View bag ${icon('right',15)}</a>`:''}
          <div class="wallet-hint">
            <p>${used ? `Bag subtotal ${money(bag)} · ${money(totals.due)} after GoldBack. Your balance changes when you confirm the preview order.` :
              ctx.piece && bag===0 && ctx.amount ? 'Add your chosen piece to the bag to redeem GoldBack.' : '100 points take ₹1 off your next purchase.'}</p>
            <a class="text-link" href="${esc(href('#/services/goldback',ctx.query))}">How GoldBack works ${icon('right',14)}</a>
          </div>
          ${ctx.piece?ctx.markup:`<a class="wallet-back" href="${esc(source)}">${icon('left',16)}${source==='#/account'?'Back to account':source==='#/bag'?'Back to bag':'Browse jewellery'}</a>`}
        </section>
        <section class="activity" aria-labelledby="activity-title">
          <h2 id="activity-title">Activity</h2>
          <div class="activity-switch" role="group" aria-label="Filter activity">
            ${[['all','All'],['earned','Earned'],['used','Redeemed']].map(([key,label])=>`<button type="button" data-activity="${key}" aria-pressed="${key===filter}">${label}</button>`).join('')}
          </div>
          <ul class="reward-history" aria-live="polite"></ul>
          <p class="reward-note">Sample balance and activity on this device.</p>
        </section>
      </div></div>`
    const list = container.querySelector('.reward-history')
    function rows() {
      list.innerHTML = entries.filter(entry=>filter==='all'||(filter==='earned'?entry.amount>0:entry.amount<0)).map(entryMarkup).join('') || '<li>No activity yet.</li>'
      container.querySelectorAll('[data-activity]').forEach(button=>button.setAttribute('aria-pressed',button.dataset.activity===filter))
    }
    container.querySelectorAll('[data-activity]').forEach(b=>b.onclick=()=>{filter=b.dataset.activity; rows()})
    container.querySelector('[data-redeem]').onclick=()=>redeemSheet(container,{context:ctx,readBalance:rewardsBalance,readTotal:()=>bagEstimate(products),after:message=>{
      draw()
      container.querySelector('.wallet-applied, [data-redeem]')?.focus({preventScroll:true})
      notify(message)
    }})
    rows()
  }
  draw()
  return watchBag(()=>{
    const dialog=container.querySelector('.redeem-panel[open]')
    if(!dialog)return draw()
    // Keep the open form intact. On dismissal, refresh only if this wallet is still mounted.
    const wallet=container.querySelector('.wallet-layout')
    dialog.onclose=()=>{
      if(!wallet?.isConnected)return
      draw()
      container.querySelector('[data-redeem]').focus({preventScroll:true})
    }
  })
}
