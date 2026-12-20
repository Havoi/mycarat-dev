// Only animate an already decoded catalogue image. The destination is usable
// immediately, including in browsers without Web Animations.
const motion = matchMedia('(prefers-reduced-motion: no-preference)')
let animation, originalOpacity
let from

export function rememberPhoto(link) {
  from = null
  if (!motion.matches || !link.matches('[data-piece-link]') || link.closest('[data-ring-closeup]')) return
  const photo = link.querySelector('.piece-card__image img')
  if (!photo?.complete || !photo.naturalWidth) return
  const box = photo.getBoundingClientRect()
  if (box.bottom < 80 || box.y > innerHeight - 60) return
  from = {src:photo.src,box,at:performance.now()}
}

export function stopPhotoMotion() {
  animation?.cancel()
  originalOpacity?.cancel()
}

export function revealPhoto(view) {
  const start = from
  from = null
  if (!start || !motion.matches || performance.now()-start.at > 700) return
  const photo = view.querySelector('.gallery__frame img')
  if (!photo?.animate || photo.src !== start.src || !photo.complete || !photo.naturalWidth) return
  const end = photo.getBoundingClientRect()
  if (!end.width || !end.height) return
  const box = start.box
  const floating = photo.cloneNode()
  floating.className = 'glow-transition-photo'
  floating.alt = ''
  floating.setAttribute('aria-hidden','true')
  Object.assign(floating.style, {
    top:end.top+'px',left:end.left+'px',width:end.width+'px',height:end.height+'px',
    objectFit:photo.classList.contains('on-model') ? 'cover' : 'contain'
  })
  const dx = box.x + box.width/2 - end.x - end.width/2
  const dy = box.y + box.height/2 - end.y - end.height/2
  const scale = Math.min(box.width,box.height)/Math.min(end.width,end.height)
  document.body.append(floating)
  const timing = {duration:325,easing:'cubic-bezier(.22,.68,.28,1)'}
  const still = photo.animate([{opacity:0},{opacity:0,offset:.7},{opacity:1}], timing)
  originalOpacity = still
  const move = floating.animate([
    {transform:`translate(${dx}px,${dy}px) scale(${scale})`,opacity:1},
    {transform:'none',opacity:1,offset:.88},
    {transform:'none',opacity:0}
  ],timing)
  animation = move
  const clear = () => {
    floating.remove()
    still.cancel()
    if (move === animation) animation = originalOpacity = undefined
    for (const name of ['pointerdown','wheel','keydown','resize']) window.removeEventListener(name,clear)
    if (move.playState === 'running') move.cancel()
  }
  for (const name of ['pointerdown','wheel','keydown','resize']) window.addEventListener(name,clear,{passive:true})
  move.finished.then(clear,clear)
}
