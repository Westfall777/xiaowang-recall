import { H,W,clamp,clock } from './core.js'
import { C,drawStar } from './paint.js'
import { intro,cast,endings } from './cast.js'
import { rooms,count,mapLines,mapPoints,route,goal } from './world.js'
import { motes } from './scenery.js'
import { fillKeys,renderScene } from './hud.js'
import { album } from './photos.js'

const wash=(a,alpha=.62)=>{a.save();a.alpha(alpha);a.box(0,0,W,H,'#020c16');a.restore()}
function button(a,ui,i,x,y,w,h,style='script',override) {
  const c=a.c, active=ui.sel===i, text=override||ui.menu[i]
  if(!text)return
  const hover=()=>{if(i!==ui.sel){ui.sel=i;ui.sound('nav')}}
  ui.area(x-w/2,y-h/2,w,h,()=>ui.choose(i),hover)
  c.save()
  const ink=active?'#ffe0a7':'#e3ece4'
  if(style==='script'){
    if(active) {
      a.fade(x-w/2,y-h/2+1,w,h-2,[[0,'#b6693300'],[.5,'#ebac5640'],[1,'#a65e2600']],true)
      const reach=w*.36+Math.sin(ui.t*4)*4
      a.sprite('props',5,x-reach,y,19,{center:true,flip:true})
      a.draw([x+reach+13,y,x+reach+3,y-5,x+reach+3,y+5],C.gold)
      a.diamond(x+reach-4,y,3,C.gold)
    }
    a.shadow(0,3,4,'#03101c')
    a.brush(text,x,y,active?35:30,ink)
  }else {
    a.rect(x-w/2,y-h/2+1,w,h-2,5,active?'#ecc487':'#0b2533',active?'#ffecc1':'#648187',1.4)
    a.text(text,x,y,21,active?'#1f2424':C.paper)
    a.diamond(x-w/2+16,y,3.5,active?'#9f462f':C.gold)
    a.diamond(x+w/2-16,y,3.5,active?'#9f462f':C.gold)
  }
  c.restore()
}
function corner(a,ui,label='返回') {
  a.text('‹  '+label,55,43,20,C.paper,'left')
  ui.area(14,7,161,66,()=>ui.back())
}
function footer(a,ui){
  const k=ui.keys
  if(ui.input.touchMode)return
  a.text('方向键选择      '+k.jump+'  确认      '+k.pause+'  返回',640,681,18,'#b6c9c9')
}
function wordmark(a,t) {
  const c=a.c
  c.save()
  c.translate(303,173);c.rotate(-.044)
  a.shadow(1,5,5,'#010e18')
  const g=c.createLinearGradient(0,-57,0,52)
  g.addColorStop(0,'#fffef0');g.addColorStop(.65,'#ffefd0');g.addColorStop(1,'#e8ae69')
  // Four large brush characters and a vermilion numeral hand-set on the same baseline.
  for(const [i,ch] of Array.from('空洞骑士').entries()){
    const x=-182+i*102
    a.brush(ch,x,0,[116,109,115,111][i],g)
  }
  c.save();c.translate(226,-4);c.rotate(.14)
  a.circle(0,0,50,'#911f1eef','#f4774e',2.9)
  a.circle(0,0,45,null,'#ffc171ae',1.25)
  a.brush('3',1,-1,92,'#fff5de')
  c.restore()
  c.restore()
  a.save()
  a.shadow(0,2,3)
  for(const [i,ch] of Array.from('小王历险记').entries())a.brush(ch,192+i*55,275,47,'#ffd990')
  for(const d of [-1,1]){
    const start=302+d*152
    a.line(start,275,start+d*63,275,'#e1bb7e',1.3)
    a.diamond(start,275,4.5,C.gold)
    a.diamond(start+d*63,275,2,C.gold)
  }
  a.restore()
}
function title(a,ui){
  const t=ui.t
  a.full('key')
  a.fade(0,0,710,H,[[0,'#0113281f'],[.57,'#06142a26'],[1,'#00152500']],true)
  a.fade(0,0,W,H,[[0,'#03172808'],[.76,'#08131e00'],[1,'#020b1e74']])
  motes(a,t,'#fff0a6',0,true)
  const c=a.c
  for(let i=0;i<8;i++){
    const u=(t*.041+i*.13)%1,x=1250-u*565,y=202-u*181+28*Math.sin(t*.7+i)
    c.save();a.alpha(Math.sin(Math.PI*u)*.65)
    c.translate(x,y);c.rotate(t*.43+i*4)
    a.draw([-7,1,4,-3,10,-1,1,3],i%2?'#f5b24a':'#ffd286')
    c.restore()
  }
  wordmark(a,t)
  const s=ui.progress
  if(s){
    a.save();a.shadow()
    a.text(rooms[s.at].name+'    ·    回执 '+count(s)+'/7    ·    '+clock(s.elapsed),303,333,18,'#c5d7d5')
    a.restore()
  }
  const list=ui.menu
  for(let i=0;i<list.length;i++)button(a,ui,i,302,(s?387:362)+i*53,300,51)
  if(!ui.input.touchMode) {
    const k=ui.keys
    a.save();a.shadow()
    a.text(k.up+' '+k.down+'  选择       '+k.jump+' / '+(ui.input.last==='gamepad'?k.talk:'Enter')+'  确认',303,671,17,'#cfdfde')
    a.restore()
  }
  if(!ui.storageOK)a.text('无法写入存档，进度只在本次打开时有效。',925,663,18,C.gold)
}
function base(a,ui){
  if(ui.game&&!['end','ending','album'].includes(ui.pane)){
    renderScene(a,ui.game,ui.t,ui);wash(a,.72)
  }else {
    a.full('post');wash(a,.62)
    motes(a,ui.t,'#fff1bb',0,true)
  }
}

