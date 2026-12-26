import { W,H,DT,clamp,lerp,within,empty } from './core.js'
import { cast,strips } from './cast.js'
import { rooms,roomFor,layout,count,hpCap,sealed } from './world.js'
import { heroStep,newPlayer,hurt } from './hero.js'
import { bossStep,makeBoss } from './boss.js'
import { makeFoe,foesStep,hazardsStep } from './traffic.js'

export function fresh(gentle=false) {
  return {
    version:1,at:'pier',point:null,seen:[],wins:[],film:[],read:[],endings:[],
    deaths:0,elapsed:0,gentle,best:{},bossTimes:{},foes:0
  }
}
export function restore(raw) {
  if(!raw||raw.version!==1||!Object.hasOwn(rooms,raw.at))return null
  const s=fresh(!!raw.gentle)
  const ids=list=>Array.isArray(list)?[...new Set(list.filter(x=>Number.isInteger(x)&&x>=0&&x<=7))]:[]
  s.wins=ids(raw.wins);s.film=ids(raw.film);s.endings=ids(raw.endings).filter(n=>n<2)
  for(const attr of ['seen','read']) if(Array.isArray(raw[attr]))s[attr]=[...new Set(raw[attr].filter(id=>Object.hasOwn(rooms,id)))]
  s.at=raw.at
  s.point=Array.isArray(raw.point)&&rooms[s.at].lanterns.includes(raw.point[0])?raw.point:null
  for(const attr of ['elapsed','deaths','foes'])if(Number.isFinite(raw[attr])&&raw[attr]>=0)s[attr]=raw[attr]
  for(const attr of ['best','bossTimes'])for(let i=0;i<8;i++)if(Number.isFinite(raw[attr]?.[i]))s[attr][i]=raw[attr][i]
  return s
}

