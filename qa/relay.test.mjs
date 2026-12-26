import test from 'node:test'
import assert from 'node:assert/strict'
import { Controller } from '../src/controller.js'
import { fresh, restore } from '../src/game.js'
import { hpCap } from '../src/world.js'
import { readPad } from '../src/core.js'
import { marathon, available } from '../src/relay.js'
import { relayTape } from './relay.mjs'

const story=()=>({...fresh(),wins:[0,2,3,4,1,5,6,7],film:[0,2,5,4],seen:['sun','pier'],at:'sun',endings:[1],best:{3:19.9}})
function start(s){
  const u=new Controller()
  u.write=()=>{};u.audio={setVolume(){},effect(){}}
  u.progress=s;u.openBook();u.choose(2)
  return u
}

test('relay unlock checks every boss. Returning to book does not start a fight',()=>{
  for(const id of marathon){
    const s=story()
    s.wins=s.wins.filter(x=>x!==id)
    const ui=start(s)
    assert.equal(ui.pane,'relay')
    assert.deepEqual(ui.menu,['返回回执簿'])
    assert.equal(available(s),false)
    ui.playRound()
    assert.equal(ui.game,null)
    ui.choose(0);assert.equal(ui.pane,'book')
  }
})
test('round supplies and restart keep the story original. A loss does not bank a partial time',()=>{
  const s=story(), expected=structuredClone(s)
  const ui=start(s)
  ui.choose(0)
  let g=ui.game
  assert.ok(g.practice&&g.has(0)&&g.has(6))
  assert.equal(hpCap(g.save),10)
  assert.equal(g.boss.id,0)
  assert.equal(g.p.ink,3)
  assert.ok(g.p.floor)
  g.p.hp=6;g.p.ink=1;g.fightTime=12.4;g.win();ui.detectMode();ui.detectMode()
  assert.equal(g.relay.rounds.length,1)
  ui.choose(0);g=ui.game
  assert.equal(g.boss.id,2)
  assert.equal(g.p.hp,9);assert.equal(g.p.ink,1)
  g.win();ui.detectMode();ui.choose(1);g=ui.game
  assert.equal(g.boss.id,1)
  assert.equal(g.p.hp,9);assert.equal(g.p.ink,9)
  ui.askPause()
  assert.ok(!ui.menu.includes('重试本战'))
  ui.choose(ui.menu.indexOf('重新连战'));assert.equal(ui.pane,'resetRun')
  ui.back();assert.equal(ui.pane,'pause')
  ui.back();assert.equal(ui.game,g)
  g.die();ui.detectMode()
  assert.deepEqual(s,expected)
  ui.choose(0);g=ui.game
  assert.equal(g.boss.id,0);assert.equal(g.p.hp,10)
  assert.equal(g.relay.elapsed,0);assert.equal(g.relay.rounds.length,0)
  g.setMode('play')
  ui.tick(readPad({map:true},{}));assert.equal(ui.pane,'')
  ui.askPause();ui.choose(ui.menu.indexOf('返回回执簿'))
  assert.equal(ui.pane,'book')
  assert.equal(ui.game,null)
  assert.deepEqual(s,expected)
})
test('all eight harder duels work with player input only, including the supply choices',()=>{
  const s=story(),snapshot=structuredClone(s),run=relayTape(s)
  assert.equal(run.mode,'result')
  assert.equal(run.run.rounds.length,8)
  assert.deepEqual(run.run.rounds.map(r=>r.id),marathon)
  assert.ok(run.run.elapsed>0)
  assert.equal(run.save.relayBest,Number(run.run.elapsed.toFixed(2)))
  assert.ok(run.run.record)
  assert.deepEqual(s,snapshot)
  assert.deepEqual({...run.save,relayBest:0},snapshot)
  assert.equal(restore(run.save).relayBest,run.save.relayBest)
  const faster=relayTape({...s,relayBest:run.save.relayBest-1})
  assert.equal(faster.run.record,false)
  assert.equal(faster.save.relayBest,run.save.relayBest-1)
})
test('gentle mode even briefly enabled disqualifies the whole relay but permits the final PNG',()=>{
  const s=story()
  s.relayBest=277
  const ui=start(s);ui.choose(0)
  for(let i=0;i<8;i++){
    const g=ui.game
    if(i===2){
      ui.sel=5;ui.changeSettings(1)
      assert.equal(g.p.hp,13)
      ui.changeSettings(-1)
      assert.equal(g.p.hp,10)
    }
    g.fightTime=17;g.win();ui.detectMode()
    if(i!==7)ui.choose(1)
  }
  assert.equal(ui.game.relay.assisted,true)
  assert.equal(s.relayBest,277)
  assert.equal(ui.progress.gentle,false)
  const saved=[]
  ui.downloadRun=async run=>saved.push(run.rounds.length)
  assert.deepEqual(saved,[])
  ui.choose(2)
  assert.deepEqual(saved,[8])
})
