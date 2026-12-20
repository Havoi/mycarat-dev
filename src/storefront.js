import {rememberPhoto, revealPhoto, stopPhotoMotion} from './photo-motion.js'
import {mountRequests} from './requests.js'
import {mountAtelier,invitations} from './atelier.js'
import {mountWallet} from './wallet.js'
import {customerCare,mountJournal} from './journal.js'
import {mountFinder} from './finder.js'
import {mountAccount} from './account.js'
import {savedPieces, watchShortlist} from './preferences.js'
import {media} from './catalogue.js'
import {catalogueDate,products} from './pricing.js'
import {serviceRoutes, mountServices} from './services.js'
import {mountStudio} from './studios.js'
import {bagCount, bagEstimate, mountCommerce, watchBag, rewardsBalance} from './commerce.js'
import {mountGifts, mountSearch} from './discovery.js'
import {mountPiece, mountShortlist, mountTable, bindPieceCards, syncHearts} from './shop.js'
import {icon, pieceCard, breadcrumbs, discoveryEdits, featuredPieces, findDiscoveryEdit, escapeHTML, href, indexCollections, materialChoices, money, mountDiscovery, pieceTypes} from './view.js'

function shelfHeading(id, title, path, linkLabel = 'View all') {
  return `<div class="shelf-heading"><h2 id="${id}">${title}</h2><a href="${path}">${linkLabel} ${icon('arrow',19)}</a></div>`
}

function homeMerchandise(products, settings) {
  const edit = findDiscoveryEdit('golden-hour')
  const picks = featuredPieces(products.filter(p => edit.pieces.includes(p.id)), edit).slice(0,4)
  return `<section class="piece-shelf shell hg-picks" aria-labelledby="picks-title">
    ${shelfHeading('picks-title', escapeHTML(settings.picks || 'The Golden Hour edit'), '#/table/all?edit=golden-hour', 'View all ' + edit.pieces.length)}
    <div class="piece-grid">${picks.map(p => pieceCard(p, href('#/piece/' + p.id, {from:'#/'}))).join('')}</div>
    <a class="hg-finder" href="#/finder">${icon('jewel',22)}<span>Find your style</span><small>Take the four-question quiz</small>${icon('right',18)}</a>
  </section>`
}

function giftInvitation(settings) {
  return `<section class="hg-keepsake" aria-label="Gift finder">
    <img src="${escapeHTML(media.giving)}" alt="A diamond pendant draped over a ribbon-wrapped gift" loading="lazy">
    <div><p>Gifts &amp; occasions</p><h2>A little forever</h2>
      <a href="${escapeHTML(settings.gifts || '#/gifts')}">Find a gift</a>
    </div>
  </section>`
}

function homeServices(media, settings){
  return `<section class="hg-atelier shell" aria-labelledby="atelier-heading">
    <div class="atelier-image"><img loading="lazy" src="${escapeHTML(media.consult)}" alt="A My Carat jeweller examining a ring"></div>
    <div><p>Personal service</p><h2 id="atelier-heading">Meet your jeweller in Indore</h2>
    ${[
      ['consult','Consult a jeweller','Ask about a piece, a stone or a budget.','chat'],
      ['services/exchange','Exchange old gold','Estimate the value of a piece you own.','exchange'],
      ['services/goldback',settings.walletTitle || 'GoldBack rewards','See how to earn and use your rewards.','wallet'],
      ['services/appointment','Book a visit','Visit the boutique or arrange a video call.','calendar'],
    ].map(([path,title,copy,glyph])=>`<a href="#/${path}">${icon(glyph,22)}<span>${escapeHTML(title)}<small>${copy}</small></span>${icon('right',18)}</a>`).join('')}
    </div>
  </section>
  <nav class="hg-trust" aria-label="The My Carat promise">
    <a href="#/services/guide?topic=gold">${icon('shield')}BIS hallmark</a>
    <a href="#/services/guide?topic=igi">${icon('jewel')}Diamond reports</a>
    <a href="#/care?topic=delivery">${icon('box')}Insured shipping</a>
    <a href="#/care?topic=returns">${icon('exchange')}Returns &amp; care</a>
  </nav>
  <p class="hg-signature">Shine forever <svg viewBox="0 0 32 36" width="27" height="31" aria-hidden="true"><path d="M10 34C29 12 32 6 28 3 24 0 18 9 14 18 13 3 2 2 3 10c1 8 6 14 12 21" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg></p>`
}

