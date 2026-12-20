import {hasDiamonds, quoteFor} from './pricing.js'
import {profile,savedPieces} from './preferences.js'

// Shared linework for navigation, controls and the jeweller's mark.
const drawings = {
  user:'<circle cx="12" cy="7.25" r="4"/><path d="M4 21c.4-5 3.1-7 8-7s7.6 2 8 7"/>',
  exchange:'<path d="M3 10a9 9 0 0 1 15.5-4.4L21 8m0-5v5h-5M21 14a9 9 0 0 1-15.5 4.4L3 16m0 5v-5h5"/>',
  wallet:'<path d="m3 7 13-4a1 1 0 0 1 1.4 1V7M4 7h15a2 2 0 0 1 2 2v10a1 1 0 0 1-1 1H5a2 2 0 0 1-2-2V7ZM21 11h-5a2.5 2.5 0 0 0 0 5h5"/>',
  box:'<path d="m3 7 9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M7 5l9 5v3"/>',
  gift:'<path d="M2 8h20v4H2zM4 12v9h16v-9M12 8v13M12 8c-6.7 0-7-2.6-6.4-4 1.6-3.7 6 .8 6.4 4Zm0 0c6.7 0 7-2.6 6.4-4-1.6-3.7-6 .8-6.4 4Z"/>',
  camera:'<path d="M3 6h4l2-3h6l2 3h4a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13" r="4"/>',
  share:'<path d="M12 15V2m-4 4 4-4 4 4M6 10H4v11h16V10h-2"/>',
  ticket:'<path d="M3 4h18v5a3 3 0 0 0 0 6v5H3v-5a3 3 0 0 0 0-6zM9 15l6-6M9 9h.1M15 15h.1"/>',
  download:'<path d="M12 3v12m-5-5 5 5 5-5M4 15v6h16v-6"/>',
  shield:'<path d="M12 2 4 5v7c0 4 3 7 8 10 5-3 8-6 8-10V5zM8.5 12l2.5 2.5 5-5"/>',
  menu: '<path d="M2 5.5h20M2 12h15M2 18.5h20"/>',
  search: '<circle cx="10.5" cy="10.5" r="7.6"/><path d="m16.2 16.2 5.3 5.3"/>',
  heart: '<path d="M12 21S2 15.3 2 8.8C2 3.4 8.6.8 12 6c3.4-5.2 10-2.6 10 2.8C22 15.3 12 21 12 21Z"/>',
  model: '<path d="M18 21v-1c0-3-4-2-4-5 1.9-.9 3-3.4 3-6a5 5 0 0 0-10 0c0 2.6 1.1 5.1 3 6 0 3-4 2-4 5v1M3 8V3h5m8 0h5v5"/>',
  bag: '<path d="M4.2 7.6h15.6l1.1 13.9H3.1L4.2 7.6Z"/><path d="M8.4 9.4V5.8a3.6 3.6 0 0 1 7.2 0v3.6"/>',
  home: '<path d="M3 10.2 12 2.6l9 7.6v10a1 1 0 0 1-1 1h-5.4v-7H9.4v7H4a1 1 0 0 1-1-1Z"/>',
  jewel: '<path d="m2 9 4.2-5h11.6L22 9 12 21 2 9Zm0 0h20M10 4 7.5 9 12 21l4.5-12L14 4"/>',
  pen: '<path d="m14 6 4 4M4.5 15.5 17 3a2.8 2.8 0 1 1 4 4L8.5 19.5 3 21l1.5-5.5ZM3 6h6M6 3v6m9 10h6m-3-3v6"/>',
  chat: '<path d="M12 3c5.6 0 10 3.6 10 8.4s-4.4 8.5-10 8.5c-1.1 0-2.4-.2-3.5-.5L3 21l1.3-4.6A7.8 7.8 0 0 1 2 11.4C2 6.6 6.4 3 12 3Z"/><path d="M7.6 11.7h.1m4.3 0h.1m4.3 0h.1" stroke-width="2.2"/>',
  close: '<path d="m5 5 14 14M5 19 19 5"/>',
  arrow: '<path d="M2.5 12h19M15 5.5l6.5 6.5-6.5 6.5"/>',
  down: '<path d="m5 8.5 7 7 7-7"/>',
  left: '<path d="m15.5 5-7 7 7 7"/>',
  right: '<path d="m8.5 5 7 7-7 7"/>',
  shine: '<path stroke="none" fill="currentColor" d="M12 0C10.7 9 9.5 10.4 0 12c9.5 1.6 10.7 3 12 12 1.3-9 2.5-10.4 12-12C14.5 10.4 13.3 9 12 0Z"/>',
  expand: '<path d="M9 3H3v6m12-6h6v6M9 21H3v-6m12 6h6v-6"/>',
  filter: '<path d="M3 7h4m5 0h9M3 17h9m5 0h4"/><circle cx="9.5" cy="7" r="2.5"/><circle cx="14.5" cy="17" r="2.5"/>',
  sort: '<path d="M7 20V4m-4 4 4-4 4 4m6-4v16m-4-4 4 4 4-4"/>',
  tick: '<path d="m4 12 5 5L20 6"/>',
  plus: '<path d="M4 12h16M12 4v16"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6m10-6v6M3 11h18M7 15h3m4 0h3"/>',
}

