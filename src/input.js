import { W,H,readPad,actions } from './core.js'

const standard={left:'ArrowLeft',right:'ArrowRight',up:'ArrowUp',down:'ArrowDown',jump:'KeyZ',hit:'KeyX',dash:'KeyC',heal:'KeyA',cast:'KeyS'}
const letter={left:'KeyA',right:'KeyD',up:'KeyW',down:'KeyS',jump:'KeyK',hit:'KeyJ',dash:'KeyL',heal:'KeyU',cast:'KeyI'}
const common={talk:'KeyE',map:'Tab',pause:'Escape'}
const label={ArrowLeft:'←',ArrowRight:'→',ArrowUp:'↑',ArrowDown:'↓',Escape:'Esc',Tab:'Tab'}
const padNames={left:'←',right:'→',up:'↑',down:'↓',jump:'A',hit:'X',dash:'RT',heal:'B',cast:'Y',talk:'RB',map:'View',pause:'Start'}
const touchNames={left:'左',right:'右',up:'上',down:'下',hit:'挥',jump:'跳',heal:'回',cast:'瞪',dash:'冲',talk:'读',map:'图',pause:'停'}

const keyLabels=[standard,letter].map(scheme=>{
  const map={...scheme,...common}
  return Object.freeze(Object.fromEntries(actions.map(k=>[k,label[map[k]]||map[k].replace('Key','')])))
})
export function labels(isAlt=false,device='keyboard'){
  if(device==='touch')return touchNames
  if(device==='gamepad')return padNames
  return keyLabels[isAlt?1:0]
}
export const touchControls=[
  ['left',74,558,49],['right',247,558,49],['up',160,471,48],['down',160,638,48],
  ['hit',1189,485,57],['jump',1090,599,56],['dash',1198,639,43],
  ['heal',963,630,39],['cast',1055,452,40],['talk',1155,330,37],
  ['map',1113,49,31],['pause',1210,49,31]
]
const isCommon=code=>['Space','Enter','NumpadEnter','ShiftLeft','ShiftRight','KeyM'].includes(code)
function keyFor(code,alt) {
  if(isCommon(code))return ({Space:'jump',Enter:'talk',NumpadEnter:'talk',ShiftLeft:'dash',ShiftRight:'dash',KeyM:'map'})[code]
  return actions.find(k=>common[k]===code||(alt?letter:standard)[k]===code||k.length<=5&&standard[k]===code&&code.startsWith('Arrow'))
}
export class Input {
  constructor(canvas,options,hook) {
    this.canvas=canvas;this.opts=options;this.hook=hook
    this.hardware={};this.prev={};this.sticky={};this.pointers=new Map()
    this.last='keyboard';this.touchMode=matchMedia('(pointer:coarse)').matches
    if(this.touchMode)this.last='touch'
    const unlock=()=>this.hook.unlock()
    window.addEventListener('keydown',e=>{
      if(e.ctrlKey||e.metaKey)return
      if(e.code==='KeyF'||(e.altKey&&e.code==='Enter')){
        e.preventDefault()
        if(!e.repeat)this.hook.fullscreen()
        return
      }
      const action=keyFor(e.code,this.opts.alt)
      if(!action)return
      e.preventDefault()
      if(e.repeat)return
      unlock()
      this.last='keyboard';this.touchMode=false
      this.hardware[e.code]=action;this.sticky[action]=true
    })
    window.addEventListener('keyup',e=>{delete this.hardware[e.code]})
    window.addEventListener('blur',()=>{this.clear();this.hook.blur()})
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden){this.clear();this.hook.blur()}
    })
    const xy=e=>{
      const b=canvas.getBoundingClientRect()
      return [(e.clientX-b.left)*W/b.width,(e.clientY-b.top)*H/b.height]
    }
    const touch=(x,y)=>{
      let best=null,dist=Infinity
      for(const [k,cx,cy,r] of touchControls){
        const d=Math.hypot(x-cx,y-cy)
        if(d<r+20&&d<dist){best=k;dist=d}
      }
      return best
    }
    canvas.addEventListener('pointerdown', e=>{
      e.preventDefault()
      if(e.button>0)return
      unlock()
      const [x,y]=xy(e)
      if(e.pointerType==='touch'){this.last='touch';this.touchMode=true}
      if(this.hook.click(x,y))return
      if(!this.touchMode||!this.hook.canMove())return
      canvas.setPointerCapture(e.pointerId)
      const k=touch(x,y)
      if(k){this.pointers.set(e.pointerId,k);this.sticky[k]=true}
    })
    canvas.addEventListener('pointermove',e=>{
      const [x,y]=xy(e)
      if(e.pointerType!=='touch'){
        canvas.style.cursor=this.hook.hover(x,y)?'pointer':'default'
      }else if(this.pointers.has(e.pointerId))this.pointers.set(e.pointerId,touch(x,y))
    })
    for(const ev of ['pointercancel','pointerup','lostpointercapture'])
      canvas.addEventListener(ev,e=>this.pointers.delete(e.pointerId))
    canvas.addEventListener('contextmenu',e=>e.preventDefault())
  }
  clear(){this.hardware={};this.prev={};this.sticky={};this.pointers.clear()}
  poll(){
    const now={...this.sticky}
    for(const v of Object.values(this.hardware))now[v]=true
    for(const v of this.pointers.values())if(v)now[v]=true
    this.sticky={}
    const pad=Array.from(navigator.getGamepads?.()||[]).find(p=>p?.connected)
    if(pad) {
      const [x,y]=pad.axes, b=i=>!!pad.buttons[i]?.pressed
      const state={
        left:b(14)||x<-.46,right:b(15)||x>.46,up:b(12)||y<-.53,down:b(13)||y>.53,
        jump:b(0),hit:b(2),dash:b(7)||b(4),cast:b(3),heal:b(1),talk:b(5),map:b(8),pause:b(9)
      }
      for(const action of actions)if(state[action]){
        if(this.last!=='gamepad')this.hook.unlock()
        this.last='gamepad';this.touchMode=false;now[action]=true
      }
    }
    const padState=readPad(now,this.prev)
    this.prev=now
    return padState
  }
  get names(){return labels(this.opts.alt,this.last)}
}
