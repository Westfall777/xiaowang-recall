import test from 'node:test'
import assert from 'node:assert/strict'
import { arena,tape } from './runner.mjs'
import { cast } from '../src/cast.js'
import { readPad } from '../src/core.js'

// Select the move, then use the normal wind-up, player input and hazard loop.
function start(id,move,x,phase=0,history=false){
  const g=arena(id),b=g.boss
  b.phase=phase
  b.seq=cast[id].moves[phase].indexOf(move)
  assert.ok(b.seq>=0)
  g.setMode('play')
  g.p.x=x
  if(history){
    b.timer=2
    tape(g,(_,frame)=>({right:frame<60}),1.5)
  }
  b.timer=0
  g.step()
  assert.equal(b.move,move)
  assert.equal(b.state,'wind')
  return g
}
function wait(g,done,decide=()=>({})){
  let prev={}
  for(let i=0;i<420&&!done();i++){
    const keys=decide()
    g.step(readPad(keys,prev))
    prev=keys
  }
  assert.ok(done(),g.boss.move+' timed out in '+g.boss.state)
}
const cleared=g=>g.boss.state==='recover'&&!g.zones.length
function play(g,decide=()=>({})){
  tape(g,decide,5,cleared)
  assert.ok(cleared(g))
  return g.stats.hits
}

test('小陈锁定旧、中、新三个残影，快门亮起后继续移动可躲开',()=>{
  const g=start(1,'negatives',100,0,true),b=g.boss
  const marks=g.zones.map(z=>[z.x+z.w/2,z.y+z.h/2])
  assert.deepEqual(marks,[b.history[0],b.history[9],b.history[18]])
  assert.ok(marks[0][0]<marks[1][0]&&marks[1][0]<marks[2][0])
  assert.ok(g.zones[0].time<g.zones[1].time&&g.zones[1].time<g.zones[2].time)
  tape(g,()=>({right:g.p.x<600}),.6)
  assert.deepEqual(g.zones.map(z=>[z.x+z.w/2,z.y+z.h/2]),marks)
  assert.ok(g.p.x>marks[2][0]+80)
  assert.equal(play(g),0)
  assert.equal(play(start(1,'negatives',400)),1)
})

test('唐狗折扇往返时风向反转，去程跳起、回程落地可躲开',()=>{
  const g=start(3,'fold',605)
  wait(g,()=>g.wind<0)
  const fan=g.shots.find(s=>s.fold)
  const y=fan.y
  wait(g,()=>g.wind>0,()=>({jump:g.boss.timer>1}))
  assert.ok(Math.abs(fan.x-g.boss.foldX)<2)
  wait(g,()=>fan.x>g.boss.foldX+170)
  assert.ok(fan.y<y-90)
  assert.equal(play(g),0)
  assert.equal(g.shots.length,0)
  assert.equal(g.stats.jumps,1)
  assert.equal(play(start(3,'fold',605)),1)
})

test('斯特恩五根钟针先停住再循原路倒飞，回到发射点收针',()=>{
  const g=start(6,'rewind',190)
  wait(g,()=>g.boss.state==='act')
  assert.equal(g.shots.length,5)
  const pins=g.shots.slice()
  wait(g,()=>pins[0].age>.7)
  const still=pins.map(s=>[s.x,s.y])
  wait(g,()=>pins[0].age>1)
  assert.deepEqual(pins.map(s=>[s.x,s.y]),still)
  wait(g,()=>pins[0].age>1.4)
  for(const s of pins){
    assert.equal(s.vx,-s.rewind[0])
    assert.equal(s.vy,-s.rewind[1])
  }
  assert.equal(play(g),0)
  assert.equal(g.shots.length,0)
  for(const s of pins)assert.ok(Math.abs(s.x-g.boss.x)<10)
})

test('钟摆最低点横过锁定位置，原地会中招，提前起跳可躲开',()=>{
  const g=start(6,'pendulum',605)
  wait(g,()=>g.boss.state==='act')
  const hammer=g.shots[0],initial=hammer.y
  assert.ok(Math.abs(Math.hypot(hammer.x-hammer.pivot,initial-133)-412)<1)
  assert.ok(hammer.x<605)
  wait(g,()=>hammer.age>.68,()=>({jump:hammer.age>.31}))
  assert.ok(Math.abs(hammer.x-605)<12&&hammer.y>initial+85)
  wait(g,()=>hammer.age>1.1)
  assert.ok(hammer.x>605)
  assert.equal(play(g),0)
  assert.equal(play(start(6,'pendulum',605)),1)
})

test('阿兹尔印环有两个缺口，第三阶段反转，金印击回可伤敌',()=>{
  for(const phase of [0,2]){
    const g=start(7,'orbit',700,phase),b=g.boss
    wait(g,()=>b.state==='act')
    assert.equal(g.shots.length,7)
    assert.equal(g.shots.filter(s=>s.type==='gold').length,2)
    for(const s of g.shots){
      assert.ok(Math.abs(Math.hypot(s.x-b.x,s.y-b.y+88)-66)<1)
    }
    const ring=g.shots.map(s=>s.orbit[2])
    assert.equal(ring.filter((theta,i)=>i&&theta-ring[i-1]>1).length,2)
    const gold=g.shots[0]
    wait(g,()=>gold.age>.04)
    const [cx,cy]=gold.orbit
    const x=gold.x-cx,y=gold.y-cy
    wait(g,()=>gold.age>.35)
    assert.equal(Math.sign(x*(gold.y-cy)-y*(gold.x-cx)),phase===2?-1:1)
    assert.ok(Math.hypot(gold.x-cx,gold.y-cy)>Math.hypot(x,y))
  }
  const g=start(7,'orbit',700,2),b=g.boss
  wait(g,()=>b.state==='act')
  g.step(readPad({hit:true},{}))
  wait(g,()=>b.hp<b.max)
  assert.equal(g.stats.parries,1)
  assert.equal(b.hp,b.max-4)
  assert.equal(g.stats.hits,0)
})

test('两界封缄左右两边均需换位，跟随第二道安全门可全程无伤',()=>{
  for(const x of [300,780]){
    const g=start(7,'decree',x,1),b=g.boss
    assert.equal(b.seals[0],x)
    assert.equal(b.seals[1],x+(x<640?208:-208))
    assert.equal(play(g,()=>({
      right:!!b.fired&&g.p.x<b.seals[1]-10,
      left:!!b.fired&&g.p.x>b.seals[1]+10
    })),0)
    assert.ok(Math.abs(g.p.x-b.seals[1])<30)
    const stay=start(7,'decree',x,1)
    wait(stay,()=>stay.boss.fired)
    assert.equal(stay.stats.hits,0)
    assert.equal(play(stay),1)
  }
})
