import {pointsLabel,levels,membership,rewardTotals,earnedValue} from './goldback.js'
import {icon, sheet, money, href, breadcrumbs, escapeHTML as esc} from './view.js'
import {catalogueDate, hasDiamonds, quoteFor} from './pricing.js'
import {recallPreferences, rememberPreferences} from './preferences.js'

const key='my-carat:payment-preferences:v1'
const issuers=[
  ['hdfc','HDFC Bank','Credit card discount'],
  ['sbi','SBI','Credit card discount'],
  ['icici','ICICI Bank','Monthly instalments'],
  ['bajaj','Bajaj Finance','12-month plan'],
]
let payment={}
try {
  const stored=JSON.parse(sessionStorage.getItem(key)||'{}')
  if(stored&&typeof stored==='object')payment={...stored,exchange:stored.exchange===true}
} catch {}
export function paymentPreferences(){
  return {
    bank:issuers.find(([id])=>payment.bank===id)?.[1]||'',
    months:[3,6,9,12].includes(payment.months)?payment.months:0,
    goldback:Number.isSafeInteger(payment.goldback)?payment.goldback:0, exchange:payment.exchange===true,
  }
}
export function setPayment(value) {
  payment={...payment,...value}
  // The estimate in the request changes only when the shopper saves or removes it.
  if(Object.hasOwn(value,'exchange')){
    payment.exchange=value.exchange===true && !!tradeValue(trade)?.net
    if(payment.exchange)payment.estimate={...trade}
    else delete payment.estimate
  }
  try{sessionStorage.setItem(key,JSON.stringify(payment))}catch{}
}
export const clearPayment=()=>{payment={};setPayment({})}
export function offers(container,total,after){
  const before=paymentPreferences()
  const dialog=sheet(container,'Offers & payments','offer-panel',`
    <p class="small-print">For your ${money(total)} estimate</p>
    <h3>Check a bank offer</h3>
    <p>Pick one for the jeweller to check. Eligibility, limits and current terms are confirmed before payment.</p>
    <fieldset class="bank-list"><legend class="visually-hidden">Your bank</legend>
      ${issuers.map(([key,name,desc])=>`<label><input type="radio" name="bank" value="${key}" ${name===before.bank?'checked':''}><span>${name}<small>${desc}</small></span></label>`).join('')}
      <label><input type="radio" name="bank" value="" ${!before.bank?'checked':''}>No bank preference</label>
    </fieldset>
    <h3>Plan a monthly budget</h3>
    <div class="plan-split" role="group" aria-label="Number of months">${[3,6,9,12].map(m=>`<button type="button" data-tenure="${m}" aria-pressed="${before.months===m}">${m} mo</button>`).join('')}</div>
    <p role="status"></p>
    <p class="small-print">A simple split of the estimate. Interest and fees are excluded. Financing is not active here.</p>
    <button class="button" type="button" data-offer-save>Save preference</button>
    <a class="text-link" href="#/services/goldback">Explore GoldBack rewards ${icon('arrow',16)}</a>`)
  let months=before.months
  function refresh(){
    dialog.querySelectorAll('[data-tenure]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.tenure===months)))
    dialog.querySelector('[role=status]').textContent=months ? 'About '+money(total/months)+' per month for '+months+' months' : 'Choose a duration to see the monthly amount.'
  }
  dialog.querySelectorAll('[data-tenure]').forEach(b=>b.onclick=()=>{months=+b.dataset.tenure===months?0:+b.dataset.tenure;refresh()})
  dialog.querySelector('[data-offer-save]').onclick=()=>{
    setPayment({months,bank:dialog.querySelector('[name=bank]:checked')?.value||''})
    dialog.close();after?.()
  }
  refresh()
}

export function contextFor(route,products,bag){
  const params=route.params
  const piece=products.find(p=>p.id===params.get('piece'))
  if (!piece){
    const isBag=params.get('from')==='bag'&&(bag>0||bag===null)
    return {amount:isBag?bag:0,markup:isBag?`<a class="return-selection" href="#/bag">${icon('bag',18)}<span>Your bag<small>${bag===null?'Price on request':money(bag)+' before GoldBack'}</small></span>${icon('right',16)}</a>`:'',path:isBag?'#/bag':'#/table/all',query:isBag?{from:'bag'}:{}}
  }
  const finish=piece.finishes.find(f=>f.id===params.get('metal'))||piece.finishes[0]
  const preferences=recallPreferences(params.get('spec'))
  const origin=hasDiamonds(piece,preferences)?params.get('origin')==='natural'?'natural':'lab':''
  const selected={metal:finish.id,origin,preferences}
  const quote=quoteFor(piece,selected)
  const back=params.get('from')||''
  const editing=back==='#/bag'&&params.get('edit')==='bag'&&params.has('lineMetal')
  const original=editing ? {edit:'bag',lineMetal:params.get('lineMetal'),lineOrigin:params.get('lineOrigin'),lineSpec:params.get('lineSpec')} : {}
  const view=Number(params.get('view'))
  const query={metal:finish.id,origin:selected.origin,spec:rememberPreferences(selected.preferences),from:back.startsWith('#/')?back:'',
    view:Number.isInteger(view) && finish.images[view-1] ? view : '',...original}
  for(const key of ['cap','taste','occasion']){
    const value=params.get(key)
    if (value && /^[a-z0-9-]{1,36}$/i.test(value)) query[key]=value
  }
  const path=href('#/piece/'+piece.id,query)
  return {piece,selected,amount:quote.total,path,query:{piece:piece.id,...query},
    markup:`<a class="return-selection" href="${esc(path)}"><img src="${esc((finish.images[query.view-1]||finish.images[0]).src)}" width="54" height="54" alt=""><span><span class="visually-hidden">Return to </span>${esc(piece.name)}
      <small>${esc(finish.label)} · ${quote.total?money(quote.total)+' estimate':'Price on request'}</small></span>${icon('right',17)}</a>`}
}
const source=(path,label)=>`<a class="text-link" href="https://mycarat.in/pages/${path}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`
const trailFor=label=>breadcrumbs([['Home','#/'],['Boutique services','#/services'],[label]])
const purityOptions=[9,14,18,22,24]
const reference=10477
const rateLabel=rate=>Number(rate).toLocaleString('en-IN',{style:'currency',currency:'INR',minimumFractionDigits:0,maximumFractionDigits:2})+'/g'
const stateKey='my-carat:exchange-draft:v1'
const handling={none:'No stones',value:'Request a valuation',keep:'Return my stones',reuse:'Reuse in a new piece'}
function readTrade(saved){
  const origin=saved?.origin==='other'?'other':'my'
  return {
    origin,
    purity:purityOptions.includes(saved?.purity)?saved.purity:18,
    weight:typeof saved?.weight==='string'?saved.weight:'',
    docs:saved?.docs==='missing'?'missing':'both',
    stones:Object.hasOwn(handling,saved?.stones) && !(origin==='other'&&saved.stones==='value')?saved.stones:'none',
    rate:typeof saved?.rate==='string'?saved.rate:'',
    collection:saved?.collection==='Indore boutique'?'Indore boutique':'Pickup',
  }
}
let trade=readTrade()
try{trade=readTrade(JSON.parse(sessionStorage.getItem(stateKey)))}catch{}
if(payment.exchange===true){
  // Older tabs have just a flag and one draft. Snapshot it before the first edit.
  if(!payment.estimate)setPayment({exchange:true})
  else {
    payment.estimate=readTrade(payment.estimate)
    if(!tradeValue(payment.estimate)?.net)setPayment({exchange:false})
  }
}
function pendingEdit(){
  const saved=payment.estimate
  return payment.exchange===true && Object.keys(trade).some(key=>{
    if((key==='weight'||key==='rate') && trade[key] && saved[key])return Number(trade[key])!==Number(saved[key])
    return trade[key]!==saved[key]
  })
}
function storeTrade(){
  try {sessionStorage.setItem(stateKey,JSON.stringify(trade))}catch{}
}
export function tradeValue({weight,purity,rate,docs}){
  const g=Number(weight),kt=Number(purity),price=rate===''?Math.round(reference*kt/18):Number(rate)
  if(!(g>=.01 && g<=10000 && price>=1 && price<=1000000 && purityOptions.includes(kt)))return null
  if(Number(g.toFixed(3))!==g || Number(price.toFixed(2))!==price)return null
  // Use milligrams and paise so half-rupee values round consistently.
  const gross=Math.round(Math.round(g*1000)*Math.round(price*100)/100000)
  const fee=docs==='both'?3500:4500
  return {gross,fee,price,net:Math.max(gross-fee,0)}
}
export function exchangeNotes(estimate=trade){
  const credit=tradeValue(estimate)
  const {origin,purity,weight,docs,stones,collection}=estimate
  const questions={
    none:'Please confirm the net gold weight, purity, rate and deductions before melting.',
    value:'Please value the certified stones separately and confirm the gold value before melting.',
    keep:'Please confirm how you will remove and return my stones before melting the gold.',
    reuse:'Please check if the stones suit the new setting and quote removal and setting charges before any work.',
  }
  return [
    ['Original jeweller',origin==='other'?'Another jeweller':'My Carat'],
    ['Gold',purity+' KT'+(credit?' · '+Number(weight)+' g estimated':' · Weight to be checked')],
    ['Documents',docs==='both'?'Invoice and certificate':'One or both missing'],
    ['Stones',handling[stones]],
    ['Evaluation',collection],
    ...(credit?[['Gold estimate',money(credit.net)+' after '+money(credit.fee)+' fee at '+rateLabel(credit.price)]]:[]),
    ['Appraisal',questions[stones]],
  ]
}
export function exchangeAmount(){return tradeValue(payment.exchange?payment.estimate:trade)?.net || 0}
export function mountExchange(container,media,ctx) {
  const request=href('#/services/exchange/request',ctx.query)
  const inBag=ctx.path==='#/bag'
  const backLabel=inBag?'Back to bag':ctx.piece?'Return to this piece':'Shop jewellery'
  container.innerHTML=`<div class="shell value-page">
    ${trailFor('Exchange')}
    <div class="value-spread">
      <div class="value-story">
        <div><p class="value-kicker">Gold exchange</p><h1>Give gold a new life</h1>
        <p>Estimate the value of your gold or ask a jeweller about reusing your stones.</p></div>
        <img src="${esc(media.serviceExchange)}" alt="" width="550" height="410">
      </div>
      <section class="value-form" aria-labelledby="exchange-tool">
        ${ctx.markup}
        <h2 id="exchange-tool">Estimate your gold</h2>
        <form id="exchange-input">
          <fieldset><legend>Where did you buy it?</legend><div class="segmented">
            <button data-old="my" type="button" aria-pressed="false">My Carat</button>
            <button data-old="other" type="button" aria-pressed="false">Another jeweller</button>
          </div></fieldset>
          <div class="metal-input">
            <label>Net gold weight (g)<input name="weight" type="number" step="0.001" min="0.01" max="10000" inputmode="decimal" placeholder="e.g. 5" value="${esc(trade.weight)}" aria-describedby="weight-note"></label>
            <label>Purity<select name="purity">${purityOptions.map(n=>`<option value="${n}" ${n===trade.purity?'selected':''}>${n} KT</option>`).join('')}</select></label>
          </div>
          <p id="weight-note" class="small-print">Exclude stones. Unsure of the weight? You can skip straight to a valuation.</p>
          <label>Original documents<select name="docs">
            <option value="both">Invoice and certificate</option><option value="missing">One or both missing</option>
          </select></label>
          <label>Diamonds &amp; gemstones<select name="stones" aria-describedby="stone-help"></select></label>
          <p id="stone-help" data-stone-help class="small-print"></p>
          <details class="reference-rate"><summary data-reference></summary>
            <p class="small-print">Based on ${money(reference)}/g for 18 KT on ${catalogueDate}, adjusted for purity. You can enter a rate for your chosen purity.</p>
            <label>Rate per gram (₹)<input name="rate" type="number" min="1" step="0.01" max="1000000" inputmode="decimal" placeholder="Use reference" value="${esc(trade.rate)}"></label>
          </details>
          <label>How would you like your piece assessed?<select name="collection"><option>Pickup</option><option>Indore boutique</option></select></label>
          <div data-value role="status" aria-atomic="true"></div>
          <button type="button" class="button${inBag?'':' button--outline'}" data-trade-save aria-describedby="exchange-feedback"></button>
          <div data-trade-status hidden>
            <p class="small-print" role="status" id="exchange-feedback" data-feedback></p>
            <div class="service-inline">
              <a class="text-link" href="${esc(ctx.path)}">${backLabel} ${icon('arrow',16)}</a>
              <button type="button" class="link-button" data-trade-restore hidden>Undo edits</button>
              <button type="button" class="link-button" data-trade-remove hidden>Remove estimate</button>
            </div>
          </div>
          <a class="button${inBag?' button--outline':''}" data-valuation href="${esc(request)}">Request a valuation ${icon('arrow',18)}</a>
          <p class="small-print">Review a draft with your current details. No pickup is booked.</p>
        </form>
      </section>
      <section class="value-notes"><h2>What happens next?</h2>
        <ol class="how-steps">
          <li><strong>Prepare for appraisal</strong>Keep a photo, your invoice and any certificates handy. Ask about collection before sending the piece.</li>
          <li><strong>Check the valuation</strong>Ask for the net weight, purity, rate and fees in writing. Agree on the stones before any removal or melting.</li>
          <li><strong>Choose how to pay</strong>GoldBack reduces your preview total now. Exchange credit needs an appraisal. Ask the jeweller if you can use both.</li>
        </ol>
        <details><summary>What affects the valuation?</summary><p>The piece should be intact and unaltered by another jeweller. Prior discounts and promotional gifts can affect the amount. Making charges are excluded.</p>
        <p>Processing is ₹3,500 with both original documents and ₹4,500 otherwise. The estimate covers only the metal less this fee.</p></details>
        ${source('exchange','Read the exchange terms')}
      </section>
    </div></div>`
  const form=container.querySelector('#exchange-input'),get=s=>form.querySelector(s)
  const feedback=get('[data-feedback]')
  const save=get('[data-trade-save]')
  const restore=get('[data-trade-restore]')
  const remove=get('[data-trade-remove]')
  const stoneField=form.elements.stones
  function origin(){
    form.querySelectorAll('[data-old]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.old===trade.origin)))
    stoneField.innerHTML=Object.entries(handling).filter(([k])=>trade.origin==='my'||k!=='value').map(([k,label])=>`<option value="${k}">${label}</option>`).join('')
    if(!Array.from(stoneField.options).some(o=>o.value===trade.stones))trade.stones='none'
    stoneField.value=trade.stones
  }
  function loadFields(){
    for(const n of ['weight','purity','rate','docs','collection'])form.elements[n].value=trade[n]
    origin()
  }
  function update(message=''){
    storeTrade()
    const credit=tradeValue(trade)
    const invalid=!form.checkValidity()
    const rate=trade.rate || Math.round(reference*trade.purity/18)
    const isHouse=trade.origin==='my'
    get('[data-stone-help]').textContent={
      none:isHouse?'The estimate covers gold only. Certified stones can be valued separately.':'Only gold counts towards credit. You can keep or reuse your stones.',
      value:'Have the stone certificates ready. The jeweller will quote a separate value.',
      keep:'Ask how the jeweller will remove and return your stones before you agree.',
      reuse:'Add a photo and describe the new setting in the next step. '+(isHouse?'Ask if the setting fee can be waived.':'Ask about removal and setting charges.'),
    }[trade.stones]
    get('[data-reference]').textContent=form.elements.rate.validity.valid ?
      (trade.rate?'Your rate':'Reference rate')+' · '+rateLabel(rate)+' for '+trade.purity+' KT' : 'Check your rate per gram'
    const error=form.elements.weight.validity.valid ? 'Enter ₹1 to ₹10,00,000 per gram, with up to two decimal places.' : 'Enter 0.01 to 10,000 g, with up to three decimal places.'
    get('[data-value]').innerHTML=invalid ? `<p class="input-note">${error}</p>` : !credit ?
      `<p class="value-placeholder">${icon('exchange',20)} Enter a weight to see your estimate.</p>` :
      `<div class="trade-result"><div><span>Estimated net gold credit</span><strong>${money(credit.net)}</strong></div>
        <dl class="quote-lines">
          <div><dt>Gold at ${rateLabel(credit.price)}</dt><dd>${money(credit.gross)}</dd></div>
          <div><dt>Processing fee</dt><dd>−${money(credit.fee)}</dd></div>
          ${ctx.amount?`<div><dt>${inBag?'Bag before GoldBack':'Piece estimate'}</dt><dd>${money(ctx.amount)}</dd></div>
          <div class="net-due"><dt>${credit.net>ctx.amount?'Estimate exceeds price by':'To pay with exchange alone'}</dt><dd>${money(Math.abs(credit.net-ctx.amount))}</dd></div>`:''}
        </dl><p>${credit.net?'The jeweller confirms the credit after appraisal. Your bag total stays unchanged.':'The gold value does not cover the fee. Ask for an appraisal.'}</p></div>`
    const pending=pendingEdit()
    save.hidden=invalid||!credit?.net||(payment.exchange&&!pending)
    save.textContent=pending?'Update estimate':'Save exchange estimate'
    restore.hidden=!pending
    remove.hidden=!payment.exchange||pending
    get('[data-trade-status]').hidden=!payment.exchange&&!message
    feedback.textContent=message + (payment.exchange ?
      `${Number(payment.estimate.weight)} g · ${money(exchangeAmount())} saved for your quote. Appraisal is separate.${pending?' Your changes are still a draft.':''}` : '')
  }
  form.querySelectorAll('[data-old]').forEach(b=>b.onclick=()=>{
    if(b.dataset.old===trade.origin)return
    trade.origin=b.dataset.old;origin();update()
  })
  form.addEventListener('input',e=>{
    const name=e.target.name
    if(!name||!Object.hasOwn(trade,name))return
    if(name==='purity'){trade.rate='';form.elements.rate.value=''}
    trade[name]=name==='purity'?Number(e.target.value):e.target.value
    update()
  })
  form.onsubmit=e=>e.preventDefault()
  get('[data-valuation]').onclick=event=>{
    if(!form.elements.rate.validity.valid)get('.reference-rate').open=true
    if(!form.reportValidity())event.preventDefault()
  }
  save.onclick=()=>{
    const edited=pendingEdit()
    setPayment({exchange:true})
    update(edited?'Estimate updated. ':'')
    get('[data-trade-status] a').focus({preventScroll:true})
  }
  remove.onclick=()=>{
    setPayment({exchange:false})
    update('Estimate removed from your request.')
    save.focus({preventScroll:true})
  }
  restore.onclick=()=>{
    trade={...payment.estimate}
    loadFields()
    update()
    form.elements.weight.focus()
  }
  loadFields();update()
}

export function mountRewards(container,ctx,member){
  const {current,next,spend}=member.membership
  const inBag=ctx.path==='#/bag'
  const returnLabel=ctx.piece?'Return to this piece':inBag?'Return to bag':'Explore jewellery'
  const amount=inBag?rewardTotals(ctx.amount,member.available,paymentPreferences().goldback,current.rate).due:ctx.amount
  const estimate=amount===null || (!inBag && !ctx.piece) ? 10000 : amount
  const levelRows=levels.map(level=>`<tr ${level===current?'class="level-current"':''}>
    <th scope="row">${level.name}${level===current?' <span class="you-label">You</span>':''}</th>
    <td>${level.minimum?'From '+money(level.minimum):'Below '+money(levels[1].minimum)}</td>
    <td>${level.rate}%</td>
  </tr>`).join('')
  container.innerHTML=`<div class="shell goldback-page rewards-page">
    ${trailFor('GoldBack rewards')}
    <div class="rewards-spread">
      <header class="reward-poster">
        <div><p class="value-kicker">My Carat rewards</p>
          <h1>Gold<em>Back</em></h1>
          <p>Earn points when you shop. Use 100 points for ₹1 off your next order.</p>
          <a class="button" href="${esc(href('#/wallet',ctx.query))}">Open wallet ${icon('arrow',17)}</a>
        </div>
        <span class="bloom-object bloom-coins" aria-hidden="true"></span>
      </header>
      <section class="level-guide" aria-labelledby="level-title">
        <h2 id="level-title">Membership levels</h2>
        <p>Bronze, Silver and Gold are loyalty levels. Your yearly spend moves you up automatically, whichever metal you choose.</p>
        <table class="member-levels" aria-label="Membership by annual spend">
          <thead><tr><th scope="col">Level</th><th scope="col">Annual spend</th><th scope="col">Earn</th></tr></thead>
          <tbody>${levelRows}</tbody>
        </table>
        <div class="level-progress">
          <div><strong>${current.name} member</strong><span>Sample account</span></div>
          <p>${money(spend)} in eligible purchases this year</p>
          ${next?`<progress value="${spend}" max="${next.minimum}" aria-label="Eligible spend towards ${next.name} membership"></progress>
            <p>${money(next.minimum-spend)} more to unlock ${next.name} and earn ${next.rate}%.</p>`:
            '<p>You’ve reached the highest level. Earn 3% on eligible purchases.</p>'}
        </div>
        <details class="member-benefits"><summary>Compare member benefits ${icon('plus',17)}</summary>
          <dl>${levels.map(level=>`<div><dt>${level.name}</dt><dd>${level.perks}</dd></div>`).join('')}</dl>
        </details>
      </section>
      <section class="reward-earn" aria-labelledby="earn-title">
        <h2 id="earn-title">What could you earn?</h2>
        <p>As a ${current.name} member, you earn ${current.rate}% on the amount you pay after using any GoldBack.</p>
        ${ctx.markup}
        <label for="earn-amount">${inBag&&amount!==null?'Bag total after GoldBack':ctx.piece&&amount?'Price of this piece':'Try a purchase amount'}<span class="visually-hidden"> in rupees</span></label>
        <div class="reward-field"><span aria-hidden="true">₹</span>
          <input type="number" inputmode="numeric" step="1" min="0" max="99999999" id="earn-amount" value="${estimate}"></div>
        <div class="earn-result" aria-live="polite" aria-atomic="true"></div>
        <a class="text-link" href="${esc(ctx.path)}">${returnLabel} ${icon('arrow',18)}</a>
      </section>
      <section class="reward-how">
        <h2>Using your points</h2>
        <ol class="how-steps">
          <li><strong>Check your wallet</strong>See your available GoldBack and the points each order earned.</li>
          <li><strong>Apply it in your bag</strong>Use all or part of your balance. Check the new total before you confirm.</li>
        </ol>
        <p class="reward-note">Sample rewards and spending history. The jeweller confirms eligible purchases and member benefits.</p>
        ${source('goldback','Read programme details')}
      </section>
    </div></div>`
  const input=container.querySelector('#earn-amount')
  const result=container.querySelector('.earn-result')
  function calc(){
    const value=input.valueAsNumber
    if(!Number.isSafeInteger(value)||!input.validity.valid) {
      result.textContent='Enter an amount in whole rupees up to ₹9,99,99,999.'
      return
    }
    const earned=earnedValue(value,current.rate)
    const unlocked=membership(spend+value).current
    const progress=unlocked===current?'':` This purchase would move you to ${unlocked.name}. You’d earn ${unlocked.rate}% on future orders.`
    result.innerHTML=`<span>${current.rate}% GoldBack</span><strong>${money(earned)}</strong>
      <small>${pointsLabel(earned)}</small>
      <p>That’s ${money(earned)} off a future order.${progress}</p>`
  }
  input.addEventListener('input',calc)
  calc()
}
export function purchaseRequests(){
  const p=paymentPreferences()
  return [
    p.exchange?'Please review my exchange. '+exchangeNotes(payment.estimate).map(([k,v])=>k+' · '+v).join(' / '):'',
    p.bank?'Please check offers from '+p.bank+'.':'',
    p.months?'Ask about monthly payments over '+p.months+' months.':'',
  ].filter(Boolean)
}
export function purchaseOptions(total,{available,used,limit}) {
  const p=paymentPreferences()
  const credit=p.exchange?exchangeAmount():0
  return `<section class="purchase-options" aria-labelledby="purchase-title">
    <h2 id="purchase-title">Rewards &amp; exchange</h2>
    <div class="bag-rewards">
      <a class="bag-reward-link" href="#/wallet?from=bag"><span class="bloom-object bloom-coins" aria-hidden="true"></span>
        <span>GoldBack <small>${used?money(used)+' applied':money(available)+' available'}</small></span></a>
      ${limit ? `<span class="reward-buttons"><button type="button" data-redeem aria-label="${used?'Edit':'Apply'} GoldBack">${used?'Edit':'Apply'}</button>${used?'<button type="button" data-remove-reward aria-label="Remove GoldBack">Remove</button>':''}</span>` : '<a href="#/services/goldback?from=bag">How it works</a>'}
    </div>
    <div>${p.exchange?`<label><input type="checkbox" data-exchange checked>Exchange · ${money(credit)} estimate</label>`:`<span>Old gold to exchange?</span>`}
      <a href="#/services/exchange?from=bag">${p.exchange?'Review':'Estimate'}</a></div>
    ${pendingEdit()?'<p class="small-print">Your saved estimate is included. Review your edits to update it.</p>':''}
    ${total!==null&&(limit||credit)?`<dl class="quote-lines small-print" data-value-comparison>
      <div><dt>Subtotal before GoldBack</dt><dd>${money(total)}</dd></div>
      ${limit?`<div><dt>${used?'After GoldBack':'If you use all available GoldBack'}</dt><dd>${money(total-(used||limit))}</dd></div>`:''}
      ${credit?`<div><dt>${credit>total?'Exchange estimate exceeds subtotal by':'To pay with exchange alone'}</dt><dd>${money(Math.abs(total-credit))}</dd></div>`:''}
    </dl>`:''}
    <p class="small-print">${total===null?'Use GoldBack once all prices are confirmed.':'GoldBack reduces the preview total now.'} Exchange needs an appraisal and is shown separately.</p>
    ${total?`<div><span>${[p.bank,p.months?p.months+' months':''].filter(Boolean).join(' · ')||'Bank offers & monthly payments'}</span>
      <button type="button" data-bag-offer>${p.bank||p.months?'Edit':'Explore'}</button></div>`:''}
  </section>`
}
