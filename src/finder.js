import {media} from './catalogue.js'
import {icon,href,pieceCard,breadcrumbs,pieceTypes} from './view.js'
import {quoteFor,catalogueDate} from './pricing.js'
import {profile} from './preferences.js'

const occasions = {
  everyday: ['everyday','office'], special:['anniversary','date-night','festive','party'],
  wedding:['engagement','wedding'], gift:['gift','anniversary'],
}
const styles = {
  classic:['solitaire','stud','band','tennis'], modern:['geometric','stackable','chain','hoop','half-eternity'],
  vintage:['floral','halo','cluster','heart','religious'], bold:['statement','cocktail','drop','dangler'],
}
const ranges = {small:p=>p<25000,medium:p=>p>=25000&&p<75000,large:p=>p>=75000&&p<=200000,high:p=>p>200000,all:()=>true}
const steps=[
  ['occasion','What’s the occasion?',[
    ['everyday','Everyday','For work or weekends','theia'],
    ['special','A celebration','Birthday or anniversary','nyx'],
    ['wedding','Bridal','Engagement or wedding','luxme'],
    ['gift','A gift','For someone special','keepsake'],
  ]],
  ['style','What catches your eye?',[
    ['classic','Classic','Solitaire or fine band','celestial-halo-solitaire-ring'],
    ['modern','Modern','Geometry and clean lines','apex-deco-drop-pendant'],
    ['vintage','Vintage','Floral and intricate','arabesque-scroll-filigree-ring'],
    ['bold','Bold','A statement piece','lattice-bloom-cocktail-ring'],
  ]],
  ['type','What would you like to wear?',pieceTypes.map(t=>[t.id,t.title,'',t.cover])],
  ['cap','What’s your budget?',[
    ['small','Under ₹25,000'],['medium','₹25,000 – ₹75,000'],['large','₹75,000 – ₹2 lakh'],['high','Above ₹2 lakh'],
  ]],
]
const openLabels=['Any occasion','Surprise me','All jewellery','Any budget']
export function recommend(products,selected,origin){
  const budget=ranges[selected.cap]||ranges.all
  const price=p=>quoteFor(p,{origin}).total
  const score=(p,keys,tag)=>keys?.some(k=>p.tags.includes(tag+':'+k)) || false
  const best=products.filter(p=>!p.byRequest&&(selected.type==='all'||p.type===selected.type)&&budget(price(p)))
    .map(p=>{
      const occasion=score(p,occasions[selected.occasion],'occasion')
      const style=score(p,styles[selected.style],'style')
      return {p,score:(style?5:0)+(occasion?4:0),matched:style&&occasion}
    })
    .sort((a,b)=>b.score-a.score)
  // Avoid flooding a small edit with different references bearing the same name.
  const used=new Set()
  const results=[]
  for(const {p} of best){
    if (used.has(p.name))continue
    used.add(p.name)
    results.push(p)
    if(results.length>=8)break
  }
  return results
}
export function mountFinder(container,{route,products}){
  const data={}
  const preference=profile()
  const origin=preference.origin==='natural'?'natural':'lab'
  for(const [key,,choices] of steps){
    const v=route.params.get(key)
    if(v==='all'||choices.some(([id])=>id===v))data[key]=v
  }
  let step=steps.findIndex(([key])=>!data[key])
  if(step===-1)step=4
  container.innerHTML=`<div class="shell finder-page">${breadcrumbs([['Home','#/'],['Shop','#/shop'],['Find your style']])}<div id="finder"></div></div>`
  const root=container.querySelector('#finder')
  function picture(f){
    if(!f)return ''
    const shot=media[f] || products.find(p=>p.id===f)?.finishes[0].images[0]?.src
    return shot?`<img class="${media[f]?'finder-photo':'finder-object'}" src="${shot}" alt="" width="230" height="154">`:''
  }
  function draw(focus=false){
    const path=href('#/finder',data)
    history.replaceState({...history.state},'',path)
    if(step===steps.length){
      const results=recommend(products,data,origin)
      const labels=steps.map(([key,,options],i)=>options.find(([id])=>id===data[key])?.[1]||openLabels[i])
      root.innerHTML=`<div class="member-lead">
        <p class="value-kicker">Your style edit</p><h1 tabindex="-1">${results.length?'Selected for you':'Try a wider search'}</h1>
        <p>${results.length?'Your piece type and budget come first. Occasion and style guide the order.':'There are no pieces in this category at your budget. Change a preference or ask for a custom design.'}</p>
      </div>
      <div class="edit-answers">${labels.map((title,i)=>`<button type="button" data-question="${i}">${title} ${icon('pen',14)}</button>`).join('')}
        <button type="button" class="link-button" data-restart>Start again</button>
      </div>
      ${results.length?`<div class="piece-grid finder-results">${results.map(p=>pieceCard(p,href('#/piece/'+p.id,{from:path,origin:p.material==='gold'?'':origin}),p.finishes[0].images[0],false,{origin})).join('')}</div>
        <p class="small-print">Catalogue estimates from ${catalogueDate}. Select a piece to see an itemised quote.</p>`:''}
      <div class="finder-actions"><a class="button" href="${data.type==='all'?'#/table/all':'#/table/'+data.type}">Browse all ${icon('arrow',18)}</a>
       <a class="text-link" href="#/custom">Make your own</a></div>`
    } else {
      const [key,question,list]=steps[step]
      const photo=!!list[0][3]
      root.innerHTML=`<section class="quiz-stage stage-${key}" aria-label="Find your style">
        <div class="quiz-progress"><span>Find your style</span> <span>${step+1} of 4</span></div>
        <div class="progress-line">${steps.map((_,i)=>`<i class="${step>=i?'complete':''}"></i>`).join('')}</div>
        <h1 tabindex="-1">${question}</h1>
        <div class="quiz-choices" role="group" aria-label="${question}">${list.map(([v,label,caption,f])=>`
          <button type="button" data-answer="${v}" aria-pressed="${data[key]===v}">
            ${photo?picture(f):''}<span>${label}${caption?`<small>${caption}</small>`:''}</span>${icon('tick',15)}
          </button>`).join('')}
          <button type="button" class="quiz-any" data-answer="all" aria-pressed="${data[key]==='all'}"><span>${openLabels[step]}</span>${icon('tick',16)}</button>
        </div>
        <div class="quiz-nav">
          ${step?`<button type="button" class="link-button" data-question="${step-1}">${icon('left',16)} Back</button>`:'<a href="#/shop" class="text-link">Shop all</a>'}
          <button type="button" class="button" data-continue ${data[key]?'':'disabled'}>${step===3?'See my picks':'Continue'} ${icon('arrow',18)}</button>
        </div>
      </section>`
    }
    if(focus){
      window.scrollTo(0,0)
      root.querySelector('h1').focus({preventScroll:true})
    }
  }
  root.addEventListener('click',e=>{
    const button=e.target.closest('button')
    if(!button)return
    if(button.hasAttribute('data-answer')){
      data[steps[step][0]]=button.dataset.answer
      root.querySelectorAll('[data-answer]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)))
      root.querySelector('[data-continue]').disabled=false
    }else if(button.hasAttribute('data-continue')){
      step++;draw(true)
    }else if(button.hasAttribute('data-question')){
      step=Number(button.dataset.question);draw(true)
    }else if(button.hasAttribute('data-restart')){
      Object.keys(data).forEach(key=>delete data[key]);step=0;draw(true)
    }
  })
  draw()
}
