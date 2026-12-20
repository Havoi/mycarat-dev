const assert=require('node:assert/strict')
const {render}=require('../scripts/preview.cjs')
const mobile=require('./mobile.cjs')

mobile(async({page,visit,click})=>{
  const legacy={sectionSettings:{
    kicker:'The ring edit',title:'Love in',accent_title:'bloom',accent:'#69427e',button:'Shop rings',
    image:{src:'/assets/legacy-portrait.webp'},picks:'Picked for you',
    rings_link:'/collections/rings',hero_link:'/collections/keepsakes',wallet_heading:'My GoldBack'
  }}
  const markup=await render('index',legacy)
  assert.doesNotMatch(markup,/Love in|69427e|legacy-portrait|Shop rings|Picked for you/)
  assert.match(markup,/href="\/collections\/keepsakes"/)
  assert.match(markup,/href="\/collections\/rings"/)
  assert.match(markup,/data-wallet-title="My GoldBack"/)
  for(const template of ['index','page.golden-hour','page.bloom']){
    const html=await render(template)
    assert.match(html,/class="house-ribbon"/)
    assert.match(html,/Golden <span>Hour Glow/)
    assert.match(html,/glow-wide.webp/)
    assert.match(html,/glow-mobile.webp/)
  }
  await page.addInitScript(()=>window.Shopify={designMode:true})
  await visit('')
  assert.equal(await page.evaluate(()=>location.hash),'')
  for(const title of ['Radiant','Brilliant']){
    const edited=await render('index',{sectionSettings:{
      glow_title:title,glow_accent:'Evenings',glow_kicker:'Gold & diamonds',glow_button:'Explore',
      glow_image:{src:'/assets/glow-consult.webp'},glow_wide:{src:'/assets/glow-desk.webp'},
      glow_picks:'Our selection',wallet_heading:'My GoldBack',gifts_link:'/pages/gifts',
      rings_link:'/collections/rings',bands_link:'/collections/bands',hide_header:title==='Radiant'
    }})
    await page.evaluate(source=>{
      const fragment=new DOMParser().parseFromString(source,'text/html')
      const replacement=fragment.querySelector('#shopify-section-bloom')
      document.querySelector('#shopify-section-bloom').replaceWith(replacement)
      replacement.dispatchEvent(new CustomEvent('shopify:section:load',{bubbles:true}))
    },edited)
    assert.equal(await page.locator('h1').first().textContent(),title+' Evenings')
    assert.equal(await page.locator('.site-header').isVisible(),title==='Brilliant')
    assert.equal(await page.locator('.story-portrait img').getAttribute('src'),'/assets/glow-consult.webp')
    assert.match(await page.locator('.story-portrait source').getAttribute('srcset'),/glow-desk.webp/)
    assert.equal(await page.locator('.hg-picks h2').innerText(),'Our selection')
    assert.equal(await page.locator('.hg-picks [data-piece-link]').count(),4)
    assert.match(await page.locator('.hg-atelier').innerText(),/My GoldBack/)
    assert.equal(await page.locator('.hg-keepsake a').getAttribute('href'),'/pages/gifts')
    assert.equal(await page.locator('.hg-categories a').last().getAttribute('href'),'/collections/bands')
    assert.equal(await page.locator('.tab-bar').count(),1)
    await click('[data-step="1"]')
    assert.equal(await page.locator('.campaign').getAttribute('data-index'),'1')
    await click('[data-step="-1"]')
    assert.equal(await page.locator('.campaign').getAttribute('data-index'),'0')
  }
  await visit('pages/consult?preview_theme_id=100&_fd=0&pb=0&_ab=1&_sc=1')
  await click('.wordmark')
  await page.waitForSelector('.story-portrait h1')
  assert.equal(new URL(page.url()).searchParams.get('preview_theme_id'),'100')
})
