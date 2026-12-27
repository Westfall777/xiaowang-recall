import { clamp, toward, sign, within, FLOOR } from './core.js'
import { damageBoss,commitMove } from './boss.js'
import { hpCap } from './world.js'

export function newPlayer(x,y,face,save) {
  return {
    x,y,face, vx:0,vy:0, knock:0, hp:hpCap(save),ink:3, floor:null, lastSafe:[x,y],
    air:0,jumps:0,coyote:.10, buffer:0,jumpDown:false, dash:0, dashCD:0, dashDir:1, spentDash:false, drop:0,
    cool:0,slash:0,attack:null,queue:0,queuedAim:null,queuedKind:null,combo:0,chain:0,charge:0,cast:0,
    follow:0,pivot:0,lean:0,reach:0,lift:0,
    dashBuffer:0,dashAim:0,canReply:false,reply:0,
    stun:0,inv:0,blink:0,run:0,foot:0,crush:0,rest:0
  }
}

function cut(g) {
  const p=g.p, held=p.queuedAim
  const dir=held.up?'up':held.down&&!p.floor?'down':'side'
  const reply=p.reply>0
  commitMove(g,'hit')
  p.reply=0
  p.slash=.183
  p.follow=p.slash+.075
  p.cool=g.has(6)?.228:.277
  p.combo=p.chain>0?(p.combo+1)%3:0
  p.chain=.64
  p.queue=0
  p.attack={dir,face:p.face,hit:new Set(),strong:p.combo===2&&g.has(6),reply}
  g.sound(reply?'reply':'swish')
  if(reply)g.event('riposte',p.x,p.y-47,p.face,.24)
}
export function blade(p) {
  const a=p.attack
  if(!a||p.slash<=0) return
  if(a.reply&&a.dir==='side') return [p.x,p.y-62,189,70]
  if(a.reply&&a.dir==='up') return [p.x,p.y-127,90,115]
  if(a.reply&&a.dir==='down') return [p.x,p.y+36,82,98]
  if(a.dir==='up') return [p.x,p.y-115,62,93]
  if(a.dir==='down') return [p.x,p.y+27,58,77]
  return [p.x+a.face*71,p.y-49,76,54]
}
export const overlaps=(box,x,y,hw,hh) => within(x,box[0],hw+box[2]) && within(y,box[1],hh+box[3])
export function bounce(g) {
  const p=g.p
  p.vy=-781; p.floor=null; p.jumps=1; p.spentDash=false; p.coyote=0
  g.spark(p.x,p.y+15,'#bffff2',12)
  g.sound('spring')
}
export function checkBlade(g) {
  const p=g.p, a=p.attack, box=blade(p)
  if(!box||p.slash<.038||p.stun>0||p.dash>0) return
  const down=a.dir==='down'
  const touched=(target,x,y,w,h)=>{
    if(a.hit.has(target)||!overlaps(box,x,y,w,h)) return false
    if(down && y<p.y-2) return false
    a.hit.add(target)
    return true
  }
  let landed=false
  if(down){
    for(const [i,pad] of g.room.bells.entries()) {
      if(touched(pad,pad[0],pad[1],41,26)){
        bounce(g)
        if(g.room.id==='drums')g.stamp(i,pad[0],pad[1])
        g.spark(pad[0],pad[1],'#ffcb63',18)
        p.ink=Math.min(9,p.ink+1)
      }
    }
    for(const row of g.room.thorns) {
      const [x,y,w]=row
      if(touched(row,x+w/2,y-17,w/2,16)) bounce(g)
    }
  }
  const b=g.boss, power=a.reply?4:a.strong?3:2
  if(b&&!b.vanished&&touched(b,b.x,b.y-b.h/2,b.w,b.h/2)){
    if(damageBoss(g,power,p.x,down,true)) landed=true
    if(a.dir==='side') p.knock=-a.face*92
  }
  for(const e of g.foes){
    if(e.hp>0 && touched(e,e.x,e.y-e.h/2,e.w,e.h/2)){
      g.hitFoe(e,power,a.reply?sign(e.x-p.x):a.face)
      landed=true
    }
  }
  for(const chest of g.chests){
    if(!chest.used&&touched(chest,chest.x,chest.y-23,33,25)){
      chest.used=true
      p.ink=Math.min(9,p.ink+3)
      g.popup(chest.x,chest.y-67,'墨 +3','#a8fff6')
      g.sound('box')
      g.spark(chest.x,chest.y-24,'#ffd483',14)
      if(down)bounce(g)
    }
  }
  for(const shot of g.shots) {
    if(shot.friendly||shot.dead||!['gold','bubble'].includes(shot.type)) continue
    if(!touched(shot,shot.x,shot.y,shot.r,shot.r)) continue
    g.spark(shot.x,shot.y,'#ffffc5',12)
    if(shot.type==='bubble') shot.dead=true
    else {
      const target=shot.sender||b||g.foes.filter(e=>e.hp>0).sort((a,b)=>Math.abs(a.x-p.x)-Math.abs(b.x-p.x))[0]
      const ang=target? Math.atan2(target.y-target.h*.5-shot.y,target.x-shot.x): (p.face>0?0:Math.PI)
      Object.assign(shot,{friendly:true,vx:850*Math.cos(ang),vy:850*Math.sin(ang),type:'return',origin:p.x,damage:4})
      g.stats.parries++
    }
    g.sound('parry'); landed=true
  }
  if(landed){
    if(a.reply&&!a.claimed){
      a.claimed=true;g.stats.replies++
      g.sound('parry')
      g.spark(p.x,p.y-56,'#fff2b3',17)
    }
    p.ink=Math.min(9,p.ink+(down&&g.has(3)?2:1))
    if(down) bounce(g)
    if(g.mode==='play') g.hitStop=.041
  }
}

