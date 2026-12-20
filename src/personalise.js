import {media} from './catalogue.js'
import {catalogueDate, gradeNames, grades, originName, priceOptions, quoteFor, quoteReader} from './pricing.js'
import {preferenceSummary, rememberPreferences, keepEstimate} from './preferences.js'
import {money, escapeHTML as esc, href, icon, sheet, downloadText} from './view.js'
import {tryOn} from './try-on.js'
import {offers} from './value.js'
import {exactFitField, attachExactFit, setFit} from './services.js'

const scripts = ['Script','Serif','Modern']
const shapes = ['Round','Princess','Oval','Pear','Cushion','Emerald cut']
const stones = [['','As shown'],['Ruby red','Ruby'],['Sapphire blue','Sapphire'],['Tanzanite violet','Tanzanite'],['Emerald green','Emerald'],['None','No stones']]
const braceletSizes = ['2-2','2-4','2-6','2-8','2-10','2-12','2-14','3']
// The swatches illustrate the request. Only a change of metal has a catalogue photo.
export function chooseStone(prefs,key,value) {
  if (value) prefs[key]=value
  else delete prefs[key]
  if (key==='stone' && value==='None') delete prefs.shape
  if (key==='shape' && value && prefs.stone==='None') delete prefs.stone
}

export function stoneChoices(product,prefs) {
  if (product.material==='gold') return ''
  const cuts=priceOptions(product).shape || prefs.shape
  const gem=index=>`<i aria-hidden="true" class="facet facet-${index}"></i>`
  return `<div class="stone-requests">
    ${cuts?`<fieldset><legend>Solitaire shape</legend>
      <button type="button" class="link-button cut-reset" data-stone-shape="" aria-pressed="${!prefs.shape}">As shown</button>
      <div>${shapes.map((shape,i)=>`<button type="button" data-stone-shape="${shape}" aria-pressed="${prefs.shape===shape}">${gem(i)}${shape}</button>`).join('')}</div>
    </fieldset>`:''}
    <fieldset><legend>Stone colour</legend>
      <div>${stones.map(([value,label],i)=>`<button type="button" data-stone-colour="${value}" aria-pressed="${(prefs.stone||'')===value}">
        ${i===5?'<i class="facet facet-none" aria-hidden="true"></i>':gem(i===0?0:i+5)}${label}</button>`).join('')}</div>
    </fieldset>
    <p>The photo shows the original stones. A jeweller will confirm your request and any change in price.</p>
  </div>`
}

export function sizing(product,prefs){
  const ring=product.type==='rings'
  if (!ring && product.type!=='bracelets') return ''
  const options=ring ? Array.from({length:30},(_,i)=>String(i+1)):braceletSizes
  return `<div class="ring-size-row"><div>
    <label for="ring-size">${ring?'Indian ring':'Bracelet'} size <span>(optional)</span></label>
    <button type="button" class="link-button" ${ring?'data-fit':'data-wrist'} aria-haspopup="dialog">Find my size</button></div>
    <select id="ring-size" data-pref="size"><option value="">Ask the jeweller</option>
    ${options.map(v=>`<option${prefs.size===v?' selected':''}>${v}</option>`).join('')}</select>
    <div class="fit-chosen"${prefs.measurement?'':' hidden'}><span data-measured>${esc(prefs.measurement)}</span>
      <button type="button" class="link-button" data-clear-fit>Clear measurement</button></div></div>`
}

export function quoteHeading(product){
  const options=priceOptions(product)
  const hasStones=product.material!=='gold'
  return `${hasStones ? `<fieldset class="piece-options origin-options">
      <legend class="visually-hidden">Diamond origin</legend>
      <div class="option-row">
        ${['lab','natural'].map(o=>{
          const label=originName(o,product)
          return `<button type="button" data-origin="${o}" aria-pressed="false">
             <span>${label} ${icon('tick',14)}</span><strong id="estimate-${o}">${money(options[o]||product.price)}</strong></button>`
        }).join('')}
      </div>
    </fieldset>`:`<div class="price-line"><strong data-gold-total>${money(product.price)}</strong><span>Gold jewellery</span></div>`}
    <div class="quote-strip"><span data-quote-status role="status">Estimate · 17 Dec 2026</span>
      <button type="button" class="link-button" data-breakdown aria-haspopup="dialog">View quote ${icon('right',15)}</button>
    </div>`
}