function pause(a,ui){
  const g=ui.game
  const top=ui.menu.length===8?46:ui.menu.length===7?70:112
  a.sheet(411,top,458,Math.min(650-top,720-2*top))
  a.brush('暂停',640,top+63,53)
  a.rhythm(640,top+105,242)
  a.text(g.room.name+'    ·    '+(g.practice?'再战':clock(g.save.elapsed)),640,top+135,19,C.gold)
  for(let i=0;i<ui.menu.length;i++)button(a,ui,i,640,top+194+i*51,323,50)
  footer(a,ui)
}
function settings(a,ui){
  const o=ui.options
  const values=[o.alt?'WASD  +  J K L':'方向键  +  Z X C',o.music,o.fx,o.shake?'开启':'关闭',o.tips?'开启':'关闭',o.gentle?'开启':'关闭']
  const info=['切换两套键盘布局，手柄与触控不受影响。','调整背景音乐的音量。','调整打击、脚步和菜单的音量。','关闭画面震动和受击时的全屏闪光。','显示沿途的按键提醒。','额外三封生命，受击后无敌更久。随时可改。','也可按 F 在窗口和全屏之间切换。','保存设置并返回。']
  a.sheet(265,45,750,603)
  a.brush('游戏设置',640,106,50)
  a.rhythm(640,152,248)
  let y=192
  for(let i=0;i<6;i++,y+=53){
    const active=i===ui.sel
    a.rect(337,y-22,606,44,3,active?'#275050':'#102d3a')
    a.text(ui.menu[i],369,y,21,active?C.gold:C.paper,'left')
    if(i===1||i===2){
      for(let j=0;j<10;j++)a.rect(671+j*17,y-7,13,14,1,j<values[i]?C.gold:'#457079')
      a.text(String(values[i]),866,y,19,C.paper)
    }else a.text(values[i],776,y,21,active?C.gold:C.paper)
    a.text('‹',644,y-1,32,C.gold);a.text('›',914,y-1,32,C.gold)
    ui.area(333,y-24,614,48,(x)=>{ui.sel=i;ui.changeSettings(x<773?-1:1)},()=>ui.sel=i)
  }
  button(a,ui,6,502,540,222,52,'solid')
  button(a,ui,7,779,540,222,52,'solid')
  a.text(info[ui.sel],640,602,19,'#bbd6d4')
  corner(a,ui);footer(a,ui)
}
function guide(a,ui){
  const k=ui.keys
  a.sheet(135,49,1010,599)
  a.brush('招式手册',640,110,53)
  a.rhythm(640,154,294)
  const rows=[
    [k.left+'  '+k.right,'移动','按住方向跑，松开停下'],
    [k.jump,'跳跃','长按跳高，拿到纸翼后再跳'],
    [k.hit,'挥笔','命中积墨，打回金色信封'],
    [k.up+' + '+k.hit,'上挑','打头顶的敌人'],
    [k.down+' + '+k.hit,'下劈','空中击中敌人或飞鼓会弹起'],
    [k.dash,'冲刺','能穿过敌人和弹幕'],
    [k.heal,'凝神','站在地上长按，耗墨回血'],
    [k.cast,'瞪眼','消耗三滴墨，向前或向上射击'],
    [k.talk,'交互','读信、穿门、在邮筒休息'],
    [k.map,'城图','查看路线或传送到旧地点']
  ]
  rows.forEach(([key,title,body],i)=>{
    const x=i>4?668:196,y=211+i%5*65
    a.rect(x,y-18,81,36,5,'#163c48','#5e8788')
    a.text(key,x+40,y,20,C.teal)
    a.brush(title,x+132,y,27,C.gold)
    a.text(body,x+183,y,18,C.paper,'left','body',243)
  })
  a.text('生命看信封，墨量看菱形。两片底片换一封生命。长按下再跳可以穿过薄屋檐。',640,526,18,'#bbd6d4')
  button(a,ui,0,640,591,202,47,'solid')
  footer(a,ui);corner(a,ui)
}