export function icon(name, size = 22) {
  return `<svg class="icon icon--${name}" width="${size}" height="${size}" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${drawings[name]}</svg>`
}

const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

export const money = (value) => value===null?'On request':currency.format(value)

export function escapeHTML(value) {
  const entities = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}
  return String(value ?? '').replace(/[&<>"']/g, (character) => entities[character])
}

export function href(path, fields = {}) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(fields)) {
    if (value) params.set(key, value)
  }
  return params.size ? `${path}?${params}` : path
}

export function breadcrumbs(trail) {
  const items = trail.map(([label, url]) => url
    ? `<li><a href="${escapeHTML(url)}">${escapeHTML(label)}</a></li>`
    : `<li aria-current="page">${escapeHTML(label)}</li>`)
  return `<nav class="breadcrumbs" aria-label="Breadcrumb"><ol>${items.join('')}</ol></nav>`
}

export const isModelView = label => /^(?:on |as worn$)/i.test(label)

export function pieceCard(product, link, image = product.finishes[0].images[0], compact = false, selection = {}) {
  const options=profile()
  const [base,query]=link.split('?')
  const fields=new URLSearchParams(query)
  const origin=hasDiamonds(product,selection.preferences)?selection.origin||fields.get('origin')||options.origin||'lab':''
  if(!fields.has('metal')&&options.metal&&!compact){
    const other=product.finishes.find(f=>f.id===options.metal)
    if(other) {
      image=other.images.find(i=>i.label===image.label) || other.images[0]
      fields.set('metal',other.id)
    }
  }
  if(origin && options.origin && !compact) fields.set('origin',origin)
  // Carry the actual photograph into the gallery, including worn and side views.
  const finish = product.finishes.find(f => f.images.includes(image)) || product.finishes[0]
  const photoIndex = finish.images.indexOf(image)
  if (photoIndex >= 0 && (product.type === 'rings' || photoIndex)) fields.set('view', photoIndex + 1)
  link=base+(fields.size?'?'+fields:'')
  const price=quoteFor(product,{...selection,origin}).total
  const safeName = escapeHTML(product.name)
  const basis=price===null||!origin?'':origin==='natural'?'Natural':'Lab-grown'
  const estimate=`<span class="piece-card__price">${money(price)}</span>${basis?`<small class="card-basis">${basis}</small>`:''}`
  const saved = Boolean(savedPieces(product)[0])
  const onModel = isModelView(image.label)
  const focusRing = image.focalPoint==='ring' && onModel
  const reference = product.sameName ? `<span class="visually-hidden">Reference ${escapeHTML(product.sourceId)}</span>` : ''
  return `<div class="jewel-card" data-product="${escapeHTML(product.id)}"${focusRing?' data-ring-closeup':''}>
    <a class="piece-card" href="${escapeHTML(link)}" data-piece-link="${escapeHTML(product.id)}">
      <div class="piece-card__image">
        <img class="${onModel ? 'on-model' : ''}" src="${escapeHTML(image.src)}" alt="" loading="lazy" decoding="async" width="600" height="600">
      </div>
      <div class="piece-card__info">
        <h3>${safeName}${reference}</h3>
        ${product.finishes.some(f=>f.images.some(i=>i.reference))?`<small class="card-reference"${image.reference?'':' hidden'}>Fit reference · colour may vary</small>`:''}
        <div class="piece-card__amount">${estimate}</div>
      </div>
    </a>
    ${compact ? '' : `<div class="card-tools">
      <button type="button" class="card-heart" aria-pressed="${saved}" aria-label="Save ${safeName} to shortlist">${icon('heart',19)}</button>
      <div class="card-colours" role="group" aria-label="Gold colour for ${safeName}">
        ${product.finishes.map(f => `<button type="button" aria-label="Preview ${f.label.toLowerCase()} for ${safeName}" title="${f.label}" data-colour="${f.id}" aria-pressed="${f === finish}"><span class="metal-dot metal-dot--${f.id}"></span></button>`).join('')}
      </div>
      <button type="button" class="card-open" aria-label="Quick view of ${safeName}" aria-haspopup="dialog">${icon('plus',17)}</button>
    </div>`}
  </div>`
}

