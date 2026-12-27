import { clamp,lerp,FLOOR as Y } from './core.js'
import { pose } from './hero.js'
import { fighter } from './cast.js'
import { moves,guard } from './boss.js'
import { C,drawStar } from './paint.js'
import { houndArt,foldMail,pawFlare } from './houndArt.js'

function shadow(a,x,y,r,alpha=.35){
  const c=a.c
  c.save();a.alpha(alpha)
  c.fillStyle='#050615'
  c.beginPath();c.ellipse(x,y,r,7,0,0,Math.PI*2);c.fill();c.restore()
}

function reticle(a,x,y,r,t,color){
  const c=a.c;c.save()
  c.translate(x,y);c.rotate(t*.46)
  a.circle(0,0,r,null,color,2)
  for(let j=0;j<4;j++){
    c.rotate(Math.PI/2)
    a.line(r-7,0,r+11,0,color,3)
  }
  a.diamond(0,0,r*.18,color)
  c.restore()
}

const mirrorMoves={
  hit:[11,'学你挥笔'],jump:[7,'学你起跳'],cast:[10,'学你瞪眼'],heal:[15,'学你凝神'],dash:[9,'学你冲刺']
}
function bossArt(a,g,t){
  const b=g.boss, d=fighter(b.id),x=b.x,y=b.y
  const c=a.c
  const amt=clamp(1-b.timer/b.duration,0,1),m=b.move
  const wind=b.state==='wind'
  const shift=b.state==='shift'
  const knock=b.frame===3,flip=b.face===1&&b.id!==7
  const z=d.height*[1,1.01,1,.83][b.frame]
  const lift=d.flying&&!knock?Math.sin(t*3.2)*4:0
  if(!b.vanished)shadow(a,x,Y,d.w*.98,clamp(.35-(Y-y)/520,.09,.34))
  if(b.id===2){houndArt(a,b,t);return}
  if(b.id===7){
    const r=149+Math.sin(t*1.66)*9
    c.save();c.translate(x,y-z/2)
    c.rotate(t*.23)
    a.glow(0,0,r*1.53,'#fff065',.38)
    a.circle(0,0,r,null,'#ffdda871',2)
    for(let k=0;k<24;k++){
      c.rotate(Math.PI/12)
      a.diamond(r,0,k%4===0?6:2,C.gold)
    }
    c.restore()
  }
  if(wind){
    const target='#ff8865'
    const p=amt
    const q=.65+.33*Math.sin(b.timer*24)
    a.glow(x,y-z*.47,z*.93,target,q*.65)
    if(['rush','turn','shield'].includes(m)){
      const x2=b.tx
      a.line(x,y-30,x2,Y-30,'#290818cb',8)
      a.line(x,y-30,x2,Y-30,'#ff7c56',3)
      for(let k=0;k<Math.abs(x2-x)-10;k+=42) {
        const u=x+(k+((t*151)%42))*b.face
        a.draw([u-b.face*8,Y-40,u,Y-30,u-b.face*8,Y-20],null,'#ffd18a',2.7)
      }
    }
    if(['stamp','stomp','leap','dive'].includes(m)){
      const qx=m==='stamp'?b.impact:b.tx
      const w=m==='stomp'?106:m==='stamp'?82:b.w
      a.fade(qx-w,Y-94,w*2,94,[[0,'#ff553300'],[1,'#ff3526af']])
      a.line(qx-w,Y-2,qx+w,Y-2,'#ffb568',5)
      c.save();c.translate(qx,Y-9);c.scale(1,.22)
      reticle(a,0,0,w,t,'#ff9572');c.restore()
      if(m==='dive') {
        c.save();c.setLineDash([9,8]);a.line(x,y-36,qx,Y-37,'#ffa77e',3);c.restore()
      }
    }
    if(m==='snap'||m==='burst')reticle(a,b.tx,b.ty,52+6*(1-p),t,'#fff6c5')
  }
  if(b.state==='act'&&m==='gust'){
    c.save()
    for(let i=0;i<12;i++){
      const u=x+b.face*((i*151+t*620)%1150)
      a.line(u,Y-22-i*25,u+b.face*90,Y-29-i*25,'#fff1af88',2.5)
    }
    c.restore()
  }
  let scale=z
  if(b.frame===3&&b.id===6)scale*=.83
  if(b.state==='act'&&m==='shield')scale*=.90
  const offset=(wind?-Math.sin(amt*Math.PI)*.085*b.face:0)
  if(b.id===8){
    const [frame]=mirrorMoves[b.copy||'dash']
    if(wind){
      a.glow(640,274,174,'#d3a1ff',.42)
      a.hero(frame,640,367+5*Math.sin(t*3),186,{flip:b.face>0,alpha:.59})
    }
    const i=knock?14:b.state==='act'?frame:wind?10:b.state==='ready'?0:4
    a.glow(x,y-66,124,'#961cdd',.64)
    a.save()
    a.shadow(0,1,11,'#df74ff')
    a.hero(i,x,y,scale,{flip:b.face<0,rot:offset,hit:b.flash>0})
    a.restore()
    // The red mirrored seal distinguishes the copy even with no color cues.
    a.diamond(x,y-scale-10,10,'#c64361','#ffea9b',2)
    a.diamond(x,y-scale-10,3,C.paper)
  }else a.sprite(d.art,b.frame+d.row*4,x,y+lift,scale,{flip,hit:b.flash>0||shift&&Math.sin(t*19)>.65,rot:offset})
  if(b.id===8){
    for(let j=0;j<3;j++)a.diamond(x+(j-1)*15,y-7,5,j<b.streak?'#ffe989':'#462149','#ffbffe',1.3)
    if(b.streak===3){
      a.circle(x,y-64,84,'#9b52f535','#ecceff',3)
      a.circle(x,y-64,80,null,'#bd93f5',1.4)
      for(let j=0;j<6;j++){
        const angle=j*Math.PI/3+t*1.9
        drawStar(a,x+82*Math.cos(angle),y-64+82*Math.sin(angle),8,'#fff0c8')
      }
    }
  }else if(guard(b,b.x+b.face*90)) {
    c.save();c.translate(x,y-66);c.scale(b.face,1)
    c.beginPath();c.arc(24,0,79,-.82,.82)
    c.strokeStyle='#ffe587';c.lineWidth=4;c.stroke()
    a.diamond(104,0,9,'#fff2b1','#ad6c37',2);c.restore()
  }
  if(wind||shift){
    const qx=clamp(x,107,1173),qy=Math.max(101,y-scale-49)
    const col=shift?C.gold:'#ffcd91'
    a.rect(qx-75,qy-19,150,38,5,'#240e1be8',col,1.3)
    a.brush(shift?'下一重印':b.id===8?mirrorMoves[b.copy][1]:moves[m][0],qx,qy-1,24,col)
    a.box(qx-69,qy+14,138*amt,3,'#ff7660')
  }
  if(b.state==='recover'&&m==='shield') {
    for(let i=0;i<3;i++)drawStar(a,x+Math.cos(i*2.09+t*6)*51,y-scale-17+Math.sin(t*6+2.09*i)*9,11,'#ffde5f')
  }
}

