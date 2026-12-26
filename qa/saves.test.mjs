import test from 'node:test'
import assert from 'node:assert/strict'
import { Controller } from '../src/controller.js'
import { fresh,restore } from '../src/game.js'
import { pack,unpack,STORE,BACKUP } from '../src/saves.js'

const home=()=>({...fresh(),seen:['pier'],point:[262,589],film:[0],elapsed:45})
const late=()=>({...fresh(true),seen:['pier','court','mirror','sun'],at:'sun',wins:[0,1,2,5,3,4,6,7],deaths:8,
  elapsed:640,stamps:{drums:7,kite:7,mirror:true},relayBest:176,mirrorBest:17.11,best:{1:26.3},endings:[1,0]})
const settings=s=>{
  const ui=new Controller(),store=new Map()
  ui.progress=s;ui.write=(k,v)=>{store.set(k,structuredClone(v));return true}
  ui.show('settings',7);ui.choose()
  assert.equal(ui.pane,'files')
  return {ui,store}
}

test('archive transfers both versions and contains only normalized progress',()=>{
  const s={...late(),sourcePath:'local-test',extra:{text:'ignored'}}
  const packed=pack(s)
  assert.deepEqual(unpack(packed),late())
  assert.ok(!packed.includes('local-test'))
  const old=home()
  delete old.stamps;delete old.mirrorBest;delete old.relayBest
  assert.deepEqual(unpack(pack(old)),restore(old))
})
test('bad files, duplicate receipts, foreign envelopes and truncation are rejected',()=>{
  const shape=JSON.parse(pack(home()))
  const bad=[null,'','null','[]',pack(home()).slice(0,25),'x'.repeat(65537),JSON.stringify(home()),
    JSON.stringify({...shape,game:'foreign'}),JSON.stringify({...shape,version:2})]
  for(const changes of [{at:'nowhere'},{at:'toString'},{seen:[]},{wins:[2,2]},{wins:[7]},{film:[8]},
    {elapsed:-2},{deaths:'4'},{read:undefined},{endings:[0]},{stamps:{drums:3,kite:7,mirror:true}}]){
    bad.push(JSON.stringify({...shape,progress:{...shape.progress,...changes}}))
  }
  for(const text of bad)assert.equal(unpack(text),null)
})
test('cancel keeps the file and the current save separate. Confirming rotates the previous save',()=>{
  const {ui,store}=settings(home())
  ui.checkSave(late())
  assert.equal(ui.pane,'replace')
  assert.equal(ui.sel,0)
  assert.equal(store.size,0)
  ui.choose();assert.equal(ui.pane,'files')
  assert.equal(ui.incoming,null)
  assert.deepEqual(ui.progress,home())
  ui.checkSave(late());ui.choose(1)
  assert.equal(ui.pane,'home')
  assert.deepEqual(store.get(BACKUP),home())
  assert.deepEqual(store.get(STORE),late())
  assert.equal(ui.options.gentle,true)
  ui.show('files');ui.choose(2);ui.choose(1)
  assert.deepEqual(ui.progress,home())
  assert.deepEqual(store.get(BACKUP),late())
  assert.deepEqual(store.get(STORE),home())
  assert.equal(ui.options.gentle,false)
})
test('write failure does not replace a running game and a missing backup cannot reset it',()=>{
  for(const key of [BACKUP,STORE]){
    const {ui}=settings(home())
    ui.choose(2)
    assert.equal(ui.pane,'files')
    ui.checkSave(late())
    ui.write=k=>k!==key
    ui.choose(1)
    assert.equal(ui.pane,'replace')
    assert.deepEqual(ui.progress,home())
  }
})
test('starting over retains one separate backup; clicking cancel never overwrites it',()=>{
  const {ui,store}=settings(late())
  ui.show('home')
  ui.choose(4);ui.choose(0)
  assert.equal(store.size,0)
  ui.choose(4);ui.choose(1);ui.skip()
  assert.deepEqual(store.get(BACKUP),late())
  assert.equal(ui.progress.at,'pier')
  assert.equal(ui.progress.endings.length,0)
  assert.equal(ui.backup.at,'sun')
})
