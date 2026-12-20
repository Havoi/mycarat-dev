import {productTools, attachProductTools} from './product-tools.js'
import {giftFields, giftSummary} from './discovery.js'
import {quoteHeading,gradeControl,customise,serviceLinks,attachDesign} from './personalise.js'
import {gradeNames, hasDiamonds as includesDiamonds, quoteFor} from './pricing.js'
import {productTypes, media} from './catalogue.js'
import {addToBag, findBagItem, updateBagItem} from './commerce.js'
import {chooseRingSize} from './services.js'
import {clearDiamondChoices, profile, savedPieces, storePiece, watchShortlist, normalisePreferences, preferenceSummary, rememberPreferences, recallPreferences, rememberPiece} from './preferences.js'
import {icon, isModelView, breadcrumbs, escapeHTML, findDiscoveryEdit, editPhoto, featuredPieces, href, money, pieceCard} from './view.js'

const shopTrail = [['Home', '#/'], ['Collection', '#/shop']]
const categories = {...productTypes, all: 'All jewellery'}
const budgets = [25000, 50000, 75000, 100000, 200000, 300000, 500000]
const pageSize = 24
const typeNouns = {rings: 'ring', bracelets: 'bracelet', earrings: 'pair', pendants: 'pendant', 'pendant-sets': 'set'}
const materialFilters = {gold: 'Gold', diamonds: 'Diamonds'}
const sortOptions = [['featured', 'Featured'], ['price-asc', 'Price, low to high'], ['price-desc', 'Price, high to low']]
function trailForEdit(edit) {
  if (!edit) return shopTrail
  return [['Home', '#/'], ['Collection', href('#/shop', {by: edit.mode})], [edit.title, '#/shop/edit/' + edit.id]]
}

function updateHash(route, params) {
  const next = href(route.path, params)
  if (location.hash !== next) history.replaceState(history.state, '', next)
  route.params = new URLSearchParams(next.split('?')[1])
}

const styleNames = ['solitaire', 'halo', 'band', 'cluster', 'stud', 'stackable', 'tennis', 'drop', 'statement', 'cocktail', 'half-eternity', 'eternity', 'geometric','engagement','couple-band','chain','huggie','dangler','promise-ring','floral','heart','religious','charm','hoop']
const shapesOf = piece => (piece.specifications['Stone shape'] || '').split(', ').filter(Boolean)
const asWorn = finish => finish.images.find(image => isModelView(image.label))
const occasions = ['anniversary','wedding','engagement','everyday','festive','date-night','office','gift','party']
const priceOf=(piece,choices)=>quoteFor(piece,choices).total
const wearers = {men:'Men’s jewellery',women:'Women’s jewellery',unisex:'Unisex jewellery'}
const filterFields = ['origin','occasion','wearer','budget', 'style', 'shape', 'metal', 'worn']
const colourNames = {yellow:'Yellow gold', rose:'Rose gold', white:'White gold'}

function giftSource(params) {
  const [path, query] = (params.get('from') || '').split('?')
  return path === '#/gifts' ? href(path, giftFields(new URLSearchParams(query))) : ''
}

function pieceGift(params) {
  const [path, query] = (params.get('from') || '').split('?')
  const source = new URLSearchParams(query)
  if (path === '#/gifts') return {...giftFields(params), ...giftFields(source)}
  const gift = path.startsWith('#/table/') && giftSource(source)
  if (gift) return giftFields(new URLSearchParams(gift.split('?')[1]))
  return giftFields(params)
}

function showGiftBudget(element, gift, total) {
  if (!element) return
  const over = gift.cap && total !== null && total > Number(gift.cap)
  const text = over ? money(total - gift.cap) + ' over your ' + money(gift.cap) + ' gift budget.' : giftSummary(gift)
  element.classList.toggle('is-over', Boolean(over))
  if (element.textContent !== text) element.textContent = text
}

// Tie gift details to this exact save in this tab, without adding occasion or
// style to a bag line or picking up another shopper’s most recent search.
const savedGifts = new Map()
const giftKey = id => 'my-carat:shortlist-gift:' + id
function savePiece(id, selection, gift) {
  const time = Date.now()
  storePiece(id, {...selection, time})
  const data = {time, gift}
  savedGifts.set(id, data)
  try {
    if (!Object.keys(gift).length) sessionStorage.removeItem(giftKey(id))
    else sessionStorage.setItem(giftKey(id), JSON.stringify(data))
  } catch {}
}

function savedGift(entry) {
  let data = savedGifts.get(entry.id)
  try { data ??= JSON.parse(sessionStorage.getItem(giftKey(entry.id))) } catch {}
  return data?.time === entry.time ? giftFields(new URLSearchParams(data.gift)) : {}
}

// Carry a gift search to an edit of this configuration, within the current tab.
// Session storage uses the opaque selection key and contains no inscription.
const lineGifts = new Map()
const giftLine = (id, metal, origin, spec) => ['my-carat:gift-line',id,metal,origin || '',spec || ''].join(':')
function rememberLineGift(id, {metal, origin, preferences}, gift) {
  const key = giftLine(id,metal,origin,rememberPreferences(preferences))
  const fields = giftFields(new URLSearchParams(gift))
  lineGifts.set(key, fields)
  try {
    if (Object.keys(fields).length) sessionStorage.setItem(key, JSON.stringify(fields))
    else sessionStorage.removeItem(key)
  } catch {}
}

function lineGift(id, params) {
  const key = params.has('lineMetal')
    ? giftLine(id,params.get('lineMetal'),params.get('lineOrigin'),params.get('lineSpec'))
    : giftLine(id,params.get('metal'),params.get('origin'),params.get('spec'))
  let fields = lineGifts.get(key)
  try { fields ??= JSON.parse(sessionStorage.getItem(key)) } catch {}
  return giftFields(new URLSearchParams(fields || {}))
}

function tableFilters(params) {
  const budget = Number(params.get('budget'))
  return {
    origin: params.get('origin')==='natural'?'natural':'',
    wearer: Object.hasOwn(wearers,params.get('wearer'))?params.get('wearer'):'',
    occasion: occasions.includes(params.get('occasion'))?params.get('occasion'):'',
    budget: Number.isSafeInteger(budget) && budget>0 && budget<=99999999 ? String(budget) : '',
    style: styleNames.includes(params.get('style')) ? params.get('style') : '',
    shape: /^[a-z -]{2,24}$/i.test(params.get('shape') || '') ? params.get('shape') : '',
    metal: Object.hasOwn(colourNames, params.get('metal')) ? params.get('metal') : '',
    worn: params.get('worn') === 'yes' ? 'yes' : '',
  }
}

function matchingFinish(piece, filters) {
  return piece.finishes.find(finish =>
    (!filters.metal || finish.id === filters.metal) && (!filters.worn || asWorn(finish)))
}

function filterProducts(collection, filters) {
  return collection.filter(piece => {
    return matchingFinish(piece, filters) &&
      (!filters.budget || (!piece.byRequest && priceOf(piece,filters) <= Number(filters.budget))) &&
      (!filters.occasion || piece.tags.includes('occasion:'+filters.occasion)) &&
      (!filters.wearer || piece.tags.includes('gender:'+filters.wearer)) &&
      (!filters.style || piece.tags.includes('style:' + filters.style)) &&
      (!filters.shape || shapesOf(piece).includes(filters.shape))
  })
}

