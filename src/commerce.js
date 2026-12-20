import {checkoutSteps,showCheckout,previewReceipt,checkoutQuote,consultPiece,ringSizePending,validRingSize,schedule,fieldError} from './checkout.js'
import {goldback,rewardTotals,orderRewards} from './goldback.js'
import {redeemSheet} from './redemption.js'
import {paymentPreferences,clearPayment,exchangeAmount,offers,purchaseOptions,purchaseRequests,setPayment} from './value.js'
import {mailDraft, whatsappDraft} from './contact.js'
import {normalisePreferences, preferenceSummary, rememberPreferences} from './preferences.js'
import {icon, breadcrumbs, escapeHTML as esc, href, money} from './view.js'

const storeKey = 'my-carat:bloom-preview:v2'
const draftKey = 'my-carat:checkout-draft:v1'
const changed = 'mycarat-bag-changed'
const origins = {natural: 'Natural diamond', lab: 'Lab-grown diamond', '': 'Diamond preference open'}
const states = {prepared: 'Prepared on this device', whatsapp: 'WhatsApp selected', email: 'Email selected', download: 'Copy downloaded'}
let memory = {bag: [], orders: [], rewards: []}
let memoryDraft
let temporary = false

function readStore() {
  try {
    if (temporary) return memory
    const value = JSON.parse(localStorage.getItem(storeKey) || '{}')
    memory = {rewards:Array.isArray(value?.rewards) ? value.rewards : [], bag: Array.isArray(value?.bag) ? value.bag : [], orders: Array.isArray(value?.orders) ? value.orders : []}
  } catch { temporary = true }
  return memory
}

function changeStore(change) {
  function commit() {
    const store = readStore()
    const result = change(store)
    memory = store
    try { localStorage.setItem(storeKey, JSON.stringify(store)) } catch { temporary = true }
    window.dispatchEvent(new Event(changed))
    return result
  }
  return navigator.locks ? navigator.locks.request(storeKey, commit) : Promise.resolve(commit())
}

function rowKey({id, metal, origin = '', preferences}) {
  return JSON.stringify([id, metal, origin, normalisePreferences(preferences)])
}

export function bagCount() {
  return readStore().bag.reduce((sum, row) => sum + (Number.isSafeInteger(row?.qty) && row.qty > 0 ? row.qty : 0), 0)
}

export function watchBag(refresh) {
  function onStorage(event) { if (event.key === storeKey || event.key === null) refresh() }
  window.addEventListener('storage', onStorage)
  window.addEventListener(changed, refresh)
  return () => {
    window.removeEventListener('storage', onStorage)
    window.removeEventListener(changed, refresh)
  }
}

export function addToBag(product, {metal, origin = '', preferences, total, price}) {
  const row = {id: product.id, metal, origin: product.material === 'gold' ? '' : origin, preferences:normalisePreferences(preferences), qty: 1}
  return changeStore(store => {
    const current = store.bag.find(item => rowKey(item) === rowKey(row))
    // Preserve an unresolved saved estimate without copying a cached amount.
    if (total === null || price === null) (current || row).price = null
    if (current) current.qty += 1
    else store.bag.push(row)
  })
}

export function findBagItem(selection) {
  return readStore().bag.find(row => row && rowKey(row) === rowKey(selection))
}

// Apply edits to the entire original line. A concurrent change should never
// resurrect a removed item or change the quantity the shopper agreed to edit.
export function updateBagItem(original, {metal, origin, preferences}) {
  return changeStore(store => {
    const index = store.bag.findIndex(row => row && rowKey(row) === rowKey(original))
    if (index < 0 || store.bag[index].qty !== original.qty) return false
    const next = {id:original.id, qty:original.qty, metal, origin, preferences:normalisePreferences(preferences)}
    const match = store.bag.find((row,i) => i !== index && row && rowKey(row) === rowKey(next))
    if (match) {
      match.qty += original.qty
      store.bag.splice(index, 1)
    } else store.bag[index] = next
    return true
  })
}

function linesFromBag(bag, products) {
  return bag.flatMap(row => {
    if (!row?.id || !Number.isSafeInteger(row.qty) || row.qty < 1) return []
    const product = products.find(item => item.id === row.id)
    const finish = product?.finishes.find(item => item.id === row.metal)
    const preferences = normalisePreferences(row.preferences)
    // Never silently drop a discontinued piece or finish from a mixed bag.
    const available = finish && Object.hasOwn(origins, row.origin ?? '')
    const quote = available && checkoutQuote(product, {...row,preferences})
    return [{...row, preferences, type:product?.type, material:product?.material,
      name:product?.name || 'Saved design', ref:product ? (product.sameName ? product.sourceId : '') : row.id,
      finish:finish?.label || 'Finish to confirm', photo:available ? finish.images[0].src : '', price:quote?.total ?? null}]
  })
}

