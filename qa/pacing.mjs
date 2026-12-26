// This test deliberately uses the browser's own animation clock and no screenshots.
// It measures callback pacing at two emulated pixel counts, not physical panel output.
import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { pathToFileURL } from 'node:url'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { TITLE } from '../src/core.js'
const channel=process.env.PW_CHANNEL||'chrome'
const file='release/'+TITLE+'.html',url=pathToFileURL(file)
const sha256=createHash('sha256').update(await readFile(file)).digest('hex')
const out='work/pacing'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel,args:['--mute-audio']})
const report={channel,version:browser.version(),sha256,samples:[],errors:[]}
try{
  for (const [width,height,dpr] of [[1366,768,1],[2560,1440,1.5]])for(let pass=1;pass<=2;pass++) {
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:dpr})
    page.on('pageerror',e=>report.errors.push(e.message))
    await page.goto(url.href)
    await page.waitForSelector('canvas[data-ready]')
    await page.waitForTimeout(390)
    await page.keyboard.press('Enter')
    await page.waitForFunction(()=>document.querySelector('#live').textContent.startsWith('intro'))
    await page.keyboard.press('Escape')
    await page.waitForFunction(()=>document.querySelector('#live').textContent.startsWith('雾灯渡'))
    await page.waitForTimeout(530)
    const sample=await page.evaluate(()=>new Promise(done=>{
      const canvas=document.querySelector('canvas')
      let t0=0, last=0,index=0
      const spans=[]
      const events=[[0,'ArrowRight',true],[1040,'KeyZ',true],[1260,'KeyX',true],[1420,'KeyZ',false],
        [1500,'KeyX',false],[1680,'KeyC',true],[1830,'KeyC',false],[2110,'KeyZ',true],[2290,'KeyX',true],
        [2410,'KeyX',false],[2480,'KeyZ',false],[2640,'KeyS',true],[2720,'KeyS',false],[3140,'ArrowRight',false]]
      function tick(now){
        if(last)spans.push(now-last)
        else t0=now
        last=now
        const dt=now-t0
        while(index<events.length&&events[index][0]<=dt){
          const [,code,held]=events[index++]
          dispatchEvent(new KeyboardEvent(held?'keydown':'keyup',{code,bubbles:true,cancelable:true}))
        }
        if(dt<3600){requestAnimationFrame(tick);return}
        spans.sort((a,b)=>a-b)
        const q=p=>Number(spans[Math.min(spans.length-1,Math.ceil(p*spans.length)-1)].toFixed(2))
        done({backing:[canvas.width,canvas.height],elapsedMs:Math.round(dt),frames:spans.length,
          hz:Number((1000*spans.length/dt).toFixed(1)),median:q(.5),p95:q(.95),p99:q(.99),
          above50:spans.filter(t=>t>50).length,location:document.querySelector('#live').textContent.trim()})
      }
      requestAnimationFrame(tick)
    }))
    console.log(JSON.stringify({pass,width,height,dpr,...sample}))
    assert.deepEqual(sample.backing,[1280,720])
    assert.equal(sample.location,'雾灯渡')
    report.samples.push({width,height,dpr,pass,...sample})
    await page.close()
  }
  assert.deepEqual(report.errors,[])
}finally{
  await writeFile(out+'/'+channel+'.json',JSON.stringify(report,null,2))
  await browser.close()
}
