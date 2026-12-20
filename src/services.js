import {mountAftercare} from './aftercare.js'
import {previewRequestAction,startTracking} from './requests.js'
import {contextFor, exchangeNotes, mountExchange, mountRewards} from './value.js'
import {icon, breadcrumbs, escapeHTML as esc} from './view.js'
import {mailDraft, whatsappDraft} from './contact.js'

export const serviceRoutes = [
  {path: '#/services', title: 'Boutique services', terms: 'boutique services appointment visit account profile bespoke tracker order tracking reviews help'},
  {path: '#/services/appointment', title: 'Appointments', terms: 'appointments booking boutique visit video phone call expert zoom facetime'},
  {path: '#/services/exchange', title: 'Exchange and upgrade', terms: 'exchange upgrade buyback trade valuation old gold repurpose'},
  {path: '#/services/exchange/request', title: 'Request a valuation', terms:'valuation upload photo request gold'},
  {path: '#/services/goldback', title: 'GoldBack rewards', terms: 'goldback rewards offers wallet points membership profile sign up redemption'},
  {path: '#/services/returns', title:'Returns, repairs & resizing', terms:'aftercare returns resize resizing repair fit loose damaged pickup refund cancellation'},
  {path: '#/services/guide', title: 'Jewellery guide', terms: 'jewellery guide hallmark BIS HUID IGI diamond grading report certification sizing ring fit price components'},
]

const base = '#/services'
const drafts = new Map()
const consultationKey = 'my-carat:appointment-briefs:v1'
let consultations = []
try {
  const saved = JSON.parse(sessionStorage.getItem(consultationKey) || '[]')
  if (Array.isArray(saved)) consultations = saved.filter(item => /^[a-f0-9]{20}$/.test(item?.id) && typeof item.text === 'string' && typeof item.title === 'string').slice(0,10)
} catch {}

function storeConsultations(list) {
  consultations = list.slice(0,10)
  try { sessionStorage.setItem(consultationKey, JSON.stringify(consultations)) } catch {}
}

// The route carries only a reference. Keep the brief separate from the shorter appointment notes.
export function linkConsultation(link, title, text) {
  const previous = consultations.find(item => item.text === text && item.title === title)
  const id = previous?.id || Array.from(crypto.getRandomValues(new Uint8Array(10)), byte => byte.toString(16).padStart(2,'0')).join('')
  link.href = '#/services/appointment?consult=' + id
  const remember = () => storeConsultations([{id,title,text}, ...consultations.filter(item => item.id !== id)])
  link.addEventListener('click',remember)
  link.addEventListener('auxclick',event => { if (event.button === 1) remember() })
}

const outside = ' target="_blank" rel="noopener noreferrer"'
const source = 'https://mycarat.in'
const live = (path, label) => `<a class="service-text-link" href="${source + path}"${outside}>${label} <span aria-hidden="true">↗</span></a>`
const link = (path, label) => `<a class="service-text-link" href="${path}">${label}</a>`

function trail(title) {
  return breadcrumbs(title ? [['Home', '#/'], ['Boutique services', base], [title]] : [['Home', '#/'], ['Boutique services']])
}

