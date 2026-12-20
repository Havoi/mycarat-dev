import {profile, recentPieces, clearRecentPieces} from './preferences.js'
import {quoteFor} from './pricing.js'
import {icon, money, breadcrumbs, discoveryEdits, escapeHTML, href, materialChoices, pieceCard, pieceTypes} from './view.js'
import {serviceRoutes} from './services.js'

const commonTerms = new Map(Object.entries({
  solitaires:'solitaire', rings:'ring', pendants:'pendant', earrings:'earring', bracelets:'bracelet',
  studs:'stud', diamonds:'diamond', coins:'coin', bars:'bar', gemstones:'gemstone', gifting:'gift',
  jewelry:'jewellery', jeweler:'jeweller', hoops:'hoop', huggies:'huggie', bands:'band',
  necklaces:'necklace', bangles:'bangle', chains:'chain', mangalsutras:'mangalsutra', sets:'set',
  drops:'drop', danglers:'dangler', charms:'charm', pearls:'pearl', gifts:'gift', stacks:'stack'
}))
const startingPoints = ['Rings under ₹50,000', 'Solitaires', 'Gold coins', 'Exchange', 'GoldBack']
const destinations = [
  {label:'Men’s jewellery',path:'#/table/all?wearer=men',terms:'men mens for him male jewellery gifts rings'},
  {label:'Couple bands',path:'#/table/all?style=couple-band',terms:'couples bands promise rings pair wedding matching'},
  {label:'Ask about children’s jewellery',path:'#/custom?type=children',terms:'kids children childrens jewellery child baby'},
  {label:'Ask about watches',path:'#/custom?type=watches',terms:'watch watches'},
  {label:'Find your style',path:'#/finder',terms:'style quiz finder recommendations personal picks'},
  {label:'Saved quotes',path:'#/quotes',terms:'saved quotes estimate pricing quotation purchase price comparison itemised'},
  {label:'Choose a piece to engrave',path:'#/table/all',terms:'engraving engrave personalise personalize personalisation letters initials name date customisation customization'},
  {label:'Virtual try-on',path:'#/table/all?worn=yes',terms:'try on virtual camera photo fit'},
  {label:'Orders and delivery',path:'#/account?section=orders',terms:'account delivery orders shipping shipment tracking order status purchase certificates'},
  {label:'Delivery and returns',path:'#/care?topic=delivery',terms:'delivery date pincode shipping days'},
  {label:'Shortlist',path:'#/shortlist',terms:'your saved pieces favourites favorites wishlist wish list short list compare jewellery'},
  {label:'Saved briefs',path:'#/account?section=designs',terms:'brief designs custom bespoke tracker commissions drafts design requests'},
  {label:'Service requests',path:'#/requests',terms:'my service request track consultations valuations appointments'},
  {label:'Orders and quotes',path:'#/orders',terms:'my order requests history'},
  {label:'Shopping bag',path:'#/bag',terms:'your bag cart basket'},
  {label:'Customise price',path:'#/customise-price',terms:'customize price studio budget gold purity diamond grade'},
  {label:'Customise design',path:'#/customise-design',terms:'customize design studio engraving shape size'},
  {label:'Account and preferences',path:'#/account',terms:'your my account login sign in profile sizes address preferences orders'},
  {label:'Jewellery guides',path:'#/journal',terms:'journal learn about jewellery'},
  {label:'Diamond buying guide',path:'#/journal?read=diamonds',terms:'guides diamond buying lab natural cut colour clarity carat 4cs grades'},
  {label:'Jewellery care',path:'#/journal?read=care',terms:'clean store care maintain jewellery'},
  {label:'Book an appointment',path:'#/services/appointment',terms:'appointments booking visit the boutique Indore store location address'},
  {label:'Exchange gold',path:'#/services/exchange',terms:'estimate my gold value'},
  {label:'Size guide',path:'#/services/guide',terms:'ring size chart bracelet sizing'},
  {label:'GoldBack wallet',path:'#/wallet',terms:'gold back rewards loyalty points balance redeem'},
  {label:'Gift finder', path:'#/gifts', terms:'gifts gifting birthday anniversary find a gift ideas'},
  ...serviceRoutes.map(item => ({label:item.title, path:item.path, terms:item.terms})),
  ...[['necklaces','necklace'],['bangles','bangle'],['chains','chain'],['mangalsutras','mangalsutra']].map(([type,label]) => ({
    label:'Design a ' + label, path:'#/custom?type=' + type, terms:type + ' ' + label + ' custom design bespoke',
  })),
  ...materialChoices.map(item => ({label: item.title, path: '#/shop/material/' + item.id, terms: item.title + (item.bullion ? ' bullion' : '')})),
  ...discoveryEdits.map(item => ({label: item.title, path: '#/shop/edit/' + item.id, terms: item.title})),
  {label: 'Make your own', path: '#/custom', terms: 'custom design bespoke commission sketch keepsake heirloom design your own'},
  {label: 'Consult a jeweller', path: '#/consult', terms: 'consult appointment jeweller advice'},
  {label: 'Customer care', path: '#/care', terms: 'customer care sizing help returns shipping contact'},
].map(item => ({...item, title: words(item.label).join(' '), index:words(item.label + ' ' + item.terms)}))