export function gradeControl(product){
  return product.material==='gold'?'':`<button type="button" class="grade-trigger" data-grades aria-haspopup="dialog">
      ${icon('jewel',20)}<span>Diamond grade <strong data-grade-name></strong></span>${icon('right',17)}</button>`
}

export function engravingEditor(prefs){
  return `<div class="etching">
        <div class="engraving-sample" aria-hidden="true"><img src="${media.engraving}" alt="" width="1983" height="793" loading="lazy">
          <svg viewBox="0 0 400 160" focusable="false"><defs><path id="arc" d="M25 97 Q200 74 375 97"/></defs>
            <text text-anchor="middle"><textPath href="#arc" startOffset="50%">Yours, always</textPath></text></svg>
        </div>
        <label class="engrave-field">Your inscription <small data-count>0 / 20</small>
          <input data-pref="engraving" type="text" placeholder="Initials, a date or a few words" maxlength="20" autocomplete="off" value="${esc(prefs.engraving)}">
        </label>
        <div class="lettering" role="group" aria-label="Lettering">
          ${scripts.map((label,i)=>`<button type="button" data-letter="${label}" aria-pressed="false"><span aria-hidden="true">Aa</span>${label}</button>`).join('')}
        </div>
        <p>Lettering preview on a sample band. The jeweller will confirm placement, fit and cost for this piece.</p>
      </div>`
}

export function customise(product,prefs,singular) {
  const diamond=product.material!=='gold'
  return `${sizing(product,prefs)}
    <details class="piece-preferences"${(prefs.engraving||prefs.stone||prefs.shape)?' open':''}>
      <summary>${diamond?'Engraving &amp; stones':'Engraving'}</summary>
      ${engravingEditor(prefs)}
      ${stoneChoices(product,prefs)}
      <div class="piece-service-links">
        <a class="text-link" data-product-action="customise-design" href="#/customise-design">Open design studio ${icon('arrow',16)}</a>
        <a class="text-link product-custom" data-product-action="custom" href="#/custom">Design a similar ${singular} ${icon('arrow',16)}</a>
      </div>
    </details>`
}

export function serviceLinks(product){
  return `<nav class="piece-benefits" aria-label="Savings and support">
    <a href="#/services/exchange" data-product-action="services/exchange">${icon('exchange',19)}<span>Exchange gold<small>Estimate credit towards this piece</small></span>${icon('right',16)}</a>
    <a href="#/services/goldback" data-product-action="services/goldback">${icon('wallet',19)}<span>GoldBack<small>Explore rewards on your purchase</small></span>${icon('right',16)}</a>
    <button type="button" data-offers aria-haspopup="dialog">${icon('ticket',19)}<span>Offers &amp; monthly payments<small>Check a bank offer or plan your budget</small></span>${icon('right',16)}</button>
    <a href="#/care?topic=delivery">${icon('box',19)}<span>Delivery &amp; returns<small>Made to order · Insured shipping in India</small></span>${icon('right',16)}</a>
  </nav>`
}

export function pickWrist(container,control) {
  const sizes=['54','57.2','60.3','63.5','66.7','69.9','73','76.3']
  const dialog=sheet(container,'Find your bracelet size','wrist-fit',`<p>Measure across the widest inside part of a bangle that fits you. Choose the closest inside diameter to send for confirmation. For a flexible bracelet, enter your wrist measurement below.</p>
    <div class="fit-table">${sizes.map((mm,i)=>`<button type="button" data-size="${braceletSizes[i]}"><strong>${braceletSizes[i]}</strong>${mm} mm</button>`).join('')}</div>
    ${exactFitField('wrist')}<a href="#/services/guide" class="text-link">Read the fit guide</a>`)
  attachExactFit(dialog,control,'wrist')
  dialog.onclick=e=>{
    const size=e.target.closest('[data-size]')?.dataset.size
    if(!size)return
    setFit(dialog,control,size,sizes[braceletSizes.indexOf(size)]+' mm inside diameter')
  }
}

