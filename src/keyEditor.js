import { actions } from './core.js'
import { captions,layout,planBinding,keyName } from './bindings.js'
import { OPTIONS } from './saves.js'
import { C } from './paint.js'

const wrap=(i,n)=>(i+n)%n
const rows=6,tools=['切换设备','按键测试','恢复默认','完成']
const slotName=col=>col%2?'副键':'主键'
const keyboardTitle=o=>o.customKeys&&!o.preset?'自定义':o.alt?'WASD':'方向键'
export class KeyEditor {
  constructor(ui){
    this.ui=ui
    this.pad=ui.input.last==='gamepad'
    this.row=0;this.col=0
    this.focusKey=actions[0]
    this.capture=false;this.dialog=null;this.testing=false
    this.tip='';this.until=0
  }
  get map(){return layout(this.ui.options,this.pad)}
  get label(){
    if(this.testing)return '按键测试，Esc 返回'
    if(this.dialog)return this.dialog.title+' '+(this.dialog.yes?this.dialog.ok:'取消')
    if(this.row===rows)return tools[this.col]
    return captions[this.focusKey]+' '+slotName(this.col)+' '+(this.capture?'请按下新键':keyName(this.map[this.focusKey][this.col%2]))
  }
  select(row,col){
    this.row=row;this.col=col
    if(row<rows)this.focusKey=actions[row+(col>=2?rows:0)]
  }
  notice(text){
    this.tip=text;this.until=this.ui.t+2.2
  }
  clearInput(){
    this.ui.input.clear()
    this.ui.areas=[]
  }
  cancel(){
    if(!this.capture&&!this.dialog&&!this.testing){this.ui.back();return}
    this.capture=false;this.dialog=null;this.testing=false;this.error=''
    this.ui.sound('page')
    this.clearInput()
  }
  save(next,notice,confirmed=false){
    const o=this.ui.options
    if(!this.pad&&next&&o.preset&&o.customKeys&&!confirmed){
      this.dialog={title:'替换自定义布局',ok:'替换布局',next,
        body:'当前以「'+keyboardTitle(o)+'」为基础改键。',note:'继续将覆盖上次保存的自定义键位。'}
      this.clearInput()
      return
    }
    if(this.pad){
      if(next)o.padKeys=next
      else delete o.padKeys
    }else {
      delete o.preset
      if(next)o.customKeys=next
      else {delete o.customKeys;o.alt=true}
    }
    const saved=this.ui.write(OPTIONS,o)
    this.notice(saved?notice:'无法写入本机，按键仅本次生效')
    this.ui.sound('accept')
    this.clearInput()
  }
  unbind(){
    const k=this.focusKey
    this.capture=false
    this.save({...this.map,[k]:[this.map[k][0]]},'已清除「'+captions[k]+'」的副键')
  }
  record(code){
    if(code==='Escape'){this.cancel();return}
    if(code==='Backspace'&&this.col%2&&this.map[this.focusKey][1]){this.unbind();return}
    if(this.pad&&!code.startsWith('Pad')){this.error='请按手柄按钮，或按 Esc 取消';return}
    const k=this.focusKey,change=planBinding(this.map,k,this.col%2,code,this.pad)
    if(change.error){
      this.error=change.error
      this.ui.sound('empty');return
    }
    this.capture=false;this.error=''
    this.clearInput()
    if(change.same){this.notice('已保留原键');return}
    const {other,prev,next}=change
    if(other&&other!==k){
      const exchange=prev&&prev!=='Escape'
      this.dialog={title:'按键已被占用',ok:exchange?'交换按键':'移到此处',next,other,
        body:keyName(code)+' 已用于「'+captions[other]+'」',
        note:'修改后　'+captions[k]+'  '+next[k].map(keyName).join(' / ')+'　　 '+captions[other]+'  '+next[other].map(keyName).join(' / ')}
    }else this.save(next,'已保存　'+captions[k]+'  ·  '+next[k].map(keyName).join(' / '))
  }
  confirm(yes){
    if(!yes){this.cancel();return}
    const {next,other}=this.dialog
    this.dialog=null
    if(other){this.save(next,'两项按键已更新');return}
    this.save(next,next?'按键已更新':'已恢复默认按键',true)
  }
  start(row,col){
    this.select(row,col)
    this.ui.sound('page')
    this.clearInput()
    this.until=0
    if(row<rows){
      this.capture=true;this.error='';this.deadline=this.ui.t+15
      return
    }
    if(col===0){
      this.pad=!this.pad
      this.select(0,0)
    }else if(col===1){
      this.testing=true;this.heldSince=null
    }else if(col===2){
      this.dialog={title:'恢复默认按键',ok:'恢复默认',next:null,
        body:this.pad?'手柄将恢复为标准布局。':'键鼠将恢复为 WASD 和 J K L 布局。',
        note:'当前设备的自定义按键会清除，游戏进度不受影响。'}
    }else this.ui.back()
  }
  update(k){
    if(this.testing){
      const input=this.ui.input
      if(input.padHeld.has('Pad9')&&!input.suppressed.has('Pad9')){
        this.heldSince??=this.ui.t
        if(this.ui.t-this.heldSince>1)this.cancel()
      }else this.heldSince=null
      return
    }
    if(this.capture){
      if(this.ui.t>this.deadline){this.cancel();this.notice('未收到新按键，已保留原设置')}
      return
    }
    if(k.pause||k.hit){this.cancel();return}
    const dx=Number(!!k.right)-Number(!!k.left),dy=Number(!!k.down)-Number(!!k.up)
    if(dx||dy){
      this.ui.sound('nav')
      if(this.dialog)this.dialog.yes=!this.dialog.yes
      else this.select(wrap(this.row+dy,rows+1),wrap(this.col+dx,4))
    }
    if(k.talk||k.jump){
      if(this.dialog)this.confirm(this.dialog.yes)
      else this.start(this.row,this.col)
    }
  }
}