function danger(a,z) {
  const {x,y,w,h,kind}=z
  if(kind==='paw'){pawFlare(a,z);return}
  const hot=z.time<=0
  const ratio=hot?1:clamp(1-z.time/z.delay,0,1)
  const color=kind==='exposure'?'#73d6ff':kind==='seal'?'#ffac43':kind==='tide'?'#73efff':kind==='time'||kind==='mirror'?'#e9b0ff':kind==='sun'?'#ffbd50':'#ff7863'
  const c=a.c
  c.save()
  if(!hot&&kind==='exposure'){
    a.box(x,y,w,h,color+'35')
    a.line(x,y+h*ratio,x+w,y+h*ratio,'#b8f4ff',3)
    a.rect(x,y,w,h,1,null,'#abe6ff',1.5)
  }else if(!hot&&kind==='seal'){
    a.fade(x,y,w,h,[[0,'#ff8e3112'],[1,'#ff5f2966']])
    const edge=x===0?x+w:x
    a.line(edge,y,edge,y+h,'#ffba70',4)
    a.line(edge,y,edge,y+h*ratio,'#fff8ca',6)
    for(let i=x+26;i<x+w-10;i+=60)a.diamond(i,y+h*ratio,6,'#ffda89')
  }else if(!hot) {
    a.box(x,y,w,h,color+'42')
    c.setLineDash([15,7])
    a.rect(x,y,w,h,0,null,'#ffbd81',2)
    c.setLineDash([])
    if(w<h){
      a.box(x,y+h-11,w,11,'#5c2127')
      a.box(x,y+h-11,w*ratio,11,'#ffb762')
      a.draw([x+w/2-11,y+41,x+w/2,y+53,x+w/2+11,y+41],null,'#fff2bd',3)
      a.box(x+w/2-1,y,2,h,color+'af')
    }else{
      a.line(x,y+h/2,x+w*ratio,y+h/2,'#ffe2a6',3)
    }
  }else {
    a.alpha(.65+.35*Math.max(0,1+z.time/z.duration))
    a.fade(x,y,w,h,[[0,color+'8c'],[.21,color+'fc'],[.5,'#fffee9'],[.79,color+'fc'],[1,color+'8c']],w<h)
    a.rect(x,y,w,h,0,null,'#fff7d3',3)
    if(kind==='photo') {
      a.rect(x+10,y+325,w-20,w-20,1,'#30182d','#fffbe7',6)
      a.circle(x+w/2,y+315+w/2,20,'#fffbe7')
    }
    if(kind==='verse')a.brush('汪',x+w/2,y+h-96,55,'#963144')
  }
  c.restore()
}

