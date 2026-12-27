import test from 'node:test'
import assert from 'node:assert/strict'
import { arena, fight, tape, pulse, stopFight } from './runner.mjs'
import { Game, fresh } from '../src/game.js'
import { cast } from '../src/cast.js'
import { readPad, FLOOR as Y } from '../src/core.js'
import { contactBoss, damageBoss } from '../src/boss.js'

const wait=(g,predicate,limit=400)=>{
  for(let i=0;i<limit&&!predicate();i++)g.step()
  assert.ok(predicate(),'timed out during '+g.boss.move+' '+g.boss.state)
}
function prepare(move,late=false){
  const g=arena(2),b=g.boss
  b.phase=Number(late)
  if(late)b.hp=Math.floor(b.max/2)
  b.seq=cast[2].moves[b.phase].indexOf(move)
  assert.ok(b.seq>=0)
  g.p.x=596
  g.setMode('play');b.timer=0
  const sounds=[]
  g.sound=k=>sounds.push(k)
  g.step()
  assert.equal(b.move,move)
  assert.equal(sounds.filter(k=>k==='vanish').length,1)
  return {g,b,sounds}
}

test('every postmark is locked before the hound attacks, one departure and one arrival',()=>{
  for(const [phase,sequence] of cast[2].moves.entries())for(const move of new Set(sequence)){
    const {g,b,sounds}=prepare(move,phase)
    assert.equal(b.vanished,true)
    const marks=g.zones.map(z=>z.x)
    const destination=b.tx
    g.p.x=97
    wait(g,()=>b.state==='act')
    assert.equal(b.tx,destination)
    assert.equal(b.mark,596)
    assert.deepEqual(g.zones.map(z=>z.x),marks)
    assert.equal(b.vanished,move==='pawTrail')
    wait(g,()=>!b.vanished)
    assert.equal(sounds.filter(k=>k==='reveal').length,1)
    assert.ok(sounds.indexOf('reveal')>sounds.indexOf('vanish'))
  }
})
test('hidden hound has no contact, cannot absorb shots or apply blade recoil',()=>{
  const {g,b}=prepare('inkRush')
  g.p.x=b.x-12
  const before=b.hp
  contactBoss(g)
  assert.equal(g.stats.hits,0)
  assert.equal(damageBoss(g,99,b.x,false,true),false)
  const s=g.fire(b.x,Y-50,-300,0,'eye',18)
  Object.assign(s,{friendly:true,origin:g.p.x,damage:5,hit:new Map()})
  g.step(readPad({hit:true},{}))
  assert.equal(g.p.attack.hit.has(b),false)
  assert.equal(g.p.knock,0)
  assert.equal(g.p.ink,3)
  assert.ok(g.shots.includes(s))
  assert.equal(b.hp,before)
  assert.equal(g.stats.hits,0)
})
test('a late return catches a live red volley, knocks down the courier and stops later shots',()=>{
  const {g,b}=prepare('express',true)
  wait(g,()=>g.shots.some(s=>s.type==='ember'))
  assert.ok(g.shots.some(s=>s.type==='gold'))
  g.step(readPad({hit:true},{}))
  assert.equal(g.stats.parries,1)
  wait(g,()=>b.frame===3)
  assert.equal(b.state,'recover')
  assert.ok(b.timer>1.3)
  assert.equal(g.shots.length,0)
  for(let i=0;i<112;i++)g.step()
  assert.equal(g.shots.length,0)
  assert.equal(g.stats.hits,0)
})
test('a safe lane keeps the stagger window, a signed delivery leaves early',()=>{
  for(const move of ['inkRush','pawDive','pawTrail']){
    for(const avoid of [true,false]){
      const {g,b}=prepare(move,true)
      if(avoid)g.p.x=b.mark+(move==='inkRush'?-287:127)
      wait(g,()=>b.state==='recover')
      for(let i=0;i<13;i++)g.step()
      assert.equal(g.stats.hits,avoid?0:1,move)
      assert.equal(b.state,avoid?'recover':'ready',move)
    }
  }
})
test('first encounter and upgraded rematch reward counterplay and defeat stationary or rightward mashing',()=>{
  for(const extra of [false,true]){
    const make=()=>extra?new Game({...fresh(),film:[0,1,2,3,4,5,6,7]},{practice:2}):arena(2)
    const g=make(),seen=new Set()
    if(!extra)assert.equal(g.p.hp,5)
    const result=tape(g,fight,70,stopFight,g=>{if(g.boss.move)seen.add(g.boss.move)})
    assert.equal(result.mode,extra?'result':'gift')
    assert.equal(seen.size,4)
    assert.ok(result.stats.parries>0)
    assert.ok(result.stats.evades>0)
    for(const k of [3,6,10,18])for(const right of [false,true]){
      const spam=tape(make(),(_,n)=>({right,hit:pulse(n,k)}),60,stopFight)
      assert.equal(spam.mode,'lost',JSON.stringify({k,right,extra}))
    }
  }
})
