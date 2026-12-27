import { Controller } from '../src/controller.js'
import { readPad } from '../src/core.js'
import { fight,pulse } from './runner.mjs'
import { count } from '../src/world.js'
import { fileURLToPath } from 'node:url'
import { mkdirSync,writeFileSync } from 'node:fs'

// All actions here are buttons available in the shipped game, sampled at 60 Hz.
// Waypoints are landing targets, never written into the player or the save.
const paths={
  pier:[[690,463],[936,348],[1195,241],[1450,196],[1660,388],[1923,480],[2230,589],[2500,589,'rest']],
  bamboo:[[537,770],[851,602],[1220,434],[1494,529],[1900,645,'ride'],[2190,501],[2546,410],[2800,589],[2950,589,'rest']],
  fans:[[490,589],[817,496],[1110,377],[1390,286],[1760,451],[2165,765,'ride'],[2495,640,'ride'],[2860,498],[3200,355],[3280,764,'rest']],
  wall:[[560,924],[890,735],[1205,568],[895,404],[1195,244],[1580,307],[1888,215],[2210,421],[2595,539],[2865,412,'ride'],[3200,430],[3395,589,'rest']],
  lens:[[385,436],[650,277],[1000,466],[1380,615],[1770,557,'ride'],[2120,446],[2450,631],[2740,608],[2830,768,'rest']],
  tide:[[429,965],[780,811,'ride'],[1080,647,'ride'],[1430,472],[1788,302],[2170,544,'ride'],[2505,690,'ride'],[2795,464],[3140,284],[3334,589,'rest']],
  climb:[[347,1349],[594,1158],[987,1014],[1360,852],[950,725,'ride'],[557,601],[257,430],[585,311],[931,395],[1310,516],[1480,516,'rest']],
  sky:[[548,954],[916,797],[1240,612,'ride'],[1552,438],[1912,262],[2175,474],[2570,617,'ride'],[2920,452],[3260,339],[3515,449],[3745,589,'rest']]
}
const stateKey = (g) => [g.room.id,g.mode,g.save.deaths].join('/')
export function navigatorFor(order='west',end=1,log=()=>{},detour=false) {
  let key='',f=0,room='',next=0,wait=0,tries=0,touched=false
  const start=order==='west'?'fans':'tide', outward=start==='fans'?1:-1
  const first=start==='fans'?'drums':'kite'
  let entered=false, branchDone=false
  return (ui,frame)=>{
    if(ui.pane==='home'||ui.pane==='intro')return {talk:pulse(frame,19)}
    if(ui.pane==='ending')return {talk:pulse(frame,62)}
    const g=ui.game,p=g.p,r=g.room.id,a={}
    if(stateKey(g)!==key){
      key=stateKey(g)
      log([frame,'mode',key,'hp',p.hp,'at',p.x|0,p.y|0,'photos',g.save.film.length])
      if(r!==room){
        room=r;next=0;wait=0;tries=0;touched=false
        if(r===start&&entered){
          branchDone=true;next=start==='fans'?4:paths.tide.length-1
        }
      }
    }
    if(g.mode==='lost'){
      next=0;tries=0
      if(g.save.point&&paths[r])next=paths[r].length
      return {talk:g.modeTime>.62&&pulse(frame,8)}
    }
    if(g.mode==='gift'||g.mode==='note')return {talk:g.modeTime>.62&&pulse(frame,9)}
    if(g.mode==='choice')return {right:ui.sel!==end&&ui.age>.2,talk:ui.sel===end&&ui.age>.4}
    if(g.boss){
      if(g.mode==='announce'&&g.modeTime<.018)f=0
      return fight(g,f++)
    }
    const steer=tx=>{
      if(tx-p.x>14)a.right=true
      if(tx-p.x< -14)a.left=true
    }
    if(detour&&!branchDone){
      if(r===start&&g.prompt?.type==='door'&&g.prompt.index===1){
        entered=true
        return {talk:pulse(frame,3)}
      }
      if(g.room.side){
        const s=g.save.stamps
        const walk=d=>d>0?{right:true}:{left:true}
        if(s.mirror)return walk(-outward)
        if(r==='mirror'){
          if(s.drums!==7||s.kite!==7)return walk(outward)
          if(g.prompt?.type==='mirror')return {talk:pulse(frame,5)}
          steer(640);return a
        }
        if(s[r]===7)return walk(r===first?outward:-outward)
        const unresolved=[0,1,2].filter(i=>!(s[r]&(1<<i)))
        const i=outward>0?unresolved[0]:unresolved.at(-1)
        if(r==='drums'){
          const [x,y]=g.room.bells[i]
          steer(x)
          if(p.floor&&Math.abs(x-p.x)<168)a.jump=true
          if(!p.floor){
            if(p.vy<-45||p.jumps<2&&p.vy>4&&p.y>y-35)a.jump=true
            if(p.y<=y-7&&p.y>=y-107&&Math.abs(p.x-x)<80){
              a.down=true;a.hit=pulse(frame,3)
            }
          }
        }else{
          const x=g.room.senders[i]
          steer(x-outward*229)
          if(g.shots.some(z=>!z.friendly&&Math.abs(z.x-p.x)<131&&(z.x-p.x)*outward>0)){
            Object.assign(a,walk(outward))
            a.hit=pulse(frame,3)
          }
        }
        return a
      }
    }
    if(r==='court'){
      const target=count(g.save)===7?640:(!g.has(4)&&(order==='west'||g.has(6)))?212:1068
      steer(target)
      if(g.prompt?.type==='door'&&Math.abs(target-p.x)<48)a.talk=pulse(frame,6)
      else if(target===640&&p.floor?.hard)a.jump=true
      else if(!p.floor&&(p.vy<-90||p.jumps<2&&p.vy>0))a.jump=true
      return a
    }
    if(!paths[r])return {right:true}
    const path=paths[r]
    if(next>=path.length)return {right:true}
    const [tx,ty,kind]=detour&&!branchDone&&r===start&&path[next][1]===g.room.doors[1][1]
      ?g.room.doors[1]:path[next]
    const fl=p.floor
    const platform=g.platforms.find(z=>z.baseY===ty&&tx>=z.baseX&&tx<=z.baseX+z.w)
    if(!platform)throw new Error('missing platform '+r+'/'+next)
    const deltaX=platform.x-platform.baseX
    const x=tx+deltaX, y=platform.y, dx=Math.abs(p.x-x)
    if(wait>0){wait--;return {}}
    if(fl===platform&&dx<(kind==='ride'?68:kind==='rest'?42:57)) {
      if(kind==='rest'&&!touched&&g.prompt?.type==='rest'){
        touched=true;wait=12;return {talk:true}
      }
      log([frame,'reach',r,next,p.x|0,p.y|0,p.hp])
      next++;tries=0
      return {}
    }
    if(g.caughtDir)return {}
    steer(x)
    const onSame=fl===platform
    if(fl&&!onSame&&!p.stun){
      const dy=p.y-y
      if(!fl.hard&&dy<0&&dx<139&&p.x>=platform.x+18&&p.x<platform.x+platform.w-18){a.down=true;a.jump=true;return a}
      if((dy>0&&dx<400-0.35*dy)||(dy<=0&&dx<400))a.jump=true
      else if(p.x>fl.x+fl.w-49&&a.right||p.x<fl.x+49&&a.left)a.jump=true
      if(a.jump&&tries++>8)throw new Error('stuck '+[r,next,p.x|0,p.y|0,g.save.film])
    }
    if(!fl) {
      if(p.vy< -98)a.jump=true
      if(p.vy>8&&p.jumps<2&&(dx>116||p.y>y-15))a.jump=true
      if(p.vy>14&&p.jumps>=2&&dx>145&&!p.spentDash&&p.y<=y+8)a.dash=true
      if(!g.has(0)&&p.vy> -70&&dx>145&&!p.spentDash&&p.y<=y+8)a.dash=true
      if(p.y<y&&dx<28)a.jump=false
    }
    const close=g.foes.find(e=>e.hp>0&&Math.abs(e.x-p.x)<172&&Math.abs(e.y-p.y)<128)
    if(close||g.shots.length)a.hit=pulse(frame,6)
    if(close&&p.y<close.y-35&&!p.floor)a.down=true
    return a
  }
}
export function journey({order='west',ending=1,verbose=false,detour=false,limit=detour?29000:22500,onSound}={}) {
  const ui=new Controller()
  ui.write=()=>{}
  ui.input={names:{}}
  const log=[],events=[],route=[],modeLog=[]
  const decide=navigatorFor(order,ending,line=>{
    log.push(line)
    if(verbose)console.log(line.join(' '))
    if(line[1]==='mode')modeLog.push(line)
  },detour)
  let prev={},n=0
  if(onSound)ui.audio={effect:k=>onSound(n,k)}
  try{
    for(;n<limit&&ui.pane!=='end';n++){
      const held=decide(ui,n)
      const pad=readPad(held,prev)
      if(Object.keys(pad.pressed).length+Object.keys(pad.released).length)events.push([n,Object.keys(held).filter(k=>held[k])])
      ui.tick(pad);ui.tick({held,pressed:{},released:{}})
      prev=held
      const g=ui.game
      if(g&&route.at(-1)!==g.room.id)route.push(g.room.id)
      if(g?.save.deaths>8)break
    }
  }catch(e){console.error(e.message)}
  const result={frames:n,mode:ui.pane||ui.game?.mode,save:ui.progress,stats:ui.game?.stats,route,modeLog,events}
  if(result.mode!=='end'){
    console.log('incomplete',log.slice(-10),ui.game?.p,ui.game?.boss)
  }
  return result
}
if(fileURLToPath(import.meta.url)===process.argv[1]){
  const order=process.argv[2]||'west'
  const data=journey({order,ending:order==='east'?0:1,verbose:process.argv.includes('--trace'),detour:process.argv.includes('--side')})
  mkdirSync('work',{recursive:true})
  writeFileSync('work/'+order+'.json',JSON.stringify(data))
  const {events,modeLog,...summary}=data
  console.log(summary)
  if(data.mode!=='end')process.exitCode=1
}