// Older receipts lack the piece type and can contain prices for designs
// that now need a quote. Keep their original amounts only where applicable.
function displayOrder(order, products) {
  const lines = order.lines.map(line => {
    const piece = products.find(item => item.id === line.id)
    const finish = piece?.finishes.find(item => item.id === line.metal)
    const preferences = normalisePreferences(line.preferences)
    const priced = Number.isSafeInteger(line.price) && line.price > 0 && checkoutQuote(piece,{...line,preferences})
    return {...line, preferences, type:piece?.type ?? line.type, photo:finish?.images[0]?.src, price:priced ? line.price : null}
  })
  const payment = order.purchase
  const needsQuote = total(lines) === null || (payment && (
    ![payment.due,payment.now,payment.later].every(amount => Number.isSafeInteger(amount) && amount >= 0)
    || payment.now + payment.later !== payment.due
  ))
  // Older previews could reach delivery before a ring size was selected.
  const stage = payment && lines.some(ringSizePending) ? 0 : order.stage
  return {...order, lines, stage, needsQuote, goldbackPreview:needsQuote ? null : order.goldbackPreview}
}

export function rewardsBalance(){return goldback(readStore().rewards)}
function applied(amount, store = readStore()) {
  const {available,membership} = goldback(store.rewards)
  return {...rewardTotals(amount,available,paymentPreferences().goldback,membership.current.rate), available}
}
function savedExchange() {
  return paymentPreferences().exchange ? exchangeAmount() : 0
}
export function bagEstimate(products){return total(linesFromBag(readStore().bag,products))}
export function orderCount(){return readStore().orders.length}

// Carry only the jewellery details needed to identify a piece into aftercare.
export function deliveredPieces(products) {
  return readStore().orders.filter(row=>row?.purchase&&row.stage===4&&Array.isArray(row.lines))
    .map(order=>displayOrder(order,products)).filter(order=>!order.needsQuote && order.stage===4)
    .flatMap(order=>order.lines.map((line,index)=>{
      const item=products.find(p=>p.id===line.id)
      if(!item) return null
      const finish=item.finishes.find(option=>option.id===line.metal)||item.finishes[0]
      return {id:order.id,index,name:item.name,photo:finish.images[0].src,
        engraving:line.preferences?.engraving||'',
        details:[finish.label,line.preferences?.purity,line.preferences?.size?'Size '+line.preferences.size:''].filter(Boolean).join(' · ')}
    })).filter(Boolean)
}

function snapshot(lines) {
  // A portable build embeds photographs as data URLs. Store compact references only.
  return lines.map(({id, type, metal, origin, qty, name, finish, price, preferences, material, ref}) => ({id, type, metal, origin, qty, name, finish, price, preferences, material, ref}))
}

function lineOptions(line, includePending = true) {
  const pending = ringSizePending(line)
  const origin = line.material === 'gold' || line.preferences?.stone === 'None' ? '' : origins[line.origin ?? '']
  const prefs = pending ? {...line.preferences,size:''} : line.preferences
  return [line.finish, origin, preferenceSummary(prefs), line.ref ? 'Ref. ' + line.ref : '', pending && includePending ? 'Ring size pending' : ''].filter(Boolean).join(' · ')
}

function total(lines) {
  if (lines.some(line => line.price === null)) return null
  const amount = lines.reduce((sum, line) => sum + line.price * line.qty, 0)
  return Number.isSafeInteger(amount) ? amount : null
}
function count(lines) { return lines.reduce((sum, line) => sum + line.qty, 0) }
function pieceCount(lines) {
  const quantity = count(lines)
  return quantity + (quantity === 1 ? ' piece' : ' pieces')
}
function newId() {
  const bytes = crypto.getRandomValues(new Uint8Array(6))
  return 'MC-' + Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('').toUpperCase()
}

function getDraft() {
  if (memoryDraft) return memoryDraft
  try { memoryDraft = JSON.parse(sessionStorage.getItem(draftKey)) } catch {}
  if (!memoryDraft?.id) memoryDraft = {id: newId(), name: '', method: 'email', email: '', phone: '', notes: ''}
  return memoryDraft
}

function keepDraft() {
  try { sessionStorage.setItem(draftKey, JSON.stringify(memoryDraft)) } catch {}
}

function clearDraft() {
  memoryDraft = undefined
  try { sessionStorage.removeItem(draftKey) } catch {}
}

function contactError(draft) {
  if (!draft.name?.trim()) return ['name','Enter your name.']
  if (draft.method === 'email') {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email?.trim())) return ['email','Enter your full email address.']
  } else if (draft.method !== 'phone' || !/^\+?\d{7,15}$/.test(draft.phone?.replace(/[().\s-]/g,''))) {
    return ['phone','Enter a phone number with 7 to 15 digits.']
  }
  if (draft.pin && !/^[1-9]\d{5}$/.test(draft.pin)) return ['pin','Enter a six-digit Indian PIN code or leave this blank.']
}

const trail = [['Home', '#/'], ['Shopping bag', '#/bag']]

function requestSteps(current) {
  return `<ol class="request-steps" aria-label="Request progress">
    ${[['Bag','#/bag'],['Details','#/checkout?mode=quote'],['Review','#/checkout?mode=quote&step=review']].map(([label,path],i) =>
      `<li ${i === current ? 'aria-current="step"' : ''}>${i < current ? `<a href="${path}">${icon('tick',16)} ${label}</a>` : `<span>${i + 1}</span> ${label}`}</li>`).join('')}
  </ol>`
}

