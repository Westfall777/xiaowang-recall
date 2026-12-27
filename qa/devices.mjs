// Smoke-test a second control layout, focus handling and the gamepad API.
import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { mkdir, writeFile, readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { createHash } from 'node:crypto'
import { TITLE } from '../src/core.js'
const channel=process.env.PW_CHANNEL||'chrome'
const output='work/devices/'+channel
const file='release/'+TITLE+'.html'
const report={channel,sha256:createHash('sha256').update(await readFile(file)).digest('hex'),errors:[],unexpected:[]}
await mkdir(output,{recursive:true})
const browser=await chromium.launch({channel,args:['--mute-audio']})
const page=await browser.newPage({viewport:{width:1280,height:720}})
page.on('pageerror',e=>report.errors.push(e.message))
page.on('request',r=>{if(/^https?:/.test(r.url()))report.unexpected.push(r.url().slice(0,48))})
await page.addInitScript(()=>{
  const controller=window.simulated={connected:true,mapping:'standard',axes:[0,0],
    buttons:Array.from({length:17},()=>({pressed:false}))}
  Object.defineProperty(navigator,'getGamepads',{value:()=>[controller]})
  const test=window.measure={decoded:[],peak:0}
  // Monitor the existing mix before the output device. Do not record external sound.
  const Audio=window.AudioContext
  if(Audio)window.AudioContext=class extends Audio {
    constructor(config){super(config);test.ctx=this}
    async decodeAudioData(data){
      const track=await super.decodeAudioData(data)
      test.decoded.push(Number(track.duration.toFixed(2)))
      return track
    }
    createDynamicsCompressor(){
      const bus=super.createDynamicsCompressor(),probe=this.createAnalyser()
      bus.connect(probe)
      const seq=new Float32Array(1024)
      const sample=()=>{
        probe.getFloatTimeDomainData(seq)
        for(const v of seq)test.peak=Math.max(test.peak,Math.abs(v))
        requestAnimationFrame(sample)
      }
      requestAnimationFrame(sample)
      return bus
    }
  }
})
const tick=ms=>page.waitForTimeout(ms)
const read=()=>page.locator('#live').textContent()
const key=async name=>{await page.keyboard.press(name,{delay:34});await tick(210)}
const pad=async id=>{
  await page.evaluate(i=>window.simulated.buttons[i].pressed=true,id)
  await tick(95)
  await page.evaluate(i=>window.simulated.buttons[i].pressed=false,id)
  await tick(201)
}
const boot=async()=>{
  await page.goto(pathToFileURL(file).href)
  await page.waitForSelector('canvas[data-ready]')
  await tick(370)
}
try{
  await boot()
  await page.mouse.click(295,520)
  await tick(280);assert.match(await read(),/settings 操作方案/)
  await key('ArrowRight')
  await key('ArrowLeft')
  await key('s');assert.match(await read(),/音乐音量/)
  await key('a')
  await key('s');await key('d')
  await key('s');await key('d')
  await key('s');await key('s');await key('d')
  const prefs=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('midnight-mail/preferences-v1')))
  report.controls=await prefs()
  assert.deepEqual(report.controls,{music:6,fx:9,alt:true,tips:true,shake:false,gentle:true})
  await key('Escape')
  await key('k');assert.match(await read(),/intro/)
  await pad(9);assert.match(await read(),/雾灯渡/)
  await page.keyboard.down('d');await tick(355);await page.keyboard.up('d')
  await key('e')
  const save=await page.evaluate(()=>JSON.parse(localStorage.getItem('midnight-mail/save-v1')))
  assert.ok(save.gentle)
  assert.deepEqual(save.point,[262,589])
  await page.keyboard.down('k');await tick(220);await key('j');await page.keyboard.up('k')
  await key('l');await key('i')
  await pad(8);assert.match(await read(),/map/)
  await pad(8);assert.match(await read(),/雾灯渡/)
  await pad(9);assert.match(await read(),/pause 继续游戏/)
  await pad(13);assert.match(await read(),/pause 夜邮城图/)
  await pad(0);assert.match(await read(),/map/)
  await pad(2);assert.match(await read(),/pause/)
  await pad(0);assert.match(await read(),/雾灯渡/)
  report.simulatedPad=true
  report.audio=await page.evaluate(()=>({
    decoded:measure.decoded.sort((a,b)=>a-b),peak:measure.peak,state:measure.ctx?.state}))
  assert.equal(report.audio.decoded.length,6)
  assert.equal(report.audio.state,'running')
  assert.ok(report.audio.peak>.01&&report.audio.peak<=1)
  await page.keyboard.down('a')
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
  await tick(250)
  await page.keyboard.up('a')
  report.blur=await read()
  assert.match(report.blur,/pause/)
  assert.equal(await page.evaluate(()=>measure.ctx.state),'suspended')
  await key('k')
  assert.equal(await page.evaluate(()=>measure.ctx.state),'running')
  await page.reload()
  await page.waitForSelector('canvas[data-ready]')
  await tick(290)
  assert.deepEqual(await prefs(),report.controls)
  assert.match(await read(),/继续历险/)
  assert.equal(report.errors.length+report.unexpected.length,0)
  console.log(JSON.stringify(report))
}finally{
  await writeFile(output+'/report.json',JSON.stringify(report,null,2))
  await browser.close()
}
