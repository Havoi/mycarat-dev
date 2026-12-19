import {breadcrumbs,escapeHTML as esc,href,icon} from './view.js'
import {deliveredPieces} from './commerce.js'
import {previewRequestAction,startTracking} from './requests.js'

// Restore the draft when the shopper returns from a guide in the same tab.
const drafts = new Map()
const options=[
  ['resize','Resizing','Tell us how it fits','For example, my ring feels loose. I would like to try a smaller size.','Check your size','#/services/guide'],
  ['repair','Repair','What needs attention?','For example, the clasp on my bracelet no longer closes.','Read the care guide','#/journal?read=care'],
  ['returns','Return','What would you like to return?','For example, I received the wrong finish and kept the original packaging.','Check the return policy','#/care?topic=returns'],
]

export function mountAftercare(container,route,products,media) {
  const pieces=deliveredPieces(products)
  const orderId=route.params.get('order')
  const key=[orderId,route.params.get('topic')].join('/')
  const draft=drafts.get(key)
  const fromOrder=pieces.some(piece=>piece.id===orderId)
  let index=draft?pieces.findIndex(p=>p.id===draft.id && p.index===draft.number):pieces.findIndex(p=>p.id===orderId)
  const back=fromOrder?href('#/orders',{request:orderId}):'#/care'
  const topic=draft?.topic||route.params.get('topic')
  let option=options.find(entry=>entry[0]===topic)||options[0]
  const render=()=>`<div class="shell member-page aftercare">
    ${breadcrumbs([['Home','#/'],['Customer care','#/care'],['Aftercare']])}
    <div class="member-lead"><h1>Care for your piece</h1>
      <p>Plan a repair, a change of size or a return. Your jeweller will confirm the options and any costs before collection.</p></div>
    <div class="member-grid">
      <form class="member-section local-profile care-request">
        <fieldset class="care-options"><legend>What do you need?</legend>
          ${options.map(([id,label])=>`<label><input type="radio" name="topic" value="${id}" ${option[0]===id?'checked':''}><span>${label}</span></label>`).join('')}
        </fieldset>
        ${pieces.length?`<label>Which piece?
          <select data-care-piece>${pieces.map((row,i)=>`<option value="${i}"${i===index?' selected':''}>${esc(row.name)} · ${esc(row.details)} · ${esc(row.id)} · Item ${row.index+1}</option>`).join('')}
          <option value="-1"${index<0?' selected':''}>Another piece</option></select></label>`:''}
        <div class="care-piece"></div>
        <label data-care-other>Describe the piece<input maxlength="100" placeholder="Rose gold half eternity ring" autocomplete="off"></label>
        <label><span data-care-label></span><textarea name="notes" required maxlength="500" rows="4"></textarea></label>
        <p><a class="text-link" data-care-guide></a></p>
        <button class="button" type="submit">Review request ${icon('right',18)}</button>
      </form>
      <section class="member-section care-review" hidden>
        <h2>Review request</h2>
        <div class="care-piece"></div>
        <p data-care-copy></p>
        <button type="button" data-care-edit class="link-button">Edit request</button>
        ${previewRequestAction('Preview aftercare')}
      </section>
      <section class="member-section care-steps">
        <img width="560" height="310" alt="" src="${esc(media.gift)}">
        <h2>What to have ready</h2>
        <p>Keep your invoice and certificates nearby. A clear photo of the setting, clasp or fit will help the jeweller assess the piece.</p>
        <p>For an existing order, check eligibility and collection details with the boutique before sending jewellery.</p>
        <a class="text-link" href="#/account?section=orders">Orders &amp; delivery ${icon('right',16)}</a>
      </section>
    </div>
    <a class="text-link" href="${esc(back)}">${icon('left',16)} ${fromOrder?'Back to order':'Customer care'}</a>
  </div>`
  container.innerHTML=render()
  const get=s=>container.querySelector(s)
  const form=get('.care-request')
  const select=get('[data-care-piece]')
  const input=get('[data-care-other] input')
  const notes=form.elements.notes
  const review=get('.care-review')
  notes.value=draft?.notes||''
  input.value=draft?.description||''
  function remember(){
    const row=pieces[index]
    drafts.set(key,{id:row?.id,number:row?.index,topic:option[0],notes:notes.value,description:input.value})
  }
  function update(){
    index=select ? Number(select.value) : -1
    const piece=pieces[index]
    get('[data-care-other]').hidden=!!piece
    input.required=!piece
    input.disabled=!!piece
    container.querySelectorAll('.care-piece').forEach(node=>{
      node.hidden=!piece
      node.innerHTML=piece?`<img src="${esc(piece.photo)}" alt="" width="82" height="82">
        <div><strong>${esc(piece.name)}</strong><small>${esc(piece.details)}</small><small>${esc(piece.id)} · Item ${piece.index+1}</small></div>`:''
    })
    option=options.find(entry=>entry[0]===form.elements.topic.value)||options[0]
    get('[data-care-label]').textContent=option[2]
    notes.placeholder=option[3]
    get('[data-care-guide]').textContent=option[4]
    get('[data-care-guide]').href=option[5]
  }
  form.onchange=event=>{
    // Changing a text field must leave a link being tapped intact on WebKit.
    if(event.target===select || event.target.name==='topic') update()
    remember()
  }
  form.oninput=event=>{event.target.setCustomValidity('');remember()}
  form.onsubmit=event=>{
    event.preventDefault()
    const blank=[input,notes].find(el=>el.required&&!el.value.trim())
    if(blank){blank.setCustomValidity('Please add a short description.');blank.reportValidity();return}
    const row=pieces[index]
    const detail=row?`${row.name} · ${row.details}\n${row.id} · Item ${row.index+1}`:input.value.trim()
    const text=[option[1],detail,'',notes.value.trim()].join('\n')
    get('[data-care-copy]').textContent=row?option[1]+'\n'+notes.value.trim():text
    get('[data-preview-request]').onclick=()=>{drafts.delete(key);startTracking('care',text)}
    form.hidden=true
    review.hidden=false
    const heading=review.querySelector('h2')
    heading.tabIndex=-1
    heading.focus()
    window.scrollTo(0,0)
  }
  get('[data-care-edit]').onclick=()=>{
    review.hidden=true
    form.hidden=false
    notes.focus({preventScroll:true})
    form.scrollIntoView({block:'start'})
  }
  update()
}
