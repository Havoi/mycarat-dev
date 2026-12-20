// Optional self-contained review copy. Shopify continues to serve the regular assets.
const fs = require('node:fs')
const path = require('node:path')
const {build} = require('esbuild')
const {render} = require('./preview.cjs')
const dir = path.resolve(__dirname, '..')
const file = name => path.join(dir,'assets',name)
const read = name => fs.readFileSync(name,'utf8')
function encode(name) {
  const type = name.endsWith('.woff2') ? 'font/woff2' : 'image/webp'
  return 'data:'+type+';base64,'+fs.readFileSync(file(name)).toString('base64')
}
const inline = s => s.replace(/(?:\/assets\/|\.\/)([\w.-]+\.(?:webp|woff2))/g,(_,name)=>encode(name))

async function main() {
  const dest = process.argv[2]
  if (!dest || !/\.html$/i.test(dest)) throw new Error('Specify an output HTML path.')
  const {media,products} = await import('../src/catalogue.js')
  const names = new Set(Object.values(media).map(src=>path.basename(src)))
  for (const p of products) for (const finish of p.finishes) for (const shot of finish.images) {
    names.add(path.basename(shot.src))
    if (shot.zoomSrc) names.add(path.basename(shot.zoomSrc))
  }
  // Other editorial files may be addressed outside catalogue.js.
  for (const name of fs.readdirSync(file(''))) {
    if (name.endsWith('.webp') && !/^(?:j-|f-\d+-)/.test(name)) names.add(name)
  }
  const urls = Object.fromEntries([...names].map(n=>[n,encode(n)]))
  const mapper = {
    name:'inline-media',
    setup(builder) {
      builder.onLoad({filter:/[\\/]catalogue\.js$/},({path:f})=>{
        const raw = read(f)
        const contents = raw.replace('export const asset = file => directory + file','export const asset = file => localImages[file]')
        if (raw===contents) throw new Error('Check the portable asset resolver.')
        return {contents,loader:'js'}
      })
    }
  }
  const result = await build({entryPoints:[path.join(dir,'src/storefront.js')],bundle:true,write:false,format:'iife',
    target:['chrome100','safari15.5','firefox105'],charset:'utf8',minify:true,plugins:[mapper]})
  const js = 'const localImages = '+JSON.stringify(urls)+';\n'+result.outputFiles[0].text.replaceAll('</script','<\\/script')
  const css = inline(read(file('bloom.css')))
  const page = inline((await render())
    .replace(/<link rel="(?:preload|canonical)"[^>]*>/g,'')
    .replace(/<link rel="stylesheet"[^>]*>/,()=>'<style>'+css+'</style>')
    .replace(/<script src="\/assets\/bloom\.js" defer><\/script>/,'')
    .replace('data-home="/"','data-home="#/"').replace('data-assets="/assets/"','').replace('href="/"','href="#/"'))
  if (page.includes('src="/assets/')) throw new Error('One or more external assets remain.')
  fs.mkdirSync(path.dirname(path.resolve(dest)),{recursive:true})
  fs.writeFileSync(dest,page.replace('</body>',()=>'<script>'+js+'</script>\n</body>'))
  console.log('Embedded '+names.size+' photographs and illustrations in '+dest)
}
main().catch(e=>{console.error(e);process.exitCode=1})
