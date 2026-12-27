import test from 'node:test'
import assert from 'node:assert/strict'
import { Controller } from '../src/controller.js'
import { Sound } from '../src/audio.js'
import { cast } from '../src/cast.js'

test('每位主线首领都有独立招式表',()=>{
  const used=new Set()
  for(const b of cast.slice(0,8)){
    const unique=new Set(b.moves.flat())
    assert.ok(unique.size>=2)
    for(const move of unique){
      assert.ok(!used.has(move),b.name+' duplicates '+move)
      used.add(move)
    }
  }
})

test('区域切换配乐，暂停压低音量，末阶段加强',()=>{
  const ui=new Controller()
  assert.equal(ui.soundtrack(),'lanterns')
  ui.pane=null
  for(const [id,cue] of [['pier','lanterns'],['wall','ridge'],['climb','tide']]){
    ui.game={room:{id,floor:589},p:{y:282},mode:'play'}
    assert.equal(ui.soundtrack(),cue)
    assert.equal(ui.soundScene(),'high')
  }
  for(const [id,cue] of [[0,'duel'],[2,'hound'],[7,'press']]){
    ui.game.boss={id,phase:1}
    assert.equal(ui.soundtrack(),cue)
    assert.equal(ui.soundScene(),'final')
  }
  ui.pane='map'
  assert.equal(ui.soundScene(),'quiet')
  assert.equal(ui.soundtrack(),'press')
})
test('新曲未解码时保留当前配乐，往返和暂停继续使用同一播放源',()=>{
  const param=()=>({setTargetAtTime(value,t,fade){this.target=value;assert.ok(fade>0)},cancelScheduledValues(){}})
  const track=()=>({buffer:{},bus:{gain:param()}})
  const music=new Sound({},{}),a=music.channels.ridge=track()
  let starts=0
  music.ctx={currentTime:2,createBufferSource:()=>({start(){starts++},connect(){}})}
  music.breeze={gain:param()};music.filter={frequency:param()}
  music.mix('ridge')
  assert.equal(a.bus.gain.target,1)
  music.mix('hound')
  assert.equal(a.bus.gain.target,1)
  const b=music.channels.hound=track()
  music.mix('hound')
  assert.equal(a.bus.gain.target,0)
  const base=b.bus.gain.target
  music.mix('hound','quiet')
  assert.ok(b.bus.gain.target<base)
  music.mix('hound','final')
  assert.ok(b.bus.gain.target>base)
  music.mix('ridge')
  assert.equal(b.bus.gain.target,0)
  assert.equal(starts,2)
})