function projectile(a,s) {
  const {x,y,type,r,age}=s,c=a.c
  if(type==='eye') {
    c.save();c.translate(x,y);c.rotate(Math.atan2(s.vy,s.vx))
    a.fade(-168,-18,168,36,[[0,'#9c2bff00'],[1,'#ecbdff']],true)
    a.glow(0,0,77,'#833aff',.91)
    a.circle(0,0,r,'#8b71ff','#edffff',3)
    c.beginPath();c.ellipse(0,0,25,15,0,0,Math.PI*2);c.fillStyle='#fffffb';c.fill()
    a.circle(5,0,12,'#101354');a.circle(9,-5,4,C.paper)
    c.restore();return
  }
  const gold=type==='gold'||type==='return'
  const color=type==='return'?'#82ffe1':gold?'#ffcd53':type==='bubble'?'#ff9cec':type==='pin'?'#dd98ff':'#ff614d'
  a.glow(x,y,42,color,.52)
  c.save();c.translate(x,y)
  if(type==='wave'){
    c.scale(Math.sign(s.vx),1)
    a.draw([-31,23,4,-32,-4,-11,18,-22,9,-4,27,-11,13,23],'#f15332','#ffd694',3,true)
    a.draw([-14,22,12,-8,2,22],C.paper)
  }else if(gold||type==='ember'){
    c.rotate(.38*Math.sin(age*7))
    a.rect(-18,-12,36,25,3,color,'#603340',2)
    a.draw([-17,-11,0,3,17,-11],null,'#75402d',2.5)
    a.circle(0,2,4,type==='ember'?'#fff1cc':'#c64221')
    drawStar(a,15,-12,6)
  }else if(type==='bubble'){
    a.circle(0,0,r,'#e674d7b5','#ffd2f4',2.5)
    a.circle(-6,-8,5,'#fffef8')
  }else {
    c.rotate(Math.atan2(s.vy,s.vx))
    a.draw([-r*2,0,0,-r,1.26*r,0,0,r],color,'#ffe6c4',2.2,true)
    a.circle(2,0,r*.36,'#fffeea')
  }
  c.restore()
}

function slash(a,p) {
  const c=a.c,{face,dir,strong,reply}=p.attack
  const u=clamp(1-p.slash/.183,0,1)
  const bright=reply?'#ffbf45':strong?'#ffb95d':'#83fff1'
  if(reply&&dir==='side'){
    c.save();c.translate(p.x,p.y-59)
    for(const f of [-1,1]){
      c.save();c.scale(f,1)
      a.alpha(Math.min(1,(1-u)*3))
      for(const [z,color] of [[1,'#ee7548a0'],[.94,'#ffca63'],[.905,'#fff8c5']]){
        const h=(1-Math.abs(.41-u))*.55+.49
        c.save();c.scale(z,z*h)
        c.beginPath();c.moveTo(-8,25)
        c.bezierCurveTo(204,40,212,-58,158,-99)
        c.bezierCurveTo(238,-31,184,77,-8,40)
        c.fillStyle=color;c.fill();c.restore()
      }
      drawStar(a,164,-33-46*u,16-7*u,'#fffae2')
      c.restore()
    }
    c.restore()
    return
  }
  c.save();c.translate(p.x,p.y-47);c.scale(face,1)
  if(reply)c.scale(1.27,1.27)
  if(dir==='up') c.rotate(-Math.PI/2)
  if(dir==='down') c.rotate(Math.PI/2)
  if(p.combo===1)c.scale(1,-1)
  c.rotate(-.47+.96*u)
  // A point-blank hit pauses on the very first tick. Keep the initial stroke
  // visible, then draw through and fade by the end of the active animation.
  a.alpha(Math.sin(Math.PI*(.105+.895*u))**.52)
  for(const [r,k,col] of [[157,39,bright+'88'],[150,29,bright],[142,18,'#fffde9']]){
    c.beginPath()
    c.moveTo(11,-96)
    c.bezierCurveTo(r*.91,-87,r*1.14,22,62,88)
    c.bezierCurveTo(r-k*1.41,21,r-k*1.56,-58,11,-96)
    c.fillStyle=col;c.fill()
  }
  c.beginPath();c.moveTo(80,-100);c.quadraticCurveTo(149,-69,151,0)
  c.strokeStyle='#fffeda';c.lineWidth=3;c.stroke()
  c.restore()
}
// Pen tip offsets relative to the hand-painted cel pivots at the 105 px scale.
const nib=[[43,-59],[51,-53],[48,-57],[50,-52],[44,-55],[44,-53],[45,-46],[43,-82],
  [42,-59],[48,-29],[22,-93],[62,-42],[27,-106],[0,20],[38,-64],[5,-45]]
