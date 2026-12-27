import { W,H,DT } from './core.js'
import { Input } from './input.js'
import { Sound } from './audio.js'
import { Paint } from './paint.js'
import { Controller } from './controller.js'
import { render } from './menus.js'
import { downloadPhoto,downloadRun } from './photos.js'

const canvas=document.querySelector('canvas')
const loading=document.querySelector('#load')
const live=document.querySelector('#live')
const data=window.$mail
delete window.$mail

async function boot(){
  const art={}
  const tasks=Object.entries(data.images).map(async ([id,path])=>{
    const img=new Image()
    img.src=path
    await img.decode()
    art[id]=img
  })
  await Promise.all([...tasks,document.fonts.load('28px Brush','小王'),document.fonts.load('22px Post','小王')])
  const paint=new Paint(canvas.getContext('2d',{alpha:false}),art)
  const ui=new Controller()
  ui.download=(n,mood)=>downloadPhoto(art,n,mood)
  ui.downloadRun=run=>downloadRun(art,run)
  ui.audio=new Sound(data.sounds,ui.options)
  ui.fullscreen=async()=>{
    try {
      if(document.fullscreenElement)await document.exitFullscreen()
      else await document.documentElement.requestFullscreen({navigationUI:'hide'})
    } catch{ui.message('当前窗口不支持全屏，请使用浏览器的全屏功能。')}
  }
  function suspend(){
    if(ui.editor?.capture||ui.editor?.testing)ui.editor.cancel()
    ui.askPause()
    if(ui.audio.ctx?.state==='running')ui.audio.ctx.suspend().catch(()=>{})
  }
  const input=ui.input=new Input(canvas,ui.options,{
    unlock:()=>ui.audio.unlock(), fullscreen:ui.fullscreen,
    editor:()=>ui.editor,
    inMenu:()=>!!ui.pane||!['play','announce'].includes(ui.game?.mode),
    canClose:action=>(action==='map'||action==='pause')&&ui.pane===action,
    blur:suspend,
    canMove:()=>!ui.pane&&ui.game?.mode==='play',
    click:(x,y)=>ui.click(x,y),hover:(x,y)=>ui.hover(x,y)
  })
  window.addEventListener('pagehide',()=>{if(ui.game&&!ui.game.practice)ui.store(ui.game.save)})
  const portrait=matchMedia('(orientation:portrait) and (pointer:coarse)')
  portrait.addEventListener('change',()=>{if(portrait.matches){input.clear();suspend()}})
  let then=performance.now(), elapsed=0
  let manual=false
  function paintFrame(){
    ui.audio.mix(ui.soundtrack(),ui.soundScene())
    render(paint,ui)
    const label=(ui.pane||ui.game?.room?.name||'')+' '+(ui.menu[ui.sel]||'')
    if(live.textContent!==label)live.textContent=label
  }
  if(__QA__)window.$qa={ui,paintFrame,manual:value=>{manual=value;then=performance.now();elapsed=0}}
  function frame(now){
    if(!manual){
      elapsed+=Math.max(0,Math.min(.1,(now-then)/1000))
      while(elapsed>=DT){
        ui.tick(input.poll())
        elapsed-=DT
      }
      paintFrame()
    }
    then=now
    requestAnimationFrame(frame)
  }
  paintFrame()
  loading.remove()
  canvas.setAttribute('data-ready','true')
  requestAnimationFrame(frame)
}
boot().catch(e=>{
  loading.textContent='画面加载失败。请用新版浏览器打开完整的游戏文件。'
  console.error(e)
})
