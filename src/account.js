import {icon, breadcrumbs, escapeHTML as esc, href, money, sheet, downloadText} from './view.js'
import {profile,profileKey,savedPieces, readEstimates, removeEstimate, rememberPreferences, recentPieces, clearRecentPieces} from './preferences.js'
import {hasDiamonds, quoteFor, catalogueDate, originName} from './pricing.js'
import {choicesFor} from './personalise.js'
import {requests} from './requests.js'
import {linkConsultation} from './services.js'
import {orderCount, addToBag, rewardsBalance} from './commerce.js'
import {mailDraft, whatsappDraft} from './contact.js'

const toMerchant=(path,title,kind='text-link')=>`<a class="${kind}" href="https://mycarat.in/pages/${path}" target="_blank" rel="noopener noreferrer">${title} ↗</a>`
const accountTrail=title=>breadcrumbs([['Home','#/'],['Account','#/account'],[title]])
const entry=(path,title,copy,glyph)=>`<a class="member-link" href="${esc(path)}">
  ${icon(glyph,21)}<span>${esc(title)}<small>${esc(copy)}</small></span>${icon('right',17)}</a>`
const attrs=(q,from='#/quotes')=>({from,metal:q.metal,origin:q.origin,spec:rememberPreferences(q.preferences)})
const quotePath=(p,q)=>href('#/piece/'+p.id,attrs(q))
function compareQuotes(container,entries,example=false){
  const options=entries.map(({p,q})=>{
    const estimate=quoteFor(p,q)
    const diamonds=hasDiamonds(p,q.preferences)
    const grade=diamonds?q.preferences.manual||q.preferences.grade||'Classic':''
    const origin=diamonds?originName(q.origin,p):''
    const metal=p.finishes.find(f=>f.id===q.metal)
    const label=[money(estimate.total),estimate.basis==='preview'?'Preview estimate':'',grade,origin,metal.label,p.name,q.preferences.size,q.preferences.engraving].filter(Boolean).join(' · ')
    return {p,q,grade,estimate,origin,metal,label}
  })
  const pair=[0,1]
  const dialog=sheet(container,example?'Example comparison':'Compare quotes','comparison quote-compare',`
    ${example?'<p class="comparison-example">One ring, two diamond grades. These examples are separate from your saved quotes.</p>':''}
    <div class="compare-options"></div>
    <div class="compare-grid"></div>`)
  const selectors=dialog.querySelector('.compare-options')
  const grid=dialog.querySelector('.compare-grid')
  function render(){
    selectors.innerHTML=options.length<3?'':pair.map((index,side)=>`<label>${side?'Second quote':'First quote'}
      <select data-side="${side}">${options.map((item,i)=>`<option value="${i}"${i===index?' selected':i===pair[1-side]?' disabled':''}>${esc(item.label)}</option>`).join('')}</select></label>`).join('')
    const two=pair.map(i=>options[i])
    const [a,b]=two.map(r=>r.estimate.total)
    const note=a===null||b===null?'Ask the jeweller for an updated quote.':a===b?'Both estimates are the same.':money(Math.abs(a-b))+' difference'
    const rows=[
      ['Estimated total',item=>money(item.estimate.total)+(item.estimate.basis==='preview'?' · Preview, subject to confirmation':'')],
      ['Budget',item=>item.q.preferences.budget?money(item.q.preferences.budget):''],
      ['Gold colour',item=>item.metal.label],
      ['Gold purity',item=>item.q.preferences.purity || (item.estimate.detail?.kt?item.estimate.detail.kt+' KT':'As pictured')],
      ['Diamond origin',item=>item.origin],
      ['Diamond grade',item=>item.grade],
      ['Size',item=>[item.q.preferences.size,item.q.preferences.measurement].filter(Boolean).join(' · ')],
      ['Engraving',item=>[item.q.preferences.engraving,item.q.preferences.script].filter(Boolean).join(' · ')],
      ['Other requests',item=>[item.q.preferences.shape,item.q.preferences.stone].filter(Boolean).join(' · ')],
    ]
    if(two.every(t=>t.estimate.detail)){
      rows.push(['Gold weight',item=>item.estimate.detail.grams.toFixed(2)+' g'],
        ['Stones',item=>item.estimate.detail.carats?item.estimate.detail.carats+' ct':''],
        ['Gold value',item=>money(item.estimate.detail.gold)],
        ['Stones at Classic grade',item=>item.estimate.detail.stones?money(item.estimate.detail.stones):''],
        ['Making and logistics',item=>money(item.estimate.detail.making)],
        ['GST on base price',item=>money(item.estimate.detail.tax)],
        ['Grade adjustment with tax',item=>item.estimate.tier?money(item.estimate.total-item.estimate.base):''])
    }
    grid.innerHTML=`<p class="comparison-gap" role="status">${note}</p>
      <div class="compare-pair">
        ${two.map(({p,q,metal})=>`<a href="${esc(quotePath(p,q))}"><img src="${esc(metal.images[0].src)}" width="300" height="300" alt="">${esc(p.name)}</a>`).join('')}
      </div>
      <dl>${rows.map(([title,read])=>{
        const values=two.map(read)
        if (!values.some(Boolean))return ''
        return `<div><dt>${title}</dt>${values.map((v,i)=>`<dd><span class="visually-hidden">${i?'Second':'First'} quote </span>${esc(v||'—')}</dd>`).join('')}</div>`
      }).join('')}</dl>
      <p class="small-print">Estimates from ${catalogueDate}. The jeweller confirms the price of any changes, including engraving and fit.</p>
      <div class="compare-pair">${two.map(({q,p},i)=>`<a class="button button--outline" href="${esc(quotePath(p,q))}" aria-label="Edit design for the ${i?'second':'first'} quote">Edit design</a>`).join('')}</div>`
  }
  selectors.onchange=e=>{
    const side=Number(e.target.dataset.side)
    pair[side]=Number(e.target.value)
    render()
    selectors.querySelectorAll('select')[side].focus({preventScroll:true})
  }
  render()
}