function book(a,ui){
  const s=ui.progress,d=cast[ui.book],seen=s?.wins.includes(ui.book)
  a.sheet(107,57,1066,575)
  a.brush('回执簿',640,117,52)
  a.rhythm(640,157,229)
  for(let i=0;i<8;i++) {
    const info=cast[i],x=240+i*114,own=s?.wins.includes(i)
    a.rect(x-46,184,92,86,7,ui.book===i?'#39605b':'#102c38',ui.book===i?C.gold:'#315058',ui.book===i?2.5:1)
    a.sprite(info.art,info.row*4,x,263,70,{alpha:own||i===ui.book?1:.68})
    if(own)a.diamond(x+36,194,6,C.gold)
    ui.area(x-48,181,96,93,()=>{ui.book=i;ui.sound('nav')})
  }
  const x=369
  a.glow(x,422,182,d.color,.18)
  a.sprite(d.art,d.row*4+(Math.sin(ui.t*1.96)>.78?1:0),x,530,209,{flip:true})
  a.brush(d.name,541,329,47,C.paper,'left')
  a.text(d.title,734,331,21,d.color,'left')
  a.wrap(d.book,542,384,535,20,34,C.paper,'left')
  a.wrap(seen?d.gift+' · '+fillKeys(d.desc,ui.keys):'在「'+d.room+'」相遇。拿到回执后可以再战。',542,461,520,19,30,C.gold,'left')
  const best=s?.best[ui.book]
  if(best)a.text('再战最佳  '+best.toFixed(2)+' 秒',x,570,18,C.gold)
  button(a,ui,0,617,560,180,50,'solid',seen?'再战一场':'尚未击败')
  button(a,ui,1,809,560,174,50,'solid')
  button(a,ui,2,988,560,148,50,'solid')
  corner(a,ui)
  if(!ui.input.touchMode)a.text('← →  选择人物      ↑ ↓  选择操作      再战的首领生命提升 20%',640,678,18,C.paper)
}

