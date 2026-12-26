import { Game, fresh } from '../src/game.js'
import { cast } from '../src/cast.js'
import { W, FLOOR, readPad } from '../src/core.js'
import { roomFor } from '../src/world.js'

export function arena(i, gentle=false, upgrades=null){
  const save=fresh(gentle)
  save.at=roomFor(i).id
  save.wins=upgrades||[[ ],[0],[0],[0,2],[0,2,3],[0,1],[0,1,5],[0,1,2,3,4,5,6]][i]
  return new Game(save)
}
export function tape(g,decide,limit=90,stop=()=>false,report=()=>{}) {
  let prev={},frames=0
  const events=[]
  while(frames<Math.round(limit*60)&&!stop(g,frames)) {
    const next=decide(g,frames)||{}
    const pad=readPad(next,prev)
    const diff=[...Object.keys(pad.pressed),...Object.keys(pad.released)]
    if(diff.length) events.push([frames,Object.keys(next).filter(k=>next[k])])
    g.step(pad);g.step({held:next,pressed:{},released:{}})
    report(g,frames,pad)
    prev=next
    frames++
  }
  return {frames,events,mode:g.mode,hp:g.p.hp,boss:g.boss?.hp,stats:{...g.stats}}
}
export const stopFight=g=>g.mode==='gift'||g.mode==='lost'||g.mode==='result'
export const pulse=(f,p=8)=>f%p===0
export function fight(g,f) {
  if(g.mode==='announce')return {hit:pulse(f,6)}
  if(!g.boss)return {}
  const b=g.boss, p=g.p, d=b.x-p.x, dx=Math.abs(d), y=p.y-b.y
  const aim=tx=>{a.left=tx<p.x-5;a.right=tx>p.x+5}
  const a={}
  const jump=()=>{if(p.floor||p.coyote>0)a.jump=true}
  const canDash=!p.dashCD&&(p.floor||!p.spentDash)
  const dash=()=>{if(canDash)a.dash=true;else jump()}
  const shield=b.id===4&&b.state!=='recover'&&d*b.face<0
  const casting=p.ink>=3&&p.cool===0&&dx>187&&p.y-55<b.y+22&&p.y>b.y-b.h
  if(b.state==='shift') {
    if(p.floor&&p.hp<6&&p.ink>=2)a.heal=true
    else aim(b.x-120)
    return a
  }
  if(b.id===8&&b.streak===3){
    aim(b.x)
    if(p.ink>=3&&!p.cool&&!p.dash)a.cast=true
    else if(canDash)a.dash=true
    else if(p.floor||p.vy<-50)a.jump=true
    return a
  }
  if(dx>114) aim(b.x)
  else if(p.face*d<0)aim(b.x)
  if(dx<=161){
    a.hit=pulse(f,6)
    if(p.y<b.y-b.h+21&&dx<83)a.down=true
    else if(y>90&&dx<93)a.up=true
  }else if(casting&&!shield&&pulse(f,3))a.cast=true
  if(b.state==='wind' && b.timer<.23 && ['pounce','rush','shield','turn','leap','dive','stomp','stamp'].includes(b.move)){
    if(dx<245||b.move==='stamp'||b.move==='dive'||b.move==='stomp'){
      if(['stamp','dive','stomp'].includes(b.move)&&b.timer<.17) {aim(b.tx>630?b.tx-222:b.tx+220)}
      else {jump();aim(b.x)}
    }
  }
  if(b.state==='act'&&!b.body&&['stamp','stomp'].includes(b.move)){
    if(Math.abs(p.x-b.tx)<140)aim(b.tx>630?b.tx-222:b.tx+220)
    if(b.timer<.24)jump()
  }
  if(shield&&b.move==='shield'&&b.state==='wind'&&b.timer<.15&&dx<240){aim(b.x);dash()}
  if(b.body&&dx<141&&p.y>b.y-b.h+5&&d*b.face<0) {aim(b.x);dash()}
  for(const z of g.zones){
    if(z.time>.32||z.time<-.12)continue
    if(p.x>z.x-28&&p.x<z.x+z.w+28&&p.y-4>z.y&&p.y-69<z.y+z.h){
      if(z.w>450)jump()
      else {
        const right=z.x<30||((z.x+z.w)<W-48&&p.x>z.x+z.w/2)
        aim(right?z.x+z.w+42:z.x-42)
        if(z.time<.095)dash()
      }
    }
  }
  for(const s of g.shots) {
    if(s.friendly||Math.abs(s.y-p.y+42)>76||Math.abs(s.x-p.x)>143||(p.x-s.x)*s.vx<0)continue
    if(s.type==='gold'||s.type==='bubble'){
      if(!a.dash){aim(s.x);a.hit=pulse(f,5)}
    }else if(s.type==='wave')jump()
    else if(Math.abs(s.x-p.x)<95)dash()
  }
  if(p.vy<-50&&!a.down)a.jump=true
  return a
}

export function print() {
  for(let i=0;i<8;i++){
    const g=arena(i), log=new Set()
    const trial=tape(g,fight,90,stopFight,(s)=>log.add(s.boss?.phase+'-'+s.boss?.move))
    const bad=[]
    for(let k of [3,6,10,18]) {
      const still=tape(arena(i),(_,f)=>({hit:pulse(f,k)}),60,stopFight)
      const right=tape(arena(i),(_,f)=>({right:true,hit:pulse(f,k)}),60,stopFight)
      if(still.mode==='gift')bad.push('X'+k)
      if(right.mode==='gift')bad.push('→X'+k)
    }
    console.log(i,cast[i].name,trial.mode,trial.hp,trial.boss,(trial.frames/60).toFixed(1),JSON.stringify(trial.stats),[...log].join(','),'bypass',bad)
  }
}
if(process.argv[1]?.endsWith('runner.mjs'))print()