const ringBand = 'baguette-brilliance-half-eternity-ring'
const bezelBand = 'bezel-arc-diamond-band-ring'
const haloRing = 'celestial-halo-solitaire-ring'
const latticeRing = 'lattice-bloom-cocktail-ring'
const filigreeRing = 'arabesque-scroll-filigree-ring'
const haloPendant = 'bloom-halo-solitaire-pendant'
const decoPendant = 'apex-deco-drop-pendant'
const emeraldPendant = 'art-deco-emerald-solitaire-pendant'

export const houseCollections = [
  {id:'nyx', title:'Nyx', note:'An evening collection of drops, clusters and brilliant-cut stones.'},
  {id:'hera', title:'Hera', note:'Discover rings, earrings and pendants from the house’s Hera collection.'},
  {id:'theia', title:'Theia', note:'Fine jewellery for the everyday, from the Theia collection.'},
  {id:'luxme', title:'LuxMe', note:'Explore the house collection for celebrations and ceremonies.'},
  {id:'iris', title:'Iris', note:'Browse Iris for a gift or a piece to mark a date of your own.'},
  {id:'idunn', title:'Idunn', cover:'celestial-bar-chain-bracelet', note:'Slim bracelets, geometric settings and clean lines for a modern wardrobe.'},
  {id:'durga', title:'Durga', cover:'blooming-marquise-cluster-earrings', note:'Sculptural silhouettes and statement settings, from cluster earrings to bold rings.'},
].map(collection => ({...collection, mode:'collection', pieces:[]}))

export const discoveryEdits = [
  {id:'golden-hour', title:'Golden Hour Glow', mode:'style', cover:'luminary-crown-solitaire-pendant',
    note:'Huggie hoops, fine chains and diamond bands inspired by the warm light of late afternoon.',
    pieces: [
      'brilliant-row-huggie-earrings', 'eternal-grace-solitaire-ring', 'luminary-crown-solitaire-pendant',
      'bezel-circle-tennis-bracelet', 'blooming-clover-diamond-studs', 'baguette-brilliance-half-eternity-ring',
      'crescent-claw-solitaire-pendant', 'bloom-solitaire-pendant-set', 'dewdrop-cascade-diamond-bracelet',
      'brilliant-crown-solitaire-earrings', 'crown-bezel-solitaire-ring', 'triple-row-radiance-huggie-earrings',
      'cascading-wave-diamond-band-ring', 'endless-brilliance-tennis-bracelet', 'celestial-halo-pendant-set',
      'crescent-solitaire-moon-pendant'
    ]},
  {id: 'solitaires', title: 'Solitaires', mode: 'style', cover: haloRing,
    note: 'A single centre stone, framed with a halo or a clean line of gold.',
    pieces: [haloRing, haloPendant, emeraldPendant]},
  {id: 'geometric-settings', title: 'Geometric settings', mode: 'style', cover: decoPendant,
    note: 'Straight baguettes, round bezels and the sharp point of a diamond drop.',
    pieces: [decoPendant, ringBand, emeraldPendant, bezelBand]},
  {id: 'openwork', title: 'Openwork', mode: 'style', cover: latticeRing,
    note: 'Scrolls, petals and latticework leave space between the lines of gold.',
    pieces: [latticeRing, filigreeRing, haloPendant]},
  {id: 'everyday', title: 'Everyday wear', mode: 'occasion', cover: bezelBand,
    note: 'A narrow band or a small pendant for the pieces you reach for often.',
    pieces: [bezelBand, ringBand, emeraldPendant]},
  {id: 'evenings', title: 'Evenings', mode: 'occasion', cover: decoPendant,
    note: 'A tapered drop, a cocktail ring and a filigree band with a broad face.',
    pieces: [decoPendant, latticeRing, filigreeRing]},
  {id: 'anniversaries', title: 'Anniversaries', mode: 'occasion', cover: haloRing,
    note: 'Solitaire halos and a half-eternity band for a date worth remembering.',
    pieces: [haloRing, haloPendant, ringBand]},
  {id:'engagement', title:'Engagement', mode:'occasion', cover:haloRing, note:'Discover pieces selected by My Carat for an engagement.', pieces:[]},
  {id:'wedding', title:'Wedding', mode:'occasion', cover:haloPendant, note:'Explore the house’s wedding selection, from bands to pieces for the ceremony.', pieces:[]},
  {id:'gifting', title:'Gifting', mode:'occasion', note:'Earrings, pendants and rings from the house’s gift selection.', pieces:[]},
  {id:'tennis', title:'Tennis settings', mode:'style', cover:'bezel-circle-tennis-bracelet', note:'A continuous line of stones curves around the wrist.', pieces:[]},
  {id:'studs', title:'Stud earrings', mode:'style', cover:'baguette-halo-cluster-stud-earrings', note:'Small settings that sit close to the ear, from solitaires to clusters.', pieces:[]},
  ...houseCollections,
]

