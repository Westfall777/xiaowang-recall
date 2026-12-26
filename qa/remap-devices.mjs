// Verify device-specific remaps in the shipping HTML. Only the gamepad hardware
// and frame clock are simulated. State checks use the live label and canvas.
import { strict as assert } from 'node:assert'
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { TITLE } from '../src/core.js'
import { loadReplay } from './playback.mjs'

const channel=process.env.PW_CHANNEL||'chrome'
const file='release/'+TITLE+'.html',out='work/remap-devices/'+channel
const report={channel,simulatedPad:true,sha256:createHash('sha256').update(await readFile(file)).digest('hex'),
  checks:[],highlights:{},screens:[],errors:[],requests:[]}
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel,args:['--mute-audio']})
const page=await browser.newPage({viewport:{width:1280,height:720}})
page.on('pageerror',e=>report.errors.push(e.message))
page.on('request',r=>{if(/^https?:/.test(r.url()))report.requests.push(r.url().slice(0,64))})
await page.addInitScript(()=>{
  const pad=window.simulated={connected:true,mapping:'standard',axes:[0,0],
    buttons:Array.from({length:17},()=>({pressed:false}))}
  Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]})
})
const frames=n=>page.evaluate(count=>{for(let i=0;i<count;i++)window.drawNext()},n)
const boot=async reload=>{
  await loadReplay(page,reload?null:pathToFileURL(file),{events:[],frames:0})
  await frames(25)
}
async function check(action,pattern){
  const label=await page.locator('#live').textContent()
  report.checks.push([action,label])
  assert.match(label,pattern,action+' → '+label)
}
async function key(code,pattern){
  await page.keyboard.press(code)
  await frames(14)
  if(pattern)await check(code,pattern)
}
async function click(x,y,pattern,button='left'){
  await page.mouse.click(x,y,{button})
  await frames(14)
  if(pattern)await check(button+' '+x+','+y,pattern)
}
async function hold(ids,n=4){
  await page.evaluate(active=>window.simulated.buttons.forEach((b,i)=>b.pressed=active.includes(i)),ids)
  await frames(n)
}
async function tap(id,pattern){
  await hold([id])
  await hold([],12)
  await check('pad '+id,pattern)
}
async function snap(id){
  await page.screenshot({path:out+'/'+id+'.png'})
  report.screens.push(id)
}
async function lit(id,expected){
  // Sample inside each keycap, clear of text and borders. Lit keys are gold,
  // inactive keys blue. Check every cap so leaks across devices fail the test.
  const actual=await page.evaluate(()=>{
    const ctx=document.querySelector('canvas').getContext('2d')
    const labels=['left','right','up','down','jump','hit','dash','heal','cast','talk','map','pause']
    const active=[]
    for(let i=0;i<12;i++)for(let slot=0;slot<2;slot++){
      const x=(i<6?460:940)+slot*115,y=209+i%6*51
      const [r,g,b]=ctx.getImageData(x-38,y-9,1,1).data
      if(r>g&&g>b)active.push(labels[i]+(slot?'-alt':''))
    }
    return active
  })
  report.highlights[id]=actual
  assert.deepEqual(actual,expected,id)
}
const play=/^雾灯渡/,map=/^map\b/,pause=/^pause\b/,testing=/按键测试/,capture=/请按下新键/
const mapY=209+4*51,pauseY=209+5*51
try{
  await boot(false)
  await click(295,520,/^settings/)
  await click(765,192,/^bindings/)
  await click(940,mapY,capture)
  await tap(10,capture)
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
  await frames(5)
  await check('blur cancelled capture',/城图 主键 Tab/)

  await click(1055,mapY,capture)
  await click(772,436,/城图 副键 —/)
  await click(940,mapY,capture)
  await click(640,330,/城图 主键 鼠标右/,'right')
  await click(940,pauseY,capture)
  await click(640,330,/暂停 主键 鼠标中/,'middle')
  await click(460,pauseY,capture)
  await click(640,330,/挥笔 主键 鼠标左/)
  await click(520,589,testing)
  await lit('idle',[])
  await page.mouse.move(640,332)
  await page.keyboard.down('ArrowRight')
  await page.keyboard.down('z')
  await page.mouse.down({button:'left'})
  await page.mouse.down({button:'right'})
  await hold([1])
  await lit('keyboard-mouse',['right','jump','hit','map'])
  await snap('keyboard-mouse')
  await page.mouse.up({button:'right'})
  await hold([])
  await lit('release-one-button',['right','jump','hit'])
  await page.mouse.up({button:'left'})
  await page.keyboard.up('ArrowRight')
  await page.keyboard.up('z')
  await frames(4)
  await lit('released',[])
  await key('Escape',/^bindings 按键测试$/)

  // Enter capture with A held. A must not be recorded or resubmit a dialog.
  await click(280,589,/^bindings/)
  await page.mouse.move(940,mapY)
  await frames(4)
  await check('standard pad',/城图 主键 View/)
  await hold([0],22)
  await check('A held through capture',capture)
  await hold([])
  await key('g',capture)
  await tap(10,/城图 主键 L3/)
  await click(520,589,testing)
  await page.keyboard.down('z')
  await hold([2,10,14])
  await lit('gamepad',['left','hit','map'])
  await snap('gamepad')
  await page.keyboard.up('z')
  await hold([9],41)
  await lit('short-start',['pause'])
  await hold([9],33)
  await check('long Start exits test',/^bindings 按键测试$/)
  await hold([])

  await boot(true)
  await key('Enter',/^intro/)
  await key('Escape',play)
  await frames(87)
  await key('m',play)
  await key('Tab',play)
  await tap(8,play)
  await click(640,330,map,'right')
  await tap(10,play)
  await snap('gamepad-hud')
  await tap(10,map)
  await key('Escape',play)
  await snap('keyboard-mouse-hud')
  await click(640,330,map,'right')
  await click(640,330,play,'right')
  await click(640,330,pause,'middle')
  await click(640,330,play,'middle')
  await tap(9,pause)

  // Restoring one device must not remove bindings from the other.
  for(let i=0;i<3;i++)await key('ArrowDown')
  await key('Enter',/^settings/)
  await key('Enter',/^bindings/)
  await click(280,589,/^bindings/)
  await click(773,589,/恢复默认按键/)
  await click(772,427,/^bindings/)
  await key('Escape',/^settings/)
  await key('Escape',pause)
  await key('Escape',play)
  await tap(10,play)
  await click(640,330,map,'right')
  await tap(8,play)
  assert.deepEqual(report.errors,[])
  assert.deepEqual(report.requests,[])
  report.passed=true
  console.log(JSON.stringify(report))
}catch(err){
  report.failure=err.message
  await snap('failure').catch(()=>{})
  throw err
}finally{
  await writeFile(out+'/report.json',JSON.stringify(report,null,2))
  await browser.close()
}
