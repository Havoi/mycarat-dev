import {asset} from './catalogue.js'
import {quoteFor,gradeNames,grades,originName} from './pricing.js'
import {icon,money,breadcrumbs,href,sheet,escapeHTML as esc} from './view.js'
import {contextFor} from './value.js'
import {chooseRingSize} from './services.js'
import {engravingEditor,sizing,pickWrist,quoteSheet,gradePicker,choicesFor} from './personalise.js'
import {rememberPreferences,keepEstimate,storePiece,savedPieces,profile} from './preferences.js'

const pricePath='#/customise-price'
const designPath='#/customise-design'
import {budgetSuggestion,purityChoices} from './budget.js'
const selectedPhoto=finish=>finish.images.find(photo=>photo.label==='Angled view')||finish.images[0]
const gem = (name,size='')=>`<span class="bloom-object bloom-${name} ${size}" aria-hidden="true"></span>`
const titleFor = price => price?'Customise price':'Customise design'
const pathFor = price => price ? pricePath : designPath
const campaignFor = price => asset(price?'bloom-price.webp':'bloom-design.webp')

export function invitations() {
  return `<section class="make-pair shell" aria-label="Customise your jewellery">
    ${[true,false].map(price=>`<a class="make-invitation" href="${pathFor(price)}">
      <div><h2>Customise <em>${price?'price':'design'}</em></h2>
      <p>${price?'Find a combination that fits your budget.':'Make a piece feel like yours.'}</p>${icon('arrow',23)}</div>
      <img loading="lazy" width="1122" height="1402" src="${campaignFor(price)}" alt="">
    </a>`).join('')}
  </section>`
}

export function productInvitations() {
  return `<nav class="make-choices" aria-label="Customisation">
    ${[true,false].map(price=>`<a href="${pathFor(price)}" data-product-action="${pathFor(price).slice(2)}">
      <span>Customise <strong>${price?'price':'design'}</strong></span>${gem(price?'metal':'purse')}
      ${icon('arrow',17)}
    </a>`).join('')}
  </nav>`
}

function startingPath(path,product,saved) {
  const defaults = saved || profile()
  const finish = product.finishes.find(f=>f.id===defaults.metal) || product.finishes[0]
  const preferences = saved?.preferences || (product.type==='rings'&&defaults.size?{size:defaults.size}:{})
  return href(path,{piece:product.id,metal:finish.id,origin:defaults.origin,spec:rememberPreferences(preferences)})
}

function pickPiece(container,products,path) {
  const saved = savedPieces()
  const dialog = sheet(container,'Choose your piece','studio-list',`
    <label class="choose-search">${icon('search',20)}<input type="search" placeholder="Name, style or jewellery type" aria-label="Find a piece"></label>
    <div class="studio-filters" role="group" aria-label="Jewellery type">
      ${[['','All'],...(saved.length?[['saved','Saved']]:[]),['rings','Rings'],['earrings','Earrings'],['pendants','Pendants'],['bracelets','Bracelets'],['pendant-sets','Sets']].map(([value,title])=>`<button type="button" aria-pressed="${!value}" data-kind="${value}">${title}</button>`).join('')}
    </div>
    <p class="reward-note" role="status"></p><div class="studio-matches"></div>`)
  const input=dialog.querySelector('input')
  const results=dialog.querySelector('.studio-matches')
  let kind='',limit=12
  function draw() {
    const terms=input.value.toLowerCase().trim().split(/\s+/)
    const matches=products.filter(p=>(!kind|| (kind==='saved'?saved.some(s=>s.id===p.id):p.type===kind))&&terms.every(term=>[p.name,p.type,p.id,p.style,p.sourceId].join(' ').toLowerCase().includes(term)))
    dialog.querySelector('[role=status]').textContent=matches.length ? matches.length+(matches.length===1?' design':' designs') : 'No matching pieces. Try another style or remove a filter.'
    results.innerHTML=matches.slice(0,limit).map(p=>{
      const savedPiece = saved.find(s=>s.id===p.id)
      const finish = p.finishes.find(f=>f.id===savedPiece?.metal)||p.finishes[0]
      return `<a href="${esc(startingPath(path,p,savedPiece))}"><img width="72" height="72" src="${selectedPhoto(finish).src}" loading="lazy" alt="">
        <span>${esc(p.name)}<small>${p.sameName?'Ref. '+esc(p.sourceId)+' · ':''}${money(quoteFor(p,savedPiece).total)}</small></span>${icon('right',16)}</a>`
    }).join('')+(matches.length>limit?'<button type="button" class="link-button" data-more>Show more pieces</button>':'')
    dialog.querySelectorAll('[data-kind]').forEach(button=>button.setAttribute('aria-pressed',button.dataset.kind===kind))
  }
  input.oninput=()=>{limit=12;draw()}
  dialog.querySelectorAll('[data-kind]').forEach(b=>b.onclick=()=>{kind=b.dataset.kind;limit=12;draw()})
  results.onclick=e=>{
    if(!e.target.closest('[data-more]'))return
    limit+=12
    draw()
    results.querySelectorAll('a')[limit-12]?.focus()
  }
  draw()
  input.focus()
}

