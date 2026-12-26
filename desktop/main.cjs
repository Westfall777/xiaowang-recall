'use strict'
const { app, BrowserWindow, Menu, protocol, screen, session }=require('electron')
const { readFile }=require('node:fs/promises')
const path=require('node:path')

const title='空洞骑士3 小王历险记'
const location='midnightmail://game/index.html'
app.setName(title)
app.setAppUserModelId('XiaowangRecall.Game')
const isolated=app.commandLine.hasSwitch('user-data-dir')
if(!isolated)app.setPath('userData',path.join(app.getPath('appData'),'XiaowangRecall'))
for(const flag of ['disable-background-networking','disable-component-update','disable-sync'])app.commandLine.appendSwitch(flag)
protocol.registerSchemesAsPrivileged([{scheme:'midnightmail',privileges:{standard:true,secure:true}}])
let win
async function openGame(){
  Menu.setApplicationMenu(null)
  const html=await readFile(path.join(__dirname,'index.html'))
  protocol.handle('midnightmail',req=>req.url===location&&req.method==='GET'
    ? new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8','X-Content-Type-Options':'nosniff'}})
    : new Response(null,{status:404}))
  const s=session.defaultSession
  s.setPermissionCheckHandler((_,name)=>name==='fullscreen')
  s.setPermissionRequestHandler((_,name,done)=>done(name==='fullscreen'))
  s.webRequest.onBeforeRequest({urls:['file://*/*','http://*/*','https://*/*','ws://*/*','wss://*/*']},(_,finish)=>finish({cancel:true}))
  const {width,height}=screen.getPrimaryDisplay().workAreaSize
  const scale=Math.min(width*.93/1280,(height-76)/720,1.25)
  const background=isolated&&app.commandLine.hasSwitch('start-hidden')
  win=new BrowserWindow({
    width:Math.round(1280*scale),height:Math.round(720*scale),useContentSize:true,
    minWidth:640,minHeight:408,center:true,show:false,title,
    icon:path.join(__dirname,'game.ico'),backgroundColor:'#060e18',autoHideMenuBar:true,
    webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,
      webSecurity:true,backgroundThrottling:!background,spellcheck:false}
  })
  win.webContents.on('will-navigate',e=>e.preventDefault())
  win.webContents.on('will-attach-webview',e=>e.preventDefault())
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
  win.webContents.on('before-input-event',(e,key)=>{
    if(key.type==='keyDown'&&!key.isAutoRepeat&&key.key==='F11'){
      e.preventDefault()
      win.setFullScreen(!win.isFullScreen())
    }
  })
  win.once('ready-to-show',()=>{if(!background)win.show()})
  await win.loadURL(location)
}
app.whenReady().then(openGame).catch(error=>{console.error(error.message);app.quit()})
app.on('window-all-closed',()=>app.quit())
