import {icon, escapeHTML as esc, money, href, breadcrumbs} from './view.js'
import {quoteFor} from './pricing.js'

const methods = ['UPI','Card','Net banking','Monthly payments']
const fulfilment = [
  ['Order confirmed','Your design, finish and size are recorded.'],
  ['In the workshop','The jeweller sets the stones and polishes the piece.'],
  ['Quality check','The settings, size and finish are checked before packing.'],
  ['Dispatched','Your parcel is on its way by insured delivery.'],
  ['Delivered','Find care instructions or request help with the fit.'],
]

export function deliveryEstimate(start = Date.now()) {
  const format = new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',timeZone:'Asia/Kolkata'})
  function after(days) {
    const day = new Date(start)
    while (days) {
      day.setUTCDate(day.getUTCDate()+1)
      if (![0,6].includes(day.getUTCDay())) days--
    }
    return format.format(day)
  }
  return after(12)+' – '+after(19)
}

export function schedule(lines,products,due,isSplit=false) {
  if (!Number.isSafeInteger(due) || due < 0) return null
  const stones = lines.reduce((sum,line) => {
    const piece = products.find(p=>p.id===line.id)
    if (!piece) return sum
    const quote = quoteFor(piece,line)
    if (!quote.detail?.stones) return sum
    const stonePortion = quote.detail.stones * 1.03 + (quote.total - quote.base)
    return sum + Math.max(0,stonePortion) * line.qty
  },0)
  const remainder = Math.min(Math.max(0,due-1),Math.round(stones/2))
  const later = isSplit ? remainder : 0
  return {now:due-later,later,canSplit:remainder>0}
}

export function checkoutSteps(at) {
  return `<ol class="request-steps preview-steps" aria-label="Checkout progress">
    ${[['Bag','#/bag'],['Delivery','#/checkout'],['Payment','#/checkout?step=payment'],['Review','#/checkout?step=confirm']].map(([label,url],i)=>
      `<li ${i===at?'aria-current="step"':''}>${i<at?`<a href="${url}">${icon('tick',15)}${label}</a>`:`<span>${i+1}</span>${label}`}</li>`).join('')}
  </ol>`
}

function head(at,title) {
  return `${checkoutSteps(at)}<header class="commerce__head"><h1>${title}</h1><p class="trial-order">Preview only. No payment, message or delivery will be made.</p></header>`
}

const demoDetails={recipient:'Asha',street:'12, Sample Road',city:'Mumbai',state:'Maharashtra',deliveryPin:'400001',mobile:'0000000000'}
export const addressValid = draft => ['recipient','street','city','state'].every(k=>draft[k]?.trim()) &&
  /^[1-9][0-9]{5}$/.test(draft.deliveryPin) && /^[0-9]{10}$/.test(draft.mobile)

const field = (key,title,draft,attrs='') => `<label>${title}<input name="${key}" required maxlength="96" value="${esc(draft[key] || '')}" ${attrs}></label>`

function deliveryForm(draft) {
  return `<form id="preview-address" class="commerce-form purchase-form" autocomplete="off">
    <div class="sample-address"><div><h2>Delivery details</h2><p>Use sample details to try the flow.</p></div>
      <button type="button" class="button button--outline" data-sample>Fill example</button></div>
    <div class="address-pair">
      ${field('recipient','Recipient',draft)}
      ${field('mobile','Mobile number',draft,'inputmode="tel" pattern="[0-9]{10}" title="Use ten digits"')}
    </div>
    ${field('street','Building, street and locality',draft)}
    <div class="address-pair">
      ${field('city','City',draft)}
      ${field('state','State',draft)}
    </div>
    ${field('deliveryPin','PIN code',draft,'inputmode="numeric" pattern="[1-9][0-9]{5}" title="Enter a six-digit Indian PIN code"')}
    <div class="delivery-message" role="status"></div>
    <div class="gift-details">
      <label><input type="checkbox" name="giftOrder" ${draft.giftOrder?'checked':''}>${icon('gift',20)} This is a gift</label>
      <div data-gift-zone ${draft.giftOrder?'':'hidden'}>
        <label>Gift note <span>(optional)</span><textarea name="note" rows="3" maxlength="160" placeholder="Write a message for the gift card">${esc(draft.note||'')}</textarea></label>
        <div class="gift-stationery" aria-hidden="true" ${draft.note?'':'hidden'}><span>My Carat</span><div data-note dir="auto">${esc(draft.note||'')}</div></div>
        <small>Presentation box and a gift receipt without prices.</small>
      </div>
    </div>
    <p class="trial-order">Your delivery details stay in this tab during checkout. The preview receipt saves the city and gift message on this device.</p>
    <button class="button" type="submit">Continue to payment ${icon('arrow',18)}</button>
  </form>`
}