function words(input) {
  return input.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/\b(men|women|children)[’']?s\b/g, '$1')
    .replace(/\bgold[\s-]+back\b/g, 'goldback')
    .replace(/\bear[\s-]+rings?\b/g, 'earring')
    .replace(/\b(rose|white|yellow)gold\b/g, '$1 gold')
    .replace(/\blabgrown\b/g, 'lab grown')
    .replace(/\bmangal[\s-]+sutr(as?)\b/g, 'mangalsutr$1')
    .split(/[^\p{L}\p{N}]+/u).filter(Boolean)
    .map(word => commonTerms.get(word) ?? word)
}

function matches(tokens, index) {
  return tokens.every(token => index.some(word => word.startsWith(token)))
}

function matchingPages(tokens, filtered) {
  const phrase = tokens.join(' ')
  const exact = destinations.find(item => item.title === phrase)
  // A jewellery filter should not hide a service requested by its full name.
  if (exact && (filtered || !exact.path.startsWith('#/shop/'))) return [exact]
  if (filtered) return []
  const pages = new Map(exact ? [[exact.path, exact]] : [])
  for (const item of destinations) {
    if (!pages.has(item.path) && matches(tokens, item.index)) pages.set(item.path, item)
  }
  return [...pages.values()]
}

// Apply only an explicit price constraint. Numbers in a piece reference or
// a gold-purity search must never be mistaken for a price.
function parseSearch(query) {
  const constraint = /\b(under|below|less than|up\s*to|within|over|above)\s*(?:₹|rs\.?|inr)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k|l|lakhs?|lacs?)?\b/i
  const match = query.match(constraint)
  const tokens = words(query.replace(constraint, ' '))
  if (!match) return {tokens, accepts: () => true}
  const [, qualifier, amount, unit] = match
  const factor = !unit ? 1 : /^k$/i.test(unit) ? 1000 : 100000
  const value = Math.round(Number(amount.replaceAll(',', '')) * factor)
  if (/over|above/i.test(qualifier)) return {tokens, accepts: price => price > value, label: 'Over ' + money(value)}
  if (/up|within/i.test(qualifier)) return {tokens, accepts: price => price <= value, label: 'Up to ' + money(value)}
  return {tokens, accepts: price => price < value, label: 'Under ' + money(value)}
}

