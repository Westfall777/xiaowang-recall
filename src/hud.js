import { seaArt } from './sea.js'
import { dukeArt } from './dukes.js'
import { signatureArt } from './signature.js'
import { W,H,clamp } from './core.js'
import { C,drawStar } from './paint.js'
import { fighter } from './cast.js'
import { hpCap,goal,count,marked,sideDone,objective,targets,mapLines } from './world.js'
import { vista,street } from './scenery.js'
import { actors } from './actors.js'
import { touchControls } from './input.js'

export const fillKeys=(str,keys)=>str.replace(/\{(\w+)\}/g,(_,key)=>keys[key]||key)
function meter(a,g,t,hit) {
  const p=g.p,s=g.save, max=hpCap(s),c=a.c
  const len=max*34+115
  c.save()
  c.scale(1,.36)
  const dark=c.createRadialGradient(len*.4,118,0,len*.4,118,len*.82)
  dark.addColorStop(0,'#011121e0');dark.addColorStop(.66,'#0516259c');dark.addColorStop(1,'#05162500')
  a.box(0,0,len*1.3,len+144,dark)
  c.restore()
  a.circle(66,61,40,'#082232','#060c1b',4)
  a.circle(66,61,37,null,C.gold,1.6)
  a.circle(66,61,32,null,'#ce9c5a66',1)
  const low=p.hp<=2&&p.hp>0
  if(low)a.glow(66,61,55,'#fa5a4c',.4+.25*Math.sin(t*4))
  c.save()
  c.beginPath();c.arc(66,61,31.8,0,Math.PI*2);c.clip()
  a.sprite('moods',p.stun||p.hp===0?1:p.cast?0:low?2:3,66,99,71)
  c.restore()
  if(p.dashCD<=0&&(!p.spentDash||p.floor)){
    drawStar(a,94,85,10,C.teal)
    a.glow(94,85,18,C.teal,.42)
  }else if(p.dashCD>0){
    const cd=p.dashTotal||.539
    c.save();c.translate(66,61)
    c.beginPath();c.arc(0,0,40,-Math.PI/2,-Math.PI/2+Math.PI*2*clamp(1-p.dashCD/cd,0,1))
    c.lineWidth=3.3;c.strokeStyle=C.teal;c.stroke();c.restore()
  }else a.diamond(94,85,6,'#122637','#9ab9bf',1.3)
  for(let i=0;i<max;i++) {
    const x=133+i*34,y=43
    // Little sealed letters stand for life. Only a lost envelope shows its fold as a hollow outline.
    const full=i<p.hp
    if(full&&low)a.glow(x,y,24,'#ff6f5b',.65)
    a.rect(x-14,y-10,28,21,3,full?'#ffefcd':'#0d2134c2',full?'#ffda94':'#98a2ac',1.7)
    a.draw([x-14,y-9,x,y+2,x+14,y-9],null,full?'#9b5b3d':'#66738a',1.6)
    if(full) a.circle(x,y+1,4.3,'#d44638','#863025',1.2)
  }
  const cost=g.has(5)?2:3
  for(let i=0;i<9;i++){
    const x=124+i*18+Math.floor(i/3)*6
    const lit=i<p.ink
    if(lit&&p.ink>=cost)a.glow(x,82,16,C.teal,.42)
    a.diamond(x,81,7.7,lit?'#86ebdf':'#0f2c3a',lit?'#d8fffb':'#839da6',1.2)
  }
  if(p.charge) a.line(117,100,117+171*p.charge/.78,100,C.teal,3.8)
  if(p.reply>0){
    a.rect(107,101,179,39,6,'#3c1713ea','#ffd37f',1.4)
    a.text('回锋  ·  '+hit+'  挥笔',196,118,18,'#fff3c4','center','body',161)
    a.box(112,134,169*p.reply/1.35,3,'#ffcb66')
  }
}

