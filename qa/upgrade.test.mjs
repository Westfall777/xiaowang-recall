import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, fresh, restore } from '../src/game.js'
import { readPad, DT, FLOOR } from '../src/core.js'
import { makeFoe } from '../src/traffic.js'
import { Controller } from '../src/controller.js'
import { cast } from '../src/cast.js'
import { goal, targets, count, rooms, route, marked, mirrorReady } from '../src/world.js'
import { photoCount, unlocked } from '../src/photos.js'
import { tape, fight, stopFight } from './runner.mjs'
import { journey } from './journey.mjs'

const keys=held=>readPad(held,{})
const wait=(g,seconds)=>{for(let k=0;k<Math.round(seconds/DT);k++)g.step()}
const practice=(at='court',wins=[0,2])=>{
  const g=new Game({...fresh(),at,wins})
  g.foes=[]
  return g
}
function challenge(){
  const g=practice('mirror')
  g.save.stamps.drums=g.save.stamps.kite=7
  g.challenge(true)
  return g
}

test('attack direction survives a full boosted dash, hit pause and a one-frame button press',()=>{
  for(const pause of [0,.042])for(const combo of [true,false]){
    const g=practice()
    g.hitStop=pause
    g.step(keys(combo?{dash:true,up:true,hit:true}:{dash:true}))
    if(!combo)g.step(keys({up:true,hit:true}))
    wait(g,.225+pause)
    assert.equal(g.stats.dashes,1)
    assert.equal(g.p.attack.dir,'up')
    assert.ok(g.p.slash>0)
  }
  const a=practice()
  a.p.floor=null;a.p.y=403;a.p.vy=0
  a.step(keys({dash:true}))
  a.step(keys({down:true,hit:true}))
  wait(a,.195)
  assert.equal(a.p.attack.dir,'down')
})
test('a queued dash fires once if near ready, expires if early, and a short queued jump stays short',()=>{
  for(const [cool,n] of [[.06,1],[.15,0]]){
    const g=practice()
    g.p.dashCD=cool
    g.step(keys({dash:true,left:true}))
    wait(g,.49)
    assert.equal(g.stats.dashes,n)
    if(n)assert.equal(g.p.dashDir,-1)
  }
  const apex=hold=>{
    const g=practice()
    let y=FLOOR
    tape(g,(_,i)=>({dash:i===0,jump:i===2||hold&&i>2}),.99,()=>false,()=>{y=Math.min(y,g.p.y)})
    assert.equal(g.stats.jumps,1)
    return FLOOR-y
  }
  const short=apex(false)
  assert.ok(short>10&&short<40)
  assert.ok(apex(true)>130)
})
test('one dash through two hazards grants one reply, which damages both sides exactly once',()=>{
  const g=practice(), x=g.p.x
  g.zone(x+10,FLOOR-90,120,90,0,.10,'mirror')
  g.fire(x+18,FLOOR-38,0,0,'pin',15)
  g.foes=[makeFoe([2,x+96,FLOOR],0),makeFoe([2,x+331,FLOOR],1)]
  g.step(keys({dash:true}))
  assert.equal(g.stats.evades,1)
  assert.equal(g.stats.hits,0)
  g.step(keys({hit:true}))
  wait(g,.46)
  assert.equal(g.stats.evades,1)
  assert.equal(g.stats.replies,1)
  assert.equal(g.p.reply,0)
  assert.deepEqual(g.foes.map(e=>e.hp),[2,2])
  assert.equal(g.p.ink,4)
  g.step(keys({hit:true}))
  wait(g,.116)
  assert.equal(g.p.attack.reply,false)
})
test('no reward for passive collisions, stale protection, a late reply, or being hit first',()=>{
  for(const reason of ['shoulder','inv','expire','hit']){
    const g=practice()
    if(reason==='inv')g.p.inv=1
    g.step(keys({dash:true}))
    g.hurt(0,false,reason!=='shoulder')
    wait(g,.34)
    if(reason==='expire'||reason==='hit')assert.ok(g.p.reply>0)
    if(reason==='expire')wait(g,1.25)
    if(reason==='hit')assert.equal(g.hurt(0),true)
    assert.equal(g.p.reply,0)
    assert.equal(g.stats.evades,reason==='expire'||reason==='hit'?1:0)
  }
})
test('a 1.0 save restores in the same room without stamps, invalid masks cannot unlock rewards',()=>{
  const old={...fresh(),at:'tide',point:[3334,589],film:[1,0],seen:['pier','tide'],wins:[0,1],best:{1:12.56}}
  delete old.stamps;delete old.relayBest;delete old.mirrorBest
  const data=restore(old)
  assert.deepEqual(data,{...fresh(),...old})
  for(const v of [-1,8,7.1,'7',null,{},NaN]){
    const bad=restore({...old,stamps:{drums:v,kite:7,mirror:true}})
    assert.equal(mirrorReady(bad),false)
    assert.equal(unlocked(bad,9),false)
  }
  for(let mask=0;mask<8;mask++)assert.equal(marked(mask),mask.toString(2).split('1').length-1)
})
test('three drums require actual downward contact, are idempotent and survive reload',()=>{
  let written
  const g=new Game({...fresh(),at:'drums',wins:[0]}, {save:s=>written=JSON.stringify(s)})
  const [x,y]=g.room.bells[0]
  Object.assign(g.p,{x:x-58,y:y+55,floor:null})
  g.step(keys({hit:true}))
  wait(g,.42)
  assert.equal(g.save.stamps.drums,0)
  Object.assign(g.p,{x,y:y-65,vy:70,floor:null})
  g.step(keys({down:true,hit:true}))
  assert.equal(g.save.stamps.drums,1)
  assert.ok(g.p.vy<0)
  const loaded=new Game(restore(JSON.parse(written)))
  assert.equal(loaded.save.stamps.drums,1)
  loaded.stamp(0,x,y)
  assert.equal(loaded.save.stamps.drums,1)
  assert.equal(loaded.effects.length,0)
  assert.equal(loaded.save.stamps.mirror,false)
  assert.equal(count(loaded.save),1)
})
test('the gold station cannot be solved with a cast, direct hit or dodge. A real return persists',()=>{
  const g=practice('kite')
  g.p.x=g.room.senders[0]-107
  g.step(keys({cast:true}))
  wait(g,.46);g.step(keys({hit:true}));wait(g,.3)
  assert.equal(g.save.stamps.kite,0)
  wait(g,.19)
  assert.equal(g.shots.filter(s=>s.type==='gold').length,1)
  g.step(keys({dash:true}));wait(g,.41)
  assert.equal(g.stats.evades,1)
  assert.equal(g.save.stamps.kite,0)
  const returning=practice('kite')
  returning.p.x=370
  wait(returning,1.23)
  const letter=returning.shots[0]
  assert.equal(letter.sender,returning.senders[0])
  returning.step(keys({hit:true}))
  assert.equal(letter.type,'return')
  assert.equal(returning.save.stamps.kite,0)
  wait(returning,.32)
  assert.equal(returning.save.stamps.kite,1)
  assert.equal(restore(returning.save).stamps.kite,1)
  assert.equal(returning.stats.parries,1)
  wait(returning,3)
  assert.equal(returning.shots.length,0)
})
test('the copy locks the last committed action and target during each warning',()=>{
  for(const [action,move] of Object.entries({hit:'brush',dash:'rush',cast:'shot',jump:'stomp',heal:'snap'})){
    const g=challenge()
    if(action==='heal'){
      g.p.hp--;g.boss.timer=1.2
      tape(g,()=>({heal:true}),.82)
    }else g.step(keys({[action]:true}))
    assert.equal(g.lastAction,action)
    while(g.boss.state==='ready')g.step()
    const b=g.boss, tx=b.tx
    assert.equal(b.move,move)
    assert.equal(b.copy,action)
    tape(g,(_,n)=>({right:true,hit:n===0,jump:n===2}),.25)
    assert.equal(b.copy,action)
    assert.equal(b.tx,tx)
  }
})
test('mirror lock, defeat, retreat, quick retry, victory and rematch never mint receipts',()=>{
  const g=practice('mirror')
  const prior=[...g.save.wins]
  g.p.x=640;g.step(keys({talk:true}))
  assert.equal(g.mode,'note')
  assert.equal(g.boss,null)
  g.save.stamps.drums=7;g.save.stamps.kite=6
  g.challenge()
  assert.equal(g.boss,null)
  g.save.stamps.kite=7
  g.challenge(true)
  g.die();g.retry()
  assert.equal(g.boss.id,8)
  assert.equal(g.mode,'play')
  g.retreat()
  assert.equal(g.room.id,'mirror')
  assert.equal(g.boss,null)
  g.challenge()
  const result=tape(g,fight,70,stopFight)
  assert.equal(result.mode,'gift')
  assert.equal(unlocked(g.save,9),true)
  assert.equal(photoCount(g.save),10)
  assert.deepEqual(prior,g.save.wins)
  const best=g.save.mirrorBest
  assert.ok(best>0)
  wait(g,.61);g.step(keys({talk:true}))
  assert.equal(g.boss,null)
  assert.equal(g.mode,'play')
  g.challenge(true);g.assisted=true;g.win()
  assert.equal(g.save.mirrorBest,best)
  assert.deepEqual(prior,g.save.wins)
  const ui=new Controller()
  ui.write=()=>{};ui.play(restore(g.save));ui.askPause();ui.openAlbum()
  assert.equal(ui.shot,9)
  assert.equal(ui.menu[0],'换个表情')
  ui.selectPhoto(10);assert.equal(ui.shot,0)
})
test('crossing to the other branch, returning to cleared rooms, and finishing the seals direct the next goal',()=>{
  const s={...fresh(),wins:[0,2,3,4]}
  assert.deepEqual(targets(s),['chen'])
  assert.match(goal(s,rooms.bamboo),/底片暗房/)
  assert.match(goal(s,rooms.tide),/向左返回底片暗房/)
  s.wins.push(5,6)
  assert.deepEqual(targets(s),['chen'])
  assert.match(goal(s,rooms.court),/右门.*底片暗房/)
  s.wins.push(1)
  assert.deepEqual(targets(s),['sun'])
  assert.match(goal(s,rooms.tide),/天门/)
  s.wins.push(7);assert.deepEqual(targets(s),[])
  s.wins=[0,1,2,3,4,6]
  assert.deepEqual(targets(s),['sea'])
  assert.match(goal(s,rooms.climb),/向左返回/)
  s.wins=[0,1,3,4,5,6]
  assert.deepEqual(targets(s),['dog'])
  assert.match(goal(s,rooms.court),/左门/)
})
for(const [order,ending] of [['west',1],['east',0]])test('full '+order+' detour with buttons, including six stations, optional duel and both main branches',()=>{
  const data=journey({order,ending,detour:true})
  assert.equal(data.mode,'end')
  assert.deepEqual(data.save.stamps,{drums:7,kite:7,mirror:true})
  assert.ok(data.stats.evades>0&&data.stats.replies>0)
  assert.ok(data.stats.evades>=data.stats.replies)
  assert.equal(data.save.wins.length,cast.length)
  assert.equal(count(data.save),7)
  assert.equal(data.save.film.length,8)
  assert.deepEqual(data.save.endings,[ending])
  assert.deepEqual([...data.save.seen].sort(),[...route].sort())
  assert.deepEqual(data.route.filter(id=>['drums','kite','mirror'].includes(id)),
    order==='west'?['drums','mirror','kite','mirror','drums']:['kite','mirror','drums','mirror','kite'])
})

