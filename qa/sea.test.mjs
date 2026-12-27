import test from 'node:test'
import assert from 'node:assert/strict'
import { arena,fight,tape } from './runner.mjs'
import { DT,FLOOR as Y,readPad } from '../src/core.js'
import { heroStep } from '../src/hero.js'
import { hazardsStep } from '../src/traffic.js'
import { seaActive,seaPrepare,seaStrike } from '../src/sea.js'

const recedes=g=>g.boss.move==='highWater'&&g.boss.state==='recover'

test('潮水有预告、涨落和一次伤害，两侧高台能避开',()=>{
  const g=arena(5)
  let peak=0
  const idle=tape(g,()=>({}),6,recedes,g=>{
    if(g.boss.state==='wind')assert.equal(g.stats.hits,0)
    peak=Math.max(peak,g.boss.sea?.depth??0)
  })
  assert.equal(peak,116)
  assert.equal(g.boss.sea.depth,0)
  assert.equal(idle.stats.hits,1)
  for(const x of [218,1010]){
    const room=arena(5)
    room.p.x=x
    const cover=tape(room,fight,6,recedes)
    assert.ok(recedes(room))
    assert.equal(cover.stats.hits,0)
    assert.ok(cover.stats.jumps>=2)
    assert.ok(room.p.floor&&room.p.y<Y-145)
  }
})

test('场中没有高台时可以用二段跳和空中冲刺躲过涨潮',()=>{
  const g=arena(5)
  g.p.x=640
  const run=tape(g,({p,boss:b})=>({
    jump:b.state==='wind'&&b.timer<.09||p.vy< -50||p.jumps===1&&p.vy>0,
    dash:p.jumps===2&&p.vy>=-30&&!p.spentDash
  }),6,recedes)
  assert.ok(recedes(g))
  assert.equal(run.stats.jumps,2)
  assert.equal(run.stats.dashes,1)
  assert.equal(run.stats.hits,0)
})

function network(phase=0){
  const g=arena(5)
  g.mode='play'
  Object.assign(g.boss,{move:'voiceNet',phase})
  g.p.x=246
  seaPrepare(g,g.boss)
  return g
}
test('击破海泡立即断开两侧连线，其他连线继续放电，放电后收走余泡',()=>{
  const g=network(),b=g.boss
  assert.equal(g.shots.length,5)
  heroStep(g,readPad({hit:true},{}),DT)
  assert.deepEqual(b.sea.nodes.map(n=>!!n.dead),[false,true,false,false,false])
  seaStrike(g,b)
  for(const x of [246,425]){
    g.p.x=x
    seaActive(g,b,.32)
    assert.equal(g.stats.hits,0)
  }
  g.p.x=760
  seaActive(g,b,.32)
  assert.equal(g.stats.hits,1)
  seaActive(g,b,.8)
  assert.ok(b.sea.nodes.every(n=>n.dead))
})

test('海泡落在空中玩家身上也要等到放电才会命中',()=>{
  const g=network()
  const {x,y}=g.shots[1]
  g.p.x=x
  g.p.y=y+38
  hazardsStep(g,DT)
  assert.equal(g.stats.hits,0)
  seaStrike(g,g.boss)
  seaActive(g,g.boss,.28)
  hazardsStep(g,DT)
  assert.equal(g.stats.hits,1)
})

test('二阶段两侧的连线抬高，放电时可从下方安全通过',()=>{
  const g=network(1)
  assert.equal(g.shots.length,6)
  seaStrike(g,g.boss)
  seaActive(g,g.boss,.32)
  assert.equal(g.stats.hits,0)
  g.p.y=Y-165
  seaActive(g,g.boss,.32)
  assert.equal(g.stats.hits,1)
})