function directory(media) {
  const cards = [
    ['appointment', 'Meet a jeweller', 'Book a call, video chat or boutique visit.', media.consult, 'A jeweller presenting a ring'],
    ['exchange', 'Exchange a piece', 'Explore new uses for your gold and stones.', media.serviceExchange, 'A pair of gold bangles in sunlight'],
  ]
  return `<div class="shell service-page">${trail()}
    <div class="service-directory-head"><h1>Boutique services</h1><p>Plan a visit, rework an heirloom or look after a purchase.</p></div>
    <div class="service-pair">${cards.map(([id,title,desc,photo,alt]) => `<a class="service-feature" href="${base}/${id}">
      <div class="service-feature-photo"><img src="${esc(photo)}" alt="${alt}" width="600" height="450"></div>
      <div class="service-feature-title"><h2>${title}</h2>${icon("arrow", 19)}</div><p>${desc}</p></a>`).join('')}</div>
    <nav class="service-index" aria-label="Bespoke design, guides and rewards">
      <a href="#/customise-price"><img src="${esc(media.servicePrice)}" alt="" width="84" height="84" loading="lazy"><div><h2>Customise price</h2><p>Choose a budget and compare gold and diamond options.</p></div>${icon('right',19)}</a>
      <a href="#/customise-design"><img src="${esc(media.serviceDesign)}" alt="" width="84" height="84" loading="lazy"><div><h2>Customise design</h2><p>Start with a piece, a sketch or a reference.</p></div>${icon("right", 19)}</a>
      <a href="${base}/goldback"><span class="reward-thumbnail bloom-object bloom-coins" aria-hidden="true"></span><div><h2>GoldBack rewards</h2><p>Explore membership, offers and your wallet.</p></div>${icon("right", 19)}</a>
      <a href="${base}/returns"><img src="${esc(media.gift)}" alt="" width="84" height="84" loading="lazy"><div><h2>Aftercare</h2><p>Get help with a return, repair or change of size.</p></div>${icon('right',19)}</a>
      <a href="${base}/guide"><img src="${esc(media.solitaire)}" alt="" width="84" height="84" loading="lazy"><div><h2>Jewellery guide</h2><p>Look up a ring size and learn how to check a piece’s documentation.</p></div>${icon("right", 19)}</a>
    </nav>
    <section class="service-account"><h2>Your My Carat account</h2><p>Sign in on My Carat to see confirmed orders, private design updates and your profile.</p>
      <div class="service-inline">${live('/pages/orders','Track an order')}${live('/pages/bespoke-tracker','Track a bespoke request')}${live('/pages/account','Open your account')}</div>
      ${link('#/account','Your account and saved requests')}</section>
    <section class="service-footnote"><h2>About the boutique</h2><div class="service-inline">${live('/pages/our-story','Our story')}${live('/pages/trust','Trust & safety')}${link('#/journal','Jewellery guides')}${live('/pages/faqs','Frequently asked questions')}${link('#/care','Customer care')}${live('/policies/privacy-policy','Privacy')}${live('/policies/terms-of-service','Terms')}</div></section>
  </div>`
}

const guides = [
  ['Diamond reports', 'Ask for the report number and compare its origin, measurements and grading with the stone you’re considering. Use the issuer’s record to check the document.','/pages/igi-certification','My Carat’s IGI guide'],
  ['Gold hallmarks', 'Look for the six-character HUID on a hallmarked piece. In the BIS Care app, choose Verify HUID and check the result against the jewellery.','/pages/bis-hallmarking','My Carat’s hallmark guide'],
  ['What goes into the price?', 'Ask for the gold weight and purity, stone details, making charges and applicable tax. The jeweller can quote your particular setting and finish.','/pages/faqs','Pricing questions'],
  ['From inspection to delivery', 'Ask how a piece is checked before dispatch, how the shipment is insured and how tracking will reach you.','/pages/trust','Trust and quality checks'],
]
const ringSizes = [
  [5,13.5,42.4], [7,14.3,44.9], [9,15.1,47.4], [10,15.5,48.7], [11,15.9,50.0],
  [12,16.3,51.2], [13,16.7,52.5], [14,17.1,53.8], [15,17.5,55.0], [16,17.9,56.3],
  [17,18.3,57.6], [18,18.7,58.8], [19,19.1,60.1], [20,19.5,61.3], [22,20.3,63.9],
  [24,21.1,66.4], [26,21.9,68.9], [28,22.7,71.5], [30,23.5,74.0],
]

function mountGuide(container,topic) {
  container.innerHTML = `<div class="shell service-page">${trail('Jewellery guide')}
    <div class="service-directory-head"><h1>Jewellery guide</h1><p>A sizing reference for your next piece, with checks for the stone and its setting.</p></div>
    <div class="service-guide-spread"><section class="service-size">
      <h2>Find a ring size</h2>${sizingFields()}
    </section>
      <section class="service-guide-notes" aria-label="Jewellery documentation">${guides.map(([title,copy,url,action],i) => `<details${i === (topic==='gold'?1:0) ? ' open' : ''}><summary>${title}</summary><p>${copy}</p>${live(url,action)}${i === 0 ? `<a class="service-text-link" href="https://lookup.igi.org/index.php/verify-your-report"${outside}>Verify a report at IGI ↗</a>` : ''}</details>`).join('')}</section></div>
  </div>`
  const questions=container.querySelector('.service-guide-notes')
  questions.insertAdjacentHTML('beforeend',`<details><summary>Bracelets &amp; necklace lengths</summary>
    <p>Measure a bangle across the inside in millimetres. For a necklace, lay string against the neckline you have in mind and measure the length. Share the measurement when you discuss the design.</p>
    ${live('/pages/sizing-guide','Size guide')}</details>
    <a class="service-text-link" href="#/journal">Read jewellery guides ${icon('arrow',16)}</a>`)
  if(topic==='igi'||topic==='gold')questions.parentElement.prepend(questions)
  bindSizing(container)
}

