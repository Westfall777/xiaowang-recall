import { FLOOR as Y, W, H } from './core.js'
import { cast } from './cast.js'

// Solid terraces use [left, width, optional top]. The room floor is the left entrance.
// Floating roofs support down+jump. Moving roofs use their own origin and excursion.
const street = (name, art, width, blocks, roofs, extra = {}) => ({
  name, art, width, height:H, floor:Y, boss:-1, blocks, roofs, foes:[], thorns:[],
  bells:[], chests:[], lanterns:[], hints:[], doors:[], letters:[], ...extra
})
function ring(id, art, left, right, roofs = []) {
  return street(cast[id].room,art,W,[[0,W]],roofs,{boss:id,left,right})
}
export const rooms = {
  // The first crossing teaches the short way across the wharf and the high photo route.
  pier:street('雾灯渡','post',2820, [[0,900],[1015,382,492],[1515,305,388],[1960,860]],
    [[585,463,211],[843,348,186],[1092,241,192],[1352,196,196],[1828,480,214],[2094,366,204]], {
      right:'east', lanterns:[262,2500], chests:[[582,Y],[1205,492],[2210,366]],
      foes:[[0,758,Y],[0,1250,492],[1,1740,234],[0,2256,Y]],
      photo:[0,1450,150],
      letters:[[465,Y,'夜班守则','看见一张脸从信封里钻出来，请保持镇定。脸的主人正在往这边赶。']],
      hints:[[0,545,'{left} {right} 走动    {jump} 跳跃    {hit} 挥笔'],
        [545,1030,'按住 {jump} 跳高    走屋顶找底片，走石阶过河'],
        [1030,1560,'起跳后按 {dash} 冲过缺口    屋檐上按 {down} + {jump} 下落'],
        [1560,2110,'空中按 {dash} 冲过缺口    {up} + {hit} 上挑'],
        [2110,2430,'击中敌人积墨    {cast} 瞪眼    长按 {heal} 回血'],
        [2430,2820,'靠近邮筒按 {talk} 休息    向右走到东街驿']]
    }),
  east:ring(0,'stamp','pier','court'),
  court:street('归信庭','court',W,[[0,W]], [[477,368,326]], {
    left:'east', lanterns:[642],
    doors:[[212,Y,'bamboo','青竹犬市'],[1068,Y,'lens','紫藤暗巷'],[640,368,'sky','千印天穹','seals']],
    hints:[[0,W,'按 {talk} 穿过门楼    {map} 查看夜邮城与传送点']]
  }),
  bamboo:street('青竹犬市','garden',3220,[[0,735],[1050,520,797],[1930,439,884],[2630,590,Y]],
    [[441,770,190],[759,602,197],[1125,434,190],[1400,529,206],[1800,645,196,92,0,3.2],
     [2110,501,191],[2445,410,213],[2740,318,188],[1286,649,190]],{
      height:1088,floor:957,exitY:Y,lifts:[[2309,709,178,142]],
      left:'court',right:'dog',lanterns:[225,2950],chests:[[1270,797],[2540,410]],photo:[1,1220,388],
      foes:[[0,524,957],[1,1270,580],[0,1410,797],[1,2170,370],[2,2150,884],[0,2800,Y]],
      thorns:[[1950,884,120]],letters:[[2670,Y,'告示','此处恶犬出没。它通常先加好友，再弹语音。']],
      hints:[[0,1000,'{jump} 起跳，快到最高处时再按一次 {jump}'],
        [1000,1680,'竹梢藏着底片    在地面按住 {up} 或 {down} 看路'],
        [1680,2490,'青光标出浮台的路线    站上金色台面会自动升起']]
    }),
  dog:ring(2,'garden','bamboo','fans'),
  // A high gallery crosses a sunken inter-district passage. Both ways reach the lifts.
  fans:street('折扇长街','roofs',3540,[[0,645],[952,239,900],[1320,625,978],[2675,865,764]],
    [[740,496,176],[1035,377,183],[1330,286,156],[1640,451,210],
     [2085,765,195,0,76,3.7],[2385,640,192,0,60,3.7],[2760,498,213],[3105,355,195],
     [688,735,180],[1445,529,170],[1770,634,210],[1688,758,196]],{
      height:1109,exitY:764,lifts:[[1110,665,192,163]],
      left:'dog',right:'tang',lanterns:[195,3280],chests:[[1130,377],[1840,978],[2850,498]],
      foes:[[0,505,Y],[1,1180,282],[2,1760,451],[1,2550,480],[0,2820,764],[2,3110,764]],
      photo:[2,3200,309],thorns:[[1440,978,138]],bells:[[945,582],[2290,862]],
      doors:[[1788,978,'tide','潮汐暗渠','seen'],[1403,286,'drums','鼓楼戏台','side']],
      hints:[[0,1150,'飞鼓上方按 {down} + {hit} 弹起，还能再次冲刺'],
        [1150,1940,'紫门在上层，暗渠在谷底    向右去找唐狗']]
    }),
  tang:ring(3,'roofs','fans','wall', [[110,436,186],[985,436,186]]),
  // A switchback leads to the parapet. The lower line trades the photo for a shorter crossing.
  wall:street('宫墙叠影','garden',3620,[[0,595],[975,504,920],[2160,426,749],[3020,600,Y]],
    [[465,924,211],[785,735,203],[1110,568,203],[796,404,199],[1100,244,204],[1490,307,193],[1800,215,184],
     [2120,421,190],[2512,539,190],[2788,412,179,95,0,3.5],[3110,430,185],
     [1540,717,191],[1784,537,191]],{
      height:1220,floor:1089,exitY:Y,lifts:[[1870,812,196,152]],
      left:'tang',right:'king',lanterns:[185,3395],photo:[3,1888,169],
      foes:[[2,459,1089],[1,950,582],[0,1330,920],[2,1580,307],[1,2010,396],[0,2330,749],[1,2880,267],[0,3180,Y]],
      chests:[[872,404],[1210,920],[2478,749]],thorns:[[1090,920,111],[2190,749,107]],
      bells:[[1620,522],[2727,610]],
      letters:[[3225,Y,'金铃口令','正面见盾，背面见肚。金铃一响，它就收不住脚。']],
      hints:[[0,710,'挥笔打回金色信封    冲刺时可以穿过敌人'],
        [710,1390,'向左折回再往上，能到达宫墙顶层']]
    }),
  king:ring(4,'royal','wall','court'),
  lens:street('紫藤暗巷','gallery',3020,[[0,850],[1275,354,832],[2080,481,948],[2720,300,768]],
    [[309,436,177],[574,277,176],[908,466,197],[1280,615,194],[1680,557,197,85,0,3.1],
     [2040,446,193],[2320,631,211],[2635,608,181],[2270,276,175],[2470,786,181],[1840,752,171]],{
      height:1079,exitY:768,
      left:'court',right:'chen',lanterns:[167,2830],photo:[4,650,230],
      foes:[[2,665,Y],[1,1030,322],[0,1455,832],[1,1970,337],[2,2430,631],[0,2390,948]],
      chests:[[403,436],[1370,832],[2355,276]],thorns:[[2110,948,137]],bells:[[1730,823]],
      letters:[[2290,948,'冲洗须知','本店只冲底片，不冲会员。闭眼照概不重拍。']],
      hints:[[0,985,'空中再跳一次，能上高台    快落地时也能冲刺'],
        [1250,2130,'往上找补给，往右下方去底片暗房']]
    }),
  chen:ring(1,'gallery','lens','tide'),
  tide:street('潮汐暗渠','tidal',3530,[[0,566],[1280,670,812],[2725,805,Y]],
    [[700,811,198,0,60,3.4],[975,647,188,105,0,3.3],[1350,472,170],[1699,302,175],
     [2085,544,182,0,81,4.2],[2425,690,184,105,0,3.4],[2720,464,176],[3010,284,206],
     [1540,590,194],[846,960,194],[2610,821,112]],{
      height:1096,floor:965,exitY:Y,
      left:'chen',right:'sea',lanterns:[164,3334],photo:[5,1788,256],chests:[[429,965],[1430,472],[3174,284]],
      doors:[[1600,812,'fans','折扇长街','seen'],[3069,284,'kite','风筝信谷','side']],bells:[[915,776],[2289,803]],thorns:[[2806,Y,156]],
      foes:[[0,416,965],[1,803,590],[1,1250,384],[2,1874,812],[1,2350,404],[2,2780,464],[0,3140,Y]],
      hints:[[0,1200,'落到浮台上会一起移动    {down} + {jump} 穿过薄屋檐'],
        [1260,1940,'上层找底片    下层可抄近路去折扇长街'],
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
  sky:street('天光印路','sky',3950,[[0,643],[1490,568,836],[2280,360,1000],[2880,1070,Y]],
    [[463,954,189],[850,797,183],[1135,612,210,99,0,3.1],[1480,438,190],[1828,262,193],
     [2100,474,177],[2480,617,185,0,91,3.1],[2845,452,188],[3165,339,210],[3463,449,169],
     [1754,642,200],[2522,812,174]],{
      height:1261,floor:1130,exitY:Y,lifts:[[1176,921,191,189]],
      left:'court',right:'sun',lanterns:[170,3745],photo:[7,1912,216],thorns:[[1580,836,167],[3058,Y,288]],
      bells:[[761,1005],[2280,777],[2680,531]],chests:[[988,797],[1950,836],[3280,339]],
      foes:[[0,495,1130],[1,910,605],[2,1555,438],[0,1928,836],[1,2412,388],[2,2950,Y],[0,3270,339],[1,3550,274]],
      letters:[[3619,Y,'最后一份','这张不能再印了。我怕往后再想凑齐所有人，只剩下它。']],
      hints:[[0,900,'七张回执都在。沿浮台上到最高处，前面就是万印之主。']]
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
  const out = room.blocks.map(([x,w,y=room.floor]) => ({x,w,y,baseX:x,baseY:y,hard:true}))
  for (const [x,y,w,dx=0,dy=0,period=1] of room.roofs)
    out.push({ x,y,baseX:x,baseY:y,w,dx,dy,period,hard:false })
  // Weight-operated lifts wait at the lower station, apart from the timed ferries.
  for (const [x,y,w,rise] of room.lifts||[])
    out.push({x,y,w,baseX:x,baseY:y,dx:0,dy:rise,lift:true,travel:0,hold:0,hard:false})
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
