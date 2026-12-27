import { W,FLOOR as Y,clamp,lerp } from './core.js'
import { C,drawStar } from './paint.js'

// An attack owns its locked coordinates. Projectiles keep their own clocks once
// released, so they can finish a return arc while the next move winds up.
export const signatureMoves={
  negatives:['影像重放',.94,.72,.71],
  fold:['回风折扇',.65,1.53,.75],
  rewind:['时光倒带',.74,1.90,.78],
  pendulum:['钟摆落锤',.85,1.38,.82],
  orbit:['星蚀印环',.83,1.87,.88],
  decree:['两界封缄',1.13,1.33,1.03]
}
function photo(g,x,y,delay,size=136){
  g.zone(x-size/2,y-70,size,140,delay,.18,'exposure')
}
export function signaturePrepare(g,b){
  b.late=b.phase>0
  switch(b.move){
    case 'negatives':
      // Replay three past positions, oldest first. Do not follow subsequent movement.
      b.prints=[0,.5,1].map((f,i)=>{
        const pt=b.history?.[Math.round((b.history.length-1)*f)]||[b.tx,b.ty]
        photo(g,...pt,b.duration+i*.28,123)
        return pt
      })
      g.sound('click');break
    case 'fold':
      b.windDir=b.face
      b.foldX=clamp(b.x+b.face*Math.max(Math.abs(b.x-b.tx)+194,410),53,W-53)
      g.sound('swish');break
    case 'pendulum':
      b.pivot=clamp(b.tx,345,W-345)
      b.side=b.tx>b.pivot?1:-1
      g.sound('tick');break
    case 'rewind':
      b.secondHand=b.face>0?0:Math.PI
      g.sound('bell');break
    case 'orbit':
      b.startAngle=Math.atan2(b.ty-(b.y-88),b.tx-b.x)
      g.sound('phase');break
    case 'decree':
      b.gate=clamp(b.tx,238,W-238)
      // Two walls close in two steps. The door moves after the first stroke.
      b.seals=[b.gate, b.gate<640?b.gate+208:b.gate-208]
      g.sound('tell');break
  }
}
export function signatureStrike(g,b){
  const sx=b.x,sy=b.y-b.h*.56
  switch(b.move){
    case 'negatives':g.sound('click');break
    case 'fold':{
      const s=g.fire(sx,Y-58,b.face*510,0,'fan',24)
      s.fold={start:sx,end:b.foldX};g.sound('lunge')
      break
    }
    case 'pendulum':{
      const s=g.fire(...bob(b.pivot,b.side,0),0,0,'pendulum',29)
      s.pivot=b.pivot;s.side=b.side;g.sound('bell')
      break
    }
    case 'rewind':
      for(let i=-2;i<=2;i++){
        const angle=b.secondHand+i*.185
        const s=g.fire(sx,sy,Math.cos(angle)*656,Math.sin(angle)*656,'pin',13)
        s.rewind=[s.vx,s.vy]
      }
      g.sound('tick');break
    case 'orbit':
      for(let i=0;i<9;i++){
        if(i===1||i===6)continue
        const angle=b.startAngle+i*Math.PI*2/9
        const s=g.fire(sx+66*Math.cos(angle),b.y-88+66*Math.sin(angle),0,0,i===0||i===5?'gold':'solar',16)
        s.orbit=[sx,b.y-88,angle,b.phase===2?-1:1]
      }
      g.sound('boss');break
    case 'decree':
      closeGate(g,b.seals[0],.42)
      g.sound('thud');break
  }
}
function closeGate(g,x,delay){
  const gap=144
  g.zone(0,122,x-gap,Y-122,delay,.14,'seal')
  g.zone(x+gap,122,W-x-gap,Y-122,delay,.14,'seal')
}
export function signatureActive(g,b,t){
  if(b.move==='fold'){
    g.wind=b.windDir*(t<.50?204:-238)
    if(t>=.5&&!b.fired){b.fired=1;g.sound('swish')}
  }
  if(b.move==='rewind'){
    if(b.fired===0&&t>=.34){b.fired=1;g.sound('tick')}
    if(b.fired===1&&t>=.57){b.fired=2;g.sound('rewind')}
  }
  if(b.move==='negatives'&&b.fired<2&&t>=(b.fired+1)*.37){b.fired++;g.sound('click')}
  if(b.move==='decree'&&t>=.46&&!b.fired){
    b.fired=1
    closeGate(g,b.seals[1],.64)
    g.sound('phase')
  }
}
function bob(pivot,side,f){
  const angle=side*.79*Math.cos(f*Math.PI)
  return [pivot+412*Math.sin(angle),133+412*Math.cos(angle)]
}
export function moveSignature(g,dt){
  const b=g.boss
  if(b?.id===1){
    b.history??=[]
    b.sample=(b.sample||0)-dt
    if(b.sample<=0){
      b.sample+=.075
      b.history.push([g.p.x,g.p.y-42])
      if(b.history.length>19)b.history.shift()
    }
  }
  for(const s of g.shots){
    if(s.friendly||s.dead)continue
    const age=s.age+dt
    if(s.rewind){
      const speed=age<.64?1:age<1.08?0:-1
      s.vx=s.rewind[0]*speed;s.vy=s.rewind[1]*speed
      if(age>1.72)s.dead=true
    }else if(s.fold){
      const f=age/1.53
      s.vx=s.vy=0
      s.x=lerp(s.fold.start,s.fold.end,Math.sin(Math.PI*f))
      s.y=Y-122+73*Math.cos(f*Math.PI)
      if(f>=1)s.dead=true
    }else if(s.pivot){
      const f=age/1.38
      ;[s.x,s.y]=bob(s.pivot,s.side,f)
      if(f>=1)s.dead=true
    }else if(s.orbit){
      const [x,y,angle,dir]=s.orbit
      const theta=angle+dir*(Math.min(age,1.11)*1.53)
      const r=66+age*114+Math.max(0,age-1.11)*330
      s.x=x+Math.cos(theta)*r;s.y=y+Math.sin(theta)*r
    }
  }
}

