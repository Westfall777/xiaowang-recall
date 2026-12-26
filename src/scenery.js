import { W,H,clamp,rng } from './core.js'
import { C,drawStar } from './paint.js'
import { cast } from './cast.js'
import { sealed,count,rooms,mirrorReady,sideDone } from './world.js'

export const palettes={
  mirror:['#a487ff','#fff0d1','#120c2c',0],
  drums:['#ff944e','#ffe794','#241022',1],
  kite:['#59cfc2','#ffdeb5','#092237',2],
  stamp:['#ffac48','#fff0aa','#2b1015',1],
  royal:['#50b88e','#ffcf83','#091b19',2],
  court:['#8ddace','#f8deac','#051b2e',0],
  clock:['#c397fa','#f9d691','#19102b',0],
  sky:['#ffc88c','#ffd582','#281334',1],
  post:['#60dbc9','#d0fff5','#041523',0],
  garden:['#b8e889','#fff3ab','#0b211b',2],
  gallery:['#b79afb','#ffd7ff','#170e2f',0],
  tidal:['#73f8ff','#ffcbfc','#05243f',2],
  roofs:['#ff9d70','#ffedab','#260f19',1],
  tower:['#ff7053','#ffd582','#260e19',1]
}

const seeded=rng(863)
const dots=Array.from({length:70},()=>[seeded(),seeded(),seeded(),seeded()])
export function motes(a,t,accent,cam=0,quiet=false){
  const c=a.c
  c.save()
  for(let i=0;i<(quiet?34:64);i++){
    const [u,v,k,m]=dots[i], speed=8+18*m
    const x=((1800+u*1460+t*speed*.51-cam*(.16+k*.31))%1460+1460)%1460-80
    const y=((v*765-t*speed+8*Math.cos(t*2+m*17))%765+765)%765-6
    c.globalAlpha=.28+.46*(.5+.5*Math.sin(t*1.52+14*k))
    if(i%12===0)drawStar(a,x,y,4.3,accent)
    else a.circle(x,y,1.7*k+.42,accent)
    if(i%9===0)a.glow(x,y,8,accent,.35)
  }
  c.restore()
}

