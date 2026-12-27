import test from 'node:test'
import assert from 'node:assert/strict'
import { DT,readPad } from '../src/core.js'
import { Game,fresh } from '../src/game.js'
import { pose } from '../src/hero.js'

// No enemy or room transitions. Count actual weapon cues, not key presses.
function exercise(wins=[]){
  const g=new Game({...fresh(),at:'court',wins})
  let previous={}
  const cues=[]
  g.sound=name=>cues.push({name,at:g.t,face:g.p.face})
  const step=(held={},ticks=1)=>{
    for(let i=0;i<ticks;i++){
      g.step(readPad(held,previous))
      previous=held
    }
  }
  return {g,p:g.p,step,sounds:name=>cues.filter(e=>e.name===name)}
}

test('dash cancels a slash or cast without eating the next tap or skipping recovery',()=>{
  for(const wins of [[],[0,2]])for(const opening of ['hit','cast']){
    const {p,step,sounds}=exercise(wins)
    step({[opening]:true})
    step({dash:true})
    step()
    step({left:true,hit:true})
    step({},68)
    const cuts=sounds('swish')
    assert.equal(sounds('dash').length,1)
    assert.equal(cuts.length,opening==='hit'?2:1)
    assert.equal(cuts.at(-1).face,-1)
    assert.ok(cuts.at(-1).at-DT>=(opening==='hit'?.277:.36))
    assert.equal(p.queue,0)
  }
})
test('a directional combo can be queued mid-swing, a held button cannot chain by itself',()=>{
  for(const style of ['turn','steer','neutral','hold']){
    const {step,sounds}=exercise()
    step({hit:true})
    step({hit:style==='hold'},15)
    step({hit:true,left:style==='turn'||style==='steer'})
    step({hit:style==='hold',right:style==='steer'},61)
    const cuts=sounds('swish')
    assert.equal(cuts.length,style==='turn'||style==='steer'?2:1)
    if(cuts.length===2)assert.equal(cuts[1].face,style==='turn'?-1:1)
  }
})
test('the release of a jump and a reverse strike survive a hit freeze together',()=>{
  const {g,p,step}=exercise()
  step({jump:true})
  g.hitStop=.041
  step({left:true,hit:true})
  step({},5)
  assert.ok(p.vy<0&&p.vy>-400)
  assert.equal(p.attack.face,-1)
  assert.equal(g.pendingRelease,false)
  step({},49)
  assert.equal(g.stats.jumps,1)
  assert.ok(p.floor)
})
test('landing and turning keep a continuous body pose while footfall sounds align with planted cels',()=>{
  const {p,g,step,sounds}=exercise()
  const frames=new Set()
  for(let j=0;j<50;j++){
    const before=sounds('step').length
    step({right:true})
    frames.add(pose(p))
    if(sounds('step').length>before)assert.ok([1,3].includes(pose(p)))
    assert.ok(Number.isFinite(p.reach+p.lift+p.lean))
  }
  assert.ok([0,1,2,3].every(i=>frames.has(i)))
  assert.ok(sounds('step').length>=2)
  step({left:true})
  assert.equal(pose(p),6)
  assert.ok(p.pivot>0&&p.vx>0&&p.face<0)
  step({jump:true},8)
  assert.equal(pose(p),7)
  step({},90)
  assert.equal(g.stats.jumps,1)
  assert.equal(sounds('land').length,1)
  assert.equal(pose(p),4)
  assert.ok(Math.abs(p.reach)+Math.abs(p.lean)+Math.abs(p.lift)<.02)
})
test('hurt cancels the current swing but accepts a single late escape after stun',()=>{
  const {g,p,step}=exercise()
  step({hit:true})
  g.hurt(p.x-70)
  assert.equal(pose(p),14)
  assert.equal(p.follow,0)
  step({},16)
  assert.ok(p.stun>.10&&p.stun<=.125)
  step({dash:true,right:true})
  assert.equal(p.dash,0)
  step({},18)
  assert.equal(g.stats.dashes,1)
  assert.equal(pose(p),9)
  step({},70)
  assert.equal(g.stats.dashes,1)
})
