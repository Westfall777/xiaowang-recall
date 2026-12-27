import { strict as assert } from 'node:assert'
import test from 'node:test'
import { actions,readPad } from '../src/core.js'
import { Controller } from '../src/controller.js'
import { Game,fresh } from '../src/game.js'
import { cycleLayout,keyAction,keyName,layout,menuNames,normalize,planBinding,primaryNames,readBindings,supported,validLayout } from '../src/bindings.js'
import { OPTIONS } from '../src/saves.js'

test('new keyboard defaults and reset use the same twelve commands, new normal saves have five slots',()=>{
  const ui=new Controller()
  const expected={left:['KeyA'],right:['KeyD'],up:['KeyW'],down:['KeyS'],jump:['KeyK'],hit:['KeyJ'],
    dash:['KeyL','Shift'],heal:['KeyU'],cast:['KeyI'],talk:['KeyE','Enter'],map:['Tab','KeyM'],pause:['Escape']}
  assert.deepEqual(layout(ui.options),expected)
  assert.deepEqual(layout({}),expected)
  assert.equal(new Game(fresh()).p.hp,5)
  ui.input={clear(){},last:'keyboard'}
  ui.write=()=>true
  ui.options.alt=false
  ui.show('bindings')
  ui.editor.start(6,2);ui.editor.confirm(true)
  assert.deepEqual(layout(ui.options),expected)
})
test('legacy directions, WASD, common shortcuts and normalized physical keys remain available',()=>{
  for(const alt of [false,true]){
    const o={alt}
    assert.ok(validLayout(layout(o)))
    assert.equal(keyAction(o,'ArrowLeft'),alt?undefined:'left')
    assert.equal(keyAction(o,'KeyA'),alt?'left':'heal')
    assert.equal(keyAction(o,alt?'KeyK':'KeyZ'),'jump')
    for(const [code,k] of [['ShiftLeft','dash'],['ShiftRight','dash'],['Space',alt?undefined:'jump'],['Enter','talk'],['NumpadEnter','talk'],['KeyM','map']]){
      assert.equal(keyAction(o,normalize(code)),k)
    }
  }
  assert.equal(validLayout(layout({},true),true),true)
  assert.deepEqual(readBindings({alt:true}),{})
})
test('all reassignment pairs keep one or two unique valid keys per command, without editing presets',()=>{
  for(const [map,pad] of [[layout({alt:false}),false],[layout({alt:true}),false],[layout({},true),true]]){
    const before=structuredClone(map)
    const codes=Object.values(map).flat().concat(pad?['Pad6']:['KeyQ','Mouse0','Numpad7','Digit8','Period','KeyF'])
    for(const k of actions)for(const slot of [0,1])for(const code of codes){
      const result=planBinding(map,k,slot,code,pad)
      if(result.error){
        assert.ok(code==='Escape'||(!map[k][slot]||map[k][slot]==='Escape')&&
          (map[k].includes(code)||Object.values(map).some(v=>v.length===1&&v[0]===code)))
      }else if(!result.same){
        assert.equal(result.next[k][slot],code)
        assert.ok(validLayout(result.next,pad))
        assert.equal(Object.values(result.next).flat().filter(s=>s===code).length,1)
      }else assert.equal(map[k][slot],code)
    }
    assert.deepEqual(map,before)
  }
})
test('conflict can move an alias and never silently orphan an action',()=>{
  const map=layout({alt:false})
  const p=planBinding(map,'hit',1,'Space')
  assert.equal(p.other,'jump')
  assert.deepEqual(p.next.jump,['KeyZ'])
  assert.equal(keyAction({customKeys:p.next},'Space'),'hit')
  assert.ok(planBinding(map,'jump',1,'Space').same)
  assert.ok(planBinding(map,'left',1,'KeyX').error)
  const q=planBinding(map,'hit',0,'KeyZ')
  assert.deepEqual(q.next.jump,['KeyX','Space'])
  assert.deepEqual(q.next.hit,['KeyZ'])
})
test('bad preferences fall back per device and reserved buttons never overwrite safe bindings',()=>{
  const map=layout({alt:false}),padKeys=layout({},true)
  for(const row of [['KeyX'],['AltLeft'],['MetaLeft'],[],['Pad0'],['F11'],['toString'],['KeyQ','Space','KeyW'],[null],{}]){
    assert.deepEqual(readBindings({customKeys:{...map,jump:row},padKeys,preset:true}),{padKeys})
  }
  assert.deepEqual(readBindings({customKeys:map,padKeys:{...padKeys,hit:['Pad16']}}),{customKeys:map})
  assert.equal(supported('Escape'),true)
  assert.equal(supported('F11'),false)
  assert.equal(keyName('Numpad0'),'Num0')
})
test('changing presets and returning to a saved layout keeps custom codes and emergency menu input',()=>{
  const o={customKeys:{...layout({alt:false}),jump:['Mouse0'],hit:['Enter'],talk:['KeyQ'],pause:['KeyP']}}
  assert.equal(keyAction(o,'Enter'),'hit')
  assert.equal(keyAction(o,'Enter',true),'talk')
  assert.equal(keyAction(o,'Escape'),'pause')
  assert.equal(primaryNames(layout(o)).jump,'鼠标左')
  assert.equal(menuNames(o).jump,'回车')
  assert.equal(primaryNames(layout(o)).hit,'回车')
  for(const expected of ['KeyZ','KeyK','Mouse0']){
    cycleLayout(o,1)
    assert.equal(layout(o).jump[0],expected)
  }
  cycleLayout(o,-1)
  assert.equal(layout(o).jump[0],'KeyK')
  assert.equal(readBindings(o).customKeys.jump[0],'Mouse0')
})
function makeEditor(){
  const ui=new Controller(),saved=[]
  ui.input={clear(){},last:'keyboard'}
  ui.options.alt=false
  ui.progress=fresh()
  ui.write=(name,data)=>{assert.equal(name,OPTIONS);saved.push(structuredClone(data));return true}
  ui.show('bindings')
  return [ui,ui.editor,saved]
}
test('capture times out safely, conflict confirmation is atomic, reset only changes one device',()=>{
  const [ui,e,saved]=makeEditor()
  const story=structuredClone(ui.progress)
  e.start(4,0);e.record('F11')
  assert.ok(e.capture&&e.error)
  ui.t+=16;e.update({})
  assert.equal(e.capture,false)
  e.start(4,0);e.record('KeyX');e.update({talk:true})
  assert.equal(saved.length,0)
  e.start(4,0);e.record('KeyX');e.update({right:true});e.update({talk:true})
  assert.equal(saved.length,1)
  assert.equal(layout(ui.options).jump[0],'KeyX')
  e.start(6,0);e.start(5,0);e.record('Pad6')
  assert.equal(layout(ui.options,true).hit[0],'Pad6')
  e.start(6,2);e.confirm(true)
  assert.equal(layout(ui.options,true).hit[0],'Pad2')
  assert.equal(layout(ui.options).jump[0],'KeyX')
  assert.deepEqual(ui.progress,story)
})
test('editing a preset cannot silently replace the saved custom layout',()=>{
  const [ui,e,saved]=makeEditor()
  e.start(5,0);e.record('KeyJ')
  cycleLayout(ui.options,1)
  e.start(5,0);e.record('KeyQ')
  assert.equal(e.dialog.title,'替换自定义布局')
  e.cancel()
  assert.equal(ui.options.customKeys.hit[0],'KeyJ')
  assert.equal(saved.length,1)
  e.start(5,0);e.record('KeyZ')
  e.confirm(true)
  assert.equal(e.dialog.title,'替换自定义布局')
  assert.equal(saved.length,1)
  e.confirm(true)
  assert.equal(saved.length,2)
  assert.equal(layout(ui.options).hit[0],'KeyZ')
  assert.equal(layout(ui.options).jump[0],'KeyX')
})

test('remapped dash and upward strike survive hit stop near a mailbox with no interaction',()=>{
  const o={customKeys:{...layout({alt:false}),up:['KeyW'],hit:['KeyJ'],dash:['KeyL'],talk:['KeyF']}}
  const held=(...codes)=>Object.fromEntries(codes.map(c=>[keyAction(o,c),true]))
  for(const hitStop of [0,.042]){
    const game=new Game({...fresh(),point:[262,589]})
    game.foes=[]
    game.p.x=262
    game.step()
    assert.equal(game.prompt.type,'rest')
    game.hitStop=hitStop
    const dash=held('KeyL'),strike=held('KeyW','KeyJ')
    game.step(readPad(dash,{}));game.step(readPad(strike,dash));game.step(readPad({},strike))
    for(let i=0;i<Math.round((.180+hitStop)*120);i++)game.step()
    assert.equal(game.stats.dashes,1)
    assert.equal(game.p.attack.dir,'up')
    assert.ok(!game.p.rest)
    assert.equal(game.mode,'play')
  }
})
