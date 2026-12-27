import { W,FLOOR as Y,clamp,lerp,smooth } from './core.js'
import { C,drawStar } from './paint.js'

export const seaMoves={
  highWater:['潮汐倒灌',1.02,1.04,.91],
  voiceNet:['语音连线',1.09,.66,.84]
}

export function seaPrepare(g,b){
  const water=b.move==='highWater'
  const sea=b.sea={peak:b.phase?145:116,depth:0,nodes:[],links:[],live:false}
  if(water){
    b.tx=b.ax>W/2?382:W-382
  }else{
    // Nodes can be cut during the warning. They only damage on contact
    // when the wires energize, even if one spawns on top of an airborne hero.
    const count=b.phase?6:5
    for(let i=0;i<count;i++){
      const node=g.fire(45+i*(W-90)/(count-1),Y-110,0,7,'bubble',22)
      node.passive=true
      sea.nodes.push(node)
      if(i===0)continue
      const upper=b.phase&&(i===1||i===count-1)
      sea.links.push({left:sea.nodes[i-1],right:node,y:Y-(upper?204:52)})
    }
  }
  g.sound('tell')
}
export function seaStrike(g,b){
  if(b.move==='highWater'){
    g.sound('thud')
    for(let i=0;i<5;i++)g.spark(120+i*260,Y-5,'#9ffbff',6)
  }else g.sound('bell')
}

function connected(wire){
  return !wire.left.dead&&!wire.right.dead
}
export function seaActive(g,b,t){
  const p=g.p,sea=b.sea
  if(b.move==='highWater'){
    // Both platforms are 165 px above the floor. Lock the peak during the
    // wind-up, so crossing a phase threshold cannot raise it mid-attack.
    sea.depth=sea.peak*smooth(clamp(Math.min(t/.32,(1-t)/.33),0,1))
    b.x=lerp(b.ax,b.tx,smooth(t))
    b.y=lerp(b.ay,Y-84,smooth(t))-sea.depth*.8
    if(p.y-5>Y-sea.depth&&!sea.spent&&g.hurt(b.x,false,true))sea.spent=true
    return
  }
  sea.live=t>=.12&&t<.66
  if(sea.live){
    for(const node of sea.nodes)node.passive=false
    for(const wire of sea.links){
      if(!connected(wire))continue
      if(p.x>wire.left.x-14&&p.x<wire.right.x+14&&Math.abs(p.y-37-wire.y)<43){
        g.hurt((wire.left.x+wire.right.x)/2,false,true)
        break
      }
    }
  }else if(t>=.66){
    for(const node of sea.nodes)if(!node.dead){
      node.dead=true
      g.spark(node.x,node.y,'#ffafe1',4)
    }
  }
}

function incomingTide(a,g,t,sea,wind,b){
  const c=a.c
  if(wind){
    const target=Y-sea.peak
    c.save()
    a.fade(0,target,W,sea.peak,[[0,'#60eeff12'],[1,'#50d0ff55']])
    c.setLineDash([17,10]);c.lineDashOffset=-t*50
    a.line(0,target,W,target,'#ffce85',2.5)
    c.restore()
    for(const f of g.platforms)if(!f.hard&&f.y<target){
      const x=f.x+f.w*.5,y=f.y-45+Math.sin(t*9)*5
      a.line(f.x,f.y,f.x+f.w,f.y,'#adfff7',4)
      for(let j=0;j<2;j++)a.draw([x-13,y+j*10,x,y-10+j*10,x+13,y+j*10],null,'#d3fffb',3)
    }
    for(let i=0;i<11;i++){
      const x=i*117+54,y=Y-9-29*(1-b.timer/b.duration)
      a.draw([x-8,y+3,x,y-5,x+8,y+3],null,'#7defff',2.5)
    }
    return
  }
  const top=Y-sea.depth
  a.fade(0,top,W,sea.depth+17,[[0,'#89feffeb'],[.14,'#169fcad0'],[1,'#14356a9b']])
  for(let j=0;j<3;j++){
    c.beginPath()
    for(let x=0;x<=W;x+=8){
      const y=top+j*9+Math.sin(x*.032+6*t+j*1.9)*3.5+Math.sin(x*.059-11*t+j)*1.6
      if(x===0)c.moveTo(x,y)
      else c.lineTo(x,y)
    }
    c.strokeStyle=['#eaffff','#afecffb0','#53c8ee8d'][j];c.lineWidth=3-j*.6;c.stroke()
  }
  for(let i=0;i<41;i++){
    const x=i*32+8*Math.cos(t*2+i),u=(t*.71+i*.37)%1
    const y=Y-u*sea.depth
    if(y>top+11)a.circle(x,y,1.6+i%4,null,'#c1fdff91',1.4)
    else if(i%4===1)drawStar(a,x,top-3,5,'#d6fffb')
  }
}

function voiceLine(a,t,sea,wind){
  const col=sea.live?'#fff6d4':wind?'#ff9edf':'#ffcf8f'
  for(const wire of sea.links){
    if(!connected(wire))continue
    const {left,right,y}=wire,x=left.x,w=right.x-x
    for(const node of [left,right])a.line(node.x,node.y,node.x,y,'#fbabda91',2)
    a.line(x,y,x+w,y,'#27122fb5',sea.live?21:8)
    if(sea.live)a.line(x,y,x+w,y,'#ff61aee0',15)
    a.line(x,y,x+w,y,col,sea.live?5:2)
    // A travelling audio waveform becomes solid at discharge.
    for(let j=1;j<24;j++){
      const cx=x+w*j/24
      const h=2+(1+Math.sin(t*10-cx*.067))*(4+3*Math.cos(cx))
      a.line(cx,y-h,cx,y+h,col,2.4)
    }
  }
  for(const node of sea.nodes)if(!node.dead){
    const r=node.r+6+Math.sin(t*9)*2
    a.circle(node.x,node.y,r,null,col,1.6)
    a.diamond(node.x,node.y-r,4,C.paper)
  }
}
export function seaArt(a,g,t){
  const b=g.boss
  if(b?.id!==5||!b.sea||!(b.move in seaMoves)||!['wind','act'].includes(b.state))return
  const wind=b.state==='wind'
  if(b.move==='highWater')incomingTide(a,g,t,b.sea,wind,b)
  else voiceLine(a,t,b.sea,wind)
}