function screen(crumbs, title, body, step) {
  return `<div class="shell commerce">${step === undefined ? breadcrumbs(crumbs) : step==='bag'?checkoutSteps(0):requestSteps(step)}
    <header class="commerce__head"><h1>${esc(title)}</h1></header>${body}</div>`
}

function empty(orders = false) {
  return `<div class="commerce-empty">${icon(orders ? 'calendar' : 'bag',42)}
    <p>${orders ? 'Your preview orders and quote requests will appear here.' : 'Choose a piece and a gold colour to start your bag.'}</p>
    <a class="button" href="#/shop">Explore the collection</a>${orders ? '' : '<a class="text-link" href="#/orders">Orders and requests</a>'}</div>`
}

function priceNote(lines, catalogueDate) {
  const unresolved = lines.find(line => line.price === null)
  const pending = lines.some(ringSizePending)
  const fit = pending ? '<strong>Ring size pending.</strong> ' : ''
  if (unresolved) return `<p class="commerce-note">${fit}This selection needs an individual quote before payment.</p>
    <div class="commerce-footlinks"><a class="text-link" href="${esc(consultPiece(unresolved,'quote'))}">Consult a jeweller ${icon('right',15)}</a></div>`
  return `<p class="commerce-note">${fit}Estimate as of ${esc(catalogueDate)}. Confirm ${pending?'size, ':''}availability, price and delivery with a jeweller before payment.</p>`
}

function summary(lines, catalogueDate, action = '') {
  const subtotal = total(lines)
  const {due,used,earn} = applied(subtotal)
  return `<aside class="commerce-summary" aria-label="Price summary"><div class="commerce-summary__top">
    <h2>Estimated total</h2><span>${pieceCount(lines)}</span></div>
    ${used?`<div class="reward-math"><p>Subtotal <span>${money(subtotal)}</span></p><p>GoldBack <span>−${money(used)}</span></p></div>`:''}
    <strong class="commerce-total">${money(due)}</strong>
    ${earn?`<a class="earn-link" href="#/services/goldback?from=bag">${icon('shine',14)} Earn ${money(earn)} in GoldBack ${icon('right',12)}</a>`:''}
    ${priceNote(lines,catalogueDate)}${action}</aside>`
}

// A quote records a possible future redemption, never a wallet transaction.
function quotePreview(lines, store) {
  const {used,due,earn} = applied(total(lines),store)
  return used ? {used,due,earn} : null
}

function previewText(preview) {
  if (!preview) return ''
  const {used,due,earn} = preview
  return `On a later purchase, using ${money(used)} in GoldBack could bring the total to ${money(due)}${earn?' and earn '+money(earn)+' in GoldBack':''}. This quote leaves the GoldBack balance unchanged.`
}

function previewNote(preview) {
  return preview ? `<p class="commerce-note" data-quote-goldback>${esc(previewText(preview))}</p>` : ''
}

function quoteSummary(lines, date, preview = quotePreview(lines), action = '') {
  return `<aside class="commerce-summary" aria-label="Quote summary"><div class="commerce-summary__top">
    <h2>Estimated subtotal</h2><span>${pieceCount(lines)}</span></div>
    <strong class="commerce-total">${money(total(lines))}</strong>
    ${previewNote(preview)}${priceNote(lines,date)}${action}</aside>`
}

function renderLines(lines, editable, numbered = false) {
  return `<ul class="commerce-lines">${lines.map((line,index) => {
    const key = esc(rowKey(line))
    const pieceUrl = esc(href('#/piece/' + line.id, {metal: line.metal, origin: line.origin, spec: rememberPreferences(line.preferences), from: editable ? '#/bag' : '', edit:editable ? 'bag' : ''}))
    const label = line.name + ', ' + lineOptions(line)
    const pending = ringSizePending(line)
    const editLabel = pending && line.preferences?.stone !== 'None' ? 'Edit size' : 'Edit'
    const controls = editable ? `<div class="bag-controls">
      <div class="bag-stepper" role="group" aria-label="Quantity for ${esc(label)}">
        <button type="button" data-qty="-1" data-row="${key}" aria-label="Decrease quantity for ${esc(label)}" ${line.qty === 1 ? 'disabled' : ''}>−</button>
        <span aria-label="Quantity ${line.qty}">${line.qty}</span>
        <button type="button" data-qty="1" data-row="${key}" aria-label="Increase quantity for ${esc(label)}">+</button></div>
      <div class="bag-line-links">
        ${line.photo?`<a class="commerce-link" data-edit-line="${esc(line.id)}" href="${pieceUrl}${pending?'&amp;panel=design':''}" aria-label="${editLabel} for ${esc(label)}">${editLabel}</a>`:''}
        <button type="button" class="commerce-link" data-remove="${key}" aria-label="Remove ${esc(label)} from bag">Remove</button>
      </div></div>` : ''
    const image = line.photo ? `<a class="commerce-line__photo" href="${pieceUrl}" tabindex="-1" aria-hidden="true"><img src="${esc(line.photo)}" alt="" width="160" height="160"></a>`
      : '<span class="commerce-line__photo commerce-line__placeholder" aria-hidden="true">MC</span>'
    const name = line.photo ? `<a class="commerce-line__name" href="${pieceUrl}">${esc(line.name)}</a>`
      : `<span class="commerce-line__name">${esc(line.name)}</span>`
    return `<li class="commerce-line">${image}
      <div class="commerce-line__details">${numbered?`<span class="commerce-order-date" data-item-number>Item ${index+1}</span><br>`:''}${name}
        <p class="piece-reference">${esc(lineOptions(line,false))}${pending?'<br><strong>Ring size pending</strong>':''}</p>
        <p class="commerce-line__amount">${line.price===null ? (editable?'':'Qty '+line.qty) : editable ? (line.qty > 1 ? money(line.price) + ' each' : '') : 'Qty ' + line.qty + ' × ' + money(line.price)}<strong>${money(line.price===null?null:line.price * line.qty)}</strong></p>
        ${controls}</div></li>`
  }).join('')}</ul>`
}

