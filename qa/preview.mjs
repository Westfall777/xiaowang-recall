// Record only the shipping canvas and its own effects. No scene manipulation,
// generated stand-ins or save injection. Each pair of 60 Hz slots gives one frame.
import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { TITLE,readPad } from '../src/core.js'
import { Controller } from '../src/controller.js'
import { layout } from '../src/bindings.js'
import { loadReplay } from './playback.mjs'
import { journey } from './journey.mjs'
import { rooms } from '../src/world.js'

const file='release/'+TITLE+'.html',url=pathToFileURL(file)
const out='work/preview-130'
const movie='release/'+TITLE+'-实机预览.mp4'
const bindings=Object.fromEntries(Object.entries(layout(new Controller().options)).map(([action,keys])=>[action,keys[0]]))
const timeline=[],cues=[],foley=[]
const run=journey({detour:true,onSound:(n,k)=>foley.push([n,k])})
assert.equal(run.mode,'end')
assert.ok(run.save.stamps.mirror)
// Mark shots by room and action. Changing traversal speed must not film a
// different encounter, spoil an ending, or cut a wind-up before impact.
const at=(id,state='play',after=-1)=>{
  const found=run.modeLog.find(([n,,key])=>n>after&&key.startsWith(id+'/'+state+'/'))
  assert.ok(found,id+' / '+state)
  return found[0]
}
const scene=(room,shift,length)=>[room,at(room)+shift,length]
// Rehearse with the same press/release stream. Mark moves as they actually
// start instead of assuming the previous version's fight durations.
const marks=[],events=new Map(run.events),ui=new Controller()
ui.input={names:{}}
ui.write=()=>{}
let held={},winding=false
for(let n=0;n<run.frames;n++){
  const previous=held
  if(events.has(n))held=Object.fromEntries(events.get(n).map(k=>[k,true]))
  ui.tick(readPad(held,previous))
  ui.tick({held,pressed:{},released:{}})
  const boss=ui.game?.boss,wind=boss?.state==='wind'
  if(wind&&!winding)marks.push({room:ui.game.room.id,move:boss.move,n})
  winding=wind
}
const attack=(id,move,len,lead=10)=>{
  const mark=marks.find(m=>m.room===id&&m.move===move)
  assert.ok(mark,id+' / '+move)
  return [id,mark.n-lead,len]
}
const reveal=at('sun','announce')+9
const finish=attack('sun','decree',168)
const stop=finish[1]+finish[2]
const stamps=attack('dog','pawTrail',154,26)
const sounds=foley.filter(([n])=>n>=stamps[1]&&n<stamps[1]+stamps[2]).map(([,k])=>k)
assert.deepEqual(sounds.filter(k=>['vanish','bark','reveal'].includes(k)),['vanish','bark','reveal'])
const steps=[
  ['opening',8,96],['bindings',55,118],
  scene('pier',55,156),attack('east','parcelRun',162),scene('bamboo',44,134),
  attack('dog','inkRush',132,21),stamps,scene('fans',120,100),
  scene('drums',39,124),scene('kite',149,104),attack('mirror','brush',124),
  attack('tang','fold',144),scene('wall',176,156),attack('king','chime',162),
  attack('chen','negatives',142),scene('tide',155,154),attack('sea','highWater',158),
  scene('climb',381,118),attack('owl','pendulum',156),scene('sky',196,154),
  ['entrance',reveal,96],attack('sun','orbit',182),finish,
  ['cliffhanger',stop,84],['home',180,138]
]
const total=steps.reduce((sum,row)=>sum+row[2],0)
const duration=total/60
assert.ok(duration<60&&steps.every(([,start,len])=>start>=0&&len%2===0))
assert.ok(stop<at('sun','gift'))
const editorEvents=[[18,'up'],[31,'talk'],[49,'talk'],...[80,94,108,122,136].map(n=>[n,'down'])]
  .flatMap(([n,k])=>[[n,[k]],[n+1,[]]])
const standalone=new Set(['opening','bindings','home'])
let cursor=0
for(const [name,from,len] of steps){
  if(standalone.has(name))continue
  assert.ok(from>=cursor,'overlap at '+name)
  cursor=from+(name==='entrance'?0:len)
  if(name==='entrance'||name==='cliffhanger')continue
  const mode=run.modeLog.findLast(([n])=>n<=from)?.[2]
  assert.ok(mode?.startsWith(name+'/play/'),name+' starts in '+mode)
  assert.ok(!run.modeLog.some(([n])=>n>from&&n<cursor),'interrupted shot in '+name)
}

