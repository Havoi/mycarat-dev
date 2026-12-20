const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const mobile=require('./mobile.cjs')

// The original feed contains photos whose filenames do not match the metal.
// Test the displayed pixels on the reviewed reference piece, as well as links.
mobile(async ({page,visit,click,shot})=>{
  const {products}=await import('../src/catalogue.js')
  let count=0
  for (const p of products) {
    const variants=new Set()
    for (const f of p.finishes) {
      assert.ok(f.variantId && !variants.has(f.variantId),p.id)
      variants.add(f.variantId)
      assert.ok(f.images.length,p.id)
      for (const image of f.images) {
        for (const file of [image.src,image.zoomSrc].filter(Boolean)) {
          const bytes=fs.readFileSync(path.resolve(__dirname,'..',file))
          assert.equal(bytes.toString('ascii',8,12),'WEBP',file)
          count++
        }
      }
    }
  }
  const piece='eternal-grace-solitaire-ring'
  const card='#tray-results [data-product="'+piece+'"]'
  const image=selector=>page.locator(selector).first()
  const src=selector=>image(selector).evaluate(async img=>{img.loading='eager';await img.decode();return img.src})
  const metal=selector=>image(selector).evaluate(async img=>{
    img.loading='eager'
    await img.decode()
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=180
    const ctx=canvas.getContext('2d')
    ctx.drawImage(img,0,0,180,180)
    const pixels=ctx.getImageData(0,0,180,180).data
    const warm=[]
    for(let i=0;i<pixels.length;i+=4){
      const r=pixels[i],g=pixels[i+1],b=pixels[i+2]
      if(r-b>42 && r>85 && b<208)warm.push((g-b)/(r-b))
    }
    if(warm.length<100)return 'white'
    const sorted=warm.sort((a,b)=>a-b)
    return sorted[Math.floor(sorted.length/2)]>.555?'yellow':'rose'
  })
  await visit('#/table/all?edit=golden-hour')
  const tile=card+' .piece-card__image img'
  await image(tile).scrollIntoViewIfNeeded()
  assert.equal(await metal(tile),'yellow')
  await click(card+' [data-colour=rose]')
  const rose=await src(tile)
  assert.equal(await metal(tile),'rose')
  await click(card+' .card-open')
  assert.equal(await src('.quick-photo img'),rose)
  await click('[data-finish=white]')
  assert.equal(await metal('.quick-photo img'),'white')
  await click('[data-details]')
  await page.waitForSelector('.gallery__frame')
  assert.equal(await metal('.gallery__frame img'),'white')
  await click('[data-metal=rose]')
  assert.equal(await src('.gallery__frame img'),rose)
  await click('.gallery__frame')
  assert.equal(await metal('.photo-dialog__viewport img'),'rose')
  await click('.close-photo')
  await click('.save-piece')
  await click('.header-shortlist')
  assert.equal(await src('.shortlist-item .piece-card__image img'),rose)
  await click('[data-to-bag]')
  await click('.shortlist-tools a[href="#/bag"]')
  assert.equal(await src('.commerce-line__photo img'),rose)
  await click('[data-edit-line]')
  assert.equal(await src('.gallery__frame img'),rose)
  await visit('#/piece/cascading-bloom-cluster-ring')
  await page.waitForSelector('#product-name:has-text("Cascading Bloom")')
  await click('[data-view="1"]')
  await click('[data-metal=white]')
  assert.equal(await image('.gallery__frame').getAttribute('data-photo-index'),'1')
  assert.equal(await metal('.gallery__frame img'),'white')
  await page.setViewportSize({width:320,height:568})
  await visit('#/piece/cushion-halo-solitaire-ring-34')
  await page.waitForSelector('.photo-reference:visible')
  await shot('shared-photo')
  await click('[data-metal=white]')
  assert.ok(await image('.photo-reference').isHidden())
  console.log('Verified '+count+' local photo files, metal colours, zoom, shortlist, bag and edit continuity')
})
