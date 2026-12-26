import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, fresh, restore } from '../src/game.js'
import { hpCap, rooms, route, storyRoute, count, sealed, layout, mapNeighbor, mapPoints } from '../src/world.js'
import { unlocked } from '../src/photos.js'
import { cast, strips } from '../src/cast.js'
import { damageBoss, guard } from '../src/boss.js'
import { Controller } from '../src/controller.js'
import { readPad, DT, FLOOR, empty } from '../src/core.js'
import { arena, tape, fight, stopFight, pulse } from './runner.mjs'
import { journey } from './journey.mjs'

const keys = held => readPad(held,{})
const run = (g, held, time) => tape(g, () => held, time)
const walk = (g, time) => run(g,{right:true},time)
const still = (g, time) => run(g,{},time)
const training = (id='pier',wins=[]) => {
  const g=new Game({...fresh(),at:id,wins})
  g.foes=[]
  return g
}

test('all rooms, route targets, entry points and collectible strips are connected',()=>{
  assert.equal(Object.keys(rooms).length,20)
  assert.equal(Object.values(rooms).filter(r=>!r.side).length,17)
  assert.deepEqual([...route].sort(),Object.keys(rooms).sort())
  assert.equal(new Set(cast.map(d=>d.name)).size,8)
  const photos=new Set()
  for(const r of Object.values(rooms)){
    for(const id of [r.left,r.right,...r.doors.map(d=>d[2])].filter(Boolean))assert.ok(rooms[id],id)
    for(const entry of ['left','right','travel']){
      const g=training('pier',cast.map((_,i)=>i))
      g.enter(r.id,entry)
      assert.ok(g.p.floor,r.id+'/'+entry+' starts off a platform')
    }
    if(r.photo){
      assert.ok(strips[r.photo[0]])
      photos.add(r.photo[0])
    }
    assert.ok(layout(r).length)
  }
  assert.equal(photos.size,8)
})

test('hold vs tap jump, coyote time, double jump reward, no third jump',()=>{
  function apex(frames){
    const g=training()
    let top=g.p.y
    tape(g,(_,n)=>({jump:n<frames}),1,()=>false,g=>{top=Math.min(top,g.p.y)})
    assert.ok(g.p.floor)
    return FLOOR-top
  }
  assert.ok(apex(32)>apex(3)+74)
  const g=training()
  tape(g,()=>({right:true}),3,g=>!g.p.floor)
  assert.ok(!g.p.floor&&g.p.coyote>0)
  g.step(keys({jump:true}));assert.ok(g.p.vy< -700)
  still(g,.28);g.step(keys({jump:true}))
  assert.equal(g.stats.jumps,1)
  g.save.wins.push(0)
  g.step(keys({jump:true}));still(g,.18);g.step(keys({jump:true}))
  assert.equal(g.stats.jumps,2)
})

test('one long direction press cannot spend more than one life on a gap',()=>{
  for(const input of [{},{left:true},{right:true,jump:true},{right:true,dash:true}]){
    const g=training()
    walk(g,8)
    assert.equal(g.stats.falls,1)
    assert.equal(g.p.hp,4)
    assert.equal(g.mode,'play')
    assert.ok(g.p.floor)
    assert.equal(g.p.x,g.p.lastSafe[0])
    assert.equal(g.caughtDir,1)
    g.step(keys(input))
    assert.equal(g.caughtDir,0)
    if(input.left)assert.ok(g.p.vx<0)
    if(input.jump)assert.ok(g.p.vy<0)
    if(input.dash)assert.ok(g.p.dash>0)
    if(!input.left) {
      const x=g.p.x
      walk(g,.12)
      assert.ok(g.p.x>x)
    }
  }
  const g=training()
  g.enter('pier','right');g.foes=[]
  run(g,{left:true},8)
  assert.equal(g.stats.falls,1)
  assert.equal(g.caughtDir,-1)
  run(g,{right:true},.2)
  assert.equal(g.caughtDir,0)
})

