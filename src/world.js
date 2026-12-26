import { FLOOR as Y, W, H } from './core.js'
import { cast } from './cast.js'

// Platform layout is in world pixels. Floor spans absorb landings from above.
// Floating roofs support down+jump. Moving roofs use their own origin and excursion.
const street = (name, art, width, blocks, roofs, extra = {}) => ({
  name, art, width, height:H, floor:Y, boss:-1, blocks, roofs, foes:[], thorns:[],
  bells:[], chests:[], lanterns:[], hints:[], doors:[], letters:[], ...extra
})
function ring(id, art, left, right, roofs = []) {
  return street(cast[id].room,art,W,[[0,W]],roofs,{boss:id,left,right})
}
export const rooms = {
  pier:street('雾灯渡','post',2820, [[0,920],[1070,580],[1860,960]],
    [[585,463,211],[1115,480,188],[1375,362,190],[1620,244,162],[2100,467,184]], {
      right:'east', lanterns:[262,2500], chests:[[582,Y],[1440,Y],[2220,467]],
      foes:[[0,760,Y],[0,1320,Y],[1,1960,440],[0,2270,Y]],
      photo:[0,1700,196],
      letters:[[465,Y,'夜班守则','看见一张脸从信封里钻出来，请保持镇定。脸的主人正在往这边赶。']],
      hints:[[0,545,'{left} {right} 走动    {jump} 跳跃    {hit} 挥笔'],
        [545,1040,'按住 {jump} 跳得更高    轻点 {hit} 打散印泥'],
        [1040,1620,'踩着屋檐向上跳，拾取发光的底片'],
        [1620,2110,'空中按 {dash} 冲过缺口    {up} + {hit} 上挑'],
        [2110,2430,'击中敌人积墨    {cast} 瞪眼    长按 {heal} 回血'],
        [2430,2820,'靠近邮筒按 {talk} 休息    向右走到东街驿']]
    }),
  east:ring(0,'stamp','pier','court'),
  court:street('归信庭','court',W,[[0,W]], [[477,368,326]], {
    left:'east', lanterns:[642],
    doors:[[212,Y,'bamboo','青竹犬市'],[1068,Y,'lens','紫藤暗巷'],[640,368,'sky','千印天穹','seals']],
    hints:[[0,W,'按 {talk} 穿过门楼    {map} 查看夜邮城与传送点']]
  }),
  bamboo:street('青竹犬市','garden',3220,[[0,735],[1130,543],[2260,960]],
    [[441,415,162],[786,393,180],[1150,280,140],[1400,446,172],[1800,455,180,92,0,3.2],
     [2110,336,184],[2470,433,230],[2740,318,188]],{
      left:'court',right:'dog',lanterns:[225,2950],chests:[[1270,Y],[2600,433]], photo:[1,1220,233],
      foes:[[0,524,Y],[1,1270,402],[0,1477,Y],[1,2170,252],[2,2610,Y],[0,2810,Y]],
      thorns:[[2350,Y,164]], letters:[[2710,Y,'告示','此处恶犬出没。它通常先加好友，再弹语音。']],
      hints:[[0,1000,'{jump} 起跳，快到最高处时再按一次 {jump}'],
        [1380,2250,'等屋檐飘过来，或在二段跳后接一次冲刺']]
    }),
  dog:ring(2,'garden','bamboo','fans'),
  fans:street('折扇长街','roofs',3540,[[0,645],[1360,550],[2650,890]],
    [[740,496,152],[1035,377,161],[1330,286,144],[1680,400,210],[2085,505,178,0,76,3.7],
     [2385,398,175,0,60,3.7],[2760,415,200],[3105,294,195]],{
      left:'dog',right:'tang',lanterns:[195,3280],chests:[[1120,377],[1840,Y],[2850,415]],
      foes:[[0,535,Y],[1,1180,282],[2,1760,400],[1,2550,280],[0,2850,Y],[2,3110,Y]],
      photo:[2,3200,244], thorns:[[1480,Y,185]], bells:[[940,448],[2265,402]],
      doors:[[1788,Y,'tide','潮汐暗渠','seen'],[1403,286,'drums','鼓楼戏台','side']],
      hints:[[0,1150,'飞鼓上方按 {down} + {hit} 弹起，还能再次冲刺'],
        [1150,1600,'屋脊上的紫门通向镜中支线    主路继续向右']]
    }),
  tang:ring(3,'roofs','fans','wall', [[110,436,186],[985,436,186]]),
  wall:street('宫墙叠影','garden',3620,[[0,595],[975,504],[2160,426],[3020,600]],
    [[524,438,148],[816,312,175],[1125,423,215],[1518,368,142],[1800,241,175],
     [2120,416,171],[2512,433,182],[2788,336,163,95,0,3.5],[3110,430,170]],{
      left:'tang',right:'king',lanterns:[185,3395],photo:[3,1888,199],
      foes:[[2,459,Y],[1,950,210],[0,1300,Y],[2,1580,368],[1,1990,306],[0,2330,Y],[1,2880,188],[0,3180,Y]],
      chests:[[872,312],[1210,Y],[2478,Y]], thorns:[[1090,Y,111],[2320,Y,145]],
      bells:[[1915,486],[2727,467]],
      letters:[[3225,Y,'金铃口令','正面见盾，背面见肚。金铃一响，它就收不住脚。']],
      hints:[[0,710,'挥笔打回金色信封    冲刺时可以穿过敌人']]
    }),
  king:ring(4,'royal','wall','court'),
  lens:street('紫藤暗巷','gallery',3020,[[0,850],[1275,354],[2080,940]],
    [[309,436,171],[574,277,156],[908,378,194],[1280,448,194],[1680,348,185,85,0,3.1],
     [2040,225,164],[2320,397,225],[2670,450,162]],{
      left:'court',right:'chen',lanterns:[167,2830],photo:[4,650,230],
      foes:[[2,665,Y],[1,1030,224],[0,1518,Y],[1,1970,337],[2,2430,397],[0,2625,Y]],
      chests:[[403,436],[1370,Y],[2130,225]],thorns:[[2180,Y,240]], bells:[[1864,461]],
      letters:[[2570,Y,'冲洗须知','本店只冲底片，不冲会员。闭眼照概不重拍。']],
      hints:[[0,985,'空中再跳一次，能上高台    快落地时也能冲刺']]
    }),
  chen:ring(1,'gallery','lens','tide'),
  tide:street('潮汐暗渠','tidal',3530,[[0,566],[1280,670],[2725,805]],
    [[700,481,168,0,60,3.4],[975,375,174,105,0,3.3],[1350,404,150],[1699,248,175],
     [2085,365,182,0,81,4.2],[2425,459,154,105,0,3.4],[2720,385,164],[3010,284,206]],{
      left:'chen',right:'sea',lanterns:[164,3334],photo:[5,1788,202],chests:[[429,Y],[1430,404],[3174,284]],
      doors:[[1600,Y,'fans','折扇长街','seen'],[3069,284,'kite','风筝信谷','side']],bells:[[915,473],[2289,455]],thorns:[[2806,Y,190]],
      foes:[[0,490,Y],[1,803,254],[1,1250,342],[2,1874,Y],[1,2350,280],[2,2780,385],[0,3140,Y]],
      hints:[[0,1200,'落到浮台上会一起移动    {down} + {jump} 穿过薄屋檐'],
        [2790,3240,'屋脊上的紫门通向镜中支线    主路继续向右']]
    }),
  sea:ring(5,'tidal','tide','climb',[[185,424,194],[907,424,194]]),
  // The clock shaft has its own vertical camera, lower left entrance, upper right exit.
  climb:street('逆时井','gallery',1660,[[0,1660]],
    [[461,1158,231],[891,1014,229],[1270,852,192],[845,725,225,68,0,4],
     [466,601,215],[146,430,178],[497,311,185],[833,395,212],[1210,516,450]],{
      height:1480,floor:1349,exitY:516,left:'sea',right:'owl',lanterns:[186,1480], photo:[6,585,268],
      thorns:[[685,1349,248],[1140,1349,266]], bells:[[720,1100],[1048,875],[382,527]],
      foes:[[0,590,1158],[2,1056,1014],[1,1378,668],[1,610,487],[2,947,395]],
      chests:[[1422,852],[265,430],[1298,516]], letters:[[1370,516,'校时通知','请不要在钟楼说「等我两分钟」。我们真的会等。']],
      hints:[[0,1660,'沿屋檐向上攀登    钟楼在最上层的右侧']]
    }),
  owl:ring(6,'clock','climb','court',[[280,430,155],[845,430,155]]),
  sky:street('天光印路','sky',3950,[[0,643],[1490,568],[2880,1070]],
    [[463,440,180],[850,316,151],[1135,431,197,99,0,3.1],[1480,351,175],[1828,225,176],
     [2100,436,146],[2480,336,167,0,91,3.1],[2845,459,166],[3165,332,210],[3463,449,154]],{
      left:'court',right:'sun',lanterns:[170,3745],photo:[7,1912,184],thorns:[[1580,Y,238],[3058,Y,288]],
      bells:[[761,479],[2280,455],[2660,412]],chests:[[988,316],[1950,Y],[3280,332]],
      foes:[[0,525,Y],[1,910,161],[2,1555,351],[0,1999,Y],[1,2412,255],[2,2950,Y],[0,3270,332],[1,3550,274]],
      letters:[[3619,Y,'最后一份','这张不能再印了。我怕往后再想凑齐所有人，只剩下它。']],
      hints:[[0,640,'七张回执都在。前面就是万印之主。']]
    }),
  sun:ring(7,'tower','sky','court', [[125,430,176],[978,430,176]]),
  // Both entrances lead to the same optional route. No receipt depends on it.
  drums:street('鼓楼戏台','drums',2440,[[0,2440]],
    [[516,449,213],[1093,343,246],[1710,449,213]],{
      side:true,left:'fans',right:'mirror',lanterns:[228,2212],
      bells:[[622,399],[1216,293],[1816,399]],
      letters:[[906,Y,'第三声','鼓响一声，镜中人睁眼。鼓响两声，镜中人起身。第三声，镜中人问我借了五块钱。']],
      hints:[[0,2440,'跳到鼓面上方，按 {down} + {hit} 敲响三面鼓']]
    }),
  mirror:street('照影台','mirror',W,[[0,W]],[[110,413,177],[993,413,177]],{
    side:true,left:'drums',right:'kite'
  }),
  kite:street('风筝信谷','kite',2540,[[0,2540]],
    [[879,397,169],[1492,397,169]],{
      side:true,left:'mirror',right:'tide',lanterns:[214,2326],senders:[604,1268,1932],
      letters:[[1600,Y,'退件通知','这三封信都写给了「我自己」。我们敲过每一扇门，大家都说是他的。']],
      hints:[[0,2540,'面对飞来的金信按 {hit}    把三封信送回原处']]
    })
}