function filterSheet(collection,currentCap) {
  const caps = currentCap && !budgets.includes(Number(currentCap)) ? [...budgets, Number(currentCap)].sort((a,b)=>a-b) : budgets
  const shapes = [...new Set(collection.flatMap(shapesOf))].sort()
  const styles = [...new Set(styleNames)].filter(style => collection.some(p => p.tags.includes('style:' + style)))
  function field(key, title, options) {
    if (!options.length) return ''
    return `<label>${title}<select name="${key}" id="tray-${key}"><option value="">Any ${title.toLowerCase()}</option>
       ${options.map(([value,label]) => `<option value="${escapeHTML(value)}">${escapeHTML(label)}</option>`).join('')}
     </select></label>`
  }
  return `<dialog class="sheet filter-panel" aria-labelledby="filters-title">
    <div class="sheet-title"><h2 id="filters-title">Filter jewellery</h2><button type="button" data-close aria-label="Close filters">${icon('close')}</button></div>
    <form>
      <div class="filter-body">
        ${collection.some(p=>p.material!=='gold') ? '<label>Show prices for<select id="tray-origin" name="origin"><option value="">Lab-grown diamonds</option><option value="natural">Natural diamonds</option></select></label>':''}
        ${field('budget', 'Budget', caps.map(cap => [cap, 'Up to ' + money(cap)]))}
        ${field('occasion','Occasion',occasions.filter(v=>collection.some(p=>p.tags.includes('occasion:'+v))).map(v=>[v,v[0].toUpperCase()+v.slice(1).replace('-',' ')]))}
        ${field('wearer','Collection',Object.entries(wearers).filter(([id])=>collection.some(p=>p.tags.includes('gender:'+id))))}
        ${field('style', 'Style', styles.map(style => [style, style[0].toUpperCase() + style.slice(1).replaceAll('-',' ')]))}
        ${field('shape', 'Stone shape', shapes.map(shape => [shape,shape]))}
        ${field('metal', 'Gold colour', Object.entries(colourNames))}
        ${collection.some(p => p.finishes.some(asWorn)) ? `<label class="filter-model"><input name="worn" value="yes" type="checkbox">Show pieces photographed on a model</label>` : ''}
      </div>
      <div class="filter-actions"><button type="button" class="link-button" data-reset>Clear all</button><button type="submit" class="button" aria-live="polite"></button></div>
    </form>
  </dialog>`
}

export function mountTable(container, {products, route, catalogueDate}) {
  const edit = findDiscoveryEdit(route.params.get('edit'))
  const gift = giftSource(route.params)
  const material = Object.hasOwn(materialFilters, route.params.get('material')) ? route.params.get('material') : ''
  const category = categories[route.type]
  const heading = edit ? edit.title :
    material ? (material === 'gold' ? 'Gold ' : 'Diamond ') + (route.type === 'all' ? 'jewellery' : category.toLowerCase()) : category
  const selection = products.filter(piece => (!edit || edit.pieces.includes(piece.id)) &&
    (!material || piece.material === (material === 'diamonds' ? 'diamond' : 'gold')))
  const subset = selection.filter(({type}) => route.type === 'all' || route.type === type)
  const collection = edit || route.type === 'all' ? featuredPieces(subset, edit) : subset
  const image = edit && editPhoto(edit, media, selection.find(piece => piece.id === edit.cover) || selection[0])
  const available = [['all','All'], ...Object.entries(productTypes).filter(([id]) => selection.some(piece => piece.type === id))]
  let applied = tableFilters(route.params)
  if(!route.params.has('origin')&&profile().origin==='natural'&&material!=='gold')applied.origin='natural'
  let page = Math.max(1, Math.floor(Number(route.params.get('page')) || 1))
  container.innerHTML = `<div class="shell table-view">
    ${breadcrumbs([...shopTrail, [heading]])}
    <div class="table-view__head${image ? ' table-edit' : ''}">
      ${image ? `<img src="${escapeHTML(image)}" alt="" fetchpriority="high">
        <a data-leave-edit href="${route.path}">${icon('left',16)} ${route.type === 'all' ? 'All jewellery' : 'All ' + category.toLowerCase()}</a>` : ''}
      <h1>${escapeHTML(heading)}</h1>
      <span role="status" id="tray-count"></span>
    </div>
    <nav class="type-tabs" aria-label="Jewellery categories">
      ${available.map(([type, label]) => `<a href="#/table/${type}" data-table-type="${type}"${route.type === type ? ' aria-current="page"' : ''}>${label}</a>`).join('')}
    </nav>
    <div class="tray">
      <h2 class="visually-hidden">Jewellery</h2>
      <div class="tray__controls">
        <button type="button" aria-haspopup="dialog" data-filter>${icon('filter',18)} Filters <span></span></button>
        ${collection.some(p => p.finishes.some(asWorn)) ? `<button type="button" data-model aria-pressed="false">${icon('model',18)} On model</button>` : ''}
        <label class="sort-choice">${icon('sort',17)}<span></span>${icon('down',14)}
          <select id="tray-sort" aria-label="Sort by">
            ${sortOptions.map(([value, label]) => `<option value="${value}"${value === route.params.get('sort') ? ' selected' : ''}>${label}</option>`).join('')}
          </select>
        </label>
      </div>
      <div class="active-filters"></div>
      ${filterSheet(collection,applied.budget)}
      <div id="tray-results" class="piece-grid"></div>
      <div class="show-more" hidden><p></p><button type="button" class="button button--outline">Show more pieces</button></div>
      <p class="tray__note">Catalogue prices from ${catalogueDate}. The jeweller confirms your final quote.</p>
    </div>
  </div>`
  const sort = container.querySelector('#tray-sort')
  const results = container.querySelector('#tray-results')
  const count = container.querySelector('#tray-count')
  const chips = container.querySelector('.active-filters')
  const trigger = container.querySelector('[data-filter]')
  const model = container.querySelector('[data-model]')
  const dialog = container.querySelector('dialog')
  const form = dialog.querySelector('form')
  const apply = form.querySelector('[type=submit]')
  const more = container.querySelector('.show-more')
  const plural = n => n + (n === 1 ? ' piece' : ' pieces')
  const tabs = container.querySelector('.type-tabs')
  const current = tabs.querySelector('[aria-current]')
  if (current && current.offsetLeft + current.offsetWidth > tabs.clientWidth) tabs.scrollLeft = current.offsetLeft - 56

  function draw({append = false} = {}) {
    const visible = filterProducts(collection, applied)
    if (sort.value === 'price-asc') visible.sort((a, b) => Number(a.byRequest)-Number(b.byRequest) || priceOf(a,applied) - priceOf(b,applied))
    if (sort.value === 'price-desc') visible.sort((a, b) => Number(a.byRequest)-Number(b.byRequest) || priceOf(b,applied) - priceOf(a,applied))
    page = Math.min(page, Math.max(1, Math.ceil(visible.length / pageSize)))
    const filters = {edit: edit?.id, material, ...applied, origin:applied.origin||(profile().origin==='natural'&&material!=='gold'?'lab':''), sort: sort.value === 'featured' ? '' : sort.value, from:gift}
    updateHash(route, {...filters, page: page > 1 ? page : ''})
    const from = href(route.path, Object.fromEntries(route.params))
    for (const link of tabs.querySelectorAll('a')) link.href = href('#/table/' + link.dataset.tableType, filters)
    const n = filterFields.filter(key => key !== 'worn' && applied[key]).length
    trigger.querySelector('span').textContent = n ? ' (' + n + ')' : ''
    sort.parentElement.querySelector('span').textContent = sort.value === 'featured' ? 'Featured' : sort.value === 'price-asc' ? 'Low to high' : 'High to low'
    if (model) {
      model.setAttribute('aria-pressed', String(Boolean(applied.worn)))
      model.disabled = !applied.worn && !filterProducts(collection,{...applied, worn:'yes'}).length
    }
    const labels = {
      origin:applied.origin==='natural'?'Natural prices':'Lab-grown prices',occasion:applied.occasion.replace('-',' '),
      wearer: wearers[applied.wearer], budget: 'Up to ' + money(applied.budget), metal: colourNames[applied.metal],
      style: applied.style.replaceAll('-',' ').replace(/^./, first => first.toUpperCase()), shape: applied.shape, worn: 'On a model',
    }
    const clear = icon('close', 15)
    if (image) container.querySelector('[data-leave-edit]').href = href(route.path, {...filters, edit:''})
    chips.innerHTML = (edit && !image ? `<a href="${escapeHTML(href(route.path, {...filters, edit:''}))}" aria-label="Remove ${edit.title}">${edit.title} ${clear}</a>` : '') +
      (material ? `<a href="${escapeHTML(href(route.path, {...filters, material:''}))}">${materialFilters[material]} ${clear}</a>` : '') +
      filterFields.filter(key => (key !== 'worn' || !model) && applied[key]).map(key => `<button type="button" data-clear="${key}" aria-label="Remove ${escapeHTML(labels[key])}">${escapeHTML(labels[key])} ${clear}</button>`).join('')
    count.textContent = plural(visible.length)
    if (!visible.length) {
      results.innerHTML = `<div class="tray__empty"><h3>No matching pieces</h3><p>Try a different style or budget, or explore all jewellery.</p>
        ${n || applied.worn ? '<button type="button" class="button button--outline" data-empty>Clear filters</button>' : '<a class="button" href="#/table/all">View all jewellery</a>'}</div>`
    } else {
      const first = append ? (page - 1) * pageSize : 0
      if (!append) results.replaceChildren()
      else for (const link of results.querySelectorAll('[data-piece-link]')) {
        const [path, query] = link.hash.split('?')
        const params = new URLSearchParams(query)
        params.set('from', from)
        link.href = path + '?' + params
      }
      results.insertAdjacentHTML('beforeend', visible.slice(first, page * pageSize).map(piece => {
        const finish = matchingFinish(piece, applied)
        const photo = applied.worn ? asWorn(finish) : finish.images[0]
        const link = href('#/piece/' + piece.id, {from, origin:piece.material!=='gold'?(applied.origin||'lab'):'', metal:applied.worn ? finish.id : applied.metal, view: applied.worn ? finish.images.indexOf(photo) + 1 : ''})
        return pieceCard(piece, link, photo,false,{origin:applied.origin||'lab'})
      }).join(''))
      if (append) results.children[first].querySelector('a').focus()
    }
    more.hidden = page * pageSize >= visible.length
    more.querySelector('p').textContent = `Showing ${Math.min(page * pageSize,visible.length)} of ${plural(visible.length)}`
  }

  function refresh() {
    page = 1
    draw()
    if (tabs.getBoundingClientRect().top < 0) tabs.scrollIntoView({block:'start'})
  }
  model?.addEventListener('click', () => {
    applied.worn = applied.worn ? '' : 'yes'
    refresh()
  })
  const formFilters = () => tableFilters(new FormData(form))
  function preview() {
    const total = filterProducts(collection, formFilters()).length
    apply.textContent = total ? 'Show ' + plural(total) : 'No matches'
    apply.disabled = !total
  }
  trigger.addEventListener('click', () => {
    form.reset()
    for (const key of filterFields) {
      const field = form.elements.namedItem(key)
      if (!field) continue
      if (field.type === 'checkbox') field.checked = Boolean(applied[key])
      else field.value = applied[key]
    }
    preview()
    dialog.showModal()
  })
  form.addEventListener('change', preview)
  dialog.addEventListener('click', e => {
    if (e.target === dialog || e.target.closest('[data-close]')) dialog.close()
    if (e.target.closest('[data-reset]')) {
      form.reset()
      preview()
    }
  })
  form.addEventListener('submit', e => {
    e.preventDefault()
    applied = formFilters()
    dialog.close()
    refresh()
  })
  chips.addEventListener('click', e => {
    const button = e.target.closest('[data-clear]')
    if (!button) return
    applied[button.dataset.clear] = ''
    refresh()
    trigger.focus()
  })
  results.addEventListener('click', e => {
    if (!e.target.closest('[data-empty]')) return
    applied = tableFilters(new URLSearchParams())
    refresh()
    trigger.focus()
  })
  more.querySelector('button').addEventListener('click', () => {
    page++
    draw({append:true})
  })
  sort.addEventListener('change', refresh)
  draw()
}

