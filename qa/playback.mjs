import { strict as assert } from 'node:assert'

export async function loadReplay(page,url,data,bindings){
  // Advance the browser's rendering clock one 60 Hz slot at a time. No access to
  // game code/state, no debug build, no setting a save, health or position.
  await page.addInitScript(()=>{
    // Playwright keeps initialization scripts on a page across reloads.
    if(window.drawNext)return
    const pending=new Map()
    let idx=0,frame=0
    window.requestAnimationFrame=f=>{pending.set(++idx,f);return idx}
    window.cancelAnimationFrame=i=>pending.delete(i)
    Object.defineProperty(performance,'now',{value:()=>frame*1000/60})
    window.drawNext=()=>{
      const all=Array.from(pending.values())
      pending.clear()
      ++frame
      for(const fn of all)fn(frame*1000/60+.05)
    }
  })
  if(url)await page.goto(url.href)
  else await page.reload()
  await page.waitForFunction(()=>document.querySelector('canvas[data-ready]'),null,{polling:100,timeout:15000})
  assert.equal(await page.evaluate(()=>typeof window.$qa),'undefined')
  await page.evaluate(({events,bindings})=>{
    const mapping=bindings||{left:'ArrowLeft',right:'ArrowRight',up:'ArrowUp',down:'ArrowDown',jump:'KeyZ',hit:'KeyX',dash:'KeyC',talk:'Enter',heal:'KeyA',cast:'KeyS',map:'Tab',pause:'Escape'}
    const map=new Map(events)
    let down=[]
    window.playRange=([a,b])=>{
      for(let n=a;n<b;n++){
        if(map.has(n)){
          const next=map.get(n)
          const send=(type,k)=>window.dispatchEvent(new KeyboardEvent(type,{code:mapping[k],bubbles:true,cancelable:true}))
          for(const name of down)if(!next.includes(name))send('keyup',name)
          for(const name of next)if(!down.includes(name))send('keydown',name)
          down=next
        }
        window.drawNext()
      }
      return document.querySelector('#live').textContent
    }
  },{events:[...data.events,[data.frames,[]]],bindings})
}
