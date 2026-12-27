import { seaMoves,seaPrepare,seaStrike,seaActive } from './sea.js'
import { dukeMoves,dukePrepare,dukeStrike,dukeActive } from './dukes.js'
import { signatureMoves,signaturePrepare,signatureStrike,signatureActive,moveSignature } from './signature.js'
import { fighter } from './cast.js'
import { W, FLOOR as Y, clamp, sign, lerp, smooth, within } from './core.js'
import { houndMoves, hideHound, launchHound, houndStep, refuseExpress, signed } from './hound.js'

// Timings in seconds: readable wind-up, active movement, punish window.
export const moves = {
  ...houndMoves,...seaMoves,...dukeMoves,...signatureMoves,
  brush: ['照影横扫',.78,.27,.81],
  stamp: ['加急盖章',.83,.44,.92], stomp:['签收地震',.70,.66,.82],
  rush:  ['八百里急送',.68,.67,.85], leap:['移形换位',.51,.64,.62],
  snap:  ['看镜头',.81,.21,.79], burst:['连拍三张',.68,.42,.61],
  shot:  ['底片退回',.67,.27,.65],
  bark:  ['汪汪队列',.60,.30,.77], turn:['回头咬',.56,.86,.76],
  fan:   ['满纸秋风',.66,.67,.60], verses:['七步成诗',.79,.36,.78],
  gust:  ['平地起风',.63,1.07,.71], shield:['金铃破阵',.78,.87,1.53],
  tide:  ['起潮',.83,.48,.80], pearls:['六十秒语音',.62,.82,.75],
  dive:  ['俯冲',.63,.68,.67], clock:['停摆',.79,.46,.73],
  needle:['准点报时',.65,.55,.70], time:['迟到的秒针',.73,.48,.78],
  script:['覆印',.78,.48,.78], lotus:['万手开卷',.69,.53,.66],
  edict: ['全城通印',.93,.66,.78], sun:['落日封缄',.83,.55,.91]
}
export function makeBoss(id, rematch = false) {
  const d=fighter(id)
  const hp=Math.round(d.hp*(rematch?1.2:1))
  return { id,x:920,y:Y-(d.flying?63:0), hp,max:hp,face:-1,phase:0,seq:0,
    state:'ready',timer:.55,duration:.55, move:'',frame:0,flash:0,body:false,anger:0,
    inv:0,threat:[],contact:0,w:d.w, h:d.height*.82, age:0,streak:0 }
}
function enter(b,state,seconds,frame) {
  b.state=state
  b.timer=b.duration=seconds
  b.frame=frame
  b.body=false
  b.threat=[]
}
const charges=new Set(['rush','turn','shield'])
const jumps=new Set(['leap','stomp','stamp','dive'])
const shiftLines=['「多印一份，谁会知道？」','「这一次，轮到你来选。」']
const playerX = g => clamp(g.p.x,85,W-85)
function prepare(g,b) {
  b.chimeBroken=false
  const d=fighter(b.id), seq=d.moves[b.phase]
  b.move=seq[b.seq++ % seq.length]
  if(b.id===8){
    // Snapshot only when winding up. The player can change actions after
    // seeing the tell without moving the marked target or changing this move.
    b.copy=g.lastAction||'dash'
    b.move=({hit:'brush',jump:'stomp',heal:'snap',cast:'shot',dash:b.phase?'turn':'rush'})[b.copy]
  }
  b.face=sign(g.p.x-b.x)
  b.ax=b.x
  b.ay=b.y
  b.tx=playerX(g)
  b.ty=clamp(g.p.y-42,165,Y-42)
  b.fired=0
  const m=b.move
  enter(b,'wind',moves[m][1] * (b.phase ? .91 : 1),1)
  if(b.id===2){hideHound(g,b);return}
  if(signatureMoves[m]){signaturePrepare(g,b);return}
  if(seaMoves[m]){seaPrepare(g,b);return}
  if(dukeMoves[m]){dukePrepare(g,b);return}
  if (charges.has(m)) {
    b.tx=b.face>0?W-82:82
  }
  if (m==='leap') b.tx=b.x>W/2?234:W-234
  if (m==='stamp') {
    // Centre the hammer over the exact spot marked on the floor.
    b.impact=clamp(b.tx,82,W-82)
    b.tx=clamp(b.impact-b.face*52,94,W-94)
  }
  if (m==='stomp' || m==='dive') b.tx=clamp(b.tx+56*b.face,100,W-100)
  // All harmful columns are spawned here. Rendering and collision use the same bounds.
  const vertical=(x,w,delay,duration,type)=>g.zone(x-w/2,86,w,Y-83,delay,duration,type)
  const horizont=(y,h,delay,duration,type)=>g.zone(0,y-h/2,W,h,delay,duration,type)
  switch(m) {
    case 'brush': {
      const width=b.phase?413:344
      b.tx=clamp(b.tx,width*.5,W-width*.5)
      g.zone(b.tx-width*.5,b.ty-50,width,100,b.duration,.16,'mirror')
      break
    }
    case 'snap':
      g.zone(b.tx-62,b.ty-86,124,172,b.duration,.20,'exposure')
      break
    case 'burst':
      for(let k=0;k<3;k++) vertical(b.tx+(k-1)*186,99,b.duration+k*.18,.16,'photo')
      break
    case 'tide': case 'script': {
      const step=m==='script'?240:284
      for(let x=b.tx-6*step;x<W+84;x+=step)
        if(x>-84) vertical(x,m==='script'?115:121,b.duration,.33,m)
      break
    }
    case 'verses':
      for(let k=0;k<7;k++) vertical(100+(b.face<0?6-k:k)*180,79,b.duration+k*.115,.20,'verse')
      break
    case 'time':
      horizont(Y-31,68,b.duration,.18,'time')
      horizont(Y-229,65,b.duration,.18,'time')
      vertical(b.tx,108,b.duration+.27,.17,'time')
      break
    case 'clock': {
      const t=b.duration
      for(let i=-2;i<=2;i++) vertical(b.tx+i*290,86,t,.18,'time')
      break
    }
    case 'edict':
      for (let k=0;k<6;k++) vertical(105+214*k,117,b.duration,.20,'script')
      horizont(Y-37,80,b.duration+.33,.20,'sun')
      break
    case 'sun':
      horizont(b.ty,113,b.duration,.23,'sun')
      vertical(b.tx,120,b.duration,.23,'sun')
      break
  }
  g.sound(b.id===6?'tick':'tell')
}