function useInk(g,keys,dt) {
  const p=g.p,cost=g.has(5)?2:3
  if(p.queue&&p.queuedKind==='cast'&&!p.cool&&!p.dash){
    p.queue=0
    if(p.ink<3){
      g.banner('需要三滴墨 · 挥笔命中就有',1.15)
      g.sound('empty')
    } else {
      p.ink-=3;p.cast=.29;p.cool=.36;p.charge=0;commitMove(g,'cast')
      g.sound('cast')
      const vertical=p.queuedAim.up
      const s=g.fire(p.x,p.y-55,vertical?0:p.face*895,vertical?-895:0,'eye',30)
      Object.assign(s,{friendly:true,origin:p.x,damage:5, through:g.has(1), next:0,hit:new Map()})
      g.spark(p.x,p.y-56,'#cea1ff',18)
      g.flash=.07;g.stats.spells++
    }
  }
  if(keys.pressed.heal && (p.hp>=hpCap(g.save)||p.ink<cost)){
    g.banner(p.hp>=hpCap(g.save)?'生命已满':'凝神需要'+cost+'滴墨',1)
  }
  const canHeal=keys.held.heal&&p.floor&&!p.dash&&!p.slash&&!p.cast&&
    p.hp<hpCap(g.save)&&p.ink>=cost&&!keys.pressed.jump
  if(canHeal){
    if(!p.charge) g.sound('focus')
    p.charge+=dt
    if(p.charge>=.78) {
      p.hp++;p.ink-=cost;p.charge=0;g.stats.heals++;commitMove(g,'heal')
      g.spark(p.x,p.y-56,'#abfff4',25)
      g.popup(p.x,p.y-119,'回信 +1','#d5ffe2')
      g.sound('heal')
    }
  }else p.charge=0
}

function jump(g) {
  const p=g.p
  if(p.jumpDown&&p.floor&&!p.floor.hard) {
    p.drop=.16;p.y+=7;p.vy=130;p.floor=null;p.coyote=p.buffer=0;p.jumps=1
    return
  }
  const first=p.floor||p.coyote>0
  if(!first && (!g.has(0)||p.jumps>=2))return
  p.vy=first?-831:-793
  p.jumps=first?1:2
  p.floor=null
  p.charge=p.buffer=p.coyote=0
  g.stats.jumps++;commitMove(g,'jump')
  g.sound(first?'jump':'double')
  g.spark(p.x,p.y,first?'#e2c7a0':'#b7fff9',first?5:13)
  if(!first) g.event('wings',p.x,p.y,0,.29)
}