function tableReturn(route) {
  const raw = route.params.get('from') ?? ''
  const [path, search] = raw.split('?')
  if (!Object.keys(categories).some((type) => path === `#/table/${type}`)) return `#/table/${route.product.type}`
  const params = new URLSearchParams(search)
  return href(path, {
    edit: findDiscoveryEdit(params.get('edit'))?.id,
    material: Object.hasOwn(materialFilters, params.get('material')) ? params.get('material') : '',
    ...tableFilters(params),
    origin:['lab','natural'].includes(params.get('origin'))?params.get('origin'):'',
    sort: sortOptions.some(([key]) => key === params.get('sort')) ? params.get('sort') : '',
    from: giftSource(params),
    page: Number.isInteger(Number(params.get('page'))) && Number(params.get('page')) > 1 ? Math.min(999, Number(params.get('page'))) : '',
  })
}

export function mountPiece(container, {products, route, catalogueDate, notify, updateSavedCount}) {
  const {product, params} = route
  // A pending gallery scroll or delayed panel mount can fire after the URL has
  // changed but before hashchange has unmounted this piece.
  let activePieceHash = location.hash
  const materialSources = {'#/shop/material/gold': 'Gold', '#/shop/material/diamonds': 'Diamonds'}
  const source = params.get('from')
  const material = Object.hasOwn(materialSources, source) ? materialSources[source] : ''
  const [sourcePath, sourceQuery] = (source || '').split('?')
  const search = sourcePath === '#/search'
  const finder = sourcePath === '#/finder'
  const savedQuote = sourcePath === '#/quotes'
  const gift = sourcePath === '#/gifts'
  const fromBag = source === '#/bag'
  const fromHome = source === '#/'
  const fromShortlist = source === '#/shortlist'
  const returnFields = new URLSearchParams(sourceQuery)
  const searchFields = Object.fromEntries(['q', 'type', 'budget', 'occasion', 'show'].map(key => [key, (returnFields.get(key) || '').slice(0, key === 'q' ? 100 : 40)]))
  const giftChoices = pieceGift(params)
  if (fromBag && !Object.keys(giftChoices).length) Object.assign(giftChoices,lineGift(product.id,params))
  if (fromShortlist && !Object.keys(giftChoices).length) {
    const saved = savedPieces(product)[0]
    if (saved) Object.assign(giftChoices, savedGift(saved))
  }
  const parentPath = savedQuote ? '#/quotes' : finder ? href('#/finder', Object.fromEntries(['occasion','style','type','cap'].map(k=>[k,(returnFields.get(k)||'').slice(0,30)]))) : gift ? href('#/gifts',giftChoices) : fromHome || fromShortlist ? source : search ? href('#/search', searchFields)
    : fromBag ? '#/bag' : material ? source : tableReturn(route)
  const edit = findDiscoveryEdit(new URLSearchParams(parentPath.split('?')[1]).get('edit'))
  const typeLabel = categories[product.type]
  const parentLabel = savedQuote ? 'Saved quotes' : finder ? 'Find your style' : gift ? 'Gift finder' : fromHome ? 'Home' : fromShortlist ? 'Shortlist' : search ? 'Search results' : fromBag ? 'Shopping bag' : material || (parentPath.startsWith('#/table/all') ? categories.all : typeLabel)
  const singular = typeNouns[product.type]
  const hasDiamonds = product.material !== 'gold'
  const defaultOptions = fromBag || fromShortlist || savedQuote || params.has('spec') ? {} : profile()
  const preferences = recallPreferences(params.get('spec'))
  if (giftChoices.cap && !preferences.budget) preferences.budget = giftChoices.cap
  const withoutStones = () => hasDiamonds && !includesDiamonds(product, preferences)
  // Public links can demonstrate a catalogue grade. Private choices take precedence.
  if(includesDiamonds(product,preferences) && !params.has('spec') && !fromBag && gradeNames.includes(params.get('grade')))preferences.grade=params.get('grade')
  if(product.type==='rings' && /^[1-9]$|^[12][0-9]$|^30$/.test(defaultOptions.size))preferences.size=defaultOptions.size
  if (!hasDiamonds) {
    delete preferences.stone
    clearDiamondChoices(preferences)
  }
  let finish = product.finishes.find(({id}) => id === (params.get('metal') || defaultOptions.metal)) ?? product.finishes[0]
  let origin = !hasDiamonds ? '' : ['natural','lab'].includes(params.get('origin')) ? params.get('origin') : fromBag || fromShortlist ? '' : defaultOptions.origin==='natural'?'natural':'lab'
  const editing = fromBag && params.get('edit') === 'bag'
  // Carry both the original bag line and the current choices through a visit to
  // exchange, rewards and customisation. Only opaque preference IDs travel in URLs.
  const line = editing && params.has('lineMetal')
    ? {lineMetal:params.get('lineMetal'), lineOrigin:params.get('lineOrigin')||'', lineSpec:params.get('lineSpec')||''}
    : {lineMetal:finish.id, lineOrigin:origin, lineSpec:params.get('spec')||''}
  const originalPrefs=recallPreferences(line.lineSpec)
  const missingSpec = (line.lineSpec && !Object.keys(originalPrefs).length) || (params.has('spec') && !Object.keys(preferences).length)
  const original = editing && !missingSpec ? findBagItem({id:product.id, metal:line.lineMetal, origin:line.lineOrigin, preferences:originalPrefs}) : null
  const returnParams = () => editing ? {from:'#/bag',edit:'bag',...line,...giftChoices} : {from:params.get('from')?parentPath:'', ...giftChoices}
  const requestedView = Number(params.get('view')) - 1
  const angled = product.type === 'rings' ? finish.images.findIndex(({label}) => label === 'Angled view') : 0
  let viewIndex = Number.isInteger(requestedView) && finish.images[requestedView] ? requestedView : Math.max(0, angled)
  const related = products.filter(p => p.id !== product.id && p.type === product.type)
    .sort((a,b) => Number(b.style === product.style) - Number(a.style === product.style) || Math.abs(a.price - product.price) - Math.abs(b.price - product.price))
    .slice(0, 4)
  const back = `<a class="mobile-table-return" href="${escapeHTML(parentPath)}" aria-label="Back to ${escapeHTML(parentLabel.toLowerCase())}">${icon('left',20)}</a>`
  container.innerHTML = `
    <div class="shell product-view">
      <div class="product-trail">
        ${breadcrumbs([...(fromHome ? [] : fromBag || search || fromShortlist || gift || finder || savedQuote ? [['Home', '#/']] : trailForEdit(edit)), [parentLabel, parentPath], [product.name]])}
      </div>
      <div class="product-layout">
        <section class="gallery" aria-label="Photos of ${escapeHTML(product.name)}">
          <div class="gallery__stage">
            <div class="gallery__strip"></div>
            ${back}
            <button type="button" class="save-piece" aria-label="Save to shortlist">${icon('heart')}</button>
            <button type="button" class="piece-share" aria-label="Share this piece" data-share-piece>${icon('share',19)}</button>
            <button type="button" class="piece-try" data-try aria-haspopup="dialog">${icon('camera',17)}Try on</button>
            <button type="button" data-photo-step="-1" aria-label="Previous photo">${icon('left',21)}</button>
            <button type="button" data-photo-step="1" aria-label="Next photo">${icon('right',21)}</button>
            <span class="photo-reference" hidden>Fit reference<span> · colour may vary</span></span>
            <span aria-hidden="true" class="gallery__enlarge">${icon('expand',18)}</span>
          </div>
          <div class="gallery__choices" role="group" aria-label="Photo angles"></div>
          <span class="visually-hidden gallery__count" role="status" aria-atomic="true"></span>
        </section>
        <div class="product-lead">
          ${editing ? `<p class="editing-caption">${original ? original.qty > 1 ? 'Editing all ' + original.qty + ' pieces in this bag item' : 'Editing a piece in your bag' : 'Your bag has changed. Open it to review your pieces.'}</p>` : ''}
          <h1 id="product-name">${escapeHTML(product.name)}</h1>
          <p class="piece-composition"></p>
          ${product.sameName ? `<p class="piece-reference">Catalogue ref. ${escapeHTML(product.sourceId)}</p>` : ''}
        </div>
        <section class="product-info" aria-label="Price and jewellery options">
          ${quoteHeading(product)}
          ${giftSummary(giftChoices) ? '<p class="gift-budget" role="status" aria-atomic="true"></p>' : ''}
          <div class="action-slot">
            <div class="product-actions">
              ${editing ? '<a class="button button--outline cancel-edit" href="#/bag">Cancel</a>' :
                '<button class="button button--outline" type="button" data-restore-stones hidden>Restore stones</button>'}
              <a class="button button--outline consult-piece" data-product-action="consult" href="#/consult"${editing ? ' hidden' : ''}>${icon('chat',19)} Consult</a>
              <button class="button add-to-bag" type="button">${editing ? 'Update bag' : 'Add to bag'}<span data-action-price></span></button>
              <a class="button view-after-add" href="#/bag" hidden>View bag ${icon('arrow',19)}</a>
            </div>
          </div>
          <div class="piece-studio">
            ${productTools(gradeControl(product))}
            <div id="design-tools">
              <fieldset class="piece-options metal-options">
                <legend class="visually-hidden">Gold colour</legend>
                <div class="finish-heading">
                  <span aria-hidden="true">Gold colour</span>
                  <span data-purity-name>18 KT</span>
                </div>
                <div class="option-row">
                  ${product.finishes.map(({id, label}) => `<button type="button" data-metal="${escapeHTML(id)}" aria-pressed="false"><span class="metal-dot metal-dot--${escapeHTML(id)}" aria-hidden="true"></span><img data-finish-sample="${escapeHTML(id)}" alt="" width="74" height="74">${escapeHTML(label)}</button>`).join('')}
                </div>
              </fieldset>
              ${customise(product,preferences,singular)}
            </div>
          </div>
          <p class="piece-delivery small-print">Delivery usually takes 12–19 business days from payment. Check the date for your PIN code with the jeweller.</p>
          ${serviceLinks(product)}
          <label class="share-fallback" hidden>Product link to share<input type="url" readonly></label>
          <div class="product-notes">
            <details><summary>Piece details</summary>
              ${product.story ? `<p class="product-info__story">${escapeHTML(product.story)}</p>` : ''}
              <dl><div><dt>Style</dt><dd>${escapeHTML(product.style)}</dd></div>${Object.entries(product.specifications).map(([label,value]) => `<div${label === 'Stone shape' ? ' data-diamond-info' : ''}><dt>${escapeHTML(label)}</dt><dd>${escapeHTML(value)}</dd></div>`).join('')}
                <div><dt>Catalogue reference</dt><dd>${escapeHTML(product.sourceId)}</dd></div></dl>
            </details>
            ${hasDiamonds?`<details data-diamond-info><summary>Lab-grown or natural?</summary>
              <p>Natural diamonds form in the earth. Lab-grown diamonds are made in a controlled environment. Both can be graded for cut, colour, clarity and carat. Compare the two estimates above for this setting.</p>
              <a class="text-link" href="#/journal?read=diamonds">Read the diamond guide</a></details>`:''}
            <details>
              <summary>What goes into the price</summary>
              <dl><div><dt>Gold</dt><dd>Purity and weight</dd></div>${hasDiamonds ? '<div data-diamond-info><dt>Diamonds</dt><dd>Origin, grade and carat</dd></div>' : ''}<div><dt>Making</dt><dd>Setting and finish</dd></div></dl>
              <button type="button" class="link-button" data-see-quote>${product.byRequest?'Request a quote':'See my estimate'}</button>
              <a class="text-link" data-live-tool="price" href="${escapeHTML(product.source)}" target="_blank" rel="noopener noreferrer">View pricing options on My Carat ↗</a>
            </details>
            <details>
              <summary>Hallmark and returns</summary>
              <p>Ask the jeweller for the piece’s Hallmark Unique Identification number${hasDiamonds ? '<span data-diamond-info> and the diamond’s grading report</span>' : ''}. Enter the number in the BIS Care app’s <strong>Verify HUID</strong> feature to check the gold hallmark.</p>
              <a class="text-link" href="https://www.bis.gov.in/hallmarking-jewellers/?lang=en" target="_blank" rel="noopener noreferrer">See BIS hallmark guidance</a>
              <a class="text-link" href="https://mycarat.in/policies/refund-policy" target="_blank" rel="noopener noreferrer">Read My Carat’s return policy</a>
            </details>
          </div>
        </section>
      </div>
      ${related.length ? `<section class="related-pieces" aria-labelledby="related-title">
        <h2 id="related-title">More ${typeLabel.toLowerCase()}</h2>
        <div class="piece-grid">${related.map((piece) => pieceCard(piece, href(`#/piece/${piece.id}`, {from: parentPath, ...giftChoices}))).join('')}</div>
      </section>` : ''}
      <dialog class="photo-dialog" aria-labelledby="photo-title">
        <div class="photo-dialog__bar">
          <h2 id="photo-title">${escapeHTML(product.name)}</h2>
          <button type="button" class="button button--outline close-photo">Close</button>
        </div>
        <div class="photo-dialog__tools">
          <div class="photo-dialog__modes option-row" role="group" aria-label="Photo magnification">
            <button type="button" data-zoom-mode="fit" aria-pressed="true">Fit</button>
            <button type="button" data-zoom-mode="detail" aria-pressed="false">Detail</button>
          </div>
          <p class="photo-dialog__hint" hidden>Scroll to move around the detail.</p>
        </div>
        <div class="photo-dialog__viewport" role="region" aria-label="Enlarged photo" tabindex="-1"><img width="850" height="850" alt=""></div>
      </dialog>
    </div>`

  const gallery = container.querySelector('.gallery')
  const strip = gallery.querySelector('.gallery__strip')
  const photoCount = gallery.querySelector('.gallery__count')
  const choices = gallery.querySelector('.gallery__choices')
  const photoSteps = gallery.querySelectorAll('[data-photo-step]')
  const dialog = container.querySelector('.photo-dialog')
  const photoViewport = dialog.querySelector('.photo-dialog__viewport')
  const zoom = photoViewport.querySelector('img')
  const zoomModes = [...dialog.querySelectorAll('[data-zoom-mode]')]
  const zoomHint = dialog.querySelector('.photo-dialog__hint')
  const save = container.querySelector('.save-piece')
  const add = container.querySelector('.add-to-bag')
  const added = container.querySelector('.view-after-add')
  const consult = container.querySelector('[data-product-action="consult"]')
  const restore = container.querySelector('[data-restore-stones]')
  const giftBudget = container.querySelector('.gift-budget')
  function markAdded(inBag) {
    if (editing && !original) inBag = true
    added.hidden = withoutStones() || !inBag
    add.hidden = withoutStones() || inBag
  }
  markAdded(false)
  const finishButtons = [...container.querySelectorAll('[data-metal]')]
  const originButtons = [...container.querySelectorAll('button[data-origin]')]

  function photoDescription(photo) {
    if (photo.reference) return product.name + ' shown for fit. Metal colour may vary.'
    return `${product.name} in ${finish.label.toLowerCase()}, ${photo.label.toLowerCase()}`
  }

  function showPhoto() {
    const activeSlide = strip.children[viewIndex]
    gallery.querySelector('.photo-reference').hidden = !finish.images[viewIndex].reference
    activeSlide.removeAttribute('aria-hidden')
    if (strip.contains(document.activeElement)) activeSlide.focus({preventScroll: true})
    Array.from(strip.children).forEach((slide, index) => {
      const selected = index === viewIndex
      slide.tabIndex = selected ? 0 : -1
      slide.classList.toggle('gallery__frame', selected)
      if (!selected) slide.setAttribute('aria-hidden', 'true')
    })
    choices.hidden = photoCount.hidden = finish.images.length <= 1
    for (const step of photoSteps) step.hidden=choices.hidden
    photoCount.textContent = `Photo ${viewIndex + 1} of ${finish.images.length}`
    for (const button of choices.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(Number(button.dataset.view) === viewIndex))
    }
  }

  function updateGallery(animateFinish = false) {
    strip.innerHTML = finish.images.map((photo, index) => `
      <button type="button" class="gallery__slide" data-photo-index="${index}" aria-label="Enlarge photo of ${escapeHTML(photoDescription(photo))}">
        <img class="${isModelView(photo.label) ? 'on-model' : ''}" src="${escapeHTML(photo.src)}" data-focus="${photo.focalPoint}" alt="${escapeHTML(photoDescription(photo))}" width="850" height="850" draggable="false" fetchpriority="${index === viewIndex ? 'high' : 'auto'}">
      </button>`).join('')
    choices.innerHTML = finish.images.map(({src, label}, index) => `
      <button type="button" class="gallery-thumb" data-view="${index}" aria-pressed="false" aria-label="${escapeHTML(label)}" title="${escapeHTML(label)}">
        <img class="${isModelView(label) ? 'on-model' : ''}" src="${escapeHTML(src)}" alt="" width="140" height="108" loading="lazy">
      </button>`).join('')
    showPhoto()
    alignPhoto()
    if (animateFinish && matchMedia('(prefers-reduced-motion: no-preference)').matches) {
      const image = strip.children[viewIndex].querySelector('img')
      image.decode().then(() => {
        if (image.isConnected) image.animate([{opacity:.58},{opacity:1}], {duration:220,easing:'ease-out'})
      }, () => {})
    }
  }

  let stripWidth
  function alignPhoto() {
    stripWidth=strip.clientWidth
    strip.scrollLeft = strip.children[viewIndex].offsetLeft
  }

  // A change of viewport width should preserve the chosen camera angle.
  const observeGallery=new ResizeObserver(()=>{
    if (strip.clientWidth && stripWidth!==strip.clientWidth) alignPhoto()
  })

  function matchesSaved(entry) {
    return entry && entry.metal === finish.id && entry.origin === getSelection().origin &&
      preferenceSummary(entry.preferences) === preferenceSummary(preferences) &&
      (!giftBudget || href('#/gifts', savedGift(entry)) === href('#/gifts', giftChoices))
  }

  function syncSaveButton() {
    const entry = savedPieces(product)[0]
    const saved = Boolean(matchesSaved(entry))
    const label = saved ? 'Remove from shortlist' : entry ? 'Update shortlist' : 'Save to shortlist'
    save.setAttribute('aria-label', label)
    save.title = label
    save.classList.toggle('is-saved', saved)
    save.classList.toggle('is-changed', Boolean(entry) && !saved)
  }

  function syncOptions() {
    rememberPiece(product.id, finish.id)
    const redesign = withoutStones()
    if (hasDiamonds) {
      for (const item of container.querySelectorAll('[data-diamond-info], [data-live-tool="price"]')) item.hidden = redesign
      if (restore) restore.hidden = !redesign
      consult.hidden = editing && !redesign
      consult.classList.toggle('button--outline', !redesign)
      consult.classList.toggle('consult-piece', !redesign)
      consult.classList.toggle('consult-design', redesign)
      consult.lastChild.textContent = redesign ? ' Consult a jeweller' : ' Consult'
    }
    if (material) {
      const priorChoice = material === 'Gold' ? {metal: finish.id} : {origin}
      for (const link of container.querySelectorAll('.product-trail a')) {
        if (link.hash.split('?')[0] === parentPath) link.href = href(parentPath, priorChoice)
      }
    }
    for (const button of finishButtons) button.setAttribute('aria-pressed', String(button.dataset.metal === finish.id))

    const selection = getSelection()
    const spec = rememberPreferences(preferences)
    for (const link of container.querySelectorAll('[data-product-action]')) {
      const back=/^(services\/|customise-)/.test(link.dataset.productAction) ? returnParams() : giftChoices
      link.href = href(`#/${link.dataset.productAction}`, {piece: product.id, metal: finish.id, origin:selection.origin, spec, view:viewIndex+1, ...back,
        reason:link === consult && redesign ? 'quote' : ''})
    }
    const publicUrl = new URL(product.source)
    publicUrl.searchParams.set('variant', finish.variantId)
    container.querySelector('[data-live-tool="price"]').href = publicUrl.href
    const {detail,total}=quoteFor(product,selection)
    showGiftBudget(giftBudget, giftChoices, total)
    const composition=container.querySelector('.piece-composition')
    const customStone=[preferences.shape,preferences.stone==='None'?'No stones':preferences.stone].filter(Boolean)
    const pictured=hasDiamonds ? detail?.carats && detail.carats+' ct diamonds' : detail?.grams && detail.grams+' g'
    composition.textContent=[
      (preferences.purity||'18 KT')+' '+finish.label.toLowerCase(),
      customStone.length?customStone.join(' · '):pictured,
      preferences.size?'Size '+preferences.size:'',preferences.engraving?'Engraved':''
    ].filter(Boolean).join('  ·  ')
    personalisation.update()
    syncSaveButton()
  }

  const getSelection=()=>({metal:finish.id,origin:withoutStones()?'':origin,preferences})
  const tools=attachProductTools(container,product,{getSelection,getPhoto:()=>finish.images[viewIndex],apply:applySelection,onToggle:saveSelection,inBag:()=>!added.hidden})
  const personalisation=attachDesign(container,product,getSelection,()=>{markAdded(false);saveSelection()},tools.refresh)

  // The quote sheet is mounted synchronously by attachDesign. Its consultation
  // link should carry the same gift choices as the always-visible action.
  if (giftBudget) container.querySelector('[data-breakdown]').addEventListener('click', () => {
    const link = container.querySelector('.quote-panel[open] a[href^="#/consult?"]')
    if (link) link.href = href('#/consult', {...Object.fromEntries(new URLSearchParams(link.hash.split('?')[1])), ...giftChoices})
  })
  restore?.addEventListener('click', () => {
    delete preferences.stone
    if (!origin) origin = 'lab'
    markAdded(false)
    saveSelection()
    consult.focus({preventScroll:true})
  })

  function applySelection(next,inBag=false) {
    const changeFinish=next.metal!==finish.id
    if (changeFinish) {
      const currentAngle=finish.images[viewIndex].label
      finish=product.finishes.find(({id})=>id===next.metal)
      viewIndex=Math.max(0,finish.images.findIndex(({label})=>label===currentAngle))
      updateGallery(true)
    }
    if (next.preferences.stone !== 'None') origin=next.origin
    if (next.preferences!==preferences) {
      for (const key of Object.keys(preferences)) delete preferences[key]
      Object.assign(preferences,next.preferences)
      personalisation.restore()
    }
    markAdded(inBag)
    saveSelection()
  }

  function saveSelection() {
    if (!add.isConnected || activePieceHash !== location.hash) return
    if (withoutStones()) clearDiamondChoices(preferences)
    if (!editing || original) updateHash(route, {...returnParams(), metal: finish.id, origin:getSelection().origin, view: viewIndex + 1, spec: rememberPreferences(preferences), panel: tools.active})
    activePieceHash = location.hash
    syncOptions()
  }

  function selectPhoto(index) {
    if (!finish.images[index] || index === viewIndex) return
    viewIndex = index
    showPhoto()
    saveSelection()
  }

  strip.addEventListener('scroll', () => {
    if (!strip.clientWidth || stripWidth!==strip.clientWidth) return
    selectPhoto(Math.round(strip.scrollLeft / strip.clientWidth))
  }, {passive: true})

  for (const step of photoSteps) step.onclick=()=>{
    selectPhoto((viewIndex+Number(step.dataset.photoStep)+finish.images.length)%finish.images.length)
    alignPhoto()
  }

  choices.addEventListener('click', (event) => {
    const choice = event.target.closest('button[data-view]')
    if (!choice) return
    selectPhoto(Number(choice.dataset.view))
    alignPhoto()
  })

  strip.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return
    event.preventDefault()
    selectPhoto(viewIndex + (event.key === 'ArrowRight' ? 1 : -1))
    alignPhoto()
  })

  for (const button of finishButtons) button.addEventListener('click', () => {
    if (button.dataset.metal === finish.id) return
    applySelection({...getSelection(),metal:button.dataset.metal})
  })

  for (const button of originButtons) button.addEventListener('click', () => {
    if ((origin || 'lab') !== button.dataset.origin) {
      markAdded(false)
      delete preferences.manual
    }
    origin = button.dataset.origin
    saveSelection()
  })
  for (const control of container.querySelectorAll('[data-pref]')) {
    const key = control.dataset.pref
    control.addEventListener(control.tagName === 'INPUT' ? 'input' : 'change', event => {
      const value = control.value.trim()
      if (key==='size') {
        const reading=event.detail?.measurement || ''
        container.querySelector('.fit-chosen').hidden=!reading
        container.querySelector('[data-measured]').textContent=reading
        if (reading) preferences.measurement=reading
        else delete preferences.measurement
      } else if ((preferences[key] || '') === value) return
      if (value) preferences[key] = value
      else delete preferences[key]
      markAdded(false)
      saveSelection()
    })
  }
  container.querySelector('[data-fit]')?.addEventListener('click', () => chooseRingSize(container, container.querySelector('#ring-size')))
  const shareFallback = container.querySelector('.share-fallback')
  container.querySelector('[data-share-piece]').addEventListener('click', async () => {
    const link = new URL(product.source)
    link.searchParams.set('variant', finish.variantId)
    if (navigator.share) {
      try {
        await navigator.share({title: product.name + ' | My Carat', url: link.href})
        return
      } catch (error) { if (error.name === 'AbortError') return }
    }
    try {
      await navigator.clipboard.writeText(link.href)
      notify('Product link copied.')
    } catch {
      shareFallback.hidden = false
      const field = shareFallback.querySelector('input')
      field.value = link.href
      field.focus()
      field.select()
    }
  })

  function setZoom(mode) {
    const photo = finish.images[viewIndex]
    const detailed = mode === 'detail'
    dialog.dataset.zoom = mode
    zoom.src = detailed ? photo.zoomSrc ?? photo.src : photo.src
    zoom.alt = photoDescription(photo)
    zoomHint.hidden = !detailed
    photoViewport.tabIndex = detailed ? 0 : -1
    for (const button of zoomModes) button.setAttribute('aria-pressed', String(button.dataset.zoomMode === mode))
    requestAnimationFrame(() => {
      if (!dialog.open || dialog.dataset.zoom !== mode) return
      photoViewport.scrollLeft = (photoViewport.scrollWidth - photoViewport.clientWidth) / 2
      photoViewport.scrollTop = (photoViewport.scrollHeight - photoViewport.clientHeight) / 2
    })
  }

  let photoOpener
  container.querySelector('.tool-zoom').addEventListener('click',event=>{
    photoOpener=event.currentTarget
    setZoom('fit')
    dialog.showModal()
  })
  strip.addEventListener('click', (event) => {
    const slide = event.target.closest('[data-photo-index]')
    if (!slide) return
    selectPhoto(Number(slide.dataset.photoIndex))
    alignPhoto()
    setZoom('fit')
    dialog.showModal()
  })
  for (const button of zoomModes) button.addEventListener('click', () => setZoom(button.dataset.zoomMode))

  dialog.querySelector('.close-photo').addEventListener('click', () => dialog.close())
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close()
  })
  dialog.addEventListener('close', () => {
    if (strip.isConnected) (photoOpener||strip.children[viewIndex]).focus({preventScroll:true})
    photoOpener=null
  })

  add.addEventListener('click', async () => {
    if (withoutStones()) return
    add.disabled = true
    try {
      const selection = {metal:finish.id, origin, preferences:normalisePreferences(preferences)}
      if (editing) {
        const changed = original && await updateBagItem(original, selection)
        if (changed) rememberLineGift(product.id,selection,giftChoices)
        if (!add.isConnected) return
        window.addEventListener('hashchange', () => {
          if (location.hash !== '#/bag') return
          const target = changed ? selection : original
          const spec = rememberPreferences(target.preferences)
          const link = Array.from(container.querySelectorAll('[data-edit-line]')).find(el => {
            if (el.dataset.editLine !== product.id) return false
            const query = new URLSearchParams(el.hash.split('?')[1])
            return query.get('metal') === target.metal && (query.get('origin') || '') === target.origin
              && (query.get('spec') || '') === spec
          })
          link?.focus({preventScroll:true})
          const line = link?.closest('.commerce-line')
          if (line && !line.previousElementSibling) window.scrollTo(0,0)
          else line?.scrollIntoView({block:'nearest',behavior:'instant'})
          notify(changed ? 'Bag updated.' : 'Your bag changed. Please review it before editing.')
        }, {once:true})
        if (history.state?.fromList === '#/bag') history.back()
        else location.replace('#/bag')
        return
      }
      await addToBag(product, selection)
      rememberLineGift(product.id,selection,giftChoices)
      markAdded(true)
      added.focus({preventScroll:true})
      notify('Added to your bag.')
    } finally {
      add.disabled = false
    }
  })

  save.addEventListener('click', () => {
    const entry = savedPieces(product)[0]
    const isSaved = matchesSaved(entry)
    if (isSaved) storePiece(product.id, null)
    else savePiece(product.id, getSelection(), giftChoices)
    updateSavedCount()
    syncSaveButton()
    notify(isSaved ? 'Removed from your shortlist.' : 'Saved to your shortlist.', isSaved ? () => {
      if (!savedPieces(product).length) storePiece(product.id, entry)
      updateSavedCount()
      syncSaveButton()
    } : null)
  })

  updateGallery()
  observeGallery.observe(strip)
  syncOptions()
  const panel=params.get('panel')
  const openPanel=requestAnimationFrame(()=>{
    if (!add.isConnected || activePieceHash !== location.hash)return
    if (panel==='price' || panel==='design') tools.open(panel)
    if (panel==='quote') container.querySelector('[data-breakdown]')?.click()
    if (panel==='grade' && !withoutStones()) container.querySelector('[data-grades]')?.click()
    if (panel==='try') container.querySelector('[data-try]')?.click()
    if (panel==='engrave') {
      const area=container.querySelector('.piece-preferences')
      area.open=true
      area.querySelector('summary').focus({preventScroll:true})
      area.scrollIntoView({block:'start'})
    }
  })
  // Both layouts use the same two controls. Only the optional inline
  // layout needs to detect when the buttons scroll behind the header.
  const slot = container.querySelector('.action-slot')
  const inline = document.documentElement.dataset.purchasePosition === 'inline'
  const observeSlot = inline ? new IntersectionObserver(([entry])=>{
    if (!slot.isConnected) return
    slot.classList.toggle('past', !entry.isIntersecting && entry.boundingClientRect.bottom <= 63)
  },{rootMargin:'-62px 0px 0px 0px'}) : null
  observeSlot?.observe(slot)
  // A focused engraving field can also be using a hardware keyboard.
  // Only hide the floating actions when the on-screen keyboard takes space.
  const viewport = window.visualViewport
  function syncKeyboard() {
    const field = document.activeElement
    const typing = container.contains(field) && field.matches('input,textarea,[contenteditable="true"]')
    const obscured = viewport && window.innerHeight - viewport.height * viewport.scale > 120
    slot.classList.toggle('keyboard-active', Boolean(typing && obscured))
  }
  viewport?.addEventListener('resize', syncKeyboard)
  container.addEventListener('focusin', syncKeyboard)
  container.addEventListener('focusout', syncKeyboard)
  const unwatch = watchShortlist(syncSaveButton)
  return () => {
    cancelAnimationFrame(openPanel)
    observeGallery.disconnect()
    observeSlot?.disconnect()
    viewport?.removeEventListener('resize', syncKeyboard)
    container.removeEventListener('focusin', syncKeyboard)
    container.removeEventListener('focusout', syncKeyboard)
    unwatch()
    personalisation.cleanup()
    if (dialog.open) dialog.close()
  }
}