test('arbitrary starting times on all moving roofs permit the next landing, with no respawn',()=>{
  const samples=[]
  for(const r of Object.values(rooms)){
    for(let i=0;i<r.roofs.length;i++){
      const [, , , dx,dy,period]=r.roofs[i]
      if(!dx&&!dy)continue
      for(const cycle of [0,.25,.5,.75,1]){
        const g=practice(r.id)
        const f=g.platforms[r.blocks.length+i], next=g.platforms[r.blocks.length+i+1]
        const p=g.p
        Object.assign(p,{x:f.x+f.w/2,y:f.y,floor:f})
        wait(g,period*cycle)
        assert.equal(p.floor,f)
        assert.ok(Math.abs(p.x-f.x-f.w/2)<.1)
        const attempt=tape(g,(_,t)=>{
          const dx=next.x+next.w/2-p.x, dist=Math.abs(dx)
          const jump=t===0||!p.floor&&(p.vy< -97||p.vy>8&&p.jumps<2&&(dist>107||p.y>next.y-18))
          const dash=p.vy>15&&p.jumps>=2&&dist>150&&!p.spentDash&&p.y<=next.y
          return {left:dx< -9,right:dx>9,jump,dash}
        },1.95,g=>g.p.floor===next||g.stats.falls>0)
        samples.push([r.id,i,cycle,attempt.frames,g.stats.falls])
        assert.ok(p.floor===next&&g.stats.falls===0,JSON.stringify([r.id,i,cycle,p.x,p.y,next.x,next.y]))
      }
    }
  }
  assert.equal(samples.length,60)
})