function arrow(a,x,y,dir,color){
  a.draw([x-dir*9,y-8,x,y,x-dir*9,y+8],null,color,3)
}
export function signatureArt(a,g,t){
  const b=g.boss,c=a.c,wind=b.state==='wind',active=b.state==='act'
  c.save()
  if(b.id===1){
    for(const z of g.zones)if(z.kind==='exposure'){
      const x=z.x+z.w/2,y=z.y+z.h/2
      a.hero(0,x,y+47,92,{alpha:z.time>0?.46:.88,flip:b.face>0})
      for(const i of [-1,1])for(const j of [-1,1]){
        const u=x+i*z.w*.5,v=y+j*70
        a.draw([u-19*i,v,u,v,u,v-19*j],null,'#fff7c8',4)
      }
    }
  }
  if(b.move==='fold'&&(wind||active)){
    const dir=wind?b.windDir:Math.sign(g.wind)
    for(let k=0;k<10;k++){
      const x=((k*113+t*420)%1170)
      arrow(a,dir>0?x+52:1228-x,266+Math.sin(k*1.4+t)*27,dir,'#fff2b8')
    }
    for(let k=0;k<=22;k++){
      const f=k/22
      a.circle(lerp(b.ax,b.foldX,Math.sin(f*Math.PI)),Y-122+73*Math.cos(f*Math.PI),3,'#ffd896a6')
    }
  }
  if(b.move==='pendulum'&&(wind||active)){
    const s=g.shots.find(s=>s.pivot)
    for(let k=0;k<=20;k++)a.circle(...bob(b.pivot,b.side,k/20),3,'#ebc6ffca')
    const [x,y]=s?[s.x,s.y]:bob(b.pivot,b.side,0)
    a.line(b.pivot,133,x,y,'#d2aeed',2)
    a.circle(b.pivot,133,10,C.gold)
    a.circle(x,y,31,'#51295acc','#ffde9c',3)
    for(let i=0;i<8;i++)drawStar(a,x+26*Math.cos(i*.785),y+26*Math.sin(i*.785),3.4,C.paper)
  }
  if(b.move==='rewind'&&wind){
    for(let k=-2;k<=2;k++){
      const theta=b.secondHand+k*.185,x=b.x,y=b.y-b.h*.56
      a.line(x,y,x+420*Math.cos(theta),y+420*Math.sin(theta),'#efc1ff80',1.5)
    }
  }
  for(const s of g.shots){
    if(s.rewind&&s.age>=.64&&s.age<1.08){
      a.circle(s.x,s.y,23,null,'#fff1b4',2)
      arrow(a,s.x-41*Math.sign(s.rewind[0]),s.y,-Math.sign(s.rewind[0]),C.paper)
    }
    if(s.fold){
      c.save();c.translate(s.x,s.y);c.rotate(t*10)
      for(let k=0;k<7;k++){
        c.rotate(.41)
        a.draw([0,0,31,-7,33,7],'#ffd890','#af492b',1.5)
      }
      c.restore()
    }
  }
  if(b.move==='decree'&&(wind||active)){
    const x=b.seals[b.fired?1:0]
    a.fade(x-140,246,280,Y-246,[[0,'#7fffe000'],[1,'#62efd753']])
    a.brush('生',x,284,38,C.teal)
    for(const d of [-1,1])for(let i=0;i<4;i++)arrow(a,x+d*(172+i*38),Y-53,-d,'#fff4a7')
  }
  if(b.move==='orbit'&&wind){
    for(let i=0;i<9;i++)if(i!==1&&i!==6){
      const th=b.startAngle+i*Math.PI*2/9
      const x=b.x+66*Math.cos(th),y=b.y-88+66*Math.sin(th)
      a.circle(x,y,13,'#ef923266',C.gold,2)
    }
  }
  c.restore()
}
