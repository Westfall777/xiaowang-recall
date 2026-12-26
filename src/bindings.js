import { actions } from './core.js'

export const captions={
  left:'向左',right:'向右',up:'向上',down:'向下',jump:'跳跃',hit:'挥笔',
  dash:'冲刺',heal:'凝神',cast:'瞪眼',talk:'交互',map:'城图',pause:'暂停'
}
const arrows=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown']
const keys={
  left:['ArrowLeft'],right:['ArrowRight'],up:['ArrowUp'],down:['ArrowDown'],
  jump:['KeyZ','Space'],hit:['KeyX'],dash:['KeyC','Shift'],heal:['KeyA'],cast:['KeyS'],
  talk:['KeyE','Enter'],map:['Tab','KeyM'],pause:['Escape']
}
const wasd={...keys,left:['KeyA',arrows[0]],right:['KeyD',arrows[1]],up:['KeyW',arrows[2]],down:['KeyS',arrows[3]],
  jump:['KeyK','Space'],hit:['KeyJ'],dash:['KeyL','Shift'],heal:['KeyU'],cast:['KeyI']}
const pad={
  left:['Pad14'],right:['Pad15'],up:['Pad12'],down:['Pad13'],
  jump:['Pad0'],hit:['Pad2'],dash:['Pad7','Pad4'],heal:['Pad1'],cast:['Pad3'],
  talk:['Pad5'],map:['Pad8'],pause:['Pad9']
}
const padLabels=['A','B','X','Y','LB','RB','LT','RT','View','Start','L3','R3','↑','↓','←','→']
const keyNames={
  ArrowLeft:'←',ArrowRight:'→',ArrowUp:'↑',ArrowDown:'↓',Space:'空格',Escape:'Esc',Tab:'Tab',
  Shift:'Shift',Enter:'回车',Backspace:'退格',Delete:'Del',Insert:'Ins',Home:'Home',End:'End',PageUp:'PgUp',PageDown:'PgDn',
  Backquote:'`',Minus:'-',Equal:'=',BracketLeft:'[',BracketRight:']',Backslash:'\\',Semicolon:';',Quote:"'",Comma:',',Period:'.',Slash:'/',
  NumpadAdd:'Num+',NumpadSubtract:'Num-',NumpadMultiply:'Num*',NumpadDivide:'Num/',NumpadDecimal:'Num.',
  Mouse0:'鼠标左',Mouse1:'鼠标中',Mouse2:'鼠标右'
}
export function normalize(code){
  if(code==='ShiftLeft'||code==='ShiftRight')return 'Shift'
  return code==='NumpadEnter'?'Enter':code
}
export function keyName(code){
  if(!code)return '—'
  if(code.startsWith('Pad'))return padLabels[Number(code.slice(3))]
  if(Object.hasOwn(keyNames,code))return keyNames[code]
  return code.replace(/^(Key|Digit)/,'').replace('Numpad','Num')
}
export function supported(code,isPad=false){
  if(typeof code!=='string')return false
  return isPad?/^Pad([0-9]|1[0-5])$/.test(code):
    Object.hasOwn(keyNames,code)||/^(Key[A-Z]|Digit[0-9]|Numpad[0-9])$/.test(code)
}
export function layout(o,isPad=false){
  if(isPad)return o.padKeys||pad
  return o.customKeys&&!o.preset?o.customKeys:o.alt?wasd:keys
}
export function validLayout(map,isPad=false){
  const seen=new Set()
  return !!map&&actions.every(k=>{
    const row=map[k]
    return Array.isArray(row)&&row.length>=1&&row.length<=2&&row.every(code=>{
      if(!supported(code,isPad)||seen.has(code)||code==='Escape'&&k!=='pause')return false
      seen.add(code)
      return true
    })
  })
}
export function readBindings(prefs){
  const safe={}
  if(validLayout(prefs.customKeys)){
    safe.customKeys=prefs.customKeys
    if(prefs.preset===true)safe.preset=true
  }
  if(validLayout(prefs.padKeys,true))safe.padKeys=prefs.padKeys
  return safe
}
export function cycleLayout(o,delta){
  const current=o.customKeys&&!o.preset?2:o.alt?1:0
  const n=o.customKeys?3:2,next=(current+delta+n)%n
  if(next===2)delete o.preset
  else{
    if(o.customKeys)o.preset=true
    o.alt=next===1
  }
}
export function owner(map,code){
  return actions.find(k=>map[k].includes(code))
}
export function planBinding(map,k,slot,code,isPad=false){
  const prev=map[k][slot],other=owner(map,code)
  if(!supported(code,isPad)||code==='Escape'&&k!=='pause')return {error:'这个键已保留，请换一个键'}
  if(prev===code)return {same:true}
  const next={...map,[k]:map[k].slice()}
  if(other){
    if(other!==k)next[other]=map[other].slice()
    const i=next[other].indexOf(code)
    if(prev&&prev!=='Escape')next[other][i]=prev
    else{
      if(k===other)return {error:'主键和副键需要不同'}
      if(next[other].length===1)return {error:'请先给「'+captions[other]+'」换一个主键'}
      next[other].splice(i,1)
    }
  }
  next[k][slot]=code
  if(!validLayout(next,isPad))return {error:'请换一个可用的按键'}
  return {next,other,prev,code}
}
// Keep menu controls reachable even when arrows or Enter are assigned to attacks.
const rescue={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',Enter:'talk',Escape:'pause'}
export function keyAction(o,code,menu=false){
  if((menu||code==='Escape')&&Object.hasOwn(rescue,code))return rescue[code]
  return owner(layout(o),code)
}
export function menuNames(o){
  const map=layout(o)
  if(!navigation.has(map)){
    const names={...primaryNames(map)}
    for(const [k,backup] of Object.entries({left:'←',right:'→',up:'↑',down:'↓',jump:'回车',talk:'回车',pause:'Esc'})){
      const code=map[k].find(c=>!c.startsWith('Mouse')&&keyAction(o,c,true)===k)
      names[k]=code?keyName(code):backup
    }
    navigation.set(map,names)
  }
  return navigation.get(map)
}
const navigation=new WeakMap()
const cache=new WeakMap()
export function primaryNames(map){
  if(!cache.has(map))cache.set(map,Object.fromEntries(actions.map(k=>[k,keyName(map[k][0])])))
  return cache.get(map)
}
