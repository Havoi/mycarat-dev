const fs = require('node:fs')
const path = require('node:path')
const {build, transform} = require('esbuild')
const root = path.resolve(__dirname, '..')
process.chdir(root)

const styles = [
  'styles', 'studios', 'commerce', 'services', 'experience', 'account',
  'theme', 'atelier', 'rewards', 'purchase', 'bloom-detail', 'product-tools', 'golden-hour', 'glow-detail'
]

async function run() {
  const base = {
    minify: true, target: ['chrome100', 'safari15.5', 'firefox105'],
    charset: 'utf8', legalComments: 'none'
  }
  const css = styles.map(sheet => fs.readFileSync('src/' + sheet + '.css','utf8')).join('\n')
  const output = await transform(css,{...base,loader:'css'})
  if (output.warnings.length) throw new Error(JSON.stringify(output.warnings))
  fs.writeFileSync('assets/bloom.css', output.code)
  await build({...base,entryPoints:['src/storefront.js'],bundle:true,format:'iife',
    outfile:'assets/bloom.js', logLevel:'info'})
}
run().catch(error => { console.error(error); process.exitCode = 1 })
