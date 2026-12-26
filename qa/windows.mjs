import { _electron as electron } from 'playwright'
import { strict as assert } from 'node:assert'
import { mkdir, mkdtemp, writeFile, readFile } from 'node:fs/promises'
import { TITLE } from '../src/core.js'
import { resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { journey } from './journey.mjs'
import { loadReplay } from './playback.mjs'
const zip=resolve('release',TITLE+'-Windows-x64.zip')
await mkdir('work',{recursive:true})
const tmp=await mkdtemp(resolve('work','wincheck-'))
const extract=spawnSync('python',['-m','zipfile','-e',zip,tmp],{encoding:'utf8'})
if(extract.status)throw Error(extract.stderr)
const executablePath=resolve(tmp,TITLE,TITLE+'.exe')
const profile=resolve(tmp,'save')
const hash=async(file)=>createHash('sha256').update(await readFile(file)).digest('hex')
const html=await hash(resolve('release',TITLE+'.html'))
assert.equal(await hash(resolve(tmp,TITLE,'resources/app/index.html')),html)
const result={html,archive:await hash(zip),errors:[],unexpected:[]}
console.log('Extracted to',tmp)
for(let pass=0;pass<2;pass++){
  const app=await electron.launch({executablePath,args:['--start-hidden','--user-data-dir='+profile],timeout:20000})
  try{
    const p=await app.firstWindow({timeout:17000})
    p.on('pageerror',e=>result.errors.push(e.message))
    p.on('request',r=>{if(/^https?:/.test(r.url()))result.unexpected.push(r.url().slice(0,40))})
    await p.waitForSelector('canvas[data-ready]',{timeout:15000})
    // Hidden top-level windows can receive key events yet draw only once a second.
    // Subscribe to compositor frames here only, without changing the shipped renderer.
    await app.evaluate(({BrowserWindow})=>{
      const w=BrowserWindow.getAllWindows()[0]
      w.webContents.beginFrameSubscription(false,()=>{})
    })
    await p.evaluate(()=>{
      window.sampledFrames=0
      const tick=()=>{window.sampledFrames++;requestAnimationFrame(tick)}
      requestAnimationFrame(tick)
    })
    await p.waitForTimeout(850)
    result['framesIn850ms'+pass]=await p.evaluate(()=>window.sampledFrames)
    assert.ok(result['framesIn850ms'+pass]>9)
    result.url=p.url()
    result.version=await app.evaluate(({app})=>app.getVersion())
    assert.equal(await p.title(),TITLE)
    assert.equal(await p.evaluate(()=>typeof window.$qa),'undefined')
    const read=()=>p.locator('#live').textContent()
    const key=async(code,ms=252)=>{await p.keyboard.press(code,{delay:40});await p.waitForTimeout(ms)}
    const snap=async(id)=>{
      const bytes=await p.evaluate(()=>document.querySelector('canvas').toDataURL().split(',')[1])
      await writeFile(resolve(tmp,id+'.png'),Buffer.from(bytes,'base64'))
    }
    if(!pass){
      result.fresh=await read()
      assert.match(result.fresh,/开始历险/)
      await snap('home')
      await key('Enter')
      assert.match(await read(),/intro/)
      await key('Escape',560)
      assert.match(await read(),/雾灯渡/)
      await p.keyboard.down('ArrowRight')
      await p.waitForTimeout(360)
      await p.keyboard.up('ArrowRight')
      await key('e')
      result.save=await p.evaluate(()=>JSON.parse(localStorage.getItem('midnight-mail/save-v1')))
      assert.equal(result.save.at,'pier')
      assert.deepEqual(result.save.point,[262,589])
      await snap('mailbox')
      await p.keyboard.down('z')
      await p.waitForTimeout(130)
      await key('x',20)
      await snap('jump')
      await p.keyboard.up('z')
      await key('Escape')
      assert.match(await read(),/pause/)
    }else{
      result.returning=await read()
      assert.match(result.returning,/继续历险/)
      await key('Enter',600)
      assert.match(await read(),/雾灯渡/)
      result.reloaded=await p.evaluate(()=>JSON.parse(localStorage.getItem('midnight-mail/save-v1')))
      assert.deepEqual(result.reloaded.point,result.save.point)
      await key('Tab')
      assert.match(await read(),/map/)
      await snap('map')
    }
  }finally{await app.close()}
}
// Exercise the custom protocol and local PNG export separately, in a fresh
// profile, with the replay clock. The regular keyboard smoke tests above run
// on the real clock. Prevent the test from touching the user's Downloads.
{
  const app=await electron.launch({executablePath,args:['--start-hidden','--user-data-dir='+resolve(tmp,'photos')],timeout:20000})
  try{
    const page=await app.firstWindow()
    page.on('pageerror',e=>result.errors.push(e.message))
    page.on('request',r=>{if(/^https?:/.test(r.url()))result.unexpected.push(r.url().slice(0,40))})
    await page.waitForSelector('canvas[data-ready]')
    await app.evaluate(({session},path)=>{
      const s=session.defaultSession
      s.setDownloadPath(path)
      s.on('will-download',(_,item)=>{
        item.setSavePath(path+'/native-photo.png')
        item.once('done',(_,state)=>{globalThis.nativeDownload=state})
      })
    },tmp)
    const run=journey()
    await loadReplay(page,null,run)
    await page.evaluate(()=>window.playRange([0,447]))
    const press=async code=>{
      await page.keyboard.press(code)
      await page.evaluate(()=>{for(let i=0;i<17;i++)window.drawNext()})
    }
    const read=()=>page.locator('#live').textContent()
    await press('Escape')
    assert.match(await read(),/pause/)
    for(let i=0;i<4;i++)await press('ArrowDown')
    await press('Enter')
    assert.match(await read(),/album 换个表情/)
    await press('ArrowDown')
    await press('Enter')
    for(let i=0;i<50;i++){
      if(await app.evaluate(()=>globalThis.nativeDownload))break
      // Keep the renderer delivering idle canvas encoding callbacks while the PNG is pending.
      await page.evaluate(()=>window.drawNext())
      await page.waitForTimeout(100)
    }
    result.photo=await app.evaluate(()=>globalThis.nativeDownload)
    assert.equal(result.photo,'completed')
    const png=await readFile(resolve(tmp,'native-photo.png'))
    assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1920,1080])
  }finally{await app.close()}
}
assert.equal(result.errors.length+result.unexpected.length,0)
await writeFile(resolve(tmp,'report.json'),JSON.stringify(result,null,2))
console.log(JSON.stringify(result))