export function gradePicker(container,product,selection,change) {
  const origin=selection.origin||'lab'
  const prefs=selection.preferences
  const row=priceOptions(product)
  const data=gradeNames.map(grade=>quoteFor(product,{...selection,origin,preferences:{...prefs,grade}}).total)
  const types=grades[origin]
  const manual=origin==='lab'?['FG VS','EF VS','EF VVS','E VS1','E VVS2','E VVS1','D VVS1']:['GH VS','FG VS','FG VVS','EF VVS','H VS2','H VS1','H VVS2','F VS2']
  const dialog=sheet(container,'Choose a diamond grade','grade-picker',`
    <p class="quote-context">${originName(origin,product)} diamonds</p>
    <div class="grade-list">
    ${gradeNames.map((name,i)=>`<button type="button" data-grade="${name}" aria-pressed="${!prefs.manual && (prefs.grade||'Classic')===name}">
      <i aria-hidden="true">${icon('tick',13)}</i>
      <span>${name}<small>${types[i][0]} · ${types[i][1]}</small></span>
      <strong>${data?.[i]?money(data[i]):'Ask'}<small>${!data?.[i]?'On request':!i?'Base price':data[i]===data[0]?'Same price':(data[i]>data[0]?'+':'')+money(data[i]-data[0])}</small></strong>
    </button>`).join('')}
    </div>
    <p class="small-print">Estimates from ${catalogueDate}. The second grade applies to a solitaire when present. Tiers can cost the same for some settings.</p>
    <details class="manual-grade"${prefs.manual?' open':''}><summary>Request a specific grade</summary>
      <p>Choose a colour and clarity combination for the jeweller to quote.${product.byRequest?'':' You’ll see the Classic estimate until the jeweller confirms the price.'}</p>
      <select aria-label="Custom diamond grade"><option value="">Select grade</option>
      ${manual.map(g=>`<option${prefs.manual===g?' selected':''}>${g}</option>`).join('')}</select>
      <button class="button button--outline" data-manual type="button">Use this grade</button>
    </details><a class="text-link" href="#/journal?read=diamonds">How diamond grades work ${icon('arrow',17)}</a>`)
  dialog.addEventListener('click',e=>{
    const action=e.target.closest('[data-grade],[data-manual]')
    if(!action)return
    const field=dialog.querySelector('select')
    if (!action.dataset.grade && !field.value) {field.focus();return}
    delete prefs.grade
    delete prefs.manual
    if(action.dataset.grade) {
      if (action.dataset.grade!=='Classic') prefs.grade=action.dataset.grade
    } else {
      prefs.manual=field.value
    }
    change()
    dialog.close()
  })
}
export const choicesFor = (product,selection) => [
  product.finishes.find(f=>f.id===selection.metal)?.label,
  product.material==='gold' ? '' : originName(selection.origin,product)+' diamonds',
  product.material==='gold'||selection.preferences?.manual||selection.preferences?.grade ? '' : 'Classic grade',
  preferenceSummary(selection.preferences),
].filter(Boolean).join(' / ')

