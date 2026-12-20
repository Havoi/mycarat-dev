import {icon, escapeHTML as esc, money, href, breadcrumbs} from './view.js'
import {quoteFor} from './pricing.js'
import {rememberPreferences} from './preferences.js'

const methods = ['UPI','Card','Net banking','Monthly payments']
const fulfilment = [
  ['Order confirmed','Your design and finish are saved in this preview.'],
  ['In the workshop','The jeweller shapes and polishes the piece.'],
  ['Quality check','The jeweller checks the setting and finish before packing.'],
  ['Dispatched','This stage shows how insured delivery works.'],
  ['Delivered','Find care instructions or request help with the fit.'],
]

export const validRingSize = size => /^(?:[1-9]|[12]\d|30)$/.test(size)
export const ringSizePending = line => line.type === 'rings' && !validRingSize(line.preferences?.size)

export function consultPiece(line, reason = '') {
  const origin = line.preferences?.stone === 'None' ? '' : line.origin
  return href('#/consult', {piece:line.id, metal:line.metal, origin, spec:rememberPreferences(line.preferences), reason})
}

// Legacy estimates may carry an explicit null or an old diamond price.
// Only a current, complete quote can be used for a payment plan.
export function checkoutQuote(product, line) {
  if (!product || line.price === null || line.total === null) return null
  const quote = quoteFor(product,line)
  return Number.isSafeInteger(quote?.total) && quote.total > 0 && quote.basis !== 'request' ? quote : null
}

export function deliveryEstimate(start = Date.now()) {
  // Extract the Indian calendar date first. Count and format whole dates in UTC
  // so neither the shopper's time zone nor the time of day changes the weekday.
  const india = new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata'})
  const parts = Object.fromEntries(india.formatToParts(new Date(start)).map(part=>[part.type,part.value]))
  const first = Date.UTC(parts.year,parts.month-1,parts.day)
  const format = new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',timeZone:'UTC'})
  function after(days) {
    const day = new Date(first)
    while (days) {
      day.setUTCDate(day.getUTCDate()+1)
      if (![0,6].includes(day.getUTCDay())) days--
    }
    return format.format(day)
  }
  return after(12)+' – '+after(19)
}