function initCampaign(container, motion) {
  const hero = container.querySelector('.campaign')
  const stories = [...hero.querySelectorAll('.campaign-story')]
  const steps = [...hero.querySelectorAll('[data-slide]')]
  let selected = 0

  function show(next) {
    const index = (next + stories.length) % stories.length
    if (selected === index) return
    const wasInStory = stories[selected].contains(document.activeElement)
    selected = index
    hero.removeAttribute('data-intro')
    hero.dataset.index = index
    stories.forEach((story, i) => {
      story.inert = i !== index
      story.classList.toggle('is-current', i === index)
      steps[i].setAttribute('aria-pressed', String(i === index))
    })
    if (wasInStory) stories[index].querySelector('a').focus({preventScroll:true})
    hero.querySelector('[role="status"]').textContent = `${index + 1} of ${stories.length}. ${stories[index].querySelector('p').textContent}`
    history.replaceState({...history.state, campaign:index}, '')
  }
  if (stories[history.state?.campaign]) show(history.state.campaign)
  hero.addEventListener('click', e => {
    const button = e.target.closest('button')
    if (!button) return
    show(button.hasAttribute('data-slide') ? Number(button.dataset.slide) : selected + Number(button.dataset.step))
  })
  hero.addEventListener('keydown', e => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return
    e.preventDefault()
    show(selected + (e.key === 'ArrowLeft' ? -1 : 1))
    if (steps.includes(e.target)) steps[selected].focus()
  })
  let start
  hero.addEventListener('pointerdown', e => {
    if (e.isPrimary && !e.target.closest('a,button')) {
      start = {x:e.clientX, y:e.clientY}
      hero.setPointerCapture(e.pointerId)
    }
  })
  hero.addEventListener('pointercancel', () => { start = null })
  hero.addEventListener('pointerup', e => {
    if (!start || !e.isPrimary) return
    const dx = e.clientX - start.x
    if (Math.abs(dx) > Math.max(42, Math.abs(e.clientY - start.y) * 1.4)) show(selected + (dx < 0 ? 1 : -1))
    start = null
  })
  const rail = container.querySelector('.jewel-types')
  if (history.state?.categoryOffset) rail.scrollLeft = history.state.categoryOffset
  rail.addEventListener('click', () => history.replaceState({...history.state, categoryOffset:rail.scrollLeft}, ''))
  const observer = new IntersectionObserver((entries) => {
    for (const {target,isIntersecting} of entries) {
      if (!isIntersecting) continue
      observer.unobserve(target)
      if (motion.matches) target.animate([{transform:'translateY(10px)', opacity:.65}, {transform:'none', opacity:1}], {duration:360, easing:'ease-out'})
    }
  })
  container.querySelectorAll('.piece-shelf, .make-pair, .hg-atelier, .hg-keepsake').forEach(section => observer.observe(section))
  return () => observer.disconnect()
}

const main = document.querySelector('#content')
const liquid = document.querySelector('#bloom-sections')
const view = document.querySelector('#bloom-view')
const root = document.documentElement.dataset.home || '/'
const brandName = document.documentElement.dataset.brand || 'My Carat'
const pageTitle = document.title
let content = liquid
let entranceCleanup
const header = document.querySelector('#site-header')
const footer = document.querySelector('#site-footer')
const announcement = document.querySelector('#site-announcement')
const inspirations = [
  {id: 'sketch', title: 'A sketch', action: 'Start with my sketch', description: 'A pencil line can be enough. Bring your drawing and tell the jeweller which detail you want to keep.'},
  {id: 'heirloom', title: 'A keepsake', action: 'Start with my keepsake', description: 'A leaf on an old locket, a clasp you remember. Bring a photograph of the detail you want to carry into a new piece.'},
  {id: 'occasion', title: 'An occasion', action: 'Design for my occasion', description: 'Start with the person and the day. A colour, a date or a detail from what they’ll wear can guide the design.'},
]
const routes = new Map([
  ['/', {page: 'entrance', title: 'Fine Jewellery'}],
  ['/customise-price',{page:'atelier',title:'Customise price'}],
  ['/customise-design',{page:'atelier',title:'Customise design'}],
  ['/requests',{page:'requests',title:'Service requests'}],
  ['/wallet',{page:'wallet',title:'GoldBack wallet'}],
  ['/shop', {page: 'hall', title: 'Shop jewellery'}],
  ['/finder',{page:'finder',title:'Find your style'}],
  ['/gifts', {page: 'gifts', title: 'Gift finder'}],
  ['/shop/diamonds', {page: 'section', title: 'Diamonds'}],
  ['/table/rings', {page: 'table', title: 'Rings', type: 'rings'}],
  ['/table/pendants', {page: 'table', title: 'Pendants', type: 'pendants'}],
  ['/table/all', {page: 'table', title: 'All jewellery', type: 'all'}],
  ['/consult', {page: 'consult', title: 'Consult a jeweller'}],
  ['/custom', {page: 'custom', title: 'Make your own'}],
  ['/shortlist', {page: 'shortlist', title: 'Your shortlist'}],
  ['/search', {page: 'search', title: 'Search'}],
  ['/account', {page:'account',title:'Your account'}],
  ['/quotes', {page:'account',title:'Saved quotes'}],
  ['/bag', {page: 'bag', title: 'Your bag'}],
  ['/checkout', {page: 'checkout', title: 'Order request'}],
  ['/orders', {page: 'orders', title: 'Orders and requests'}],
  ['/journal', {page:'journal',title:'Jewellery guides'}],
  ['/care', {page: 'care', title: 'Customer care'}],
])

