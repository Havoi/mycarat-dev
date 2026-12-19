import {icon,breadcrumbs,escapeHTML as esc,href} from './view.js'
import {media} from './catalogue.js'
import {mailDraft,whatsappDraft,merchantEmail,merchantPhone} from './contact.js'

const shop='https://mycarat.in'
const outside=(path,label)=>`<a class="text-link" target="_blank" rel="noopener noreferrer" href="${esc(shop+path)}">${label} ↗</a>`
const read=(slug,label)=>outside('/blogs/diamond-guides/'+slug,label)
const guides=[
  ['diamonds','Choosing a diamond','solitaire','The 4Cs and the difference between lab-grown and natural diamonds.',[
    ['Origin','Natural and lab-grown diamonds have different origins. Ask to see both prices for the same setting and look for the growth method on the report.'],
    ['Cut','How a stone is proportioned and polished affects how it handles light. Shape describes the outline, such as oval or pear.'],
    ['Colour & clarity','Letter grades describe colour. Clarity grades describe inclusions and other characteristics under magnification. Compare the grade and price, then ask to see the stone.'],
    ['Carat','Carat measures weight. Look at the dimensions as well. Ask how much of the total weight belongs to the centre stone.'],
  ],['#/table/all?material=diamonds','Compare diamonds'],[
    ['diamond-4cs-explained-india','Understand the 4Cs'],['natural-vs-lab-grown-diamonds-in-india-the-honest-comparison-for-2025','Compare origins'],['the-4c-diamond-guide-cut-colour-clarity-carat-explained-for-indian-buyers','Grade details'],
  ]],
  ['settings','Finding a setting','studs','How to narrow your choice of rings, earrings and settings.',[
    ['For everyday wear','Think about what could catch on clothing, how a backing will sit and whether the piece feels comfortable for a full day.'],
    ['For an engagement','Start with a budget. Compare the side profile and height of the setting, then see how the band will sit beside a second ring.'],
    ['For a gift','Look at the colour of the jewellery they wear most. Earrings and pendants leave ring sizing out of the decision.'],
  ],['#/finder','Find your style'],[
    ['diamond-earrings-buying-guide-india-studs-drops-hoops-what-to-know-in-2025','Earring guide'],['solitaire-diamond-ring-buying-guide-india-what-to-know-before-you-spend-50-000','Solitaire guide'],['how-to-buy-diamond-jewellery-in-india-the-complete-guide-2025','Buying guide'],
  ]],
  ['reports','Checking your jewellery','materials','Where to check a gold hallmark or diamond report.',[
    ['Gold','Find the six-character Hallmark Unique Identification number on your piece. Use Verify HUID in the BIS Care app and compare the item and fineness.'],
    ['Diamonds','Match the report number and measurements to the paperwork. Check the origin, carat, colour, clarity and cut against the details agreed with your jeweller.'],
    ['After delivery','Keep your invoice, hallmark tag and reports together for future adjustments, returns or exchange.'],
  ],['#/services/guide?topic=igi','Check a report'],[
    ['how-to-read-an-igi-diamond-certificate-a-plain-english-guide-for-indian-buyers','Reading an IGI report'],['igi-vs-gia-diamond-certification-india','IGI and GIA'],['bis-hallmark-on-gold-how-to-check-it-and-why-it-matters-for-indian-buyers','Checking gold'],
  ]],
  ['care','Caring for a piece','gift','Storage, everyday care and when to visit a jeweller.',[
    ['Between wears','Store pieces separately in a soft pouch or lined box to protect polished surfaces. Close delicate chains so they tangle less.'],
    ['Before cleaning','Ask how to care for your particular stones and finish. Different gems and treatments need different methods.'],
    ['If a stone moves','Put the piece away until a jeweller can inspect the setting. A close-up photo can help explain what you noticed.'],
  ],['#/services/appointment','Arrange a visit'],[['diamond-jewellery-care-guide-how-to-clean-store-maintain-your-pieces-in-india','Jewellery care guide']]],
]
export function mountJournal(container,route){
  const current=guides.find(item=>item[0]===route.params.get('read'))
  if(!current){
    container.innerHTML=`<div class="shell journal-page">
      ${breadcrumbs([['Home','#/'],['Jewellery guides']])}
      <div class="member-lead"><h1>Jewellery guides</h1><p>Advice on choosing, checking and looking after a piece.</p></div>
      <nav class="reading-grid" aria-label="Jewellery guides">
        ${guides.map(([id,title,photo,brief])=>`<a href="#/journal?read=${id}">
        <img src="${media[photo]}" width="560" height="360" alt=""><h2>${title} ${icon('arrow',19)}</h2><p>${brief}</p></a>`).join('')}
      </nav>
      <div class="reading-links"><a class="text-link" href="#/services/guide">Size guide</a>${outside('/pages/our-story','Our story')}${outside('/blogs/diamond-guides','Full journal')}</div>
    </div>`
    return
  }
  const [id,title,photo,brief,sections,[action,label],further]=current
  container.innerHTML=`<article class="shell journal-page">
    ${breadcrumbs([['Home','#/'],['Jewellery guides','#/journal'],[title]])}
    <div class="member-lead"><h1>${title}</h1><p>${brief}</p></div>
    <div class="reading-spread">
      <img src="${media[photo]}" alt="" width="660" height="550">
      <div>${sections.map(([heading,copy])=>`<section><h2>${heading}</h2><p>${copy}</p></section>`).join('')}
        <a class="button" href="${action}">${label} ${icon('arrow',19)}</a>
        <div class="reading-links">${further.map(row=>read(...row)).join('')}</div>
      </div>
    </div>
  </article>`
}