export function vista(a,g,t){
  const r=g.room,[mist,light,shade]=palettes[r.art], cam=g.cam
  const tall=r.height>H
  const dw=r.width>W?245:68, dh=tall?196:dw*H/W
  const x=-(r.width>W?17+205*cam.x/(r.width-W):dw/2)
  const y=tall?-(10+168*cam.y/(r.height-H)):-dh/2
  a.full(r.art,x,y,W+dw,H+dh)
  if(r.boss>=0||g.boss) {
    a.box(0,0,W,H,shade+'29')
    if(g.boss?.phase>0) a.box(0,0,W,H,g.boss.phase===2?'#b0142836':'#59154721')
  }
  a.fade(0,0,W,H,[[0,shade+'ba'],[.24,shade+'04'],[.70,shade+'25'],[1,shade+'b0']])
  a.fade(0,0,W,H,[[0,shade+'63'],[.24,shade+'00'],[.76,shade+'00'],[1,shade+'63']],true)
  for(let i=0;i<4;i++)a.glow((i*478+t*13-cam.x*.26+2800)%1810-220,445+Math.sin(i+t*.44)*45,310,mist,.11)
  if(r.art==='gallery'||r.art==='tower'||r.art==='clock'){
    // Floating brass dial, drawn in screen space behind the actors.
    const c=a.c
    c.save()
    c.translate(640,247)
    c.rotate(t*(r.art==='tower'?-.11:.037))
    a.alpha(.33)
    const radius=r.art==='clock'?188:151
    a.circle(0,0,radius,null,light,1)
    for(let i=0;i<36;i++){
      c.rotate(Math.PI/18)
      a.line(0,radius-5,0,radius-((i%3)?11:19),light,1.6)
      if(i%9===0)a.diamond(0,radius,5.5,light)
    }
    c.restore()
  }
  motes(a,t,light,cam.x)
  // Wind-blown paper couriers in the gap between the far roofs and the play field.
  if(r.art==='royal') {
    for(let i=0;i<66;i++) {
      const [u,v,k]=dots[i],x=1400*u-(t*88+u*281)%90,y=(v*840+t*(441+163*k))%840-60
      a.line(x,y,x-5-6*k,y+25,'#b4ffe543',1.4)
    }
  }else if(r.art!=='tidal') {
    for(let i=0;i<3;i++) {
      const x=((1700+i*424-((t*34+cam.x*.31)%1700))%1700)-140
      const y=135+44*i+Math.sin(t*1.34+i*1.3)*18
      a.sprite('props',5,x,y,19-i*3,{center:true,rot:.18*Math.sin(t*1.27+i),alpha:.8})
    }
  }else{
    const c=a.c
    c.save();a.alpha(.37)
    for(let i=0;i<23;i++){
      const [u,v,k]=dots[i]
      a.circle(W*u+Math.sin(t*1.3+k)*13,(H*v-t*(k+1)*44+H*100)%H,3+k*9,null,'#d0fffc',1.35)
    }
    c.restore()
  }
  // Mail wires are a separate parallax layer. Do not obscure player space.
  if(r.width>W&&!tall&&r.art!=='post'&&!r.side) {
    const c=a.c
    c.save();c.translate(-(cam.x*.68)%694,0)
    for(let i=0;i<4;i++){
      const x=i*694, y=-15
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+347,138,x+694,y)
      c.strokeStyle=shade;c.lineWidth=2.5;c.stroke()
      for(let j=1;j<=4;j++){
        const h=j/5,xx=x+694*h,yy=y+2*h*(1-h)*(138-y)
        c.save();c.translate(xx,yy);c.rotate(Math.sin(t*1.9+h*6)*.08+.29*(1-2*h))
        const red=j===3||r.art==='roofs'&&j===1
        if(red){
          a.line(0,0,0,16,shade,2)
          a.glow(0,34,53,'#ff9f5a',.36)
          a.rect(-13,15,26,31,11,'#e75b34',shade,2)
          a.rect(-7,17,14,26,6,'#ffb141')
          for(const dy of [16,25,38,45])a.line(-12,dy,12,dy,'#873126',1.7)
          a.line(0,46,0,58,'#e85b36',2)
        }else {
          a.rect(-16,0,32,22,2,'#183746',shade,2)
          a.draw([-15,1,0,12,15,1],null,shade,1.6)
        }
        c.restore()
      }
    }
    c.restore()
  }
}

function floor(a,r,f,index) {
  const shade=palettes[r.art][2]
  const {x,y,w}=f
  if(f.hard) {
    const h=index===0?118:100
    a.box(x+4,y+18,w-8,r.height-y+22,shade)
    const repeat=Math.ceil(w/1090)
    for(let k=0;k<repeat;k++) a.tile(index,x+k*w/repeat-3,y-2,w/repeat+6,h)
    a.fade(x,y+28,w,r.height-y,[[0,shade+'00'],[.6,shade+'c0'],[1,shade+'fe']])
  } else {
    const edge=Math.min(45,w*.23), h=49
    a.tile(3,x,y-2,edge,h,0,.17)
    a.tile(3,x+edge-.5,y-2,w-edge*2+1,h,.31,.69)
    a.tile(3,x+w-edge,y-2,edge,h,.83,1)
    if(f.dx||f.dy) {
      const x2=f.x+f.w/2
      a.glow(x2,f.y+7,49,'#7bffff',.3)
      for(const dir of [-1,1]) {
        if(f.dx)a.draw([x2+dir*7,y+8,x2+dir*16,y+15,x2+dir*7,y+22],null,'#befff7',2)
        else a.draw([x2-8,y+16+dir*5,x2,y+16+dir*12,x2+8,y+16+dir*5],null,'#befff7',2)
      }
    }
  }
}