indexCollections(products)
for (const type of pieceTypes) {
  routes.set('/table/' + type.id, {page:'table', title:type.title, type:type.id})
}
for (const service of serviceRoutes) {
  routes.set(service.path.slice(1), {page:'services', title:service.title})
}
for (const product of products) {
  routes.set(`/piece/${product.id}`, {page: 'piece', title: product.name, product})
}
for (const edit of discoveryEdits) {
  routes.set('/shop/edit/' + edit.id, {page: 'edit', title: edit.title, edit: edit.id})
}
for (const choice of materialChoices) {
  routes.set('/shop/material/' + choice.id, {page: 'material', title: choice.title, material: choice.id})
}

let activeRoute
let cleanup
let toastTimer
let tappedDestination
let tappedSource
const motion = matchMedia('(prefers-reduced-motion: no-preference)')

function navigate(hash) {
  if (location.hash !== hash) location.hash = hash
}

function readRoute() {
  // A real Shopify page, search result or product stays in the document.
  // The shopping preview only owns #/ links and its own page templates.
  let entry = location.hash.startsWith('#/') ? location.hash : ''
  if (!entry) {
    const initial = liquid.querySelector('[data-entry]')?.dataset
    const nativeProduct = liquid.querySelector('[data-native-product]')?.dataset
    const nativeCollection = liquid.querySelector('[data-native-collection][data-empty]')?.dataset.nativeCollection
    if (initial?.entry) entry=href('#/'+initial.entry,{q:initial.query})
    else if (nativeProduct) {
      const piece = products.find(p=>p.id===nativeProduct.nativeProduct)
      if (piece) entry=href('#/piece/'+piece.id,{metal:piece.finishes.find(f=>f.variantId===nativeProduct.variant)?.id})
    } else if (nativeCollection && routes.has('/table/'+nativeCollection)) entry='#/table/'+nativeCollection
    if (!entry && !liquid.querySelector('[data-bloom-home]')) return {page:'native',title:pageTitle,params:new URLSearchParams()}
  }
  const [path, search] = entry.slice(1).split('?')
  if (path === '/' && new URLSearchParams(search).get('section') === 'collection') {
    return {...routes.get('/shop'), path: '#/shop', params: new URLSearchParams('by=piece')}
  }
  const pathname = path || '/'
  return {
    ...(routes.get(pathname) ?? {page: 'missing', title: 'Page not found'}),
    path: `#${pathname}`,
    params: new URLSearchParams(search),
  }
}

function notify(message, undo) {
  clearTimeout(toastTimer)
  announcement.textContent = message
  announcement.classList.add('is-visible')
  if (undo) {
    const trigger = document.activeElement
    const close = document.createElement('button')
    const restore = document.createElement('button')
    close.innerHTML = icon('close',16)
    close.setAttribute('aria-label', 'Dismiss')
    restore.textContent = 'Undo'
    announcement.append(restore, close)
    function dismiss() {
      announcement.classList.remove('is-visible')
      announcement.textContent = ''
      if (trigger?.isConnected) trigger.focus({preventScroll:true})
    }
    restore.addEventListener('click', () => {
      dismiss()
      undo()
    })
    close.addEventListener('click', dismiss)
    return
  }
  toastTimer = setTimeout(() => {
    announcement.classList.remove('is-visible')
    announcement.textContent = ''
  }, 2850)
}

function updateSavedCount() {
  const entries = savedPieces()
  syncHearts(main, entries)
  const count = entries.length
  const shortlist = header.querySelector('.header-shortlist')
  shortlist.setAttribute('aria-label', count ? `Shortlist ${count} saved ${count === 1 ? 'piece' : 'pieces'}` : 'Shortlist')
  shortlist.querySelector('.saved-count').textContent = count ? String(count) : ''
}

function updateBagCount() {
  const count = bagCount()
  const bag = header.querySelector('.header-bag')
  bag.setAttribute('aria-label', count ? `Bag ${count} ${count === 1 ? 'item' : 'items'}` : 'Bag')
  bag.querySelector('.bag-count').textContent = count ? String(count) : ''
}

function routeNav() {
  const current = {
    entrance: '#/',
    hall: '#/shop',
    gifts: '#/shop',
    edit: '#/shop',
    material: '#/shop',
    section: '#/shop',
    table: '#/shop',
    piece: '#/shop',
    consult: '#/consult',
    custom: '#/customise-design',
    shortlist: '#/shortlist',
    search: '#/search',
    bag: '#/bag',
    checkout: '#/bag',
    orders: '#/orders',
    care: '#/care',
    services: '#/services',
    account: '#/account',
    requests: '#/account',
    finder: '#/shop',
    wallet: '#/wallet',
    atelier: '#/customise-design',
  }[activeRoute.page]
  document.body.dataset.page = activeRoute.page
  const links = document.querySelectorAll('#site-header nav a, .tab-bar a, .compact-search')
  for (const link of links) {
    const depth = link.hash === activeRoute.path ? 'page' : 'location'
    if (link.hash === current || (depth === 'page' && !link.hash.includes('?'))) link.setAttribute('aria-current', depth)
    else link.removeAttribute('aria-current')
  }
  updateSavedCount()
  updateBagCount()
}

