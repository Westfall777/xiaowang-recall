import { W,H,TITLE } from './core.js'
import { Paint,C,drawStar } from './paint.js'
import { cast,strips } from './cast.js'
import { rooms } from './world.js'
import { motes } from './scenery.js'

// Each film strip keeps the same location, even when found in reverse order.
const portraits=[
  [0,'stamp',1,0,'说好数到三','跳到码头最高的第三层屋檐。'],
  [2,'garden',0,3,'看镜头，汪','过了第一道缺口，跳上竹林里的高台。'],
  [3,'roofs',1,1,'举头望小王','走到长街的末端，登上最后一段红瓦。'],
  [4,'royal',0,2,'谁叼走了三脚架','沿着宫墙往上走，找中央最高的一块瓦。'],
  [1,'gallery',1,1,'美颜已关闭','进巷子后，先往左边的高处跳。'],
  [5,'tidal',0,3,'语音转文字失败','跟着浮台到暗渠中央，爬上最高处。'],
  [6,'clock',1,2,'永远的两点整','一直向上，往左折回，从最后一只飞鼓处再跳。'],
  [7,'tower',1,0,'只剩最后一张','在通往天穹的路上，跳到第二只飞鼓前的高台。'],
  [-1,'roofs',0,3,'下次一个也不许少','找齐八张底片，完成任一结局，就能冲洗全家福。']
]
const sites=portraits.map((_,i)=>Object.values(rooms).find(r=>r.photo?.[0]===i))
export const unlocked=(s,n)=>n===8?s?.film.length===8&&!!s?.endings.length:!!s?.film.includes(n)
export const initialPose=i=>portraits[i][3]
const tag=i=>i===8?'全家福':String(i+1).padStart(2,'0')
const faces=['紫光瞪眼','灵魂出窍','一脸无辜','茄子']
function actor(a,id,pose,x,y,h,flip=false,rot=0){
  const d=cast[id]
  a.save();a.shadow(0,6,14,'#0c0d22b0')
  a.sprite(d.art,d.row*4+pose,x,y,h,{flip,rot})
  a.restore()
}
function group(a,mood){
  // A staggered ensemble portrait keeps faces above the row in front.
  actor(a,1,0,418,365,274,true)
  actor(a,7,0,652,298,250)
  actor(a,6,0,889,356,263)
  actor(a,0,0,208,460,319,true,-.04)
  actor(a,5,0,1084,433,299,false,-.06)
  actor(a,4,0,168,662,299,true,.05)
  actor(a,3,0,994,646,294,false,.07)
  actor(a,2,0,380,619,267,true,.04)
  a.save();a.shadow(0,3,19)
  a.sprite('moods',mood,648,643,402,{rot:-.045})
  a.restore()
}
function together(a,n,mood){
  const [id,,pose]=portraits[n]
  const right=n%2===1
  const x=right?377:901
  a.glow(x,297,362,cast[id].color,.36)
  actor(a,id,pose,x,638,[508,529,540,548,523,488,530,515][n],right,right?.035:-.035)
  a.save();a.shadow(0,4,12)
  a.sprite('moods',mood,right?864:425,642,565,{flip:right,rot:right?.10:-.065})
  a.restore()
  for(const [x,y,s] of [[142,139,14],[1132,332,12],[672,125,9],[734,202,13],[112,399,11]]) {
    drawStar(a,x,y,s,'#ffffbc')
    a.glow(x,y,s*2.8,'#ffdd83',.52)
  }
}
export function postcard(a,n,mood) {
  const [,background,,,caption]=portraits[n],c=a.c
  a.save()
  a.box(0,0,W,H,'#f8e8ca')
  a.rect(14,14,W-28,H-28,3,null,'#9949297d',1.8)
  a.save()
  c.beginPath();c.rect(31,31,1218,553);c.clip()
  a.full(background,31,-15,1218,685)
  a.fade(25,24,1230,568,[[0,'#110e2461'],[.4,'#08101c18'],[1,'#35212096']])
  motes(a,29+n,'#fff3b1')
  if(n===8)group(a,mood)
  else together(a,n,mood)
  a.fade(30,30,1220,555,[[0,'#f1bd7a06'],[.7,'#ffbe6a08'],[1,'#3c142c39']])
  a.restore()
  a.rect(31,31,1218,553,0,null,'#492432',3)
  const ink='#652a20'
  a.brush(caption,70,641,55,ink,'left')
  a.text(TITLE,1001,646,24,'#793728','right')
  a.save();c.translate(1139,632);c.rotate(-.105)
  a.rect(-83,-34,166,68,5,null,'#a93d30',3)
  a.rect(-78,-29,156,58,3,null,'#bd4831',1.4)
  a.brush(n===8?'全员到齐':'夜邮 '+tag(n),0,0,36,'#ab3121')
  a.restore()
  a.restore()
}