function brushTrail(a,p,i){
  if(p.stun||p.charge||p.rest)return
  const c=a.c,[x,y]=nib[i]
  if(p.slash||p.cast||p.reply||p.queue&&p.cool<.086){
    const color=p.cast?'#d7abff':p.reply||p.attack?.reply&&p.slash?'#ffdf82':'#aaffef'
    a.glow(x,y,p.slash?22:14,color,.76)
    drawStar(a,x,y,p.slash?6:4,C.paper)
  }
  if(p.dash){
    a.draw([x,y-2,x-76,y+6,x-144,y+5,x-52,y+8,x,y+2],'#ddfffbca')
    return
  }
  if(!p.follow||p.slash||!p.attack||p.face!==p.attack.face)return
  // The remaining ink dissipates independently of the live hitbox.
  const k=p.follow/.075
  const up=p.attack.dir==='up',down=p.attack.dir==='down'
  const endX=up||down?13:92+22*k,endY=up?-135:down?37:p.combo===1?-87:-16
  c.save()
  a.alpha(k*.7)
  c.beginPath();c.moveTo(x,y)
  c.quadraticCurveTo(endX*.68+29,endY,endX,endY)
  c.quadraticCurveTo(endX*.68+29+5*k,endY+6*k,x,y)
  c.fillStyle=p.attack.reply||p.attack.strong?'#ffdb80':'#acfff6'
  c.fill()
  c.restore()
}
function actor(a,g,t) {
  const p=g.p, i=pose(p), x=p.x,y=p.y
  if(p.floor)shadow(a,x,y,43)
  else {
    let gap=315
    for(const f of g.platforms)if(x>=f.x&&x<=f.x+f.w&&f.y>=y){
      gap=Math.min(gap,f.y-y)
    }
    if(gap<315)shadow(a,x,y+gap,43-gap*.068,.35*(1-gap/315))
  }
  if(p.charge) {
    a.glow(x,y-43,113,'#66ffcb',.8)
    const c=a.c
    c.beginPath();c.arc(x,y-49,67,-Math.PI/2,p.charge/.78*Math.PI*2-Math.PI/2)
    c.strokeStyle='#fff1b7';c.lineWidth=4;c.stroke()
    for(let n=0;n<4;n++)drawStar(a,x+61*Math.cos(t*7+n*1.57),y-49+61*Math.sin(t*7+n*1.57),6)
  }
  if(p.dash) a.glow(x,y-31,72,'#ffe296',.52)
  if(p.reply){
    a.glow(x,y-55,91,'#ffba45',.53)
    for(const f of [-1,1]){
      const dx=f*(59+5*Math.sin(11*t))
      a.draw([x+dx-f*8,y-61,x+dx,y-51,x+dx-f*8,y-41],null,'#fff1a3',3)
      drawStar(a,x+dx,y-51,7,C.gold)
    }
  }
  if(p.pivot&&p.floor&&!p.dash&&!p.stun){
    const k=p.pivot/.09,f=-p.face
    for(let j=0;j<3;j++){
      const start=x+f*(12+(1-k)*43+j*8)
      a.line(start,y-3-j*4,start+f*(11+j*6)*k,y-4-j*5,'#ffe2ad',1.9*k)
    }
  }
  const idle=i===4||i===5
  const face=p.slash?p.attack.face:p.face
  const alpha=p.inv>0&&!p.stun&&!p.dash?.77+.20*Math.sin(t*32):1
  const c=a.c
  c.save()
  c.translate(x+p.reach,y-p.lift)
  c.rotate(p.lean+(idle?.013*Math.sin(t*3.3):0))
  c.scale(face,1)
  a.hero(i,0,0,105,{hit:p.stun>.12,alpha})
  brushTrail(a,p,i)
  c.restore()
  if(p.slash&&p.attack&&!p.dash&&!p.stun)slash(a,p)
  if(p.cast){
    a.glow(x+14*p.face,y-71,54,'#9b4bfd',.82)
    a.line(x-25*p.face,y-71,x+41*p.face,y-76,'#edd8ff',3)
  }
}
function effect(a,e){
  const k=e.life/e.total,u=1-k,x=e.x,y=e.y,c=a.c
  c.save();a.alpha(Math.min(1,k*2.4))
  switch(e.type){
    case 'fold':case 'unfold':foldMail(a,e);break
    case 'evade':
      c.translate(x,y);c.scale(e.dir,1)
      a.glow(0,0,114,'#ffb93f',k*.7)
      a.hero(9,22*u,47,106,{alpha:k*.66,hit:true})
      for(let j=0;j<4;j++){
        const v=j*21-31
        a.draw([-120-47*u,v+7,68+97*u,v,-45,v-6*k],'#fff0a6')
      }
      break
    case 'riposte':
      c.translate(x,y);c.scale(1,.31)
      a.circle(0,0,60+u*174,null,'#ffc647',6*k)
      a.circle(0,0,68+u*157,null,'#fffbdc',3*k)
      break
    case 'impact':
      c.translate(x,y);c.rotate(.25+e.dir*.26)
      for(let j=0;j<4;j++){
        c.rotate(Math.PI*.5)
        const l=(j%2===1?58:35)*(1-.45*u)
        a.draw([-7*k,0,0,l,6*k,0,0,-10],'#fffce1')
      }
      break
    case 'echo':a.hero(9,x,y,105,{flip:e.dir<0,alpha:k*.36});break
    case 'dash':
      c.translate(x,y);c.scale(e.dir,1)
      a.draw([-42,-31,120,-55,179,-34,109,-23],'#85ddfac9')
      for(let i=0;i<4;i++)a.line(-23+i*13,-12-i*12,136+Math.sin(i)*22,-12-i*12,'#fffadd',2.6)
      break
    case 'wings':
      for(const f of [-1,1])a.sprite('props',5,x+f*(22+u*47),y+7-u*37,36-u*15,{center:true,flip:f===1,rot:f*(u-.61)})
      break
    case 'ring':
      c.translate(x,y);c.scale(1,.31)
      a.circle(0,0,16+u*188,null,'#fff3ab',10*k);break
    case 'cloud':a.circle(x,y,10+u*47,null,'#9effee',10*k);break
    case 'spark':
      a.line(x,y,x-e.vx*k*.062,y-e.vy*k*.062,e.color,2+k*2)
      break
    case 'popup':
      a.shadow();a.brush(e.value,x,y-u*55,25,e.color)
      break
  }
  c.restore()
}
export function actors(a,g,t) {
  for(const z of g.zones)danger(a,z)
  for(const e of g.foes) {
    if(e.hp<=0||e.x<g.cam.x-80||e.x>g.cam.x+1360)continue
    const h=[[77,48,82],[74,58,62],[78,78,78]][e.type][e.pose]
    if(e.type!==1)shadow(a,e.x,e.oy,36)
    if(e.state==='warn'){
      a.glow(e.x,e.y-41,71,'#ff8c55',.58)
      a.brush('!',e.x,e.y-h-20,37,C.gold)
      if(e.type===1)reticle(a,e.tx,e.ty-18,24,t,'#ffa05e')
      if(e.type===0){
        const c=a.c
        c.save();c.setLineDash([3,7])
        c.beginPath();c.moveTo(e.x,e.y-13)
        c.quadraticCurveTo((e.tx+e.x)/2,e.y-193,e.tx,e.y-13)
        c.lineWidth=2.5;c.strokeStyle='#ffc882';c.stroke();c.restore()
        a.diamond(e.tx,e.y-11,6,'#ff8153')
      }
      if(e.type===2){
        a.glow(e.x+31*e.face,e.y-48,38,'#ffcc33')
        a.sprite('props',0,e.x+31*e.face,e.y-47,26,{center:true})
      }
    }
    a.sprite('foes',e.type*3+e.pose,e.x,e.y,h,{flip:e.face===1,hit:e.flash>0})
  }
  if(g.boss)bossArt(a,g,t)
  for(const fx of g.effects) if(fx.type==='echo'||fx.type==='dash')effect(a,fx)
  actor(a,g,t)
  for(const s of g.shots)projectile(a,s)
  for(const fx of g.effects) if(fx.type!=='echo'&&fx.type!=='dash')effect(a,fx)
}
