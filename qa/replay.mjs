import { loadReplay } from './playback.mjs'
import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { writeFile, mkdir, readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { createHash } from 'node:crypto'
import { TITLE } from '../src/core.js'
import { journey } from './journey.mjs'

const order=process.argv[2]==='east'?'east':'west',ending=order==='west'?1:0
const data=journey({order,ending})
assert.equal(data.mode,'end')
const channel=process.env.PW_CHANNEL||'chrome'
const out='work/offline-'+channel+'-'+order
await mkdir(out,{recursive:true})
const file='release/'+TITLE+'.html',url=pathToFileURL(file)
const sha256=createHash('sha256').update(await readFile(file)).digest('hex')
const browser=await chromium.launch({channel,args:['--mute-audio']})
const page=await browser.newPage({viewport:{width:1280,height:720}})
const errors=[],unexpected=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('request',r=>{if(/^https?:/.test(r.url()))unexpected.push(r.url().slice(0,40))})
const get=()=>page.evaluate(()=>({
  save:JSON.parse(localStorage.getItem('midnight-mail/save-v1')),
  live:document.querySelector('#live').textContent
}))
const captures=new Map()
const start=performance.now()
try{
  await loadReplay(page,url,data)
  const snap=async id=>{
    const image=await page.evaluate(()=>document.querySelector('canvas').toDataURL('image/png').split(',')[1])
    await writeFile(out+'/'+id+'.png',Buffer.from(image,'base64'))
  }
  await snap('home')
  for(const [i,,path] of data.modeLog) {
    const [id,mode]=path.split('/')
    if(mode==='play'&&!captures.has(i+71))captures.set(i+71,id+'-'+(i+71))
    if(mode==='announce'){captures.set(i+94,'boss-'+id);captures.set(i+231,'action-'+id)}
    if(mode==='gift')captures.set(i+19,'won-'+id)
  }
  captures.set(46,'photos')
  captures.set(287,'jump')
  captures.set(data.frames,'ending')
  const frames=Array.from(new Set([...captures.keys(),...Array.from({length:Math.ceil(data.frames/128)},(_,i)=>128*(i+1))]))
    .filter(x=>x<=data.frames).sort((a,b)=>a-b)
  let prior=0,prev=''
  for(const n of frames){
    const live=await page.evaluate(([a,b])=>window.playRange([a,b]),[prior,n])
    if(captures.has(n))await snap(captures.get(n))
    if(live!==prev)console.log(n,live)
    if(n%1024===0){
      const state=await get()
      const expected=data.modeLog.filter(([f])=>f<n-1).at(-1)?.[2]?.split('/')[0]
      if(expected!==state.save.at)throw Error('Diverged at '+n+' expected '+expected+', got '+state.save.at)
    }
    prev=live
    prior=n
  }
  const state=await get(),sec=(performance.now()-start)/1000
  assert.equal(state.save.wins.length,8)
  assert.deepEqual(state.save.wins,data.save.wins)
  assert.deepEqual(state.save.seen,data.save.seen)
  assert.equal(state.save.film.length,8)
  assert.deepEqual(state.save.endings,[ending])
  assert.match(state.live,/end/)
  // Open the unlocked photo from the credits, swap expression and download
  // the actual PNG. Test the second ending on this very same save afterward.
  const key=async name=>{
    await page.keyboard.press(name)
    await page.evaluate(()=>{for(let i=0;i<16;i++)window.drawNext()})
  }
  await page.evaluate(n=>window.playRange([n,n+22]),data.frames)
  await key('ArrowRight');await key('Enter')
  assert.match((await get()).live,/album 换个表情/)
  await snap('album')
  if(order==='west')await key('Enter')
  else {await key('Enter');await key('Enter')}
  await key('ArrowDown')
  const downloadPromise=page.waitForEvent('download',{timeout:12000})
  await key('Enter')
  const downloaded=await downloadPromise
  const file=out+'/keepsake.png'
  await downloaded.saveAs(file)
  const png=await readFile(file)
  assert.equal(png.readUInt32BE(16),1920)
  assert.equal(png.readUInt32BE(20),1080)
  assert.equal(png.toString('ascii',1,4),'PNG')
  await key('Escape');await key('ArrowLeft');await key('Enter')
  assert.match((await get()).live,/home 继续历险/)
  await key('Enter')
  // Walk to the fallen photograph at the final station.
  await page.keyboard.down('ArrowRight')
  await page.evaluate(()=>{for(let i=0;i<111;i++)window.drawNext()})
  await page.keyboard.up('ArrowRight');await key('e')
  assert.match((await get()).live,/撤回原图/)
  if(!ending)await key('ArrowRight')
  await key('Enter');await key('Escape')
  const both=await get()
  assert.match(both.live,/end/)
  assert.deepEqual(both.save.endings,[ending,1-ending])
  await snap('both-endings')
  const report={channel,version:browser.version(),order,ending,sha256,seconds:sec,frames:data.frames,events:data.events.length,errors,unexpected,...state,
    photo:downloaded.suggestedFilename(),size:png.length,both:both.save.endings}
  await writeFile(out+'/report.json',JSON.stringify(report,null,2))
  assert.equal(errors.length+unexpected.length,0)
  console.log(JSON.stringify(report))
}catch(e){
  console.error('failure',await get(),errors)
  throw e
}finally{
  await browser.close()
}