function savedChoice(entry, product) {
  const finish = product.finishes.find(f => f.id === entry.metal)
  const gift = savedGift(entry)
  const diamonds = includesDiamonds(product, entry.preferences)
  const redesign = product.material !== 'gold' && !diamonds
  const params = {metal:finish.id, origin:diamonds ? entry.origin : '', spec:rememberPreferences(entry.preferences)}
  const link = href('#/piece/' + product.id, {from:'#/shortlist', ...params, ...gift})
  const ask = href('#/consult', {piece:product.id, ...params, ...gift, reason:redesign ? 'quote' : ''})
  return {product, entry, finish, gift, diamonds, redesign, params, link, ask}
}

function compareSaved(entries, trigger) {
  const dialog = document.createElement('dialog')
  dialog.className = 'sheet comparison'
  dialog.setAttribute('aria-labelledby', 'comparison-title')
  dialog.innerHTML = `<div class="sheet-title"><h2 id="comparison-title">Compare pieces</h2>
    <button type="button" data-close aria-label="Close comparison">${icon('close')}</button></div>
    <div class="compare-options"></div><div class="compare-grid"></div>`
  trigger.closest('.shortlist-view').append(dialog)
  const pair = [0,1]
  const options = dialog.querySelector('.compare-options')
  const grid = dialog.querySelector('.compare-grid')
  function draw() {
    options.innerHTML = entries.length === 2 ? '' : pair.map((item, side) => `
      <label>Piece ${side + 1}<select data-side="${side}">
        ${entries.map(([,product], i) => `<option value="${i}"${item === i ? ' selected' : ''}${pair[1-side] === i ? ' disabled' : ''}>${escapeHTML(product.name)}${product.sameName ? ' (' + product.sourceId.slice(-5) + ')' : ''}</option>`).join('')}
      </select></label>`).join('')
    const choices = pair.map(index => {
      const [entry,product] = entries[index]
      const quote = quoteFor(product,entry)
      return {...savedChoice(entry, product), quote, prefs:entry.preferences}
    })
    const [first,second] = choices
    const gift = Object.keys(first.gift).length ? first.gift : second.gift
    const both = href('#/consult', {piece:first.product.id, compare:second.product.id, ...gift, ...first.params})
    const unknown = 'Ask the jeweller'
    const rows = [
      ['Estimated price', ({quote}) => money(quote.total)],
      ['Gift', choice => giftSummary(choice.gift)],
      ['Style', ({product}) => product.style],
      ['Gold colour', ({finish}) => finish.label],
      ['Gold purity', ({prefs,quote}) => prefs.purity || (quote.detail?.kt || 18) + ' KT'],
      ['Gold weight', ({quote}) => quote.detail?.grams ? quote.detail.grams.toFixed(2) + ' g' : unknown],
      ['Diamond weight', ({diamonds,quote}) => diamonds ? (quote.detail?.carats ? quote.detail.carats + ' ct' : unknown) : ''],
      ['Diamond origin', ({diamonds,redesign,entry}) => !diamonds ? (redesign ? 'No stones' : 'Gold only') : entry.origin === 'natural' ? 'Natural' : entry.origin === 'lab' ? 'Lab-grown' : 'Undecided'],
      ['Diamond grade', ({diamonds,prefs}) => diamonds ? prefs.manual || prefs.grade || gradeNames[0] : ''],
      ['Stone shape', ({diamonds,prefs,product}) => diamonds ? prefs.shape || product.specifications['Stone shape'] || unknown : ''],
      ['Personalisation', ({prefs, gift}) => preferenceSummary({size:prefs.size,measurement:prefs.measurement,engraving:prefs.engraving,
        script:prefs.script,stone:prefs.stone === 'None' ? '' : prefs.stone,budget:prefs.budget === gift.cap ? '' : prefs.budget})],
    ]
    grid.innerHTML = `<div class="compare-pair">
      ${choices.map(({product,finish,link}) => `<a href="${escapeHTML(link)}">
        <img src="${escapeHTML(finish.images[0].src)}" width="380" height="380" alt="">${escapeHTML(product.name)}${product.sameName ? ' · ' + escapeHTML(product.sourceId.slice(-5)) : ''}
      </a>`).join('')}</div>
      <dl>${rows.map(([title, value]) => {
        const values = choices.map(value)
        if (!values.some(Boolean)) return ''
        return `<div><dt>${title}</dt>
          ${values.map((text, index) => `<dd><span class="visually-hidden">${escapeHTML(choices[index].product.name)}, </span>${escapeHTML(text || '—')}</dd>`).join('')}
        </div>`
      }).join('')}</dl>
      <a class="button compare-both" href="${escapeHTML(both)}">Ask about both pieces ${icon('arrow',17)}</a>
      <div class="compare-pair">${choices.map(({ask,product}) => `<a class="button button--outline" aria-label="Consult a jeweller about ${escapeHTML(product.name)}" href="${escapeHTML(ask)}">${icon('chat',17)} Consult</a>`).join('')}</div>`
  }
  options.addEventListener('change', event => {
    const side = Number(event.target.dataset.side)
    pair[side] = Number(event.target.value)
    draw()
    options.querySelectorAll('select')[side].focus({preventScroll:true})
  })
  dialog.addEventListener('click', e => {
    if (e.target === dialog || e.target.closest('a,[data-close]')) dialog.close()
  })
  dialog.addEventListener('close', () => {
    dialog.remove()
    if (trigger.isConnected && !trigger.hidden) trigger.focus({preventScroll:true})
  }, {once:true})
  draw()
  dialog.showModal()
}