export function mountSearch(container, {route, products}) {
  const recent = recentPieces()
  container.innerHTML = `<div class="shell search-page">
    ${breadcrumbs([['Home', '#/'], ['Search']])}
    <div class="search-head"><h1>Search</h1>
      <form class="search-form" role="search" aria-label="Boutique search">
        <label for="collection-query" class="visually-hidden">Search by piece, metal, budget or service</label>
        <div class="search-entry">${icon('search',21)}
          <input id="collection-query" type="search" inputmode="search" enterkeyhint="search" autocomplete="off" maxlength="100" placeholder="Piece, metal, budget or service">
          <button type="button" class="clear-query" hidden>Clear</button>
        </div>
      </form>
      <div class="query-ideas" aria-label="Suggested searches">${startingPoints.map(term => `<button type="button" data-query="${term}">${term}</button>`).join('')}</div>
      <details class="search-filters"><summary>${icon('filter',17)}Filters <span></span>${icon('down',15)}</summary><div>
        <label>Piece type<select id="find-type"><option value="">All pieces</option>${pieceTypes.map(type => `<option value="${type.id}">${type.title}</option>`).join('')}</select></label>
        <label>Budget<select id="find-budget"><option value="">Any budget</option><option value="under25">Under ₹25,000</option><option value="25to100">₹25,000 to ₹1 lakh</option><option value="100to500">₹1 lakh to ₹5 lakh</option><option value="over500">₹5 lakh and above</option></select></label>
        <label>Occasion<select id="find-occasion"><option value="">Any occasion</option>${[['everyday','Everyday'],['engagement','Engagement'],['anniversary','Anniversary'],['wedding','Wedding'],['gift','Gifting'],['party','Party'],['festive','Festive']].map(([id,label])=>`<option value="${id}">${label}</option>`).join('')}</select></label>
        <button type="button" class="link-button" id="reset-find">Clear filters</button>
      </div></details>
    </div>
    <section class="recent-pieces" hidden aria-labelledby="recent-title">
      <div class="search-summary"><h2 id="recent-title">Recently viewed</h2><button class="link-button" type="button" aria-label="Clear recently viewed pieces">Clear</button></div>
      <div class="recent-grid">${recent.map(({product, finish}) => `<a href="${escapeHTML(href('#/piece/' + product.id, {from:'#/search', metal:finish.id}))}" data-recent="${escapeHTML(product.id)}" aria-label="${escapeHTML(product.name)} in ${finish.label.toLowerCase()}"><img alt="" width="120" height="120" src="${escapeHTML(finish.images[0].src)}"></a>`).join('')}</div>
    </section>
    <div class="search-summary"><h2 id="matches-heading">All jewellery</h2><p role="status" id="match-count"></p></div>
    <div id="search-links" class="search-links"></div><div id="search-pieces" class="piece-grid"></div>
    <div class="search-more"><button type="button" class="button button--outline" hidden>Show more pieces</button></div>
  </div>`
  const input = container.querySelector('#collection-query')
  const clear = container.querySelector('.clear-query')
  const resultList = container.querySelector('#search-pieces')
  const heading = container.querySelector('#matches-heading')
  const recentSection = container.querySelector('.recent-pieces')
  recentSection.querySelector('button').addEventListener('click', () => {
    clearRecentPieces()
    recent.length = 0
    recentSection.querySelector('.recent-grid').replaceChildren()
    recentSection.hidden = true
    input.focus({preventScroll:true})
  })
  const more = container.querySelector('.search-more button')
  const filters = Object.fromEntries(['type','budget','occasion'].map(key => [key, container.querySelector('#find-' + key)]))
  for (const [key, select] of Object.entries(filters)) select.value = route.params.get(key) || ''
  if (Object.values(filters).some(select => select.value)) container.querySelector('.search-filters').open = true
  let limit = Math.max(24, Math.min(products.length, Number.parseInt(route.params.get('show'),10) || 24))
  input.value = (route.params.get('q') || '').slice(0, 100)
  const indexed = products.map(product => {
    const edits = discoveryEdits.filter(item => item.pieces.includes(product.id)).map(item => item.title)
    const text = [product.name, product.sourceId, product.story, product.style, product.type, ...Object.values(product.specifications), ...product.finishes.map(f => f.label), product.material === 'gold' ? '' : 'diamond natural lab grown', ...product.tags.filter(tag => !tag.startsWith('price-tier:')), ...edits].join(' ')
    return {product, terms: words(text)}
  })

  function renderResults() {
    const query = input.value.trim()
    const {tokens, accepts, label} = parseSearch(query)
    const {type, budget, occasion} = Object.fromEntries(Object.entries(filters).map(([key, select]) => [key,select.value]))
    const filtered = Boolean(type || budget || occasion)
    const pages = tokens.length && !label ? matchingPages(tokens, filtered) : []
    const origin=tokens.includes('lab')?'lab':tokens.includes('natural')?'natural':profile().origin||'lab'
    const priceFor=product=>quoteFor(product,{origin}).total
    const range = {under25:[0,25000], '25to100':[25000,100000], '100to500':[100000,500000], over500:[500000,Infinity]}[budget] || [0,Infinity]
    const pieces = query && !tokens.length && !label ? [] : indexed.filter(({product, terms}) => (!product.byRequest || (!label&&!budget)) && accepts(priceFor(product)) && matches(tokens, terms) &&
      (!type || type === product.type) && priceFor(product) >= range[0] && priceFor(product) < range[1] &&
      (!occasion || product.tags?.includes('occasion:' + occasion)))
    const from = href('#/search', {q: query, type, budget, occasion, show:limit > 24 ? limit : ''})
    if (location.hash !== from) history.replaceState(history.state, '', from)
    clear.hidden = !input.value
    recentSection.hidden = !recent.length || Boolean(query || filtered)
    const filterCount = [type, budget, occasion].filter(Boolean).length
    container.querySelector('.search-filters summary span').textContent = filterCount ? '(' + filterCount + ')' : ''
    heading.textContent = label || (query || filtered ? 'Search results' : 'All jewellery')
    const pieceCount = pieces.length + (pieces.length === 1 ? ' piece' : ' pieces')
    const pathCount = pages.length + (pages.length === 1 ? ' collection or service' : ' collections and services')
    container.querySelector('#match-count').textContent = (pages.length ? pieceCount + ' · ' + pathCount : pieceCount) + (pieces.length > limit ? ' · Showing ' + limit : '')
    container.querySelector('#search-links').innerHTML = pages.length ? `<nav aria-label="Matching collections and services">${pages.map(item => `<a href="${escapeHTML(item.path)}">${escapeHTML(item.label)}</a>`).join('')}</nav>` : ''
    const metal = ['rose', 'white', 'yellow'].find(finish => tokens.includes(finish))
    more.hidden = pieces.length <= limit
    resultList.innerHTML = pieces.slice(0,limit).map(({product}) => pieceCard(product, href('#/piece/' + product.id, {from, metal, origin:product.material === 'gold' ? '' : origin}), product.finishes.find(f => f.id === metal)?.images[0],false,{origin})).join('')
    if (!pieces.length && !pages.length) resultList.innerHTML = `<div class="tray__empty"><h3>${query ? 'No matches for “' + escapeHTML(query) + '”' : 'No pieces match these filters'}</h3><p>Try another search or change a filter. You can also bring this idea to a jeweller.</p><a class="button button--outline" href="#/custom">Start a custom design</a></div>`
  }
  function resetPage() { limit = 24; renderResults() }
  input.addEventListener('input', resetPage)
  for (const select of Object.values(filters)) select.addEventListener('change', resetPage)
  container.querySelector('#reset-find').addEventListener('click', () => { for (const select of Object.values(filters)) select.value = ''; resetPage() })
  more.addEventListener('click', () => {
    const previousCount = limit
    limit += 24
    renderResults()
    resultList.children[previousCount]?.querySelector('a')?.focus()
  })
  container.querySelector('form').addEventListener('submit', event => {
    event.preventDefault()
    renderResults()
    const service = container.querySelector('#search-links a:only-child')
    if (service && !resultList.childElementCount) return service.focus()
    heading.tabIndex = -1
    heading.focus()
  })
  clear.addEventListener('click', () => { input.value = ''; resetPage(); input.focus() })
  for (const button of container.querySelectorAll('[data-query]')) {
    button.addEventListener('click', () => { input.value = button.dataset.query; resetPage() })
  }
  renderResults()
}