function landing(container,price,products) {
  const path=pathFor(price)
  const other=pathFor(!price)
  const samples = [products[0], products.find(p=>p.id==='baguette-halo-cluster-stud-earrings'),products.find(p=>p.id==='bloom-halo-solitaire-pendant'),products.find(p=>p.id==='bezel-circle-tennis-bracelet')].filter(Boolean)
  const sample=startingPath(path,samples[0])
  const saved=savedPieces()
  container.innerHTML=`<div class="studio-landing">
    <section class="maker-hero">
      <div class="studio-intro">
        <p>${icon('shine',14)} ${price?'Your budget':'Your idea'}</p>
        <h1>Customise <em>${price?'price':'design'}</em></h1>
        <p>${price?'Try gold purities and diamond grades. See your quote change with each choice.':'Choose the finish, add a few words or bring your own sketch.'}</p>
        <button class="button" type="button" data-pick>Choose a piece ${icon('arrow',17)}</button>
        <a class="text-link" href="${price?esc(sample):'#/custom?inspiration=sketch'}">${price?'Try a sample ring':'Start with a sketch'}</a>
      </div>
      <div class="studio-image"><img width="1122" height="1402" src="${campaignFor(price)}"
        alt="${price?'A solitaire and gold spheres above an open ring setting':'A gold flower ring alongside its pencil sketch'}" fetchpriority="high"></div>
    </section>
    <section class="studio-starters shell">
      <div class="shelf-heading"><h2>Start with a piece</h2><button type="button" class="link-button" data-pick>View all ${icon('arrow',17)}</button></div>
      <div class="starter-pieces">${samples.map(p=>`<a href="${esc(startingPath(path,p,saved.find(s=>s.id===p.id)))}">
        <img src="${selectedPhoto(p.finishes[0]).src}" width="260" height="260" alt=""><span>${esc(p.name)}</span><small>${money(p.price)}</small>
      </a>`).join('')}</div>
    </section>
    <section class="studio-starts shell">
      <h2>${price?'What changes the price?':'What’s on your mind?'}</h2>
      ${(price ? [
        ['metal','Gold purity','Compare 9, 14, 18 and 22 KT gold.',sample+'&tool=metal'],
        ['diamond','Diamond origin','Try a natural or lab-grown stone.',sample+'&tool=origin'],
        ['purse','Diamond grade','Compare colour and clarity combinations.',sample+'&tool=grade']
      ] : [
        ['metal','A favourite finish','Try rose, yellow or white gold.',sample+'&tool=metal'],
        ['purse','A personal detail','Preview an inscription in three styles.',sample+'&tool=engrave'],
        ['diamond','An entirely new piece','Share a photo, sketch or description.','#/custom?inspiration=sketch']
      ]).map(([art,label,copy,url])=>`<a href="${esc(url)}">${gem(art)}<span>${label}<small>${copy}</small></span>${icon('right',18)}</a>`).join('')}
    </section>
    <a class="bouquet studio-other" href="${other}"><span>${icon('shine',18)}</span><div>${titleFor(!price)}<small>${price?'Add an engraving or request a setting.':'Compare your options within a budget.'}</small></div>${icon('arrow',20)}</a>
  </div>`
  container.querySelectorAll('[data-pick]').forEach(button=>button.onclick=()=>pickPiece(container,products,path))
}