function hpBoss(a,b) {
  const d=fighter(b.id), w=704, x=(W-w)/2,y=663
  a.fade(0,576,W,144,[[0,'#05081700'],[.55,'#040a16ed'],[1,'#040818fa']])
  a.brush(d.name,W/2,632,35,C.paper)
  a.rect(x-4,y-5,w+8,19,9,'#1d101b','#d3a671',1.25)
  a.rect(x,y,w,9,5,'#401b2b')
  const left=w*b.hp/b.max
  if(left>.8) {
    a.rect(x,y,left,9,5,b.flash>0?'#fff6bc':'#e35554')
    a.line(x+3,y+1,x+left-2,y+1,'#ffad75',2.1)
  }
  for(const side of [-1,1]){
    const px=640+side*(w/2+10)
    a.diamond(px,y+4,11,'#492126',C.gold,1.5)
    a.diamond(px,y+4,5,d.color)
    a.draw([px+side*9,y+4,px+side*51,y+4,px+side*12,y+1],C.gold)
  }
  for(let i=1;i<d.moves.length;i++)a.diamond(x+w*i/d.moves.length,y+4,6,'#482132','#ffce96')
  if(b.id===7){
    a.text(['壹 · 复印','贰 · 再版','叁 · 绝印'][b.phase],770,633,18,C.gold,'left')
  }
  if(b.id===8&&b.streak===3)a.text('破镜  ·  跳跃、冲刺或瞪眼',640,698,18,'#f7d7ff')
}

function touchHud(a,ui,g){
  const c=a.c
  for(const [k,x,y,r] of touchControls){
    if(k==='talk'&&!g.prompt)continue
    const held=ui.input.prev[k]
    c.save()
    a.alpha(held?.98:.74)
    a.circle(x,y,r,held?'#9e5636':'#051423c9',held?C.gold:'#f8f5d5bc',2)
    a.circle(x,y,r-5,null,'#f4d6a956',1)
    a.brush(({left:'←',right:'→',up:'↑',down:'↓'})[k]||ui.keys[k],x,y,r*.78)
    c.restore()
  }
}

function caption(a,text,x,y,small=false,max=920){
  a.save()
  const size=small?18:21
  a.font(size)
  const w=Math.min(a.c.measureText(text).width+56,max)
  const l=clamp(x-w/2,10,W-w-10)
  a.rect(l,y-21,w,42,8,'#041421ec','#ddb477ae',1.1)
  a.diamond(l+13,y,3,C.gold);a.diamond(l+w-13,y,3,C.gold)
  a.text(text,l+w/2,y,size,C.paper,'center','body',w-44)
  a.restore()
}