function chip(a,x,y,w,h,name,on,empty=false){
  a.rect(x-w/2,y-h/2,w,h,5,on?'#f1c889':empty?'#0b202d':'#163a47',on?'#fff0c9':empty?'#294651':'#52757c',on?2:1)
  a.text(name,x,y,20,on?'#201d19':empty?'#819ca5':C.paper,'center','body',w-13)
}
export function drawBindings(a,ui){
  const e=ui.editor,map=e.map
  const pressed=e.pad?ui.input.padHeld:new Set(ui.input.testing.values())
  a.sheet(109,34,1062,623)
  a.brush(e.testing?'按键测试':'自定义按键',640,88,48)
  a.rhythm(640,128,267)
  a.text(e.pad?'标准手柄':'键盘与鼠标',181,91,22,C.gold,'left')
  const mode=e.pad?(ui.options.padKeys?'自定义':'默认'):keyboardTitle(ui.options)
  a.text(mode+'  ·  '+(ui.storageOK?'自动保存':'仅本次有效'),1098,91,18,C.teal,'right')
  for(let i=0;i<2;i++){
    const x=217+i*480
    a.text('动作',x+12,158,17,C.grey,'left')
    for(let s=0;s<2;s++)a.text(slotName(s),x+243+s*115,158,17,C.grey)
  }
  for(let i=0;i<actions.length;i++){
    const side=i>=rows?1:0,row=i%rows,k=actions[i],x=217+side*480,y=209+row*51
    const active=e.testing?map[k].some(code=>pressed.has(code)):k===e.focusKey
    a.rect(x-23,y-23,448,46,5,active?'#245051':'#102e3b')
    if(active)a.diamond(x-6,y,4,C.gold)
    a.text(captions[k],x+12,y,22,active?C.gold:C.paper,'left')
    for(let s=0;s<2;s++){
      const code=map[k][s],cx=x+243+s*115,col=side*2+s
      chip(a,cx,y,102,36,keyName(code),e.testing?pressed.has(code):e.row===row&&e.col===col,!code)
      ui.area(cx-55,y-23,110,46,()=>e.start(row,col),()=>e.select(row,col))
    }
    ui.area(x-23,y-23,208,46,()=>e.start(row,side*2),()=>e.select(row,side*2))
  }
  if(e.testing){
    ui.areas=[]
    a.text(e.pad?'按下手柄按钮，查看对应的动作。长按 Start 一秒可退出。':'按住键盘或鼠标按键，对应动作会亮起。可以同时按多个键。',640,523,20,C.teal)
    chip(a,640,589,218,49,'结束测试',true)
    ui.area(531,563,218,52,()=>e.cancel())
    a.text('Esc  返回',640,686,18,C.grey)
    return
  }
  const hint=e.pad?'左摇杆始终可移动。选择键位后，按下新的手柄按钮。':'选择主键或副键，再按新键。Esc 始终可以暂停或返回。'
  a.text(e.until>ui.t?e.tip:hint,640,523,20,e.until>ui.t?C.gold:C.teal)
  const names=[e.pad?'切换到键鼠':'切换到手柄','按键测试','恢复默认','完成']
  names.forEach((name,i)=>{
    const x=280+i*240
    chip(a,x,589,214,49,name,e.row===rows&&e.col===i)
    ui.area(x-108,563,216,52,()=>e.start(rows,i),()=>e.select(rows,i))
  })
  a.text(ui.input.last==='gamepad'?'十字键  选择       A  确认       X  返回':'方向键  选择       回车  确认       Esc  返回',640,686,18,C.grey)
  a.text('‹  返回',29,50,19,C.paper,'left')
  ui.area(7,8,110,65,()=>ui.back())
  if(!e.capture&&!e.dialog)return
  ui.areas=[]
  a.box(0,0,1280,720,'#010914bc')
  a.sheet(273,200,734,306)
  if(e.capture){
    a.brush(captions[e.focusKey]+'  ·  '+slotName(e.col),640,263,41,C.gold)
    a.text(e.pad?'请按下新的手柄按钮':'请按下新键，或点击鼠标左、中、右键',640,328,24)
    const canClear=e.col%2&&map[e.focusKey][1]
    const help=canClear?'按退格键可清除这个副键':e.pad?'松开原按钮，再按下新按钮':'支持单键，系统组合键不可用'
    a.text(e.error||help+'　·　Esc 取消',640,374,18,e.error?C.red:C.grey)
    const x=canClear?508:640
    chip(a,x,436,210,46,'取消  '+Math.ceil(e.deadline-ui.t)+' s',false)
    ui.area(x-105,411,210,50,()=>e.cancel())
    if(canClear){
      chip(a,772,436,210,46,'清除副键',false)
      ui.area(667,411,210,50,()=>e.unbind())
    }
  }else{
    const d=e.dialog
    a.brush(d.title,640,262,43,C.gold)
    a.text(d.body,640,322,24)
    a.text(d.note,640,366,19,C.teal)
    for(let i=0;i<2;i++){
      const x=508+i*264
      chip(a,x,427,224,49,i?d.ok:'取消',!!i===!!d.yes)
      ui.area(x-114,401,228,52,()=>e.confirm(!!i),()=>d.yes=!!i)
    }
  }
}