function sizingFields(product=false) {
  return `<div class="sizing-instructions">
    <svg aria-hidden="true" class="sizing-sketch" viewBox="0 0 88 88" fill="none" stroke="currentColor" stroke-width="1.3">
      <circle cx="44" cy="44" r="34"/><circle cx="44" cy="44" r="30"/>
      <path class="measure-across" d="M15 44h58m-52 -5-6 5 6 5m46-10 6 5-6 5"/>
      <path class="measure-around" d="M44 4A40 40 0 1 1 24 9.36m-7 0 8 -1 -2 8"/>
    </svg>
    <p id="size-tip"></p>
  </div>
  <label for="service-size-method">Measurement
    <select id="service-size-method"><option value="1">Inside diameter of a ring</option><option value="2">Circumference of a finger</option></select>
  </label>
  <label for="service-size-value">Millimetres<select id="service-size-value"></select></label>
  <p class="service-fit-result" role="status" id="service-size-result"></p>
  <p class="size-advice">Use this as a guide. The jeweller will check the measurement against your setting.</p>
  ${product?exactFitField('ring'):''}${live('/pages/sizing-guide','Full sizing guide')}`
}

function bindSizing(container, initial = '') {
  const method = container.querySelector('#service-size-method')
  const value = container.querySelector('#service-size-value')
  const result = container.querySelector('#service-size-result')
  const sketch = container.querySelector('.sizing-sketch')
  const use = container.querySelector('[data-use-size]')
  const chosen = () => ringSizes[value.value]?.[0]
  function update() {
    const size = chosen()
    result.textContent = size ? 'Indian ring size ' + size : ''
    if (use) {
      use.textContent = size ? 'Use size ' + size : 'Choose a measurement'
      use.disabled = !size
    }
  }
  function options() {
    const old = value.value
    const across = method.value === '1'
    sketch.classList.toggle('around', !across)
    container.querySelector('#size-tip').textContent = across
      ? 'Use a ring that fits the intended finger. Measure straight across its widest point, from inner edge to inner edge.'
      : 'Wrap a strip of paper around the finger. Mark where the ends meet, then measure that length in millimetres.'
    value.innerHTML = '<option value="">Choose a measurement</option>' + ringSizes.map((size,i) => `<option value="${i}">${size[Number(method.value)].toFixed(1)} mm</option>`).join('')
    value.value = old
    update()
  }
  method.addEventListener('change', options)
  value.addEventListener('change', update)
  options()
  const current = ringSizes.findIndex(([size]) => String(size) === initial)
  if (current >= 0) {
    value.value = String(current)
    update()
  }
  return chosen
}

export function exactFitField(type){
  return `<details class="fit-input"><summary>Use my exact measurement</summary>
    <label>${type==='ring'?'Measurement in mm':'Wrist circumference in mm'}
      <input aria-label="Measured millimetres" type="number" inputmode="decimal" step="0.1" min="1" max="360" placeholder="${type==='ring'?'e.g. 16.8':'e.g. 165'}"></label>
    <p>${type==='ring'?'Use the measurement method selected above.':'For a flexible bracelet, measure around the wrist.'} The jeweller will confirm your size.</p>
    <button type="button" data-exact-fit class="button button--outline">Ask for my size</button></details>`
}