function spread(g,b,n,speed,gap,kind,reflect=1,aim=true) {
  const sx=b.x+b.face*38, sy=b.y-b.h*.55
  const a=aim?Math.atan2(g.p.y-40-sy,g.p.x-sx):b.face<0?Math.PI:0
  for(let i=0;i<n;i++){
    const angle=a+(i-(n-1)/2)*gap
    const special=reflect>0 && i%reflect===0
    g.fire(sx,sy,Math.cos(angle)*speed,Math.sin(angle)*speed,
      special?'gold':kind,kind==='bubble'?20:14)
  }
}

function strike(g,b) {
  const m=b.move
  let duration=moves[m][2]
  if(charges.has(m)&&m!=='turn') {
    duration=clamp(Math.abs(b.tx-b.x)/(m==='shield'?1350:1150),.24,1)
  }
  enter(b,'act',duration,2)
  if(b.id===2){launchHound(g,b);return}
  if(signatureMoves[m]){signatureStrike(g,b);return}
  if(seaMoves[m]){seaStrike(g,b);return}
  if(dukeMoves[m]){dukeStrike(g,b);return}
  if (m==='shield'||m==='rush'||m==='turn'||m==='dive') g.sound('lunge')
  else if (['snap','burst'].includes(m)) g.sound('click')
  else if (['clock','time','needle'].includes(m)) g.sound('bell')
  else g.sound('swish')
  switch(m){
    case 'brush':
      if(b.phase)g.fire(b.x,b.y-54,b.face*433,0,'gold',16)
      break
    case 'shot': spread(g,b,5,446,.23,'lens',2); break
    case 'bark': spread(g,b,5,392,.28,'howl',3); g.sound('bark'); break
    case 'needle': spread(g,b,7,475,.185,'pin',3); break
    case 'fan': spread(g,b,5,362,.32,'leaf',3); break
    case 'lotus':
      for(let i=0;i<15;i++){
        const a=i*Math.PI*2/15
        g.fire(b.x,b.y-90,340*Math.cos(a),340*Math.sin(a),i%3===0?'gold':'ink',15)
      }
      break
    case 'sun': spread(g,b,3,378,.47,'ink',2);break
  }
}

