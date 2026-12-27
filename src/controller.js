import { cycleLayout,readBindings } from './bindings.js'
import { KeyEditor } from './keyEditor.js'
import { DT,clamp } from './core.js'
import { Game,fresh,restore } from './game.js'
import { cast,intro,endings } from './cast.js'
import { hpCap,rooms,mapNeighbor,route } from './world.js'
import { unlocked,initialPose,photoCount } from './photos.js'
import { marathon,available,newRun,finishRound,supply } from './relay.js'

import { STORE, OPTIONS, BACKUP, load, importSave, exportSave } from './saves.js'
const wrap=(n,b)=>(n+b)%b
export class Controller {
  constructor() {
    this.progress=restore(load(STORE))
    this.backup=restore(load(BACKUP))
    this.incoming=null
    const prefs=load(OPTIONS)||{}
    this.options={
      ...readBindings(prefs),alt:prefs.alt!==false,music:clamp(Number(prefs.music??7),0,10),fx:clamp(Number(prefs.fx??8),0,10),
      shake:prefs.shake!==false,tips:prefs.tips!==false,gentle:this.progress?this.progress.gentle:!!prefs.gentle
    }
    this.editor=null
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
  get navKeys(){return this.input.navNames||this.keys}
  get menu() {
    const s=this.progress,g=this.game
    switch(this.pane) {
      case 'home':return s?['继续历险','回执簿','招式手册','游戏设置','重新启程']:['开始历险','回执簿','招式手册','游戏设置']
      case 'pause':return ['继续游戏',...(g?.practice?[]:['夜邮城图']),'招式手册','游戏设置',
        ...(g?.practice?[]:['合照底片']),g.relay?'重新连战':g.boss?'重试本战':'重回存档点',
        ...(g.boss&&!g.practice?['退回上一站']:[]),g.practice?'返回回执簿':'回到标题']
      case 'bindings':return [this.editor.label]
      case 'settings':return ['操作方案','音乐音量','音效音量','画面震动','路上提示','轻松模式','全屏切换','存档管理','返回']
      case 'files':return ['导出存档','导入存档','恢复备份','返回']
      case 'replace':return ['保留当前','使用此存档']
      case 'reset':return ['保留旧进度','重新启程']
      case 'end':return ['回到标题','合照底片','打开回执簿']
      case 'guide':return ['返回']
      case 'book':return ['再战一场','合照底片','八将连战','返回']
      case 'relay':return available(s)?['开始连战','返回回执簿']:['返回回执簿']
      case 'resetRun':return ['继续连战','重新开打']
      case 'exitRun':return ['继续连战','返回回执簿']
      case 'album':return unlocked(s,this.shot)?['换个表情','保存照片']:['下一张','返回']
      case 'map':return []
      case '':
        if(g?.relay){
          if(g.mode==='lost')return ['重新开打','返回回执簿']
          if(g.mode==='result')return g.relay.rounds.length===marathon.length?
            ['再来一轮','返回回执簿','保存战报']:['补三封生命','补满墨水']
        }
        if(g?.mode==='lost')return ['再来一次',g.practice?'返回回执簿':g.boss?'退回上一站':'回到标题']
        if(g?.mode==='choice')return ['撤回原图','发给所有人']
        if(g?.mode==='result')return ['再战一场','返回回执簿']
    }
    return []
  }
  message(text) {this.toastText=text;this.toastTime=1.8}
  write(key,payload) {
    try {localStorage.setItem(key,JSON.stringify(payload));return true}
    catch {this.storageOK=false;return false}
  }
  keepPrevious(){
    if(!this.progress)return true
    const copy=restore(this.progress)
    if(this.write(BACKUP,copy)===false){
      this.message('备份写入失败，当前进度已保留。');return false
    }
    this.backup=copy
    return true
  }
  checkSave(incoming){
    if(this.pane!=='files'||!incoming)return
    this.incoming=incoming;this.show('replace')
  }
  useSave(){
    if(!this.incoming||!this.keepPrevious())return
    if(this.write(STORE,this.incoming)===false){
      this.message('写入失败，当前进度已保留。');return
    }
    this.progress=this.incoming;this.incoming=null;this.game=null
    this.options.gentle=this.progress.gentle
    this.show('home')
    this.message('已载入 · '+rooms[this.progress.at].name)
  }
  store(s) {
    this.progress=s
    this.write(STORE,s)
    this.dirty=0
  }
  sound(k){this.audio?.effect(k)}
  show(pane,at=0) {
    if(this.editor||pane==='bindings')this.input.clear()
    this.editor=pane==='bindings'?new KeyEditor(this):null
    this.pane=pane;this.age=0;this.sel=at;this.areas=[]
  }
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
  play(save,id=-1,relay=null) {
    this.game=new Game(save,{save:s=>this.store(s),sound:k=>this.sound(k),practice:id,relay})
    this.lastMode=this.game.mode
    this.show('')
  }
  playRound(run=newRun(this.progress)){
    if(!available(this.progress))return
    const id=marathon[run.rounds.length]
    if(id!==undefined)this.play(this.progress,id,run)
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
    if(k===0){cycleLayout(o,delta);this.input.clear()}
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
    if(k===7){this.show('files');return}
    if(k===8){this.back();return}
    this.audio.setVolume()
    this.write(OPTIONS,o)
    this.sound('nav')
  }
  openBook(){
    const fromRelay=this.game?.relay||this.pane==='relay'
    this.game=null
    this.show('book',fromRelay?2:0)
  }
  selectPhoto(n) {
    this.shot=wrap(n,photoCount(this.progress))
    this.mood=initialPose(this.shot)
    this.sel=0
    this.sound('page')
  }
  openAlbum() {
    this.albumOrigin=this.pane
    this.albumChoice=this.sel
    this.show('album')
    const mirror=this.progress?.at==='mirror'&&photoCount(this.progress)===10
    this.selectPhoto(mirror?9:unlocked(this.progress,8)?8:this.progress?.film.at(-1)??0)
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
    else if(p==='bindings')this.show('settings')
    else if(p==='files')this.show('settings',7)
    else if(p==='replace'){this.incoming=null;this.show('files')}
    else if(p==='relay')this.openBook()
    else if(p==='resetRun')this.show('pause',3)
    else if(p==='exitRun')this.show('')
    else if(p==='settings'||p==='guide'||p==='map')this.show(this.origin)
    else if(p==='pause')this.show('')
    else if(p==='book'||p==='reset')this.show('home')
    else if(p==='intro'||p==='ending')this.skip()
    else if(p==='end')this.returnHome()
    else if(p==='') {
      const g=this.game
      if(['note','gift'].includes(g.mode)){this.advance();return}
      if(g.mode==='result'&&g.relay&&g.relay.rounds.length<marathon.length){
        this.show('exitRun');return
      }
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
      if(g.relay){
        if(finishRound(g,this.progress))this.store(this.progress)
        if(g.p.hp===hpCap(g.save)&&g.p.ink<9&&g.relay.rounds.length<marathon.length)this.sel=1
        return
      }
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
      if(which===0){this.sound('accept');this.show('bindings');return}
      let d=1
      if(which===1&&this.options.music===10||which===2&&this.options.fx===10)d=-10
      this.changeSettings(d);return
    }
    this.sound('accept')
    switch(item){
      case '开始历险':this.start(true);break
      case '继续历险':this.start();break
      case '导出存档':
        if(!this.progress){this.message('开始历险后就能导出进度。');break}
        try{exportSave(this.progress);this.message('已生成存档文件 · 请保留下载的 JSON')}
        catch{this.message('当前浏览器无法保存文件。')}
        break
      case '导入存档':
        importSave().then(s=>this.checkSave(s)).catch(()=>this.message('没有读到有效存档，当前进度已保留。'))
        break
      case '恢复备份':
        if(this.backup)this.checkSave(this.backup)
        else this.message('还没有可恢复的上一次进度。')
        break
      case '保留当前':this.back();break
      case '使用此存档':this.useSave();break
      case '重新启程':
        if(this.pane==='reset'){if(this.keepPrevious())this.start(true)}
        else this.show('reset')
        break
      case '回执簿':case '打开回执簿':case '返回回执簿':this.openBook();break
      case '八将连战':this.show('relay');break
      case '开始连战':case '再来一轮':case '重新开打':this.playRound();break
      case '重新连战':this.show('resetRun');break
      case '继续连战':this.show('');break
      case '补三封生命':case '补满墨水':
        supply(g,which);this.playRound(g.relay);break
      case '保存战报':
        this.downloadRun(g.relay).then(()=>this.message('已生成连战战报 · 在下载中查看'))
          .catch(()=>this.message('当前窗口无法保存，可截屏留念。'))
        break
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
    if(this.editor){this.editor.update(k);return}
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
    if(g?.boss&&['play','announce','lost'].includes(g.mode))
      return g.boss.id===7?'press':g.boss.id===2?'hound':'duel'
    const room=g?.room.id
    if(['bamboo','dog','fans','tang','wall','king','sky','kite','drums'].includes(room))return 'ridge'
    if(['tide','sea','lens','chen','climb','owl','mirror'].includes(room))return 'tide'
    return 'lanterns'
  }
  soundScene(){
    if(this.game&&this.pane)return 'quiet'
    const g=this.game
    if(g?.mode==='lost')return 'quiet'
    if(g?.boss)return g.boss.phase>0?'final':'normal'
    return g?.p&&g.p.y<g.room.floor-150?'high':'normal'
  }
}
