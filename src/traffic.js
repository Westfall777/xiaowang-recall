import { clamp, within, sign, lerp, smooth } from './core.js'
import { overlaps } from './hero.js'
import { damageBoss } from './boss.js'

export function makeFoe([type,x,y],i) {
  return {
    type, x,y,ox:x,oy:y, ax:x,ay:y, tx:x,ty:y, face:-1, w:[25,25,29][type],h:[44,51,62][type],
    hp:[4,3,6][type], pose:0, state:'wait', t:.6+i%3*.31, flash:0,age:i
  }
}
function launch(g,e) {
  const p=g.p
  e.state='attack'
  e.ax=e.x;e.ay=e.y
  e.pose=2
  e.t=[.63,.75,.25][e.type]
  if(e.type===2){
    const a=Math.atan2(p.y-39-(e.y-37),p.x-e.x)
    g.fire(e.x+e.face*22,e.y-37,Math.cos(a)*340,Math.sin(a)*340,'gold',14)
    g.sound('spit')
  }
}
export function foesStep(g,dt) {
  const p=g.p
  // Only the nearest unsolved mailbox winds up. A letter keeps its own
  // return address even when the player runs past a different station.
  let nearest=null
  const active=e=>!(g.save.stamps.kite&(1<<e.i))
  for(const e of g.senders)if(active(e)&&Math.abs(e.x-p.x)<465&&
    (!nearest||Math.abs(e.x-p.x)<Math.abs(nearest.x-p.x)))nearest=e
  for(const e of g.senders){
    if(e!==nearest||Math.abs(p.x-e.x)<55){
      e.t=Math.max(.84,e.t);e.ready=false;continue
    }
    e.t-=dt
    if(e.t<=.72&&!e.ready){
      e.ready=true;e.tx=p.x;e.ty=p.y-41
      g.sound('tell')
    }
    if(e.t<=0){
      const a=Math.atan2(e.ty-e.y,e.tx-e.x)
      g.fire(e.x,e.y,Math.cos(a)*365,Math.sin(a)*365,'gold',16).sender=e
      g.sound('spit')
      e.t=2.38;e.ready=false
    }
  }
  for(const e of g.foes){
    if(e.hp<=0 || Math.abs(e.x-p.x)>865 || Math.abs(e.y-p.y)>594)continue
    e.t-=dt;e.age+=dt;e.flash=Math.max(0,e.flash-dt)
    if(e.state==='wait'){
      e.face=sign(p.x-e.x)
      if(e.type===1){
        e.y=lerp(e.y,e.oy+Math.sin(e.age*3.5)*21,dt*6)
        e.x=lerp(e.x,e.ox+Math.sin(e.age*2)*51,dt*3)
        e.pose=[0,1,2,1][Math.floor(e.age*11)%4]
      }
      if(e.t<=0&&within(e.x,p.x,[242,339,590][e.type]) && within(e.y,p.y,[123,277,246][e.type])){
        e.state='warn'
        e.pose=1
        e.t=[.43,.53,.76][e.type]
        e.tx=e.type===0?clamp(p.x+e.face*41,e.ox-116,e.ox+116):p.x
        e.ty=p.y-16
      }
    }else if(e.state==='warn'){
      if(e.t<=0)launch(g,e)
    }else {
      const t=clamp(1-e.t/[.63,.75,.25][e.type],0,1)
      if(e.type===0){
        e.x=lerp(e.ax,e.tx,t)
        e.y=e.oy-Math.sin(t*Math.PI)*92
      } else if(e.type===1){
        const k=smooth(t<.47?t/.47:(1-t)/.53)
        e.x=lerp(e.ax,e.tx,k)
        e.y=lerp(e.ay,e.ty,k)
      }
      if(e.t<=0) { e.state='wait';e.pose=0;e.t=[.86,1.15,1.45][e.type] }
    }
  }
}
export function contactFoes(g){
  const p=g.p
  for(const e of g.foes){
    if(e.hp>0&&within(e.x,p.x,e.w+14)&&p.y>e.y-e.h+3&&p.y-68<e.y)
      g.hurt(e.x,false,e.state==='attack'&&e.type!==2)
  }
}
export function hazardsStep(g,dt) {
  const p=g.p
  for(const z of g.zones) {
    z.time-=dt
    if(z.time<=0&&!z.triggered){
      z.triggered=true
      g.shake=Math.max(g.shake,4)
      g.spark(z.x+z.w/2,z.y+z.h-14,z.kind==='tide'?'#92fffa':'#ffc283',10)
    }
    if(z.time<=0&&z.time>-z.duration&&overlaps([z.x+z.w/2,z.y+z.h/2,z.w/2,z.h/2],p.x,p.y-37,15,33))g.hurt(z.x+z.w/2,false,true)
  }
  g.zones=g.zones.filter(z=>z.time>-z.duration)
  for(const s of g.shots){
    if(s.dead)continue
    s.age+=dt
    s.x+=s.vx*dt;s.y+=s.vy*dt
    if(s.type==='bubble')s.vy-=13*dt
    if(s.x<-30||s.x>g.room.width+30||s.y>g.room.height+28||s.y<-40||s.age>5){s.dead=true;continue}
    const box=[s.x,s.y,s.r,s.r]
    if(s.friendly){
      if(s.sender&&s.type==='return'){
        const target=s.sender
        if(overlaps(box,target.x,target.y,26,32)){
          s.dead=true
          g.stamp(target.i,target.x,target.y)
        }
        continue
      }
      const targets=g.boss?[g.boss]:g.foes
      for(const target of targets) {
        if(target.vanished||target.hp<=0||!overlaps(box,target.x,target.y-target.h*.5,target.w,target.h*.5))continue
        const memory=s.hit?.get(target)
        if(memory&&(memory.n>=2||s.age-memory.t<.075))continue
        const amount=memory?2:s.damage
        const ok=target===g.boss?damageBoss(g,amount,s.origin,false,false,s.express&&s.type==='return'):g.hitFoe(target,amount,sign(s.vx))
        if(!ok||!s.through){ s.dead=true;break }
        s.hit.set(target,{n:memory?2:1,t:s.age})
      }
    }else if(!s.passive&&overlaps(box,p.x,p.y-38,14,32)) {
      if(g.hurt(s.x,false,true)&&s.type!=='wave')s.dead=true
    }
  }
  g.shots=g.shots.filter(s=>!s.dead)
  if(p.y>g.room.height+12)g.hurt(p.x,true)
  else for(const [x,y,w] of g.room.thorns) {
    if(p.x>x-10&&p.x<x+w+10&&p.y>y-26&&p.y-60<y+6&&p.inv<=0)g.hurt(p.x,true)
  }
}
