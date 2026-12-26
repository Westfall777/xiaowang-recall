import { W,H,clamp } from './core.js'

export const C={paper:'#fff4d7', gold:'#ffce85', ink:'#061420', teal:'#93f6e1', red:'#ff7165', grey:'#b7cbd0'}
// Tight source rectangles and anchor positions of the hand-inked cels (x, y, w, h, pivotX, pivotY).
const hero=[
  [6,12,298,290,162,292],[319,16,299,289,143,282],[637,12,296,288,150,292],[949,16,295,291,147,282],
  [10,327,286,296,150,290],[326,328,280,294,149,289],[637,356,285,266,147,260],[954,314,285,293,149,261],
  [4,638,276,286,153,268],[313,680,312,223,166,207],[644,642,243,275,144,271],[937,662,315,257,133,249],
  [10,932,259,315,144,308],[341,942,218,300,121,238],[626,972,267,279,149,268],[955,986,243,264,154,255]
]
const rects={
  wang:hero,
  moods:[[0,0,613,631],[622,0,632,636],[0,640,614,614],[622,640,632,614]],
  props:[[15,100,419,280],[477,0,325,410],[878,0,309,414],[5,431,442,373],
    [451,430,379,374],[842,476,382,257],[18,855,410,377],[440,837,386,376],[898,830,249,349]],
  foes:[[52,46,311,369],[448,173,316,241],[866,44,305,373],
    [30,463,365,329],[408,492,430,293],[856,500,334,289],[58,841,304,368],[414,833,334,374],[912,831,329,380]],
  couriers:[[22,46,373,396],[482,2,334,441],[889,117,422,327],[1333,155,438,291],
    [58,459,317,421],[450,506,394,377],[892,456,431,426],[1366,480,393,398]],
  hounds:[[58,6,368,414],[439,60,430,364],[883,30,448,327],[1338,64,429,358],
    [53,451,316,432],[428,439,418,442],[857,478,479,400],[1344,452,427,416]],
  regent:[[31,7,376,410],[421,67,442,354],[889,24,440,380],[1347,68,410,360],
    [28,444,348,435],[448,440,395,428],[861,453,460,426],[1342,456,428,410]],
  oracle:[[36,28,349,387],[444,13,432,399],[877,65,457,318],[1336,120,428,283],
    [15,445,404,428],[458,441,401,436],[873,445,452,430],[1350,459,400,413]],
  tiles:[[4,100,1527,196],[5,370,1526,164],[5,596,1526,174],[6,832,1524,155]]
}
export class Paint {
  constructor(ctx,art){
    this.c=ctx; this.art=art
    this.aura=new Map()
    ctx.imageSmoothingEnabled=true
    ctx.imageSmoothingQuality='medium'
  }
  save(){this.c.save()}
  restore(){this.c.restore()}
  alpha(v){this.c.globalAlpha*=clamp(v,0,1)}
  box(x,y,w,h,color) {this.c.fillStyle=color;this.c.fillRect(x,y,w,h)}
  rect(x,y,w,h,r,fill,line,width=1) {
    const c=this.c
    c.beginPath();c.roundRect(x,y,w,h,r)
    if(fill){c.fillStyle=fill;c.fill()}
    if(line){c.lineWidth=width;c.strokeStyle=line;c.stroke()}
  }
  circle(x,y,r,fill,line,width=1) {
    const c=this.c
    c.beginPath();c.arc(x,y,r,0,Math.PI*2)
    if(fill){c.fillStyle=fill;c.fill()}
    if(line){c.strokeStyle=line;c.lineWidth=width;c.stroke()}
  }
  draw(points,fill,line,width=1,closed=false) {
    const c=this.c
    c.beginPath();c.moveTo(points[0],points[1])
    for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
    if(closed)c.closePath()
    if(fill){c.fillStyle=fill;c.fill()}
    if(line){c.strokeStyle=line;c.lineWidth=width;c.stroke()}
  }
  line(x,y,a,b,color,width=1){this.draw([x,y,a,b],null,color,width)}
  diamond(x,y,r,color,line,w=1){
    this.draw([x-r,y,x,y-r,x+r,y,x,y+r],color,line,w,true)
  }
  fade(x,y,w,h,stops,horiz=false){
    const g=this.c.createLinearGradient(x,y,horiz?x+w:x,horiz?y:y+h)
    stops.forEach(([k,col])=>g.addColorStop(k,col))
    this.box(x,y,w,h,g)
  }
  glow(x,y,r,color,opacity=.5) {
    if(!this.aura.has(color)){
      const a=document.createElement('canvas')
      a.width=a.height=128
      const b=a.getContext('2d'),g=b.createRadialGradient(64,64,0,64,64,64)
      g.addColorStop(0,color);g.addColorStop(.35,color+'83');g.addColorStop(1,color+'00')
      b.fillStyle=g;b.fillRect(0,0,128,128)
      this.aura.set(color,a)
    }
    const c=this.c
    c.save();this.alpha(opacity);c.globalCompositeOperation='lighter'
    c.drawImage(this.aura.get(color),x-r,y-r,r*2,r*2);c.restore()
  }
  full(name,x=0,y=0,w=W,h=H) {this.c.drawImage(this.art[name],x,y,w,h)}
  sprite(name,i,x,y,height,opts={}) {
    const rect=rects[name][i]
    const [sx,sy,sw,sh,px=sw/2,py=sh]=rect
    const w=opts.width||height*sw/sh,c=this.c
    c.save()
    c.translate(x,y)
    if(opts.flip)c.scale(-1,1)
    if(opts.rot)c.rotate(opts.rot)
    if(opts.alpha!==undefined)this.alpha(opts.alpha)
    const dx=-px*w/sw,dy=opts.center?-height/2:-py*height/sh
    c.drawImage(this.art[name],sx,sy,sw,sh,dx,dy,w,height)
    if(opts.hit){
      c.globalCompositeOperation='lighter'
      this.alpha(.85)
      c.drawImage(this.art[name],sx,sy,sw,sh,dx,dy,w,height)
    }
    c.restore()
  }
  hero(i,x,y,size,opts) {
    this.sprite('wang',i,x,y,size*hero[i][3]/293,opts)
  }
  tile(i,x,y,w,h,src=0,end=1) {
    const [sx,sy,sw,sh]=rects.tiles[i]
    this.c.drawImage(this.art.tiles,sx+sw*src,sy,sw*(end-src),sh,x,y,w,h)
  }
  font(size,style='body') {
    this.c.font=(style==='ink'?'':'500 ')+size+'px '+(style==='ink'?'Brush, Post, KaiTi, serif':'Post, "Microsoft YaHei", sans-serif')
  }
  text(str,x,y,size=22,color=C.paper,align='center',style='body',max=1200) {
    const c=this.c
    c.save()
    this.font(size,style)
    c.textBaseline='middle';c.textAlign=align
    c.fillStyle=color
    c.fillText(String(str),x,y,max)
    c.restore()
  }
  brush(str,x,y,size,color=C.paper,align='center',max=1200){this.text(str,x,y,size,color,align,'ink',max)}
  shadow(x=0,y=2,blur=5,col='#07131d') {
    const c=this.c;c.shadowColor=col;c.shadowOffsetX=x;c.shadowOffsetY=y;c.shadowBlur=blur
  }
  rhythm(x,y,width,color=C.gold){
    const r=width/2
    for(const d of [1,-1]){
      this.line(x+14*d,y,x+r*d,y,color)
      this.diamond(x+20*d,y,2.8,color)
      this.diamond(x+(r-1)*d,y,2.6,color)
    }
    this.diamond(x,y,7,null,color,1.25);this.diamond(x,y,3,color)
  }
  sheet(x,y,w,h,fill='#081b28f7',trim='#cda868'){
    this.rect(x,y,w,h,9,fill,trim,1.8)
    this.rect(x+5,y+5,w-10,h-10,6,null,trim+'70')
    for(let i of [-1,1])for(let j of [-1,1]){
      const u=i<0?x:x+w,v=j<0?y:y+h
      this.draw([u,v-27*j,u-16*i,v-27*j,u-16*i,v-16*j,u-27*i,v-16*j,u-27*i,v],null,trim,1.35)
      this.diamond(u-i*10,v-j*10,3.5,trim)
    }
  }
  wrap(text,x,y,width,sz,leading,color=C.paper,align='center'){
    const c=this.c
    c.save();this.font(sz)
    for(const paragraph of text.split('\n')){
      let buf=''
      for(const ch of paragraph){
        if(c.measureText(buf+ch).width>width&&buf&&!('！？。、。，」）'.includes(ch))) {
          this.text(buf,x,y,sz,color,align);y+=leading;buf=''
        }
        buf+=ch
      }
      this.text(buf,x,y,sz,color,align);y+=leading
    }
    c.restore()
    return y
  }
}

export function drawStar(p,x,y,r,fill=C.paper) {
  p.draw([x-r*.22,y-r*.18,x,y-r,x+r*.21,y-r*.19,x+r*.81,y,x+r*.22,y+r*.17,x,y+r,x-r*.2,y+r*.18,x-r*.82,y],fill)
}