// The first screen should reflect the collection image. Restrict every selection
// to actual members and leave the remaining products in catalogue order.
const heroPicks = {
  'golden-hour': ['brilliant-row-huggie-earrings',ringBand,'luminary-crown-solitaire-pendant','bezel-circle-tennis-bracelet'],
  nyx: ['blooming-petal-halo-dangler-earrings','double-crown-pear-engagement-ring',
    'cascading-teardrop-diamond-danglers','orbital-halo-cluster-pendant',
    'floral-crown-drop-earrings','emerald-row-tennis-bracelet', 'celestial-bezel-halo-solitaire-ring'],
  solitaires:[haloRing, 'marquise-blade-solitaire-ring', haloPendant, 'teardrop-halo-solitaire-earrings'],
  engagement:['double-crown-pear-engagement-ring', haloRing, 'marquise-blade-solitaire-ring'],
  all:[haloRing, 'baguette-halo-cluster-stud-earrings', emeraldPendant, 'bezel-circle-tennis-bracelet', ringBand, filigreeRing],
}

export function featuredPieces(pieces, edit) {
  const first = heroPicks[edit?.id || 'all'] || [edit.cover, ...edit.pieces.slice(0, 4)]
  const map = new Map(pieces.map(piece => [piece.id,piece]))
  const selected = []
  for (const id of first) {
    if (!map.has(id)) continue
    selected.push(map.get(id))
    map.delete(id)
  }
  return [...selected, ...map.values()]
}

export function indexCollections(products) {
  const tags = {solitaires:'style:solitaire', 'geometric-settings':'style:geometric', everyday:'occasion:everyday', evenings:'occasion:date-night', anniversaries:'occasion:anniversary', engagement:'occasion:engagement', wedding:'occasion:wedding', gifting:'occasion:gift', tennis:'style:tennis', studs:'style:stud'}
  for (const edit of discoveryEdits) {
    const tag = edit.mode === 'collection' ? 'collection:' + edit.id : tags[edit.id]
    const matches = products.filter(piece => tag ? piece.tags?.includes(tag) : edit.id === 'openwork' && /openwork|filigree|cutwork|lattice/i.test(piece.name))
    edit.pieces = [...new Set([...edit.pieces, ...matches.map(piece => piece.id)])]
  }
}

// The Golden Hour atlas starts with pendants. Its last tile is a pair of
// bands, so the gift link uses the boxed ring from the gift finder instead.
const categoryTiles = [
  ['Rings', 'rings', 2], ['Earrings', 'earrings', 1], ['Pendants', 'pendants', 0],
  ['Bracelets', 'bracelets', 3], ['Pendant sets', 'pendant-sets', 4], ['Gifts', 'gifts'],
]