function bagPage(lines, date) {
  const subtotal = total(lines)
  const totals = applied(subtotal)
  const quote = subtotal === null
  return screen([['Home', '#/'], ['Shopping bag']], lines.length ? 'Your shopping bag' : 'Your bag is empty', lines.length
    ? `<div class="commerce-grid"><div>${renderLines(lines, true)}${purchaseOptions(subtotal,totals)}<div class="commerce-footlinks"><a class="text-link" href="#/shop">Continue shopping</a><a class="text-link" href="#/orders">Your orders</a>${quote?'':'<a class="text-link" href="#/checkout?mode=quote">Ask for a quote instead</a>'}</div></div>
      ${summary(lines, date, `<div class="bag-checkout"><span>Estimated total<strong>${money(totals.due)}</strong></span>
        <a class="button" href="${quote?'#/checkout?mode=quote':'#/checkout'}">${quote?'Request a quote':'Checkout '+icon('arrow',17)}</a></div>`)}</div>`
    : empty(), lines.length ? (quote?0:'bag') : undefined)
}

const times=['Any time','11 am – noon','Noon – 4 pm','4 pm – 8 pm']
function requestsFor(draft){
  return [...purchaseRequests().map(request=>request.replaceAll(' / ','\n')),
    draft.gift==='yes'?'Please prepare gift packaging and omit the price from the gift.':'',
    draft.gift==='yes' && draft.giftMessage?.trim()?'Please include this gift note if possible · '+draft.giftMessage.trim():'',
    draft.method==='phone' && draft.time && draft.time!==times[0]?'Callback window · '+draft.time+' IST':'',
    draft.intent==='advance'?'Please confirm the advance and balance split and when the gold rate can be locked.':'',
    draft.pin?'Check insured delivery to PIN '+draft.pin+'.':'',
  ].filter(Boolean)
}
function contactField(draft) {
  return draft.method === 'email'
    ? `<label>Email address<input name="email" type="email" autocomplete="email" spellcheck="false" maxlength="254" value="${esc(draft.email)}" required></label>`
    : `<label>Phone number<input name="phone" type="tel" autocomplete="tel" maxlength="32" placeholder="Country code if outside India" value="${esc(draft.phone)}" required></label>
      <label>Preferred callback (India time)<select name="time">${times.map(t=>`<option${t===draft.time?' selected':''}>${t}</option>`).join('')}</select></label>`
}

function reuseOptions(draft) {
  const pin = !draft.pin && /^[1-9]\d{5}$/.test(draft.deliveryPin)
  const gift = draft.giftOrder === true && draft.gift !== 'yes' && !draft.giftMessage
  if (!pin && !gift) return ''
  return `<div class="commerce-form__actions" data-reuse-details>
    ${pin?'<button type="button" class="commerce-link" data-reuse="pin">Use PIN from checkout</button>':''}
    ${gift?`<button type="button" class="commerce-link" data-reuse="gift">Use gift box${draft.note?.trim()?' and note':''} from checkout</button>`:''}
  </div>`
}

