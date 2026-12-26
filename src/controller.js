import { DT,clamp } from './core.js'
import { Game,fresh,restore } from './game.js'
import { cast,intro,endings } from './cast.js'
import { hpCap,rooms,mapNeighbor,route } from './world.js'
import { unlocked,initialPose } from './photos.js'

const STORE='midnight-mail/save-v1', OPTIONS='midnight-mail/preferences-v1'
function load(id) {
  if(typeof window==='undefined')return null
  try{return JSON.parse(localStorage.getItem(id))}catch{return null}
}
const wrap=(n,b)=>(n+b)%b
export class Controller {
  constructor() {
    this.progress=restore(load(STORE))
    const prefs=load(OPTIONS)||{}
    this.options={
      alt:!!prefs.alt,music:clamp(Number(prefs.music??7),0,10),fx:clamp(Number(prefs.fx??8),0,10),
      shake:prefs.shake!==false,tips:prefs.tips!==false,gentle:this.progress?this.progress.gentle:!!prefs.gentle
    }
    this.t=0;this.pane='home';this.sel=0
    this.areas=[];this.origin='home';this.letter=0;this.age=0
    this.game=null;this.lastMode='';this.book=0
    this.storageOK=true;this.dirty=0
    this.toastText='';this.toastTime=0
    if(typeof window==='undefined')return
    try{
      const key='midnight-mail/check'
      localStorage.setItem(key,'1');localStorage.removeItem(key)
    }catch{this.storageOK=false}
  }
  get keys(){return this.input.names}
  get menu() {
    const s=this.progress,g=this.game
    switch(this.pane) {
      case 'home':return s?['继续历险','回执簿','招式手册','游戏设置','重新启程']:['开始历险','回执簿','招式手册','游戏设置']
      case 'pause':return ['继续游戏',...(g?.practice?[]:['夜邮城图']),'招式手册','游戏设置',
        ...(g?.practice?[]:['合照底片']),g.boss?'重试本战':'重回存档点',
        ...(g.boss&&!g.practice?['退回上一站']:[]),g.practice?'返回回执簿':'回到标题']
      case 'settings':return ['操作方案','音乐音量','音效音量','画面震动','路上提示','轻松模式','全屏切换','返回']
      case 'reset':return ['保留旧进度','重新启程']
      case 'end':return ['回到标题','合照底片','打开回执簿']
      case 'guide':return ['返回']
      case 'book':return ['再战一场','合照底片','返回']
      case 'album':return unlocked(s,this.shot)?['换个表情','保存照片']:['下一张','返回']
      case 'map':return []
      case '':
        if(g?.mode==='lost')return ['再来一次',g.practice?'返回回执簿':g.boss?'退回上一站':'回到标题']
        if(g?.mode==='choice')return ['撤回原图','发给所有人']
        if(g?.mode==='result')return ['再战一场','返回回执簿']
    }
    return []
  }
  message(text) {this.toastText=text;this.toastTime=1.8}
  write(key,payload) {
    try {localStorage.setItem(key,JSON.stringify(payload))}
    catch {this.storageOK=false}
  }
  store(s) {
    this.progress=s
    this.write(STORE,s)
    this.dirty=0
  }
  sound(k){this.audio?.effect(k)}
  show(pane,at=0) {this.pane=pane;this.age=0;this.sel=at;this.areas=[]}
  returnHome() {
    if(this.game&&!this.game.practice)this.store(this.game.save)
    this.game=null
    this.show('home')
  }
  start(newSave=false) {
    if(newSave){
      this.game=null;this.letter=0;this.show('intro')
    }else this.play(this.progress)
  }
  play(save,id=-1) {
    this.game=new Game(save,{save:s=>this.store(s),sound:k=>this.sound(k),practice:id})
    this.lastMode=this.game.mode
    this.show('')
  }
  rematch(){
    if(!this.progress?.wins.includes(this.book)){
      this.message('在旅途中拿到这张回执后，可以随时再战。')
      this.sound('empty')
      return
    }
    const save=this.progress
    this.play(save,this.book)
  }
  changeSettings(delta) {
    const o=this.options,k=this.sel
    if(k===0)o.alt=!o.alt
    if(k===1)o.music=clamp(o.music+delta,0,10)
    if(k===2)o.fx=clamp(o.fx+delta,0,10)
    if(k===3)o.shake=!o.shake
    if(k===4)o.tips=!o.tips
    if(k===5){
      o.gentle=!o.gentle
      if(this.progress){
        this.progress.gentle=o.gentle
        this.store(this.progress)
      }
      if(this.game){
        this.game.save.gentle=o.gentle
        if(o.gentle)this.game.assisted=true
        const p=this.game.p
        p.hp=clamp(p.hp+(o.gentle?3:-3),1,hpCap(this.game.save))
      }
    }
    if(k===6)this.fullscreen()
    if(k===7){this.back();return}
    this.audio.setVolume()
    this.write(OPTIONS,o)
    this.sound('nav')
  }
  openBook(){
    this.game=null
    this.show('book')
  }
  selectPhoto(n) {
    this.shot=wrap(n,9)
    this.mood=initialPose(this.shot)
    this.sel=0
    this.sound('page')
  }
  openAlbum() {
    this.albumOrigin=this.pane
    this.albumChoice=this.sel
    this.show('album')
    this.selectPhoto(unlocked(this.progress,8)?8:this.progress?.film.at(-1)??0)
  }
  map() {
    const r=this.game.room
    this.origin=this.pane
    this.cell=route.indexOf(r.id)
    this.show('map')
  }
  travel(){
    const g=this.game,id=route[this.cell]
    if(g.boss){this.message('交战时无法传送。可在暂停页重试本战。');return}
    if(id===g.room.id){this.back();return}
    if(g.travel(id)){this.show('');return}
    this.message('只能传送到已走过的安全地点。')
  }
  askPause(){
    if(!this.pane&&this.game&&['announce','play'].includes(this.game.mode)){
      this.show('pause')
      this.sound('page')
    }
  }
  skip(){
    if(this.pane==='intro')this.play(fresh(this.options.gentle))
    else if(this.pane==='ending')this.show('end')
  }
  back() {
    const p=this.pane
    if(p==='home')return
    if(p==='album')this.show(this.albumOrigin,this.albumChoice)
    else if(p==='settings'||p==='guide'||p==='map')this.show(this.origin)
    else if(p==='pause')this.show('')
    else if(p==='book'||p==='reset')this.show('home')
    else if(p==='intro'||p==='ending')this.skip()
    else if(p==='end')this.returnHome()
    else if(p==='') {
      const g=this.game
      if(['note','gift'].includes(g.mode)){this.advance();return}
      if(g.mode==='result'||g.practice&&g.mode==='lost')this.openBook()
      else if(g.mode==='choice')this.returnHome()
      else if(g.mode==='lost'){if(g.boss)g.retreat();else this.returnHome()}
      else this.askPause()
    }
    this.sound('page')
  }
  advance(){
    const g=this.game
    if(this.pane==='intro'||this.pane==='ending'){
      if(++this.letter>=(this.pane==='intro'?intro:endings[this.ending]).length)this.skip()
      else {this.age=0;this.sound('page')}
      return
    }
    if(!g||this.pane)return
    g.cutscene({pressed:{talk:true}})
    this.detectMode()
  }
  detectMode(){
    const g=this.game
    if(!g||g.mode===this.lastMode)return
    this.lastMode=g.mode;this.age=0;this.sel=0;this.areas=[]
    if(g.mode==='result'){
      const best=this.progress.best
      if(!g.assisted){
        best[g.replay]=Math.min(best[g.replay]??Infinity,Number(g.fightTime.toFixed(2)))
        this.store(this.progress)
      }
    }
  }
  choose(which=this.sel) {
    const g=this.game
    this.sel=which
    const item=this.menu[which]
    if(this.pane==='map'){this.travel();return}
    if(!item){this.advance();return}
    if(this.pane==='settings'){
      let d=1
      if(which===1&&this.options.music===10||which===2&&this.options.fx===10)d=-10
      this.changeSettings(d);return
    }
    this.sound('accept')
    switch(item){
      case '开始历险':this.start(true);break
      case '继续历险':this.start();break
      case '重新启程':
        if(this.pane==='reset')this.start(true)
        else this.show('reset')
        break
      case '回执簿':case '打开回执簿':case '返回回执簿':this.openBook();break
      case '合照底片':this.openAlbum();break
      case '下一张':this.selectPhoto(this.shot+1);break
      case '换个表情':this.mood=(this.mood+1)%4;this.sound('photo');break
      case '保存照片':
        this.download(this.shot,this.mood).then(()=>this.message('已生成照片 · 在下载中查看'))
          .catch(()=>this.message('当前窗口无法保存，可截屏留念。'))
        break
      case '招式手册':case '游戏设置':
        this.origin=this.pane;this.show(item==='招式手册'?'guide':'settings')
        break
      case '继续游戏':this.show('');break
      case '夜邮城图':this.map();break
      case '重试本战':case '重回存档点':case '再来一次':g.retry();this.show('');break
      case '退回上一站':g.retreat();this.show('');this.detectMode();break
      case '回到标题':this.returnHome();break
      case '返回':case '保留旧进度':this.back();break
      case '再战一场':this.rematch();break
      case '撤回原图':case '发给所有人':
        this.letter=0;this.ending=which
        if(!g.save.endings.includes(which))g.save.endings.push(which)
        this.store(g.save);this.show('ending');break
    }
  }
  selectMap(dx,dy) {
    this.cell=mapNeighbor(this.cell,dx,dy)
  }
  area(x,y,w,h,click,hover=null) {this.areas.push({x,y,w,h,click,hover})}
  hit(x,y) {
    return this.areas.findLast(z=>x>=z.x&&x<=z.x+z.w&&y>=z.y&&y<=z.y+z.h)
  }
  hover(x,y) {
    const z=this.hit(x,y)
    if(!z)return false
    z.hover?.()
    return true
  }
  click(x,y) {
    const z=this.hit(x,y)
    if(z){z.click(x,y);return true}
    if(this.pane==='intro'||this.pane==='ending'||(!this.pane&&['announce','note','gift'].includes(this.game?.mode))) {
      this.advance();return true
    }
    return false
  }
  uiInput(k) {
    const g=this.game
    if(k.pause||(k.hit&&this.pane&&this.pane!=='home'&&!['intro','ending'].includes(this.pane))) {
      this.back();return
    }
    if(k.map&&this.pane==='map'){this.back();return}
    if(['intro','ending'].includes(this.pane)) {
      if(k.jump||k.hit||k.talk)this.advance()
      return
    }
    if(this.age<.12||(!this.pane&&g.mode==='lost'&&g.modeTime<.44))return
    const dx=Number(!!k.right)-Number(!!k.left),dy=Number(!!k.down)-Number(!!k.up)
    if(dx||dy){
      this.sound('nav')
      if(this.pane==='map')this.selectMap(dx,dy)
      else if(this.pane==='book'&&dx)this.book=wrap(this.book+dx,8)
      else if(this.pane==='album'&&dx)this.selectPhoto(this.shot+dx)
      else if(this.pane==='settings'&&dx&&this.sel<6)this.changeSettings(dx)
      else if(this.menu.length)this.sel=wrap(this.sel+(dy||dx),this.menu.length)
    }
    if(k.jump||k.talk)this.choose()
  }
  tick(input) {
    this.t+=DT;this.age+=DT;this.toastTime=Math.max(0,this.toastTime-DT)
    const g=this.game,k=input.pressed
    if(this.pane!==''){this.uiInput(k);return}
    if(['lost','choice','result'].includes(g.mode)){
      g.step()
      this.uiInput(k)
      return
    }
    if(k.pause){this.back();return}
    if(k.map&&g.mode==='play'&&!g.practice){this.map();return}
    g.step(input)
    this.detectMode()
    if(!g.practice&&(this.dirty+=DT)>10)this.store(g.save)
  }
  soundtrack(){
    const g=this.game
    return g?.boss&&['play','announce','lost'].includes(g.mode)?(g.boss.id===7?'press':'duel'):'lanterns'
  }
}
