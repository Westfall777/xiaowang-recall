import { _electron as electron } from 'playwright'
import { strict as assert } from 'node:assert'
import { mkdir, mkdtemp, writeFile, readFile } from 'node:fs/promises'
import { TITLE } from '../src/core.js'
import { rooms } from '../src/world.js'
import { resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { journey } from './journey.mjs'
import { loadReplay } from './playback.mjs'
import { unpack } from '../src/saves.js'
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
      for(let i=0;i<3;i++)await key('ArrowDown')
      await key('Enter');await key('Enter')
      assert.match(await read(),/bindings 向左 主键/)
      await key('ArrowRight');await key('ArrowRight')
      for(let i=0;i<4;i++)await key('ArrowDown')
      await key('Enter')
      assert.match(await read(),/城图 主键 请按下新键/)
      await key('g')
      result.customMap=await read()
      assert.match(result.customMap,/城图 主键 G$/)
      await snap('bindings')
      await key('Escape');await key('Escape')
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
      assert.match(await read(),/雾灯渡/)
      await key('g')
      assert.match(await read(),/map/)
      result.remapAfterRestart=true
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
    // Start intercepting before reload so that a hidden native chooser never
    // races the key event that triggered it. Assign only the test archive.
    let picker
    page.on('filechooser',chooser=>{picker=chooser})
    page.on('pageerror',e=>result.errors.push(e.message))
    page.on('request',r=>{if(/^https?:/.test(r.url()))result.unexpected.push(r.url().slice(0,40))})
    await page.waitForSelector('canvas[data-ready]')
    await app.evaluate(({session,BrowserWindow},path)=>{
      const s=session.defaultSession
      BrowserWindow.getAllWindows()[0].webContents.beginFrameSubscription(false,()=>{})
      globalThis.downloads=[]
      s.setDownloadPath(path)
      s.on('will-download',(_,item)=>{
        const save=item.getFilename().endsWith('.json')
        globalThis.downloads.push(item.getFilename())
        item.setSavePath(path+(save?'/native-save.json':'/native-photo.png'))
        item.once('done',(_,state)=>{globalThis[save?'saveDownload':'nativeDownload']=state})
      })
    },tmp)
    const run=journey()
    // Release every movement key when the recording hands over to the
    // live keyboard. Otherwise a held right arrow masks menu navigation.
    await loadReplay(page,null,{events:run.events.filter(([n])=>n<447),frames:447})
    await page.evaluate(()=>window.playRange([0,449]))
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
    assert.match(await read(),/album 保存照片/)
    await press('Enter')
    for(let i=0;i<120;i++){
      if(await app.evaluate(()=>globalThis.nativeDownload))break
      // Keep the renderer delivering idle canvas encoding callbacks while the PNG is pending.
      await page.evaluate(()=>window.drawNext())
      await page.waitForTimeout(100)
    }
    result.photo=await app.evaluate(()=>globalThis.nativeDownload)
    if(!result.photo)console.log('Download did not complete',await read(),result.errors,await app.evaluate(()=>globalThis.downloads))
    assert.equal(result.photo,'completed')
    const png=await readFile(resolve(tmp,'native-photo.png'))
    assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1920,1080])
    await press('Escape')
    assert.match(await read(),/pause 合照底片/)
    await press('ArrowUp');await press('Enter')
    assert.match(await read(),/settings 操作方案/)
    await press('ArrowUp');await press('ArrowUp');await press('Enter')
    assert.match(await read(),/files 导出存档/)
    await press('Enter')
    for(let i=0;i<120&&!await app.evaluate(()=>globalThis.saveDownload);i++)await page.waitForTimeout(90)
    assert.equal(await app.evaluate(()=>globalThis.saveDownload),'completed')
    const nativeFile=resolve(tmp,'native-save.json')
    const nativeSave=unpack(await readFile(nativeFile,'utf8'))
    assert.deepEqual(nativeSave.film,[0])
    result.exportFilm=nativeSave.film
    const input=process.argv[2]?resolve(process.argv[2]):nativeFile
    const other=unpack(await readFile(input,'utf8'))
    assert.ok(other)
    await press('ArrowRight')
    assert.match(await read(),/files 导入存档/)
    await press('Enter')
    for(let i=0;i<60&&!picker;i++)await page.waitForTimeout(90)
    assert.ok(picker,await read())
    await picker.setFiles(input)
    await page.waitForTimeout(130)
    await page.evaluate(()=>{for(let i=0;i<19;i++)window.drawNext()})
    assert.match(await read(),/replace 保留当前/)
    await press('ArrowRight');await press('Enter')
    assert.match(await read(),/home 继续历险/)
    const current=await page.evaluate(()=>JSON.parse(localStorage.getItem('midnight-mail/save-v1')))
    assert.deepEqual(current,other)
    result.imported={from:process.argv[2]?'external':'native',point:current.point,film:current.film}
    await press('Enter')
    assert.ok((await read()).startsWith(rooms[current.at].name))
    assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('midnight-mail/previous-v1')).film),nativeSave.film)
  }finally{await app.close()}
}
assert.equal(result.errors.length+result.unexpected.length,0)
await writeFile(resolve(tmp,'report.json'),JSON.stringify(result,null,2))
console.log(JSON.stringify(result))