function library(container,products,notify,example=false){
  const entries=readEstimates().map(q=>({q,p:products.find(p=>p.id===q.id)})).filter(({p})=>p)
  const detail=({q,p})=>{
    const finish=p.finishes.find(f=>f.id===q.metal)
    const quote=quoteFor(p,q)
    const date=new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short'}).format(q.time)
    return `<article class="saved-quote">
      <div class="quote-heading"><span>Saved ${date}</span><button class="link-button" data-discard="${q.time}" type="button">Remove</button></div>
      <a class="panel-piece" href="${esc(quotePath(p,q))}"><img src="${finish.images[0].src}" width="96" height="96" alt="">
      <div><h2>${esc(p.name)}</h2><p>${esc(choicesFor(p,q))}</p></div></a>
      <p class="quote-figure">${money(quote.total)} <a class="text-link" data-estimate="${q.time}" href="${esc(href('#/piece/'+p.id,{...attrs(q),panel:'quote'}))}">Open quote ${icon('right',15)}</a></p>
      ${quote.basis==='preview'?'<p class="small-print">Preview estimate. A jeweller needs to confirm the price.</p>':''}
      ${q.total!==quote.total?`<p class="small-print">Originally saved at ${money(q.total)}</p>`:''}
      <div class="pair-actions">
        <a class="button button--outline" href="${esc(quotePath(p,q))}">Edit design</a>
        ${quote.total===null?`<a class="button" href="${esc(href('#/consult',{piece:p.id,...attrs(q),reason:'quote'}))}">Request a quote</a>`:
          `<button type="button" class="button" data-quote-bag="${q.time}">Add to bag</button>`}
      </div>
    </article>`
  }
  container.innerHTML=`<div class="shell member-page quote-library">${accountTrail('Saved quotes')}
    <div class="member-lead"><h1>Saved quotes</h1>
      <p>${entries.length?'Estimates from '+catalogueDate+'. Your jeweller confirms current prices and custom work.':'Open a piece and choose View quote, then Save quote. Keep different designs and grades side by side here.'}</p>
    </div>
    ${entries.length>1?`<button type="button" class="button compare-quotes" aria-haspopup="dialog" data-compare-quotes>Compare quotes</button>`:'<button type="button" class="text-link comparison-preview" aria-haspopup="dialog" data-compare-example>See an example comparison '+icon('right',16)+'</button>'}
    ${entries.length ? `<div class="quote-cards">${entries.map(detail).join('')}</div>`:
    `<a class="button" href="#/table/all">Explore jewellery ${icon('arrow',18)}</a>`}
    ${entries.length?`<a href="#/bag" class="text-link">View your bag ${icon('arrow',18)}</a>`:''}</div>`
  const root=container.querySelector('.quote-library')
  function demonstrate(){
    const ring=products.find(p=>p.id==='baguette-brilliance-half-eternity-ring')
    if(!ring)return
    const pair=['Radiant','Classic'].map(grade=>({
      p:ring,q:{metal:'yellow',origin:'natural',preferences:{grade,engraving:'Always, yours',script:'Script'}}
    }))
    compareQuotes(root,pair,true)
  }
  if(example)requestAnimationFrame(()=>{if(root.isConnected)demonstrate()})
  root.onclick=async e=>{
    const button=e.target.closest('button')
    if(!button)return
    if(button.hasAttribute('data-compare-quotes'))return compareQuotes(root,entries)
    if(button.hasAttribute('data-compare-example'))return demonstrate()
    const item=entries.find(({q})=>q.time===Number(button.dataset.discard||button.dataset.quoteBag))
    if (!item)return
    if(button.hasAttribute('data-discard')){
      const confirm=sheet(root,'Remove saved quote?','confirm-quote',`<p>This removes this design and its inscription from your saved quotes. Pieces in your bag are kept.</p><button type="button" class="button" data-confirm>Remove quote</button><button type="button" class="link-button" data-close>Keep it</button>`)
      confirm.querySelector('[data-confirm]').onclick=()=>{
        confirm.close()
        removeEstimate(item.q.time)
        library(container,products,notify)
        const title=container.querySelector('h1');title.tabIndex=-1;title.focus()
        notify('Quote removed.')
      }
    } else if(button.hasAttribute('data-quote-bag')){
      button.disabled=true
      await addToBag(item.p,item.q)
      if(!button.isConnected)return
      button.outerHTML=`<a class="button" href="#/bag">View bag ${icon('arrow',16)}</a>`
      notify('Saved design added to your bag.')
    }
  }
}