const occasions = [['gift','Just because'],['anniversary','Anniversary'],['wedding','Wedding'],['festive','Festive']]
const tastes = [
  ['everyday','Minimal', ['occasion:everyday','style:stud','style:band','style:stackable']],
  ['classic','Classic', ['style:solitaire','style:tennis','style:halo']],
  ['bold','Bold', ['style:statement','style:cocktail','style:cluster']],
]
const caps = [50000, 100000, 200000, 500000]

// Gift limits are whole rupees. The style quiz uses a separate set of named ranges.
export function giftFields(params) {
  const occasion = params.get('occasion')
  const taste = params.get('taste')
  const cap = params.get('cap')
  const fields = {}
  if (occasions.some(([key]) => key === occasion)) fields.occasion = occasion
  if (tastes.some(([key]) => key === taste)) fields.taste = taste
  if (/^[1-9]\d{0,7}$/.test(cap)) fields.cap = cap
  return fields
}

export function giftSummary({occasion, taste, cap}) {
  return [occasions.find(([key]) => key === occasion)?.[1], tastes.find(([key]) => key === taste)?.[1],
    cap && 'Up to ' + money(cap)].filter(Boolean).join(' · ')
}

// Rank by the merchant's occasion and style tags. The budget is always a hard limit.
// Alternate types within each score so one popular category cannot crowd out the rest.
function giftSelection(products, {occasion, taste, cap}) {
  const {origin}=profile()
  const price=p=>quoteFor(p,{origin}).total
  const tags = tastes.find(([key]) => key === taste)?.[2] || []
  const score = piece => 4 * Number(piece.tags.includes('occasion:' + occasion)) +
    2 * Number(tags.some(tag => piece.tags.includes(tag))) + Number(piece.tags.includes('occasion:gift'))
  const groups = new Map()
  for (const piece of products) {
    const total = price(piece)
    if (total === null || (cap && total > Number(cap))) continue
    const key = score(piece)
    if (!groups.has(key)) groups.set(key, new Map())
    const types = groups.get(key)
    if (!types.has(piece.type)) types.set(piece.type, [])
    types.get(piece.type).push(piece)
  }
  const picks = []
  for (const key of [...groups.keys()].sort((a,b) => b-a)) {
    const stacks = [...groups.get(key).values()].map(items => items.sort((a,b) => price(a)-price(b)))
    while (stacks.some(items => items.length)) {
      for (const stack of stacks) {
        if (stack.length) picks.push(stack.shift())
        if (picks.length === 8) return picks
      }
    }
  }
  return picks
}

