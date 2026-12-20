import {budgetChanges, budgetSuggestion, purityChoices, validBudget} from './budget.js'
import {hasDiamonds, quoteFor} from './pricing.js'
import {preferenceSummary} from './preferences.js'
import {validateEngraving} from './personalise.js'
import {money, escapeHTML as esc, href, icon} from './view.js'

export function productTools(gradeControl) {
  return `<div class="customise-pair" role="group" aria-label="Customise this piece">
    ${['price','design'].map(key=>`<button type="button" data-customise="${key}" aria-controls="${key}-tools" aria-expanded="false">
      <span class="tool-art" aria-hidden="true"></span>
      <span>Customise <em>${key} ${icon('down',15)}</em></span>
    </button>`).join('')}
  </div>
  <div class="tool-review" hidden>
    <button type="button" class="tool-zoom" aria-label="Enlarge selected finish" aria-haspopup="dialog">
      <img width="76" height="76" alt="" data-tool-photo>${icon('expand',13)}
    </button>
    <div class="tool-value" role="status" aria-atomic="true">
      <strong data-tool-total></strong><span data-tool-caption></span>
    </div>
    <button type="button" class="link-button" data-undo-tools aria-label="Undo changes" disabled>Undo</button>
    <button type="button" data-done-tools>Done</button>
  </div>
  ${gradeControl}
  <div id="price-tools" hidden>
    <fieldset class="purity-picker">
      <legend>Gold purity</legend>
      <div>${purityChoices.map(kt=>`<button type="button" data-kt="${kt}" aria-pressed="false"><span>${kt}</span><small></small></button>`).join('')}</div>
    </fieldset>
    <p class="purity-note"></p>
    <button type="button" class="link-button text-link" data-edit-stones hidden>Change stone choice ${icon('right',15)}</button>
    <form class="piece-budget" novalidate>
      <label for="piece-limit">Your budget</label>
      <div class="limit-entry"><span aria-hidden="true">₹</span>
        <input id="piece-limit" inputmode="numeric" enterkeyhint="go" aria-label="Your budget in rupees" autocomplete="off" placeholder="Enter amount" aria-describedby="limit-answer">
        <button type="submit">Find a match ${icon('right',15)}</button>
      </div>
      <div id="limit-answer" role="status" aria-atomic="true"></div>
      <button type="button" class="button" data-use-match hidden>Use this price</button>
      <button type="button" class="button button--outline" data-use-alternative hidden></button>
      <button type="button" class="link-button text-link" data-clear-budget hidden></button>
      <a class="text-link" data-browse-limit hidden>Explore within budget ${icon('arrow',16)}</a>
    </form>
    <a class="price-options text-link" data-product-action="customise-price" href="#/customise-price">Open full price studio ${icon('arrow',16)}</a>
  </div>`
}

function puritySelection(selection, kt) {
  const preferences={...selection.preferences}
  if (kt==='18 KT') delete preferences.purity
  else preferences.purity=kt
  return {...selection,preferences}
}

