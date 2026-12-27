import test from 'node:test'
import assert from 'node:assert/strict'
import { arena, fight, tape, stopFight } from './runner.mjs'
import { Game, fresh } from '../src/game.js'
import { guard, damageBoss } from '../src/boss.js'
import { cast } from '../src/cast.js'
import { readPad } from '../src/core.js'

function wait(g,predicate,limit=420){
  for(let i=0;i<limit&&!predicate();i++)g.step()
  assert.ok(predicate(),'timed out during '+g.boss.move+' '+g.boss.state)
}
function start(id,late=false){
  const move=id===0?'parcelRun':'chime'
  const g=arena(id),b=g.boss
  b.phase=Number(late)
  if(late)b.hp=Math.floor(b.max/2)
  b.seq=cast[id].moves[b.phase].indexOf(move)
  assert.ok(b.seq>=0)
  g.p.x=430
  g.setMode('play');b.timer=0
  g.step()
  assert.equal(b.move,move)
  assert.equal(b.state,'wind')
  return {g,b}
}

test('a downward stroke bounces off the parcel and can finish the courier on its return',()=>{
  for(const late of [false,true]){
    const {g,b}=start(0,late)
    const q=b.parcel
    if(late)b.hp=5
    const hp=b.hp, ink=g.p.ink
    wait(g,()=>b.state==='act'&&q.x<g.p.x+144)
    g.step(readPad({jump:true},{}))
    for(let i=0;i<10;i++)g.step(readPad({jump:true},{jump:true}))
    g.step(readPad({down:true,hit:true},{jump:true}))
    wait(g,()=>q.returned,12)
    assert.ok(g.p.vy< -700)
    assert.equal(g.p.ink,ink+1)
    assert.equal(q.to,b.x)
    wait(g,()=>b.hp<hp)
    assert.equal(b.hp,hp-5)
    assert.equal(b.state,late?'beaten':'recover')
    assert.equal(g.stats.hits,0)
  }
})
test('missed parcels roll into the wall, only late ones turn back',()=>{
  for(const late of [false,true]){
    const {g,b}=start(0,late)
    const q=b.parcel
    wait(g,()=>b.state==='recover')
    assert.equal(!!q.returned,false)
    assert.equal(!!q.rebound,late)
    assert.ok(g.stats.hits>=1)
    assert.equal(q.x,late?b.x:39)
  }
})
test('an upward stroke during the bell opening suppresses both waves and drops frontal guard for one turn',()=>{
  for(const late of [false,true]){
    const {g,b}=start(4,late)
    const x=b.bellX
    assert.equal(guard(b,g.p.x),true)
    assert.equal(damageBoss(g,2,g.p.x),false)
    g.p.x+=52
    wait(g,()=>b.state==='act')
    assert.equal(b.bellX,x)
    g.step(readPad({up:true,hit:true},{}))
    wait(g,()=>b.chimeBroken,5)
    assert.equal(guard(b,g.p.x),false)
    assert.equal(damageBoss(g,2,g.p.x),true)
    wait(g,()=>b.state==='recover')
    assert.equal(g.shots.length,0)
    assert.equal(b.fired,0)
    assert.equal(g.stats.hits,0)
    wait(g,()=>b.state==='wind')
    assert.equal(guard(b,g.p.x),true)
  }
})
test('a horizontal stroke cannot disarm a bell and the late phase adds a second pulse',()=>{
  for(const late of [false,true]){
    const {g,b}=start(4,late)
    wait(g,()=>b.state==='act')
    g.step(readPad({hit:true},{}))
    wait(g,()=>b.state==='recover')
    assert.equal(b.chimeBroken,false)
    assert.equal(b.fired,late?2:1)
    assert.equal(g.stats.hits,1)
  }
})
test('the same controls return packages and break the bell in story and practice',()=>{
  for(const id of [0,4])for(const practice of [false,true]){
    const game=practice?new Game(fresh(),{practice:id}):arena(id)
    let countered=false
    const r=tape(game,fight,65,stopFight,g=>{
      if(g.boss.chimeBroken||g.boss.parcel?.returned)countered=true
    })
    assert.equal(r.mode,practice?'result':'gift')
    assert.ok(countered)
  }
})