// Local save is an explicit player action. Only the postcard is rendered, never
// the OS screen, original reference photos, play time, or any profile data.
export async function downloadPhoto(art,n,mood) {
  const canvas=document.createElement('canvas')
  canvas.width=1920;canvas.height=1080
  const p=new Paint(canvas.getContext('2d',{alpha:false}),art)
  p.c.scale(1.5,1.5)
  postcard(p,n,mood)
  const png=await new Promise(done=>canvas.toBlob(done,'image/png'))
  if(!png)throw Error('The browser could not encode the postcard')
  const url=URL.createObjectURL(png)
  const link=document.createElement('a')
  link.href=url
  link.download='小王历险记-'+tag(n)+'-'+faces[mood]+'.png'
  document.body.append(link);link.click();link.remove()
  setTimeout(()=>URL.revokeObjectURL(url),25000)
}
export function album(a,ui,button,corner){
  const n=ui.shot,s=ui.progress,open=unlocked(s,n),[id,,,,title,hint]=portraits[n]
  const c=a.c
  a.sheet(43,87,1194,565)
  a.brush('合照底片',640,46,51,C.paper)
  corner(a,ui)
  a.text('已找到  '+(s?.film.length||0)+' / 8',1205,46,20,C.gold,'right')
  for(let i=0;i<=8;i++){
    const x=i===8?947:134+i*98,w=i===8?134:82,active=i===n,show=unlocked(s,i)
    a.rect(x-w/2,111,w,45,4,active?'#31585b':'#0f303b',active?C.gold:'#396068',active?2.4:1)
    a.text(tag(i),x,134,20,show?C.gold:'#91a4a8')
    if(show)a.diamond(x-w/2+10,135,3.5,C.gold)
    ui.area(x-w/2-4,104,w+8,59,()=>ui.selectPhoto(i))
  }
  a.text('‹',1115,131,48,C.gold)
  a.text('›',1182,131,48,C.gold)
  ui.area(1078,103,70,60,()=>ui.selectPhoto(n-1))
  ui.area(1148,103,70,60,()=>ui.selectPhoto(n+1))
  if(open){
    a.save()
    c.translate(77,185);c.scale(.603,.603)
    postcard(a,n,ui.mood)
    a.restore()
    ui.area(77,185,772,434,()=>ui.choose(0))
  }else{
    a.rect(77,185,772,434,4,'#0d2634','#486069',1.5)
    a.glow(463,365,207,'#bbb1ff',.16)
    a.sprite('props',8,463,434,161,{rot:-.1,alpha:.8})
    a.brush(n===8?'还差几位':'底片未找到',463,497,41,C.paper)
    a.text(n===8?'集齐底片，走到故事最后':sites[n].name,463,554,23,C.gold)
  }
  a.brush(open?title:'寻找线索',1035,225,38,C.paper,'center',325)
  a.text(id===-1?'夜邮城   ·   全家福':sites[n].name+'   ·   '+cast[id].name,1035,274,20,C.gold)
  a.rhythm(1035,311,217)
  a.wrap(open?(n===8?'小陈又按了一次快门。这一次，小王终于可以自己选表情了。':strips[n]):hint,884,350,300,20,33,C.paper,'left')
  if(open)a.text('小王  ·  '+faces[ui.mood],1035,461,18,C.teal)
  for(let i=0;i<ui.menu.length;i++)button(a,ui,i,1035,516+i*65,286,51,'solid')
  if(!ui.input.touchMode)a.text('← →  翻看底片       ↑ ↓  选择操作       '+ui.keys.jump+'  确认       '+ui.keys.pause+'  返回',640,685,18,C.paper)
}