function attachBudget(root, product, getSelection, apply) {
  const form=root.querySelector('.piece-budget')
  const input=form.querySelector('input')
  const answer=form.querySelector('#limit-answer')
  const use=form.querySelector('[data-use-match]')
  const alternative=form.querySelector('[data-use-alternative]')
  const remove=form.querySelector('[data-clear-budget]')
  const submit=form.querySelector('button[type=submit]')
  const browse=form.querySelector('[data-browse-limit]')
  let limit
  let match
  let applied

  function clear() {
    limit=match=null
    answer.textContent=''
    input.removeAttribute('aria-invalid')
    use.hidden=alternative.hidden=browse.hidden=true
  }

  const balance=amount=>amount===limit?'Exactly your budget':money(limit-amount)+' under budget'
  const matchLabel=choice=>{
    const {purity='18 KT',grade='Classic'}=choice.next.preferences
    return `Use ${purity} · ${grade} · ${money(choice.amount)}`
  }

  function assess(selection) {
    if (!limit) return
    match=budgetSuggestion(product,selection,limit)
    browse.hidden=!!match
    use.hidden=!match || (!match.changes && applied===limit)
    alternative.hidden=!match?.alternative
    if (!match) {
      answer.textContent='This piece is above budget in every available combination.'
      browse.href=href('#/table/'+product.type,{budget:limit})
      return
    }
    const amount=`${money(match.amount)} · ${balance(match.amount)}`
    const changes=budgetChanges(product,selection,match.next)
    let message=match.changes
      ? `<strong>${amount}</strong>${changes.map(change=>`<span>${esc(change)}</span>`).join('')}`
      : `<strong>Your choices fit</strong><span>${amount}</span>`
    use.textContent=match.changes?'Use this price':'Keep this budget'
    if (match.alternative) {
      const {purity='18 KT',grade='Classic'}=match.alternative.next.preferences
      message+=`<strong>Or ${money(match.alternative.amount)} · ${balance(match.alternative.amount)}</strong>
        <span>Choose ${esc(grade)} grade for ${esc(purity)} gold.</span>`
      if (match.changes) use.textContent=matchLabel(match)
      alternative.textContent=matchLabel(match.alternative)
    }
    answer.innerHTML=message
  }

  input.addEventListener('input',clear)
  form.addEventListener('submit',event=>{
    event.preventDefault()
    clear()
    const raw=input.value.trim().replace(/^₹\s*/,'')
    if (!/^(?:\d+|\d{1,3}(?:,\d\d)*,\d{3}|\d{1,3}(?:,\d{3})+)$/.test(raw)) {
      answer.textContent='Enter a whole amount in rupees, like 32,000.'
    } else {
      const value=Number(raw.replaceAll(',',''))
      if (validBudget(value)) limit=value
      else answer.textContent='Enter a budget from ₹1 to ₹9,99,99,999.'
    }
    if (!limit) {
      input.setAttribute('aria-invalid','true')
      input.focus()
      return
    }
    input.value=limit.toLocaleString('en-IN')
    submit.focus({preventScroll:true})
    assess(getSelection())
    form.scrollIntoView({block:'nearest'})
  })
  function choose(choice) {
    if (!choice) return
    apply(choice.next)
    submit.focus({preventScroll:true})
  }
  use.addEventListener('click',()=>choose(match))
  alternative.addEventListener('click',()=>choose(match?.alternative))
  remove.addEventListener('click',()=>{
    const selection=getSelection()
    const preferences={...selection.preferences}
    delete preferences.budget
    apply({...selection,preferences})
    input.focus()
  })
  return {refresh(selection,available) {
    form.hidden=!available
    if (!available) return
    const saved=Number(selection.preferences.budget) || 0
    if (saved!==applied) {
      clear()
      applied=limit=saved
      input.value=saved?saved.toLocaleString('en-IN'):''
      remove.hidden=!saved
      remove.textContent=saved?'Remove '+money(saved)+' budget':''
    }
    assess(selection)
  }, reset(){clear();input.value='';applied=undefined}}
}