function mountEntrance() {
  const feed = liquid.querySelector('[data-bloom-feed]')
  if (!feed) {
    const url = new URL(root, location.origin)
    for (const [name,value] of new URLSearchParams(location.search)) {
      if (['preview_theme_id','_fd','pb','_ab','_sc'].includes(name)) url.searchParams.set(name,value)
    }
    url.hash = '#/'
    location.assign(url)
    return
  }
  if (feed.dataset.ready) return
  feed.dataset.ready = 'true'
  entranceCleanup?.()
  const saved = inspirations.findIndex(item => item.id === history.state?.inspiration)
  let selected = Math.max(0, saved)
  const settings = feed.closest('[data-bloom-home]').dataset
  feed.innerHTML = `
    ${homeMerchandise(products, settings)}
    <section class="design-desk" aria-labelledby="desk-title">
      <div class="design-desk__inner shell">
        <div class="design-desk__head">
          <p class="edition-label">Custom design</p>
          <h2 id="desk-title">Make your own</h2>
          <p>What would you like to start with?</p>
        </div>
        <div class="design-desk__viewport" id="desk-photo" role="region" tabindex="0" aria-label="Design inspiration photographs" aria-keyshortcuts="ArrowLeft ArrowRight Home End">
          <div class="design-desk__track">
            <img src="${escapeHTML(media.designDesk)}" width="2172" height="724" alt="A pendant sketch, an open locket and a wax-sealed invitation on a jeweller’s worktable" loading="lazy" decoding="async">
            ${inspirations.map(() => '<span aria-hidden="true"></span>').join('')}
          </div>
        </div>
        <div class="design-desk__choices">
          <div class="design-desk__switch" data-selected="${selected}" role="group" aria-label="Design starting point">
            ${inspirations.map(({title}, i) => `<button type="button" data-inspiration="${i}" aria-controls="desk-photo desk-note" aria-pressed="${i === selected}">${title}</button>`).join('')}
          </div>
          <p id="desk-note" aria-live="polite">${inspirations[selected].description}</p>
          <a class="editorial-link" id="desk-start" href="#/custom?inspiration=${inspirations[selected].id}"><span>${inspirations[selected].action}</span></a>
        </div>
      </div>
    </section>
    ${invitations()}
    ${giftInvitation(settings)}
    ${homeServices(media, settings)}`
  const disconnectCampaign = initCampaign(content, motion)
  const viewport = content.querySelector('#desk-photo')
  const choices = [...content.querySelectorAll('[data-inspiration]')]
  const note = content.querySelector('#desk-note')
  const link = content.querySelector('#desk-start')
  const switcher = content.querySelector('.design-desk__switch')
  let scrollingTo = null
  let captionMotion, actionMotion

  function show(index) {
    const item = inspirations[index]
    if (!item || index === selected) return
    selected = index
    switcher.dataset.selected = String(index)
    choices.forEach((choice, i) => choice.setAttribute('aria-pressed', String(i === index)))
    note.textContent = item.description
    link.href = href('#/custom', {inspiration: item.id})
    link.firstElementChild.textContent = item.action
    captionMotion?.cancel()
    actionMotion?.cancel()
    if (motion.matches) {
      const frames = [{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'none'}]
      captionMotion = note.animate(frames,{duration:260,delay:145,easing:'ease-out',fill:'backwards'})
      actionMotion = link.animate(frames,{duration:240,delay:190,easing:'ease-out',fill:'backwards'})
    }
    history.replaceState({...history.state, inspiration: item.id}, '')
  }

  choices.forEach((choice, i) => choice.addEventListener('click', () => {
    show(i)
    scrollingTo = i
    viewport.scrollTo({left: i * viewport.clientWidth, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'})
  }))
  viewport.addEventListener('keydown', (event) => {
    const destinations = {ArrowLeft: selected - 1, ArrowRight: selected + 1, Home: 0, End: choices.length - 1}
    if (!Object.hasOwn(destinations, event.key)) return
    event.preventDefault()
    choices[Math.max(0, Math.min(destinations[event.key], choices.length - 1))].click()
  })
  viewport.addEventListener('pointerdown', () => { scrollingTo = null })
  viewport.addEventListener('wheel', () => { scrollingTo = null }, {passive: true})
  viewport.addEventListener('scroll', () => {
    const index = Math.round(viewport.scrollLeft / viewport.clientWidth)
    if (scrollingTo !== null && index !== scrollingTo) return
    scrollingTo = null
    show(index)
  }, {passive: true})
  const resize = new ResizeObserver(() => {
    viewport.scrollTo({left: selected * viewport.clientWidth, behavior: 'instant'})
  })
  resize.observe(viewport)
  const reveals = new IntersectionObserver((entries, observer) => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue
      observer.unobserve(target)
      if (motion.matches) target.animate([{opacity:.72,transform:'translateY(10px)'},{opacity:1,transform:'translateY(0)'}], {duration:480,easing:'cubic-bezier(.22,.72,.28,1)'})
    }
  }, {threshold:.18})
  for (const item of content.querySelectorAll('.design-desk__viewport, .category-stories')) reveals.observe(item)
  entranceCleanup = () => {
    disconnectCampaign()
    resize.disconnect()
    reveals.disconnect()
    captionMotion?.cancel()
    actionMotion?.cancel()
  }
}