const ledger = () => ({hits:0,heals:0,jumps:0,spells:0,parries:0,falls:0,dashes:0})
const advance = input => input.pressed.talk||input.pressed.jump||input.pressed.hit
export class Game {
  constructor(save=fresh(), callbacks={}) {
    this.save=save
    this.onSave=callbacks.save||(()=>{})
    this.sound=callbacks.sound||(()=>{})
    this.mode='play'
    this.t=0
    this.stats=ledger()
    this.replay=callbacks.practice??-1
    this.practice=this.replay>=0
    if(this.practice){
      // Isolated arena copy: normal progress and its map are untouched.
      const storyPoints={...this.save}
      this.save={...fresh(save.gentle),wins:[0,1,2,3,4,5,6].filter(i=>i!==this.replay),
        film:[...save.film],at:roomFor(this.replay).id,seen:[...save.seen],best:storyPoints.best}
    }
    this.enter(this.save.at,'load')
  }
  has(i){return this.save.wins.includes(i)}
  persist(){if(!this.practice)this.onSave(this.save)}
  enter(id,from='left') {
    const r=this.room=rooms[id], s=this.save
    const previous=this.p, retry=from==='retry', fromRight=from==='right'
    const first=!s.seen.includes(id)
    if(first)s.seen.push(id)
    if(s.at!==id)s.point=null
    s.at=id
    this.platforms=layout(r)
    this.foes=r.foes.map(makeFoe)
    this.chests=r.chests.map(([x,y])=>({x,y,used:false}))
    this.effects=[];this.shots=[];this.zones=[]
    this.bannerText=null
    this.boss=null
    this.wind=0;this.shake=0;this.hitStop=0;this.flash=0;this.t=0;this.modeTime=0
    this.pending={}
    this.fightTime=0
    this.assisted=!!s.gentle
    this.ignoreDirection=.09
    this.caughtDir=0;this.walkInput=0;this.holdTime=0
    this.roomStamp=retry?0:first?2.2:1.15
    this.fade=retry?.16:.28
    this.mode='play'
    this.prompt=null
    let x=fromRight?r.width-110:145,y=fromRight&&r.exitY?r.exitY:r.floor
    if(r.id==='court') {
      x=from==='west'?345:from==='east'?935:from==='heaven'?640:639
    }
    if(from==='cross')x=r.doors[0][0]+85
    if((from==='load'||retry)&&s.point){
      x=s.point[0];y=r.exitY&&x>1250?r.exitY:r.floor
    }
    if(from==='travel'&&r.lanterns.length)x=r.lanterns[0]
    if(r.boss>=0&&!this.has(r.boss)){
      this.boss=makeBoss(r.boss,this.practice)
      this.mode=retry?'play':'announce'
      this.roomStamp=0
      this.sound(retry?'tick':'boss')
      x=218
    }
    this.p=newPlayer(x,y,fromRight?-1:1,s)
    this.p.floor=this.platforms.find(f=>x>=f.x&&x<=f.x+f.w&&y===f.y)||null
    if(previous&&!retry&&!this.boss&&from!=='travel'){
      this.p.hp=Math.min(hpCap(s),Math.max(1,previous.hp))
      this.p.ink=previous.ink
    }
    if(!this.boss && (r.id==='court'||from==='travel'))this.p.hp=hpCap(s)
    this.cam={x:clamp(x-W*.5,0,r.width-W),y:clamp(y-491,0,r.height-H)}
    this.persist()
  }
  travel(id) {
    if(this.boss||this.practice||!this.save.seen.includes(id))return false
    if(rooms[id].boss>=0&&!this.has(rooms[id].boss))return false
    this.enter(id,'travel')
    this.sound('gate')
    return true
  }
  retry(){this.enter(this.room.id,'retry')}
  retreat(){
    if(this.practice)return
    const r=this.room
    if(r.boss>=0&&r.left)this.enter(r.left,'right')
    else this.retry()
  }
  setMode(value) {this.mode=value;this.modeTime=0}
  banner(text,life=1.8){ this.bannerText={text,life,total:life} }
  event(type,x,y,dir,life,more={}) {
    if(this.effects.length<220)this.effects.push({type,x,y,dir,life,total:life,...more})
  }
  spark(x,y,color,n) {
    for(let k=0;k<n;k++){
      const a=Math.random()*Math.PI*2,v=50+Math.random()*227
      this.event('spark',x,y,a,.16+Math.random()*.28,{color,vx:Math.cos(a)*v,vy:Math.sin(a)*v-64})
    }
  }
  popup(x,y,value,color){this.event('popup',x,y,0,.85,{value,color})}
  shock(x,y,power) {
    this.sound('thud');this.shake=power
    this.event('ring',x,y,0,.32)
    this.spark(x,y,'#ffba6d',18)
  }
  fire(x,y,vx,vy,type,r) {
    const s={x,y,vx,vy,type,r,age:0}
    this.shots.push(s)
    return s
  }
  zone(x,y,w,h,delay,duration,kind) {
    this.zones.push({x,y,w,h,time:delay,delay,duration,kind})
  }
  hurt(x,fall=false){return hurt(this,x,fall)}
  hitFoe(e,amount,dir) {
    if(e.hp<=0)return false
    e.hp-=amount
    e.flash=.098
    if(e.type!==2)e.x=clamp(e.x+dir*21,e.ox-116,e.ox+116)
    this.shake=3
    this.spark(e.x,e.y-22,'#ffd483',10)
    this.sound(e.hp<=0?'poof':'hit')
    if(e.hp<=0){
      this.event('cloud',e.x,e.y-36,0,.34)
      this.save.foes++
    }
    return true
  }
  win() {
    const id=this.boss.id,s=this.save
    this.boss.frame=3;this.boss.body=false
    this.boss.state='beaten';this.boss.flash=0
    this.shots=[];this.zones=[];this.wind=0
    this.setMode(this.practice?'result':'gift')
    this.p.slash=0;this.p.dash=0;this.p.cast=0
    this.sound('win')
    this.shock(this.boss.x,this.boss.y-63,8)
    if(this.practice)return
    s.wins.push(id);s.bossTimes[id]=this.fightTime
    this.p.hp=hpCap(s)
    this.p.ink=Math.max(this.p.ink,3)
    this.persist()
  }
  die() {
    this.setMode('lost')
    if(!this.practice) {this.save.deaths++;this.persist()}
    this.sound('lost')
    this.p.hp=0
    this.p.stun=1
    this.p.dash=0;this.p.charge=0
  }
  note(title,body,icon='letter') {
    this.page={title,body,icon}
    this.setMode('note')
    this.sound('page')
  }
  interact() {
    const a=this.prompt
    if(!a)return false
    const p=this.p,r=this.room,s=this.save
    if(a.type==='door') {
      const gate=r.doors[a.index]
      if(sealed(s,gate)) {
        this.note(gate[3],gate[4]==='seen'?'门闩在另一头。到过对面以后，能从这里抄近路。':
          '万印之主收走了你的原图。\n拿齐七张回执，才能推开天门。已有 '+count(s)+' / 7 张。')
        return true
      }
      this.sound('gate')
      this.enter(gate[2],gate[4]==='seen'?'cross':'left')
      return true
    }
    if(a.type==='rest'){
      p.hp=hpCap(s);p.ink=Math.max(3,p.ink);p.rest=1.1;p.inv=1.4
      p.x=a.x;p.vx=0;s.point=[a.x,a.y]
      this.sound('heal')
      this.spark(p.x,p.y-77,'#ffe5a6',17)
      this.banner('信已寄出 · 进度已记下',1.4)
      this.persist()
    }else if(a.type==='friend'){
      if(r.boss===7) this.setMode('choice')
      else this.note(cast[r.boss].name,cast[r.boss].book,r.boss)
    }else {
      const l=r.letters[a.index]
      this.note(l[2],l[3])
      if(!s.read.includes(r.id)){s.read.push(r.id);this.persist()}
    }
    return true
  }
  prompts() {
    this.prompt=null
    if(this.boss||this.mode!=='play'||!this.p.floor||this.p.dash)return
    const p=this.p, r=this.room
    const offer=(type,x,y,index,label)=>{
      if(within(x,p.x,75)&&within(y,p.y,32)&&(!this.prompt||Math.abs(this.prompt.x-p.x)>Math.abs(x-p.x)))
        this.prompt={type,x,y,index,label}
    }
    r.lanterns.forEach((x,i)=>offer('rest',x,x>1250&&r.exitY?r.exitY:r.floor,i,'休息 · 存档'))
    r.doors.forEach((gate,i)=>offer('door',gate[0],gate[1],i,sealed(this.save,gate)?'查看封条':'进入'))
    r.letters.forEach(([x,y],i)=>offer('letter',x,y,i,'阅读'))
    if(r.boss>=0)offer('friend',831,589,0,r.boss===7?'拾起照片':'说句话')
  }
  collect() {
    const p=this.p,photo=this.room.photo,s=this.save
    if(!photo||s.film.includes(photo[0])||!within(photo[1],p.x,49)||!within(photo[2],p.y-41,64))return
    s.film.push(photo[0])
    if(s.film.length%2===0)p.hp++
    this.spark(photo[1],photo[2],'#ebcaff',21)
    this.note('合照底片  '+s.film.length+' / 8',strips[photo[0]]+'\n'+
      (s.film.length%2===0?'两片拼合，生命上限增加一封。':'再找到一片，生命上限就能增加一封。'),'film')
    this.sound('photo');this.persist()
  }
  leave(dir) {
    const r=this.room
    if(dir<0&&r.left) {
      const target=r.left==='court'?(r.id==='bamboo'?'west':r.id==='sky'?'heaven':'east'):'right'
      this.enter(r.left,target);return true
    }
    if(dir>0&&r.right&&(!r.exitY||this.p.y<=r.exitY+6)) {
      if(r.id==='sun'&&!this.save.endings.length){this.setMode('choice');return true}
      this.enter(r.right,'left');return true
    }
    return false
  }
  cutscene(input) {
    const action=advance(input)
    if(this.mode==='announce'&&(this.modeTime>2.15||(action&&this.modeTime>.18))) {
      this.setMode('play');this.sound('go')
    }else if(this.mode==='note'&&this.modeTime>.15&&action){
      this.setMode('play');this.sound('page')
    }else if(this.mode==='gift'&&this.modeTime>.51&&action){
      const id=this.boss.id
      this.boss=null
      this.setMode(id===7?'choice':'play')
      this.p.x=566;this.p.y=this.room.floor;this.p.floor=this.platforms[0]
      this.p.vx=this.p.vy=this.p.knock=0
      this.p.face=1
      if(id!==7)this.banner('回执 '+count(this.save)+' / 7    ·    向右前往'+rooms[this.room.right].name,2.6)
      this.sound('page')
    }
  }
  step(input=empty,dt=DT) {
    this.modeTime+=dt
    this.fade=Math.max(0,this.fade-dt)
    this.flash=Math.max(0,this.flash-dt)
    this.shake=Math.max(0,this.shake-54*dt)
    if(this.bannerText&&(this.bannerText.life-=dt)<=0)this.bannerText=null
    for(const fx of this.effects){
      fx.life-=dt
      if(fx.type==='spark'){fx.x+=fx.vx*dt;fx.y+=fx.vy*dt;fx.vy+=395*dt}
    }
    if(this.effects.length)this.effects=this.effects.filter(e=>e.life>0)
    if(this.mode!=='play'){this.cutscene(input);return}
    if(this.hitStop>0){
      this.hitStop-=dt
      Object.assign(this.pending,input.pressed)
      return
    }
    if(Object.keys(this.pending).length){
      input={...input,pressed:{...this.pending,...input.pressed}};this.pending={}
    }
    // Falling must not spend an entire life bar on one unbroken direction press.
    // A deliberate jump, dash, direction reversal or release restores control.
    this.walkInput=Number(!!input.held.right)-Number(!!input.held.left)
    if(this.caughtDir){
      if(this.walkInput!==this.caughtDir||input.pressed.jump||input.pressed.dash)this.caughtDir=0
      else {
        this.holdTime+=dt
        if(this.holdTime>=.43&&this.holdTime<.43+dt)this.banner('松开方向再走，或直接跳起',1.8)
        input={...input,held:{...input.held,left:false,right:false}}
      }
    }
    if(this.ignoreDirection>0) {
      if(!input.held.left&&!input.held.right)this.ignoreDirection=0
      else {
        this.ignoreDirection-=dt
        input={...input,held:{...input.held,left:false,right:false}}
      }
    }
    this.t+=dt;this.save.elapsed+=dt
    this.roomStamp=Math.max(0,this.roomStamp-dt)
    const p=this.p,r=this.room
    this.prompts()
    if((input.pressed.talk||input.pressed.up)&&this.prompt&&!input.held.hit&&!input.held.cast&&this.interact())return
    for(const f of this.platforms) {
      if(!f.dx&&!f.dy)continue
      const x=f.x,y=f.y
      f.x=f.baseX+f.dx*Math.sin(this.t*2*Math.PI/f.period)
      f.y=f.baseY+f.dy*Math.sin(this.t*2*Math.PI/f.period)
      f.mx=f.x-x;f.my=f.y-y
    }
    this.wind=0
    if(this.boss) {
      this.fightTime+=dt
      bossStep(this,dt)
    } else foesStep(this,dt)
    if(this.mode!=='play')return
    heroStep(this,input,dt)
    if(this.mode!=='play')return
    hazardsStep(this,dt)
    if(this.mode!=='play')return
    if(!this.boss){
      if(p.x<=21&&input.held.left&&this.leave(-1))return
      if(p.x>=r.width-21&&input.held.right&&this.leave(1))return
      p.x=clamp(p.x,21,r.width-21)
      this.collect()
      this.prompts()
    }
    const aimX=clamp(p.x-W*.5+p.face*78,0,r.width-W)
    const aimY=clamp(p.y-451,0,r.height-H)
    this.cam.x=lerp(this.cam.x,aimX,1-Math.exp(-dt*6.55))
    this.cam.y=lerp(this.cam.y,aimY,1-Math.exp(-dt*7.25))
  }
}
