import { W,H,readPad,actions } from './core.js'
import { normalize,keyAction,layout,primaryNames,menuNames } from './bindings.js'

const touchNames={left:'左',right:'右',up:'上',down:'下',hit:'挥',jump:'跳',heal:'回',cast:'瞪',dash:'冲',talk:'读',map:'图',pause:'停'}

export const touchControls=[
  ['left',74,558,49],['right',247,558,49],['up',160,471,48],['down',160,638,48],
  ['hit',1189,485,57],['jump',1090,599,56],['dash',1198,639,43],
  ['heal',963,630,39],['cast',1055,452,40],['talk',1155,330,37],
  ['map',1113,49,31],['pause',1210,49,31]
]
export class Input {
  constructor(canvas,options,hook) {
    this.canvas=canvas;this.opts=options;this.hook=hook
    this.hardware={};this.prev={};this.sticky={};this.pointers=new Map()
    this.testing=new Map()
    this.padHeld=new Set();this.suppressed=new Set()
    this.last='keyboard';this.touchMode=matchMedia('(pointer:coarse)').matches
    if(this.touchMode)this.last='touch'
    const unlock=()=>this.hook.unlock()
    window.addEventListener('keydown',e=>{
      const editor=this.hook.editor()
      const code=normalize(e.code)
      if(editor?.testing){
        if(e.ctrlKey||e.metaKey||e.altKey)return
        e.preventDefault()
        if(code==='Escape')editor.cancel()
        else if(!e.repeat)this.testing.set(e.code,code)
        return
      }
      if(editor?.capture){
        if(!e.ctrlKey&&!e.metaKey&&!e.altKey)e.preventDefault()
        if(!e.repeat){
          unlock()
          this.last='keyboard';this.touchMode=false
          editor.record(e.ctrlKey||e.metaKey||e.altKey?'':code)
        }
        return
      }
      if(e.ctrlKey||e.metaKey)return
      const action=keyAction(this.opts,code,this.hook.inMenu())
      if((code==='KeyF'&&!action)||(e.altKey&&code==='Enter')){
        e.preventDefault()
        if(!e.repeat)this.hook.fullscreen()
        return
      }
      if(!action||e.altKey)return
      e.preventDefault()
      if(e.repeat)return
      unlock()
      this.last='keyboard';this.touchMode=false
      this.hardware[e.code]=action;this.sticky[action]=true
    })
    window.addEventListener('keyup',e=>{delete this.hardware[e.code];this.testing.delete(e.code)})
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
    // Mouse button chords share a pointer id. Track each physical button separately.
    canvas.addEventListener('mousedown',e=>{
      if(e.button>2)return
      e.preventDefault()
      unlock()
      const [x,y]=xy(e)
      if(e.button===0&&this.hook.click(x,y))return
      const editor=this.hook.editor(),code='Mouse'+e.button
      if(editor?.testing){this.testing.set(code,code);return}
      if(editor?.capture&&!editor.pad){editor.record(code);return}
      const action=keyAction(this.opts,code)
      if(action&&(!this.hook.inMenu()||this.hook.canClose(action))){
        this.last='keyboard';this.touchMode=false
        this.hardware[code]=action;this.sticky[action]=true
      }
    })
    window.addEventListener('mouseup',e=>{
      const code='Mouse'+e.button
      delete this.hardware[code];this.testing.delete(code)
    })
    canvas.addEventListener('pointerdown', e=>{
      if(e.pointerType==='mouse')return
      e.preventDefault()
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
  clear(){
    this.hardware={};this.prev={};this.sticky={};this.pointers.clear()
    // A held confirmation button must not become the binding or confirm a dialog.
    this.testing.clear()
    this.suppressed=new Set(this.padHeld)
  }
  poll(){
    const now={...this.sticky}
    for(const v of Object.values(this.hardware))now[v]=true
    for(const v of this.pointers.values())if(v)now[v]=true
    this.sticky={}
    const pad=Array.from(navigator.getGamepads?.()||[]).find(p=>p?.connected)
    const editor=this.hook.editor()
    if(!pad&&!this.padHeld.size&&!editor){
      const result=readPad(now,this.prev)
      this.prev=now
      return result
    }
    const held=new Set()
    if(pad)for(let i=0;i<16;i++)if(pad.buttons[i]?.pressed)held.add('Pad'+i)
    const fresh=[...held].find(code=>!this.padHeld.has(code))
    this.padHeld=held
    for(const code of this.suppressed)if(!held.has(code))this.suppressed.delete(code)
    if(editor?.testing||editor?.capture){
      if(editor.capture&&editor.pad&&fresh){
        this.last='gamepad';this.touchMode=false
        editor.record(fresh)
      }
      this.prev={}
      return readPad({},{})
    }
    if(pad){
      const [x,y]=pad.axes
      const state={left:x<-.46,right:x>.46,up:y<-.53,down:y>.53}
      const map=layout(editor?{}:this.opts,true)
      for(const action of actions)if(state[action]||map[action].some(code=>held.has(code)&&!this.suppressed.has(code))){
        if(this.last!=='gamepad')this.hook.unlock()
        this.last='gamepad';this.touchMode=false;now[action]=true
      }
    }
    const padState=readPad(now,this.prev)
    this.prev=now
    return padState
  }
  get navNames(){return this.last==='keyboard'?menuNames(this.opts):this.names}
  get names(){
    return this.last==='touch'?touchNames:primaryNames(layout(this.opts,this.last==='gamepad'))
  }
}
