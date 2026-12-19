import {icon, sheet, escapeHTML as esc, isModelView} from './view.js'

const loadPhoto = async src => {
  const img=new Image()
  if (!src.startsWith('blob:') && !src.startsWith('data:')) img.crossOrigin='anonymous'
  img.src=src
  await img.decode()
  if (!img.naturalWidth || !img.naturalHeight) throw new Error('No image')
  return img
}

// Isolate the catalogue object on its plain studio background in a local canvas.
// Adjust only edge-connected white pixels to preserve highlights inside diamonds.
function studioLayer(image,kind) {
  const canvas=document.createElement('canvas')
  const w=canvas.width=Math.min(image.naturalWidth,1000)
  const h=canvas.height=Math.round(w*image.naturalHeight/image.naturalWidth)
  const ctx=canvas.getContext('2d')
  ctx.drawImage(image,0,0,w,h)
  const data=ctx.getImageData(0,0,w,h), pixels=data.data
  const background=new Uint8Array(w*h)
  const queue=new Uint32Array(w*h)
  let end=0
  function mark(i){
    if (i<0||i>=w*h||background[i])return
    const j=i*4
    const r=pixels[j],g=pixels[j+1],b=pixels[j+2]
    if(pixels[j+3] && (Math.min(r,g,b)<207||Math.max(r,g,b)-Math.min(r,g,b)>18))return
    background[i]=1; queue[end++]=i
  }
  for (let x=0;x<w;x++){mark(x);mark(w*(h-1)+x)}
  for (let y=0;y<h;y++){mark(y*w);mark((y+1)*w-1)}
  for(let pointer=0;pointer<end;pointer++){
    const i=queue[pointer]
    mark(i-w);mark(i+w)
    if(i%w<w-1)mark(i+1)
    if(i%w>0)mark(i-1)
  }
  if(end<.12*w*h)return null
  let x0=w,x1=0,y0=h,y1=0
  for(let i=0;i<w*h;i++){
    const j=i*4
    if(background[i]) {
      pixels[j+3]=Math.min(pixels[j+3],Math.max(0,244-pixels[j+1]))
    }else if(pixels[j+3]>90){
      const x=i%w,y=Math.floor(i/w)
      x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1)
    }
  }
  if(x1<=x0||y1<=y0)return null
  // A pair of studs is photographed together. Keep one for the ear.
  if(kind==='earrings'){
    const middle=Math.floor((x0+x1)/2)
    let span=0
    for(let y=y0;y<=y1;y++) if(!background[y*w+middle])span++
    if(span<(y1-y0)*.1)x1=middle
  }
  for(let i=0;i<w*h;i++){
    const j=i*4
    if ((kind==='rings'||kind==='bracelets')&&Math.min(pixels[j],pixels[j+1],pixels[j+2])>248)pixels[j+3]=50
  }
  ctx.putImageData(data,0,0)
  return {canvas,x0,y0,w:x1-x0+1,h:y1-y0+1}
}

