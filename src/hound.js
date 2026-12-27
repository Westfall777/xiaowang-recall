import { W,FLOOR as Y,clamp,lerp,sign } from './core.js'

// All routes leave a visible postmark before the courier emerges. Coordinates
// and phase are locked here so a dodge never causes the trail to change course.
export const houndMoves={
  inkRush:['穿街快递',.72,.49,.78],
  pawDive:['天降爪印',.73,.36,.86],
  express:['拒收退回',.71,1.53,.74],
  pawTrail:['夜半点名',.88,.83,1.02]
}
export function hideHound(g,b){
  g.event('fold',b.x,b.y-55,b.face,.32)
  g.spark(b.x,b.y-55,'#ffc476',13)
  g.sound('vanish')
  b.vanished=true
  b.priorHits=g.stats.hits
  b.late=b.phase>0
  b.mark=clamp(g.p.x,48,W-48)
  b.face=b.mark<W/2?-1:1
  const dive=b.move==='pawDive', trail=b.move==='pawTrail'
  const advance=houndMoves[b.move][2]
  b.x=b.ax=b.mark-b.face*(trail?0:dive?265:408)
  b.y=b.ay=Y-(dive?314:0)
  b.tx=b.move==='inkRush'?clamp(b.mark+b.face*158,54,W-54):dive?b.mark:b.x
  b.ty=Y
  const burn=(x,w,h,delay,life)=>{
    if(x>0&&x<W)g.zone(x-w/2,Y-h,w,h+3,b.duration+delay,life,'paw')
  }
  if(dive){
    burn(b.mark,184,83,advance,.16)
    if(b.late)for(const f of [-1,1])burn(b.mark+f*230,112,90,advance+.35,.17)
  }else if(trail){
    // A path of stamped flames spreads outwards. Every pair leaves a walkable gap.
    for(let i=-5;i<=5;i++)burn(b.mark+i*246,118,249,Math.abs(i)*.108,.20)
  }else if(b.move==='inkRush'&&b.late){
    burn(b.mark,130,66,advance+.08,.19)
  }
}
function arrive(g,b){
  b.vanished=false
  g.event('unfold',b.x,b.y-55,b.face,.26)
  g.sound('reveal')
}
export function launchHound(g,b){
  if(b.move==='pawTrail'){
    g.sound('bark')
    return
  }
  arrive(g,b)
  if(b.move==='express'){
    b.frame=0
    // The gold letter leads the volley. Returning it breaks the route and
    // cancels even the red mail that's already in the air.
    g.fire(b.x+b.face*49,Y-53,b.face*458,0,'gold',17).express=true
    g.sound('spit')
  }else g.sound('lunge')
}
export function houndStep(g,b,t){
  if(b.move==='express'){
    if(b.fired<(b.late?3:2)&&t>=.42+b.fired*.21){
      const high=b.fired===1
      g.fire(b.x+b.face*43,Y-(high?175:43),b.face*486,0,'ember',16).express=true
      g.sound('swish')
      b.fired++
    }
  }else if(b.move!=='pawTrail'){
    b.body=true
    const u=b.move==='pawDive'?t*(.55+.45*t):t
    b.x=lerp(b.ax,b.tx,u)
    b.y=lerp(b.ay,Y,u)
  }
  if(b.timer<=0){
    if(b.vanished)arrive(g,b)
    if(b.move==='pawDive')g.shock(b.x,Y,8)
    b.face=sign(g.p.x-b.x)
  }
}
export function refuseExpress(g,b){
  for(const s of g.shots)if(s.express&&!s.friendly)s.dead=true
  g.sound('parry')
  g.event('ring',b.x,b.y-46,b.face,.41)
  g.popup(b.x,b.y-145,'拒收成功！','#c8ffeb')
}

// A clean dodge makes the courier search for a signature. A successful
// delivery sends it straight to its next address. A returned letter always
// wins the full knockdown, even if a red envelope also clipped the player.
export function signed(g,b){
  return b.frame!==3&&g.stats.hits>b.priorHits
}