export function renderScene(a,g,t,ui) {
  const c=a.c, inputs=ui.keys,touch=ui.input.touchMode
  const r=g.room
  vista(a,g,t)
  c.save()
  const j=ui.options.shake?g.shake:0
  c.translate(Math.round(-g.cam.x+j*.58*Math.sin(t*111)),Math.round(-g.cam.y+j*.6*Math.cos(t*137)))
  street(a,g,t)
  if(g.boss&&g.boss.hp>0)signatureArt(a,g,t)
  if(g.boss?.hp>0&&[0,4].includes(g.boss.id))dukeArt(a,g,t)
  if(g.boss?.hp>0&&[5].includes(g.boss.id))seaArt(a,g,t)
  actors(a,g,t)
  c.restore()
  if(g.flash>.01&&ui.options.shake)a.box(0,0,W,H,g.p.stun?'#ff312324':'#cda6fa26')
  if(g.p.hp===1){
    a.fade(0,0,W,H,[[0,'#b0101d73'],[.12,'#f0101500'],[.86,'#ee000000'],[1,'#b0101d52']],true)
  }
  meter(a,g,t,inputs.hit)
  if(!touch) {
    a.save()
    c.save()
    c.translate(1250,35);c.scale(1,.42)
    const shade=c.createRadialGradient(0,0,35,0,0,290)
    shade.addColorStop(0,'#041321bb');shade.addColorStop(1,'#04132100')
    a.box(-290,-100,330,400,shade)
    c.restore()
    a.shadow(0,2,4,'#020912')
    if(!g.boss) {
      a.brush(r.name,1225,43,34,C.paper,'right')
      if(r.side){
        a.text('鼓声  '+marked(g.save.stamps.drums)+'/3     金信  '+marked(g.save.stamps.kite)+'/3',1223,81,18,'#fff0be','right')
        a.text(objective(g.save),1223,110,16,'#f1e5ff','right')
      }else a.text('回执  '+count(g.save)+' / 7    底片  '+g.save.film.length+' / 8',1223,81,17,'#ffdfaa','right')
    }else if(g.relay){
      const round=g.relay.rounds.length+(g.mode==='result'?0:1)
      a.text('连战  '+round+' / 8    '+r.name,1222,44,21,C.paper,'right')
      const total=g.relay.elapsed+(g.mode==='result'?0:g.fightTime)
      a.text((g.assisted||g.relay.assisted?'轻松模式   ':'')+'合计  '+total.toFixed(1)+' 秒',1222,79,18,C.gold,'right')
    }else a.text(g.practice?'再战 · '+(g.fightTime).toFixed(1)+' 秒':r.name,1222,48,21,C.paper,'right')
    a.restore()
    a.diamond(1241,43,5,C.gold)
  }
  if(g.boss) hpBoss(a,g.boss)
  else {
    const row=mapLines.slice(1,3).find(line=>line.includes(r.id))
    const backtrack=row&&!targets(g.save).some(id=>row.indexOf(id)>row.indexOf(r.id))
    const hint=ui.options.tips&&!backtrack&&!(r.side&&sideDone(g.save,r.id))&&
      r.hints.find(row=>g.p.x>=row[0]&&g.p.x<row[1])
    if(g.prompt&&!g.p.rest) {
      const pr=g.prompt
      const h=pr.type==='door'?(r.doors[pr.index][4]==='side'?-58:111):pr.type==='rest'?202:pr.type==='mirror'?142:169
      caption(a,'['+inputs.talk+']  '+pr.label,pr.x-g.cam.x,pr.y-g.cam.y-h,true)
    }
    if(!ui.pane){
      let text=hint?fillKeys(hint[2],inputs):'›  '+goal(g.save,r)
      if(r.id==='court'&&(g.save.wins.length>1||!g.p.floor))text=goal(g.save,r)
      if(!touch){
        a.fade(0,620,W,100,[[0,'#06132100'],[1,'#020915ea']])
        a.save();a.shadow(0,2,2)
        a.text(text,640,668,21,'#fff0ce','center','body',810)
        a.text('['+inputs.map+'] 城图',49,669,17,'#b2cbd1','left')
        a.text('['+inputs.pause+'] 暂停',1234,669,17,'#b2cbd1','right')
        a.restore()
      }else if(hint||r.side||backtrack||r.id==='court')caption(a,text,640,681,true,585)
    }
  }
  if(g.roomStamp>0&&!g.boss&&r.id!=='court'){
    a.save()
    a.alpha(Math.min(1,g.roomStamp*2.3))
    a.shadow(0,3,7,'#060915')
    a.brush(r.name,640,144,59)
    a.rhythm(640,186,166)
    a.restore()
  }
  if(g.bannerText) {
    a.save(); a.alpha(g.bannerText.life*4)
    caption(a,g.bannerText.text,640,72)
    a.restore()
  }
  if(g.p.cast>.009&&g.mode==='play'){
    c.save()
    a.alpha(Math.min(1,g.p.cast*8,(.29-g.p.cast)*22))
    const x=g.p.face===1?320:838,y=113
    c.beginPath();c.moveTo(x-62,y);c.lineTo(x+304,y-12);c.lineTo(x+244,y+71);c.lineTo(x-122,y+93);c.closePath()
    c.fillStyle='#462476';c.fill()
    c.lineWidth=3;c.strokeStyle='#dbbaff';c.stroke()
    c.clip()
    a.sprite('moods',0,x+71,y+200,274,{rot:-.055})
    c.restore()
  }
  if(touch&&g.mode==='play'&&!ui.pane)touchHud(a,ui,g)
  if(g.fade>0)a.box(0,0,W,H,'rgba(3,13,21,'+clamp(g.fade/.28,0,1)+')')
  if(g.mode==='announce'){
    const b=g.boss,d=fighter(b.id),s=g.modeTime
    a.box(0,0,W,H,'#06091351')
    a.save()
    a.alpha(Math.min(s*5,(2.18-s)*4))
    a.fade(0,136,W,265,[[0,'#050d1900'],[.24,'#050d19bd'],[.78,'#050d19ac'],[1,'#050d1900']])
    a.text((b.id===7?'超级首领  ·  ':'')+d.title,640,195,24,d.color)
    a.brush(d.name,640,266,86)
    a.rhythm(640,319,320)
    a.text('「'+d.intro+'」',640,365,24,C.paper)
    a.restore()
  }
}
