// Exercise the shipping HTML using only pointer/keyboard input and visible UI.
// The replay clock lets every event settle for the same number of frames.
import { strict as assert } from 'node:assert'
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { TITLE } from '../src/core.js'
import { loadReplay } from './playback.mjs'

const channel=process.env.PW_CHANNEL||'chrome'
const file='release/'+TITLE+'.html',out='work/remap/'+channel
const report={channel,sha256:createHash('sha256').update(await readFile(file)).digest('hex'),
  checks:[],screens:[],errors:[],requests:[]}
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel,args:['--mute-audio']})
const page=await browser.newPage({viewport:{width:1280,height:720}})
page.on('pageerror',e=>report.errors.push(e.message))
page.on('request',r=>{if(/^https?:/.test(r.url()))report.requests.push(r.url().slice(0,64))})
const frames=n=>page.evaluate(count=>{for(let i=0;i<count;i++)window.drawNext()},n)
const check=async (pattern,action)=>{
  const label=await page.locator('#live').textContent()
  report.checks.push([action,label])
  assert.match(label,pattern,action+' → '+label)
}
const key=async (code,expected)=>{
  await page.keyboard.press(code)
  await frames(16)
  if(expected)await check(expected,code)
}
const click=async (x,y,expected)=>{
  await page.mouse.click(x,y)
  await frames(16)
  if(expected)await check(expected,'click '+x+','+y)
}
const snap=async id=>{
  await page.screenshot({path:out+'/'+id+'.png'})
  report.screens.push(id)
}
const boot=async (reload=false)=>{
  await loadReplay(page,reload?null:pathToFileURL(file),{events:[],frames:0})
  await frames(30)
}
const playing=/^雾灯渡/,map=/^map\b/,paused=/^pause\b/,editing=/^bindings\b/,settings=/^settings\b/
const mapRow=209+4*51,pauseRow=209+5*51
async function fromPause(){
  for(let i=0;i<3;i++)await key('ArrowDown')
  await check(/pause 游戏设置/,'pause menu')
  await key('Enter',settings)
  await key('Enter',editing)
}
async function resume(){
  await key('Escape',settings)
  await key('Escape',paused)
  await key('Escape',playing)
}
try{
  await boot()
  await check(/home 开始历险/,'fresh profile')
  await click(295,520,settings)
  await snap('settings')
  await click(765,192,editing)
  await snap('default')
  await click(940,mapRow)
  await snap('capture')
  await key('g',editing)
  await click(940,pauseRow)
  await key('p',editing)
  await click(1055,mapRow)
  await key('h',editing)
  await click(1055,pauseRow)
  await key('q',editing)
  await frames(116)
  await snap('custom')

  // Cancel a pending conflict. Reload without leaving settings to verify
  // that only accepted changes survive, even without an explicit save.
  await click(940,mapRow)
  await key('p')
  await snap('conflict')
  await key('Escape',editing)
  await boot(true)
  await check(/home 开始历险/,'reload')
  await key('Enter',/^intro/)
  await key('Escape',playing)
  await frames(98)
  await snap('hud')
  await key('Tab',playing)
  await key('m',playing)
  await key('g',map)
  await key('h',playing)
  await key('q',paused)
  await key('Escape',playing)
  await key('p',paused)

  // Accept the same conflict during play. Both affected actions must still
  // work, and neither secondary binding should have changed.
  await fromPause()
  await click(940,mapRow)
  await key('p')
  await click(772,427,editing)
  await frames(116)
  await snap('swapped')
  await resume()
  await key('p',map)
  await key('h',playing)
  await key('g',paused)
  await key('Escape',playing)
  await key('q',paused)

  await fromPause()
  await click(773,589)
  await snap('reset-confirm')
  await click(772,427,editing)
  await frames(116)
  await snap('restored')
  await resume()
  await boot(true)
  await check(/home 继续历险/,'reload after reset')
  await key('Enter',playing)
  for(const old of ['p','g','h','q'])await key(old,playing)
  await key('Tab',map)
  await key('m',playing)
  await key('Escape',paused)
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
