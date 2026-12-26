// Record only the shipping canvas and its own effects. No scene manipulation,
// generated stand-ins or save injection. Each pair of 60 Hz slots gives one frame.
import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { TITLE } from '../src/core.js'
import { loadReplay } from './playback.mjs'
import { journey } from './journey.mjs'
import { rooms } from '../src/world.js'

const file='release/'+TITLE+'.html',url=pathToFileURL(file)
const hash=createHash('sha256').update(await readFile(file)).digest('hex')
const out='work/preview'
const movie='release/小王历险记-实机预览.mp4'
await mkdir(out,{recursive:true})
const steps=[
  ['intro',21,228],
  ['pier',154,156],['east',703,144],['court',1319,54],['bamboo',1638,100],
  ['dog',2172,128],['tang',4082,106],['king',5880,146],['chen',8060,134],
  ['tide',8884,90],['sea',9770,120],['climb',11061,84],['owl',11810,134],
  ['sky',13178,108],['entrance',13898,104],['sun',13937,166],['sun',15122,164],
  ['cliffhanger',15286,94],['home',8,166]
]
const total=steps.reduce((sum,row)=>sum+row[2],0)
const duration=total/60
const timeline=[],cues=[],foley=[]
const run=journey({onSound:(n,k)=>foley.push([n,k])})
assert.equal(run.mode,'end')
let frame=0
const browser=await chromium.launch({channel:process.env.PW_CHANNEL||'chrome',args:['--mute-audio']})
async function makePage(data){
  const p=await browser.newPage({viewport:{width:1280,height:720}})
  p.on('pageerror',e=>{throw e})
  await loadReplay(p,url,data)
  return p
}
async function shot(p,from,frames,hold=false){
  let status=''
  for(let n=0;n<frames;n+=16){
    const result=await p.evaluate(([start,count,hold])=>{
      const canvas=document.querySelector('canvas')
      const images=[]
      for(let f=0;f<count;f+=2){
        if(hold){window.drawNext();window.drawNext()}
        else window.playRange([start+f,start+f+2])
        images.push(canvas.toDataURL('image/jpeg',.965).split(',')[1])
      }
      return {images,status:document.querySelector('#live').textContent}
    },[from+n,Math.min(16,frames-n),hold])
    status=result.status
    for(const b64 of result.images)await writeFile(out+'/'+String(frame++).padStart(5,'0')+'.jpg',Buffer.from(b64,'base64'))
  }
  return status
}
async function renderEffects(){
  // Drive the same foley library on an offline audio clock for the selected cuts.
  const page=await browser.newPage()
  const src=await readFile('src/audio.js','utf8')
  await page.addScriptTag({content:src.replace('export class Sound','window.Sound=class Sound')})
  const b64=await page.evaluate(async ({duration,cues})=>{
    const rate=48000
    const c=new OfflineAudioContext(1,Math.ceil(rate*duration),rate)
    const s=new window.Sound({},{fx:8})
    let time=0
    s.ctx={
      get currentTime(){return time},state:'running',
      createBufferSource:()=>c.createBufferSource(),createGain:()=>c.createGain(),
      createBiquadFilter:()=>c.createBiquadFilter(),createOscillator:()=>c.createOscillator()
    }
    s.noise=c.createBuffer(1,rate*1.5,rate)
    const noise=s.noise.getChannelData(0)
    for(let i=0;i<noise.length;i++)noise[i]=Math.random()*2-1
    s.fx=c.createGain();s.fx.gain.value=.76;s.fx.connect(c.destination)
    for(const [seconds,k] of cues){time=seconds;s.effect(k)}
    const data=(await c.startRendering()).getChannelData(0)
    const pcm=Int16Array.from(data,v=>Math.round(Math.min(1,Math.max(-1,v))*32767))
    let str=''
    const u=new Uint8Array(pcm.buffer)
    for(let i=0;i<u.length;i+=32768)str+=String.fromCharCode(...u.subarray(i,i+32768))
    return btoa(str)
  },{duration,cues})
  await writeFile(out+'/effects.pcm',Buffer.from(b64,'base64'))
  await page.close()
}
try{
  let cursor=0
  const main=await makePage({...run,frames:15286,events:run.events.filter(([n])=>n<15286)})
  for(const [name,from,len] of steps){
    const start=frame/30
    const row={start,name,from,len,first:frame}
    timeline.push(row)
    if(name==='intro'||name==='home'){
      const events=name==='intro'?[[20,['talk']],[21,[]],[139,['talk']],[140,[]]]:[]
      const p=await makePage({events,frames:400})
      await p.evaluate(n=>window.playRange([0,n]),from)
      row.status=await shot(p,from,len)
      if(name==='intro'){cues.push([0,'page'],[118/60,'photo'])}
      else cues.push([start,'win'])
      await p.close()
    }else if(name==='cliffhanger'){
      // Let the real boss finish the attempt. No plot ending is included.
      const lost=await main.evaluate(n=>{
        window.playRange([n,n+1])
        const live=document.querySelector('#live')
        for(let i=0;i<5400;i++){
          if(live.textContent.includes('再来一次'))return i
          window.drawNext()
        }
        return -1
      },from)
      assert.ok(lost>=0)
      row.waited=lost
      cues.push([start,'lost'])
      row.status=await shot(main,from,len,true)
      assert.match(row.status,/再来一次/)
    }else{
      assert.ok(from>=cursor)
      while(cursor<from){
        const end=Math.min(cursor+160,from)
        await main.evaluate(range=>window.playRange(range),[cursor,end])
        cursor=end
      }
      const hold=name==='entrance'
      if(hold)cues.push([start,'boss'])
      else for(const [n,k] of foley)if(n>=from&&n<from+len)cues.push([start+(n-from)/60,k])
      row.status=await shot(main,from,len,hold)
      if(!hold)cursor+=len
      assert.equal(row.status.trim(),rooms[hold?'sun':name].name)
    }
    console.log(name,start.toFixed(2),row.status)
  }
  assert.equal(frame,total/2)
  await writeFile(out+'/timeline.json',JSON.stringify({hash,duration,frame,timeline,cues},null,2))
  await renderEffects()
} finally {await browser.close()}
execFileSync('ffmpeg',[
  '-v','error','-y','-framerate','30','-start_number','0','-i',out+'/%05d.jpg',
  '-i','assets/audio/duel.mp3','-f','s16le','-ar','48000','-ac','1','-i',out+'/effects.pcm',
  '-filter_complex',
  '[0:v]scale=1280:720:in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p,fade=in:st=0:d=0.16,fade=out:st='+(duration-.63)+':d=0.6[v];'+
  '[1:a]volume=0.97,afade=in:d=0.11,afade=out:st='+(duration-1.9)+':d=1.85[b];'+
  '[2:a]volume=1.15,pan=stereo|c0=c0|c1=c0[f];[b][f]amix=inputs=2:duration=shortest:normalize=0,alimiter=limit=0.90:level=false:latency=true[a]',
  '-map','[v]','-map','[a]','-t',duration.toFixed(5),'-c:v','libx264','-threads','6','-crf','18','-preset','medium',
  '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
  '-c:a','aac','-b:a','192k','-metadata','title='+TITLE,'-movflags','+faststart',movie
],{stdio:'inherit'})
console.log(movie,frame,'frames,',duration,'seconds,',cues.length,'sound cues')