const briefKey='my-carat:studio-briefs:v1'
let draftCache
export function briefs() {
  try{
    const data=draftCache||JSON.parse(sessionStorage.getItem(briefKey)||'[]')
    return Array.isArray(data)?data.filter(b=>typeof b?.text==='string'&&typeof b.title==='string'&&Number.isSafeInteger(b.id)).slice(0,20):[]
  }catch{return []}
}
export function saveBrief(title,text,{id,page,draft}={}) {
  const records=briefs()
  const previous=records.find(row=>id===undefined?row.text===text:row.id===id)
  let key=previous?.id ?? Date.now()
  if(!previous)while(records.some(row=>row.id===key))key++
  const row={id:key,title,text,page,draft,updated:Date.now()}
  storeBriefs([row,...records.filter(item=>item.id!==key)].slice(0,20))
  return key
}
function storeBriefs(list) {
  try{sessionStorage.setItem(briefKey,JSON.stringify(list));draftCache=null}catch{draftCache=list}
}
function studioTracker(container,notify) {
  const records=briefs()
  const editLink=row=>row.draft && ['consult','custom'].includes(row.page)
    ? `<a class="text-link" href="#/${row.page}?brief=${row.id}" data-edit-brief="${row.id}">Edit brief</a>`
    : `<button type="button" class="link-button" data-edit-text="${row.id}">Edit brief</button>`
  container.innerHTML=`<div class="shell member-page">
    ${accountTrail('Design requests')}
    <div class="member-lead"><h1>Design requests</h1><p>Revisit a brief from this tab or check an existing commission with My Carat.</p></div>
    <div class="member-grid">
      <section class="member-section"><h2 tabindex="-1">Your briefs</h2>
        ${records.length?`<p>Saved in this tab. Attach photos or PDFs separately when you share a brief.</p>
        ${records.map(row=>`<details class="brief" data-brief="${row.id}">
          <summary>${esc(row.title)}<small>${new Date(row.updated||row.id).toLocaleDateString('en-IN')}</small></summary>
          <a class="button button--outline" data-discuss-brief="${row.id}">${icon('calendar',18)} Discuss this brief</a>
          <div class="brief-actions">
          ${editLink(row)}
          <button type="button" class="link-button" data-keep-file="${row.id}">Download</button>
          <a class="text-link" href="${esc(whatsappDraft(row.text))}" target="_blank" rel="noopener noreferrer">WhatsApp draft</a>
          <a class="text-link" href="${esc(mailDraft(row.title,row.text))}">Email draft</a>
          <button type="button" class="link-button" data-delete-brief="${row.id}">Remove</button></div>
          <p>${esc(row.text)}</p></details>`).join('')}`:`<p>Save a brief from the review screen to see it here.</p>`}
          ${entry('#/custom','Start a new design','Use an idea, a sketch or a reference','pen')}
          ${entry('#/consult','Consult a jeweller','Discuss a design or ask for a quote','chat')}
      </section>
      <section class="member-section"><h2>With the jeweller</h2>
        <p>Once your brief is received, the jeweller reviews the design with you. Approve a rendering before the piece is made, checked and dispatched.</p>
        ${toMerchant('bespoke-tracker','Track a bespoke order','button')}
      </section>
    </div></div>`
  for(const row of records) {
    const link=container.querySelector(`[data-discuss-brief="${row.id}"]`)
    linkConsultation(link,row.title,row.text)
  }
  function showBrief(id) {
    studioTracker(container,notify)
    const details=container.querySelector(`[data-brief="${id}"]`)
    if(details)details.open=true
    const target=details?.querySelector('summary')||container.querySelector('.member-section h2')
    target.focus()
  }
  // Older briefs only have the finished text. Keep all of it editable.
  container.querySelectorAll('[data-edit-text]').forEach(button=>button.onclick=()=>{
    const row=records.find(item=>item.id===+button.dataset.editText)
    const dialog=sheet(container,'Edit brief','brief-editor',`<form class="service-form">
      <label>Brief text<textarea rows="10" required>${esc(row.text)}</textarea></label>
      <button class="button" type="submit">Update brief</button></form>`)
    const field=dialog.querySelector('textarea')
    field.focus()
    field.oninput=()=>field.setCustomValidity('')
    dialog.querySelector('form').onsubmit=event=>{
      event.preventDefault()
      if(!field.value.trim()){
        field.setCustomValidity('Enter your brief.')
        field.reportValidity()
        return
      }
      saveBrief(row.title,field.value.trim(),{id:row.id})
      dialog.close()
      showBrief(row.id)
      notify('Brief updated.')
    }
  })
  container.querySelectorAll('[data-keep-file]').forEach(b=>b.onclick=()=>{
    const item=records.find(r=>r.id===+b.dataset.keepFile)
    if(item)downloadText('my-carat-brief-'+item.id+'.txt',item.text)
  })
  container.querySelectorAll('[data-delete-brief]').forEach(b=>b.onclick=()=>{
    const index=records.findIndex(row=>row.id===+b.dataset.deleteBrief)
    const [removed]=records.splice(index,1)
    storeBriefs(records)
    studioTracker(container,notify)
    const summaries=container.querySelectorAll('.brief summary')
    const next=summaries[index]||summaries[index-1]||container.querySelector('.member-section h2')
    next.focus()
    notify('Brief removed.',()=>{
      const current=briefs()
      current.splice(index,0,removed)
      storeBriefs(current)
      showBrief(removed.id)
      notify('Brief restored.')
    })
  })
}

