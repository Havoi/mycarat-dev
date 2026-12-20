import {pointsLabel,levels,membership,rewardTotals,earnedValue} from './goldback.js'
import {icon, sheet, money, href, breadcrumbs, escapeHTML as esc} from './view.js'
import {catalogueDate, quoteFor} from './pricing.js'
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
  if(stored&&typeof stored==='object')payment=stored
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
    return {amount:isBag?bag:0,markup:isBag?`<a class="return-selection" href="#/bag">${icon('bag',18)} Your bag · ${money(bag)} ${icon('right',16)}</a>`:'',path:isBag?'#/bag':'#/table/all',query:isBag?{from:'bag'}:{}}
  }
  const finish=piece.finishes.find(f=>f.id===params.get('metal'))||piece.finishes[0]
  const selected={metal:finish.id,origin:params.get('origin')==='natural'?'natural':piece.material==='gold'?'':'lab',preferences:recallPreferences(params.get('spec'))}
  const quote=quoteFor(piece,selected)
  const back=params.get('from')||''
  const editing=back==='#/bag'&&params.get('edit')==='bag'&&params.has('lineMetal')
  const original=editing ? {edit:'bag',lineMetal:params.get('lineMetal'),lineOrigin:params.get('lineOrigin'),lineSpec:params.get('lineSpec')} : {}
  const query={metal:finish.id,origin:selected.origin,spec:rememberPreferences(selected.preferences),from:back.startsWith('#/')?back:'',...original}
  const path=href('#/piece/'+piece.id,query)
  return {piece,selected,amount:quote.total,path,query:{piece:piece.id,...query},
    markup:`<a class="return-selection" href="${esc(path)}"><img src="${finish.images[0].src}" width="54" height="54" alt=""><span>${esc(piece.name)}
      <small>${finish.label} · ${quote.total?money(quote.total)+' estimate':'Price on request'}</small></span>${icon('right',17)}</a>`}
}
const source=(path,label)=>`<a class="text-link" href="https://mycarat.in/pages/${path}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`
const trailFor=label=>breadcrumbs([['Home','#/'],['Boutique services','#/services'],[label]])
const purityOptions=[9,14,18,22,24]
const reference=10477
const stateKey='my-carat:exchange-draft:v1'
let trade={origin:'my',purity:18,weight:'',docs:'both',stones:'none',rate:'',collection:'Pickup'}
try{
  const saved=JSON.parse(sessionStorage.getItem(stateKey)||'null')
  if(saved && typeof saved==='object') {
    for(const key of Object.keys(trade))if(typeof trade[key]===typeof saved[key])trade[key]=saved[key]
  }
}catch{}
const handling={none:'No stones',value:'Request a valuation',keep:'Return my stones',reuse:'Reuse in a new piece'}
function storeTrade(){
  try {sessionStorage.setItem(stateKey,JSON.stringify(trade))}catch{}
}
export function tradeValue({weight,purity,rate,docs}){
  const g=Number(weight),kt=Number(purity),price=rate===''?Math.round(reference*kt/18):Number(rate)
  if(!(g>=.01 && g<=10000 && price>0 && price<=1000000 && purityOptions.includes(kt)))return null
  const gross=Math.round(g*price)
  const fee=docs==='both'?3500:4500
  return {gross,fee,price,net:Math.max(gross-fee,0)}
}
export function exchangeNotes(){
  const credit=tradeValue(trade)
  return [
    ['Original jeweller',trade.origin==='other'?'Another jeweller':'My Carat'],
    ['Gold',trade.purity+' KT'+(credit?' · '+Number(trade.weight)+' g estimated':' · Weight to be checked')],
    ['Documents',trade.docs==='both'?'Invoice and certificate':'One or both missing'],
    ['Stones',handling[trade.stones]||handling.none],
    ['Evaluation',trade.collection],
    ...(credit?[['Gold estimate',money(credit.net)+' after '+money(credit.fee)+' fee at '+money(credit.price)+'/g · Please verify']]:[]),
  ]
}
export function exchangeAmount(){return tradeValue(trade)?.net || 0}
export function mountExchange(container,media,ctx) {
  const request=href('#/services/exchange/request',ctx.query)
  container.innerHTML=`<div class="shell value-page">
    ${trailFor('Exchange')}
    <div class="value-spread">
      <div class="value-story">
        <div><p class="value-kicker">Gold exchange</p><h1>Give gold a new life</h1>
        <p>See what your gold could contribute to a new design. Start with an estimate or ask for a valuation.</p></div>
        <img src="${media.serviceExchange}" alt="A hand holding two gold bangles" width="550" height="410">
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
          <label>Diamonds &amp; gemstones<select name="stones"></select></label>
          <p data-stone-help class="small-print"></p>
          <details class="reference-rate"><summary data-reference></summary>
            <p class="small-print">The estimate uses a dated 18 KT reference of ${money(reference)}/g, scaled for purity. Enter a different per-gram rate for the selected purity if you have one.</p>
            <label>Rate per gram (₹)<input name="rate" type="number" min="1" step="0.01" max="1000000" inputmode="decimal" placeholder="Use reference" value="${esc(trade.rate)}"></label>
          </details>
          <div data-value role="status" aria-live="polite"></div>
          <label>Preferred evaluation<select name="collection"><option>Pickup</option><option>Indore boutique</option></select></label>
          <a class="button" href="${esc(request)}">Request a valuation ${icon('arrow',18)}</a>
          <button type="button" class="button button--outline" data-trade-save></button>
          <p class="small-print" role="status" data-feedback></p>
        </form>
      </section>
      <section class="value-notes"><h2>What happens next?</h2>
        <ol class="how-steps">
          <li><strong>Share your details</strong>Send your invoice or certificate along with a photo. The jeweller checks the piece and its condition.</li>
          <li><strong>Review the valuation</strong>You decide whether to proceed before any melting. The final weight and gold rate are confirmed after assessment.</li>
          <li><strong>Use your credit</strong>Review the valuation and confirm how you want to use the credit towards your jewellery.</li>
        </ol>
        <details><summary>What affects the valuation?</summary><p>The piece should be intact and unaltered by another jeweller. Prior discounts and promotional gifts can affect the amount. Making charges are excluded.</p>
        <p>Processing is ₹3,500 with both original documents and ₹4,500 otherwise. The estimate covers only the metal less this fee.</p></details>
        ${source('exchange','Read the exchange terms')}
      </section>
    </div></div>`
  const form=container.querySelector('#exchange-input'),get=s=>form.querySelector(s)
  const feedback=get('[data-feedback]')
  const save=get('[data-trade-save]')
  for(const n of ['docs','collection'])form.elements[n].value=trade[n]
  const stoneField=form.elements.stones
  function origin(){
    form.querySelectorAll('[data-old]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.old===trade.origin)))
    stoneField.innerHTML=Object.entries(handling).filter(([k])=>trade.origin==='my'||k!=='value').map(([k,label])=>`<option value="${k}">${label}</option>`).join('')
    if(!Array.from(stoneField.options).some(o=>o.value===trade.stones))trade.stones='none'
    stoneField.value=trade.stones
  }
  function update(){
    storeTrade()
    const credit=tradeValue(trade)
    const invalid=!form.checkValidity()
    const rate=trade.rate || Math.round(reference*trade.purity/18)
    const isHouse=trade.origin==='my'
    get('[data-stone-help]').textContent=trade.stones==='reuse' ? isHouse?'Ask about the setting fee waiver for My Carat stones.':'Ask about the setting fee for reusing your stones.':isHouse?'Certified stones can be valued separately by the jeweller.':'Only gold counts towards credit. Choose whether to keep or reuse your stones.'
    get('[data-reference]').textContent=(trade.rate?'Your rate':'17 Dec reference')+' · '+money(rate)+'/g for '+trade.purity+' KT'
    get('[data-value]').innerHTML=invalid ? '<p class="input-note">Check the weight (0.01–10,000 g) and rate (₹1–₹10,00,000 per gram).</p>' : !credit ?
      `<p class="value-placeholder">${icon('exchange',20)} Enter a weight to see your estimate.</p>` :
      `<div class="trade-result"><div><span>Estimated metal credit</span><strong>${money(credit.net)}</strong></div>
        <dl class="quote-lines">
          <div><dt>Gold at ${money(credit.price)}/g</dt><dd>${money(credit.gross)}</dd></div>
          <div><dt>Processing fee</dt><dd>−${money(credit.fee)}</dd></div>
          ${ctx.amount?`<div class="net-due"><dt>${credit.net>ctx.amount?'Credit left after purchase':'Difference to pay'}</dt><dd>${money(Math.abs(credit.net-ctx.amount))}</dd></div>`:''}
        </dl><p>${credit.net?'For planning only. The jeweller confirms the final amount.':'The metal value is below or equal to the fee. Ask the jeweller to review your piece.'}</p></div>`
    save.hidden=invalid||!credit?.net
    save.textContent=payment.exchange?'Remove from purchase request':'Include with purchase request'
    feedback.textContent=payment.exchange?'Included for review. Your bag total stays unchanged.':''
  }
  function edit(){
    if(payment.exchange)setPayment({exchange:false})
    update()
  }
  form.querySelectorAll('[data-old]').forEach(b=>b.onclick=()=>{
    if(b.dataset.old===trade.origin)return
    trade.origin=b.dataset.old;origin();edit()
  })
  form.addEventListener('input',e=>{
    const name=e.target.name
    if(!name||!Object.hasOwn(trade,name))return
    if(name==='purity'){trade.rate='';form.elements.rate.value=''}
    trade[name]=name==='purity'?Number(e.target.value):e.target.value
    edit()
  })
  form.onsubmit=e=>e.preventDefault()
  save.onclick=()=>{
    setPayment({exchange:!payment.exchange})
    update()
    if(payment.exchange) feedback.insertAdjacentHTML('beforeend',` <a class="text-link" href="${esc(ctx.path)}">${ctx.piece||ctx.path==='#/bag'?'Back to selection':'Shop jewellery'} ${icon('arrow',16)}</a>`)
  }
  origin();update()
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
        <label for="earn-amount">${inBag&&amount!==null?'Bag total after rewards':ctx.piece&&amount?'Price of this piece':'Try a purchase amount'}<span class="visually-hidden"> in rupees</span></label>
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
    p.exchange?'Please review my exchange. '+exchangeNotes().map(([k,v])=>k+' · '+v).join(' / '):'',
    p.bank?'Please check offers from '+p.bank+'.':'',
    p.months?'Ask about monthly payments over '+p.months+' months.':'',
  ].filter(Boolean)
}
export function purchaseOptions(total,{available,used,limit}) {
  const p=paymentPreferences()
  return `<section class="purchase-options" aria-labelledby="purchase-title">
    <h2 id="purchase-title">Rewards &amp; exchange</h2>
    <div class="bag-rewards">
      <a class="bag-reward-link" href="#/wallet?from=bag"><span class="bloom-object bloom-coins" aria-hidden="true"></span>
        <span>GoldBack <small>${used?money(used)+' applied':money(available)+' available'}</small></span></a>
      ${limit ? `<span class="reward-buttons"><button type="button" data-redeem>${used?'Edit':'Apply'}</button>${used?'<button type="button" data-remove-reward>Remove</button>':''}</span>` : '<a href="#/services/goldback?from=bag">How it works</a>'}
    </div>
    <div>${p.exchange?`<label><input type="checkbox" data-exchange checked>Exchange · ${money(exchangeAmount())} estimate</label>`:`<span>Old gold to exchange?</span>`}
      <a href="#/services/exchange?from=bag">${p.exchange?'Review':'Estimate'}</a></div>
    ${total?`<div><span>${[p.bank,p.months?p.months+' months':''].filter(Boolean).join(' · ')||'Bank offers & monthly payments'}</span>
      <button type="button" data-bag-offer>${p.bank||p.months?'Edit':'Explore'}</button></div>`:''}
    <p class="small-print">GoldBack is a preview. Exchange estimates stay separate until appraisal.</p>
  </section>`
}