// Center every equal-power crossfade on a cut. Use a continuous passage of
// each in-game piece and verify its duration before recording any frames.
const music=[['ridge','opening'],['hound','dog'],['duel','mirror'],['tide','tide'],['press','entrance']]
const cross=1.4
const starts=music.map(([,cue])=>{
  const i=steps.findIndex(([name])=>name===cue)
  assert.ok(i>=0,cue)
  return steps.slice(0,i).reduce((sum,row)=>sum+row[2],0)/60
})
const tracks=music.map(([name],i)=>{
  const path='assets/audio/'+name+'.mp3'
  const length=(starts[i+1]??duration)-starts[i]+(i?cross/2:0)+(i<music.length-1?cross/2:0)
  const available=Number(execFileSync('ffprobe',['-v','error','-of','csv=p=0','-show_entries','format=duration',path],{encoding:'utf8'}))
  assert.ok(available>=length,name+' is too short')
  return {path,length}
})
if(process.argv.includes('--plan')){
  console.log({bindings,steps,tracks,duration,frames:total/2})
  process.exit(0)
}
const hash=createHash('sha256').update(await readFile(file)).digest('hex')
await mkdir(out,{recursive:true})
let frame=0
const cached=process.argv.includes('--encode-only')
const browser=cached?null:await chromium.launch({channel:process.env.PW_CHANNEL||'chrome',args:['--mute-audio']})
async function makePage(data){
  const p=await browser.newPage({viewport:{width:1280,height:720}})
  p.on('pageerror',e=>{throw e})
  await loadReplay(p,url,data,bindings)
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
if(cached){
  const prior=JSON.parse(await readFile(out+'/timeline.json','utf8'))
  assert.equal(hash,prior.hash);assert.equal(prior.duration,duration)
  assert.deepEqual(steps,prior.timeline.map(s=>[s.name,s.from,s.len]))
  frame=prior.frame
  timeline.push(...prior.timeline);cues.push(...prior.cues)
}else try{
  cursor=0
  const main=await makePage({...run,frames:stop,events:run.events.filter(([n])=>n<stop)})
  for(const [name,from,len] of steps){
    const start=frame/30
    const row={start,name,from,len,first:frame}
    timeline.push(row)
    if(standalone.has(name)){
      const editing=name==='bindings'
      const p=await makePage({events:editing?editorEvents:[],frames:400})
      await p.evaluate(n=>window.playRange([0,n]),from)
      row.status=await shot(p,from,len)
      if(editing){
        assert.match(row.status,/^bindings 挥笔/)
        cues.push([start,'accept'])
        for(const [n,keys] of editorEvents)if(n>=from&&keys.length)cues.push([start+(n-from)/60,'nav'])
      }else{
        assert.match(row.status,/^home 开始历险/)
        cues.push([start,name==='opening'?'page':'win'])
      }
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
const mix=tracks.map(({length},i)=>
  '['+(i+2)+':a]aresample=48000,aformat=channel_layouts=stereo,atrim=duration='+length+
  ',asetpts=PTS-STARTPTS,volume=.94[m'+i+']'
)
for(let i=1;i<tracks.length;i++){
  mix.push((i===1?'[m0]':'[b'+(i-1)+']')+'[m'+i+']acrossfade=d='+cross+':c1=qsin:c2=qsin[b'+i+']')
}
execFileSync('ffmpeg',[
  '-v','error','-y','-framerate','30','-start_number','0','-i',out+'/%05d.jpg',
  '-f','s16le','-ar','48000','-ac','1','-i',out+'/effects.pcm',
  ...tracks.flatMap(({path})=>['-i',path]),
  '-filter_complex',
  '[0:v]scale=1280:720:in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p,fade=in:st=0:d=0.16,fade=out:st='+(duration-.63)+':d=0.6[v];'+
  mix.join(';')+';[b'+(tracks.length-1)+']atrim=duration='+duration+',afade=in:d=0.11,afade=out:st='+(duration-1.9)+':d=1.85[b];'+
  '[1:a]volume=1.15,pan=stereo|c0=c0|c1=c0[f];[f][b]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.90:level=false:latency=true[a]',
  '-map','[v]','-map','[a]','-t',duration.toFixed(5),'-c:v','libx264','-threads','6','-crf','18','-preset','medium',
  '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
  '-c:a','aac','-b:a','192k','-metadata','title='+TITLE,'-movflags','+faststart',movie
],{stdio:'inherit'})
const metadata=JSON.parse(execFileSync('ffprobe',['-v','error','-of','json','-show_entries','stream=codec_type,duration,nb_frames',movie],{encoding:'utf8'}))
assert.equal(metadata.streams.length,2)
assert.equal(Number(metadata.streams.find(s=>s.codec_type==='video').nb_frames),frame)
for(const stream of metadata.streams)assert.ok(Math.abs(Number(stream.duration)-duration)<.04,JSON.stringify(stream))
console.log(movie,frame,'frames,',duration,'seconds,',cues.length,'sound cues')