function mapScreen(a,ui){
  const g=ui.game,save=g.save
  a.sheet(65,51,1150,595)
  a.brush('夜邮城图',640,118,51)
  a.text('回执  '+count(save)+'/7      底片  '+save.film.length+'/8',1128,118,20,C.gold,'right')
  const pos=mapPoints
  const link=(p,q,done=true)=>a.line(p[0],p[1],q[0],q[1],done?'#cdab71':'#46606b',3)
  for(let i=0;i<pos.length;i++){
    const row=pos[i]
    row.forEach((point,j)=>{
      if(j)link(row[j-1],point,save.seen.includes(mapLines[i][j]))
      if(!j&&i>0)link(pos[0][2],point,save.seen.includes(mapLines[i][0]))
    })
  }
  a.save()
  a.c.setLineDash([5,9])
  link([228,337],[228,279],save.seen.includes('fans'))
  link([228,279],[1053,279],save.seen.includes('fans')&&save.seen.includes('tide'))
  link([1053,279],[1053,337],save.seen.includes('tide'))
  a.restore()
  a.rect(589,263,100,31,4,'#102535')
  a.text('暗渠捷径',640,279,16,'#aec3c5')
  for(let i=0;i<3;i++){
    mapLines[i].forEach((id,j)=>{
      const r=rooms[id],[x,y]=pos[i][j],at=id===g.room.id,done=save.seen.includes(id),idx=route.indexOf(id),active=idx===ui.cell
      const tint=active?C.gold:done?'#6fcfc0':'#526977'
      a.rect(x-65,y-24,130,48,5,at?'#266054':'#0b1d2b',tint,active?3:1.5)
      a.text(r.name,x,y,19,active?C.gold:done?C.paper:'#91a5ae')
      if(at)drawStar(a,x,y-32,10,C.gold)
      if(r.boss>=0)a.diamond(x+52,y+22,6,save.wins.includes(r.boss)?C.gold:'#8d3842',tint,1)
      if(r.photo&&save.film.includes(r.photo[0]))a.diamond(x-51,y-22,5,'#dda6fd')
      ui.area(x-66,y-25,132,50,()=>{if(ui.cell===idx)ui.travel();else{ui.cell=idx;ui.sound('nav')}})
    })
  }
  const dest=rooms[route[ui.cell]],here=dest.id===g.room.id
  const possible=save.seen.includes(dest.id)&&(dest.boss<0||g.has(dest.boss))&&!g.boss
  const text=here?'当前位置 · '+goal(save,dest):dest.name+'  '+(dest.boss>=0?'· '+cast[dest.boss].name:'')+
    (possible?'    可传送':'    暂不可传送')
  a.text(text,640,542,22,C.paper)
  a.text('◆ 回执      ◆ 底片',158,600,17,C.grey,'left')
  a.diamond(167,600,6,C.gold);a.diamond(244,600,6,'#dda6fd')
  a.rect(490,574,300,46,6,'#ebc482')
  a.text(here?'继续历险':'传送至此',640,597,21,C.ink)
  ui.area(490,574,300,46,()=>ui.travel())
  a.text('已探索 '+save.seen.length+' / '+route.length,1117,600,18,C.grey,'right')
  corner(a,ui);footer(a,ui)
}