function impact(g,b,x) {
  const deep = b.move==='stomp'
  g.shock(x,Y,deep?14:9)
  g.zone(x-(deep?106:82),Y-107,deep?212:164,111,0,.15,'smash')
  for(const dir of [-1,1]) g.fire(x,Y-22,dir*(deep?455:360),0,'wave',21)
}

function active(g,b,t) {
  const m=b.move
  if(b.id===2){
    houndStep(g,b,t)
    if(b.timer<=0)enter(b,'recover',moves[m][3],0)
    return
  }
  if(signatureMoves[m]){
    signatureActive(g,b,t)
    if(b.hp>0&&b.timer<=0)enter(b,'recover',moves[m][3],0)
    return
  }
  if(seaMoves[m]){
    seaActive(g,b,t)
    if(b.hp>0&&b.timer<=0)enter(b,'recover',moves[m][3],0)
    return
  }
  if(dukeMoves[m]){
    dukeActive(g,b,t)
    if(b.hp>0&&b.timer<=0)enter(b,'recover',moves[m][3],0)
    return
  }
  if(m==='brush')b.x=lerp(b.ax,clamp(b.tx-b.face*96,90,W-90),smooth(t))
  if(charges.has(m)){
    b.body=true
    const u=m==='turn' ? (t<.53?t/.53:1-(t-.53)/.47) : t
    b.x=lerp(b.ax,b.tx,u)
    b.y=Y
    if(m==='turn'&&t>.53) b.face=sign(b.ax-b.tx)
  } else if (jumps.has(m)) {
    if(m==='dive'){
      b.x=lerp(b.ax,b.tx,smooth(t))
      b.y=lerp(b.ay,Y,t)+Math.sin(t*Math.PI)*25
      b.body=true
    } else {
      b.x=lerp(b.ax,b.tx,smooth(t))
      b.y=lerp(b.ay,Y,t)-Math.sin(t*Math.PI)*(m==='stamp'?108:217)
      b.frame=t<.76?1:2
      b.body=m==='leap'
    }
  }
  if(m==='gust'){
    g.wind=b.face*238
    if(b.fired<3 && t>=b.fired*.38){
      g.fire(b.x,b.y-(b.fired===1?169:38),b.face*420,0,b.fired===1?'gold':'leaf',20)
      b.fired++
    }
  }
  if(m==='pearls'&&b.fired<4 && t>=b.fired*.28){
    spread(g,b,3,240+b.fired*15,.58,'bubble',3)
    b.fired++
  }
  if(b.timer<=0){
    if(m==='stamp'||m==='stomp') impact(g,b,m==='stamp'?b.impact:b.x)
    if(m==='shield') g.shock(b.x,Y,12)
    if(m==='dive') {
      g.shock(b.x,Y,6)
      if(b.phase>0) for(const f of [-1,1]) g.fire(b.x,Y-22,f*388,0,'wave',18)
    }
    enter(b,'recover',moves[m][3],m==='shield'?3:2)
  }
}