function connectAddress(container, draft, keep) {
  const form = container.querySelector('#preview-address')
  function sync() {
    const data=Object.fromEntries(new FormData(form))
    Object.assign(draft,data,{giftOrder:data.giftOrder==='on'})
    form.querySelector('[data-gift-zone]').hidden = !draft.giftOrder
    form.querySelector('[data-note]').textContent=draft.note||''
    form.querySelector('.gift-stationery').hidden=!draft.note?.trim()
    form.querySelector('.delivery-message').innerHTML=/^[1-9][0-9]{5}$/.test(draft.deliveryPin)
      ? `${icon('box',19)}<span>Insured delivery · <strong>${deliveryEstimate()}</strong><small>Sample estimate for ${esc(draft.deliveryPin)}</small></span>`
      : ''
    keep()
  }
  form.querySelector('[data-sample]').onclick=()=>{
    for(const [name,value] of Object.entries(demoDetails)) form.elements.namedItem(name).value=value
    sync()
    form.querySelector('[name=recipient]').focus({preventScroll:true})
  }
  form.oninput=e=>{e.target.setCustomValidity?.('');sync()}
  form.onsubmit=e=>{
    e.preventDefault()
    sync()
    const blank = [...form.elements].find(item=>item.required&&!item.value.trim())
    if (blank) {blank.setCustomValidity('Complete this field.');blank.reportValidity();return}
    if (addressValid(draft)) location.hash='#/checkout?step=payment'
  }
  sync()
}

function paymentChoices(plan,totals,draft,preferences) {
  const selection = draft.paymentMethod || methods[0]
  return `<form id="payment-choices" class="payment-choices">
    <fieldset><legend>Choose when to pay</legend>
      <label><input type="radio" name="split" value="full" ${plan.later?'':'checked'}>
        <span>Pay in full<small>One payment for the whole order</small></span><strong>${money(totals.due)}</strong></label>
      ${plan.canSplit?`<label><input type="radio" name="split" value="advance" ${plan.later?'checked':''}>
        <span>Pay an advance<small>${money(plan.splitLater)} before dispatch</small></span><strong>${money(totals.due-plan.splitLater)}</strong></label>
        <details><summary>How the advance works</summary>
          <p>The example includes the gold, making charges, half the stone value and applicable GST. GoldBack reduces the first payment. The balance covers the rest of the stones and tax.</p>
          <p>Confirm your rate lock with the jeweller. No rate is locked here.</p>
        </details>`:''}
    </fieldset>
    ${totals.due?`<fieldset><legend>Payment method</legend>
      ${methods.map((m,i)=>`<label><input type="radio" name="pay" value="${i}" ${selection===m?'checked':''}>
         <span>${m}${i===3?`<small>${preferences.months?'Request '+preferences.months+' instalments':'Ask about instalments and fees'}</small>`:''}</span></label>`).join('')}
      </fieldset>`:'<p>GoldBack covers your order.</p>'}
    <p class="trial-order">No payment details are needed. ${preferences.bank?'Your '+esc(preferences.bank)+' offer preference will appear in the review.':''}</p>
    <button type="submit" class="button">Review order ${icon('arrow',18)}</button>
  </form>`
}