function quoteSheet(container, product, selection, active) {
  const quote=active || quoteFor(product,selection)
  const finish=product.finishes.find(f=>f.id===selection.metal)||product.finishes[0]
  const attrs={piece:product.id,metal:selection.metal,origin:selection.origin,spec:rememberPreferences(selection.preferences)}
  const choices=choicesFor(product,selection)
  if(quote.basis==='request') {
    return sheet(container,'Request a quote','quote-panel',`
      <div class="panel-piece"><img width="84" height="84" src="${finish.images[0].src}" alt=""><div><h3>${esc(product.name)}</h3><p>${esc(choices)}</p></div></div>
      <p>This selection needs an individual quote. Send your choices to the jeweller for current gold, stone, making and tax details.</p>
      <a class="button" href="${esc(href('#/consult',{...attrs,reason:'quote'}))}">Request a confirmed quote ${icon('arrow',18)}</a>`)
  }
  const lines=quote.components
  const check=quote.review.length?'Confirm '+quote.review.join(', ')+' separately.':''
  const title=product.name+' · '+money(quote.total)
  const body=`My Carat | Estimate · ${quote.date}\n${product.name} · Ref. ${product.sourceId}\n${choices}\n\n${lines.map(l=>l.name+(l.note?' ('+l.note+')':'')+'  '+money(l.amount)).join('\n')}\nEstimated total  ${money(quote.total)}\n${check}\nThe jeweller confirms the final quote. No order or price lock.\n${product.source}?variant=${finish.variantId}`
  const dialog=sheet(container,'Your quote','quote-panel',`
    <div class="panel-piece"><img width="84" height="84" src="${finish.images[0].src}" alt=""><div><h3>${esc(product.name)}</h3><p>${esc(choices)}</p></div></div>
    <div class="quote-grand"><span>Estimated total<small>${quote.date}</small></span><strong>${money(quote.total)}</strong></div>
    <dl class="quote-lines">
      ${lines.map(l=>`<div><dt>${esc(l.name)} ${l.note?`<span>${esc(l.note)}</span>`:''}</dt><dd>${money(l.amount)}</dd></div>`).join('')}
    </dl>
    ${quote.detail?`<p class="small-print">Gold reference ${money(quote.detail.rate)}/g for ${quote.detail.kt} KT. ${quote.tier?'Components show Classic pricing plus the grade adjustment.':''}</p>`:'<p class="small-print">A breakdown of gold, stones, making and tax is available by request for this piece.</p>'}
    <p class="quote-disclaimer">${esc(check)} ${quote.basis==='preview'?'This uses a sample rate for your gold purity.':'These are catalogue estimates.'} A jeweller confirms today’s rate, custom work and final price.</p>
    <a class="button" href="${esc(href('#/consult',{...attrs,reason:'quote'}))}">Request a confirmed quote ${icon('arrow',18)}</a>
    <div class="panel-tools">
      <button type="button" data-save-quote>${icon('heart',18)}Save quote</button>
      <button type="button" data-quote-download>${icon('download',18)}Download</button>
      <button type="button" data-quote-share>${icon('share',17)}Share</button>
    </div>
    <p class="quote-notice" role="status"></p>
    <label class="share-fallback" hidden>Copy this estimate<textarea readonly rows="5"></textarea></label>
    <div class="quote-related"><a class="text-link" href="#/quotes">See saved quotes</a></div>`)
  const notice=dialog.querySelector('.quote-notice')
  dialog.querySelector('[data-quote-download]').onclick=()=>{
    downloadText('My-Carat-'+product.sourceId+'-estimate.txt', body)
    notice.textContent='Your estimate is ready to save.'
  }
  dialog.querySelector('[data-save-quote]').onclick=e=>{
    const saved=keepEstimate(product,selection,quote.total)
    e.currentTarget.innerHTML=icon('heart',18)+'Saved'
    e.currentTarget.disabled=true
    notice.textContent=saved?'Quote and design saved in this browser.':'Saved for this visit only. Download a copy to keep it.'
  }
  dialog.querySelector('[data-quote-share]').onclick=async()=>{
    if(navigator.share) {
      try {await navigator.share({title,text:body});return}
      catch (err){if(err.name==='AbortError')return}
    }
    try {await navigator.clipboard.writeText(body);notice.textContent='Your quote was copied.'}
    catch {
      const fallback=dialog.querySelector('.share-fallback')
      fallback.hidden=false
      const field=fallback.querySelector('textarea')
      field.value=body
      field.focus();field.select()
    }
  }
}

