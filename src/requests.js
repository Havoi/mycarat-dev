import {asset} from './catalogue.js'
import {mailDraft, whatsappDraft} from './contact.js'
import {icon, escapeHTML as esc, href, breadcrumbs, downloadText} from './view.js'

// A preview inbox. Text remains in this tab. Files are never copied to storage.
const key='my-carat:bloom:requests:v1'
const kinds = {
  design:{title:'Bespoke design',steps:['Brief ready','Design review','Crafting','Quality check','Ready for delivery']},
  consult:{title:'Consultation',steps:['Brief ready','Jeweller assigned','Consultation complete']},
  appointment:{title:'Appointment',steps:['Time requested','Appointment confirmed','Visit complete']},
  valuation:{title:'Exchange valuation',steps:['Enquiry ready','Inspection','Valuation review','Evaluation complete']},
  care:{title:'Aftercare',steps:['Request ready','Under review','Follow-up arranged']},
}
let cache
export function requests(){
  if (cache) return cache
  try{
    const raw=JSON.parse(sessionStorage.getItem(key)||'[]')
    if(Array.isArray(raw))return raw.filter(row=>row && Object.hasOwn(kinds,row.kind) &&
      /^MC-[A-Z0-9]+$/.test(row.id) && typeof row.text==='string' &&
      Number.isSafeInteger(row.created)&&Number.isInteger(row.stage)&&row.stage>=0&&row.stage<kinds[row.kind].steps.length)
  }catch{}
  return []
}

function save(list) {
  cache=list.slice(0,30)
  try{sessionStorage.setItem(key,JSON.stringify(cache))}catch{}
}

export function recordRequest(kind,text) {
  const existing=requests().find(x=>x.kind===kind&&x.text===text)
  if(existing) return existing.id
  const created=Date.now()
  const id='MC-'+created.toString(36).toUpperCase()
  save([{kind,text,created,id,stage:0},...requests()])
  return id
}

export function startTracking(kind,text) {
  location.hash=href('#/requests',{ref:recordRequest(kind,text)})
}

export function previewRequestAction(action) {
  return `<div class="preview-service">
    <button class="button" type="button" data-preview-request>${action} ${icon('arrow',17)}</button>
    <p>Preview the next steps in Account. Only the text is saved in this tab. Nothing is sent.</p>
  </div>`
}

// Only the reviewed text goes into a draft. Never attach a local photo or preview ID.
export function contactDrafts(kind,text) {
  const subject=kinds[kind].title+' enquiry'
  return `<div class="request-drafts">
    <p class="reward-note">Open a draft to contact the boutique. Attach any photos or documents in your app before you send it.</p>
    <div class="service-inline">
      <a class="text-link" href="${esc(whatsappDraft(text))}" target="_blank" rel="noopener noreferrer">Open WhatsApp draft</a>
      <a class="text-link" href="${esc(mailDraft(subject,text))}">Open email draft</a>
    </div>
  </div>`
}

const reminders={
  valuation:[
    'Keep the invoice, certificates and a clear photo ready. Confirm pickup or a boutique visit with the jeweller.',
    'Ask for the net gold weight, purity, rate and fees in writing. Confirm which stones to return, value or reuse.',
    'Compare the appraisal with your estimate. Agree on stone removal, setting charges and the final credit before melting.',
    'This preview has not issued credit or authorised any work. Confirm the valuation directly with the boutique.',
  ],
  care:[
    'Keep your invoice handy. Ask the boutique to confirm eligibility and insured pickup before sending your piece.',
    'Check the proposed work or refund, any charges and the expected date with the boutique.',
    'This preview has not booked a collection. Keep the boutique’s confirmation and pickup receipt.',
  ],
}

