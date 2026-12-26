import {build} from 'esbuild'
import {mkdir,readdir,readFile,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {TITLE} from '../src/core.js'

process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const test=process.argv.includes('--test')
const root=test?'work/test':'release'
const inline=async(path,type)=>'data:'+type+';base64,'+(await readFile(path)).toString('base64')
async function folder(path,ext,mime) {
  const result={}
  for(const name of (await readdir(path)).sort().filter(n=>n.endsWith(ext)))result[name.slice(0,-ext.length)]=await inline(path+'/'+name,mime)
  return result
}
const data={images:await folder('assets/art','.webp','image/webp'),sounds:await folder('assets/audio','.mp3','audio/mpeg')}
const result=await build({
  entryPoints:['src/main.js'],bundle:true,write:false,format:'iife',charset:'utf8',
  target:['chrome105','safari16','firefox111'],define:{__QA__:String(test)},minify:!test
})
const app=result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')
if(!test&&app.includes('$qa'))throw new Error('QA code leaked into shipping build')
const lic=(await Promise.all(['OFL-NotoSansSC','OFL_MaShanZheng'].map(id=>readFile('assets/fonts/'+id+'.txt','utf8')))).join('\n')
let html=(await readFile('index.html','utf8')).replace('@icon',await inline('desktop/favicon.png','image/png')).replace('@brush',await inline('assets/fonts/brush.woff2','font/woff2')).replace('@post',await inline('assets/fonts/post.woff2','font/woff2'))
html=html.replace('<!--game-->',()=>'<script type="text/plain" id="font-licenses">'+lic+'</script>\n<script>window.$mail='+JSON.stringify(data)+';\n'+app+'</script>')
await mkdir(root,{recursive:true})
const target=root+'/'+TITLE+'.html'
await writeFile(target,html)
console.log(target,Buffer.byteLength(html),'bytes,',Object.keys(data.images).length,'images,',Object.keys(data.sounds).length,'tracks')
