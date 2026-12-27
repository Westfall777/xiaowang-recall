import { W,FLOOR as Y,clamp,lerp } from './core.js'
import { blade,bounce,overlaps } from './hero.js'
import { damageBoss } from './boss.js'
import { C,drawStar } from './paint.js'

export const dukeMoves={
  parcelRun:['到付包裹',.82,1.65,.87],
  chime:['三更问铃',.84,1.47,1.04]
}
const bellY=Y-186
const parcelY=Y-36
const closeBell=.42
function intercept(p,dir,x,y,w,h){
  const box=blade(p)
  return box&&p.slash>=.038&&!p.stun&&!p.dash&&p.attack.dir===dir&&overlaps(box,x,y,w,h)
}
export function dukePrepare(g,b){
  if(b.move==='parcelRun'){
    if(b.x<171)b.face=1
    if(b.x>W-171)b.face=-1
    const x=b.x+b.face*118
    b.parcel={x,from:x,to:b.face>0?W-39:39,late:b.phase>0}
    g.sound('box')
  }else{
    // Leave space between the shield and the bell, including at the wall.
    const x=clamp(g.p.x,86,W-86)
    b.bellX=Math.abs(x-b.x)>178?x:b.x+(b.x>W/2?-194:194)
    b.bellDrop=bellY
    b.doubleChime=b.phase>0
    g.sound('tell')
  }
}
function roll(b,to,speed){
  const q=b.parcel
  q.from=q.x;q.to=to
  b.timer=b.duration=Math.max(.12,Math.abs(q.to-q.from)/speed)
}
export function dukeStrike(g,b){
  if(b.move==='parcelRun'){
    roll(b,b.parcel.to,b.parcel.late?708:586)
    g.sound('lunge')
  }else g.sound('bell')
}
function parcelStep(g,b,t){
  const q=b.parcel,p=g.p
  q.x=lerp(q.from,q.to,t)
  if(q.returned){
    if(b.timer<=0){
      g.shock(b.x,Y,9)
      damageBoss(g,5,q.from)
    }
    return
  }
  if(p.y<=parcelY&&intercept(p,'down',q.x,parcelY,31,31)){
    q.returned=true
    bounce(g)
    p.ink=Math.min(9,p.ink+1)
    g.spark(q.x,parcelY,'#94fbea',16)
    g.popup(q.x,parcelY-74,'原路退回',C.teal)
    g.sound('parry')
    roll(b,b.x,956)
    return
  }
  if(Math.abs(p.x-q.x)<46&&p.y>parcelY-29)g.hurt(q.x,false,true)
  if(b.timer<=0){
    g.shock(q.x,Y,5)
    if(q.late&&!q.rebound){
      q.rebound=true
      roll(b,b.x,618)
    }
  }
}
function chimeStep(g,b,t){
  if(b.chimeBroken)return
  const x=b.bellX
  if(t<closeBell&&intercept(g.p,'up',x,bellY,36,37)){
    b.chimeBroken=true;b.frame=3
    g.spark(x,bellY,C.gold,23)
    g.event('ring',x,bellY,1,.28)
    g.sound('parry')
    g.popup(x,bellY-58,'金盾震落',C.teal)
    g.shock(b.x,b.y-83,6)
    return
  }
  const fall=clamp((t-closeBell)/.13,0,1)
  b.bellDrop=lerp(bellY,Y-35,fall*fall)
  if(t>=.55&&!b.fired){
    b.fired=1
    g.shock(x,Y,8)
    for(const side of [-1,1])g.fire(x,Y-29,side*506,0,'wave',26)
  }
  if(b.doubleChime&&t>=.84&&b.fired===1){
    b.fired=2
    g.sound('bell')
    for(const side of [-1,1])g.fire(x,Y-23,side*412,0,'wave',21)
  }
}
export function dukeActive(g,b,t){
  if(b.move==='parcelRun')parcelStep(g,b,t)
  else chimeStep(g,b,t)
}
function tip(a,x,y,label){
  x=clamp(x,122,W-122)
  a.rect(x-97,y-17,194,34,6,'#0a2032e9','#ffce8b',1.35)
  a.text(label,x,y,18,'#fff6ca')
}
function parcelArt(a,b,t){
  const q=b.parcel,x=q.x,y=parcelY
  const color=q.returned?C.teal:C.gold
  if(b.state==='wind'){
    const span=Math.abs(q.to-q.x)
    a.line(x,y,q.to,y,'#420b18cd',8)
    a.line(x,y,q.to,y,'#ffd085',2)
    for(let dx=52+(t*125)%48;dx<span;dx+=48){
      const cx=x+dx*b.face
      a.draw([cx-b.face*8,y-8,cx,y,cx-b.face*8,y+8],null,'#ff9365',3)
    }
    tip(a,x+b.face*76,y-100,q.late?'会折返 · 下劈退件':'跳过或下劈退件')
  }
  a.glow(x,y,78,q.returned?'#36eacb':'#f06535',.62)
  a.save()
  a.c.translate(x,y)
  a.c.rotate(b.state==='wind'?.07*Math.sin(t*18):(x-q.from)/39)
  a.rect(-30,-30,60,60,7,q.returned?'#1b867b':'#a03924',color,3)
  a.box(-6,-29,12,58,color);a.box(-29,-6,58,12,color)
  a.circle(0,0,15,'#562134',C.paper,2)
  a.brush(q.returned?'退':'急',0,-1,21,C.paper)
  a.restore()
  if(q.returned)drawStar(a,x+29,y-28,8,C.teal)
}
function bellArt(a,b,t){
  const x=b.bellX,y=b.bellDrop,wind=b.state==='wind'
  const u=1-b.timer/b.duration
  if(b.chimeBroken){
    for(let j=0;j<3;j++)drawStar(a,b.x+53*Math.cos(t*5+j*2.094),b.y-170+9*Math.sin(t*5+j*2.094),10,C.teal)
    return
  }
  const open=!wind&&u<closeBell
  const color=open?C.teal:wind?C.gold:'#ff895d'
  if(!b.fired){
    a.line(x,0,x,y-28,'#55172a',5)
    a.line(x,0,x,y-28,'#ffc076',1.7)
    a.fade(x-42,bellY+26,84,Y-bellY-26,[[0,'#e7402500'],[1,'#ee502f8a']])
    a.line(x-42,Y-4,x+42,Y-4,'#ffab61',4)
    tip(a,x,bellY-83,wind?'铃亮时上挑':open?'上挑破盾':b.doubleChime?'二重钟波':'跳过钟波')
  }
  if(open){
    a.draw([x-10,y+63,x,y+52,x+10,y+63],null,C.teal,3)
    a.line(x-42,y-50,x-42+84*(1-u/closeBell),y-50,C.teal,4)
  }
  a.glow(x,y,117,open?'#2cfade':'#ff883d',.53)
  a.save();a.c.translate(x,y);a.c.rotate(Math.sin(t*14)*(b.fired?.13:.07))
  a.circle(0,-30,9,'#762820',color,3)
  a.circle(0,24,10,'#ba541e',color,2)
  a.draw([-37,21,-27,6,-23,-15,-14,-25,14,-25,23,-15,27,6,37,21],'#b96b23',color,3,true)
  a.line(-33,11,33,11,color,3);a.diamond(0,-6,9,color)
  a.restore()
}
export function dukeArt(a,g,t){
  const b=g.boss
  if(!b||!['wind','act'].includes(b.state))return
  if(b.move==='parcelRun')parcelArt(a,b,t)
  if(b.move==='chime')bellArt(a,b,t)
}