function detailsPage(lines, date, draft) {
  return screen([...trail, ['Your details']], 'Your details', `<div class="commerce-grid"><form id="order-details" class="commerce-form">
    <p>Prepare a quote request. You choose whether to send it after review.</p>
    <label>Your name<input name="name" type="text" autocomplete="name" required maxlength="90" value="${esc(draft.name)}"></label>
    <label>Preferred contact method<select name="method"><option value="email" ${draft.method === 'email' ? 'selected' : ''}>Email</option><option value="phone" ${draft.method === 'phone' ? 'selected' : ''}>Request a callback</option></select></label>
    <div data-contact-field>${contactField(draft)}</div>
    <label>What do you need?<select name="intent"><option value="quote">A final quote</option><option value="advance" ${draft.intent==='advance'?'selected':''}>Quote and advance details</option></select></label>
    ${reuseOptions(draft)}
    <details class="delivery-details"${draft.pin||draft.gift==='yes'?' open':''}><summary>Delivery &amp; gifting</summary>
      <p>Most pieces take 12–19 business days from payment. Ask the jeweller to confirm the date for your PIN code.</p>
      <label>Delivery PIN <span>(optional)</span><input name="pin" type="text" autocomplete="postal-code" inputmode="numeric" maxlength="6" value="${esc(draft.pin)}"></label>
      <label>Packaging<select name="gift"><option value="no">Standard presentation</option><option value="yes" ${draft.gift==='yes'?'selected':''}>Gift packaging request</option></select></label>
      <div class="gift-request" data-gift-request ${draft.gift==='yes'?'':'hidden'}>
        <label>Gift note <span>(optional)</span><textarea name="giftMessage" rows="2" maxlength="160" aria-describedby="gift-guidance" placeholder="A few words for someone special">${esc(draft.giftMessage||'')}</textarea></label>
        <div class="gift-stationery" aria-hidden="true" ${draft.giftMessage?.trim()?'':'hidden'}><span>My Carat</span><div data-gift-preview dir="auto">${esc(draft.giftMessage?.trim()||'')}</div></div>
        <p id="gift-guidance">Request a gift note and a receipt without prices. <span data-gift-length>${(draft.giftMessage||'').length} / 160</span></p>
      </div>
      <a class="text-link" href="#/care?topic=delivery">Shipping &amp; returns</a>
    </details>
    <label>Notes <span>(optional)</span><textarea name="notes" rows="3" maxlength="800" placeholder="Ring size, a gifting date or a question for your jeweller">${esc(draft.notes)}</textarea></label>
    <div class="commerce-form__actions"><button class="button" type="submit">Review request</button><a class="text-link" href="#/bag">Return to bag</a></div>
    </form>${quoteSummary(lines, date)}</div>`, 1)
}

function contactDetails({name, method, email, phone, notes, requests=[]}) {
  return `<dl class="order-contact"><div><dt>Name</dt><dd>${esc(name)}</dd></div>
    <div><dt>${method === 'email' ? 'Email' : 'Phone'}</dt><dd>${esc(method === 'email' ? email : phone)}</dd></div>
    ${notes ? `<div><dt>Notes</dt><dd>${esc(notes)}</dd></div>` : ''}
    ${requests.length?`<div><dt>Requests</dt><dd><ul class="order-requests">${requests.map(request=>`<li>${esc(request)}</li>`).join('')}</ul></dd></div>`:''}</dl>`
}

function reviewPage(lines, date, draft, preview) {
  return screen([...trail, ['Your details', '#/checkout?mode=quote'], ['Review']], 'Review your request', `<div class="commerce-grid"><div>
    <div class="commerce-section-title"><h2>Your pieces</h2><a class="text-link" href="#/bag">Edit bag</a></div>${renderLines(lines, false)}
    <div class="commerce-section-title"><h2>Contact details</h2><a class="text-link" href="#/checkout?mode=quote">Edit details</a></div>${contactDetails({...draft,requests:requestsFor(draft)})}</div>
    ${quoteSummary(lines, date, preview, '<button type="button" class="button" data-prepare>Save quote request</button><p class="commerce-note commerce-privacy">Saves your request and contact details in this browser. You can send it from your app in the next step.</p>')}</div>`, 2)
}

function dateLabel(value) {
  return new Intl.DateTimeFormat('en-IN', {day: 'numeric', month: 'long', year: 'numeric'}).format(value)
}

function requestBody(order) {
  return [
    'Hello My Carat, please confirm these pieces and send me a final quote.',
    '', 'Order request ' + order.id,
    ...order.lines.map(line => `${line.name} · ${lineOptions(line)} · Qty ${line.qty}${line.price===null?' · Price by request':' × '+money(line.price)+' = '+money(line.price * line.qty)}`),
    order.lines.some(ringSizePending) ? 'Please help me confirm the pending ring size before making the ring.' : undefined,
    `Estimated subtotal (${order.catalogueDate}): ${money(total(order.lines))}`,
    previewText(order.goldbackPreview) || undefined, '',
    'Name: ' + order.person.name,
    (order.person.method === 'email' ? 'Please email me at ' + order.person.email : 'Please phone me at ' + order.person.phone),
    order.person.notes ? 'Notes: ' + order.person.notes : '',
    ...(order.person.requests || []),
  ].filter(value => value !== undefined).join('\n').trim()
}

function ordersPage(orders) {
  const status = order => {
    if (!order.purchase) return states[order.status] || states.prepared
    if (order.needsQuote) return 'Quote needed'
    return order.stage === 4 ? 'Delivered · Preview' : 'Preview order'
  }
  return screen([['Home', '#/'], ['Orders']], 'Orders & requests', orders.length
    ? `<p class="commerce-intro">Preview orders and quote requests saved in this browser.</p>
      <ul class="commerce-orders">${orders.map(order => `<li><a href="${esc(href('#/orders', {request: order.id}))}">
      <div><span class="commerce-order-date">${esc(dateLabel(order.created))}</span><h2>${esc(order.lines[0].name)}${order.lines.length > 1 ? ' and more' : ''}</h2>
      <p>${esc(order.id)} · ${pieceCount(order.lines)} · ${esc(status(order))}${order.lines.some(ringSizePending)?' · Ring size pending':''}</p></div>
      <span class="commerce-order-amount">${money(order.needsQuote ? null : order.purchase?.due ?? total(order.lines))}</span></a></li>`).join('')}</ul>
      <a class="text-link" href="#/shop">Return to the collection</a>` : empty(true))
}