export function mountGifts(container, {products, route, media, catalogueDate}) {
  const initial = giftFields(route.params)
  const limits = initial.cap && !caps.includes(Number(initial.cap)) ? [...caps, Number(initial.cap)].sort((a,b) => a-b) : caps
  const golden = document.documentElement.dataset.design==='golden-hour'
  function choices(name, question, options) {
    const index = Math.max(0, options.findIndex(([key]) => key === initial[name]))
    return `<fieldset><legend>${question}</legend>
      <div class="gift-options">${options.map(([key,label], i) => `<label>
        <input type="radio" name="${name}" value="${key}"${index === i ? ' checked' : ''}><span>${label}</span></label>`).join('')}</div>
    </fieldset>`
  }
  container.innerHTML = `<div class="shell gift-page">
    ${breadcrumbs([['Home','#/'], ['Shop','#/shop'], ['Gift finder']])}
    <div class="gift-layout">
      <div class="gift-photo"><img src="${golden?media.keepsake:media.gift}" alt="${golden?'A diamond ring in a champagne velvet box':'Diamond flower earrings in a lilac velvet gift box'}" fetchpriority="high"></div>
      <form class="gift-form">
        <h1>Find a gift</h1>
        ${choices('occasion', 'What’s the occasion?', occasions)}
        ${choices('taste', 'What’s their style?', [['','Surprise me'], ...tastes])}
        ${choices('cap', 'What’s your budget?', [['','Any'], ...limits.map(n => [String(n), 'Up to ' + money(n)])])}
        <button type="submit" class="button">Show gift ideas ${icon('arrow',20)}</button>
      </form>
    </div>
    <section class="gift-results" aria-labelledby="gift-title">
      <div class="shelf-heading"><h2 id="gift-title" tabindex="-1">Gift ideas</h2><a href="#/table/all?edit=gifting">All gifts ${icon('arrow',19)}</a></div>
      <p class="gift-rationale" role="status"></p>
      <div class="gift-timing">${icon("calendar",19)}<p>Allow 12–19 business days from payment. <a href="#/consult">Check your gift date</a></p></div>
      <div class="piece-grid"></div>
      <p class="tray__note">Estimates from ${catalogueDate}. A jeweller will confirm your final price.</p>
    </section>
  </div>`
  const form = container.querySelector('form')
  const results = container.querySelector('.gift-results')
  function draw() {
    const filters = giftFields(new FormData(form))
    const from = href('#/gifts', filters)
    history.replaceState(history.state, '', from)
    const picks = giftSelection(products, filters)
    results.querySelector('.gift-rationale').textContent = picks.length
      ? giftSummary(filters) + '. Closest matches first.'
      : filters.cap ? 'No pieces within ' + money(filters.cap) + '. Try a higher budget or ask a jeweller.' : 'Ask a jeweller for gift ideas.'
    results.querySelector('.piece-grid').innerHTML = picks.length
      ? picks.map(product => pieceCard(product, href('#/piece/' + product.id, {from, ...filters}))).join('')
      : `<a class="text-link" href="${escapeHTML(href('#/consult', filters))}">Ask a jeweller ${icon('arrow',18)}</a>`
    results.querySelector('.gift-timing').hidden = !picks.length
    results.querySelector('.gift-timing a').href = href('#/consult',{...filters,reason:'delivery'})
    results.querySelector('.shelf-heading a').href = href('#/table/all',{edit:'gifting', budget:filters.cap, from})
  }
  form.addEventListener('change', draw)
  form.addEventListener('submit', event => {
    event.preventDefault()
    results.querySelector('h2').focus({preventScroll:true})
    results.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth'})
  })
  draw()
}