function categoryLinks() {
  return `<div class="category-pair">${pieceTypes.map(({title,id,cover}) => {
    const piece = products.find(piece => piece.id === cover && piece.material === 'diamond') || products.find(piece => piece.type === id && piece.material === 'diamond')
    return `<a class="browse-piece browse-piece--${id}" href="#/table/${id}?material=diamonds">
      <div class="browse-piece__photo"><img src="${escapeHTML(piece.finishes[0].images[0].src)}" width="900" height="900" alt="" loading="lazy" decoding="async"></div>
      <span class="browse-piece__label">${title}</span>
    </a>`}).join('')}</div>`
}

function section() {
  return `<div class="shell diamond-section">
    ${breadcrumbs([['Home', '#/'], ['Collection', '#/shop'], ['Diamonds']])}
    <div class="page-head collection-head">
      <h1>Diamonds</h1>
      <p>Explore natural and lab-grown options. Choose your preference on a piece and a jeweller can help you compare stones for that setting.</p>
    </div>
    ${categoryLinks()}
  </div>`
}

function render(shouldFocus = true, animateRoute = false) {
  clearTimeout(toastTimer)
  announcement.classList.remove('is-visible')
  announcement.textContent = ''
  if (menu.open) menu.close()
  closePanels()
  cleanup?.()
  cleanup = undefined
  activeRoute = readRoute()
  const page = activeRoute.page
  const useLiquid = page === 'entrance' || page === 'native'
  content = useLiquid ? liquid : view
  main.dataset.page = page
  main.toggleAttribute('data-route-motion', animateRoute)
  liquid.hidden = !useLiquid
  view.hidden = useLiquid
  if (useLiquid) view.replaceChildren()
  header.hidden = page === 'entrance' && Boolean(liquid.querySelector('[data-hide-header]'))
  document.title = useLiquid ? pageTitle : `${activeRoute.title} | ${brandName}`
  routeNav()

  switch (page) {
    case 'atelier': mountAtelier(content,{route:activeRoute,products,notify,updateSavedCount});break
    case 'requests': mountRequests(content,activeRoute);break
    case 'wallet': cleanup=mountWallet(content,{products,route:activeRoute,notify}); break
    case 'native': break
    case 'entrance':
      mountEntrance()
      break
    case 'finder': mountFinder(content,{route:activeRoute,products}); break
    case 'gifts': mountGifts(content, {products, route:activeRoute, media, catalogueDate}); break
    case 'hall':
    case 'edit':
    case 'material':
      cleanup = mountDiscovery(content, {route: activeRoute, products, media})
      break
    case 'section': content.innerHTML = section(); break
    case 'table': mountTable(content, {products, route: activeRoute, catalogueDate}); break
    case 'piece':
      cleanup = mountPiece(content, {products, route: activeRoute, catalogueDate, notify, updateSavedCount})
      break
    case 'shortlist':
      cleanup = mountShortlist(content, {products, updateSavedCount, notify})
      break
    case 'account': mountAccount(content,{products,route:activeRoute,notify}); break
    case 'search': mountSearch(content, {route: activeRoute, products}); break
    case 'services': cleanup = mountServices(content, {route:activeRoute, media, products, bag:bagEstimate(products), member:rewardsBalance()}); break
    case 'journal': mountJournal(content,activeRoute); break
    case 'care': customerCare(content,activeRoute); break
    case 'bag':
    case 'checkout':
    case 'orders':
      cleanup = mountCommerce(content, {route: activeRoute, products, catalogueDate, notify})
      break
    case 'consult':
    case 'custom':
      cleanup = mountStudio(content, {route: activeRoute, products, media, money, catalogueDate, navigate, notify})
      break
    default:
      content.innerHTML = `<div class="shell empty-page"><h1>Page not found</h1><a class="button" href="#/">Back to home</a></div>`
  }

  const heading = content.querySelector('h1:not([inert] *)')
  for (const title of content.querySelectorAll('h1')) title.tabIndex = -1
  // Keep the place on this history entry only. Opening the same collection
  // afresh from the menu should start at the top.
  const saved = history.state?.place
  const place = saved?.hash === location.hash ? saved : null
  let scrollPosition = place?.scroll ?? 0
  let returnLink
  if (place?.piece) {
    const selector = place.recent ? '[data-recent]' : '[data-piece-link]'
    returnLink = Array.from(content.querySelectorAll(selector)).find(link => (link.dataset.recent || link.dataset.pieceLink) === place.piece)
    const card = returnLink?.closest('[data-product]')
    if (card && place.finish) {
      const swatch = Array.from(card.querySelectorAll('[data-colour]')).find(item => item.dataset.colour === place.finish)
      if (swatch?.getAttribute('aria-pressed') === 'false') swatch.click()
    }
    // A new recently-viewed row can move search results down after a visit.
    if (returnLink) scrollPosition = window.scrollY + returnLink.getBoundingClientRect().top - place.top
  } else if (place?.target) {
    returnLink = Array.from(content.querySelectorAll('a:not([aria-hidden="true"])')).find(link => link.hash === place.target)
  }
  const search = page === 'search' && !place && !activeRoute.params.size && content.querySelector('#collection-query')
  if (shouldFocus) (returnLink || search || heading || content).focus({preventScroll:true})
  if (shouldFocus || scrollPosition) window.scrollTo(0, scrollPosition)
}