function accountOrders(container){
  container.innerHTML=`<div class="shell member-page">
    ${accountTrail('Orders & delivery')}
    <div class="member-lead"><h1>Orders &amp; delivery</h1><p>Track a preview order or open a saved quote request.</p></div>
    <div class="member-grid">
      <section class="member-section">
        <h2>Already ordered?</h2>
        <p>Sign in with the details used for your purchase to check its status, tracking and available certificates.</p>
        ${toMerchant('orders','View My Carat orders','button')}
        ${entry('#/orders','Orders on this device',orderCount()+' saved in this browser','bag')}
        ${entry('#/requests','Service requests','Track appointment, design and valuation previews','calendar')}
        ${entry('#/account?section=designs','Bespoke commissions','Find a design brief or track an order','pen')}
      </section>
      <section class="member-section">
        <h2>Made to order</h2>
        <ol class="how-steps">
          <li><strong>Confirm the design</strong>Review your size, stone and advance with the jeweller.</li>
          <li><strong>Making &amp; certification</strong>Your piece is made and checked before dispatch.</li>
          <li><strong>Insured delivery</strong>Look for tracking details when the order ships.</li>
        </ol>
        <a class="text-link" href="#/services/returns">Returns and repairs ${icon('arrow',16)}</a>
      </section>
    </div></div>`
}
function profilePage(container){
  const choices=profile()
  const select=(key,title,values)=>`<label>${title}<select name="${key}"><option value="">No preference</option>${values.map(([k,v])=>`<option value="${k}" ${k===choices[key]?'selected':''}>${v}</option>`).join('')}</select></label>`
  container.innerHTML=`<div class="shell member-page">${accountTrail('Your preferences')}
    <div class="member-lead"><h1>Your preferences</h1><p>Set a starting point for this visit. You can change each choice on a piece.</p></div>
    <div class="member-grid"><form class="member-section local-profile">
      <h2>Shopping in this tab</h2>
      <label>First name<input name="name" autocomplete="given-name" maxlength="45" value="${esc(choices.name)}"></label>
      ${select('metal','Gold colour',[['yellow','Yellow gold'],['white','White gold'],['rose','Rose gold']])}
      ${select('origin','Diamond origin',[['lab','Lab-grown'],['natural','Natural']])}
      ${select('size','Indian ring size',Array.from({length:30},(_,i)=>[String(i+1),i+1]))}
      <a href="#/services/guide" class="text-link">Find my size</a>
      <button type="submit" class="button">Save preferences</button>
      <button type="button" class="link-button" data-clear-profile>Clear preferences</button>
      <p role="status"></p>
    </form>
    <section class="member-section"><h2>Your My Carat profile</h2>
      <p>Manage delivery addresses, contact details, special dates and WhatsApp or email notifications in your signed-in account.</p>
      ${toMerchant('profile','Manage profile & addresses','button button--outline')}
      ${entry('#/services/goldback','Profile rewards','Check GoldBack eligibility','wallet')}
    </section></div></div>`
  const form=container.querySelector('.local-profile')
  form.onsubmit=e=>{
    e.preventDefault()
    const data=Object.fromEntries(new FormData(form))
    data.name=data.name.trim()
    const status=form.querySelector('[role=status]')
    try {
      sessionStorage.setItem(profileKey,JSON.stringify(data))
      status.textContent='Saved in this tab. Open a new piece to see your choices.'
    }catch{status.textContent='This browser could not save your preferences.'}
  }
  form.querySelector('[data-clear-profile]').onclick=()=>{
    try{sessionStorage.removeItem(profileKey)}catch{}
    profilePage(container)
    container.querySelector('.local-profile [role=status]').textContent='Preferences cleared.'
  }
}