export function categoryGrid(media) {
  const golden = document.documentElement.dataset.design==='golden-hour'
  const atlas = golden ? media.glowTiles : media.categories
  return `<nav class="jewel-types" aria-label="Shop by category">
    ${categoryTiles.map(([label, slug, crop], i) => `
      <a href="${slug === 'gifts' ? '#/gifts' : '#/table/' + slug}">
        <span class="category-photo">${golden && slug === 'gifts'
          ? `<img class="category-gift" src="${escapeHTML(media.keepsake)}" alt="" width="1860" height="846">`
          : `<img class="category-photo--${golden ? crop : i}" src="${escapeHTML(atlas)}" alt="" width="1536" height="1024">`}</span>
        <span>${label}</span>
      </a>`).join('')}
    </nav>`
}

export const pieceTypes = [
  {id: 'rings', title: 'Rings', cover: ringBand},
  {id: 'pendants', title: 'Pendants', cover: emeraldPendant},
  {id: 'earrings', title: 'Earrings', cover: 'baguette-halo-cluster-stud-earrings', media: 'studs'},
  {id: 'bracelets', title: 'Bracelets', cover: 'bezel-circle-tennis-bracelet', media: 'tennis'},
  {id: 'pendant-sets', title: 'Pendant sets', cover: 'bloom-solitaire-pendant-set'},
]
const modes = [['piece', 'By piece'], ['style', 'By style'], ['occasion', 'By occasion'], ['material', 'By material']]
let incomingMode

export const materialChoices = [
  {id: 'gold', title: 'Gold', note: 'Explore yellow, rose and white gold on the same filigree band.'},
  {id: 'diamonds', title: 'Diamonds', note: 'Choose a setting, then the diamond origin you would like to discuss.'},
  {id: 'silver', title: 'Silver', note: 'Bring a shape, finish or reference to the jeweller. Start a brief for a silver piece of your own.'},
  {id: 'gemstones', title: 'Gemstones', note: 'Begin with a colour you love or a stone you already own. A jeweller can help you explore a setting around it.'},
  {id: 'other', title: 'Other materials', short: 'Other', note: 'Have a particular material or combination in mind? Tell the jeweller what you would like to make.'},
  {id: 'gold-coins', title: 'Gold coins', bullion: true, note: 'Ask about a coin for a gift or your own collection. Include the weight or quantity you have in mind for a quote.'},
  {id: 'gold-bars', title: 'Gold bars', bullion: true, note: 'Discuss the weight and quantity you are looking for. A jeweller can confirm available bars, purity and a current quote.'},
]

function materialPath(id) {
  return '#/shop/material/' + id
}

const materialArt = {
  silver:'Two polished silver cuffs on ivory silk',
  gemstones:'Faceted green, blue and red stones on a jeweller’s table',
  'gold-coins':'Gold coins with a lotus motif on garnet velvet',
  'gold-bars':'Two gold bars on garnet velvet',
}

function materialPhoto(media, item, decorative = false) {
  if (decorative && item.id!=='other') {
    return `<div class="material-object"><span class="bloom-object bloom-${item.id}" aria-hidden="true"></span></div>`
  }
  const isPanel = Object.hasOwn(materialArt, item.id)
  const image = isPanel ? media.materials : item.id === 'diamonds' ? media.solitaire : media.custom
  const description = materialArt[item.id] || 'Working gold at a jeweller’s bench'
  return `<div class="material-photo material-photo--${item.id}">
    <img src="${escapeHTML(image)}" class="${isPanel ? 'material-panel' : ''}" alt="${decorative ? '' : description}" decoding="async">
  </div>`
}

function materialIndex(media) {
  return `<nav class="material-grid" aria-label="Jewellery materials">
    ${materialChoices.filter(item => item.id !== 'other').map(item => `<a href="${materialPath(item.id)}">
      ${materialPhoto(media, item, true)}
      <span>${item.title} ${icon('arrow',17)}</span>
    </a>`).join('')}
    <a class="other-material" href="${materialPath('other')}">Other materials ${icon('arrow',18)}</a>
  </nav>`
}

function materialDestinations(item) {
  const consult = `<a class="${item.bullion ? 'button' : 'text-link'}" href="${href('#/consult', {material: item.id})}">Ask a jeweller ${icon('chat',18)}</a>`
  if (item.bullion) {
    const other = item.id === 'gold-coins' ? 'gold-bars' : 'gold-coins'
    return consult + `<a class="text-link" href="${materialPath(other)}">Explore ${other.replace('-', ' ')} ${icon('arrow',18)}</a>`
  }
  const browse = ['gold','diamonds'].includes(item.id)
  return `<a class="${browse ? 'text-link' : 'button'}" href="${href('#/custom', {material: item.id})}">Start a custom design ${icon('pen',18)}</a>${consult}`
}