const mainLinks = [
  ['#/', 'Home', 'home'], ['#/shop', 'Shop', 'jewel'],
  ['#/customise-design', 'Design', 'pen'], ['#/consult', 'Consult', 'chat'], ['#/account','Account','user'],
]
const categories = pieceTypes.map(type => `<a href="#/table/${type.id}">${type.title}</a>`).join('')
const collections = discoveryEdits.filter(edit => edit.mode === 'collection')
const collectionLinks = collections.map(edit => `<a href="#/table/all?edit=${edit.id}">${edit.title}</a>`).join('')
const brand = header.querySelector('.wordmark').innerHTML
header.innerHTML = `
  <div class="site-header__inner">
    <div class="mobile-tools"><button type="button" id="menu-toggle" class="menu-control" aria-label="Menu" aria-haspopup="dialog" aria-expanded="false" aria-controls="boutique-menu">${icon('menu')}</button>
      <a class="utility-link compact-search" href="#/search" aria-label="Search">${icon('search')}</a>
    </div>
    <nav class="header-nav" aria-label="Main navigation">
      <details>
        <summary>Shop ${icon('down', 14)}</summary>
        <div class="nav-panel">
          <div><a class="panel-head" href="#/shop">Shop jewellery ${icon('arrow',18)}</a>${categories}<a href="#/table/all?wearer=men">Men’s jewellery</a><a href="#/table/all">View all jewellery</a></div>
          <div><span class="panel-head">Discover</span><a href="#/shop?by=style">By style</a><a href="#/shop?by=occasion">By occasion</a><a href="#/shop?by=material">By material</a><a href="#/gifts">Gifts</a><a href="#/finder">Find your style</a><a href="#/table/all?budget=50000">Under ₹50,000</a></div>
          <a href="#/table/all?edit=solitaires" class="nav-feature"><img loading="lazy" decoding="async" src="${media.solitaire}" alt="">Solitaires ${icon('arrow',19)}</a>
        </div>
      </details>
      <details>
        <summary>Collections ${icon('down', 14)}</summary>
        <div class="nav-panel nav-panel--collections">
          <div><span class="panel-head">Collections</span>${collectionLinks}</div>
          <a href="#/shop/edit/nyx" class="nav-feature"><img loading="lazy" decoding="async" src="${media.nyx}" alt="">Discover Nyx ${icon('arrow',19)}</a>
        </div>
      </details>
      <details><summary>Make your own ${icon('down',14)}</summary>
        <div class="nav-panel maker-nav">
          <div><a class="panel-head" href="#/customise-price">Customise price ${icon('arrow',16)}</a><a href="#/customise-design">Customise design</a><a href="#/custom?inspiration=sketch">Bespoke request</a><a href="#/quotes">Saved quotes</a></div>
          <a href="#/customise-design" class="nav-feature"><img src="${media.engraving}" alt="" loading="lazy">Add an engraving ${icon('arrow',18)}</a>
        </div></details>
      <details class="header-services">
        <summary>Services ${icon('down',14)}</summary>
        <div class="nav-panel maker-nav">
          <div><a href="#/services" class="panel-head">Boutique services ${icon('arrow',18)}</a>
            <a href="#/services/exchange">Exchange gold</a><a href="#/services/goldback">GoldBack rewards</a>
            <a href="#/services/appointment">Book an appointment</a><a href="#/consult">Consult a jeweller</a>
            <a href="#/services/guide">Size guide</a><a href="#/care">Customer care</a>
          </div>
          <a href="#/services/exchange" class="nav-feature"><img loading="lazy" src="${media.serviceExchange}" alt="">Estimate my gold ${icon('arrow',18)}</a>
        </div>
      </details>
    </nav>
    <a class="wordmark" href="#/" aria-label="${escapeHTML(brandName)} home">${brand}</a>
    <nav class="header-tools" aria-label="Shopping tools">
      <a class="header-consult" href="#/consult">${icon('chat',19)}Consult a jeweller</a>
      <a class="utility-link desktop-search" href="#/search" aria-label="Search">${icon('search')}</a>
      <a class="utility-link desktop-account" href="#/account" aria-label="Your account">${icon('user')}</a>
      <a class="utility-link header-wallet" href="#/wallet" aria-label="GoldBack wallet">${icon('wallet')}</a>
      <a class="utility-link header-shortlist" href="#/shortlist" aria-label="Shortlist">${icon('heart')}<span class="saved-count" aria-hidden="true"></span></a>
      <a class="utility-link header-bag" href="#/bag" aria-label="Bag">${icon('bag')}<span class="bag-count" aria-hidden="true"></span></a>
    </nav>
  </div>
  <dialog id="boutique-menu" aria-labelledby="menu-title">
    <div class="menu-heading"><h2 id="menu-title">${escapeHTML(brandName)}</h2><button type="button" class="menu-close" aria-label="Close menu">${icon('close')}</button></div>
    <nav class="menu-links" aria-label="Shop and services">
      <a href="#/shop">Shop jewellery ${icon('arrow')}</a>
      <div class="menu-featured">
        <a href="#/customise-price">${icon('jewel',20)}Customise price</a>
        <a href="#/customise-design">${icon('pen',20)}Customise design</a>
      </div>
      <div class="menu-types">${categories}<a href="#/table/all?wearer=men">Men’s jewellery</a><a href="#/table/all?style=couple-band">Couple bands</a><a href="#/table/all">Shop all</a></div>
      <details class="menu-categories"><summary>Collections ${icon('plus',18)}</summary>${collectionLinks}</details>
      <div class="menu-services">
        <a href="#/services">Boutique services ${icon('arrow',19)}</a>
        <a href="#/wallet">${icon('wallet',20)}GoldBack wallet</a>
        <a href="#/services/exchange">${icon('exchange',20)}Exchange gold</a>
        <a href="#/consult">${icon('chat',20)}Consult a jeweller</a>
        <a href="#/services/appointment">${icon('calendar',20)}Appointment</a>
      </div>
      <a href="#/finder">Find your style ${icon('model',20)}</a>
      <a href="#/gifts">Gift finder ${icon('shine',18)}</a>
      <a href="#/custom">Make your own ${icon('pen')}</a>
      <div class="menu-care"><a href="#/account">Your account</a><a href="#/services/goldback">GoldBack rewards</a><a href="#/quotes">Saved quotes</a><a href="#/orders">Orders and quotes</a><a href="#/requests">Service requests</a><a href="#/care">Customer care</a></div>
    </nav>
  </dialog>`