test('counterexample: a 160 ms movement lock alone repeatedly walks off the same ledge',()=>{
  for(const dir of ['left','right']){
    const g=training()
    if(dir==='left'){g.enter('pier','right');g.foes=[]}
    let count=0
    const result=tape(g,()=>({[dir]:true}),8,g=>g.mode==='lost',g=>{
      // A deliberately weaker recovery policy in this test only.
      if(count!==g.stats.falls){
        count=g.stats.falls
        g.caughtDir=0
        g.ignoreDirection=.16
      }
    })
    assert.equal(result.mode,'lost')
    assert.equal(result.stats.falls,5)
    assert.ok(result.frames<=360)
  }
})

test('riding a roof tracks both horizontal and vertical displacement, down+jump drops',()=>{
  for(const [room,key] of [['bamboo','dx'],['fans','dy']]) {
    const g=training(room,[0]), p=g.p
    const f=g.platforms.find(f=>f[key])
    p.x=f.x+f.w/2;p.y=f.y;p.floor=f
    for(let n=0;n<Math.round(f.period/DT);n++){
      g.step()
      assert.equal(p.floor,f)
      assert.ok(Math.abs(p.x-f.x-f.w/2)<.01)
      assert.equal(p.y,f.y)
    }
    g.step(keys({jump:true,down:true}))
    assert.ok(!p.floor&&p.vy>0)
  }
})

test('a downward hit on an airborne drum bounces, refreshes dash and grants ink only once',()=>{
  const g=training('fans',[0,2])
  const [x,y]=g.room.bells[0]
  Object.assign(g.p,{x,y:y-73,floor:null,spentDash:true,vy:66})
  g.step(keys({down:true,hit:true}))
  assert.equal(g.p.attack.dir,'down')
  assert.ok(g.p.vy< -700)
  assert.equal(g.p.spentDash,false)
  still(g,.1)
  assert.equal(g.p.ink,4)
})

test('one press, one slash even when held, and the hit pause buffers dash input',()=>{
  const g=training(), sounds=[]
  g.sound=k=>sounds.push(k)
  run(g,{up:true,hit:true},.7)
  assert.equal(g.p.attack.dir,'up')
  assert.equal(sounds.filter(x=>x==='swish').length,1)
  g.hitStop=.041
  g.step(keys({dash:true}))
  assert.equal(g.p.dash,0)
  for(let i=0;i<7;i++)g.step()
  assert.ok(g.p.dash>0)
  assert.equal(g.hurt(0),false)
})

test('hold to heal spends ink on completion, cancels on hit, and respects the tide discount',()=>{
  for(const [upgrades,cost] of [[[],3],[[5],2]]) {
    const g=training('pier',upgrades)
    g.p.hp=3
    run(g,{heal:true},.67)
    assert.equal(g.p.hp,3)
    assert.equal(g.p.ink,3)
    g.hurt(54)
    assert.equal(g.p.charge,0)
    still(g,.6)
    run(g,{heal:true},.8)
    assert.equal(g.p.hp,3)
    assert.equal(g.p.ink,3-cost)
    assert.equal(g.stats.heals,1)
  }
})

test('a reflected gold envelope damages its source, an ordinary projectile cannot be reflected',()=>{
  for(const type of ['gold','ink']){
    const g=arena(1), b=g.boss, hp=b.hp
    g.setMode('play')
    const s=g.fire(g.p.x+100,g.p.y-55,-270,0,type,14)
    g.step(keys({hit:true}))
    if(type==='gold'){
      assert.ok(s.friendly&&s.vx>0)
      assert.equal(g.stats.parries,1)
      still(g,1)
      assert.equal(b.hp,hp-4)
      assert.equal(g.p.hp,5)
    }else{
      assert.ok(!s.friendly)
      still(g,.6)
      assert.equal(g.p.hp,4)
    }
  }
})

test('king shield checks the source, leaves the back and down-strikes open',()=>{
  const g=arena(4), b=g.boss
  assert.equal(guard(b,b.x-300),true)
  assert.equal(guard(b,b.x+30),false)
  assert.equal(guard(b,b.x-15,true),false)
  assert.equal(damageBoss(g,5,b.x-500),false)
  assert.equal(b.hp,b.max)
  assert.equal(damageBoss(g,2,b.x+100),true)
  b.state='recover';b.inv=0
  assert.equal(damageBoss(g,5,b.x-500),true)
  assert.equal(b.hp,b.max-7)
})

