import { chromium } from 'playwright'
import { TITLE } from '../src/core.js'
import { mkdir, writeFile, readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import { strict as assert } from 'node:assert'

const channel=process.env.PW_CHANNEL||'chrome'
const output='work/browser/'+channel
await mkdir(output,{recursive:true})
const errors=[],unexpected=[]
const url=pathToFileURL('release/'+TITLE+'.html').href
const browser=await chromium.launch({channel})
function track(p){
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',req=>{if(!['file:','data:','blob:'].some(prefix=>req.url().startsWith(prefix)))unexpected.push(req.url().slice(0,40))})
}
const report={channel,version:browser.version(),sha256:createHash('sha256').update(await readFile('release/'+TITLE+'.html')).digest('hex'),errors,unexpected}
const inspect=p=>p.locator('#live').textContent()
const read=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('midnight-mail/save-v1')))
const press=async(p,key,ms=200)=>{await p.keyboard.press(key,{delay:37});await p.waitForTimeout(ms)}
const screen=async(p,name)=>p.screenshot({path:output+'/'+name+'.png'})
async function page(options={}) {
  const p=await browser.newPage(options)
  track(p)
  await p.goto(url)
  await p.waitForSelector('canvas[data-ready]',{timeout:11500})
  await p.waitForTimeout(400)
  assert.equal(await p.evaluate(()=>typeof window.$qa),'undefined')
  assert.equal(await p.title(),TITLE)
  return p
}
try{
  const p=await page({viewport:{width:1366,height:768}})
  await screen(p,'title')
  report.title=await inspect(p)
  assert.match(report.title,/开始历险/)
  // Actual browser keyboard events and a clean profile. No physics overrides.
  await press(p,'Enter');await screen(p,'intro')
  assert.match(await inspect(p),/intro/)
  await press(p,'Escape',590)
  assert.equal((await read(p)).at,'pier')
  await screen(p,'pier')
  await p.keyboard.down('ArrowRight')
  await p.waitForTimeout(375)
  await p.keyboard.up('ArrowRight')
  await press(p,'e')
  await screen(p,'save')
  await p.keyboard.down('z');await p.waitForTimeout(235)
  await p.keyboard.press('x');await screen(p,'jump');await p.keyboard.up('z')
  await p.waitForTimeout(290)
  await press(p,'s',40)
  await screen(p,'spell')
  await press(p,'Tab')
  assert.match(await inspect(p),/map/)
  await screen(p,'map')
  await press(p,'Tab')
  await press(p,'Escape')
  assert.match(await inspect(p),/pause/)
  await press(p,'ArrowDown')
  await press(p,'ArrowDown')
  await press(p,'Enter')
  assert.match(await inspect(p),/guide/)
  await press(p,'Escape')
  await press(p,'ArrowDown')
  await press(p,'ArrowDown')
  await press(p,'ArrowDown')
  await press(p,'ArrowDown')
  await press(p,'Enter')
  assert.match(await inspect(p),/album 下一张/)
  await press(p,'ArrowLeft')
  await screen(p,'album-locked')
  await press(p,'Escape')
  await press(p,'Escape')
  assert.match(await inspect(p),/雾灯渡/)
  const orig=await read(p)
  await p.reload();await p.waitForSelector('canvas[data-ready]')
  await p.waitForTimeout(400)
  assert.match(await inspect(p),/继续历险/)
  await press(p,'Enter',450)
  assert.match(await inspect(p),/雾灯渡/)
  report.resumed={before:orig.at,after:(await read(p)).at,point:orig.point}
  assert.deepEqual(report.resumed.point,[262,589])
  assert.deepEqual((await read(p)).point,orig.point)
  await p.keyboard.down('ArrowRight')
  await p.waitForTimeout(3250)
  await p.keyboard.up('ArrowRight')
  await screen(p,'after-walk')
  await p.close()
  const mobile=await page({viewport:{width:844,height:390},hasTouch:true,isMobile:true,deviceScaleFactor:2})
  const tap=async(x,y)=>{
    const b=await mobile.locator('canvas').boundingBox()
    await mobile.touchscreen.tap(b.x+b.width*x/1280,b.y+b.height*y/720)
    await mobile.waitForTimeout(301)
  }
  await tap(300,361);assert.match(await inspect(mobile),/intro/)
  await tap(1150,54)
  await screen(mobile,'touch')
  await tap(1090,597);await screen(mobile,'touch-jump')
  await tap(1212,52)
  report.touch=await inspect(mobile)
  assert.match(report.touch,/pause/)
  await tap(633,264);await tap(1114,52)
  assert.match(await inspect(mobile),/map/)
  await tap(65,40)
  assert.match(await inspect(mobile),/雾灯渡/)
  await mobile.setViewportSize({width:390,height:844})
  // The CSS overlay may be visible before the browser has delivered a
  // matchMedia change. Check the game actually paused before rotating back.
  assert.equal(await mobile.locator('#turn').isVisible(),true)
  await mobile.waitForFunction(()=>document.querySelector('#live').textContent.startsWith('pause '),null,{timeout:2000})
  report.portraitPause=await inspect(mobile)
  await mobile.setViewportSize({width:844,height:390})
  await mobile.waitForTimeout(380)
  assert.match(await inspect(mobile),/pause/)
  await mobile.close()
  assert.equal(errors.length+unexpected.length,0)
  console.log(JSON.stringify(report))
}finally{await writeFile(output+'/report.json',JSON.stringify(report,null,2));await browser.close()}
