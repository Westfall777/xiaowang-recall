import { Controller } from '../src/controller.js'
import { marathon } from '../src/relay.js'
import { fresh } from '../src/game.js'
import { readPad } from '../src/core.js'
import { fight, pulse } from './runner.mjs'
import { fileURLToPath } from 'node:url'

// Start at the title, route through the book just as the player does. Keep
// the final screen open to test exporting without simulating a network call.
export function relayTape(story,{limit=18000,onSound}={}){
  const ui=new Controller(),events=[],log=[]
  ui.write=()=>{}
  ui.progress=structuredClone(story)
  let frames=0,prev={},last='',tick=0
  if(onSound)ui.audio={effect:k=>onSound(frames,k)}
  const press=name=>({[name]:pulse(frames,4)})
  const select=i=>ui.age<.28?{}:press(ui.sel===i?'talk':'down')
  const act=()=>{
    if(ui.pane==='home')return select(1)
    if(ui.pane==='book')return select(2)
    if(ui.pane==='relay')return select(0)
    const g=ui.game
    if(g.mode==='result'){
      const final=g.relay.rounds.length===marathon.length
      if(final)return {}
      return select(g.p.hp<=7?0:1)
    }
    if(g.mode==='lost')return {}
    return fight(g,tick++)
  }
  for(;frames<limit;frames++){
    const g=ui.game
    const id=ui.pane||g.replay+'/'+g.mode
    if(last!==id){
      last=id;log.push([frames,id,g?.p.hp,g?.p.ink])
      if(g?.mode==='announce')tick=0
    }
    if(g?.mode==='lost'||g?.mode==='result'&&g.relay.rounds.length===8)break
    const held=act(),pad=readPad(held,prev)
    if(Object.keys(pad.pressed).length||Object.keys(pad.released).length)
      events.push([frames,Object.keys(held).filter(k=>held[k])])
    ui.tick(pad);ui.tick({held,pressed:{},released:{}})
    prev=held
  }
  return {events,frames,log,save:ui.progress,run:ui.game?.relay,mode:ui.pane||ui.game?.mode}
}
if(fileURLToPath(import.meta.url)===process.argv[1]){
  const data=relayTape({...fresh(),wins:[0,1,2,3,4,5,6,7],at:'sun',endings:[1]})
  console.log(data.mode,data.frames,data.run,data.log)
  if(data.run.rounds.length!==8)process.exitCode=1
}