function setBudget(container,piece,selection,initial,apply) {
  const original=quoteFor(piece,selection).total
  const dialog=sheet(container,'Set a budget','budget-panel',`
    <form><p>Keep the design and see which material choices bring your quote closer.</p>
      <label for="studio-cap">My limit</label><div class="redeem-field"><span>₹</span>
        <input id="studio-cap" type="number" inputmode="numeric" step="1" required min="1" max="99999999" value="${initial||Math.max(1000,Math.round(original*.85/1000)*1000)}">
      </div>
      <div class="budget-answer" role="status"></div>
    </form>`)
  const field=dialog.querySelector('input')
  const answer=dialog.querySelector('.budget-answer')
  let result
  function changesFor(next) {
    const previous=selection.preferences||{}
    const chosen=next.preferences||{}
    const changes=[]
    if ((previous.purity||'18 KT')!==(chosen.purity||'18 KT')) {
      changes.push(`${chosen.purity||'18 KT'} gold instead of ${previous.purity||'18 KT'}`)
    }
    if (piece.material!=='gold') {
      const stones=originName(next.origin,piece)
      const start=originName(selection.origin,piece)
      if (start!==stones) changes.push(`${stones} diamonds instead of ${start.toLowerCase()}`)
      const was=previous.manual||previous.grade||'Classic'
      const grade=chosen.manual||chosen.grade||'Classic'
      if(was!==grade) changes.push(`${grade} grade instead of ${was}`)
    }
    return changes.map(change=>`<p>${esc(change)}.</p>`).join('')
  }
  function assess() {
    const value=field.valueAsNumber
    if(!field.validity.valid) {
      result=null
      answer.textContent=field.validity.rangeOverflow?'Enter a budget up to ₹9,99,99,999.':'Enter your budget in whole rupees, starting at ₹1.'
      return
    }
    result=budgetSuggestion(piece,selection,value)
    if (original && value>=original) {
      answer.innerHTML=`<strong>Your choices fit</strong><p>${money(original)} · ${value===original?'Exactly your limit':money(value-original)+' below your limit'}.</p>
        <button type="submit" class="button">Keep these choices</button>`
    } else if(result) {
      answer.innerHTML=`<strong>${money(result.amount)}</strong>${changesFor(result.next)}
        <p>${money(original-result.amount)} less than your current choice.</p>
        <button type="submit" class="button">Try this combination ${icon('arrow',18)}</button>`
    } else {
      answer.innerHTML=`<p>This setting needs a higher budget. Explore pieces closer to your limit or ask a jeweller to adapt it.</p>
        <a class="button" href="${esc(href('#/table/'+piece.type,{budget:value}))}">See other pieces</a>
        <a class="text-link" href="${esc(href('#/custom',{piece:piece.id,metal:selection.metal,origin:selection.origin,spec:rememberPreferences(selection.preferences)}))}">Ask for a design change</a>`
    }
  }
  field.oninput=assess
  dialog.querySelector('form').onsubmit=event=>{
    event.preventDefault()
    if (!result) return
    const cap=field.valueAsNumber
    dialog.close()
    apply(original<=cap ? selection : result.next,cap)
  }
  assess()
}

