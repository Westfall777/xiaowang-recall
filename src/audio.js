// The score uses three pre-rendered original instrumental loops. Effects are short
// non-musical foley transients, scheduled on the same audio clock, with a limiter.
export class Sound {
  constructor(files,options) {
    this.files=files;this.options=options;this.channels={}
    this.desired='lanterns'
    this.last={}
  }
  unlock() {
    if(!window.AudioContext)return
    if(this.ctx){if(this.ctx.state!=='running')this.ctx.resume().catch(()=>{});return}
    const c=this.ctx=new AudioContext({latencyHint:'interactive'})
    const lim=c.createDynamicsCompressor()
    lim.threshold.value=-12;lim.knee.value=9;lim.ratio.value=4
    lim.attack.value=.002;lim.release.value=.16;lim.connect(c.destination)
    this.fx=c.createGain();this.fx.connect(lim)
    this.music=c.createGain();this.music.connect(lim)
    this.noise=c.createBuffer(1,c.sampleRate*1.5,c.sampleRate)
    const buf=this.noise.getChannelData(0)
    for(let i=0;i<buf.length;i++)buf[i]=Math.random()*2-1
    this.setVolume()
    for(const name of ['lanterns','duel','press']){
      const raw=atob(this.files[name].split(',')[1])
      const data=Uint8Array.from(raw,x=>x.charCodeAt(0))
      c.decodeAudioData(data.buffer).then(buffer=>{
        const bus=c.createGain()
        bus.gain.value=0;bus.connect(this.music)
        const track={buffer,bus}
        this.channels[name]=track
        if(this.desired===name)this.mix(name,true)
      }).catch(()=>{this.failed=true})
    }
  }
  setVolume(){
    if(!this.ctx)return
    const t=this.ctx.currentTime
    this.fx.gain.setTargetAtTime(this.options.fx/10,t,.018)
    this.music.gain.setTargetAtTime(this.options.music/10*.84,t,.022)
  }
  mix(name,force=false){
    if(!force&&this.desired===name)return
    this.desired=name
    const c=this.ctx
    if(!c)return
    for(const [key,track] of Object.entries(this.channels)){
      const active=key===name,b=track.bus.gain,t=c.currentTime
      if(active&&!track.node){
        track.node=c.createBufferSource()
        track.node.buffer=track.buffer
        track.node.loop=true
        track.node.connect(track.bus)
        track.node.start()
      }
      b.cancelScheduledValues(t)
      b.setTargetAtTime(active?1:0,t,active?.24:.13)
    }
  }
  effect(type) {
    const c=this.ctx
    if(!c||this.options.fx===0||c.state==='suspended')return
    const t=c.currentTime
    if(t-(this.last[type]??-1)<(type==='step'?.14:.045))return
    this.last[type]=t
    const tone=(f,h,length,loud,kind='sine',offset=0)=>{
      const src=c.createOscillator(),a=c.createGain(),start=t+offset
      src.type=kind;src.frequency.setValueAtTime(f,start)
      src.frequency.exponentialRampToValueAtTime(h,start+length)
      a.gain.setValueAtTime(.0001,start);a.gain.exponentialRampToValueAtTime(loud,start+.006)
      a.gain.exponentialRampToValueAtTime(.0001,start+length)
      src.connect(a).connect(this.fx);src.start(start);src.stop(start+length+.012)
    }
    const air=(f,h,length,loud,q=.6)=>{
      const src=c.createBufferSource(),a=c.createGain(),filter=c.createBiquadFilter()
      src.buffer=this.noise; filter.type='bandpass';filter.frequency.setValueAtTime(f,t)
      filter.frequency.exponentialRampToValueAtTime(h,t+length)
      filter.Q.value=q
      a.gain.setValueAtTime(.0001,t);a.gain.exponentialRampToValueAtTime(loud,t+.009)
      a.gain.exponentialRampToValueAtTime(.0001,t+length)
      src.connect(filter).connect(a).connect(this.fx)
      src.start(t,Math.random()*.4);src.stop(t+length+.01)
    }
    const bell=(f,v=.095)=>{
      tone(f,f*.996,.61,v);tone(f*2.19,f*2.18,.31,.35*v)
    }
    switch(type){
      case 'step':air(730,180,.073,.105);tone(117+Math.random()*16,81,.056,.062);break
      case 'jump':air(420,1700,.134,.105);tone(217,417,.127,.059,'triangle');break
      case 'double':air(880,3400,.17,.13);bell(1030,.049);break
      case 'land':air(410,121,.129,.22);tone(128,78,.13,.079);break
      case 'dash':case 'lunge':air(3200,142,.31,.325,1.4);tone(188,44,.2,.11);break
      case 'hit':air(2300,172,.135,.42);tone(159,42,.17,.215,'triangle');tone(1089,650,.093,.056);break
      case 'swish':air(5300,350,.17,.203,1.8);tone(630,110,.08,.039,'triangle');break
      case 'poof':case 'box':air(710,117,.18,.259);tone(246,86,.203,.18);bell(1445,.045);break
      case 'spring':tone(167,703,.218,.095,'triangle');break
      case 'drum':air(875,116,.23,.33);tone(133,53,.54,.35);tone(296,101,.19,.077,'triangle');break
      case 'reply':air(5150,185,.25,.31,1.7);tone(207,53,.24,.16,'triangle');bell(1159,.065);break
      case 'bark':tone(296,106,.151,.092,'sawtooth');tone(270,110,.12,.08,'triangle',.13);break
      case 'parry':case 'block':air(6011,880,.132,.26);bell(type==='parry'?836:446);break
      case 'photo':case 'click':air(4370,910,.12,.38);tone(1066,661,.074,.11,'triangle',.09);break
      case 'cast':air(145,4900,.4,.395,1);tone(910,133,.31,.135,'triangle');break
      case 'tell':case 'tick':case 'spit':tone(377,245,.15,.088,'triangle');air(1700,490,.085,.119);break
      case 'bell':case 'page':case 'accept':bell(type==='page'?771:655);air(1690,301,.15,.069);break
      case 'nav':tone(678,556,.081,.062,'triangle');break
      case 'empty':tone(181,106,.101,.09,'triangle');break
      case 'ouch':tone(196,46,.31,.245,'triangle');air(1900,63,.23,.36);break
      case 'thud':tone(147,31,.47,.265);air(620,57,.53,.54);break
      case 'boss':case 'phase':tone(151,46,.8,.194);air(134,1185,.71,.28);bell(280);break
      case 'heal':case 'gate':case 'go':bell(868);air(3691,621,.54,.1);break
      case 'focus':tone(258,701,.73,.045);air(116,1857,.64,.081);break
      case 'win':bell(544,.18);bell(1093,.12);air(1620,126,.76,.215);break
      case 'lost':tone(325,35,.95,.166,'triangle');air(701,82,.9,.13);break
    }
  }
}