export function street(a,g,t){
  const r=g.room, cam=g.cam, [mist,glint,shade,k]=palettes[r.art]
  const visible=(x,y,w=180)=>x+w>=cam.x&&x-w<cam.x+W&&y+85>cam.y&&y-300<cam.y+H
  const c=a.c
  // Ink river below missing sections.
  if(r.boss<0){
    a.fade(0,r.height-84,r.width,84,[[0,shade+'00'],[.6,shade+'ec'],[1,shade]])
    for(let i=0;i<24;i++){
      const x=((dots[i][0]*r.width+t*22)%r.width),y=r.height-55+22*dots[i][1]
      a.line(x,y,x+53,y,mist+'99',1.5)
    }
  }
  for(const f of g.platforms) {
    if(f.hard&&f.w>470) {
      for(let u=f.x+82;u<f.x+f.w-42;u+=340){
        if(!visible(u,f.y)||r.letters.some(([x])=>Math.abs(x-u)<110)||r.chests.some(([x])=>Math.abs(x-u)<125)||r.lanterns.some(x=>Math.abs(x-u)<155)||r.id==='court')continue
        if((r.boss>=0||r.id==='mirror')&&u>150&&u<W-150)continue
        if(r.senders?.some(x=>Math.abs(x-u)<115))continue
        a.sprite('props',1,u,f.y+1,r.boss>=0?173:124,{alpha:.89})
        a.glow(u+18,f.y-(r.boss>=0?111:78),68,'#ffae54',.33)
      }
    }
    if(f.x+f.w>=cam.x&&f.x<=cam.x+W)floor(a,r,f,k)
  }
  for(const [x,y,w] of r.thorns){
    if(!visible(x,y,w))continue
    const n=Math.max(3,Math.round(w/29))
    for(let j=0;j<n;j++) {
      const l=x+w*j/n, z=w/n
      a.draw([l,y,l+z/2,y-33,l+z,y],shade,'#ffc0a9',2,true)
      a.draw([l+z*.3,y,l+z/2,y-32,l+z-3,y],'#ea5350')
    }
  }
  for(const x of r.lanterns){
    const y=x>1250&&r.exitY?r.exitY:r.floor
    if(!visible(x,y))continue
    a.glow(x,y-69,91,'#ffb256',.39)
    a.sprite('props',2,x,y+1,125)
    a.sprite('props',0,x,y-150+Math.sin(t*2.8)*4,24,{center:true})
  }
  for(const [x,y] of r.letters) {
    if(!visible(x,y))continue
    a.rect(x-6,y-95,12,96,3,'#704032',shade,2)
    a.rect(x-33,y-97,66,54,4,'#de9f5e',shade,3)
    a.rect(x-25,y-92,50,42,2,'#fee0a6')
    for(const n of [0,1,2])a.line(x-14,y-82+n*9,x+(n===2?2:15),y-82+n*9,'#704734',2)
    if(!g.save.read.includes(r.id))drawStar(a,x+24,y-97+Math.sin(t*4)*3,11)
  }
  for(const gate of r.doors){
    const [x,y,id,name]=gate,locked=sealed(g.save,gate),large=gate[4]==='seals'
    const side=gate[4]==='side'
    const h=side?134:gate[4]==='seen'?121:large?149:180
    if(!visible(x,y))continue
    a.glow(x,y-h*.46,h,side?'#c67bff':locked?'#d54941':mist,side?.62:.32)
    a.sprite('props',locked?4:3,x,y+1,h)
    const label=large?'天门  '+count(g.save)+'/7':name
    a.rect(x-80,y-h-52,160,39,4,side?'#241344f5':'#061421e6',side?'#d6a5ff':'#daa766',1.5)
    a.brush(label,x,y-h-32,27,locked?'#fca88c':C.paper)
    if(!locked)a.glow(x,y-h*.41,53,side?'#d483ff':mist,.32+.12*Math.sin(t*3))
    if(side){
      for(const f of [-1,1]){
        a.diamond(x+f*77,y-h-32,6,sideDone(g.save,id)?C.gold:'#d6a5ff')
        a.glow(x+f*54,y-60,69,'#912bff',.53)
        a.line(x+f*58,y-71,x+f*58,y-6,'#f2c4ff',3)
        a.diamond(x+f*58,y-74+Math.sin(t*4)*4,6,'#f2c4ff')
      }
      drawStar(a,x,y-45+Math.sin(t*3)*5,12,'#f5d6ff')
    }
  }
  for(const [i,[x,y]] of r.bells.entries()) {
    if(!visible(x,y))continue
    const lit=!!(g.save.stamps.drums&(1<<i))
    if(r.id==='drums')station(a,x,y,i,lit,t)
    a.glow(x,y,53,'#ffc474',.34)
    a.sprite('props',6,x,y+Math.sin(t*3)*3,80,{center:true})
  }
  for(const e of g.senders){
    const {x,y,i}=e,lit=!!(g.save.stamps.kite&(1<<i))
    if(!visible(x,y))continue
    station(a,x,y,i,lit,t)
    if(!lit&&e.ready){
      c.save();c.setLineDash([11,10]);c.lineDashOffset=-t*70
      a.line(x,y,e.tx,e.ty,'#ffdf76',2.7)
      c.restore()
      a.circle(x,y,37+Math.max(0,e.t)*35,null,'#ffda72',3)
    }
    a.glow(x,y,55,lit?'#67ffe0':'#ffb848',.62)
    a.sprite('props',0,x,y,44,{center:true,rot:.15*Math.sin(t*3.6)})
  }
  if(r.id==='mirror'&&!g.boss){
    const ready=mirrorReady(g.save)
    a.glow(640,283,208,ready?'#c6afff':'#8e74ff',.4)
    if(ready){
      a.hero(4,640,388+Math.sin(t*2)*6,195,{alpha:.64,flip:g.p.face>0})
      drawStar(a,649,257+Math.sin(t*2)*6,14,'#ffffe8')
    }
    for(let i=0;i<3;i++)for(const d of [-1,1]){
      const lit=g.save.stamps[d<0?'drums':'kite']&(1<<i)
      const x=640+d*(125+19*Math.cos((i-1)*1.38)),y=283+(i-1)*59
      a.diamond(x,y,16,'#2b163f','#cf9cd8',2)
      if(lit){a.glow(x,y,39,'#ffe484',.65);drawStar(a,x,y,11,C.gold)}
      else a.diamond(x,y,5,'#956bac')
    }
    a.sprite('props',8,640,566+Math.cos(t*2)*7,62)
    a.glow(640,532,58,'#eca2ff',.35)
  }
  for(const ch of g.chests)if(!ch.used&&visible(ch.x,ch.y))a.sprite('props',7,ch.x,ch.y+1,58)
  if(r.photo&&!g.save.film.includes(r.photo[0])) {
    const [,x,y]=r.photo
    if(visible(x,y)){
      a.glow(x,y,75,'#ffc2ff',.55+.15*Math.cos(t*4))
      a.sprite('props',8,x,y+Math.sin(t*3)*5,57,{center:true,rot:-.18+.13*Math.sin(t*2)})
      drawStar(a,x+25,y-22,6+2*Math.sin(t*3))
      drawStar(a,x-25,y+13,4+2*Math.cos(t*3))
    }
  }
  if(!g.boss) {
    for(const f of [-1,1]) {
      const id=f===1?r.right:r.left
      if(!id)continue
      const x=f===1?r.width-54:54, y=f===1&&r.exitY?r.exitY:r.floor
      if(!visible(x,y))continue
      c.save();a.shadow()
      const u=x+Math.sin(t*3)*4*f
      for(let j=0;j<2;j++) a.draw([u-16*f-j*12*f,y-104,u-j*12*f,y-92,u-16*f-j*12*f,y-80],null,C.gold,3)
      if(r.id!=='court'&&Math.abs(g.p.x-x)<260)a.text(rooms[id].name,x-12*f,y-130,20,C.paper)
      c.restore()
    }
    if(r.boss>=0){
      if(r.boss===7) a.sprite('props',8,831,575+Math.sin(t*3)*4,76)
      else {
        const d=cast[r.boss]
        a.sprite(d.art,d.row*4+3,831,589,d.height*.78)
        a.circle(830,452,4,C.gold)
        a.circle(844,452,4,C.gold)
        a.circle(858,452,4,C.gold)
      }
    }
  }
  if(r.id==='court') {
    a.glow(454,286,35,glint,.31)
    a.sprite('props',5,454,292+Math.cos(t*3)*6,38,{flip:true})
  }
}

function station(a,x,y,i,lit,t){
  const tint=lit?'#9affdf':'#ffd480'
  a.circle(x,y,46,'#051527db',tint,2)
  a.circle(x,y,41,null,tint,1)
  for(const dir of [-1,1]){
    a.line(x+dir*29,y+28,x+dir*37,y+47,'#160e20',8)
    a.line(x+dir*29,y+28,x+dir*37,y+47,tint,3)
  }
  const top=y-76+Math.cos(t*3+i)*4
  a.diamond(x,top,23,lit?'#15453f':'#431829',tint,2)
  if(lit)drawStar(a,x,top,14,tint)
  else a.brush('壹贰叁'[i],x,top,21,tint)
}