export function attachExactFit(dialog,control,type){
  const field=dialog.querySelector('.fit-input input')
  field.oninput=()=>field.setCustomValidity('')
  dialog.querySelector('[data-exact-fit]').onclick=()=>{
    const wrist=type!=='ring'
    const across=dialog.querySelector('#service-size-method')?.value==='1'
    const [low,high,method]=wrist?[60,360,'wrist circumference']:across?[8,35,'inside diameter']:[25,110,'finger circumference']
    const measured=field.valueAsNumber
    field.setCustomValidity('')
    if(!Number.isFinite(measured)||measured<low||measured>high||!field.validity.valid){
      field.setCustomValidity('Enter '+method+' between '+low+' and '+high+' mm, with up to one decimal place.')
      field.reportValidity()
      return
    }
    setFit(dialog,control,'',measured+' mm '+method)
  }
}

export function setFit(dialog,control,size,measurement){
  control.value=size
  control.dispatchEvent(new CustomEvent('change',{bubbles:true,detail:{measurement}}))
  dialog.close()
  control.focus()
}

export function chooseRingSize(container, sizeField) {
  const dialog = document.createElement('dialog')
  dialog.className = 'sheet size-sheet'
  dialog.setAttribute('aria-labelledby', 'sizing-title')
  dialog.innerHTML = `<div class="sheet-title"><h2 id="sizing-title">Find my ring size</h2>
    <button type="button" data-close aria-label="Close size guide">${icon('close')}</button></div>
    <div class="service-size">${sizingFields(true)}</div>
    <div class="size-actions"><button type="button" class="button" data-use-size></button></div>`
  container.append(dialog)
  const chosen = bindSizing(dialog, sizeField.value)
  attachExactFit(dialog,sizeField,'ring')
  const alternate=dialog.querySelector('.fit-input')
  alternate.addEventListener('toggle',()=>{dialog.querySelector('.size-actions').hidden=alternate.open})
  dialog.querySelector('#service-size-method').addEventListener('change',()=>{alternate.querySelector('input').value=''})
  dialog.querySelector('#service-size-value').addEventListener('change',()=>{alternate.open=false})
  dialog.addEventListener('click', event => {
    if (event.target === dialog || event.target.closest('[data-close]')) dialog.close()
    if (event.target.closest('[data-use-size]') && chosen()) {
      const method=dialog.querySelector('#service-size-method').value==='1'?'inside diameter':'finger circumference'
      const mm=dialog.querySelector('#service-size-value option:checked').textContent
      setFit(dialog,sizeField,String(chosen()),mm+' '+method)
    }
  })
  dialog.addEventListener('close', () => dialog.remove(), {once:true})
  dialog.showModal()
}

const appointmentModes = ['Boutique visit','Phone call','WhatsApp video','Zoom call','FaceTime','WhatsApp chat']
const exchangeOptions = ['Exchange an old piece','Reuse a stone in a new design','Ask about buying back gold']
const timeSlots = Array.from({length: 20}, (_,i) => String(11 + Math.floor(i / 2)).padStart(2,'0') + (i % 2 ? ':30' : ':00')).concat('Flexible')
const istParts = new Intl.DateTimeFormat('en-GB',{timeZone: 'Asia/Kolkata', year:'numeric', month:'2-digit', day:'2-digit', hourCycle:'h23', hour:'2-digit', minute:'2-digit'})