export function attachDesign(container,product,getSelection,change,renderTools) {
  const field=sel=>container.querySelector(sel)
  const reader=quoteReader()
  const scriptButtons=[...container.querySelectorAll('[data-letter]')]
  const band=field('.engraving-sample')
  const sample=field('.engraving-sample textPath')
  const inscription=field('[data-pref="engraving"]')
  const status=field('[data-quote-status]')
  const trigger=field('[data-breakdown]')
  let script=getSelection().preferences.script || 'Script'
  let current
  function caption(){
    const text=inscription.value.trim()
    const prefs=getSelection().preferences
    sample.textContent=text || 'Yours, always'
    field('[data-count]').textContent=inscription.value.length+' / 20'
    band.dataset.finish=getSelection().metal
    band.dataset.script=script
    scriptButtons.forEach(b=>b.setAttribute('aria-pressed',String(script===b.dataset.letter)))
    const label=sample.closest('text')
    label.removeAttribute('textLength')
    label.removeAttribute('lengthAdjust')
    if (label.getComputedTextLength()>316){
      label.setAttribute('textLength','316')
      label.setAttribute('lengthAdjust','spacingAndGlyphs')
    }
    if (text) prefs.script=script
    else delete prefs.script
  }
  field('.piece-preferences').addEventListener('toggle',caption)
  inscription.addEventListener('input',caption)
  document.fonts.ready.then(()=>{if(band.isConnected)caption()})
  for (const button of scriptButtons) button.onclick=()=>{
    script=button.dataset.letter
    caption()
    if (inscription.value.trim()) change()
  }
  const requests=field('.stone-requests')
  const requestFields=[['[data-stone-shape]','shape'],['[data-stone-colour]','stone']]
  requests?.addEventListener('click',event=>{
    const button=event.target.closest('button')
    if (!button) return
    const prefs=getSelection().preferences
    const key=button.hasAttribute('data-stone-shape')?'shape':'stone'
    const value=button.dataset.stoneShape??button.dataset.stoneColour
    chooseStone(prefs,key,value)
    change()
  })
  function update(){
    caption()
    const selection=getSelection()
    if (requests) for (const [selector,key] of requestFields) {
      for (const button of requests.querySelectorAll(selector)) {
        const value=button.dataset.stoneShape??button.dataset.stoneColour
        button.setAttribute('aria-pressed',String((selection.preferences[key]||'')===value))
      }
    }
    field('[data-purity-name]').textContent=selection.preferences.purity || '18 KT'
    const name=field('[data-grade-name]')
    if(name)name.textContent=selection.preferences.manual || selection.preferences.grade || 'Classic'
    const diamond=product.material!=='gold'
    const origin=selection.origin||'lab'
    for (const button of container.querySelectorAll('button[data-origin]')) {
      const selected=origin===button.dataset.origin
      button.setAttribute('aria-pressed',String(selected))
      button.querySelector('strong').textContent=money(quoteFor(product,{...selection,origin:button.dataset.origin}).total)
    }
    if(diamond)field('.metal-options').dataset.origin=origin
    reader.read(product,selection,({quote,pending,error})=>{
      if (!trigger.isConnected)return
      current=quote
      renderTools({quote,pending,error})
      trigger.disabled=!!pending
      trigger.toggleAttribute('data-retry',!!error)
      // The heading and bag action must reflect the exact same selection.
      // This also covers a different purity on a piece without diamonds.
      const headline=field(diamond?'#estimate-'+origin:'[data-gold-total]')
      headline.textContent=quote?money(quote.total):pending?'Updating…':'Unavailable'
      const byRequest=quote?.basis==='request'
      field('[data-offers]').hidden=!quote?.total
      field('[data-action-price]').hidden=!quote?.total
      field('[data-see-quote]').textContent=byRequest?'Request a quote':'See my estimate'
      trigger.innerHTML=byRequest?'Request price':error?'Try again':`View quote ${icon('right',15)}`
      status.textContent=byRequest?'Individual quotation':pending?'Updating…':error?'Quote unavailable':quote.review.length?'Estimate · Changes to confirm':'Estimate · 17 Dec 2026'
      field('[data-action-price]').textContent=quote?.total?money(quote.total):''
    })
  }
  field('[data-clear-fit]')?.addEventListener('click',()=>{
    field('#ring-size').dispatchEvent(new Event('change',{bubbles:true}))
    field('#ring-size').focus()
  })
  field('[data-wrist]')?.addEventListener('click',()=>pickWrist(container,field('#ring-size')))
  field('[data-grades]')?.addEventListener('click',()=>gradePicker(container,product,getSelection(),change))
  trigger.onclick=()=>trigger.hasAttribute('data-retry')?update():quoteSheet(container,product,getSelection(),current)
  field('[data-offers]').onclick=()=>offers(container,quoteFor(product,getSelection()).total)
  field('[data-try]').onclick=()=>tryOn(container,product,getSelection())
  field('[data-see-quote]').onclick=()=>trigger.click()
  function restore() {
    const {preferences}=getSelection()
    for (const control of container.querySelectorAll('[data-pref]')) {
      control.value=preferences[control.dataset.pref]||''
    }
    script=preferences.script||'Script'
    const reading=field('[data-measured]')
    if (reading) {
      reading.textContent=preferences.measurement||''
      field('.fit-chosen').hidden=!preferences.measurement
    }
  }
  return {update, restore, cleanup(){reader.cancel();container.querySelectorAll('dialog[open]').forEach(d=>d.close())}}
}