function goldFinishes(products, lastViewed) {
  const band = products.find(piece => piece.id === filigreeRing)
  return `<section class="metal-comparison" aria-labelledby="gold-finishes-title">
    <h2 id="gold-finishes-title">${escapeHTML(band.name)}</h2>
    <div class="metal-comparison__choices">${band.finishes.map(finish => `
      <a href="${escapeHTML(href('#/piece/' + band.id, {from: materialPath('gold'), metal: finish.id, view: 1}))}"${finish.id === lastViewed ? ' aria-current="true"' : ''}>
        <img src="${escapeHTML(finish.images[0].src)}" width="900" height="900" alt="" decoding="async">
        <span>${escapeHTML(finish.label)}</span>
        ${finish.id === lastViewed ? '<small>Last viewed</small>' : ''}
      </a>`).join('')}</div>
  </section>`
}

function diamondChoices(products, lastViewed) {
  const ring = products.find(piece => piece.id === haloRing)
  return `<section class="diamond-origin" aria-labelledby="diamond-origin-title">
    <img src="${escapeHTML(photograph(ring).src)}" alt="${escapeHTML(ring.name)} in yellow gold" width="900" height="900" decoding="async">
    <div>
      <h2 id="diamond-origin-title">${escapeHTML(ring.name)}</h2>
      <p>Open this ring with your preferred diamond origin.</p>
      <div class="diamond-origin__links">
        ${[['natural', 'Natural diamond'], ['lab', 'Lab-grown diamond']].map(([id, label]) => `<a href="${escapeHTML(href('#/piece/' + ring.id, {from: materialPath('diamonds'), origin: id}))}"${id === lastViewed ? ' aria-current="true"' : ''}>${label} ${id === lastViewed ? '<small>Last viewed</small>' : ''}</a>`).join('')}
      </div>
    </div>
  </section>`
}

function materialSection(container, {products, media, route}, item) {
  const jewellery = item.id === 'gold' || item.id === 'diamonds'
  const visual = jewellery ? '' : materialPhoto(media, item)
  container.innerHTML = `<div class="shell material-page">
    ${breadcrumbs([['Home', '#/'], ['By material', '#/shop?by=material'], [item.title]])}
    <div class="material-intro${visual ? ' material-intro--illustrated' : ''}">
      <div class="material-intro__copy">
        <h1>${item.title}</h1><p>${item.note}</p>
        ${visual ? `<div class="material-actions">${materialDestinations(item)}</div>` : ''}
      </div>
      ${visual}
    </div>
    ${item.id === 'gold' ? goldFinishes(products, route.params.get('metal')) : ''}
    ${item.id === 'diamonds' ? diamondChoices(products, route.params.get('origin')) : ''}
    ${jewellery ? `<div class="material-actions material-actions--footer">
      <a class="button" href="#/table/all?material=${item.id}">Browse ${item.id === 'gold' ? 'gold' : 'diamond'} jewellery ${icon('arrow',19)}</a>
      ${materialDestinations(item)}
    </div>` : ''}
    ${item.id === 'gold' ? `<nav class="material-bullion-links" aria-label="Explore gold">${materialChoices.filter(choice => choice.bullion).map(choice =>
      `<a href="${materialPath(choice.id)}">${materialPhoto(media, choice, true)}<span>${choice.title} ${icon('arrow',17)}</span></a>`).join('')}</nav>` : ''}
  </div>`
}

export function findDiscoveryEdit(id) {
  return discoveryEdits.find(edit => edit.id === id)
}

function pieceCount(count) {
  return count + (count === 1 ? ' piece' : ' pieces')
}

function modePath(mode) {
  return href('#/shop', {by: mode === 'piece' ? '' : mode})
}

function photograph(piece, worn = false) {
  const photos = piece.finishes[0].images
  return worn ? photos[photos.length - 1] : photos[0]
}

export function editPhoto(choice, media, cover) {
  const editorial = {'golden-hour':'phone',solitaires:'solitaire', evenings:'nyx', tennis:'tennis', studs:'studs', anniversaries:'iris', engagement:'hera', wedding:'luxme', gifting:'gift', everyday:'theia'}
  return media[choice.id] || media[editorial[choice.id]] || (cover ? photograph(cover, true).src : '')
}

