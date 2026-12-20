import {sheet, icon, money} from './view.js'
import {paymentPreferences, setPayment} from './value.js'
import {rewardTotals} from './goldback.js'

export function redeemSheet(container,{readBalance,readTotal,after}) {
  const {available,membership} = readBalance()
  const total = readTotal()
  const {limit,used} = rewardTotals(total,available,paymentPreferences().goldback,membership.current.rate)
  if (!limit) {
    return sheet(container,'Redeem GoldBack','redeem-panel',`
      <span class="bloom-object bloom-coins" aria-hidden="true"></span>
      <p>${!available ? 'You’ve used all your available rewards.' : total === null ? 'Your bag includes a custom quote. You can redeem GoldBack when all prices are confirmed.' : 'Choose a piece first. You can use up to '+money(available)+' in GoldBack when you review your bag.'}</p>
      <a href="${total===null?'#/bag':'#/shop'}" class="button">${total===null?'Review bag':'Explore jewellery'} ${icon('arrow',18)}</a>`)
  }
  const dialog = sheet(container,'Redeem GoldBack','redeem-panel',`
    <form class="redeem-form">
      <div class="redeem-max"><span>Available to use <strong>${money(limit)}</strong></span>
        <span class="bloom-object bloom-coins" aria-hidden="true"></span></div>
      <label for="goldback-amount">How much would you like to use?</label>
      <div class="redeem-field"><span>₹</span><input inputmode="numeric" type="number" id="goldback-amount" min="1" step="1" max="${limit}" required value="${used||limit}">
        <button type="button" class="link-button" data-max>Use all</button></div>
      <div class="redeem-math">
        <p><span>Bag subtotal</span><b>${money(total)}</b></p>
        <p><span>GoldBack</span><b data-discount></b></p>
        <p><strong>You pay</strong><strong role="status" data-payable></strong></p>
      </div>
      <p class="reward-note" data-remaining></p>
      <button class="button" data-apply>Apply to bag ${icon('arrow',18)}</button>
      ${used?'<button type="button" class="link-button" data-clear>Remove GoldBack</button>':''}
    </form>`)
  const amount = dialog.querySelector('#goldback-amount')
  function preview() {
    const value = amount.validity.valid ? amount.valueAsNumber : 0
    dialog.querySelector('[data-discount]').textContent = '−'+money(value)
    dialog.querySelector('[data-payable]').textContent = money(total - value)
    dialog.querySelector('[data-remaining]').textContent = value
      ? money(available-value)+' will remain before new earnings. Rewards are used only when you confirm a preview order.'
      : 'Enter an amount from ₹1 to '+money(limit)+' in whole rupees.'
  }
  function finish(value) {
    if (readTotal()!==total || readBalance().available!==available) {
      dialog.close()
      after('Your bag or balance changed. Please check the revised amount.')
      return
    }
    setPayment({goldback:value})
    dialog.close()
    after(value ? money(value)+' in GoldBack applied to your bag.' : 'GoldBack removed.')
  }
  amount.addEventListener('input',preview)
  dialog.querySelector('[data-max]').onclick=()=>{amount.value=limit;preview()}
  dialog.querySelector('[data-clear]')?.addEventListener('click',()=>finish(0))
  dialog.querySelector('form').onsubmit=e=>{e.preventDefault();finish(amount.valueAsNumber)}
  preview()
}