function nowInIndia() {
  const parts = Object.fromEntries(istParts.formatToParts(Date.now()).map(part => [part.type, part.value]))
  return {date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}`}
}

function choose(name, label, values, initial, first = '') {
  return `<label>${label}<select name="${name}" required>${first ? `<option value="">${first}</option>` : ''}${values.map(value => `<option value="${esc(value)}"${initial === value ? ' selected' : ''}>${esc(value)}</option>`).join('')}</select></label>`
}

function sourcePhoto(kind, media) {
  return kind === 'appointment'
    ? [media.consult, 'A jeweller presenting a ring']
    : [media.serviceExchange, 'Gold bangles and coins on a dish']
}

function appointmentDay(date) {
  return new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(date + 'T12:00:00Z'))
}

function reviewRows(kind, draft) {
  const rows = [['Your name', draft.name]]
  if (kind === 'appointment') {
    rows.push(['Appointment',draft.mode],['Preferred date',appointmentDay(draft.date)],['Preferred time',draft.time==='Flexible'?'Flexible, please suggest a time':draft.time + ' IST'])
    if (draft.consultation) rows.push(['Consultation brief',draft.consultation.text])
  } else {
    rows.push(['Enquiry',draft.interest],['Original jeweller',draft.jeweller],['Your piece',draft.description])
    if (draft.file) rows.push(['Reference photo',draft.file.name])
  }
  if (draft.phone) rows.push(['Phone',draft.phone])
  if (draft.email) rows.push(['Email',draft.email])
  if (draft.notes) rows.push(['Notes',draft.notes])
  return rows
}

function startForm(container, kind, media, ctx) {
  const appointment = kind === 'appointment'
  const title = appointment ? 'Meet a jeweller' : 'Exchange and upgrade'
  const copy = appointment ? 'Choose how and when you would like to meet. This is a preview. The boutique needs to confirm your appointment.' : 'Describe the piece you have and what you would like to keep, exchange or remake. A jeweller will discuss valuation after inspection.'
  const [photo,alt] = sourcePhoto(kind,media)
  const draftKey=kind+(ctx.consultationId ? ':consult:'+ctx.consultationId : ctx.piece?.id||'')
  const draft = drafts.get(draftKey) || {name:'',phone:'',email:'', mode:'Boutique visit', date:'', time:'', interest:exchangeOptions[0], jeweller:'My Carat', description:'', notes:'',file:null,consultation:ctx.consultation}
  const info=appointment?[]:exchangeNotes()
  if (!appointment) {
    draft.jeweller=info[0][1]
    if(info.some(([,v])=>v==='Reuse in a new piece'))draft.interest=exchangeOptions[1]
  }
  drafts.set(draftKey,draft)
  let review = false
  let liveObjectUrl = ''
  let downloadUrl = ''
  let photoSequence = 0
  let checkingPhoto = false

  function releaseUrls() {
    if (liveObjectUrl) URL.revokeObjectURL(liveObjectUrl)
    if (downloadUrl) URL.revokeObjectURL(downloadUrl)
    liveObjectUrl = downloadUrl = ''
  }

  function photoRow() {
    return `<div class="service-photo-field">
      <label for="service-photo">Reference photo <span>(optional)</span></label><input id="service-photo" name="reference" type="file" accept="image/jpeg,image/png,image/webp">
      <p>JPG, PNG or WebP, up to 10 MB. The photo stays in this tab.</p>
      <div class="service-photo-preview" id="service-photo-preview"></div><p role="status" id="service-photo-status"></p></div>`
  }
  function showPhoto() {
    const preview = container.querySelector('#service-photo-preview')
    if (liveObjectUrl) URL.revokeObjectURL(liveObjectUrl)
    liveObjectUrl = ''
    if (!preview || !draft.file) { if (preview) preview.replaceChildren(); return }
    liveObjectUrl = URL.createObjectURL(draft.file)
    preview.innerHTML = `<img src="${esc(liveObjectUrl)}" alt="Your exchange reference" width="88" height="80"><div><p>${esc(draft.file.name)}</p><button type="button" class="service-clear" data-remove-photo>Remove photo</button></div>`
  }
  async function upload(input) {
    const file = input.files[0]
    if (!file) return
    const sequence = ++photoSequence
    checkingPhoto = true
    const button = container.querySelector('button[type="submit"]')
    button.disabled = true
    const status = container.querySelector('#service-photo-status')
    status.textContent = 'Checking your photo…'
    let previewUrl
    try {
      if (file.size > 10 * 1024 * 1024 || !file.size) throw new Error()
      const head = new Uint8Array(await file.slice(0,12).arrayBuffer())
      const signature = String.fromCharCode(...head)
      if (!(head[0] === 255 && head[1] === 216 && head[2] === 255) && !signature.startsWith('\x89PNG\r\n\x1a\n') && !(signature.startsWith('RIFF') && signature.slice(8,12) === 'WEBP')) throw new Error()
      previewUrl = URL.createObjectURL(file)
      const image = new Image()
      image.src = previewUrl
      await image.decode()
      if (sequence !== photoSequence) return
      draft.file = file
      showPhoto()
      status.textContent = 'Photo added.'
    } catch {
      if (sequence === photoSequence) status.textContent = 'Choose a readable JPG, PNG or WebP photo up to 10 MB.' + (draft.file ? ' Your previous photo is still selected.' : '')
    } finally {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
      if (sequence === photoSequence) { checkingPhoto = false; button.disabled = false; input.value = '' }
    }
  }

  function renderForm(focus = false) {
    releaseUrls()
    review = false
    const heading = appointment ? 'Your appointment preferences' : 'About your piece'
    panel.innerHTML = `<h2 tabindex="-1">${heading}</h2><form class="service-form">
      ${ctx.consultationId && draft.consultation === undefined ? '<p class="small-print">The brief is unavailable in this tab. You can still choose a time.</p>' : ''}
      ${draft.consultation ? `<details class="exchange-recap" data-consultation>
        <summary>Consultation brief · ${esc(draft.consultation.title)}</summary>
        <dl class="service-summary"><div><dt>To discuss</dt><dd>${esc(draft.consultation.text)}</dd></div></dl>
        <button type="button" class="service-clear" data-remove-consultation>Remove from appointment</button>
      </details>` : ''}
      ${appointment ? choose('mode','How would you like to meet?',appointmentModes,draft.mode) : choose('interest','What would you like to do?',exchangeOptions,draft.interest)}
      ${appointment ? `<div class="service-field-pair"><label>Preferred date<input name="date" type="date" min="${nowInIndia().date}" value="${esc(draft.date)}" required></label>
        ${choose('time','Time in India (IST)',timeSlots,draft.time,'Choose a time')}</div>` :
        `<div class="exchange-recap"><strong>${esc(draft.jeweller)}</strong>
          <p>${esc(info.slice(1).map(([,v])=>v).join(' · '))}</p>
          <a href="${esc('#/services/exchange?'+new URLSearchParams(ctx.query))}" class="text-link">Edit estimate</a></div><label>Describe your piece<textarea name="description" maxlength="650" rows="3" required placeholder="A gold bangle and a loose stone I’d like to keep…">${esc(draft.description)}</textarea></label>${photoRow()}`}
      <label>Your name<input name="name" autocomplete="name" maxlength="90" required value="${esc(draft.name)}"></label>
      <div class="service-field-pair"><label>Phone <span>(optional)</span><input type="tel" autocomplete="tel" inputmode="tel" name="phone" minlength="7" maxlength="28" value="${esc(draft.phone)}"></label>
      <label>Email <span>(optional)</span><input type="email" autocomplete="email" name="email" maxlength="150" value="${esc(draft.email)}"></label></div>
      <label>${draft.consultation?'Additional notes':'Notes'} <span>(optional)</span><textarea name="notes" rows="2" maxlength="450" placeholder="${appointment ? 'What would you like to discuss?' : 'Weight, purity or a question for the jeweller'}">${esc(draft.notes)}</textarea></label>
      <button type="submit" class="button">${appointment ? 'Review appointment request' : 'Review exchange enquiry'}</button></form>`
    if (!appointment) showPhoto()
    if (focus) panel.querySelector('h2').focus()
  }

  function renderReview() {
    releaseUrls()
    review = true
    const label = appointment ? 'Appointment request' : 'Exchange enquiry'
    const rows = reviewRows(kind,draft)
    if(!appointment)rows.push(...info.slice(1))
    if(ctx.piece) rows.push(['Interested in',ctx.piece.name+' · '+ctx.piece.sourceId])
    const body = 'Hello My Carat,\n\n' + label + '\n\n' + rows.map(([caption,value]) => caption + ': ' + value).join('\n') +
      (appointment ? '\n\nPlease confirm availability for my preferred appointment.' : '\n\nPlease let me know the next step for a valuation.')
    downloadUrl = URL.createObjectURL(new Blob([body],{type:'text/plain;charset=utf-8'}))
    panel.innerHTML = `<h2 tabindex="-1">Review your ${appointment ? 'appointment request' : 'exchange enquiry'}</h2>
      <dl class="service-summary">${rows.map(([label,value]) => `<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>
      ${previewRequestAction(appointment?'Preview appointment':'Preview valuation')}
      <p>To contact My Carat, open a draft and send it from your app.</p>
      ${draft.file ? '<p class="service-reference-note">Attach your reference photo in your messaging app. The draft includes its filename.</p>' : ''}
      <div class="service-share"><a class="button" href="${esc(whatsappDraft(body))}"${outside}>Open WhatsApp draft</a><a class="button button--outline" href="${esc(mailDraft(label,body))}">Open email draft</a></div>
      <div class="service-inline"><button type="button" class="service-clear" data-edit>Edit details</button>
      <a class="service-text-link" href="${esc(downloadUrl)}" download="my-carat-${kind}-request.txt">Download request</a></div>`
    panel.querySelector('[data-preview-request]').onclick=()=>startTracking(appointment?'appointment':'valuation',body)
    panel.querySelector('h2').focus()
  }

  container.innerHTML = `<div class="shell service-page">${trail(appointment ? 'Appointments' : title)}
    ${ctx.markup}<div class="service-form-spread"><div class="service-intro"><h1>${title}</h1><p>${copy}</p>
      <img class="service-portrait" src="${esc(photo)}" alt="${alt}" width="520" height="420">
      ${!appointment ? live('/pages/exchange','Exchange and buyback terms') : live('/pages/contact','Indore address and hours')}</div>
      <section class="service-panel" aria-label="${appointment ? 'Appointment request' : 'Exchange enquiry'}"></section></div></div>`
  const panel = container.querySelector('.service-panel')
  panel.addEventListener('input',({target}) => {
    if (!Object.hasOwn(draft,target.name) || target.name === 'file') return
    draft[target.name] = target.value
    target.setCustomValidity('')
    if (appointment) {
      const time = panel.querySelector('[name="time"]')
      if (time) time.setCustomValidity('')
    }
  })
  panel.addEventListener('change',({target}) => { if (target.id === 'service-photo') upload(target) })
  panel.addEventListener('click',event => {
    if (event.target.closest('[data-edit]')) renderForm(true)
    if (event.target.closest('[data-remove-consultation]')) {
      storeConsultations(consultations.filter(item => item.id !== ctx.consultationId))
      draft.consultation = null
      renderForm()
      panel.querySelector('[name="mode"]').focus()
    }
    if (event.target.closest('[data-remove-photo]')) {
      ++photoSequence
      checkingPhoto = false
      panel.querySelector('[type="submit"]').disabled = false
      draft.file = null
      showPhoto()
      panel.querySelector('#service-photo-status').textContent = 'Photo removed.'
      panel.querySelector('#service-photo').focus()
    }
  })
  panel.addEventListener('submit',event => {
    event.preventDefault()
    if (review || checkingPhoto) return
    const form = event.target
    for (const [key,value] of new FormData(form)) {
      if (key !== 'reference' && Object.hasOwn(draft,key)) draft[key] = String(value).trim()
    }
    for (const [key,label] of [['name','Enter your name.'],['description','Describe the piece you would like to discuss.']]) {
      if (form.elements.namedItem(key) && !draft[key]) {form.elements.namedItem(key).setCustomValidity(label);form.reportValidity();return}
    }
    if (appointment) {
      const now = nowInIndia()
      if (draft.date < now.date || (draft.date === now.date && (draft.time==='Flexible'?'20:30':draft.time) <= now.time)) {
        form.elements.time.setCustomValidity('Choose a future date and time in India.')
        form.reportValidity()
        return
      }
    }
    renderReview()
  })
  renderForm()
  return () => { ++photoSequence; releaseUrls() }
}

export function mountServices(container,{route,media,products,bag,member}) {
  const ctx=contextFor(route,products,bag)
  switch (route.path) {
    case base + '/appointment': {
      const id = route.params.get('consult')
      if (!ctx.piece && /^[a-f0-9]{20}$/.test(id)) {
        ctx.consultationId = id
        ctx.consultation = consultations.find(item => item.id === id)
      }
      return startForm(container,'appointment',media,ctx)
    }
    case base + '/exchange': return mountExchange(container,media,ctx)
    case base + '/exchange/request': return startForm(container,'exchange',media,ctx)
    case base + '/returns': return mountAftercare(container,route,products,media)
    case base + '/guide': return mountGuide(container,route.params.get('topic'))
    case base + '/goldback': return mountRewards(container,ctx,member)
    default: container.innerHTML = directory(media)
  }
}