export function mountShortlist(container, {products, updateSavedCount, notify}) {
  container.innerHTML = `<div class="shell shortlist-view">
    ${breadcrumbs([['Home', '#/'], ['Shortlist']])}
    <div class="shelf-heading">
      <h1>Your shortlist</h1>
      <button class="button button--outline" type="button" data-compare aria-haspopup="dialog" hidden>Compare pieces</button>
    </div>
    <h2 class="visually-hidden">Saved pieces</h2>
    <div id="shortlisted-pieces" class="piece-grid"></div>
  </div>`
  const list = container.querySelector('#shortlisted-pieces')
  const compare = container.querySelector('[data-compare]')
  let entries
  function draw() {
    container.querySelector('.comparison')?.close()
    entries = savedPieces().map(entry => [entry, products.find(p => p.id === entry.id)])
    compare.hidden = entries.length < 2
    list.innerHTML = entries.length
      ? entries.map(([entry, product]) => {
        const {finish, link, ask, redesign} = savedChoice(entry,product)
        return `<article class="shortlist-item">${pieceCard(product, link, finish.images[0], true,entry)}
          <p>${escapeHTML(finish.label)}${entry.origin ? ' / ' + (entry.origin === 'lab' ? 'Lab-grown' : 'Natural') : ''}</p>
          ${Object.keys(entry.preferences).length ? `<p>${escapeHTML(preferenceSummary(entry.preferences))}</p>` : ''}
          <div class="shortlist-tools">
            ${redesign
              ? `<a class="button button--outline" href="${escapeHTML(ask)}" aria-label="Consult a jeweller about ${escapeHTML(product.name)}">${icon('chat',16)} Consult</a>`
              : `<button class="button button--outline" type="button" data-to-bag="${product.id}" aria-label="Add to bag · ${escapeHTML(product.name)}">${icon('bag',16)} Add to bag</button>`}
            <button class="link-button" type="button" data-remove="${product.id}" aria-label="Remove ${escapeHTML(product.name)} from your shortlist">Remove</button>
          </div>
        </article>`
      }).join('')
      : `<div class="empty-collection">
        ${icon('heart',40)}
        <h2>Save your favourites</h2>
        <p>Tap the heart on a piece to keep it here. Save two to compare them side by side.</p>
        <a class="button" href="#/shop">Shop jewellery ${icon('arrow',19)}</a>
      </div>`
  }
  compare.addEventListener('click', () => compareSaved(entries, compare))
  list.addEventListener('click', async event => {
    const remove = event.target.closest('[data-remove]')
    const add = event.target.closest('[data-to-bag]')
    if (remove) {
      const id = remove.dataset.remove
      const entry = savedPieces().find(piece => piece.id === id)
      storePiece(id, null)
      updateSavedCount()
      draw()
      list.querySelector('a')?.focus({preventScroll:true})
      notify('Removed from your shortlist.', () => {
        if (entry && !savedPieces().some(piece => piece.id === id)) storePiece(id, entry)
        draw()
        updateSavedCount()
      })
    }
    if (add) {
      add.disabled = true
      const [entry,product] = entries.find(([saved]) => saved.id === add.dataset.toBag)
      await addToBag(product, entry)
      rememberLineGift(product.id,entry,savedGift(entry))
      add.outerHTML = '<a class="button" href="#/bag">View bag</a>'
      notify('Added to your bag.')
    }
  })
  draw()
  return watchShortlist(draw)
}