test('identical camera telegraph hurts a stationary target but can be dodged on reaction',()=>{
  const tryMove=move=>{
    const g=arena(1)
    g.setMode('play')
    tape(g,()=>({}),1,g=>g.zones.length>0)
    assert.equal(g.boss.move,'snap')
    const z=g.zones[0]
    assert.ok(z.time>.7&&z.x<g.p.x&&z.x+z.w>g.p.x)
    const initial=[g.p.x,g.p.hp,z.x,z.w,z.time]
    run(g,move?{right:true}:{},1.06)
    return [initial,g.stats.hits]
  }
  const [a,hits]=tryMove(false),[b,dodged]=tryMove(true)
  assert.deepEqual(a,b)
  assert.equal(hits,1)
  assert.equal(dodged,0)
})

test('gates use seven distinct receipts and the shortcut needs a visit from the far side',()=>{
  const s=fresh(),gate=rooms.court.doors[2],short=rooms.fans.doors[0]
  s.wins=[0,1,2,3,4,5,7]
  assert.equal(count(s),6)
  assert.ok(sealed(s,gate))
  s.wins.push(6)
  assert.ok(!sealed(s,gate))
  assert.ok(sealed(s,short))
  s.seen.push('tide')
  assert.ok(!sealed(s,short))
  const g=new Game()
  assert.equal(g.travel('sun'),false)
  g.enter('east');assert.equal(g.travel('pier'),false)
  g.retreat()
  assert.equal(g.room.id,'pier')
  assert.equal(g.travel('east'),false)
})

test('mailbox save, retry after defeat and reload preserve the upper shaft checkpoint',()=>{
  let data
  const g=new Game({...fresh(),at:'climb',wins:[0,1,5]}, {save:s=>data=JSON.stringify(s)})
  g.enter('climb','right')
  g.p.x=g.room.lanterns[1];g.p.hp=2
  g.step(keys({talk:true}))
  assert.equal(g.p.hp,hpCap(g.save))
  assert.deepEqual(g.save.point,[1480,516])
  g.die();g.retry()
  const copy=new Game(restore(JSON.parse(data)))
  assert.equal(copy.save.deaths,1)
  assert.equal(copy.p.y,516)
  assert.equal(copy.p.x,1480)
  assert.ok(copy.p.floor)
  assert.equal(restore({version:0,at:'pier'}),null)
  assert.equal(restore({version:1,at:'missing'}),null)
  assert.deepEqual(restore({...fresh(),wins:[0,1,1,4,-2,100,'a']}).wins,[0,1,4])
})

test('rehearsals have boosted health, do not mutate story progress or store arena position',()=>{
  const original={...fresh(),at:'court',wins:[0,1],film:[0,1],seen:['pier','east','court']}
  const before=structuredClone(original)
  const g=new Game(original,{practice:0,save:()=>assert.fail('story write from practice')})
  assert.equal(g.boss.max,Math.round(cast[0].hp*1.2))
  assert.equal(g.travel('pier'),false)
  g.die();g.retry();g.win()
  assert.equal(g.mode,'result')
  assert.deepEqual(original,before)
})

test('the game is frozen while a pause, map or guide is open',()=>{
  const ui=new Controller();ui.write=()=>{};ui.play(fresh())
  ui.tick(keys({pause:true}))
  const t=ui.game.t
  assert.equal(ui.pane,'pause')
  ui.choose(1)
  assert.equal(ui.pane,'map')
  for(let i=0;i<60;i++)ui.tick(empty)
  ui.back();ui.choose(2)
  assert.equal(ui.pane,'guide')
  for(let i=0;i<60;i++)ui.tick(empty)
  ui.back();ui.back()
  assert.equal(ui.game.t,t)
  ui.tick(empty)
  assert.ok(ui.game.t>t)
})