function discoveryCard(choice, products, media) {
  const pieces = products.filter(piece => choice.pieces.includes(piece.id))
  if (!pieces.length) return ''
  const cover = pieces.find(piece => piece.id === choice.cover) ?? pieces[0]
  const photo = editPhoto(choice, media, cover)
  const path = '#/table/all?edit=' + choice.id
  return `<a class="discovery-card" href="${path}">
    <div><img src="${escapeHTML(photo)}" width="540" height="540" alt="" decoding="async"></div>
    <h2>${escapeHTML(choice.title)}</h2><p>${pieceCount(pieces.length)}</p>
  </a>`
}

function collectionIndex(media) {
  return `<section class="house-index" aria-labelledby="house-index-title"><h2 id="house-index-title">Our collections</h2>
    <nav aria-label="House collections">${houseCollections.map(collection => `<a href="#/shop/edit/${collection.id}">
      <div><img src="${escapeHTML(media[collection.id])}" width="400" height="490" loading="lazy" alt=""></div>
      <span>${collection.title}</span></a>`).join('')}</nav></section>`
}

function editSection(container, products, edit, media) {
  const pieces = featuredPieces(products.filter(piece => edit.pieces.includes(piece.id)), edit)
  const cover = pieces.find(piece => piece.id === edit.cover) ?? pieces[0]
  const house = edit.mode === 'collection'
  const typeLinks = pieceTypes.map(type => {
    const selection = pieces.filter(piece => piece.type === type.id)
    if (!selection.length) return ''
    const preview = photograph(selection[0])
    const link = href('#/table/' + type.id, {edit: edit.id})
    return `<a class="edit-type" href="${escapeHTML(link)}">
      <span class="edit-type__image"><img src="${escapeHTML(preview.src)}" width="180" height="180" alt=""></span>
      <span><strong>${type.title}</strong><small>${pieceCount(selection.length)}</small></span>
    </a>`
  }).join('')
  container.innerHTML = `<div class="discovery shell">
    ${breadcrumbs([['Home', '#/'], ['Collection', house ? '#/shop' : modePath(edit.mode)], [edit.title]])}
    <section class="edit-spread" aria-labelledby="edit-title">
      <div class="edit-spread__image${cover?.id === haloRing ? ' edit-spread__image--lower' : ''}"><img src="${escapeHTML(house ? media[edit.id] : photograph(cover, true).src)}" width="900" height="900" alt="" fetchpriority="high"></div>
      <div class="edit-spread__copy">
        <p class="edition-label">${house ? 'House collection' : (edit.mode === 'occasion' ? 'Occasion edit' : 'Style edit')}</p>
        <h1 id="edit-title">${escapeHTML(edit.title)}</h1><p>${escapeHTML(edit.note)}</p>
        ${house ? `<a class="editorial-link" href="${escapeHTML(href('#/table/all', {edit: edit.id}))}">Explore the collection</a>` : ''}
      </div>
    </section>
    <section class="edit-pieces" aria-labelledby="edit-pieces-title">
      <div class="edit-pieces__head"><h2 id="edit-pieces-title">Shop by piece</h2><a href="${escapeHTML(href('#/table/all', {edit: edit.id}))}">View all ${pieceCount(pieces.length)}</a></div>
      <div class="edit-pieces__links">${typeLinks}</div>
    </section>
    ${house && pieces.length ? `<section class="house-selection"><h2>From ${edit.title}</h2><div class="piece-grid">${pieces.slice(0,4).map(piece => pieceCard(piece,href('#/piece/'+piece.id,{from:href('#/table/all',{edit:edit.id})}))).join('')}</div></section>` : ''}
  </div>`
}