test('three melee connections seal the reflection. Blocked and invalid actions cannot spend the shield',()=>{
  for(const kind of ['jump','dash','cast','heal']){
    const g=challenge(),p=g.p,b=g.boss
    b.timer=10;b.x=p.x+105
    p.ink=3;p.hp--
    for(let i=0;i<3;i++){
      g.step(keys({hit:true}))
      wait(g,.37)
      assert.equal(b.streak,i+1)
    }
    const hp=b.hp,ink=p.ink
    const r=g.fire(b.x,b.y-55,0,0,'return',16)
    Object.assign(r,{friendly:true,origin:p.x,damage:4})
    g.step(keys({hit:true}))
    wait(g,.38)
    assert.equal(b.hp,hp)
    assert.equal(p.ink,ink)
    assert.equal(b.streak,3)
    p.ink=0
    g.step(keys({cast:true}));assert.equal(b.streak,3)
    p.ink=ink
    if(kind==='heal'){
      tape(g,()=>({heal:true}),.5)
      assert.equal(b.streak,3)
      tape(g,()=>({heal:true}),.3)
    }else g.step(keys({[kind]:true}))
    assert.equal(b.streak,0,kind)
    assert.equal(g.lastAction,kind)
  }
})
test('entry and fully upgraded characters cannot clear the reflection by repeating only attack',()=>{
  for(const upgrades of [[0,2],[0,1],[0,1,2,3,4,5,6]]){
    for(const interval of [3,6,10,18])for(const chase of [false,true]){
      const g=practice('mirror',upgrades)
      g.save.film=upgrades.length===7?[0,1,2,3,4,5,6,7]:[0,1]
      g.save.stamps.kite=g.save.stamps.drums=7
      g.challenge(true)
      const result=tape(g,(_,n)=>({hit:n%interval===0,left:chase&&g.boss.x<g.p.x,right:chase&&g.boss.x>g.p.x}),60,stopFight)
      assert.notEqual(result.mode,'gift')
      assert.equal(g.boss.streak,3)
      assert.ok(g.boss.hp>=g.boss.max-7)
    }
  }
})

test('cast and slash share one buffer. The last command wins, including after hit pause',()=>{
  for(const last of ['cast','hit']){
    const g=practice()
    g.hitStop=.055
    g.step(keys({dash:true,[last==='cast'?'hit':'cast']:true}))
    g.step(keys({[last]:true,up:true}))
    wait(g,.283)
    assert.equal(g.stats.dashes,1)
    assert.equal(g.p.rest,0)
    if(last==='cast'){
      assert.equal(g.shots.length,1)
      assert.equal(g.shots[0].vx,0)
      assert.ok(g.shots[0].vy<0)
      assert.equal(g.p.attack,null)
      assert.equal(g.p.ink,0)
    }else{
      assert.equal(g.p.attack.dir,'up')
      assert.equal(g.stats.spells,0)
      assert.equal(g.p.ink,3)
    }
    wait(g,.6);assert.equal(g.p.queue,0)
  }
})