for (const [id,r] of Object.entries(rooms)) r.id = id
export const mapLines = [
  ['pier','east','court','sky','sun'],
  ['bamboo','dog','fans','tang','wall','king'],
  ['lens','chen','tide','sea','climb','owl'],
  ['drums','mirror','kite']
]
export const route = mapLines.flat()
export const storyRoute = mapLines.slice(0,3).flat()
// Keep the keyboard cursor and the drawn map in the same coordinate system.
export const mapPoints = [
  [[336,470],[489,470],[641,470],[795,470],[958,470]],
  [[548,370],[388,370],[228,370],[228,194],[388,194],[548,194]],
  [[734,370],[894,370],[1053,370],[1053,194],[894,194],[734,194]],
  [[422,282],[641,282],[860,282]]
]
const points=mapPoints.flat()
export function mapNeighbor(index,dx,dy){
  const [x,y]=points[index]
  let best=index,min=Infinity
  // Respect the visual rows even where the route doubles back.
  for(let i=0;i<points.length;i++){
    const [u,v]=points[i]
    if(dy?dy*(v-y)<=0:v!==y||dx*(u-x)<=0)continue
    const cost=dy?Math.abs(v-y)*W+Math.abs(u-x):Math.abs(u-x)
    if(cost<min){min=cost;best=i}
  }
  return best
}
export function layout(room) {
  const out = room.blocks.map(([x,w]) => ({x,w,y:room.floor,baseX:x,baseY:room.floor,hard:true}))
  for (const [x,y,w,dx=0,dy=0,period=1] of room.roofs)
    out.push({ x,y,baseX:x,baseY:y,w,dx,dy,period,hard:false })
  return out
}
export const sealed = (save, gate) => gate[4]==='seals' ? count(save)<7 :
  gate[4]==='seen' && !save.seen.includes(gate[2])
