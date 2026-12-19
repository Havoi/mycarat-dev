const {chromium,webkit} = require('playwright')
const assert = require('node:assert/strict')
const {serve} = require('../scripts/preview.cjs')
const path = require('node:path')
const fs = require('node:fs')
const engine = process.env.ENGINE || 'chromium'
const ring = 'baguette-brilliance-half-eternity-ring'

async function run() {
  const server = serve()
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve))
  const base = 'http://127.0.0.1:' + server.address().port + '/'
  const browser = await (engine==='webkit'?webkit:chromium).launch({headless:true,...(engine==='chrome'?{channel:'chrome'}:{})})
  const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce',hasTouch:true})
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  page.on('response',response=>{if(response.status()>=400) errors.push(response.status()+' '+response.url())})
  page.on('console',m=>{if(m.type()==='error') errors.push(m.text().slice(0,240))})
  const visit = async route => {await page.goto(base+route); await page.waitForSelector('body[data-page]');await page.waitForTimeout(70)}
  const click = selector => page.locator(selector).first().click()
  const text = selector => page.locator(selector).first().innerText()
  const shot = async (name,fullPage=false)=>{
    const out=process.env.BLOOM_SHOTS
    if(!out) return
    fs.mkdirSync(out,{recursive:true})
    await page.evaluate(()=>document.fonts.ready)
    await page.screenshot({path:path.join(out,name+'.jpg'),quality:90,fullPage})
  }
  page.setDefaultTimeout(5000)
  try {
    const templates=fs.readdirSync(path.join(__dirname,'..','templates')).filter(name=>name.startsWith('page.')&&name.split('.').length===3)
    const targets=templates.map(name=>'/pages/'+name.split('.')[1])
    for(const target of [...targets,'/cart','/collections/all','/collections/rings','/collections','/products/'+ring,'/products/extra-design','/search?q=halo','/pages/our-story']){
      await visit(target.slice(1))
      const source=await page.evaluate(()=>document.body.dataset.page)
      assert.ok(!['missing',undefined].includes(source),target)
      assert.ok(await page.locator('main h1:visible').count(),target)
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth),target)
      if (target==='/cart') assert.equal(source,'bag')
      if (target.endsWith(ring)) assert.equal(source,'piece')
      if (target==='/search?q=halo') assert.equal(await page.inputValue('#collection-query'),'halo')
      if (target==='/pages/our-story'||target.endsWith('extra-design')) assert.equal(source,'native')
      if (target==='/pages/bloom') assert.equal(source,'entrance')
      if (target==='/pages/wallet') assert.equal(source,'wallet')
      if (target==='/collections/rings') assert.equal(source,'table')
    }
    await visit('pages/exchange')
    await click('.wordmark')
    await page.waitForSelector('.campaign')
    await visit('pages/bloom')
    await click('.story-muse a')
    await page.waitForSelector('.table-view')
    console.log(targets.length+' alternate page templates and direct Shopify routes verified')
    assert.deepEqual(errors,[])
    console.log('PASS',engine)
  } catch(error) {
    console.log(page.url(),errors,(await text('body')).slice(0,1200))
    await shot('error')
    throw error
  } finally {
    await browser.close()
    server.close()
  }
}
run().catch(e=>{console.error(e);process.exitCode=1})