export function attachProductTools(container, product, {getSelection, getPhoto, apply, onToggle, inBag}) {
  const root=container.querySelector('.piece-studio')
  const field=selector=>root.querySelector(selector)
  const triggers=[...root.querySelectorAll('[data-customise]')]
  const price=field('#price-tools')
  const design=field('#design-tools')
  const grades=field('[data-grades]')
  const editStones=field('[data-edit-stones]')
  const engraving=field('.piece-preferences')
  const review=field('.tool-review')
  const undo=field('[data-undo-tools]')
  const done=field('[data-done-tools]')
  const budget=attachBudget(root,product,getSelection,apply)
  const karats=[...root.querySelectorAll('[data-kt]')]
  let active=''
  let start

  function refresh({pending,quote}) {
    if (!active) return
    const selection=getSelection()
    const {preferences,metal,origin}=selection
    const currentKT=preferences.purity||'18 KT'
    const finish=product.finishes.find(f=>f.id===metal)
    const thumb=getPhoto()
    const photo=field('[data-tool-photo]')
    if (photo.getAttribute('src')!==thumb.src) photo.src=thumb.src
    photo.alt=finish.label
    undo.disabled=!engraving.querySelector('[aria-invalid=true]') && start.selection.metal===metal && start.selection.origin===origin &&
      preferenceSummary(preferences)===preferenceSummary(start.selection.preferences)
    const total=quote?.total
    const difference=total && start.total ? total-start.total : 0
    field('[data-tool-total]').textContent=quote ? money(total) : pending ? 'Updating…' : 'Unavailable'
    field('[data-tool-caption]').textContent=difference && active==='price'
      ? money(Math.abs(difference))+(difference<0?' less':' more')
      : currentKT+' · '+finish.label
    if (active!=='price' || pending) return
    let longPrices=false
    for (const button of karats) {
      const kt=button.dataset.kt
      const estimate=quoteFor(product,puritySelection(selection,kt)).total
      if (estimate>=10000000) longPrices=true
      button.setAttribute('aria-pressed',String(kt===currentKT))
      button.querySelector('small').textContent=estimate ? money(estimate) : 'Ask'
    }
    field('.purity-picker').toggleAttribute('data-long-prices',longPrices)
    editStones.hidden=preferences.stone!=='None'
    const note=field('.purity-note')
    if (!editStones.hidden) note.textContent='Choose the gold purity you’d like. A jeweller will quote for the design without stones.'
    else if (quote?.detail) note.textContent='Each estimate covers the whole piece. A jeweller will confirm the final price.'
    else note.textContent='Choose your preferred purity. A jeweller will confirm availability and price.'
    budget.refresh(selection,!!total)
  }

  function toggle(mode, direct=false) {
    if (!validateEngraving(root)) return
    const previous=active
    if (mode===previous) mode=''
    if (!previous && mode) {
      const selected=getSelection()
      start={selection:{...selected,preferences:{...selected.preferences}},total:quoteFor(product,selected).total,
        wasOpen:engraving.open, added:inBag(), y:window.scrollY}
    }
    active=mode
    root.dataset.active=active
    triggers.forEach(b=>b.setAttribute('aria-expanded',String(b.dataset.customise===active)))
    review.hidden=!active
    price.hidden=active!=='price'
    design.hidden=active==='price'
    if (grades) grades.hidden=active==='design' || !hasDiamonds(product,getSelection().preferences)
    if (active==='design') {
      engraving.open=true
      for (const sample of design.querySelectorAll('[data-finish-sample]:not([src])')) {
        const finish=product.finishes.find(f=>f.id===sample.dataset.finishSample)
        sample.src=(finish.images.find(photo=>photo.label==='Angled view')||finish.images[0]).src
      }
    }
    if (!active) {
      engraving.open=start.wasOpen
      budget.reset()
    }
    onToggle()
    const behavior=direct || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
    if (!active) {
      const opener=triggers.find(b=>b.dataset.customise===previous)
      opener.focus({preventScroll:true})
      window.scrollTo({top:start.y,behavior})
      start=null
      return
    }
    const mobile=matchMedia('(max-width:760px)').matches
    const target=root.closest('.product-info')
    if (mobile || target.getBoundingClientRect().top<90 || target.getBoundingClientRect().top>200) {
      target.scrollIntoView({block:'start',behavior})
    }
  }

  for (const button of triggers) button.onclick=()=>toggle(button.dataset.customise)
  editStones.onclick=()=>{
    toggle('design',true)
    const choice=field('[data-stone-colour="None"]')
    choice.focus({preventScroll:true})
    choice.scrollIntoView({block:'center'})
  }
  for (const button of karats) button.onclick=()=>{
    if (button.getAttribute('aria-pressed')==='false') apply(puritySelection(getSelection(),button.dataset.kt))
  }
  done.onclick=()=>toggle('')
  undo.onclick=()=>{
    budget.reset()
    apply(start.selection,start.added)
    done.focus({preventScroll:true})
  }
  root.addEventListener('keydown',event=>{
    if (event.key==='Escape' && active && !event.defaultPrevented && !event.target.matches('input,select,textarea')) {
      event.preventDefault()
      toggle('')
    }
  })
  return {get active(){return active}, open:mode=>toggle(mode,true),refresh}
}