// A swatch changes both the picture and the destination, including in search results.
function changeCardFinish(card, finish) {
  const link = card.querySelector('[data-piece-link]')
  const image = link.querySelector('img')
  const [path, query] = link.hash.split('?')
  const params = new URLSearchParams(query)
  const onModel = image.classList.contains('on-model')
  const index = onModel ? Math.max(0, finish.images.findIndex(i => isModelView(i.label))) : 0
  const next = finish.images[index]
  image.classList.toggle('on-model', isModelView(next.label))
  card.toggleAttribute('data-ring-closeup',next.focalPoint==='ring')
  const fitNote = link.querySelector('.card-reference')
  if (fitNote) fitNote.hidden = !next.reference
  image.src = next.src
  params.set('metal', finish.id)
  if (onModel) params.set('view', index + 1)
  link.href = path + '?' + params
  for (const swatch of card.querySelectorAll('[data-colour]')) {
    swatch.setAttribute('aria-pressed', String(swatch.dataset.colour === finish.id))
  }
  if (matchMedia('(prefers-reduced-motion:no-preference)').matches) {
    image.animate([{opacity:.45}, {opacity:1}], {duration:200, easing:'ease-out'})
  }
}

export function syncHearts(container, entries) {
  const saved = new Set(entries.map(entry => entry.id))
  for (const heart of container.querySelectorAll('.card-heart')) {
    const card = heart.closest('[data-product]')
    heart.setAttribute('aria-pressed', String(saved.has(card.dataset.product)))
  }
}

