import {build} from 'esbuild'
import {readFile, writeFile} from 'node:fs/promises'

const [html, css, js, license] = await Promise.all([
  readFile('src/index.html', 'utf8'), readFile('src/style.css', 'utf8'),
  build({entryPoints:['src/main.js'], write:false, bundle:true, minify:true, target:'es2020'}),
  readFile('node_modules/three/LICENSE','utf8')
])
const page = html.replace('/*CSS*/', () => css)
  .replace('/*JS*/', () => js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'))
  .replace('</html>', () => '<!-- Three.js\n' + license + '-->\n</html>')
await writeFile('index.html', page)
console.log('Built standalone index.html (' + Math.round(Buffer.byteLength(page)/1024) + ' KiB)')
