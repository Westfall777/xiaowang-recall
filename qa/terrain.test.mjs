import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,fresh,restore} from '../src/game.js'
import {readPad,H} from '../src/core.js'
import {rooms} from '../src/world.js'
import {tape} from './runner.mjs'

const solo=id=>{
  const g=new Game({...fresh(),at:id,wins:id==='pier'?[]:[0]})
  g.foes=[]
  return g
}
const wait=(g,t)=>tape(g,()=>({}),t)

test('old checkpoints are reprojected onto the real surface at either entrance',()=>{
  for(const r of Object.values(rooms))for(const x of r.lanterns){
    const old={...fresh(),at:r.id,seen:[r.id],point:[x,589]}
    const g=new Game(restore(old))
    g.step()
    assert.ok(g.p.floor,r.id+'/'+x)
    assert.deepEqual(g.save.point,[x,g.p.y])
    assert.equal(g.prompt.type,'rest')
    g.die();g.retry()
    assert.ok(g.p.floor)
    assert.deepEqual([g.p.x,g.p.y],g.save.point)
  }
})
test('the new shortcut arrives on the low bridge in both directions',()=>{
  for(const [id,from] of [['tide','fans'],['fans','tide']]){
    const g=new Game({...fresh(),at:from,seen:[id,from],wins:[0]})
    const gate=g.room.doors[0]
    Object.assign(g.p,{x:gate[0],y:gate[1],floor:g.platforms.find(f=>f.y===gate[1])})
    g.step(readPad({talk:true},{}))
    assert.equal(g.room.id,id)
    assert.ok(g.p.floor?.hard)
    assert.equal(g.p.y,g.room.doors[0][1])
    assert.equal(g.stats.falls,0)
  }
})
test('amber lifts rise with a rider, wait through a jump and return after dismounting',()=>{
  const visited=[]
  for(const r of Object.values(rooms))for(const [x,y,,rise] of r.lifts||[]){
    const g=solo(r.id),p=g.p,f=g.platforms.find(f=>f.lift&&f.x===x)
    wait(g,1.3)
    assert.equal(f.y,y)
    Object.assign(p,{x:x+f.w/2,y,floor:f})
    wait(g,1.2)
    assert.equal(f.y,y-rise)
    assert.equal(p.y,f.y)
    assert.equal(p.floor,f)
    const landed=tape(g,(_,n)=>({jump:n<2}),1,(_,n)=>n>3&&p.floor===f)
    assert.ok(landed.frames<60)
    assert.equal(f.y,y-rise)
    g.step(readPad({jump:true,down:true},{}))
    wait(g,2.3)
    assert.equal(f.y,y)
    assert.notEqual(p.lastSafe[1],y-rise)
    visited.push(r.id)
  }
  assert.deepEqual(visited,['bamboo','fans','wall','sky'])
})
test('dash cannot tunnel through the side of a solid terrace',()=>{
  const g=solo('pier'),p=g.p
  Object.assign(p,{x:875,y:589,floor:g.platforms[0]})
  tape(g,(_,n)=>({right:true,dash:n===0}),.16)
  assert.equal(p.x,g.platforms[1].x-11)
  assert.ok(!p.floor)
  wait(g,.9)
  assert.equal(g.stats.falls,1)
})
test('standing look pans both ways but a short hop keeps its horizon',()=>{
  const g=solo('wall'),p=g.p
  const f=g.platforms.find(f=>f.baseY===735)
  Object.assign(p,{x:f.x+72,y:f.y,floor:f})
  wait(g,1)
  const neutral=g.cam.y
  tape(g,()=>({up:true}),1)
  assert.ok(g.cam.y<neutral-130)
  wait(g,1)
  tape(g,()=>({down:true}),1)
  assert.ok(g.cam.y>neutral+130&&g.cam.y<=g.room.height-H)
  wait(g,1)
  let excursion=0
  tape(g,(_,n)=>({jump:n<2}),.5,()=>false,()=>{excursion=Math.max(excursion,Math.abs(g.cam.y-neutral))})
  assert.ok(excursion<25,String(excursion))
})

// The campaign replay deliberately takes the photo route. These independent
// button runs use the lower terraces without enemies or photo pickups.
const low={
  pier:[[740,589],[1220,492],[1670,388],[1930,480],[2300,589]],
  bamboo:[[537,770],[851,602],[1174,797],[1336,649],[1897,645],[2190,501],[2540,410],[2800,589]],
  fans:[[535,589],[780,735],[1080,900],[1206,665],[1515,529],[1850,634],[2175,765],[2472,640],[2860,498],[3100,764]],
  wall:[[557,924],[903,735],[1300,920],[1620,717],[1970,812],[2410,749],[2595,539],[2865,412],[3200,430]],
  lens:[[720,589],[1000,466],[1380,615],[1770,557],[2120,446],[2450,631],[2740,608]],
  tide:[[430,965],[780,811],[1080,647],[1430,472],[1620,590],[2170,544],[2505,690],[2795,464],[3090,589]],
  sky:[[548,954],[916,797],[1240,612],[1552,438],[1850,642],[2175,474],[2570,617],[2920,452],[3260,339],[3515,449]]
}

function reach(g,x,y){
  const p=g.p,f=g.platforms.find(f=>f.baseX<=x&&f.baseX+f.w>=x&&f.baseY===y)
  assert.ok(f,'no landing at '+[x,y])
  const result=tape(g,()=>{
    const del=x+f.x-f.baseX-p.x,dx=Math.abs(del),dy=p.y-f.y
    const a={left:del< -13,right:del>13}
    if(p.floor&&p.floor!==f){
      if(dy<0&&!p.floor.hard&&p.x>f.x+19&&p.x<f.x+f.w-19&&dx<80)return {jump:true,down:true}
      const edge=del>0?p.floor.x+p.floor.w-p.x:p.x-p.floor.x
      const spike=g.room.thorns.some(([x,y,w])=>y===p.y&&Math.abs(del>0?p.x-x:p.x-(x+w))<79)
      a.jump=spike||dx<(g.has(0)?350:302)-Math.max(0,dy)*.27||edge<40
    }else if(!p.floor){
      a.jump=p.vy< -96||g.has(0)&&p.jumps<2&&p.vy>10&&(dx>128||dy> -18)
      if(p.vy> -60&&(p.jumps>1||!g.has(0))&&dx>144&&dy<=4&&!p.spentDash)a.dash=true
    }
    return a
  },5,()=>g.stats.falls>0||p.floor===f&&Math.abs(x+f.x-f.baseX-p.x)<55)
  assert.ok(result.frames<300&&!g.stats.falls,JSON.stringify({want:[x,y],pos:[p.x,p.y],falls:g.stats.falls}))
  if(f.lift)wait(g,1.2)
  else wait(g,.14)
}

for(const [id,steps] of Object.entries(low))for(const back of [false,true]){
  test(id+' optional terraces are connected '+(back?'backward':'forward'),()=>{
    const g=solo(id),r=g.room
    if(back){g.enter(id,'right');g.foes=[]}
    g.save.film=[0,1,2,3,4,5,6,7]
    for(const [x,y] of back?steps.slice().reverse():steps)reach(g,x,y)
    reach(g,back?145:r.width-110,back?r.floor:r.exitY||r.floor)
  })
}
