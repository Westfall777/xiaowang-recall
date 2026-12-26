import { chromium } from 'playwright'
import { TITLE } from '../src/core.js'
import { mkdir } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'

const browser=await chromium.launch({channel:process.env.PW_CHANNEL||'chrome',args:['--autoplay-policy=no-user-gesture-required']})
const p=await browser.newPage({viewport:{width:1280,height:720}})
const out='work/captures'
await mkdir(out,{recursive:true})
p.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,300))})
p.on('pageerror',e=>console.error(e.message,e.stack?.slice(0,460)))
try{
  await p.goto(pathToFileURL('work/test/'+TITLE+'.html').href)
  await p.waitForSelector('canvas[data-ready]',{timeout:13000})
  await p.evaluate(()=>window.$qa.manual(true))
  const capture=async name=>{
    const bytes=await p.evaluate(()=>{window.$qa.paintFrame();return document.querySelector('canvas').toDataURL().split(',')[1]})
    await (await import('node:fs/promises')).writeFile(out+'/'+name+'.png',Buffer.from(bytes,'base64'))
  }
  const command=str=>p.evaluate(str)
  await p.evaluate(()=>{window.testUI=window.$qa.ui;window.testUI.t=4.12})
  await capture('home')
  for(const pane of ['book','settings','guide','intro']){
    await command('testUI.show("'+pane+'")')
    await capture(pane)
  }
  await p.evaluate(()=>{const u=testUI;u.letter=0;u.show('intro');u.skip();u.game.fade=0})
  await capture('first')
  for(const r of ['pier','court','bamboo','lens','climb','tide','sky']){
    await p.evaluate(r=>{
      const g=testUI.game;g.enter(r)
      g.fade=g.roomStamp=0;g.prompts()
      if(r==='pier') {g.cam.x=410;g.p.x=806;g.p.floor=null;g.p.y=407;g.p.vy=-70}
    },r)
    await capture(r)
  }
  await p.evaluate(()=>testUI.map())
  await capture('map')
  await p.evaluate(()=>testUI.show(''))
  for(const r of ['east','chen','dog','tang','king','sea','owl','sun']){
    await p.evaluate(r=>{const g=testUI.game;g.enter(r);g.modeTime=1.18;g.fade=0},r)
    if(r==='sun'||r==='east')await capture('intro-'+r)
    await p.evaluate(()=>{
      const g=testUI.game
      g.setMode('play')
      for(let i=0;i<101;i++)g.step({held:{right:true},pressed:{},released:{}})
    })
    await capture('arena-'+r)
  }
  await p.evaluate(()=>{const g=testUI.game;g.die();g.modeTime=1;testUI.detectMode()})
  await capture('lost')
  await p.evaluate(()=>{const g=testUI.game;g.retry();g.win();testUI.detectMode()})
  await capture('gift')
  await p.evaluate(()=>{testUI.show('end');testUI.ending=1})
  await capture('end')
  await p.evaluate(()=>{testUI.choose(1)})
  await capture('album-locked')
  await p.evaluate(()=>{testUI.progress.film=[0,1,2,3,4,5,6,7];testUI.progress.endings=[0,1]})
  for(let i=0;i<=8;i++){
    await p.evaluate(n=>testUI.selectPhoto(n),i)
    await capture('album-'+i)
  }
  await p.evaluate(()=>{testUI.back();testUI.show('');testUI.game.enter('east');testUI.askPause()})
  await capture('pause-boss')
  await p.evaluate(()=>{testUI.show('');testUI.game.save.wins=[0,2,3,4]})
  for(const r of ['fans','tide','drums','kite','mirror']){
    await p.evaluate(r=>{
      const g=testUI.game;g.enter(r,r==='fans'||r==='tide'?'side':'left')
      g.fade=g.roomStamp=0;g.prompts()
      if(r==='kite'){g.p.x=363;g.senders[0].tx=363;g.senders[0].ty=543;g.senders[0].ready=true}
      if(r==='drums'){g.save.stamps.drums=1;g.cam.x=278;g.p.x=1074;g.p.floor=null;g.p.y=225;g.p.vy=7}
    },r)
    await capture('side-'+r)
  }
  await p.evaluate(()=>{const g=testUI.game;g.p.x=640;g.save.stamps.drums=g.save.stamps.kite=7;g.prompts()})
  await capture('mirror-lit')
  await p.evaluate(()=>testUI.map())
  await capture('side-map')
  await p.evaluate(()=>{
    testUI.show('')
    const g=testUI.game;g.challenge(true);g.lastAction='hit';g.p.x=429
    for(let i=0;i<111;i++)g.step()
  })
  await capture('mirror-duel')
  await p.evaluate(()=>{const g=testUI.game;g.win();testUI.detectMode()})
  await capture('mirror-win')
  await p.evaluate(()=>{testUI.show('pause');testUI.openAlbum()})
  await capture('mirror-photo')
  console.log('Captured to',out)
}finally{await browser.close()}