export const count = save => save.wins.filter(id => id<7).length
export const hpCap = save => 5 + Math.floor(save.film.length/2) + Number(save.wins.includes(4)) + (save.gentle?3:0)
export const roomFor = i => Object.values(rooms).find(r => r.boss===i)
export const marked = mask => (mask&1)+((mask>>1)&1)+((mask>>2)&1)
export const mirrorReady = s => s.stamps.drums===7 && s.stamps.kite===7
export const sideDone = (s,id) => id==='mirror'?s.stamps.mirror:s.stamps[id]===7
// Return the first unclaimed receipt on BOTH branches, even after a shortcut.
export function targets(s){
  if(!s.wins.includes(0))return ['east']
  const next=mapLines.slice(1,3).map(row=>row.find(id=>rooms[id].boss>=0&&!s.wins.includes(rooms[id].boss))).filter(Boolean)
  return next.length?next:s.wins.includes(7)?[]:['sun']
}
export function objective(s) {
  const next=targets(s)
  if(!next.length)return s.endings.length===2?'双结局已收齐':'在天穹重选照片的去向'
  if(next[0]==='sun')return '回归信庭，登上天门'
  return '主线 · '+next.map(id=>rooms[id].name).join('  /  ')
}
export function goal(save, r) {
  if(r.side){
    const m=save.stamps
    if(m.mirror)return '镜中合照已收入底片册'
    if(mirrorReady(save))return r.id==='mirror'?'站到镜前，唤醒镜中人':(r.id==='drums'?'向右':'向左')+' · 回到照影台'
    if(r.id==='drums'&&m.drums===7)return '向右穿过照影台，去风筝信谷'
    if(r.id==='kite'&&m.kite===7)return '向左穿过照影台，去鼓楼戏台'
    return '左侧鼓声 '+marked(m.drums)+'/3    右侧金信 '+marked(m.kite)+'/3'
  }
  if(r.boss>=0 && !save.wins.includes(r.boss)) return '取回回执 · '+cast[r.boss].name
  if(r.id==='sun' && save.wins.includes(7)) return '看看最后一张照片'
  if(r.id==='sky') return '找到万印之主'
  const next=targets(save)
  if(r.id==='court') {
    if(count(save)===7) return '二段跳上高台 · 开启天门'
    if(next.length===2)return '左门 · 青竹犬市      右门 · 紫藤暗巷'
    return (mapLines[1].includes(next[0])?'左门':'右门')+' · 前往'+rooms[next[0]].name
  }
  for(const row of mapLines.slice(1,3)){
    if(!row.includes(r.id))continue
    const dest=next.find(id=>row.includes(id))
    if(!dest)return '本路回执已齐 · '+objective(save)
    if(row.indexOf(dest)<row.indexOf(r.id))return '向左返回'+rooms[dest].name+' · 补回执'
    if(r.id==='climb')return '登上钟楼'
    return '向右前往'+rooms[dest].name+' · '+cast[rooms[dest].boss].name
  }
  if(save.wins.includes(0))return objective(save)
  return '前往'+rooms[r.right].name
}
