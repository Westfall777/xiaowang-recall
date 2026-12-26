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
  // Advance the browser's rendering clock one 60 Hz slot at a time. No access to
  // game code/state, no debug build, no setting a save, health or position.
  await page.addInitScript(()=>{
    const pending=new Map()
    let idx=0,frame=0
    window.requestAnimationFrame=f=>{pending.set(++idx,f);return idx}
    window.cancelAnimationFrame=i=>pending.delete(i)
    Object.defineProperty(performance,'now',{value:()=>frame*1000/60})
    window.drawNext=()=>{
      const all=Array.from(pending.values())
      pending.clear()
      ++frame
      for(const fn of all)fn(frame*1000/60+.05)
    }
  })
  await page.goto(url.href)
  await page.waitForFunction(()=>document.querySelector('canvas[data-ready]'),null,{polling:100,timeout:15000})
  assert.equal(await page.evaluate(()=>typeof window.$qa),'undefined')
  await page.evaluate(events=>{
    const mapping={left:'ArrowLeft',right:'ArrowRight',up:'ArrowUp',down:'ArrowDown',jump:'KeyZ',hit:'KeyX',dash:'KeyC',talk:'Enter',heal:'KeyA',cast:'KeyS'}
    const map=new Map(events)
    let down=[]
    window.playRange=([a,b])=>{
      for(let n=a;n<b;n++){
        if(map.has(n)){
          const next=map.get(n)
          const send=(type,k)=>window.dispatchEvent(new KeyboardEvent(type,{code:mapping[k],bubbles:true,cancelable:true}))
          for(const name of down)if(!next.includes(name))send('keyup',name)
          for(const name of next)if(!down.includes(name))send('keydown',name)
          down=next
        }
        window.drawNext()
      }
      return document.querySelector('#live').textContent
    }
  },data.events)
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
  const report={channel,order,ending,sha256,seconds:sec,frames:data.frames,events:data.events.length,errors,unexpected,...state}
  await writeFile(out+'/report.json',JSON.stringify(report,null,2))
  assert.equal(state.save.wins.length,8)
  assert.equal(state.save.film.length,8)
  assert.deepEqual(state.save.endings,[ending])
  assert.match(state.live,/end/)
  assert.equal(errors.length+unexpected.length,0)
  console.log(JSON.stringify(report))
}catch(e){
  console.error('failure',await get(),errors)
  throw e
}finally{
  await browser.close()
}