function requestPage(order) {
  const {lines} = order
  if (order.purchase) return previewReceipt(order,renderLines(lines,false,true))
  return screen([['Home', '#/'], ['Your requests', '#/orders'], [order.id]], 'Your order request', `
    <p class="commerce-intro commerce-ref">${esc(order.id)} <span>·</span> ${esc(dateLabel(order.created))} <span>·</span> <span data-order-status>${esc(states[order.status] || states.prepared)}</span></p>
    <div class="commerce-grid commerce-grid--request"><section class="commerce-handoff">
      <h2>Send it to your jeweller</h2><p>Opening a draft does not send it. Review the details and send it from your app when ready.</p>
      <a class="button" data-handoff="whatsapp" href="${esc(whatsappDraft(requestBody(order)))}" target="_blank" rel="noopener noreferrer">Open WhatsApp draft</a>
      <a class="button button--outline" data-handoff="email" href="${esc(mailDraft('Order request ' + order.id, requestBody(order)))}">Open email draft</a>
      <button class="commerce-link" type="button" data-download>Download a text copy</button>
      ${temporary ? '<p class="commerce-note">Browser storage is unavailable. Download a copy before closing this page.</p>' : ''}</section>
      <div class="commerce-record"><h2>Request details</h2>${renderLines(lines, false)}
      <p class="commerce-record__subtotal">Estimated subtotal <strong>${money(total(lines))}</strong></p>
      ${previewNote(order.goldbackPreview)}${priceNote(lines,order.catalogueDate)}
      <h2>Contact details</h2>${contactDetails(order.person)}
      <details class="delivery-details"><summary>After your quote is confirmed</summary>
        <p>Confirm the design, size, final price, payment schedule and delivery date with the jeweller. This request does not place an order.</p>
        <a class="text-link" href="#/account?section=orders">Order help</a>
      </details></div></div>
    <div class="commerce-footlinks"><a class="text-link" href="#/orders">All requests</a>
      <button class="commerce-link" type="button" data-forget>Remove from this device</button></div>
    <div class="commerce-forget" data-confirm-forget hidden><p>Remove this request and its contact details from this browser?</p>
      <button class="button button--outline" type="button" data-cancel>Keep request</button>
      <button class="button" type="button" data-confirm-remove>Remove request</button></div>`)
}