// Preserve one tap through a dash cancel, including any outstanding weapon
// recovery. A new tap replaces it, and cooldowns still set the attack rate.
function actionWindow(p){
  if(p.dash)return Math.max(p.dash+.073,p.cool+.025)
  // Give directional changes and aerial chains a little extra lead time.
  // A neutral repeated attack keeps its original timing.
  const aim=p.queuedAim
  return !p.stun&&(!p.floor||aim.x||aim.up||aim.down)?.155:.124
}
function move(g,keys,dt) {
  const p=g.p, held=keys.held
  const dir=Number(!!held.right)-Number(!!held.left)
  if(p.floor) {
    p.coyote=.10;p.jumps=0;p.air=0;p.spentDash=false
    p.x+=p.floor.mx||0
    p.y=p.floor.y
  }else {
    p.coyote=Math.max(0,p.coyote-dt)
    if(!p.coyote) p.jumps=Math.max(p.jumps,1)
    p.air+=dt
  }
  if(keys.pressed.hit||keys.pressed.cast){
    p.queuedKind=keys.pressed.hit?'hit':'cast'
    p.queuedAim=keys.aim||{x:dir,up:!!held.up,down:!!held.down}
    p.queue=actionWindow(p)
  }
  if(keys.pressed.dash&&p.dashCD<=.102&&p.stun<=.125){
    p.dashBuffer=Math.max(.11,p.stun+.02)
    p.dashAim=keys.dashDir||dir||p.face
  }
  if(keys.pressed.jump){
    p.buffer=Math.max(.14,p.dash+.065)
    p.jumpDown=keys.jumpDown??!!held.down
  }
  if(dir||p.buffer||p.queue||keys.pressed.dash||keys.pressed.cast||held.heal)p.rest=0
  if(!p.stun){
    if(dir&&!p.dash&&!p.charge){
      if(p.floor&&dir!==p.face&&Math.abs(p.vx)>170)p.pivot=.09
      p.face=dir
    }
    if(p.dashBuffer && !p.dashCD && (!p.spentDash||p.floor)) {
      const boosted=g.has(2)&&p.floor
      p.canReply=p.inv<=0
      p.dash=boosted?.178:.155
      p.dashCD=boosted?.397:.539
      p.dashTotal=p.dashCD;commitMove(g,'dash')
      p.dashDir=p.face=dir||p.dashAim
      p.dashBuffer=0
      if(p.queue)p.queue=actionWindow(p)
      if(p.buffer)p.buffer=p.dash+.065
      p.spentDash=true
      p.vy=p.knock=p.charge=p.slash=p.cast=p.follow=p.pivot=0
      p.inv=Math.max(p.inv,p.dash+.04)
      g.sound('dash')
      g.stats.dashes++
      g.event('dash',p.x,p.y,p.dashDir,.19)
    }
    const tryJump=p.buffer&&!p.dash
    if(tryJump)jump(g)
    if((keys.released.jump||tryJump&&!p.buffer&&!held.jump)&&p.vy<-290)p.vy*=.44
    if(p.queue&&!p.dash&&!p.cool){
      if(!dir&&p.queuedAim.x)p.face=p.queuedAim.x
      if(p.queuedKind==='hit')cut(g)
    }
    useInk(g,keys,dt)
  }
  if(p.dash>0) {
    p.vx=p.dashDir*1190
    p.vy=0
    if(Math.floor(p.dash*120)%3===0) g.event('echo',p.x,p.y,p.dashDir,.16)
  } else {
    const target=p.stun||p.charge?0:dir*(p.cast?106:376)
    p.vx=toward(clamp(p.vx,-392,392),target,(p.floor?5450:3960)*dt)
    p.vy=Math.min(1010,p.vy+2260*dt)
  }
  p.knock=toward(p.knock,0,1390*dt)
  p.x+=(p.vx+p.knock+(p.dash?0:g.wind))*dt
  const old=p.y
  p.y+=p.vy*dt
  if(p.y<89){p.y=89;p.vy=Math.max(0,p.vy)}
  let landing=null
  if(p.vy>=0){
    for(const f of g.platforms){
      if((p.drop&&!f.hard)||p.x<f.x-11||p.x>f.x+f.w+11)continue
      if(old<=f.y-(f.my||0)+3 && p.y>=f.y-.5 && (!landing||landing.y>f.y))landing=f
    }
  }
  if(landing){
    if(!p.floor&&p.vy>441) {
      g.spark(p.x,landing.y,'#f8d7a6',6)
      g.sound('land')
      p.crush=.084
    }
    p.y=landing.y;p.vy=0
    if(!landing.dx&&!landing.dy && p.x>landing.x+39 && p.x<landing.x+landing.w-39 &&
      !g.room.thorns.some(([x,y,w])=>within(y,p.y,24)&&p.x>x-65&&p.x<x+w+65)) p.lastSafe=[p.x,p.y]
  }
  p.floor=landing
  if(p.floor&&Math.abs(p.vx)>66&&!p.dash) {
    // Cels 1 and 3 plant a foot. Match sound to distance, not a second timer.
    const prev=Math.floor(p.run)
    p.run=(p.run+dt*Math.abs(p.vx)/32)%4
    if(!p.foot&&prev!==Math.floor(p.run)&&Math.floor(p.run)%2){
      g.sound('step');p.foot=.14
    }
  }
}

