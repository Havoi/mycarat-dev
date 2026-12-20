// Local Liquid smoke-test harness. Only theme assets and rendered routes are served.
const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')
const { Liquid } = require('liquidjs')
const repo = path.resolve(__dirname,'..')
const read = name => fs.readFileSync(path.join(repo,name),'utf8')
const settingsOf = schema => Object.fromEntries((schema.settings || []).filter(s => s.id).map(s => [s.id,s.default ?? '']))
const locale = JSON.parse(read('locales/en.default.json'))
const l = new Liquid({root:path.join(repo,'snippets'),extname:'.liquid',strictFilters:true})
l.registerFilter('image_url',image => image.src || image)
l.registerFilter('image_tag',src => '<img src="' + src + '" alt="">')
l.registerFilter('t',key => key.split('.').reduce((o,p) => o[p],locale))
l.registerFilter('preload_tag',href => '<link rel="preload" href="' + href + '" as="font" type="font/woff2" crossorigin>')
l.registerFilter('asset_url',name => '/assets/' + name)
l.registerFilter('money',value => '₹' + (Number(value)/100).toLocaleString('en-IN'))
l.registerFilter('stylesheet_tag',url => '<link rel="stylesheet" href="' + url + '">')
l.registerFilter('placeholder_svg_tag',()=>'<svg></svg>')
l.registerFilter('default_pagination',()=> '')
// The local fixture fits on a single page. Shopify handles pagination.
const liquid = code => code.replace(/{%\s*(?:end)?paginate\b[^}]*%}/g,'').replace(/{%-?\s*style\s*-?%}/g,'<style>').replace(/{%-?\s*endstyle\s*-?%}/g,'</style>')
const routes = {root_url:'/',cart_url:'/cart',search_url:'/search',all_products_collection_url:'/collections/all',
  account_url:'/account',account_login_url:'/account/login',collections_url:'/collections'}
async function render(name = 'index',overrides = {}) {
  if (!/^[\w.-]+$/.test(name)) throw new Error('Invalid template')
  const template = name==='404' ? {order:[]} : JSON.parse(read('templates/' + name + '.json').replace(/^\s*\/\*[\s\S]*?\*\//,''))
  const settings = JSON.parse(read('config/settings_schema.json')).reduce((acc,s)=>({...acc,...settingsOf(s)}),{})
  const ctx = {settings, template:{suffix:name.split('.')[1]}, shop:{name:'My Carat'},routes, request:{page_type:name.split('.')[0],locale:{iso_code:'en-IN'}},
    page_title:'My Carat',canonical_url:'http://localhost/',page:{title:'About our jewellery',content:'<p>About My Carat</p>',handle:'about'},
    ...overrides}
  let content_for_layout = name==='404' ? await l.parseAndRender(read('templates/404.liquid'),ctx) : ''
  for (const id of template.order) {
    const node = template.sections[id]
    if (node.disabled) continue
    const raw = read('sections/' + node.type + '.liquid')
    const [code,schemaPart] = raw.split(/{%-?\s*schema\s*-?%}/)
    const defaults = schemaPart ? settingsOf(JSON.parse(schemaPart.split(/{%-?\s*endschema\s*-?%}/)[0])) : {}
    const section = {id,settings:{...defaults,...node.settings,...overrides.sectionSettings}}
    const markup = await l.parseAndRender(liquid(code),{...ctx, section})
    content_for_layout += '<div id="shopify-section-'+id+'" class="shopify-section">'+markup+'</div>'
  }
  return l.parseAndRender(liquid(read('layout/theme.liquid')),{...ctx,content_for_layout})
}
function serve() {
  return http.createServer(async (req,res) => {
    try {
      const {pathname,searchParams} = new URL(req.url,'http://localhost')
      const type = {'css':'text/css','js':'text/javascript','webp':'image/webp','woff2':'font/woff2'}
      if (/^\/assets\/[a-zA-Z0-9._-]+\.(css|js|woff2|webp)$/.test(pathname)) {
        const file = path.join(repo,pathname)
        if (!fs.existsSync(file)) { res.writeHead(404); res.end(); return }
        res.writeHead(200,{'Content-Type':type[pathname.split('.').pop()],'Cache-Control':'no-cache'})
        fs.createReadStream(file).pipe(res)
        return
      }
      if (pathname === '/favicon.ico') {res.writeHead(204); res.end(); return}
      const context = {}
      if (searchParams.get('purchase') === 'inline') context.settings = {brand_name:'My Carat',purchase_position:'inline'}
      let name = 'index'
      if (pathname.startsWith('/pages/')) {
        const handle = pathname.slice(7)
        name = /^[a-z-]+$/.test(handle) && fs.existsSync(path.join(repo,'templates','page.'+handle+'.json')) ? 'page.'+handle : 'page'
        context.page = {title:'My Carat',content:'<p>Shopify page</p>',handle}
      } else if (pathname.startsWith('/products/')) {
        name = 'product'
        context.product = {title:'Floral diamond ring',handle:pathname.split('/').pop(),price:3890200,description:'A ring inspired by spring.',available:true,
          featured_image:{src:'/assets/glow-mobile.webp'},media:[]}
      } else if (pathname === '/collections') {
        name = 'list-collections'
        context.collections = []
      } else if (pathname.startsWith('/collections/')) {
        name = 'collection'
        context.collection = {title:'Jewellery',handle:pathname.split('/').pop(),products:[]}
      } else if (pathname === '/cart') name = 'cart'
      else if (pathname === '/search') {name = 'search'; context.search={terms:searchParams.get('q')||'',results:[]}}
      else if (pathname !== '/') name = '404'
      const html = await render(name,context)
      res.writeHead(name === '404' ? 404 : 200, {'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'})
      res.end(html)
    } catch(err) {
      console.error(err)
      res.writeHead(500)
      res.end('Theme rendering failed')
    }
  })
}
module.exports = {serve,render}
if (require.main === module) {
  const port = Number(process.env.PORT || 4391)
  serve().listen(port,'127.0.0.1',()=>console.log('Golden Hour Glow on http://127.0.0.1:'+port))
}
