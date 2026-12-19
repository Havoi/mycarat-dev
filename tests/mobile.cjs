const {chromium,webkit} = require('playwright')
const assert = require('node:assert/strict')
const {serve} = require('../scripts/preview.cjs')
const path = require('node:path')
const fs = require('node:fs')
const engine = process.env.ENGINE || 'chromium'
const ring = 'baguette-brilliance-half-eternity-ring'

async function run(test) {
  const server = process.env.BLOOM_BASE_URL ? null : serve()
  if(server) await new Promise(resolve => server.listen(0,'127.0.0.1',resolve))
  const base = process.env.BLOOM_BASE_URL || 'http://127.0.0.1:' + server.address().port + '/'
  let browser, page, shot, text
  const errors=[]
  try {
    browser = await (engine==='webkit'?webkit:chromium).launch({headless:true,...(engine==='chrome'?{channel:'chrome'}:{})})
    page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce',hasTouch:true})
    page.on('pageerror',error=>errors.push(error.message))
    page.on('response',response=>{if(response.status()>=400) errors.push(response.status()+' '+response.url())})
    page.on('console',m=>{if(m.type()==='error') errors.push(m.text().slice(0,240))})
    const visit = async route => {await page.goto(base+route); await page.waitForSelector('body[data-page]');await page.waitForTimeout(70)}
    const click = selector => page.locator(selector).first().click()
    text = selector => page.locator(selector).first().innerText()
    shot = async (name,fullPage=false)=>{
      const out=process.env.BLOOM_SHOTS
      if(!out) return
      fs.mkdirSync(out,{recursive:true})
      await page.evaluate(()=>document.fonts.ready)
      await page.screenshot({path:path.join(out,name+'.jpg'),quality:90,fullPage})
    }
    page.setDefaultTimeout(server?6500:15000)
    await test({page,ring,visit,click,text,shot})
    assert.deepEqual(errors,[])
    console.log('PASS',engine)
  } catch(error) {
    if(page)console.log(page.url(),errors)
    await shot?.('error').catch(()=>{})
    throw error
  } finally {
    await browser?.close()
    server?.close()
  }
}
module.exports = test => run(test).catch(e=>{console.error(e);process.exitCode=1})