function editorMarkup({price,product,tools,link,editing}) {
  const title=titleFor(price)
  return `<div class="shell maker">
    <div class="maker-heading">
      <a href="${esc(link)}" aria-label="Back to the original piece">${icon('left',20)}</a>
      <h1>${title}</h1>${editing?'<span>In bag</span>':'<button type="button" class="link-button" data-pick>Change piece</button>'}
    </div>
    <div class="maker-layout">
      <div class="maker-left">
        <div class="make-stage">
          <img data-preview-piece src="${selectedPhoto(product.finishes[0]).src}" width="480" height="480" alt="">
          <button type="button" class="stage-save" data-save-piece aria-label="Save this design">${icon('heart',21)}</button>
          ${price?'<button type="button" class="stage-reset" data-top-budget>Set budget</button>':'<button type="button" class="stage-reset" data-reset>Reset</button>'}
        </div>
        <h2>${esc(product.name)}</h2>
        <p class="make-selected"></p>
      </div>
      <div class="maker-right">
        <div class="maker-tools" role="group" aria-label="Customisation options">
          ${tools.map(([id,art,name])=>`<button type="button" data-tool="${id}" aria-controls="maker-options">${gem(art)}<span>${name}</span></button>`).join('')}
        </div>
        <section id="maker-options" aria-label="Choose options"></section>
        <section class="maker-total" aria-label="Quote">
          <div><span>Estimated total</span><strong data-figure role="status"></strong></div>
          <p data-difference></p>
          <div class="maker-support">
            <button type="button" class="link-button" data-quote>Price breakdown</button>
            <button type="button" class="link-button" data-limit>Set a budget</button>
          </div>
          <p class="reward-note" data-check></p>
          ${price?'<button type="button" class="link-button" data-reset>Reset to starting price</button>':''}
        </section>
        <div class="maker-actions">
          <button type="button" class="button button--outline" data-keep>Save quote</button>
          <a class="button" data-use href="${esc(link)}"><span data-use-copy>Apply</span> <strong data-use-total></strong> ${icon('arrow',16)}</a>
        </div>
        <nav class="maker-links" aria-label="More ways to customise">
          <a data-switch href="${pathFor(!price)}">${titleFor(!price)} ${icon('arrow',17)}</a>
          <a data-bespoke href="#/custom">Request a new setting ${icon('arrow',17)}</a>
        </nav>
      </div>
    </div></div>`
}

