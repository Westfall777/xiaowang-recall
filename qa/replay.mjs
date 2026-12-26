import { loadReplay } from './playback.mjs'
import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { writeFile, mkdir, readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { createHash } from 'node:crypto'
import { TITLE } from '../src/core.js'
import { journey } from './journey.mjs'
import { relayTape } from './relay.mjs'

const order=process.argv[2]==='east'?'east':'west',ending=order==='west'?1:0
const detour=process.argv.includes('--side')
const bindings=process.argv.includes('--custom')?{
  left:'KeyH',right:'KeyL',up:'KeyK',down:'KeyJ',jump:'KeyD',hit:'KeyF',
  dash:'KeyG',heal:'KeyT',cast:'KeyY',talk:'KeyU',map:'KeyI',pause:'KeyP'
}:null
const data=journey({order,ending,detour})
assert.equal(data.mode,'end')
const channel=process.env.PW_CHANNEL||'chrome'
const out='work/offline-'+channel+'-'+order+(detour?'-side':'')+(bindings?'-custom':'')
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
  if(bindings){
    // Assign all twelve primary keys through the actual editor and start from a reload.
    await loadReplay(page,url,{events:[],frames:0})
    const frame=()=>page.evaluate(()=>{for(let i=0;i<12;i++)window.drawNext()})
    const click=async(x,y)=>{await page.mouse.click(x,y);await frame()}
    await frame();await click(295,520);await click(765,192)
    for(const [i,code] of Object.values(bindings).entries()){
      await click(i>=6?940:460,209+(i%6)*51)
      await page.keyboard.press(code);await frame()
      assert.ok((await get()).live.endsWith('主键 '+code.slice(-1)))
    }
  }
  await loadReplay(page,bindings?null:url,data,bindings)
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
    if(mode==='play'&&['drums','mirror','kite'].includes(id))for(const t of [46,111,224,310])captures.set(i+t,id+'-extra-'+(i+t))
  }
  captures.set(46,'photos')
  captures.set(287,'jump')
  captures.set(data.frames,'ending')
  const changes=new Set()
  let room=''
  for(const [f,,path] of data.modeLog){
    const id=path.split('/')[0]
    if(id!==room){
      if(room)changes.add(f-1)
      changes.add(f);changes.add(f+1)
      room=id
    }
  }
  const frames=Array.from(new Set([...changes,...captures.keys(),...Array.from({length:Math.ceil(data.frames/128)},(_,i)=>128*(i+1))]))
    .filter(x=>x<=data.frames).sort((a,b)=>a-b)
  let prior=0,prev=''
  for(const n of frames){
    const live=await page.evaluate(([a,b])=>window.playRange([a,b]),[prior,n])
    if(captures.has(n))await snap(captures.get(n))
    if(live!==prev)console.log(n,live)
    if(n%1024===0||changes.has(n)){
      const state=await get()
      // The navigator logs the state immediately before input n. playRange
      // has consumed [0,n) and is now at that very same boundary.
      const expected=data.modeLog.findLast(([f])=>f<=n)?.[2]?.split('/')[0]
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
  if(detour)assert.deepEqual(state.save.stamps,{drums:7,kite:7,mirror:true})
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
  const extra={}
  const takePNG=async label=>{
    const item=page.waitForEvent('download',{timeout:11000})
    await key('Enter')
    const download=await item
    const path=out+'/'+label+'.png'
    await download.saveAs(path)
    const image=await readFile(path)
    assert.equal(image.readUInt32BE(16),1920)
    assert.equal(image.readUInt32BE(20),1080)
    assert.equal(image.toString('ascii',1,4),'PNG')
    extra[label]={name:download.suggestedFilename(),size:image.length}
  }
  if(detour){
    await key('ArrowRight')
    await page.evaluate(()=>{for(let i=0;i<90;i++)window.drawNext()})
    await snap('mirror-album')
    await key('Enter');await key('ArrowDown')
    await takePNG('mirror-print')
    assert.match(extra['mirror-print'].name,/镜像/)
  }
  await key('Escape');await key('ArrowLeft');await key('Enter')
  assert.match((await get()).live,/home 继续历险/)
  await key('Enter')
  // Walk to the fallen photograph at the final station.
  await page.keyboard.down(bindings?.right||'ArrowRight')
  await page.evaluate(()=>{for(let i=0;i<111;i++)window.drawNext()})
  await page.keyboard.up(bindings?.right||'ArrowRight');await key(bindings?.talk||'e')
  assert.match((await get()).live,/撤回原图/)
  if(!ending)await key('ArrowRight')
  await key('Enter');await key('Escape')
  const both=await get()
  assert.match(both.live,/end/)
  assert.deepEqual(both.save.endings,[ending,1-ending])
  await snap('both-endings')
  if(detour){
    const run=relayTape(both.save)
    assert.equal(run.run.rounds.length,8)
    await loadReplay(page,null,run,bindings)
    const markers=new Map()
    for(const [n,id] of run.log){
      if(id==='book'||id==='relay')markers.set(n+9,id)
      if(id.endsWith('/announce'))markers.set(n+11,'run-'+id[0]+'-intro')
      if(id.endsWith('/play'))markers.set(n+145,'run-'+id[0]+'-fight')
      if(id.endsWith('/result'))markers.set(n+8,'run-'+id[0]+'-result')
    }
    let previous=0
    for(const end of [...new Set([...markers.keys(),...Array.from({length:Math.floor(run.frames/144)},(_,i)=>144*(i+1)),run.frames+42])].sort((a,b)=>a-b)){
      await page.evaluate(range=>window.playRange(range),[previous,end])
      if(markers.has(end))await snap(markers.get(end))
      previous=end
    }
    const final=await get()
    assert.match(final.live,/再来一轮/)
    assert.deepEqual(final.save,run.save)
    await key('ArrowUp');await snap('record')
    await takePNG('record-print')
    assert.match(extra['record-print'].name,/八将连战/)
    extra.relay={rounds:run.run.rounds,frames:run.frames,record:final.save.relayBest,hits:run.run.hits,replies:run.run.replies}
  }
  const report={channel,bindings,version:browser.version(),order,ending,sha256,seconds:sec,frames:data.frames,events:data.events.length,transitionSamples:changes.size,errors,unexpected,...state,
    photo:downloaded.suggestedFilename(),size:png.length,both:both.save.endings,extra}
  await writeFile(out+'/report.json',JSON.stringify(report,null,2))
  assert.equal(errors.length+unexpected.length,0)
  console.log(JSON.stringify(report))
}catch(e){
  console.error('failure',await get(),errors)
  throw e
}finally{
  await browser.close()
}