function story(a,ui){
  const first=ui.pane==='intro',i=ui.letter,lines=first?intro:endings[ui.ending]
  const [name,body]=lines[i]
  const t=ui.t,c=a.c
  a.full(first?'post':'roofs')
  a.fade(0,0,W,H,[[0,'#091b2d37'],[.55,'#07142133'],[1,'#041326d5']])
  motes(a,t,'#ffebad')
  if(first&&i<2) {
    // The two faces appear as physical photos with a postmark.
    const x=i===0?782:569
    const photo=(x,y,tilt,id)=>{
      c.save();c.translate(x,y);c.rotate(tilt)
      a.rect(-152,-151,304,332,3,'#ffebc9','#683829',4)
      a.box(-136,-135,272,263,id===0?'#532c80':'#63918b')
      a.sprite('moods',id,0,128,259)
      a.brush(id===0?'已读  7 人':'原图',0,153,28,'#944331')
      c.restore()
    }
    photo(471,252,.12,1)
    photo(790,247,-.084,0)
    if(i===1) {
      c.save();c.translate(x-77,353);c.rotate(-.19)
      a.rect(-97,-37,194,72,7,'#a12720ed','#ffe8a6',2)
      a.brush('撤回失败',0,0,41,C.paper)
      c.restore()
    }
  }else if(name==='夜班信使'){
    a.glow(640,275,260,'#ffdb7e',.47)
    a.sprite('props',0,640,358+Math.sin(t*2.2)*12,192)
  }else if(name==='小王'){
    a.sprite('moods',ui.ending===1?3:i===0?2:1,640,454,373)
  }else {
    const d=cast.find(w=>w.name===name)||cast[0]
    a.sprite(d.art,d.row*4,640,451,d.name==='狗'?285:339)
  }
  a.sheet(152,449,976,198)
  a.brush(name,207,501,35,C.gold,'left')
  a.wrap(body,207,558,869,25,40,C.paper,'left')
  a.text((i+1)+' / '+lines.length,205,615,17,C.grey,'left')
  a.text(ui.input.touchMode?'轻触继续  ›':ui.keys.jump+'  继续   ›',1078,607,19,C.teal,'right')
  a.rect(1095,31,141,43,6,'#071422d8','#c79768')
  a.text('跳过剧情',1165,52,19,C.paper)
  ui.area(1065,12,200,80,()=>ui.skip())
}
function dual(a,ui,y=535,labels=null) {
  for(let i=0;i<2;i++)button(a,ui,i,495+i*290,y,261,57,'solid',labels?.[i])
}
function resultScreen(a,ui) {
  const g=ui.game, s=g.save,id=g.room.boss,d=cast[id]
  if(g.mode==='note'){
    wash(a,.59)
    a.sheet(229,201,822,338)
    if(typeof g.page.icon==='number'){
      const actor=cast[g.page.icon]
      a.sprite(actor.art,actor.row*4,343,433,129)
    }else a.sprite('props',g.page.icon==='film'?8:0,347,410,105)
    a.brush(g.page.title,444,283,42,C.gold,'left')
    a.wrap(g.page.body,444,351,543,21,38,C.paper,'left')
    a.text(ui.input.touchMode?'轻触继续  ›':ui.keys.jump+'  继续  ›',987,481,19,C.teal,'right')
  }else if(g.mode==='gift'){
    wash(a,.63)
    a.sheet(174,118,932,486)
    a.text(id===7?'最后一份原图':'收回第 '+count(s)+' 张回执',641,177,23,d.color)
    a.rhythm(640,216,211)
    a.glow(358,369,174,d.color,.18)
    a.sprite(d.art,d.row*4+3,355,456,186)
    a.brush(d.name,356,503,37,d.color)
    a.wrap('「'+d.out+'」',516,281,505,24,35,C.paper,'left')
    a.brush(d.gift,515,400,48,C.gold,'left')
    a.wrap(fillKeys(d.desc,ui.keys),518,460,523,21,30,C.paper,'left')
    a.text(ui.input.touchMode?'轻触收下  ›':ui.keys.jump+'  收下  ›',1036,548,20,C.teal,'right')
  }else if(g.mode==='lost'){
    wash(a,.67)
    a.sheet(215,73,850,570)
    a.sprite('moods',1,640,285,179)
    a.brush('小王已掉线',640,335,62)
    a.text('掉线 '+s.deaths+' 次    ·    '+g.room.name,640,392,20,C.gold)
    a.wrap(d?.clue||'从最近的邮筒再出发。走到边缘再跳，空中还可以冲刺。',640,446,744,21,32,'#d6f0ef')
    dual(a,ui,536)
    a.text('需要帮忙时，可在暂停设置里开启轻松模式。',640,598,17,C.grey)
  }else if(g.mode==='result'){
    wash(a,.71)
    a.sheet(218,106,844,489)
    a.brush('再战告捷',640,181,54)
    a.sprite(d.art,d.row*4+3,640,371,139)
    a.text(d.name+'    ·    '+g.fightTime.toFixed(2)+' 秒',640,411,25,C.gold)
    a.text(g.assisted?'轻松模式不计入最佳用时':'个人最佳  '+ui.progress.best[id]+' 秒',640,451,19,C.grey)
    dual(a,ui,526)
  }else if(g.mode==='choice'){
    wash(a,.76)
    a.sheet(196,86,888,539)
    a.glow(640,244,152,'#a579dc',.4)
    a.sprite('props',8,640,309,165,{rot:-.13})
    a.brush('最后一张',640,377,54,C.gold)
    a.wrap('七份回执已经集齐。照片还在你手上，大家也还在群里。',640,446,760,23,39)
    dual(a,ui,543)
  }
}
function epilogue(a,ui){
  const s=ui.progress
  a.full('roofs')
  a.fade(0,0,W,H,[[0,'#0414257d'],[.46,'#05132030'],[1,'#03101afa']])
  const order=[4,0,2,5,3,1,6,7]
  a.save();a.shadow(0,3,8)
  a.brush(ui.ending===0?'已为你撤回':'一人一张',640,107,70)
  a.text(ui.ending===0?'但没有人忘掉。':'下次合照，换你站中间。',640,176,24,C.paper)
  a.restore()
  order.forEach((n,i)=>{
    const d=cast[n],x=122+i*145+(i>=4?28:0)
    a.sprite(d.art,d.row*4,x,402+Math.sin(ui.t*2+i)*4,152,{flip:i<4})
  })
  a.sprite('moods',ui.ending===0?2:3,640,486,201)
  a.rhythm(640,502,680)
  a.text('历险 '+clock(s.elapsed)+'      回执 7/7      底片 '+s.film.length+'/8      掉线 '+s.deaths+' 次',640,540,22,C.paper)
  for(let i=0;i<3;i++)button(a,ui,i,381+i*259,603,234,53,'solid')
  a.text(s.endings.length===2?'两个结局都已收录。':'继续历险，在天穹拾起照片可以重选结局。',640,667,18,C.grey)
}
export function render(a,ui){
  ui.areas=[]
  if(ui.pane==='home')title(a,ui)
  else if(ui.pane==='') {
    renderScene(a,ui.game,ui.t,ui)
    resultScreen(a,ui)
  }
  else if(['intro','ending'].includes(ui.pane))story(a,ui)
  else if(ui.pane==='end')epilogue(a,ui)
  else {
    base(a,ui)
    if(ui.pane==='settings')settings(a,ui)
    if(ui.pane==='book')book(a,ui)
    if(ui.pane==='album')album(a,ui,button,corner)
    if(ui.pane==='guide')guide(a,ui)
    if(ui.pane==='map')mapScreen(a,ui)
    if(ui.pane==='pause')pause(a,ui)
    if(ui.pane==='reset'){
      a.sheet(217,162,846,401)
      a.brush('重新启程',640,251,54)
      a.rhythm(640,312,264)
      a.text('新旅程会替换本机的故事进度、回执与再战纪录。',640,371,23)
      dual(a,ui,474)
    }
  }
  if(ui.toastTime>0){
    a.save();a.alpha(ui.toastTime*3)
    a.rect(331,21,618,51,6,'#041c2df8',C.gold)
    a.text(ui.toastText,640,46,20,C.paper);a.restore()
  }
}