export function showCheckout(container,options) {
  const {step,draft,lines,totals,products,preferences,summary,items,keep,confirm} = options
  const stage = !addressValid(draft) ? 1 : step==='confirm'&&draft.paymentMethod ? 3 : ['payment','confirm'].includes(step) ? 2 : 1
  const plan = schedule(lines,products,totals.due,draft.paySplit)
  plan.splitLater=schedule(lines,products,totals.due,true).later
  const description = `<div class="split-payment"><p>Pay now <strong>${money(plan.now)}</strong></p>${plan.later?`<p>Before dispatch <strong>${money(plan.later)}</strong></p>`:''}</div>`
  const review = stage===3?`<div class="preview-review">
    <div class="commerce-section-title"><h2>Your pieces</h2><a class="text-link" href="#/bag">Edit bag</a></div>${items}
    <div class="commerce-section-title"><h2>Insured delivery</h2><a class="text-link" href="#/checkout">Edit</a></div>
    <p>${esc(draft.recipient)} · ${esc(draft.mobile)}<br>${esc(draft.street)}<br>${esc(draft.city)}, ${esc(draft.state)} ${esc(draft.deliveryPin)}</p>
    <p>Estimated ${deliveryEstimate()}</p>
    ${draft.giftOrder?`<p>${icon('gift',18)} Gift packaging ${draft.note?'· '+esc(draft.note):''}</p>`:''}
    <div class="commerce-section-title"><h2>Payment</h2><a class="text-link" href="#/checkout?step=payment">Edit</a></div>
    <p>${esc(draft.paymentMethod)} · ${plan.later?'Advance and balance':'Full payment'}</p>
    ${preferences.bank?`<p>${esc(preferences.bank)} offer to be confirmed. No discount included.</p>`:''}
    ${preferences.exchange?'<p>Exchange estimate excluded pending valuation.</p>':''}
  </div>`:''
  const next=stage===3 ? `${description}<button class="button" data-place>Confirm preview order</button>
    <p class="commerce-note">Saves an example order on this device. No payment will be taken.</p>`:stage===2 ? description : ''
  container.innerHTML=`<div class="shell commerce preview-checkout">
    ${head(stage,['','Delivery & gifting','Payment','Review your order'][stage])}
    <div class="commerce-grid">
      ${stage===1?deliveryForm(draft):stage===2?paymentChoices(plan,totals,draft,preferences):review}
      ${summary(next)}
    </div></div>`
  if (stage===1) connectAddress(container,draft,keep)
  if (stage===2) {
    const form=container.querySelector('#payment-choices')
    const update=()=>{
      const values=new FormData(form)
      draft.paySplit=values.get('split')==='advance'
      draft.paymentMethod=totals.due?methods[Number(values.get('pay'))]:'GoldBack'
      const activePlan=schedule(lines,products,totals.due,draft.paySplit)
      container.querySelector('.split-payment').innerHTML=`<p>Pay now <strong>${money(activePlan.now)}</strong></p>${activePlan.later?`<p>Before dispatch <strong>${money(activePlan.later)}</strong></p>`:''}`
      keep()
    }
    form.onchange=update
    form.onsubmit=e=>{e.preventDefault();update();location.hash='#/checkout?step=confirm'}
  }
  if (stage===3) {
    container.querySelector('[data-place]').onclick=async event=>{
      event.currentTarget.disabled=true
      await confirm({now:plan.now,later:plan.later})
    }
  }
}

export function previewReceipt(order,items) {
  const stage=Math.max(0,Math.min(fulfilment.length-1,Number(order.stage)||0))
  const {due,earn,used,now,later}=order.purchase
  const support=href('#/consult',{piece:order.lines[0]?.id})
  return `<div class="shell commerce preview-receipt">
    ${breadcrumbs([['Home','#/'],['Orders','#/orders'],[order.id]])}
    <div class="receipt-head"><span>${icon('tick',25)}</span>
      <h1>${stage===0?'Preview order confirmed':fulfilment[stage][0]}</h1>
      <p>${esc(order.id)} · Saved on this device. No real order or payment.</p>
    </div>
    <div class="commerce-grid">
      <div>
        <section class="delivery-tracker">
          <h2>${stage===4?'Delivery complete':'Estimated delivery'}</h2>
          <p>${deliveryEstimate(order.created)} · ${esc(order.city)}</p>
          <ol>${fulfilment.map(([step,description],i)=>`<li class="${i<=stage?'reached':''}" ${i===stage?'aria-current="step"':''}>
            <span>${i<=stage?icon('tick',14):''}</span>
            <div><strong>${step}</strong>${i===stage?`<p>${description}</p>`:''}</div></li>`).join('')}</ol>
          ${stage<4?`<button type="button" data-advance class="link-button">Preview next stage ${icon('right',16)}</button>`:`<a class="text-link" data-order-support href="${esc(href('#/services/returns',{order:order.id}))}">Repairs, returns and resizing ${icon('right',15)}</a>`}
        </section>
        <div class="commerce-section-title"><h2>Order details</h2></div>${items}
        ${order.gift?`<p>Gift packaging ${order.giftMessage?'· '+esc(order.giftMessage):''}</p>`:''}
      </div>
      <aside class="commerce-summary">
        <h2>Payment summary</h2>
        <strong class="commerce-total">${money(due)}</strong>
        <div class="split-payment">
          <p>${esc(order.method)} · preview<strong>${money(now)}</strong></p>
          ${later?`<p>Before dispatch<strong>${money(later)}</strong></p>`:''}
          ${used?`<p>GoldBack used<strong>${money(used)}</strong></p>`:''}
          ${earn?`<p>GoldBack earned<strong>+${money(earn)}</strong></p>`:''}
        </div>
        <a href="#/wallet" class="button">Open GoldBack wallet ${icon('arrow',18)}</a>
        <a class="text-link" href="${esc(support)}">Ask about this piece</a>
      </aside>
    </div>
    <div class="commerce-footlinks"><a class="text-link" href="#/orders">View all orders</a><a class="text-link" href="#/shop">Continue shopping</a>
      <button type="button" class="commerce-link" data-forget>Remove preview order</button></div>
    <div class="commerce-forget" data-confirm-forget hidden><p>Remove this sample order from this device? The amounts will stay in your GoldBack history without the order details.</p>
      <button class="button button--outline" type="button" data-cancel>Keep order</button>
      <button class="button" type="button" data-confirm-remove>Remove order</button></div>
  </div>`
}
