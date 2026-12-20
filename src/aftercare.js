import {breadcrumbs,escapeHTML as esc,href,icon} from './view.js'
import {deliveredPieces} from './commerce.js'
import {contactDrafts,previewRequestAction,startTracking} from './requests.js'

// Restore the draft when the shopper returns from a guide in the same tab.
const drafts = new Map()
const options={
  resize:{
    label:'Resizing',prompt:'Tell us how it fits',example:'My ring feels loose. I would like to try a smaller size.',
    guide:'Check your size',path:'#/services/guide',
    reminder:'Keep your invoice and current size handy. If you know the size you need, add it to your note.',
    ask:'Can you resize this piece? Please confirm the size, cost, time needed and collection options.',
  },
  repair:{
    label:'Repair',prompt:'What needs attention?',example:'The clasp on my bracelet no longer closes.',
    guide:'Read the care guide',path:'#/journal?read=care',
    reminder:'Keep your invoice and any loose parts safe. Take a close-up photo of the damage for the jeweller.',
    ask:'Please confirm the repair options, cost, time needed and pickup arrangements before starting work.',
  },
  returns:{
    label:'Return',prompt:'Why would you like to return it?',example:'I received the wrong finish. The piece is unworn and I have the packaging.',
    guide:'Check the return policy',path:'#/care?topic=returns',
    reminder:'Note the delivery date. Keep the piece unworn with its packaging, hallmark tag, invoice and certificates.',
    ask:'Please confirm return eligibility, the last date for return, insured pickup and when I can expect a refund.',
  },
}

export function mountAftercare(container,route,products,media) {
  const pieces=deliveredPieces(products)
  const orderId=route.params.get('order')
  const key=[orderId,route.params.get('topic')].join('/')
  const draft=drafts.get(key)
  const fromOrder=pieces.some(piece=>piece.id===orderId)
  let index=draft?pieces.findIndex(p=>p.id===draft.id && p.index===draft.number):pieces.findIndex(p=>p.id===orderId)
  const back=fromOrder?href('#/orders',{request:orderId}):'#/care'
  const topic=draft?.topic||route.params.get('topic')
  let option=Object.hasOwn(options,topic)?options[topic]:options.resize
  const render=()=>`<div class="shell member-page aftercare">
    ${breadcrumbs([['Home','#/'],['Customer care','#/care'],['Aftercare']])}
    <div class="member-lead"><h1>Care for your piece</h1>
      <p>Prepare a message for the jeweller. You can review it before choosing how to contact the boutique.</p></div>
    <div class="member-grid">
      <form class="member-section local-profile care-request">
        <fieldset class="care-options"><legend>What do you need?</legend>
          ${Object.entries(options).map(([id,choice])=>`<label><input type="radio" name="topic" value="${id}" ${option===choice?'checked':''}><span>${choice.label}</span></label>`).join('')}
        </fieldset>
        ${pieces.length?`<label>Which piece?
          <select data-care-piece>${pieces.map((row,i)=>`<option value="${i}"${i===index?' selected':''}>Item ${row.index+1} · ${esc(row.name)}${row.engraving?` · “${esc(row.engraving)}”`:""} · ${esc(row.details)} · ${esc(row.id)}</option>`).join('')}
          <option value="-1"${index<0?' selected':''}>Another piece</option></select></label>`:''}
        <div class="care-piece"></div>
        <label class="care-inscription" hidden><input type="checkbox" name="includeInscription"> Include the engraving in my message</label>
        <label data-care-other>Describe the piece<input maxlength="100" placeholder="Rose gold half eternity ring" autocomplete="off"></label>
        <label><span data-care-label></span><textarea name="notes" required maxlength="500" rows="3" aria-describedby="care-reminder"></textarea></label>
        <p><a class="text-link" data-care-guide></a></p>
        <button class="button" type="submit">Review request ${icon('right',18)}</button>
      </form>
      <section class="member-section care-review" hidden>
        <h2>Review request</h2>
        <div class="care-piece"></div>
        <p data-care-copy></p>
        <button type="button" data-care-edit class="link-button">Edit request</button>
        <div data-care-drafts></div>
        ${previewRequestAction('Preview aftercare')}
      </section>
      <section class="member-section care-steps">
        <img width="560" height="310" alt="" src="${esc(media.bench)}">
        <h2>What to have ready</h2>
        <p id="care-reminder"></p>
        <p>Wait for the boutique to confirm collection and any charges before sending jewellery.</p>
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
  const inscription=form.elements.includeInscription
  inscription.checked=Boolean(draft?.includeInscription)
  const review=get('.care-review')
  notes.value=draft?.notes||''
  input.value=draft?.description||''
  function remember(){
    const row=pieces[index]
    drafts.set(key,{id:row?.id,number:row?.index,topic:form.elements.topic.value,notes:notes.value,description:input.value,includeInscription:inscription.checked})
  }
  function update(){
    const next=select ? Number(select.value) : -1
    if(next!==index) inscription.checked=false
    index=next
    const piece=pieces[index]
    get(".care-inscription").hidden=!piece?.engraving
    get('[data-care-other]').hidden=!!piece
    input.required=!piece
    input.disabled=!!piece
    container.querySelectorAll('.care-piece').forEach(node=>{
      node.hidden=!piece
      node.innerHTML=piece?`<img src="${esc(piece.photo)}" alt="" width="82" height="82">
        <div><strong>${esc(piece.name)}</strong><small>${esc(piece.details)}</small>${piece.engraving?`<small>Engraved “${esc(piece.engraving)}”</small>`:""}<small>${esc(piece.id)} · Item ${piece.index+1}</small></div>`:''
    })
    option=options[form.elements.topic.value]
    get('[data-care-label]').textContent=option.prompt
    notes.placeholder=option.example
    get('#care-reminder').textContent=option.reminder
    get('[data-care-guide]').textContent=option.guide
    get('[data-care-guide]').href=option.path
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
    const mark=row?.engraving && inscription.checked?'\nEngraving · '+row.engraving:''
    const detail=row?`${row.name} · ${row.details}\n${row.id} · Item ${row.index+1}${mark}`:input.value.trim()
    const text=['Hello My Carat,','',option.label+' enquiry',detail,'',notes.value.trim(),'',option.ask].join('\n')
    get('[data-care-copy]').textContent=text
    get('[data-care-drafts]').innerHTML=contactDrafts('care',text)
    get('[data-preview-request]').onclick=()=>{drafts.delete(key);startTracking('care',text)}
    form.hidden=true
    review.hidden=false
    const heading=review.querySelector('h2')
    heading.tabIndex=-1
    heading.focus()
    review.scrollIntoView({block:'start'})
  }
  get('[data-care-edit]').onclick=()=>{
    review.hidden=true
    form.hidden=false
    notes.focus({preventScroll:true})
    form.scrollIntoView({block:'start'})
  }
  update()
}
