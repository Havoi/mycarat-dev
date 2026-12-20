import assert from 'node:assert/strict'
import {products, quoteFor, priceOptions, quoteReader, quoteRequest, gradeNames} from '../src/pricing.js'
import {snapshot} from '../src/quote-data.js'
import {tradeValue} from '../src/value.js'
import {money} from '../src/view.js'
import {membership,goldback,orderRewards,rewardTotals} from '../src/goldback.js'

assert.equal(new Set(products.map(p=>p.id)).size,417)
assert.deepEqual(Object.keys(snapshot).sort(),products.map(p=>p.id).sort())
let priced=0, detailed=0, options=0, needsReview=0
for(const p of products){
  const row=priceOptions(p)
  const expected = row.byRequest ? null : row.lab
  assert.equal(p.price,expected,p.id)
  assert.equal(quoteFor(p).total,expected,p.id)
  if(expected!==null)priced++
  if(row.labDetail)detailed++
  const gold=p.material==='gold'
  if(gold)assert.equal(row.lab,row.natural)
  for(const origin of gold?['lab']:['lab','natural']){
    for(const [tier,grade] of (gold?[gradeNames[0]]:gradeNames).entries()){
      const request={origin,metal:p.finishes[0].id,preferences:{grade}}
      const q=quoteFor(p,request)
      const check=[p.id,origin,grade].join(' ')
      assert.equal(q.product,p.id,check)
      assert.equal(q.currency,'INR',check)
      assert.equal(q.tier,tier,check)
      assert.equal(q.origin,origin,check)
      const list=gold?[expected]:row[origin+'Grades']
      if(!list?.[tier]){
        assert.equal(q.basis,'request',check)
        assert.equal(q.total,null,check)
        assert.deepEqual(q.components,[],check)
        assert.equal(money(q.total),'On request')
        needsReview++
        continue
      }
      assert.ok(q.total>0 && Number.isSafeInteger(q.total),check)
      assert.equal(q.total,list[tier],check)
      assert.equal(q.components.reduce((s,c)=>s+c.amount,0),q.total,check)
      assert.ok(q.components.every(c=>c.name==='Rounding'?Math.abs(c.amount)<=2:c.amount>=0),check)
      if(q.detail){
        assert.equal(q.detail.kt,18,check)
        assert.equal(q.detail.rate,10477,check)
        assert.equal(q.detail.stones===0,gold,check)
      }
      const changed=quoteFor(p,{origin,preferences:{grade,engraving:'Test',purity:'14 KT'}})
      if(q.detail) {
        assert.equal(changed.basis,'preview',check)
        assert.equal(changed.detail.kt,14,check)
        assert.ok(changed.total < q.total,check)
      } else {
        assert.equal(changed.basis,'request',check)
        assert.equal(changed.total,null,check)
        assert.deepEqual(changed.components,[],check)
        options++
        continue
      }
      assert.equal(changed.components.reduce((sum,item)=>sum+item.amount,0),changed.total,check)
      assert.deepEqual(changed.review,['gold purity','engraving'],check)
      options++
    }
  }
}
assert.deepEqual({priced,detailed,options,needsReview},{priced:412,detailed:410,options:3243,needsReview:44})
const ring=products.find(p=>p.id==='baguette-brilliance-half-eternity-ring')
const base={origin:'lab',metal:'yellow',preferences:{}}
const changed={origin:'natural',metal:'rose',preferences:{grade:'Radiant',engraving:'Private'}}
assert.equal(quoteFor(ring,base).total,38902)
assert.equal(quoteFor(ring,changed).total,44500)
const wire=quoteRequest(ring,changed)
assert.equal(wire.engravingLength,7)
assert.ok(wire.variant)
assert.ok(!JSON.stringify(wire).includes('Private'))

// Simulate a slower previous response, a cache hit, cancellation and errors.
// The provider does no networking.
const pending=[], events=[]
const reader=quoteReader((request,{signal})=>new Promise(resolve=>pending.push({request,signal,resolve})))
const record=event=>events.push(event)
const slow=reader.read(ring,base,record)
const fast=reader.read(ring,changed,record)
assert.ok(pending[0].signal.aborted)
pending[1].resolve(quoteFor(ring,changed))
await fast
pending[0].resolve(quoteFor(ring,base))
await slow
assert.equal(events.length,3)
assert.equal(events.at(-1).quote.total,44500)
await reader.read(ring,changed,record)
assert.equal(pending.length,2)
assert.equal(events.at(-1).quote.total,44500)
const third=reader.read(ring,base,record)
reader.cancel()
pending[2].resolve(quoteFor(ring,base))
await third
assert.deepEqual(events.at(-1),{pending:true})
for(const invalid of [{total:-1},{total:Infinity},{total:0},{product:'different'},{currency:'USD'},{basis:'request',total:500}]){
  const test=quoteReader(async()=>({...quoteFor(ring,base),...invalid}))
  await test.read(ring,base,record)
  assert.deepEqual(events.at(-1),{error:true})
}
const broken=quoteReader(async()=>{throw new Error('Unavailable')})
await broken.read(ring,base,record)
assert.deepEqual(events.at(-1),{error:true})

const trade={weight:5,purity:18,docs:'both',rate:''}
assert.deepEqual(tradeValue(trade),{gross:52385,price:10477,fee:3500,net:48885})
assert.equal(tradeValue({...trade,docs:'missing'}).net,47885)
assert.equal(tradeValue({...trade,weight:.01}).net,0)
assert.equal(tradeValue({...trade,rate:8000}).net,36500)
for(const bad of [{weight:-1},{weight:NaN},{weight:0},{weight:Infinity},{purity:2},{rate:0},{rate:Infinity}])assert.equal(tradeValue({...trade,...bad}),null)
// The calculator and bag use the current rate. A completed order changes
// future earnings, and only the part paid after redemption counts.
for(const [spend,name,rate] of [[0,'Bronze',1],[49999,'Bronze',1],[50000,'Silver',2],[199999,'Silver',2],[200000,'Gold',3]]) {
  const {current}=membership(spend)
  assert.deepEqual([current.name,current.rate],[name,rate])
}
const member=goldback()
assert.equal(member.available,1240)
assert.equal(member.membership.spend,87000)
const paid=rewardTotals(114240,member.available,1500,member.membership.current.rate)
assert.deepEqual(paid,{limit:1240,used:1240,due:113000,earn:2260})
const credit=orderRewards({created:Date.now(),id:'test',lines:[{name:'Ring'}]},paid)
const upgraded=goldback(credit)
assert.equal(upgraded.membership.spend,200000)
assert.equal(upgraded.membership.current.name,'Gold')
assert.equal(upgraded.membership.next,undefined)
assert.equal(upgraded.available,2260)
assert.equal(rewardTotals(10000,upgraded.available,0,upgraded.membership.current.rate).earn,300)
assert.equal(rewardTotals(null,member.available,1240,2).used,0)
assert.equal(rewardTotals(100,member.available,100,2).earn,0)

console.log('Verified',products.length,'products,',options,'estimates and',needsReview,'individual grade requests, pricing races, errors, privacy, exchange and GoldBack membership.')