export function tryOn(container,product,{metal}) {
  const finish=product.finishes.find(f=>f.id===metal) || product.finishes[0]
  const studio=finish.images.find(img=>!isModelView(img.label))
  const area=({rings:'hand',earrings:'ear',bracelets:'wrist'})[product.type] || 'neckline'
  const variant=new URL(product.source)
  variant.searchParams.set('variant',finish.variantId)
  variant.hash='mc-tryon-open'
  const dialog=sheet(container,'Virtual try-on','try-panel',`
    <div class="panel-piece"><img width="74" height="74" src="${finish.images[0].src}" alt="">
      <div><h3>${esc(product.name)}</h3><p>${esc(finish.label)}</p></div></div>
    <div class="try-guide"><p>Photograph your ${area} in natural light. ${studio?'Move the jewellery into place with your finger or the arrow keys.':'Compare your photo alongside the model shot.'}</p></div>
    <div class="try-stage" hidden><canvas width="900" height="900" tabindex="0" role="img" aria-label="Jewellery preview. Use arrow keys to move the piece."></canvas></div>
    <p class="try-progress" role="status"></p>
    <div class="try-controls" hidden>
      <label>Scale<input type="range" data-scale min="5" max="120" step="1"></label>
      <label>Angle<input type="range" data-angle min="-180" max="180" step="1" value="0"></label>
      <button class="link-button" type="button" data-reset>Reset position</button>
    </div>
    <input type="file" id="try-camera" accept="image/*" capture="user" hidden>
    <input type="file" id="try-local" accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif,.webp,.heic,.heif" hidden>
    <div class="try-select">
      <button type="button" class="button" data-camera>${icon('camera',18)}Take photo</button>
      <button type="button" class="button button--outline" data-file>Choose photo</button>
    </div>
    <p class="small-print">A styling preview only. It won’t measure fit. Your photo stays on this device and is released when you close the preview.</p>
    <a class="text-link" href="${esc(variant.href)}" target="_blank" rel="noopener noreferrer">Open My Carat’s try-on ↗</a>`)
  const get=sel=>dialog.querySelector(sel)
  const canvas=get('canvas'),ctx=canvas.getContext('2d'),progress=get('.try-progress')
  const scale=get('[data-scale]'),angle=get('[data-angle]')
  let photo,reference,layer,revision=0,point={x:450,y:450},active=false
  const blobs=new Set()
  const cover=(image,x,y,w,h)=>{
    const factor=Math.min(image.naturalWidth/w,image.naturalHeight/h)
    const iw=w*factor,ih=h*factor
    ctx.drawImage(image,(image.naturalWidth-iw)/2,(image.naturalHeight-ih)/2,iw,ih,x,y,w,h)
  }
  function paint(){
    if(!photo)return
    ctx.clearRect(0,0,900,900)
    if(!layer){
      cover(photo,0,0,446,900);cover(reference,454,0,446,900)
      return
    }
    cover(photo,0,0,900,900)
    const width=Number(scale.value)*9,height=width*layer.h/layer.w
    ctx.save()
    ctx.translate(point.x,point.y);ctx.rotate(Number(angle.value)*Math.PI/180)
    ctx.shadowColor='#24160566';ctx.shadowBlur=5;ctx.shadowOffsetY=3
    ctx.drawImage(layer.canvas,layer.x0,layer.y0,layer.w,layer.h,-width/2,-height/2,width,height)
    ctx.restore()
  }
  function reset(){
    point={x:450,y:450}
    angle.value='0'
    scale.value=String(({rings:18,earrings:14,bracelets:47})[product.type]||56)
    paint()
  }
  const position=(x,y)=>{
    point={x:Math.max(0,Math.min(900,x)),y:Math.max(0,Math.min(900,y))}
    paint()
  }
  const move=e=>{
    const box=canvas.getBoundingClientRect()
    position((e.clientX-box.left)*900/box.width,(e.clientY-box.top)*900/box.height)
  }
  canvas.onpointerdown=e=>{
    if(!layer||!e.isPrimary)return
    canvas.setPointerCapture(e.pointerId);active=true;move(e)
  }
  canvas.onpointermove=e=>{if(active && e.isPrimary)move(e)}
  canvas.onpointerup=canvas.onlostpointercapture=canvas.onpointercancel=()=>{active=false}
  canvas.onkeydown=e=>{
    if(!layer || !['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))return
    e.preventDefault()
    const d=e.shiftKey?30:6
    position(point.x+({'ArrowRight':d,'ArrowLeft':-d}[e.key]||0),point.y+({'ArrowDown':d,'ArrowUp':-d}[e.key]||0))
  }
  scale.oninput=angle.oninput=paint
  get('[data-reset]').onclick=reset
  get('[data-camera]').onclick=()=>get('#try-camera').click()
  get('[data-file]').onclick=()=>get('#try-local').click()
  if(area!=='ear'&&area!=='neckline')get('#try-camera').setAttribute('capture','environment')
  async function pick(e){
    const file=e.target.files[0];e.target.value=''
    if(!file)return
    const current=++revision
    // A native file chooser can omit the MIME type for a local WebP or HEIC file.
    const extension=file.name.split('.').pop().toLowerCase()
    const untyped=!file.type||file.type==='application/octet-stream'
    const mime=untyped?'image/'+(extension==='jpg'?'jpeg':extension):file.type
    if(!/^image\/(jpeg|png|webp|avif|heic|heif)$/.test(mime)||!file.size||file.size>16*1024*1024){
      progress.textContent='Choose a JPG, PNG or WebP image under 16 MB.'
      return
    }
    progress.textContent='Preparing your preview…'
    const url=URL.createObjectURL(untyped?new Blob([file],{type:mime}):file);blobs.add(url)
    try{
      const [image,catalogue]=await Promise.all([loadPhoto(url),loadPhoto((studio||finish.images[0]).src)])
      if(revision!==current||!dialog.open)return
      photo=image;reference=catalogue
      try {layer=studio && studioLayer(reference,product.type)} catch {layer=null}
      get('.try-stage').hidden=false;get('.try-guide').hidden=true
      get('.try-controls').hidden=!layer
      get('[data-file]').textContent='Change photo'
      progress.textContent=layer?'Drag to position, then adjust scale and angle.':'Side-by-side preview with the catalogue photo.'
      reset();canvas.focus({preventScroll:true});dialog.scrollTop=0
    }catch{
      if(revision===current)progress.textContent='We couldn’t open that photo. Try a smaller JPG or PNG.'
    }finally{URL.revokeObjectURL(url);blobs.delete(url)}
  }
  get('#try-camera').onchange=get('#try-local').onchange=pick
  dialog.addEventListener('close',()=>{
    revision++;photo=reference=layer=null
    for(const url of blobs)URL.revokeObjectURL(url)
    blobs.clear();canvas.width=1
  },{once:true})
}