export function bossStep(g,dt) {
  const b=g.boss,d=fighter(b.id)
  moveSignature(g,dt)
  b.timer-=dt
  b.age+=dt
  b.inv=Math.max(0,b.inv-dt)
  b.flash=Math.max(0,b.flash-dt)
  b.contact=Math.max(0,b.contact-dt)
  const t=clamp(1-b.timer/b.duration,0,1)
  switch(b.state) {
    case 'ready':
      b.face=sign(g.p.x-b.x)
      if(d.flying) {
        const target=Y-56+Math.sin(b.age*2.1)*29
        b.y=lerp(b.y,target,Math.min(1,dt*6))
        if(within(g.p.x,b.x,154)) b.x=clamp(b.x-b.face*122*dt,110,W-110)
      } else if(Math.abs(b.x-g.p.x)>262){
        b.x+=b.face*137*dt
      }
      if(b.timer<=0) prepare(g,b)
      break
    case 'wind':
      if(b.timer<=0) strike(g,b)
      break
    case 'act': active(g,b,t); break
    case 'recover':
      if(b.id===2&&signed(g,b)){
        g.popup(b.x,b.y-135,'已签收','#ffd390')
        enter(b,'ready',.15,1)
        break
      }
      if(t>.37 && b.move!=='shield'&&b.id!==2) b.frame=0
      if(b.timer<=0) enter(b,'ready',.38-b.phase*.055,0)
      break
    case 'shift':
      if(b.id===7) {
        b.x=lerp(b.ax,W/2,smooth(t))
        b.y=lerp(b.ay,Y-98,smooth(t))
      }
      if(b.timer<=0) enter(b,'ready',.33,0)
      break
  }
}

export function contactBoss(g) {
  const b=g.boss
  if(b.vanished)return
  const shoulder=b.id!==2&&(b.state==='ready'||b.state==='wind')
  if((b.body||shoulder) && within(g.p.x,b.x,b.body?b.w+14:b.w*.74) && g.p.y>b.y-b.h+8 && g.p.y-70<b.y && b.contact===0) {
    if(g.hurt(b.x,false,b.body)) b.contact=.35
  }
}

export function commitMove(g,kind){
  g.lastAction=kind
  const b=g.boss
  if(b?.id!==8||kind==='hit')return
  if(b.streak===3){
    g.spark(b.x,b.y-58,'#e5bdff',22)
    g.event('ring',b.x,b.y-48,0,.31)
    g.sound('box')
    if(g.bannerText?.id==='mirror')g.bannerText=null
  }
  b.streak=0
}

// All damage routes including reflected mail are checked here, before resource gains.
export function guard(b,x,down=false) {
  if(b.id===4&&b.chimeBroken)return false
  if(b.id===8)return b.streak===3
  return b.id===4 && b.state!=='recover' && b.state!=='shift' &&
    (x-b.x)*b.face>=-6 && !down
}
export function damageBoss(g,amount,sourceX,down=false,blade=false,returned=false) {
  const b=g.boss
  if(!b||b.vanished||b.state==='shift'||b.hp<=0) return false
  const refused=returned&&b.id===2&&b.move==='express'
  if(b.inv>0&&!refused)return false
  if(guard(b,sourceX,down)){
    g.spark(b.x+b.face*55,b.y-72,'#ffca5a',10)
    g.sound('block')
    b.flash=.07
    return false
  }
  const d=fighter(b.id)
  b.hp=Math.max(0,b.hp-amount)
  b.flash=.095
  b.inv=.054
  g.event('impact',b.x+sign(sourceX-b.x)*b.w*.68,b.y-b.h*.5,b.face,.12)
  g.spark(b.x,b.y-b.h*.5,d.color,10)
  g.shake=Math.max(g.shake,4)
  g.sound('hit')
  if(b.hp===0) {g.win();return true}
  if(refused){
    refuseExpress(g,b)
    enter(b,'recover',1.44,3)
  }
  if(b.id===8&&blade){
    b.streak++
    if(b.streak===3){
      g.sound('block')
      g.banner('三笔被看穿 · 跳跃、冲刺或瞪眼破镜',1.8)
      g.bannerText.id='mirror'
    }
  }
  const phases=d.moves.length
  const next=Math.min(phases-1,Math.floor((1-b.hp/b.max)*phases))
  if(next>b.phase){
    // Only the final foe clears the arena between seals; smaller bosses change patterns in place.
    b.phase=next
    b.seq=0
    if(b.id===7) {
      b.hp=Math.ceil(b.max*(phases-next)/phases)
      b.ax=b.x; b.ay=b.y
      enter(b,'shift',1.44,1)
      g.shots=[];g.zones=[]
      g.sound('phase')
      g.banner(shiftLines[b.phase-1],1.6)
      g.shock(b.x,b.y-75,10)
      g.p.ink=Math.min(g.p.ink+2,9)
    } else {
      g.sound('phase')
      g.spark(b.x,b.y-b.h/2,'#ff7367',24)
    }
  }
  return true
}
