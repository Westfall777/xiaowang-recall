// This uses real local HTML with two isolated browser contexts. If a prior
// build is supplied, replace only the test copy after creating its first save.
import { mkdir, mkdtemp, copyFile, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createHash } from 'node:crypto'
import { strict as assert } from 'node:assert'
import { chromium } from 'playwright'
import { TITLE } from '../src/core.js'
import { unpack } from '../src/saves.js'
import { loadReplay } from './playback.mjs'
const channel=process.env.PW_CHANNEL||'chrome'
const old=process.argv[2]
const current=resolve('release',TITLE+'.html')
const out=resolve('work','transfer-'+channel)
await mkdir(out,{recursive:true})
const tmp=await mkdtemp(resolve(out,'build-'))
const path=resolve(tmp,'upgrade.html')
await copyFile(old||current,path)
const hash=async file=>createHash('sha256').update(await readFile(file)).digest('hex')
const report={channel,previous:await hash(path),html:await hash(current),errors:[],requests:[]}
const browser=await chromium.launch({channel,args:['--mute-audio']})
const setup=async url=>{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  page.on('pageerror',e=>report.errors.push(e.message))
  page.on('request',r=>{if(/^https?:/.test(r.url()))report.requests.push(r.url().slice(0,48))})
  const open=async()=>{await loadReplay(page,pathToFileURL(url),{events:[],frames:0});await frames(26)}
  const frames=n=>page.evaluate(num=>{for(let i=0;i<num;i++)window.drawNext()},n)
  const key=async code=>{await page.keyboard.press(code);await frames(15)}
  const live=()=>page.locator('#live').textContent()
  const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('midnight-mail/save-v1')))
  const snap=async id=>{
    const data=await page.evaluate(()=>document.querySelector('canvas').toDataURL().split(',')[1])
    await writeFile(resolve(out,id+'.png'),Buffer.from(data,'base64'))
  }
  const files=async()=>{
    for(let i=0;i<3;i++)await key('ArrowDown')
    await key('Enter')
    assert.match(await live(),/settings 操作方案/)
    await key('ArrowUp');await key('ArrowUp');await key('Enter')
    assert.match(await live(),/files 导出存档/)
  }
  const upload=async file=>{
    const selected=page.waitForEvent('filechooser',{timeout:4500})
    await key('Enter')
    await (await selected).setFiles(file)
    await page.waitForTimeout(100)
    await frames(21)
  }
  await open()
  return {page,frames,key,live,read,snap,open,files,upload}
}
try{
  const source=await setup(path)
  const {page,frames,key,live,read,snap}=source
  assert.match(await live(),/开始历险/)
  await key('Enter');await key('Escape');await frames(18)
  await page.keyboard.down(old?'ArrowRight':'KeyD')
  await frames(22)
  await page.keyboard.up(old?'ArrowRight':'KeyD')
  await key('e')
  const prior=await read()
  assert.deepEqual(prior.point,[262,589])
  report.oldPoint=prior.point
  report.hadStamps=!!prior.stamps
  await page.goto('about:blank')
  await copyFile(current,path)
  await source.open()
  assert.match(await live(),/home 继续历险/)
  await source.files()
  await snap('files')
  const downloading=page.waitForEvent('download',{timeout:5000})
  await key('Enter')
  const fromFile=resolve(out,'transfer.json')
  await (await downloading).saveAs(fromFile)
  const save=unpack(await readFile(fromFile,'utf8'))
  assert.deepEqual(save.point,prior.point)
  assert.deepEqual(save.stamps,{drums:0,kite:0,mirror:false})
  await page.close()

  const target=await setup(current)
  assert.match(await target.live(),/home 开始历险/)
  await target.files()
  await target.key('ArrowRight')
  await target.upload({name:'corrupt.json',mimeType:'application/json',buffer:Buffer.from('{"irrelevant":true}')})
  assert.match(await target.live(),/files 导入存档/)
  assert.equal(await target.read(),null)
  await target.snap('rejected')
  await target.frames(137)
  await target.upload(fromFile)
  assert.match(await target.live(),/replace 保留当前/)
  assert.equal(await target.read(),null)
  await target.key('Escape')
  assert.equal(await target.read(),null)
  await target.key('ArrowRight')
  await target.upload(fromFile)
  await target.snap('preview')
  await target.key('ArrowRight');await target.key('Enter')
  assert.match(await target.live(),/home 继续历险/)
  assert.deepEqual(await target.read(),save)
  await target.open()
  await target.key('Enter')
  report.imported=(await target.read()).point
  assert.deepEqual(report.imported,save.point)
  await target.frames(95);await target.snap('continued')

  // Start over and restore the automatic backup via only the in-game menus.
  await target.open()
  await target.key('ArrowUp');await target.key('Enter');await target.key('ArrowRight')
  await target.key('Enter');await target.key('Escape')
  assert.equal((await target.read()).point,null)
  await target.open()
  await target.files()
  await target.key('ArrowRight');await target.key('ArrowRight');await target.key('Enter')
  assert.match(await target.live(),/replace 保留当前/)
  await target.snap('restore')
  await target.key('ArrowRight');await target.key('Enter')
  report.restored=(await target.read()).point
  assert.deepEqual(report.restored,save.point)
  if(process.argv[3]){
    const foreign=resolve(process.argv[3]),expected=unpack(await readFile(foreign,'utf8'))
    assert.ok(expected)
    await target.open()
    await target.files()
    await target.key('ArrowRight');await target.upload(foreign)
    assert.match(await target.live(),/replace 保留当前/)
    await target.key('ArrowRight');await target.key('Enter')
    assert.deepEqual(await target.read(),expected)
    await target.open()
    await target.key('Enter')
    assert.deepEqual((await target.read()).film,expected.film)
    report.external={at:expected.at,film:expected.film}
  }
  assert.equal(report.errors.length+report.requests.length,0)
  report.invalidRejected=true;report.cancelledWithoutWrite=true
  console.log(JSON.stringify(report))
}finally{
  await writeFile(resolve(out,'report.json'),JSON.stringify(report,null,2))
  await browser.close()
}