function downloadRequest(order) {
  const url = URL.createObjectURL(new Blob([requestBody(order)], {type: 'text/plain;charset=utf-8'}))
  const link = document.createElement('a')
  link.href = url
  link.download = order.id + '.txt'
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function mountCommerce(container, {route, products, catalogueDate, notify = () => {}}) {
  const draft = route.page === 'checkout' ? getDraft() : null
  const orderId = route.params.get('request')
  let reviewed
  let active = true

  function render() {
    const store = readStore()
    const lines = linesFromBag(store.bag, products)
    reviewed = undefined
    if (route.page === 'orders') {
      const order = store.orders.find(item => item.id === orderId)
      if (order) {
        const displayed = displayOrder(order,products)
        reviewed = JSON.stringify(snapshot(displayed.lines))
        container.innerHTML = requestPage(displayed)
      } else container.innerHTML = ordersPage(store.orders.map(item=>displayOrder(item,products)))
    } else if (route.page === 'bag') {
      container.innerHTML = bagPage(lines, catalogueDate)
    } else if (!lines.length) {
      container.innerHTML = screen([...trail, ['Checkout']], 'Your bag is empty', empty())
    } else if (route.params.get('mode') !== 'quote' && total(lines)!==null) {
      const totals=applied(total(lines),store)
      const exchangeEstimate=savedExchange()
      reviewed=JSON.stringify([snapshot(lines),totals,exchangeEstimate])
      showCheckout(container,{
        step:route.params.get('step'),draft,lines,totals,products,exchangeEstimate,
        preferences:paymentPreferences(),summary:action=>summary(lines,catalogueDate,action),
        items:renderLines(lines,false),keep:keepDraft,confirm:place,nextStep
      })
    } else if (route.params.get('step') === 'review' && !contactError(draft)) {
      const preview = quotePreview(lines,store)
      reviewed = JSON.stringify([snapshot(lines),preview])
      container.innerHTML = reviewPage(lines, catalogueDate, draft, preview)
    } else {
      container.innerHTML = detailsPage(lines, catalogueDate, draft)
    }
  }

  // A direct link to a later step may first need an address or contact details.
  function nextStep(path) {
    if (location.hash !== path) { location.hash = path; return }
    render()
    const heading = container.querySelector('h1')
    heading.tabIndex = -1
    heading.focus()
    window.scrollTo(0, 0)
  }

  function saveFormValue(event) {
    const field = event.target
    if(field.matches('[data-exchange]')){
      setPayment({exchange:field.checked})
      render()
      container.querySelector('[href="#/services/exchange?from=bag"]')?.focus({preventScroll:true})
      notify('Exchange removed from your request.')
      return
    }
    if (!field.closest('#order-details') || !['name', 'method', 'email', 'phone', 'notes', 'intent','gift','giftMessage','pin','time'].includes(field.name)) return
    draft[field.name] = field.value
    fieldError(field)
    if (field.name==='pin' || field.name==='gift') {
      const options = container.querySelector('[data-reuse-details]')
      options?.querySelector(`[data-reuse="${field.name}"]`)?.remove()
      if (options && !options.childElementCount) options.remove()
    }
    if (field.name==='gift')container.querySelector('[data-gift-request]').hidden=field.value!=='yes'
    if (field.name==='giftMessage'){
      container.querySelector('.gift-stationery').hidden=!field.value.trim()
      container.querySelector('[data-gift-preview]').textContent=field.value.trim()
      container.querySelector('[data-gift-length]').textContent=field.value.length+' / 160'
    }
    if (field.name === 'method') container.querySelector('[data-contact-field]').innerHTML = contactField(draft)
    keepDraft()
  }

  function submit(event) {
    if (event.target.id === 'preview-fit') {
      event.preventDefault()
      return confirmFit(event.target)
    }
    if (event.target.id !== 'order-details') return
    event.preventDefault()
    const form = event.target
    for (const [key, value] of new FormData(form)) draft[key] = String(value).trim()
    keepDraft()
    const invalid = contactError(draft)
    if (invalid) {
      const [key,message] = invalid
      const field = form.elements.namedItem(key)
      // Open the optional section before focusing a field inside it.
      if (key === 'pin') field.closest('details').open = true
      return fieldError(field,message)
    }
    nextStep('#/checkout?mode=quote&step=review')
  }

  async function confirmFit(form) {
    const data = new FormData(form)
    const before = reviewed
    form.querySelector('[data-confirm-fit]').disabled = true
    const confirmed = await changeStore(store => {
      const order = store.orders.find(item => item.id === orderId)
      if (!order?.purchase) return false
      const current = displayOrder(order,products)
      if (current.needsQuote || JSON.stringify(snapshot(current.lines)) !== before) return false
      const sizes = current.lines.flatMap((line,index) => ringSizePending(line) ? [{index,size:data.get('size-'+index)}] : [])
      if (!sizes.length || sizes.some(({size}) => !validRingSize(size))) return false
      for (const {index,size} of sizes) order.lines[index].preferences = {...current.lines[index].preferences,size}
      order.stage = 0
      return true
    })
    if (!active) return
    render()
    container.querySelector('[data-advance], [data-fit-size]')?.focus()
    notify(confirmed ? 'Ring size confirmed for this preview.' : 'Check the order and choose a valid size for each ring.')
  }

  async function place(plan) {
    const result=await changeStore(store=>{
      if (store.orders.some(item=>item.id===draft.id)) return draft.id
      const lines=snapshot(linesFromBag(store.bag,products))
      const subtotal=total(lines)
      if (!lines.length || subtotal === null || lines.length !== store.bag.length) return null
      const totals=applied(subtotal,store)
      const exchangeEstimate=savedExchange()
      const current=schedule(lines,products,totals.due,draft.paySplit)
      if (!current || current.now!==plan.now || current.later!==plan.later || JSON.stringify([lines,totals,exchangeEstimate])!==reviewed) return null
      const order={
        id:draft.id,created:Date.now(),lines,catalogueDate,stage:0,
        ...(exchangeEstimate ? {exchangeEstimate} : {}),
        city:draft.city,gift:draft.giftOrder,giftMessage:draft.giftOrder ? draft.note?.trim() || '' : '',
        method:draft.paymentMethod, purchase:{...plan,due:totals.due,earn:totals.earn,used:totals.used}
      }
      store.orders.unshift(order)
      store.rewards.unshift(...orderRewards(order,totals))
      store.bag=[]
      return draft.id
    })
    if (!active) return
    if (!result) {
      render()
      notify('Your selection changed. Please review the order again.')
      return
    }
    clearDraft()
    clearPayment()
    location.hash=href('#/orders',{request:result})
  }

  async function prepare() {
    const result = await changeStore(store => {
      if (store.orders.some(item => item.id === draft.id)) return draft.id
      const lines = snapshot(linesFromBag(store.bag, products))
      const goldbackPreview = quotePreview(lines,store)
      if (!lines.length || JSON.stringify([lines,goldbackPreview]) !== reviewed) return null
      const person = {requests:requestsFor(draft),name: draft.name, method: draft.method, notes: draft.notes, [draft.method]: draft[draft.method]}
      store.orders.unshift({id: draft.id, created: Date.now(), catalogueDate, lines, goldbackPreview, person, status: 'prepared'})
      store.bag = []
      return draft.id
    })
    if (!active) return
    if (!result) {
      render()
      notify('Your bag or GoldBack changed. Please review the quote again.')
      return
    }
    clearDraft()
    clearPayment()
    location.hash = href('#/orders', {request: result})
  }

  async function editQuantity(button) {
    const key = button.dataset.row || button.dataset.remove
    const delta = Number(button.dataset.qty || 0)
    let removed
    await changeStore(store => {
      const line = store.bag.find(item => rowKey(item) === key)
      if (!line) return
      if (!delta) {
        removed = {row:line, index:store.bag.indexOf(line)}
        store.bag.splice(removed.index, 1)
      }
      else line.qty = Math.max(1, line.qty + delta)
    })
    if (!active) return
    render()
    const options = [...container.querySelectorAll('[data-row]:not(:disabled)')]
    const next = options.find(item => item.dataset.row === key && item.dataset.qty === String(delta))
      || options.find(item => item.dataset.row === key) || options[0] || container.querySelector('.commerce-empty a')
    next?.focus({preventScroll: true})
    const lines = linesFromBag(readStore().bag, products)
    if (removed) {
      notify('Removed from your bag.', async () => {
        await changeStore(store => {
          const existing = store.bag.find(item => rowKey(item) === key)
          if (existing) existing.qty += removed.row.qty
          else store.bag.splice(removed.index, 0, removed.row)
        })
        if (active) {
          render()
          const restored = [...container.querySelectorAll('[data-remove]')].find(el => el.dataset.remove === key)
          restored?.focus({preventScroll:true})
          notify('Restored to your bag.')
        }
      })
    } else notify(pieceCount(lines) + ' in your bag. Subtotal ' + money(total(lines)) + '.')
  }

  async function click(event) {
    const target = event.target.closest('button, a')
    if (!target) return
    if (target.matches('[data-reuse]')) {
      const form = target.form
      const key = target.dataset.reuse
      const values = key === 'pin' ? {pin:draft.deliveryPin} : {gift:'yes',giftMessage:draft.note || ''}
      form.querySelector('.delivery-details').open = true
      for (const [name,value] of Object.entries(values)) {
        const field = form.elements.namedItem(name)
        field.value = value
        field.dispatchEvent(new Event('input',{bubbles:true}))
      }
      form.elements.namedItem(key).focus()
      return
    }
    if(target.matches('[data-redeem]')){
      redeemSheet(container,{readTotal:()=>bagEstimate(products),readBalance:rewardsBalance,after:message=>{
        render()
        container.querySelector('[data-redeem]')?.focus({preventScroll:true})
        notify(message)
      }})
      return
    }
    if(target.matches('[data-remove-reward]')){
      setPayment({goldback:0})
      render()
      container.querySelector('[data-redeem]')?.focus({preventScroll:true})
      notify('GoldBack removed.')
      return
    }
    if(target.matches('[data-bag-offer]')){
      offers(container,bagEstimate(products),()=>{
        render()
        container.querySelector('[data-bag-offer]')?.focus({preventScroll:true})
        notify('Payment preference updated.')
      })
      return
    }
    if (target.matches('[data-qty], [data-remove]')) return editQuantity(target)
    if (target.matches('[data-prepare]')) {
      target.disabled = true
      return prepare()
    }
    const order = readStore().orders.find(item => item.id === orderId)
    if (!order) return
    if (target.matches('[data-advance]') && order.purchase) {
      await changeStore(store=>{
        const found=store.orders.find(item=>item.id===orderId)
        if (!found?.purchase || found.stage !== Number(target.dataset.advance)) return
        const current = displayOrder(found,products)
        if (!current.needsQuote && !current.lines.some(ringSizePending)) found.stage=Math.min(4,found.stage+1)
      })
      if(active) {
        render()
        const step=container.querySelector('.delivery-tracker [aria-current]')
        if (step) {step.tabIndex=-1;step.focus()}
      }
      return
    }
    if (target.matches('[data-forget], [data-cancel]')) {
      const opening = target.hasAttribute('data-forget')
      container.querySelector('[data-confirm-forget]').hidden = !opening
      container.querySelector(opening ? '[data-cancel]' : '[data-forget]').focus()
    } else if (target.matches('[data-confirm-remove]')) {
      await changeStore(store => {
        store.orders = store.orders.filter(item => item.id !== orderId)
        store.rewards = store.rewards.map(entry=>entry.order===orderId
          ? {...entry,order:'Preview',title:entry.amount<0?'GoldBack used':'Purchase reward'}
          : entry)
      })
      if (active) location.hash = '#/orders'
    } else if (target.matches('[data-handoff], [data-download]')) {
      const status = target.dataset.handoff || 'download'
      if (status === 'download') downloadRequest(displayOrder(order,products))
      await changeStore(store => {
        const stored = store.orders.find(item => item.id === orderId)
        if (stored) stored.status = status
      })
      const label = active && container.querySelector('[data-order-status]')
      if (label) label.textContent = states[status]
    }
  }

  function onStorage(event) {
    if (event.key !== storeKey && event.key !== null) return
    // Preserve the typing position when only another tab's bag changed.
    if (container.querySelector('#order-details, #preview-address')) {
      const lines = linesFromBag(readStore().bag, products)
      const aside = container.querySelector('.commerce-summary')
      const quote = route.params.get('mode') === 'quote' || total(lines) === null
      if (lines.length && aside && quote === !!container.querySelector('#order-details')) {
        aside.outerHTML = quote ? quoteSummary(lines, catalogueDate) : summary(lines, catalogueDate)
        return
      }
    }
    render()
  }

  render()
  container.addEventListener('click', click)
  container.addEventListener('input', saveFormValue)
  container.addEventListener('submit', submit)
  window.addEventListener('storage', onStorage)
  return () => {
    active = false
    container.removeEventListener('click', click)
    container.removeEventListener('input', saveFormValue)
    container.removeEventListener('submit', submit)
    window.removeEventListener('storage', onStorage)
  }
}