export function schedule(lines,products,due,isSplit=false) {
  if (!lines.length || !Number.isSafeInteger(due) || due < 0) return null
  let stones = 0
  for (const line of lines) {
    const quote = checkoutQuote(products.find(p=>p.id===line.id),line)
    if (!quote || ('price' in line && line.price !== quote.total) || !Number.isSafeInteger(line.qty) || line.qty < 1) return null
    if (!quote.detail?.stones) continue
    const stonePortion = quote.detail.stones * 1.03 + (quote.total - quote.base)
    stones += Math.max(0,stonePortion) * line.qty
  }
  if (!Number.isFinite(stones)) return null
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
const validMobile = mobile => /^(?:\+?91)?\d{10}$/.test(String(mobile || '').replace(/[\s-]/g,''))
export const addressValid = draft => ['recipient','street','city','state'].every(k=>draft[k]?.trim()) &&
  /^[1-9][0-9]{5}$/.test(draft.deliveryPin) && validMobile(draft.mobile)

export function fieldError(input, message = '') {
  const id = 'error-' + input.name
  const previous = input.form.querySelector('#' + id)
  if (previous) {
    previous.remove()
    input.removeAttribute('aria-invalid')
    input.removeAttribute('aria-describedby')
  }
  if (!message) return
  const error = document.createElement('small')
  error.id = id
  error.textContent = message
  input.closest('label').after(error)
  input.setAttribute('aria-invalid','true')
  input.setAttribute('aria-describedby',id)
  input.focus()
}

const field = (key,title,draft,attrs='') => `<div><label>${title}<input name="${key}" required maxlength="${key==='deliveryPin'?6:96}" value="${esc(draft[key] || '')}" ${attrs}></label></div>`

function deliveryForm(draft) {
  return `<form id="preview-address" class="commerce-form purchase-form" autocomplete="off">
    <div class="sample-address"><div><h2>Delivery details</h2><p>Use sample details to try the flow.</p></div>
      <button type="button" class="button button--outline" data-sample>Fill example</button></div>
    <div class="address-pair">
      ${field('recipient','Recipient',draft,'autocomplete="shipping name"')}
      ${field('mobile','Mobile number',draft,'type="tel" autocomplete="shipping tel" placeholder="10 digits"')}
    </div>
    ${field('street','Building, street and locality',draft,'autocomplete="shipping street-address"')}
    <div class="address-pair">
      ${field('city','City',draft,'autocomplete="shipping address-level2"')}
      ${field('state','State',draft,'autocomplete="shipping address-level1"')}
    </div>
    ${field('deliveryPin','PIN code',draft,'autocomplete="shipping postal-code" inputmode="numeric" pattern="[1-9][0-9]{5}" title="Enter a six-digit Indian PIN code"')}
    <div class="delivery-message" role="status"></div>
    <div class="gift-details">
      <label><input type="checkbox" name="giftOrder" ${draft.giftOrder?'checked':''}>${icon('gift',20)} This is a gift</label>
      <div data-gift-zone ${draft.giftOrder?'':'hidden'}>
        <label>Gift note <span>(optional)</span><textarea name="note" rows="2" maxlength="160" aria-describedby="gift-guidance" placeholder="Write a message for the gift card">${esc(draft.note||'')}</textarea></label>
        <div class="gift-stationery" aria-hidden="true" hidden><span>My Carat</span><div data-note data-gift-preview dir="auto"></div></div>
        <small id="gift-guidance">Presentation box and gift receipt without prices. <span data-gift-length></span></small>
      </div>
    </div>
    <p class="trial-order">Your delivery details stay in this tab during checkout. The preview receipt saves the city and gift message on this device.</p>
    <button class="button" type="submit">Continue to payment ${icon('arrow',18)}</button>
  </form>`
}

function connectAddress(container, draft, keep, next) {
  const form = container.querySelector('#preview-address')
  let lastPin
  function sync() {
    const data=Object.fromEntries(new FormData(form))
    Object.assign(draft,data,{giftOrder:data.giftOrder==='on'})
    form.querySelector('[data-gift-zone]').hidden = !draft.giftOrder
    form.querySelector('[data-note]').textContent=draft.note.trim()
    form.querySelector('[data-gift-length]').textContent=draft.note.length+' / 160'
    form.querySelector('.gift-stationery').hidden=!draft.note?.trim()
    if (draft.deliveryPin !== lastPin) {
      lastPin = draft.deliveryPin
      form.querySelector('.delivery-message').innerHTML=/^[1-9][0-9]{5}$/.test(lastPin)
        ? `${icon('box',19)}<span>Insured delivery · <strong>${deliveryEstimate()}</strong><small>Sample estimate for ${esc(lastPin)}</small></span>`
        : ''
    }
    keep()
  }
  form.querySelector('[data-sample]').onclick=()=>{
    for (const [name,value] of Object.entries(demoDetails)) {
      const input = form.elements.namedItem(name)
      input.value = value
      fieldError(input)
    }
    sync()
    form.querySelector('[name=recipient]').focus({preventScroll:true})
  }
  form.oninput=e=>{fieldError(e.target);sync()}
  form.onsubmit=e=>{
    e.preventDefault()
    sync()
    const blank = [...form.elements].find(item=>item.required&&!item.value.trim())
    if (blank) return fieldError(blank,'Complete this field.')
    if (!validMobile(draft.mobile)) return fieldError(form.elements.mobile,'Enter a 10-digit mobile number, with or without +91.')
    if (addressValid(draft)) next('#/checkout?step=payment')
  }
  sync()
}

function paymentChoices(plan,totals,draft,preferences) {
  const selection = methods.includes(draft.paymentMethod) ? draft.paymentMethod : methods[0]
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

function exchangeNote(amount) {
  if (!Number.isSafeInteger(amount) || amount <= 0) return ''
  return `<p class="commerce-note" data-exchange-estimate>Exchange estimate <strong>${money(amount)}</strong><br>
    No exchange credit applied or appraisal requested. The valuation form uses your current exchange details.<br>
    <a class="text-link" href="#/services/exchange/request">Request a valuation</a></p>`
}

export function showCheckout(container,options) {
  const {step,draft,lines,totals,products,preferences,exchangeEstimate,summary,items,keep,confirm,nextStep} = options
  const hasMethod = totals.due ? methods.includes(draft.paymentMethod) : draft.paymentMethod === 'GoldBack'
  const stage = !addressValid(draft) ? 1 : step==='confirm'&&hasMethod ? 3 : ['payment','confirm'].includes(step) ? 2 : 1
  const split = schedule(lines,products,totals.due,true)
  if (!split) {
    container.innerHTML = `<div class="shell commerce">${head(1,'Request a quote')}
      <p>This selection needs an individual quote.</p><a class="button" href="#/checkout?mode=quote">Request a quote</a></div>`
    return
  }
  const plan = {...split,splitLater:split.later}
  if (!draft.paySplit) { plan.now=totals.due; plan.later=0 }
  const description = `<div class="split-payment"><p>Pay now <strong>${money(plan.now)}</strong></p>${plan.later?`<p>Before dispatch <strong>${money(plan.later)}</strong></p>`:''}</div>`
  const review = stage===3?`<div class="preview-review">
    <div class="commerce-section-title"><h2>Your pieces</h2><a class="text-link" href="#/bag">Edit bag</a></div>${items}
    <div class="commerce-section-title"><h2>Insured delivery</h2><a class="text-link" href="#/checkout" aria-label="Edit delivery and gift details">Edit</a></div>
    <p>${esc(draft.recipient)} · ${esc(draft.mobile)}<br>${esc(draft.street)}<br>${esc(draft.city)}, ${esc(draft.state)} ${esc(draft.deliveryPin)}</p>
    <p>Estimated ${deliveryEstimate()}</p>
    ${draft.giftOrder?giftSummary(draft.note):''}
    <div class="commerce-section-title"><h2>Payment</h2><a class="text-link" href="#/checkout?step=payment" aria-label="Edit payment method">Edit</a></div>
    <p>${esc(draft.paymentMethod)} · ${plan.later?'Advance and balance':'Full payment'}</p>
    ${preferences.bank?`<p>${esc(preferences.bank)} offer to be confirmed. No discount included.</p>`:''}
    ${exchangeNote(exchangeEstimate)}
  </div>`:''
  const next=stage===3 ? `${description}<button class="button" data-place>Confirm preview order</button>
    <p class="commerce-note">Saves an example order on this device. No payment will be taken.</p>`:stage===2 ? description : ''
  container.innerHTML=`<div class="shell commerce preview-checkout">
    ${head(stage,['','Delivery & gifting','Payment','Review your order'][stage])}
    <div class="commerce-grid">
      ${stage===1?deliveryForm(draft):stage===2?paymentChoices(plan,totals,draft,preferences):review}
      ${summary(next)}
    </div></div>`
  if (stage===1) connectAddress(container,draft,keep,nextStep)
  if (stage===2) {
    const form=container.querySelector('#payment-choices')
    const update=()=>{
      const values=new FormData(form)
      draft.paySplit=values.get('split')==='advance'
      draft.paymentMethod=totals.due?methods[Number(values.get('pay'))]:'GoldBack'
      const activePlan=draft.paySplit ? split : {now:totals.due,later:0}
      container.querySelector('.split-payment').innerHTML=`<p>Pay now <strong>${money(activePlan.now)}</strong></p>${activePlan.later?`<p>Before dispatch <strong>${money(activePlan.later)}</strong></p>`:''}`
      keep()
    }
    form.onchange=update
    form.onsubmit=e=>{e.preventDefault();update();nextStep('#/checkout?step=confirm')}
  }
  if (stage===3) {
    container.querySelector('[data-place]').onclick=async event=>{
      event.currentTarget.disabled=true
      await confirm({now:plan.now,later:plan.later})
    }
  }
}

function giftSummary(note) {
  const message = note?.trim()
  return `<p>${icon('gift',18)} Gift packaging${message?` · <bdi>${esc(message).replaceAll('\n','<br>')}</bdi>`:''}</p>`
}

function fitForm(lines) {
  const options = Array.from({length:30},(_,i)=>`<option>${i+1}</option>`).join('')
  const fields = lines.flatMap((line,index)=>{
    if (!ringSizePending(line)) return []
    const {engraving} = line.preferences || {}
    return [`<label>Item ${index+1} · Indian ring size${line.qty>1?' (Qty '+line.qty+')':''}
      ${engraving?`<span class="piece-reference">Engraving · <bdi>${esc(engraving)}</bdi></span>`:''}
      <select required name="size-${index}" data-fit-size="${index}">
        <option value="">Choose a size</option>${options}
      </select></label>`]
  })
  return `<form id="preview-fit" class="commerce-form" aria-labelledby="pending-fit">
    ${fields.join('')}
    <button type="submit" class="button" data-confirm-fit>Confirm ${fields.length>1?'sizes':'size'} for preview</button>
  </form>`
}

export function previewReceipt(order,items) {
  const stage=Math.max(0,Math.min(fulfilment.length-1,Number(order.stage)||0))
  const {due,earn,used,now,later}=order.purchase
  const pending=order.lines.find(ringSizePending)
  const unresolved=order.lines.find(line=>line.price === null)
  const needsQuote=order.needsQuote || !!unresolved
  const support=consultPiece(unresolved || pending || order.lines[0], needsQuote ? 'quote' : pending ? 'fit' : '')
  const heading=needsQuote?'Quote needed':stage===0?(pending?'Preview order saved':'Preview order confirmed'):fulfilment[stage][0]
  return `<div class="shell commerce preview-receipt">
    ${breadcrumbs([['Home','#/'],['Orders','#/orders'],[order.id]])}
    <div class="receipt-head"><span>${icon(needsQuote?'chat':'tick',25)}</span>
      <h1>${heading}</h1>
      <p>${esc(order.id)} · Saved on this device. No real order or payment.</p>
    </div>
    <div class="commerce-grid">
      <div class="preview-review">
        ${needsQuote?'':`<section class="delivery-tracker">
          <h2>${stage===4?'Delivery complete':'Estimated delivery'}</h2>
          <p>${deliveryEstimate(order.created)} · ${esc(order.city)}</p>
          ${pending?'<p id="pending-fit"><strong>Ring size pending.</strong> Choose a size below to preview the workshop stage.</p>':''}
          <ol>${fulfilment.map(([step,description],i)=>`<li class="${i<=stage?'reached':''}" ${i===stage?'aria-current="step"':''} ${i===stage && pending?'aria-describedby="pending-fit"':''}>
            <span>${i<=stage?icon('tick',14):''}</span>
            <div><strong>${i===0 && pending?'Preview saved':step}</strong>${i===stage?`<p>${description}</p>`:''}</div></li>`).join('')}</ol>
          ${pending?fitForm(order.lines):stage<4?`<button type="button" data-advance="${stage}" class="link-button">Preview next stage ${icon('right',16)}</button>`:`<a class="text-link" data-order-support href="${esc(href('#/services/returns',{order:order.id}))}">Repairs, returns and resizing ${icon('right',15)}</a>`}
        </section>`}
        <div class="commerce-section-title"><h2>Order details</h2></div>${items}
        ${order.gift?giftSummary(order.giftMessage):''}
      </div>
      <aside class="commerce-summary">
        ${needsQuote?`<h2>Price on request</h2>
        <p>This saved design needs an individual quote. Confirm the details with a jeweller before payment.</p>
        <a class="button" href="${esc(support)}">Consult a jeweller</a>`:`<h2>Payment summary</h2>
        <strong class="commerce-total">${money(due)}</strong>
        <div class="split-payment">
          <p>${esc(order.method)} · preview<strong>${money(now)}</strong></p>
          ${later?`<p>Before dispatch<strong>${money(later)}</strong></p>`:''}
          ${used?`<p>GoldBack used<strong>${money(used)}</strong></p>`:''}
          ${earn?`<p>GoldBack earned<strong>+${money(earn)}</strong></p>`:''}
        </div>
        ${exchangeNote(order.exchangeEstimate)}
        <a href="#/wallet" class="button">Open GoldBack wallet ${icon('arrow',18)}</a>
        <a class="text-link" href="${esc(support)}">${pending?'Ask about ring size':'Ask about this piece'}</a>`}
      </aside>
    </div>
    <div class="commerce-footlinks"><a class="text-link" href="#/orders">View all orders</a><a class="text-link" href="#/shop">Continue shopping</a>
      <button type="button" class="commerce-link" data-forget>Remove preview order</button></div>
    <div class="commerce-forget" data-confirm-forget hidden><p>Remove this preview from this device?${needsQuote?'':' Your GoldBack history will keep the amounts without the order details.'}</p>
      <button class="button button--outline" type="button" data-cancel>Keep order</button>
      <button class="button" type="button" data-confirm-remove>Remove order</button></div>
  </div>`
}