function openQuickView(card, product, initial, catalogueDate) {
  let finish = initial
  const link = card.querySelector('[data-piece-link]')
  const params = new URLSearchParams(link.hash.split('?')[1])
  const gift = pieceGift(params)
  let origin = product.material === 'gold' ? '' : params.get('origin') || 'lab'
  const dialog = document.createElement('dialog')
  dialog.className = 'sheet quick-shop'
  dialog.setAttribute('aria-labelledby', 'quick-name')
  dialog.innerHTML = `
    <div class="sheet-title"><span>Quick view</span><button type="button" aria-label="Close quick view" data-close>${icon('close')}</button></div>
    <div class="quick-main">
      <div class="quick-photo"><img alt="" width="480" height="480"><small hidden>Fit reference · colour may vary</small></div>
      <div class="quick-info">
        <h2 id="quick-name">${escapeHTML(product.name)}</h2>
        <div class="quick-estimate"><strong data-quick-price></strong></div>
        <p>${product.byRequest?'Request a price from the jeweller':'Estimate · '+catalogueDate}</p>
        ${giftSummary(gift) ? '<p class="gift-budget" role="status" aria-atomic="true"></p>' : ''}
        <fieldset class="piece-options metal-options"><legend>Gold colour</legend>
          <div class="option-row">${product.finishes.map(f => `
            <button type="button" data-finish="${f.id}"><span class="metal-dot metal-dot--${f.id}"></span>${f.label}</button>`).join('')}</div>
        </fieldset>
        ${product.material === 'gold' ? '' : `<fieldset class="piece-options"><legend>Diamond preference</legend>
          <div class="option-row">
            <button type="button" data-prefer="natural">Natural</button>
            <button type="button" data-prefer="lab">Lab-grown</button>

          </div></fieldset>`}
        <p class="piece-delivery">Allow about 12–19 business days from payment for delivery.</p>
        <div class="quick-actions">
          <button type="button" class="button" data-add>${icon('bag',19)} Add to bag</button>
          <a href="#/bag" class="button" data-go-bag hidden>View bag ${icon('arrow',18)}</a>
          <a class="text-link" data-details>View full details</a>
        </div>
        <div data-quick-status role="status"></div>
      </div>
    </div>`
  card.append(dialog)
  const add = dialog.querySelector('[data-add]')
  const bag = dialog.querySelector('[data-go-bag]')
  const status = dialog.querySelector('[data-quick-status]')
  const details = dialog.querySelector('[data-details]')
  function render() {
    const photo = dialog.querySelector('img')
    const total = quoteFor(product,{origin}).total
    dialog.querySelector('[data-quick-price]').textContent=money(total)
    showGiftBudget(dialog.querySelector('.gift-budget'), gift, total)
    photo.src = finish.images[0].src
    const reference=Boolean(finish.images[0].reference)
    dialog.querySelector('.quick-photo small').hidden=!reference
    photo.alt = reference ? product.name+' shown for fit' : product.name + ' in ' + finish.label.toLowerCase()
    for (const button of dialog.querySelectorAll('[data-finish]')) button.setAttribute('aria-pressed', String(button.dataset.finish === finish.id))
    for (const button of dialog.querySelectorAll('[data-prefer]')) button.setAttribute('aria-pressed', String(button.dataset.prefer === origin))
    details.href = href('#/piece/' + product.id, {from:params.get('from'), ...gift, metal:finish.id, origin})
    add.hidden = false
    bag.hidden = true
    status.textContent = ''
  }
  dialog.addEventListener('click', async e => {
    if(e.target.closest('dialog')!==dialog)return
    const target = e.target.closest('button,a')
    if (e.target === dialog || target?.matches('a,[data-close]')) return dialog.close()
    if (target?.matches('[data-finish]')) {
      finish = product.finishes.find(f => f.id === target.dataset.finish)
      changeCardFinish(card, finish)
      render()
    } else if (target?.matches('[data-prefer]')) {
      origin = target.dataset.prefer
      render()
    } else if (target === add) {
      add.disabled = true
      try {
        const selection = {metal:finish.id, origin, preferences:{budget:gift.cap}}
        await addToBag(product, selection)
        rememberLineGift(product.id, selection, gift)
        add.hidden = true
        bag.hidden = false
        status.textContent = 'Added to your bag.'
        bag.focus({preventScroll:true})
      } finally {
        add.disabled = false
      }
    }
  })
  dialog.addEventListener('close', () => {dialog.querySelector('dialog[open]')?.close();dialog.remove()}, {once:true})
  render()
  dialog.showModal()
}