main.insertAdjacentHTML('afterend', `<nav class="tab-bar" aria-label="Quick access">
  ${mainLinks.map(([target, label, glyph]) => `<a href="${target}">${icon(glyph,21)}${label}</a>`).join('')}
</nav>`)

const panels = [...header.querySelectorAll('.header-nav details')]
function closePanels(except) {
  for (const panel of panels) if (panel !== except) panel.open = false
}
for (const panel of panels) {
  panel.addEventListener('toggle', () => { if (panel.open) closePanels(panel) })
}
document.addEventListener('keydown', event => {
  const open = panels.find(p => p.open)
  if (event.key === 'Escape' && open) {
    closePanels()
    open.querySelector('summary').focus()
  }
})
document.addEventListener('focusin', event => {
  if (!event.target.closest('.header-nav details')) closePanels()
})
document.addEventListener('click', event => {
  if (!event.target.closest('.header-nav details') || event.target.closest('a')) closePanels()
})

const menu = document.querySelector('#boutique-menu')
const menuToggle = document.querySelector('#menu-toggle')
menuToggle.addEventListener('click', () => {
  menu.showModal()
  menuToggle.setAttribute('aria-expanded', 'true')
  document.documentElement.classList.add('menu-open')
})
menu.addEventListener('close', () => {
  document.documentElement.classList.remove('menu-open')
  menuToggle.setAttribute('aria-expanded', 'false')
})
menu.addEventListener('click', (event) => {
  if (event.target.closest('a, .menu-close') || event.target === menu) menu.close()
})
const mobileNavigation = window.matchMedia('(max-width: 900px)')
mobileNavigation.addEventListener('change', () => {
  closePanels()
  if (!mobileNavigation.matches && menu.open) menu.close()
})
document.addEventListener('click', (event) => {
  const link = event.target.closest('a[href^="#/"]')
  if (link && !event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
    if (activeRoute?.page === 'piece' && link.hash === '#/consult') {
      const consultation = view.querySelector('[data-product-action="consult"]')
      if (consultation && consultation !== link) {
        link.href = consultation.hash
        setTimeout(()=>{link.href='#/consult'},0)
      }
    }
    if (activeRoute?.page === 'piece' && link.hash === '#/wallet') {
      const selection = view.querySelector('[data-product-action="customise-design"], [data-product-action="services/exchange"]')
      if (selection) {
        const params = new URLSearchParams(selection.hash.split('?')[1])
        const frame = view.querySelector('.gallery__frame')
        if (frame) params.set('view', Number(frame.dataset.photoIndex)+1)
        link.href = href('#/wallet',Object.fromEntries(params))
        // Let the normal hash navigation save the current product and scroll position.
        setTimeout(()=>{link.href='#/wallet'},0)
      }
    }
    if (link.hash === location.hash && link.closest('.tab-bar, .site-header')) {
      event.preventDefault()
      window.scrollTo({top:0, behavior:motion.matches ? 'smooth' : 'instant'})
      return
    }
    // Return to the same entry, including the collection's scroll and focus.
    // A new edition of the piece from a consultation opens as a fresh selection.
    const prior = history.state?.fromPiece
    const returnToPiece = prior && (
      (link.matches('.return-selection, .studio-return') && link.hash === prior) ||
      (activeRoute?.page === 'wallet' && link.hash.startsWith('#/piece/') && link.hash.split('?')[0] === prior.split('?')[0]))
    if (returnToPiece || (link.matches('.mobile-table-return, .product-trail a, .cancel-edit') && history.state?.fromList === link.hash)) {
      event.preventDefault()
      history.back()
      return
    }
    rememberPhoto(link)
    tappedSource = location.hash
    tappedDestination = link.hash
    if (['wallet','atelier','entrance','table','search','gifts','hall','edit','material','shortlist','bag','account','finder','piece','services','journal','care'].includes(activeRoute?.page)) {
      const card = link.closest('[data-product]')
      const pieceLink = card?.querySelector('[data-piece-link]') || (link.dataset.recent && link)
      const place = {
        hash:location.hash, scroll:window.scrollY, target:content.contains(link) ? link.hash : null,
        piece:pieceLink?.dataset?.pieceLink || link.dataset.recent, recent:Boolean(link.dataset.recent),
        top:pieceLink?.getBoundingClientRect().top,
        finish:card?.querySelector('[data-colour][aria-pressed="true"]')?.dataset.colour,
      }
      history.replaceState({...history.state, place}, '')
    }
  }
})