export function mountAccount(container,{products,route,notify}) {
  if (route.path==='#/quotes')return library(container,products,notify,route.params.get('example')==='grades')
  const section=route.params.get('section')
  if(section==='designs')return studioTracker(container,notify)
  if(section==='orders')return accountOrders(container)
  if(section==='profile')return profilePage(container)
  const quoteCount=readEstimates().length, saved=savedPieces().length
  const choices=profile(), recent=recentPieces()
  container.innerHTML=`<div class="shell member-page">
    ${breadcrumbs([['Home','#/'],['Account']])}
    <div class="member-lead"><h1>${choices.name?'Welcome, '+esc(choices.name):'Your account'}</h1>
      <p>Your designs, quotes and preview orders are saved in this browser. ${toMerchant('login','Sign in to My Carat')}</p></div>
    <div class="member-grid">
      <div>
        <div class="member-card">
          <div>${icon('wallet',23)}<h2>GoldBack wallet</h2></div>
          <p><strong>${money(rewardsBalance().available)}</strong> available · Preview</p>
          <div><a class="button" href="#/wallet?from=account">Open wallet ${icon('arrow',18)}</a></div>
        </div>
        <nav class="member-links" aria-label="Your selections">
          ${entry('#/services/goldback','GoldBack membership','View your level and estimate rewards','wallet')}
          ${entry('#/quotes','Saved quotes',quoteCount?quoteCount+' estimates in this browser':'Compare grades and designs','ticket')}
          ${entry('#/shortlist','Shortlist',saved?saved+' saved in this browser':'Keep the pieces you love','heart')}
          ${entry('#/account?section=profile','Profile & preferences','Ring size, metal, addresses and updates','user')}
        </nav>
      </div>
      <nav class="member-links" aria-label="Requests and service">
        ${entry('#/account?section=orders','Orders & delivery','View orders, tracking and requests','box')}
        ${entry('#/requests','Service requests',requests().length?requests().length+' in this tab':'Track consultations, designs and valuations','chat')}
        ${entry('#/account?section=designs','Saved briefs','Your briefs and bespoke tracker','pen')}
        ${entry('#/services/exchange','Exchange a piece','Value your gold or reuse a stone','exchange')}
        ${entry('#/services/appointment','Appointments','Book a call, video chat or visit','calendar')}
        ${entry('#/care','Customer care','Delivery, returns, repairs and questions','chat')}
        ${entry('#/services/guide','Size & certification','Find your fit or verify a report','shield')}
      </nav>
    </div>
    ${recent.length?`<section class="history-row">
      <div><h2>Recently viewed</h2><button type="button" class="link-button" data-clear-history>Clear</button></div>
      <nav aria-label="Recently viewed">${recent.map(({product,finish})=>`<a href="${esc(href('#/piece/'+product.id,{metal:finish.id}))}"><img src="${finish.images[0].src}" alt="" width="120" height="120">${esc(product.name)}</a>`).join('')}</nav>
    </section>`:''}
  </div>`
  container.querySelector('[data-clear-history]')?.addEventListener('click',()=>{
    clearRecentPieces();container.querySelector('.history-row').remove()
    notify('Recently viewed pieces cleared.')
  })
}
