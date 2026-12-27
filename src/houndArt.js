import { clamp,lerp,FLOOR as Y } from './core.js'
import { C,drawStar } from './paint.js'
import { houndMoves } from './hound.js'

function paw(a,x,y,r,angle=0){
  const c=a.c
  c.save();c.translate(x,y);c.rotate(angle)
  a.circle(0,0,r,'#7f2530','#ffc970',2)
  a.circle(0,0,r*.87,null,'#df6947',1.6)
  c.scale(r,r)
  for(const f of [-1,1]){
    a.circle(f*.46,-.09,.138,'#ffe69e')
    a.circle(f*.18,-.39,.16,'#ffe69e')
    a.circle(f*.16,.27,.23,'#ffe69e')
  }
  a.circle(0,.15,.25,'#ffe69e');c.restore()
}
export function foldMail(a,e){
  const c=a.c,u=1-e.life/e.total
  const opening=e.type==='unfold'
  const p=opening?u:1-u
  const rad=24+p*105
  c.save();c.translate(e.x,e.y)
  a.glow(0,0,109,'#ff853b',.72*(1-u))
  if(!opening){
    c.save();c.scale(1-u,u*.25+1-u)
    a.sprite('hounds',1,0,55,104,{flip:e.dir===1,alpha:1-u})
    c.restore()
  }
  c.rotate(e.dir*u*1.63)
  for(let j=0;j<9;j++){
    c.rotate(2*Math.PI/9)
    const dx=rad*(.65+.32*(j%2))
    a.rect(dx,-5,16,11,1,j%2?'#fef4bf':'#ffd080')
    a.draw([dx,-5,dx+8,1,dx+16,-5],null,'#a74b37',1.5)
  }
  c.restore()
}
export function pawFlare(a,z){
  const {x,y,w,h,time}=z
  const cx=x+w/2,base=y+h
  if(time>0){
    const p=clamp(1-time/z.delay,0,1)
    a.fade(x,y,w,h,[[0,'#ff3d2438'],[1,'#f3262094']])
    a.rect(x,y,w,h,4,null,'#ff795b',2)
    a.box(x,base-8,w*p,7,'#ffe39b')
    a.draw([cx-10,y-15,cx,y-7,cx+10,y-15],null,'#ffe2a3',3)
    paw(a,cx,y+30,16+p*7,time*.6)
  }else{
    a.save()
    a.alpha(.75+.25*clamp(1+time/z.duration,0,1))
    a.fade(x,y,w,h,[[0,'#ff68439c'],[.67,'#fc4d1c'],[1,'#fff6bf']])
    for(let i=0;i<5;i++){
      const p=x+w*i/5
      const top=y+(i===2?0:h*(.12+.17*Math.sin(time*25+i)))
      a.draw([p,base,p+w*.08,top,p+w*.14,base-h*.35,p+w*.19,top+h*.13,p+w*.2,base],'#ffdf78')
    }
    a.line(x,y,x+w,y,'#ffe392',3)
    a.restore()
  }
}
function warning(a,b,t,u){
  const mail=b.move==='express',trail=b.move==='pawTrail'
  const x=b.ax,y=b.ay-52
  const color=mail?'#ffed9f':'#ff9170'
  if(!trail){
    const finish=mail?(b.face>0?1280:0):b.tx
    const length=Math.hypot(finish-x,Y-52-y)
    const c=a.c
    c.save();c.translate(x,y);c.rotate(Math.atan2(Y-52-y,finish-x))
    a.line(0,0,length,0,'#200c12cb',9)
    a.line(0,0,length,0,color,2.6)
    for(let dx=44+(t*160)%53;dx<length;dx+=53){
      a.draw([dx-9,-9,dx,0,dx-9,9],null,color,3)
    }
    c.restore()
    if(!mail){
      a.line(finish,Y-91,finish,Y-10,color,2.5)
      a.diamond(finish,Y-51,7,C.paper)
    }
    a.glow(x,y,123,'#ff6633',.49+.18*Math.sin(17*t))
    a.circle(x,y,53-u*12,null,color,2)
    paw(a,x,y,32,u*.38)
  }
  const tx=clamp(x,139,1141),ty=trail?260:y-107
  const act=mail?'挥笔退信':trail?'站到爪印之间':b.move==='pawDive'?'避开落点':'跳起或对冲'
  a.rect(tx-123,ty-21,246,42,5,'#250f18ec',color,1.4)
  a.brush(houndMoves[b.move][0],tx-60,ty,25,color)
  a.text(act,tx+58,ty,17,C.paper)
  a.box(tx-117,ty+15,234*u,3,mail?C.gold:'#ff6942')
}
export function houndArt(a,b,t){
  const x=b.x,y=b.y,flip=b.face===1
  const u=clamp(1-b.timer/b.duration,0,1)
  if(b.vanished){
    if(b.state==='wind')warning(a,b,t,u)
    else{
      a.glow(x,Y-57,126,'#ff683b',.55)
      paw(a,x,Y-57,16+22*u,t)
    }
    return
  }
  if(b.body){
    const rot=b.move==='pawDive'?-.43:0
    for(let j=3;j>0;j--){
      const p=Math.max(0,u-j*.064)
      const q=rot?p*(.55+.45*p):p
      a.sprite('hounds',2,lerp(b.ax,b.tx,q),lerp(b.ay,Y,q),108,{flip,rot,alpha:.28-.06*j})
    }
    a.glow(x,y-52,118,'#fa5929',.62)
    a.sprite('hounds',2,x,y,113,{flip,rot,hit:b.flash>0})
    return
  }
  const down=b.frame===3
  const stretch=b.state==='ready'&&b.move
  const size=down?106:stretch?111:127+Math.sin(5*t)*2
  a.sprite('hounds',stretch?1:b.frame,x,y,size,{flip,hit:b.flash>0})
  if(down&&b.state==='recover'){
    for(let i=0;i<3;i++){
      const angle=t*4.5+i*2.095
      drawStar(a,x+51*Math.cos(angle),y-size-16+9*Math.sin(angle),11,'#fff2a6')
    }
  }
}