function workshop(container,{price,products,route,ctx,notify,updateSavedCount}) {
  const product = ctx.piece
  const diamond = product.material!=='gold'
  const hasFit = ['rings','bracelets'].includes(product.type)
  const editing = ctx.query.edit==='bag'
  const tools = [['metal','metal',price?'Gold purity':'Gold colour']]
  if(price && diamond) tools.push(['origin','diamond','Origin'],['grade','purse','Grade'])
  if(!price) tools.push(['engrave','purse','Engraving'],['detail','diamond',hasFit?'Size & detail':'Details'])
  const path=pathFor(price)
  const requested=route.params.get('tool')
  let active=tools.some(([id])=>id===requested)?requested:'metal'
  let selection={...ctx.selected,preferences:{...ctx.selected.preferences}}
  const savedState=history.state?.maker
  const resume=savedState?.path===path&&savedState?.piece===product.id
  let budget=resume ? savedState.budget : 0
  const start=resume?contextFor({params:new URLSearchParams(savedState.original)},products,0):ctx
  const initial=quoteFor(product,start.selected)
  container.innerHTML=editorMarkup({price,product,tools,link:start.path,editing})
  const get=sel=>container.querySelector(sel)
  const buttons=sel=>[...container.querySelectorAll(sel)]
  const options=get('#maker-options')
  const image=get('[data-preview-piece]')
  const query=()=>({...ctx.query,metal:selection.metal,origin:selection.origin,spec:rememberPreferences(selection.preferences)})
  const current=()=>quoteFor(product,selection)
  const entered = location.hash
  const press=(value,expected)=>String((value||'')===expected)
  const preview=(changes={},prefs={})=>quoteFor(product,{...selection,...changes,preferences:{...selection.preferences,...prefs}})
  const fitChoice=()=>get('#ring-size')
  const photo=()=>selectedPhoto(product.finishes.find(f=>f.id===selection.metal)||product.finishes[0])
  const animate=(node,frames)=>{
    if (node.animate&&matchMedia('(prefers-reduced-motion:no-preference)').matches)
      node.animate(frames,{duration:330,easing:'cubic-bezier(.2,.8,.2,1)'})
  }
  function refresh(motion=true) {
    const q=current()
    const prefs=selection.preferences
    const source=photo().src
    const saved=savedPieces(product)[0]
    get('[data-save-piece]').setAttribute('aria-pressed',String(Boolean(saved && choicesFor(product,saved)===choicesFor(product,selection))))
    image.alt=product.name+' in '+product.finishes.find(f=>f.id===selection.metal).label
    if(image.getAttribute('src')!==source) {
      image.src=source
      if(motion) animate(image,[{opacity:.38,transform:'scale(.955)'},{opacity:1,transform:'none'}])
    }
    get('.make-selected').textContent=[product.finishes.find(f=>f.id===selection.metal).label,prefs.purity||'18 KT',diamond?originName(selection.origin,product):'',diamond?prefs.manual||prefs.grade||'Classic':'',prefs.size?'Size '+prefs.size:''].filter(Boolean).join(' · ')
    const figure=get('[data-figure]')
    const update=figure.textContent!==money(q.total)
    figure.textContent=money(q.total)
    if(motion&&update) animate(figure,[{opacity:.45,transform:'translateY(4px)'},{opacity:1,transform:'none'}])
    const difference=initial.total && q.total ? q.total-initial.total : 0
    get('[data-difference]').textContent= !q.total?'A jeweller will confirm this combination.':
      budget===q.total?'Exactly your '+money(budget)+' budget':
      budget?money(Math.abs(budget-q.total))+(q.total>budget?' over':' below')+' your '+money(budget)+' budget':
      difference ? money(Math.abs(difference))+(difference>0?' above ':' below ')+'your starting price of '+money(initial.total) :
      initial.total?'Your starting price':'Estimate for this combination'
    get('[data-use-copy]').textContent=q.total?'Apply':'Use choices'
    get('[data-use-total]').textContent=q.total?money(q.total):''
    if (get('[data-top-budget]')) {
      get('[data-top-budget]').hidden=!q.total
      get('[data-top-budget]').textContent=budget?'Limit '+money(budget):'Set budget'
    }
    if (motion&&update) animate(get('[data-use-total]'),[{opacity:.4,transform:'translateY(4px)'},{opacity:1,transform:'none'}])
    get('[data-limit]').hidden=!q.total
    get('[data-limit]').textContent=budget?'Edit budget':'Set a budget'
    get('[data-quote]').textContent=q.total?'Price breakdown':'Request a quote'
    get('[data-check]').textContent=[q.basis==='preview'?'Sample gold rate.':'',q.review.length?'Confirm '+q.review.join(', ')+' with a jeweller.':''].filter(Boolean).join(' ')
    get('[data-keep]').textContent=q.total?'Save quote':'Save design'
    const {piece,...fields}=query()
    get('[data-use]').href=href('#/piece/'+piece,fields)
    get('[data-switch]').href=href(pathFor(!price),query())
    get('[data-bespoke]').href=href('#/custom',query())
    buttons('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',press(b.dataset.tool,active)))
    // Only the opaque spec id travels in the URL. Keep the starting point for Reset.
    if(entered.startsWith(path)) history.replaceState({...history.state,maker:{piece,path,original:start.query,budget}},'',href(path,{...query(),tool:active}))
  }
  function setPreference(key,value) {
    if(value) selection.preferences[key]=value
    else delete selection.preferences[key]
  }
  function drawOptions(focus='') {
    const prefs=selection.preferences
    const q=current()
    const from=selection.origin||'lab'
    const purity=prefs.purity||'18 KT'
    if(active==='metal') {
      options.innerHTML=`<h3>Choose your gold</h3>
        <div class="metal-balls">
          ${product.finishes.map(f=>`<button type="button" data-colour-pick="${f.id}" aria-pressed="${press(selection.metal,f.id)}"><i class="gold-ball ball-${f.id}" aria-hidden="true"></i>${f.label}</button>`).join('')}
        </div>
        ${price?`<h3>Gold purity</h3><div class="purity-grid">
          ${purityChoices.map(kt=>`<button type="button" data-purity="${kt}" aria-pressed="${press(purity,kt)}">${kt}<small>${!q.detail&&kt!=='18 KT'?'Ask':money(preview({},{purity:kt}).total)}</small></button>`).join('')}
        </div>
        <p class="reward-note">${q.detail?'Compare the same weight with different gold content. Other purities use sample rates.':'A jeweller can quote a different gold purity.'}</p>`:
        '<p class="reward-note">Choose a colour to see it on the piece. The finish stays with your design.</p>'}`
    } else if(active==='origin') {
      options.innerHTML=`<h3>Diamond origin</h3><div class="stone-options">
        ${['lab','natural'].map(origin=>`<button type="button" data-stone-origin="${origin}" aria-pressed="${press(from,origin)}">
          <span>${originName(origin,product)}<small>${origin==='lab'?'Grown in a laboratory':'Formed in the earth'}</small></span>
          <strong>${money(preview({origin}).total)}</strong></button>`).join('')}</div>
          <p class="reward-note">Both are diamonds. The estimate keeps your setting and grade.</p>`
    } else if(active==='grade') {
      options.innerHTML=`<h3>Diamond grade</h3><div class="stone-options">
        ${gradeNames.map((grade,i)=>`<button type="button" data-stone-grade="${grade}" aria-pressed="${press(prefs.manual||prefs.grade||'Classic',grade)}">
          <span>${grade}<small>${grades[from][i].join(' · ')}</small></span>
          <strong>${money(preview({},{grade}).total)}</strong></button>`).join('')}</div>
        <button type="button" class="link-button" data-manual-grade>Fine-tune colour & clarity</button>`
      get('[data-manual-grade]').onclick=()=>gradePicker(container,product,selection,()=>{drawOptions();refresh()})
    } else if(active==='engrave') {
      options.innerHTML=`<h3>Make it personal</h3>${engravingEditor(prefs)}`
      const input=get('[data-pref=engraving]')
      let script=prefs.script||'Script'
      function etch(){
        const band=get('.engraving-sample')
        band.dataset.finish=selection.metal
        band.dataset.script=script
        const value=input.value.trim()
        const text=get('textPath')
        text.textContent=value||'Yours, always'
        const label=text.closest('text')
        label.removeAttribute('textLength')
        label.removeAttribute('lengthAdjust')
        if(label.getComputedTextLength()>316) {
          label.setAttribute('textLength','316')
          label.setAttribute('lengthAdjust','spacingAndGlyphs')
        }
        get('[data-count]').textContent=input.value.length+' / 20'
        buttons('[data-letter]').forEach(b=>b.setAttribute('aria-pressed',press(b.dataset.letter,script)))
        setPreference('engraving',value)
        setPreference('script',value?script:'')
      }
      input.oninput=()=>{etch();refresh(false)}
      buttons('[data-letter]').forEach(b=>b.onclick=()=>{script=b.dataset.letter;etch();refresh(false)})
      etch()
      document.fonts.ready.then(()=>{if(input.isConnected)etch()})
    } else {
      options.innerHTML=`${sizing(product,prefs)}
        ${diamond?`<h3>Stone colour request</h3><div class="colour-gems">
          ${[['','As shown'],['Ruby red','Ruby'],['Sapphire blue','Sapphire'],['Tanzanite violet','Tanzanite'],['Emerald green','Emerald']].map(([value,label],i)=>`<button type="button" data-stone-colour="${value}" aria-pressed="${press(prefs.stone,value)}"><i class="gem-dot gem-dot-${i}"></i>${label}</button>`).join('')}
        </div>`:''}
        <p class="reward-note">The photo shows the original setting. Changes to the stone or fit need a jeweller’s confirmation.</p>`
      if(fitChoice()){
        const field=fitChoice()
        field.onchange=e=>{
          setPreference('size',field.value)
          setPreference('measurement',e.detail?.measurement)
          get('.fit-chosen').hidden=!prefs.measurement
          get('[data-measured]').textContent=prefs.measurement||''
          refresh()
        }
        get('[data-clear-fit]').onclick=()=>{field.value='';field.dispatchEvent(new Event('change'))}
        if(hasFit) get('[data-fit],[data-wrist]').onclick=()=>product.type==='rings'?chooseRingSize(container,field):pickWrist(container,field)
      }
    }
    if(focus) get(focus)?.focus({preventScroll:true})
  }

  options.onclick=event=>{
    const button=event.target.closest('button')
    if(!button) return
    const data=button.dataset
    let attr
    if (data.colourPick) {selection.metal=data.colourPick;attr='data-colour-pick'}
    else if (data.purity) {setPreference('purity',data.purity==='18 KT'?'':data.purity);attr='data-purity'}
    else if (data.stoneOrigin) {selection.origin=data.stoneOrigin;delete selection.preferences.manual;attr='data-stone-origin'}
    else if (data.stoneGrade) {setPreference('grade',data.stoneGrade==='Classic'?'':data.stoneGrade);delete selection.preferences.manual;attr='data-stone-grade'}
    else if (button.hasAttribute('data-stone-colour')) {setPreference('stone',data.stoneColour);attr='data-stone-colour'}
    else return
    drawOptions('['+attr+'="'+button.getAttribute(attr)+'"]')
    refresh()
    animate(get('['+attr+'="'+button.getAttribute(attr)+'"] i')||get('['+attr+'="'+button.getAttribute(attr)+'"]'),[{transform:'scale(.92)'},{transform:'scale(1.06)'},{transform:'none'}])
  }
  buttons('[data-tool]').forEach(button=>button.onclick=()=>{
    if(active===button.dataset.tool) return
    active=button.dataset.tool
    drawOptions()
    refresh(false)
    animate(button.querySelector('.bloom-object'),[{transform:'translateY(3px)'},{transform:'translateY(-4px) rotate(-6deg)'},{transform:'none'}])
    animate(options,[{opacity:.6,transform:'translateY(5px)'},{opacity:1,transform:'none'}])
  })
  get('[data-pick]')?.addEventListener('click',()=>pickPiece(container,products,path))
  get('[data-reset]').onclick=()=>{
    selection={...start.selected,preferences:{...start.selected.preferences}}
    budget=0
    drawOptions()
    refresh()
    notify('Starting choices restored.')
  }
  get('[data-top-budget]')?.addEventListener('click',()=>get('[data-limit]').click())
  get('[data-limit]').onclick=()=>setBudget(container,product,selection,budget,(next,cap)=>{
    selection=next
    budget=cap
    drawOptions()
    refresh()
    notify('Your quote is '+money(current().total)+'.')
  })
  get('[data-quote]').onclick=()=>quoteSheet(container,product,selection,current())
  function saveDesign() {
    const stored=storePiece(product.id,{...selection,time:Date.now()})
    updateSavedCount()
    refresh(false)
    notify(stored===false?'Saved for this visit.':'Design saved to your shortlist.')
  }
  get('[data-save-piece]').onclick=()=>{
    if(get('[data-save-piece]').getAttribute('aria-pressed')==='true') {
      storePiece(product.id,null)
      updateSavedCount()
      refresh(false)
      notify('Removed from your shortlist.')
    } else saveDesign()
  }
  get('[data-keep]').onclick=()=>{
    if(!current().total) return saveDesign()
    const ok=keepEstimate(product,selection,current().total)
    get('[data-keep]').textContent='Quote saved'
    notify(ok?'Saved in Account → Saved quotes.':'Saved for this visit.')
  }
  drawOptions()
  refresh(false)
}

export function mountAtelier(container,options) {
  const {products,route}=options
  const price=route.path===pricePath
  const ctx=contextFor(route,products,0)
  if(!ctx.piece) return landing(container,price,products)
  workshop(container,{...options,ctx,price})
}