const questions=[
  ['fit','How do I find my size?', 'Measure the inside diameter of a ring that fits the same finger. For a bangle, measure across the inside edge through the centre. Include the measurement with your request so the jeweller can confirm the fit.', 'Find my ring size','#/services/guide'],
  ['delivery','When will it arrive?', 'The published timeline for a made-to-order piece is about 12–19 business days from payment. Allow time for confirmation, making, quality checks, certification and insured delivery in India. Ask for a date before ordering a gift.', 'Shipping policy','/policies/shipping-policy'],
  ['returns','Can I return or cancel a piece?', 'The refund policy lists 14 days from delivery, including personalised pieces. Keep the piece unworn with its packaging, hallmark tag and certificates. Ask the boutique about insured pickup or cancellation before delivery.', 'Refund policy','/policies/refund-policy'],
  ['repair','What about repairs or resizing?', 'Keep your invoice and send a photo of the clasp, setting or fit problem. Ask for the repair plan, cost and collection options before sending anything.', 'Arrange an assessment','#/services/appointment'],
  ['exchange','Can I trade in old gold?', 'You can request a valuation for My Carat jewellery or gold from another jeweller. Bring the invoice and any certificates. Tell the jeweller which stones you want to keep or reuse.', 'Estimate exchange credit','#/services/exchange'],
  ['wallet','How do I redeem GoldBack?', 'Open your GoldBack wallet or choose Apply in your bag. Choose how much to use and check the revised total before confirming. Exchange is handled separately.', 'Explore GoldBack','#/services/goldback'],
  ['quote','How do I get a quote?', 'Choose an origin and grade on any piece. View quote shows the dated estimate, including materials, making and taxes where available. Save it or ask for a current quote before making a payment.', 'Find a piece','#/table/all'],
  ['custom','Can I bring my own design?', 'Start with a photo, sketch, link or catalogue piece. The jeweller reviews your brief and confirms the design and cost before crafting.', 'Make your own','#/custom'],
  ['documents','Can I check a certificate?', 'Look up your diamond report with the issuing laboratory. For gold, use the HUID in the BIS Care app. Keep both records with your invoice.', 'Check a report','#/services/guide?topic=igi'],
  ['orders','How do I track an order?', 'A prepared request stays on this device. After My Carat confirms the purchase, check your account for order details and tracking information.', 'Orders & delivery','#/account?section=orders'],
]
export function customerCare(container,route) {
  const topic=questions.find(row=>row[0]===route.params.get('topic'))||questions[0]
  const items=[topic,...questions.filter(q=>q!==topic)]
  container.innerHTML=`<div class="shell care-page">
    ${breadcrumbs([['Home','#/'],['Customer care']])}
    <div class="care-spread"><div class="care-lead">
      <p class="edition-label">At your service</p><h1>Customer care</h1>
      <p>Ask about a piece, a delivery or a visit to the boutique.</p>
      <a class="button" href="${esc(whatsappDraft())}" target="_blank" rel="noopener noreferrer">Chat on WhatsApp</a>
      <a class="care-address" href="${esc(mailDraft('A question for My Carat'))}">${merchantEmail}</a>
      <a class="care-address" href="tel:+${merchantPhone}">+91 79875 57543</a>
      <div class="boutique-details">
        <h2>Visit in Indore</h2>
        <p>148, behind Satya Sai School<br>Vijay Nagar, Shanti Niketan Colony<br>Indore 452010, Madhya Pradesh</p>
        <a class="text-link" href="#/services/appointment">Plan a visit ${icon('arrow',18)}</a>
      </div>
    </div>
    <section class="care-questions" aria-label="Shopping questions">
      ${items.map(([key,title,answer,label,url],i)=>`<details${!i?' open':''}><summary>${title}</summary>
        <p>${answer}</p>${url.startsWith('#')?`<a href="${url}">${label}</a>`:outside(url,label)}
        ${['returns','repair'].includes(key)?`<a href="#/services/returns?topic=${key}">Start an aftercare request ${icon('right',15)}</a>`:''}
        ${['returns','repair','delivery'].includes(key)?`<a target="_blank" rel="noopener noreferrer" href="${esc(whatsappDraft('Hello My Carat, please help with '+({returns:'a return or cancellation',repair:'a repair or resizing',delivery:'delivery timing'})[key]+'.'))}">Ask the boutique ↗</a>`:''}</details>`).join('')}
      <div class="reading-links">${outside('/pages/faqs','All questions')}${outside('/pages/trust','Trust & safety')}${outside('/pages/contact','Boutique details')}</div>
    </section></div></div>`
}