export function mountDiscovery(container, {route, products, media}) {
  if (route.material) {
    const item = materialChoices.find(choice => choice.id === route.material)
    if (item) materialSection(container, {products, media, route}, item)
    return
  }
  const edit = findDiscoveryEdit(route.edit)
  if (edit) {
    editSection(container, products, edit, media)
    return
  }
  const requestedMode = route.params.get('by')
  const mode = modes.some(([id]) => id === requestedMode) ? requestedMode : 'piece'
  const chosenMode = incomingMode?.path === modePath(mode) ? incomingMode : undefined
  incomingMode = undefined
  const choices = discoveryEdits.filter(item => item.mode === mode)
  const byPiece = mode === 'piece'
  container.innerHTML = `<div class="discovery shop-index shell">
    ${breadcrumbs([['Home', '#/'], ['Shop']])}
    <div class="discovery-head">
      <h1>Shop jewellery</h1>
      <a class="discovery-all" href="#/table/all">View all ${icon('arrow',18)}</a>
    </div>
    <div class="discovery-bar">
      <nav class="discovery-modes" aria-label="Ways to shop">
        ${modes.map(([id, title]) => `<a href="${modePath(id)}"${id === mode ? ' aria-current="page"' : ''}>${title}</a>`).join('')}
      </nav>
    </div>
    <div class="discovery-panels">
      ${mode === 'material' ? materialIndex(media) : byPiece ? categoryGrid(media) :
        `<nav class="discovery-edits" aria-label="Shop by ${mode}">${choices.map(choice => discoveryCard(choice, products, media)).join('')}</nav>`}
    </div>
    ${byPiece ? `<nav class="commission-types" aria-label="Other types by custom design"><span>Ask the design studio</span><a href="#/custom?type=necklaces">Necklaces</a><a href="#/custom?type=bangles">Bangles</a><a href="#/custom?type=chains">Chains</a><a href="#/custom?type=mangalsutras">Mangalsutras</a><a href="#/custom?type=children">Children’s jewellery</a><a href="#/custom?type=watches">Watches</a></nav>` : ''}
    ${byPiece?`<nav class="shop-further" aria-label="More ways to shop">
      <a href="#/table/all?wearer=men">Men’s jewellery ${icon('right',16)}</a>
      <a href="#/table/all?style=couple-band">Couple bands ${icon('right',16)}</a>
      <a href="#/finder">Find your style ${icon('right',16)}</a>
    </nav>`:''}
    ${collectionIndex(media)}
    <div class="shop-support"><h2>Looking for something special?</h2><a href="#/consult">Consult a jeweller ${icon('arrow',18)}</a><a href="#/custom">Make your own ${icon('arrow',18)}</a></div>
  </div>`
  const rail = container.querySelector('.house-index nav')
  const previousVisit = history.state?.discovery
  if (rail && previousVisit?.mode === mode) rail.scrollLeft = previousVisit.left
  container.firstElementChild.addEventListener('click', event => {
    const link = event.target.closest('a')
    if (!link || link.hash === location.hash || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    if (link.closest('.discovery-modes')) incomingMode = {path: link.hash, scroll: window.scrollY}
    history.replaceState({...history.state, discovery: {mode, left: rail?.scrollLeft ?? 0, scroll: window.scrollY, link: link.hash}}, '')
  })
  const restoreFocus = requestAnimationFrame(() => {
    const target = chosenMode ?? (previousVisit?.mode === mode ? {path: previousVisit.link, scroll: previousVisit.scroll} : undefined)
    if (target) {
      Array.from(container.querySelectorAll('a')).find(link => link.hash === target.path)?.focus({preventScroll: true})
      if (typeof target.scroll === 'number') window.scrollTo(0, target.scroll)
    }
  })
  return () => {
    cancelAnimationFrame(restoreFocus)
  }
}

export function sheet(container, title, classname, body) {
  const dialog = document.createElement('dialog')
  dialog.className = 'sheet ' + classname
  dialog.setAttribute('aria-label',title)
  dialog.innerHTML = `<div class="sheet-title"><h2>${escapeHTML(title)}</h2>
    <button type="button" data-close aria-label="Close ${escapeHTML(title.toLowerCase())}">${icon('close')}</button></div>
    <div class="panel-body">${body}</div>`
  dialog.addEventListener('click', e => {
    if(e.target.closest('[data-close],a[href^="#/"]')) dialog.close()
    else if(e.target===dialog) {
      const b=dialog.getBoundingClientRect()
      if (e.clientY<b.top || e.clientY>b.bottom || e.clientX<b.left || e.clientX>b.right) dialog.close()
    }
  })
  dialog.addEventListener('close',()=>dialog.remove(),{once:true})
  container.append(dialog)
  dialog.showModal()
  return dialog
}

export function downloadText(name, text) {
  const file=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}))
  const link=document.createElement('a')
  link.href=file
  link.download=name
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(()=>URL.revokeObjectURL(file),3000)
}