footer.innerHTML = `
  <div class="shell site-footer__inner">
    <div class="footer-brand"><a class="footer-mark" href="#/" aria-label="${escapeHTML(brandName)} home">${brand}</a><p>Fine jewellery &amp; custom design</p></div>
    <nav aria-label="Explore">
      <a href="#/table/all">All jewellery</a><a href="#/shop?by=occasion">Shop by occasion</a><a href="#/gifts">Gifts</a><a href="#/finder">Style quiz</a><a href="#/journal">Jewellery guides</a>
    </nav>
    <nav aria-label="Personal service">
      <a href="#/customise-price">Customise price</a><a href="#/customise-design">Customise design</a><a href="#/wallet">GoldBack wallet</a><a href="#/services/exchange">Exchange gold</a><a href="#/services/goldback">GoldBack rewards</a>
      <a href="#/consult">Consult a jeweller</a><a href="#/custom">Make your own</a><a href="#/services/appointment">Book an appointment</a>
    </nav>
    <nav aria-label="Customer service"><a href="#/account">Your account</a><a href="#/quotes">Saved quotes</a><a href="#/services">Boutique services</a>
      <a href="#/orders">Orders and quotes</a><a href="#/requests">Service requests</a><a href="#/care">Customer care</a>
    </nav>
  </div>`

const wideFooter = matchMedia('(min-width: 760px)')
const footerGroups = [...footer.querySelectorAll('.site-footer__inner nav')].map(nav => {
  const group = document.createElement('details')
  const summary = document.createElement('summary')
  summary.textContent = nav.getAttribute('aria-label')
  summary.insertAdjacentHTML('beforeend', icon('plus',18))
  group.className = 'footer-group'
  group.open = wideFooter.matches
  nav.before(group)
  group.append(summary,nav)
  return group
})
wideFooter.addEventListener('change',()=>footerGroups.forEach(group=>group.open=wideFooter.matches))
footer.querySelector('.site-footer__inner').insertAdjacentHTML('beforeend',`
  <nav aria-label="Help and policies" class="footer-help">
    <a href="#/services/guide">Size guide</a><a href="#/care?topic=delivery">Delivery</a><a href="#/care?topic=returns">Returns</a>
    <a href="https://mycarat.in/policies/privacy-policy" target="_blank" rel="noopener noreferrer">Privacy</a>
    <a href="https://mycarat.in/policies/terms-of-service" target="_blank" rel="noopener noreferrer">Terms</a>
    <button type="button" aria-label="Back to top">${icon('down',18)}</button>
  </nav>`)
footer.querySelector('.footer-help button').onclick=()=>{
  window.scrollTo({top:0, behavior:motion.matches?'smooth':'instant'})
  header.querySelector('.wordmark').focus({preventScroll:true})
}

document.querySelector('.skip-link').addEventListener('click', (event) => {
  event.preventDefault()
  const heading = content.querySelector('h1:not([inert] *)') ?? content
  heading.focus()
})

history.scrollRestoration = 'manual'
if (!location.hash && liquid.querySelector('[data-bloom-home]') && !window.Shopify?.designMode) history.replaceState(history.state, '', '#/')
bindPieceCards(main, {products, notify, updateSavedCount, catalogueDate})
watchShortlist(updateSavedCount)
watchBag(updateBagCount)
window.addEventListener('hashchange', () => {
  stopPhotoMotion()
  const destination = location.hash
  if (destination && !destination.startsWith('#/')) return
  const tapped = tappedDestination === destination
  if (tapped && destination.startsWith('#/piece/') && !tappedSource.startsWith('#/piece/')) {
    history.replaceState({...history.state, fromList:tappedSource}, '')
  }
  if (tapped && tappedSource.startsWith('#/piece/') && /^#\/(?:wallet|consult|services\/(?:goldback|exchange))(?:\?|$)/.test(destination)) {
    history.replaceState({...history.state, fromPiece:tappedSource}, '')
  }
  tappedDestination = undefined
  tappedSource = undefined
  render(true, tapped && motion.matches && activeRoute?.page !== readRoute().page)
  if (tapped && activeRoute?.page === 'piece') revealPhoto(content)
})
document.addEventListener('shopify:section:load', event => {
  if (event.target.querySelector('[data-bloom-home], [data-entry]')) render(false)
})
render(false)