test('all 20 locations are reachable with directional map controls, including bends',()=>{
  const points=mapPoints.flat()
  for(let start=0;start<points.length;start++){
    const seen=new Set([start])
    for (const i of seen){
      for(const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0]]){
        const j=mapNeighbor(i,dx,dy)
        if(j===i)continue
        assert.ok((points[j][0]-points[i][0])*dx+(points[j][1]-points[i][1])*dy>0)
        seen.add(j)
      }
    }
    assert.equal(seen.size,20)
  }
  const left=id=>route[mapNeighbor(route.indexOf(id),-1,0)]
  assert.equal(left('bamboo'),'dog')
  assert.equal(left('king'),'wall')
  assert.equal(left('owl'),'king')
})

test('album tracks each strip, holds back the group until a finale, exports only by choice',()=>{
  const ui=new Controller();ui.write=()=>{}
  const s={...fresh(),film:[4,0]}
  ui.play(s);ui.askPause()
  ui.choose(ui.menu.indexOf('合照底片'))
  assert.equal(ui.shot,0)
  ui.selectPhoto(-1)
  assert.equal(ui.shot,8)
  assert.deepEqual(ui.menu,['下一张','返回'])
  assert.ok(unlocked(s,4)&&!unlocked(s,1)&&!unlocked(s,8))
  s.film=cast.map((_,i)=>i)
  assert.ok(!unlocked(s,8))
  s.endings.push(0)
  assert.ok(unlocked(s,8))
  const downloads=[],faces=new Set()
  ui.download=async(...args)=>downloads.push(args)
  for(let k=0;k<4;k++){ui.choose(0);faces.add(ui.mood)}
  assert.equal(faces.size,4)
  assert.equal(downloads.length,0)
  ui.choose(1)
  assert.deepEqual(downloads,[[8,3]])
  ui.back();assert.equal(ui.pane,'pause')
  ui.back();assert.equal(ui.pane,'')
})

test('toggling gentle mode keeps damage and disqualifies that rematch from best times',()=>{
  const ui=new Controller()
  ui.write=()=>{}
  ui.audio={effect:()=>{},setVolume:()=>{}}
  ui.progress={...fresh(),wins:[0]}
  ui.play(ui.progress,0)
  ui.game.p.hp=2
  ui.sel=5
  ui.changeSettings(1);assert.equal(ui.game.p.hp,5)
  ui.changeSettings(1);assert.equal(ui.game.p.hp,2)
  ui.game.win();ui.detectMode()
  assert.deepEqual(ui.progress.best,{})
  ui.rematch()
  assert.equal(ui.game.assisted,false)
  ui.game.fightTime=12.345
  ui.game.win();ui.detectMode()
  assert.equal(ui.progress.best[0],12.35)
})

for(let i=0;i<cast.length;i++)test(cast[i].name+' can be beaten by reacting, cannot be beaten by a fixed attack rhythm in a new arena',()=>{
  const g=arena(i),phases=new Set(), transitions=new Set()
  const result=tape(g,fight,90,stopFight,g=>{
    phases.add(g.boss.phase)
    if(g.boss.state==='shift'){
      transitions.add(g.boss.phase)
      assert.equal(g.zones.length+g.shots.length,0)
    }
  })
  assert.equal(result.mode,'gift')
  assert.equal(g.boss.hp,0)
  assert.equal(phases.size,cast[i].moves.length)
  if(i===7)assert.deepEqual([...transitions],[1,2])
  for(const right of [false,true])for(const k of [3,6,10,18]){
    const still=tape(arena(i),(_,n)=>({right,hit:pulse(n,k)}),60,stopFight)
    assert.notEqual(still.mode,'gift',JSON.stringify({right,k}))
  }
})

for(const [order,ending] of [['west',1],['east',0]])test('from title to credits, '+order+' first, ending '+ending,()=>{
  const result=journey({order,ending})
  assert.equal(result.mode,'end')
  assert.equal(result.save.film.length,8)
  assert.equal(result.save.wins.length,8)
  assert.deepEqual(result.save.endings,[ending])
  assert.equal(result.save.wins[1],order==='east'?1:2)
  assert.equal(result.save.at,'sun')
  assert.deepEqual([...result.save.seen].sort(),[...storyRoute].sort())
  assert.ok(result.stats.parries>0)
})