export function mountRequests(container,route) {
  const list=requests()
  const row=list.find(r=>r.id===route.params.get('ref'))
  const back=breadcrumbs([['Home','#/'],['Account','#/account'],['Service requests','#/requests'],...(row?[[row.id]]:[])])
  const date = time => new Date(time).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})
  if(!row) {
    container.innerHTML=`<div class="shell member-page">
      ${back}
      <div class="member-lead"><h1>Service requests</h1><p>Preview requests stay in this tab. For an existing order, <a class="text-link" href="#/account?section=orders">visit Orders</a>.</p></div>
      <div class="member-grid">
        <section class="member-section">
          <h2>In this tab</h2>
          ${list.map(r=>`<a class="request-row" href="${esc(href('#/requests',{ref:r.id}))}">
            <span>${kinds[r.kind].title}<small>${esc(date(r.created))} · ${esc(r.id)}</small></span>
            <span>${kinds[r.kind].steps[r.stage]}</span>${icon('right',16)}</a>`).join('')||'<p>Your appointments, consultations, designs, valuations and aftercare requests will appear here.</p>'}
        </section>
        <section class="member-section request-ways">
          <h2>Start a request</h2>
          <a href="#/consult">Consult a jeweller ${icon('arrow',18)}</a>
          <a href="#/customise-design">Customise a design ${icon('arrow',18)}</a>
          <a href="#/services/appointment">Book an appointment ${icon('arrow',18)}</a>
          <a href="#/services/exchange">Exchange gold ${icon('arrow',18)}</a>
          <a href="#/services/returns">Returns, repairs and resizing ${icon('arrow',18)}</a>
        </section>
      </div></div>`
    return
  }
  const {title,steps}=kinds[row.kind]
  const isReview=row.kind==='design'&&row.stage===1
  const isFinal=row.stage===steps.length-1
  const nextLabel=isReview?'Approve sample design':row.kind==='valuation'&&row.stage===2?'Accept sample valuation':'Preview next stage'
  container.innerHTML=`<div class="shell member-page">
    ${back}
    <header class="member-lead"><h1>${title}</h1><p>${esc(row.id)} · Preview saved in this tab. No request was sent.</p></header>
    <div class="member-grid service-record">
      <section class="delivery-tracker"><h2>${steps[row.stage]}</h2><p>${esc(date(row.created))} · Sample progress</p>
        <ol>${steps.map((step,index)=>`<li class="${index<=row.stage?'reached':''}" ${index===row.stage?'aria-current="step"':''}>
          <span>${index<=row.stage?icon('tick',14):''}</span><strong>${step}</strong></li>`).join('')}</ol>
        ${isReview?`<img class="review-art" width="380" height="210" src="${asset('glow-design.webp')}" alt="Gold flower ring beside its design sketch">
          <p>Example artwork for trying the approval step. Your jeweller will supply the actual rendering.</p>
          <details class="revision-box"><summary>Request a change</summary><label>What would you like to adjust?<textarea rows="3" maxlength="500"></textarea></label><button class="link-button" type="button" data-revise>Save change request</button></details>`:''}
        ${reminders[row.kind]?`<p data-request-reminder>${reminders[row.kind][row.stage]}</p>`:''}
        ${!isFinal?`<button class="button" type="button" data-next-stage>${nextLabel} ${icon('right',16)}</button>`:
          '<a class="button" href="#/requests">All requests</a>'}
      </section>
      <section class="member-section request-brief"><h2>Request details</h2>
        <p>${esc(row.text)}</p>
        ${reminders[row.kind]?contactDrafts(row.kind,row.text):''}
        <div class="brief-actions"><button type="button" class="link-button" data-download-request>Download copy</button>
        <button type="button" class="link-button" data-remove-request>Remove</button></div>
        <div class="delete-request" hidden><p>Remove this preview request from this tab?</p>
          <button class="button" data-keep-request>Keep</button>
          <button class="link-button" data-delete-request>Remove request</button></div>
      </section>
    </div>
    <a class="text-link" href="#/requests">View all requests</a></div>`
  function refresh() {
    save(list)
    mountRequests(container,route)
    const heading=container.querySelector('.delivery-tracker h2')
    heading.tabIndex=-1
    heading.focus()
  }
  const get=selector=>container.querySelector(selector)
  get('[data-next-stage]')?.addEventListener('click',()=>{
    row.stage=Math.min(row.stage+1,steps.length-1)
    refresh()
  })
  get('[data-revise]')?.addEventListener('click',()=>{
    const field=get('.revision-box textarea')
    if(!field.value.trim()){field.focus();return}
    row.text+='\n\nChange requested\n'+field.value.trim()
    row.stage=0
    refresh()
  })
  get('[data-download-request]').onclick=()=>downloadText(row.id+'.txt',row.text)
  get('[data-remove-request]').onclick=()=>{
    get('.delete-request').hidden=false
    get('[data-keep-request]').focus()
  }
  get('[data-keep-request]').onclick=()=>{
    get('.delete-request').hidden=true
    get('[data-remove-request]').focus()
  }
  get('[data-delete-request]').onclick=()=>{
    save(list.filter(r=>r.id!==row.id))
    location.hash='#/requests'
  }
}