export function bindPieceCards(container, {products, notify, updateSavedCount, catalogueDate}) {
  container.addEventListener('click', event => {
    const tool = event.target.closest('.card-tools button')
    const card = tool?.closest('[data-product]')
    if (!card) return
    const product = products.find(p => p.id === card.dataset.product)
    const colour = tool.dataset.colour || card.querySelector('[data-colour][aria-pressed="true"]').dataset.colour
    const finish = product.finishes.find(f => f.id === colour)
    if (tool.matches('[data-colour]')) {
      changeCardFinish(card, finish)
    } else if (tool.matches('.card-heart')) {
      const saved = savedPieces(product)[0]
      const params = new URLSearchParams(card.querySelector('[data-piece-link]').hash.split('?')[1])
      const gift = pieceGift(params)
      if (saved) storePiece(product.id, null)
      else savePiece(product.id, {metal:finish.id, origin:product.material==='gold'?'':params.get('origin') || 'lab', preferences:{budget:gift.cap}}, gift)
      updateSavedCount()
      notify(saved ? 'Removed from your shortlist.' : 'Saved to your shortlist.', saved ? () => {
        if (!savedPieces(product).length) storePiece(product.id, saved)
        updateSavedCount()
      } : null)
    } else if (tool.matches('.card-open')) {
      openQuickView(card, product, finish, catalogueDate)
    }
  })
}