export function heroStep(g,keys,dt) {
  const p=g.p
  for(const k of ['drop','cool','dash','dashCD','dashBuffer','reply','cast','stun','inv','chain','queue','slash','buffer','foot','crush','rest','follow','pivot'])
    p[k]=Math.max(0,p[k]-dt)
  p.blink+=dt
  if(p.blink>4.35)p.blink=0
  move(g,keys,dt)
  if(g.boss)p.x=clamp(p.x,34,g.room.width-34)
  checkBlade(g)
  animate(p,dt)
}

export function hurt(g,x,fall=false,attack=false) {
  const p=g.p
  if(g.mode!=='play')return false
  // The active dash must actually intersect an attack. Walking into a foe
  // during recovery protection or grazing two columns never awards two replies.
  if(!fall&&attack&&p.dash>0&&p.canReply){
    p.canReply=false
    p.reply=1.35;p.cool=0
    g.stats.evades++
    g.hitStop=Math.max(g.hitStop,.024)
    g.spark(p.x,p.y-45,'#ffda76',13)
    g.event('evade',p.x,p.y-46,p.dashDir,.34)
    g.sound('parry')
  }
  if(!fall&&(p.inv>0||p.dash>0))return false
  if(fall){
    ;[p.x,p.y]=p.lastSafe
    p.vx=p.vy=p.knock=0
    p.floor=null;p.spentDash=false;p.jumps=0
    p.coyote=.12
    g.ignoreDirection=0
    g.caughtDir=g.walkInput
    g.holdTime=0
    g.stats.falls++
  }
  p.hp--
  p.charge=p.dash=p.cast=p.slash=p.rest=p.queue=p.buffer=p.dashBuffer=p.reply=p.follow=p.pivot=0
  p.reach=p.lift=p.lean=0
  p.stun=fall?.13:.19
  p.inv=g.save.gentle?1.65:1.02
  if(!fall){p.knock=sign(p.x-x)*428;p.vy=-248;p.floor=null}
  g.shake=11;g.flash=.14;g.hitStop=.058
  g.stats.hits++
  g.spark(p.x,p.y-42,'#ff7e72',18)
  g.sound('ouch')
  if(p.hp<=0)g.die()
  return true
}

export function pose(p){
  if(p.stun)return 14
  if(p.dash)return 9
  if(p.charge||p.rest)return 15
  if(p.slash){
    if(p.slash>.15 && p.attack.dir==='side') return 10
    return {up:12,down:13,side:11}[p.attack.dir]
  }
  if(p.cast)return 10
  if(!p.floor)return p.vy<0?7:8
  if(p.pivot>.038||p.crush>.036)return 6
  if(p.queue&&p.cool<.086)return 10
  if(Math.abs(p.vx)>74)return Math.floor(p.run)
  return p.blink<.12?5:4
}

// The cels change immediately on input. Carry the body's momentum across the
// cut on the 120 Hz clock, leaving the physical feet and blade boxes untouched.
function animate(p,dt){
  const speed=clamp(p.vx/376,-1,1)
  let lean=0,reach=0,lift=0
  if(p.stun){
    lean=clamp(p.knock/428,-1,1)*.135
    reach=lean*22
  }else if(p.dash){
    reach=p.dashDir*6
    lean=p.dashDir*.044
  }else if(p.slash){
    const {face,dir,reply}=p.attack
    const phase=1-p.slash/.183
    const swing=Math.sin(phase*Math.PI)
    if(dir==='side'){
      reach=face*((reply?10:6)*swing-2)
      lean=face*(p.combo===1?-1:1)*(.17*phase-.078)
    }else{
      lift=(dir==='up'?5:-3)*swing
      lean=face*(phase-.5)*.14
    }
  }else if(p.cast){
    reach=-p.face*5*Math.sin(p.cast/.29*Math.PI)
    lean=reach*.013
  }else if(!p.floor){
    lean=speed*.047+p.face*clamp(p.vy/950,-1,1)*.051
    lift=1.8*Math.max(0,1-Math.abs(p.vy)/400)
  }else if(p.pivot){
    reach=-p.face*4*p.pivot/.09
    lean=p.face*.094
  }else if(p.crush){
    lean=speed*.075
    lift=2*Math.sin(Math.PI*p.crush/.084)
  }else if(!p.rest&&!p.charge&&Math.abs(p.vx)>74){
    const stride=p.run*Math.PI
    lift=Math.max(0,Math.sin(stride))*4
    lean=speed*(.018+.029*Math.cos(stride))
    reach=speed*1.9*Math.cos(stride)
  }else if(p.follow){
    lean=-p.attack.face*.055*p.follow/.075
  }
  const k=1-Math.exp(-dt*43)
  p.reach+=(reach-p.reach)*k
  p.lean+=(lean-p.lean)*k
  p.lift+=(lift-p.lift)*k
}
