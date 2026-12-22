'use strict'
// 花的動態詩學 · 文藝復興聲景（測試版）
// 向波提切利《春》與花神 Flora 致意：15 世紀佛羅倫斯的語法，D 多利安調式。
// 空靈的四部合唱隨 28 秒循環呼吸（聚合唱「嗚」、離散唱「啊」）；花瓣張開時魯特琴輕輕點綴；女高音偶爾唱一句短旋律。
// 全部即時合成，不用音檔，不錄音。旋律皆為原創，只借那個時代的語法：空五度、八度、終止前的升記號。
function createMusic(ctx){
 const sr=ctx.sampleRate,LOOP=28,BEAT=.7,BAR=2.8
 const {sin,cos,exp,PI,min,max,abs,floor,round}=Math
 const mtof=m=>440*2**((m-69)/12)
 const smooth=x=>{x=max(0,min(1,x));return x*x*(3-2*x)}
 function rng(s){let a=s>>>0||1;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

 // ── 總線與空間 ───────────────────────────────
 const master=ctx.createGain();master.gain.value=0
 const comp=ctx.createDynamicsCompressor()
 comp.threshold.value=-20;comp.knee.value=14;comp.ratio.value=3;comp.attack.value=.012;comp.release.value=.35
 const out=ctx.createGain();out.gain.value=.2
 master.connect(comp);comp.connect(out);out.connect(ctx.destination)
 const verb=ctx.createConvolver();verb.buffer=hall()
 const verbOut=ctx.createGain();verbOut.gain.value=.8
 verb.connect(verbOut);verbOut.connect(master)
 function bus(gain,send,pan){
  const g=ctx.createGain();g.gain.value=gain
  const p=ctx.createStereoPanner();p.pan.value=pan
  const s=ctx.createGain();s.gain.value=send
  g.connect(p);p.connect(master);g.connect(s);s.connect(verb)
  return {input:g,send:s}
 }
 // 像石造迴廊的殘響：約 3 秒，越往後越暗。
 function hall(){
  const len=round(sr*5.2),b=ctx.createBuffer(2,len,sr)
  for(let ch=0;ch<2;ch++){
   const d=b.getChannelData(ch),r=rng(11+ch*7);let lp=0
   for(let i=0;i<len;i++){
    const t=i/sr,coef=.1+.84*min(1,t/3.6)
    lp+=(r()*2-1-lp)*(1-coef)
    d[i]=t<.03?0:lp*exp(-6.9*t/4.4)*(1.6-.6*coef)
   }
   for(const [tap,a] of [[.029,.55],[.043,.4],[.061,.36],[.079,.28],[.097,.22],[.131,.16]]){
    const i=round(tap*sr*(1+ch*.037));d[i]+=a*(r()>.5?1:-1)*.5
   }
  }
  return b
 }
 function noiseBuffer(sec,seed){
  const b=ctx.createBuffer(1,round(sr*sec),sr),d=b.getChannelData(0),r=rng(seed)
  for(let i=0;i<d.length;i++)d[i]=r()*2-1
  return b
 }
 const noise=noiseBuffer(2.3,5)
 function loopNoise(){const n=ctx.createBufferSource();n.buffer=noise;n.loop=true;n.start();return n}

 // ── 合唱：四個聲部，每部三位歌者 ───────────────────
 // 聲帶的泛音（越高越弱）經過母音共鳴峰濾波：花瓣聚合時唱「嗚」，離散時口形打開成「啊」。
 function wave(amps,seed,phaseFree){
  const N=amps.length,re=new Float32Array(N),im=new Float32Array(N),r=rng(seed)
  for(let n=1;n<N;n++){const ph=phaseFree?r()*2*PI:0;re[n]=amps[n]*sin(ph);im[n]=amps[n]*cos(ph)}
  return ctx.createPeriodicWave(re,im)
 }
 const glotAmps=[0];for(let n=1;n<56;n++)glotAmps.push(1/n**1.45)
 const glottal=wave(glotAmps,7,true)
 // 母音共鳴峰 [頻率, 強度]：嗚 U、喔 O、啊 A。
 const VOWEL={U:[[325,1],[700,.2],[2530,.05]],O:[[450,1],[800,.32],[2830,.07]],A:[[780,1],[1150,.5],[2850,.12]]}
 function vowelAt(o){
  const a=o<.5?VOWEL.U:VOWEL.O,b=o<.5?VOWEL.O:VOWEL.A,k=o<.5?o*2:(o-.5)*2
  return a.map((f,i)=>[f[0]+(b[i][0]-f[0])*k,f[1]+(b[i][1]-f[1])*k])
 }
 function formants(input,output,scale,q){
  const bands=[0,1,2].map(i=>{
   const bp=ctx.createBiquadFilter(),g=ctx.createGain()
   bp.type='bandpass';bp.Q.value=q[i];input.connect(bp);bp.connect(g);g.connect(output)
   return {bp,g}
  })
  const warm=ctx.createBiquadFilter(),wg=ctx.createGain()
  warm.type='lowpass';warm.frequency.value=420;wg.gain.value=.05;input.connect(warm);warm.connect(wg);wg.connect(output)
  function set(t,o,tc){vowelAt(o).forEach(([f,a],i)=>{bands[i].bp.frequency.setTargetAtTime(f*scale,t,tc);bands[i].g.gain.setTargetAtTime(a*[2.2,2.6,3.2][i],t,tc)})}
  set(0,.2,.01)
  return {set}
 }
 const droneBus=bus(1,.62,0)
 const droneAmp=ctx.createGain();droneAmp.gain.value=.8
 const droneLP=ctx.createBiquadFilter();droneLP.type='lowpass';droneLP.Q.value=.4;droneLP.frequency.value=3200
 const shelf=ctx.createBiquadFilter();shelf.type='highshelf';shelf.frequency.value=5000;shelf.gain.value=-6
 const droneIn=ctx.createGain()
 droneIn.connect(droneLP);droneLP.connect(shelf);shelf.connect(droneAmp);droneAmp.connect(droneBus.input)
 // 一點呼吸聲，讓合唱有空氣感。
 const air=loopNoise(),airBP=ctx.createBiquadFilter(),airG=ctx.createGain()
 airBP.type='bandpass';airBP.frequency.value=1800;airBP.Q.value=.6;airG.gain.value=.006
 air.connect(airBP);airBP.connect(airG);airG.connect(droneAmp)
 const LEVEL=[.3,.26,.25,.12],PANS=[-.1,-.42,.4,.12],SCALE=[.86,.9,1,1.06]
 const voices=[0,1,2,3].map(v=>{
  const vg=ctx.createGain(),mix=ctx.createGain(),vl=ctx.createGain(),p=ctx.createStereoPanner()
  vg.gain.value=0;vl.gain.value=LEVEL[v];p.pan.value=PANS[v];mix.gain.value=.4
  const r=rng(31+v)
  const oscs=[-8,1,7].map((cents,i)=>{
   const o=ctx.createOscillator();o.setPeriodicWave(glottal);o.detune.value=cents+(r()-.5)*4
   const vib=ctx.createOscillator(),vg2=ctx.createGain();vib.frequency.value=4.7+r()*.9;vg2.gain.value=9+r()*7
   const drift=ctx.createOscillator(),dg=ctx.createGain();drift.frequency.value=.07+r()*.08;dg.gain.value=4
   vib.connect(vg2);vg2.connect(o.detune);drift.connect(dg);dg.connect(o.detune)
   vib.start(ctx.currentTime+r()*.3);drift.start();o.connect(vg);o.start();return o
  })
  vg.connect(mix)
  const fm=formants(mix,vl,SCALE[v],[7,9,12])
  vl.connect(p);p.connect(droneIn)
  return {vg,vl,oscs,fm,midi:0}
 })
 // 每小節一個和弦：D D F C F G C Am A D（i III VII III IV VII v V i）。合唱比原譜高八度，聲音較輕。
 const CHORDS=[[38,45,50,57],[38,45,53,57],[41,48,53,57],[36,48,52,55],[41,48,53,57],[43,50,55,59],[48,52,55,60],[45,52,57,60],[45,52,57,61],[38,50,57,62]]
 const SING=12
 function chord(t,bar,first){
  CHORDS[bar].forEach((m0,v)=>{
   const m=m0+SING,vo=voices[v],f=mtof(m)
   if(first){
    vo.oscs.forEach(o=>o.frequency.setValueAtTime(f,t))
    vo.vg.gain.setValueAtTime(0,t);vo.vg.gain.setTargetAtTime(1,t,1.2)
   }else if(vo.midi!==m){
    // 換氣：輕輕收一下，滑到新音，再慢慢唱出來。
    vo.vg.gain.setTargetAtTime(.5,max(0,t-.12),.05)
    vo.oscs.forEach(o=>o.frequency.setTargetAtTime(f,t,.06))
    vo.vg.gain.setTargetAtTime(1,t+.06,.5)
   }else{
    vo.vg.gain.setTargetAtTime(.85,max(0,t-.08),.08)
    vo.vg.gain.setTargetAtTime(1,t+.05,.6)
   }
   vo.midi=m
  })
 }
 // 呼吸：花瓣聚合時收攏（嗚），離散時（約 10–19 秒）口形打開、變亮（啊）；觀眾哼唱時再往上升一點。
 const state={lift:0}
 function shape(c){
  const bright=smooth((c-10)/3)*(1-smooth((c-15.5)/4))
  const bloom=.74+.26*smooth(min(c,(28-c)*1.62)/6)
  return {bright,bloom}
 }
 function ctl(t,c){
  const {bright,bloom}=shape(c),lift=state.lift,inBar=(c%BAR)/BAR
  const swell=.72+.28*sin(PI*min(1,inBar*1.12))
  droneAmp.gain.setTargetAtTime(bloom*swell*(1+.12*lift),t,.3)
  const open=min(1,.12+.7*bright+.2*lift+.1*sin(2*PI*c/BAR/2))
  voices.forEach((v,i)=>v.fm.set(t,max(0,open-.06*(i===0)),.45))
  droneLP.frequency.setTargetAtTime(2400+1800*bright+800*lift,t,.4)
  voices[3].vl.gain.setTargetAtTime(LEVEL[3]+.12*bright+.1*lift,t,.4)
  droneBus.send.gain.setTargetAtTime(.58+.15*bright,t,.5)
 }

 // ── 魯特琴：雙弦撥弦（Karplus–Strong） ─────────────
 const pluckCache=new Map()
 function pluck(m){
  if(pluckCache.has(m))return pluckCache.get(m)
  const f=mtof(m),T60=max(.85,min(3.4,2.3*(220/f)**.45)),len=round(sr*min(3.6,T60*1.05))
  const buf=ctx.createBuffer(1,len,sr),out=buf.getChannelData(0),r=rng(m*131+7)
  for(const cents of [-1.8,2.1]){
   const period=sr/(f*2**(cents/1200)),N=floor(period-.5),frac=period-.5-N,C=(1-frac)/(1+frac)
   const d=new Float32Array(N),pos=max(1,round(N*.18))
   let lp=0
   const ex=new Float32Array(N)
   for(let i=0;i<N;i++){lp+=(r()*2-1-lp)*.32;ex[i]=lp}
   for(let i=0;i<N;i++)d[i]=ex[i]-(i>=pos?ex[i-pos]:0)
   const rho=10**(-3/(T60*f))
   let i=0,ax=0,ay=0
   for(let n=0;n<len;n++){
    const a=d[i],b=d[i+1<N?i+1:0]
    const s=rho*(.52*a+.48*b)
    const y=C*s+ax-C*ay;ax=s;ay=y
    d[i]=y;out[n]+=a*.5
    if(++i>=N)i=0
   }
  }
  for(let n=0;n<96;n++)out[n]*=n/96
  pluckCache.set(m,buf);return buf
 }
 const luteBus=bus(.95,.27,-.22)
 const luteBody=ctx.createBiquadFilter();luteBody.type='peaking';luteBody.frequency.value=210;luteBody.Q.value=1.2;luteBody.gain.value=3.5
 const luteMid=ctx.createBiquadFilter();luteMid.type='peaking';luteMid.frequency.value=2600;luteMid.Q.value=.9;luteMid.gain.value=-3
 const luteLP=ctx.createBiquadFilter();luteLP.type='lowpass';luteLP.frequency.value=3900;luteLP.Q.value=.5
 luteBody.connect(luteMid);luteMid.connect(luteLP);luteLP.connect(luteBus.input)
 const own=[] // 手鼓與小鈴的起音時間，給拍手偵測排除，避免喇叭聲繞回麥克風又觸發一次。
 function mark(t,len){own.push([t,t+len]);while(own.length>64)own.shift()}
 function lute(t,m,vel){
  const s=ctx.createBufferSource(),g=ctx.createGain()
  s.buffer=pluck(m);g.gain.value=vel*.62
  s.connect(g);g.connect(luteBody);s.start(max(0,t))
 }

 // ── 直笛 ─────────────────────────────────
 const recWave=wave([0,1,.09,.13,.026,.035,.008,.01],3,false)
 function Recorder(pan,level){
  const b=bus(level,.36,pan)
  const o=ctx.createOscillator();o.setPeriodicWave(recWave);o.frequency.value=587
  const env=ctx.createGain();env.gain.value=0
  const tone=ctx.createBiquadFilter();tone.type='lowpass';tone.frequency.value=5200
  o.connect(env);env.connect(tone);tone.connect(b.input)
  const vib=ctx.createOscillator(),vg=ctx.createGain();vib.frequency.value=5.1;vg.gain.value=0
  vib.connect(vg);vg.connect(o.detune);vib.start();o.start()
  const n=loopNoise(),bp=ctx.createBiquadFilter(),ng=ctx.createGain()
  bp.type='bandpass';bp.Q.value=8;bp.frequency.value=587;ng.gain.value=0
  n.connect(bp);bp.connect(ng);ng.connect(b.input)
  const chiff=noiseBuffer(.06,9)
  let until=0,current=0
  function tongue(t,f,vel){
   const c=ctx.createBufferSource(),cb=ctx.createBiquadFilter(),cg=ctx.createGain()
   c.buffer=chiff;cb.type='bandpass';cb.frequency.value=min(6000,f*4.2);cb.Q.value=1.6
   cg.gain.setValueAtTime(vel*.5,t);cg.gain.setTargetAtTime(0,t+.012,.012)
   c.connect(cb);cb.connect(cg);cg.connect(b.input);c.start(t);c.stop(t+.06)
  }
  function note(t,m,dur,vel,joined){
   const f=mtof(m)
   o.frequency.setTargetAtTime(f*.992,t-.004,.003)
   o.frequency.setTargetAtTime(f,t+.006,.016)
   bp.frequency.setTargetAtTime(f,t,.01)
   if(joined)env.gain.setTargetAtTime(vel*.36,t-.022,.007)
   env.gain.setTargetAtTime(vel,t,.016)
   ng.gain.setTargetAtTime(vel*.055,t,.02)
   vg.gain.setTargetAtTime(0,t,.02)
   if(dur>.55)vg.gain.setTargetAtTime(8,t+.32,.18)
   const end=t+dur*.96
   env.gain.setTargetAtTime(0,end,.045);ng.gain.setTargetAtTime(0,end,.05)
   tongue(t,f,vel)
   until=max(until,t+dur);current=m
  }
  // 跟隨哼唱：持續一個音；換音時用舌頭輕輕斷開。每次呼叫延長約 0.3 秒。
  function hold(t,m,vel){
   const f=mtof(m)
   if(ctx.currentTime>until){
    o.frequency.cancelScheduledValues(t);o.frequency.setValueAtTime(f*.992,t);o.frequency.setTargetAtTime(f,t+.008,.016)
    tongue(t,f,vel*.9)
    vg.gain.setTargetAtTime(0,t,.02);vg.gain.setTargetAtTime(7,t+.35,.2)
   }else if(m!==current){
    env.gain.setTargetAtTime(vel*.45,t,.008);o.frequency.setTargetAtTime(f,t+.018,.01)
    vg.gain.setTargetAtTime(0,t,.02);vg.gain.setTargetAtTime(7,t+.35,.2)
   }
   bp.frequency.setTargetAtTime(f,t,.01)
   env.gain.setTargetAtTime(vel,t+.03,.06);ng.gain.setTargetAtTime(vel*.05,t+.03,.06)
   current=m;until=t+.3
  }
  function release(t){env.gain.setTargetAtTime(0,t,.09);ng.gain.setTargetAtTime(0,t,.09);until=t}
  return {note,hold,release,get busy(){return ctx.currentTime<until+.1},get midi(){return current}}
 }
 // ── 獨唱：女高音唱原本直笛那句旋律；另一位歌者回應觀眾的哼唱 ─────────
 function Singer(pan,level,scale,vowel,seed){
  const b=bus(level,.62,pan)
  const env=ctx.createGain();env.gain.value=0
  const mix=ctx.createGain();mix.gain.value=.55
  const vib=ctx.createOscillator(),vg=ctx.createGain();vib.frequency.value=5.1+seed*.3;vg.gain.value=0;vib.connect(vg);vib.start()
  const oscs=[-4,5].map(c=>{const o=ctx.createOscillator();o.setPeriodicWave(glottal);o.detune.value=c;o.frequency.value=440;vg.connect(o.detune);o.connect(env);o.start();return o})
  env.connect(mix)
  const fm=formants(mix,b.input,scale,[8,10,13]);fm.set(0,vowel,.01)
  const n=loopNoise(),bp=ctx.createBiquadFilter(),ng=ctx.createGain()
  bp.type='bandpass';bp.frequency.value=1500;bp.Q.value=.9;ng.gain.value=0
  n.connect(bp);bp.connect(ng);ng.connect(b.input)
  let until=0,current=0
  const glide=(t,f,tc)=>oscs.forEach(o=>o.frequency.setTargetAtTime(f,t,tc))
  function note(t,m,dur,vel,joined){
   const f=mtof(m)
   glide(max(0,t-.04),f,joined?.035:.01)
   env.gain.setTargetAtTime(vel,t,joined?.05:.08)
   ng.gain.setTargetAtTime(vel*.012,t,.08)
   vg.gain.setTargetAtTime(0,t,.05);if(dur>.5)vg.gain.setTargetAtTime(15,t+.28,.25)
   env.gain.setTargetAtTime(0,t+dur*.97,.14);ng.gain.setTargetAtTime(0,t+dur*.97,.14)
   until=max(until,t+dur);current=m
  }
  function hold(t,m,vel){
   const f=mtof(m)
   if(ctx.currentTime>until){
    oscs.forEach(o=>{o.frequency.cancelScheduledValues(t);o.frequency.setValueAtTime(f,t)})
    vg.gain.setTargetAtTime(0,t,.05);vg.gain.setTargetAtTime(14,t+.35,.25)
   }else if(m!==current){
    glide(t,f,.04)
    vg.gain.setTargetAtTime(0,t,.05);vg.gain.setTargetAtTime(14,t+.35,.25)
   }
   env.gain.setTargetAtTime(vel,t+.02,.12);ng.gain.setTargetAtTime(vel*.012,t,.12)
   current=m;until=t+.3
  }
  function release(t){env.gain.setTargetAtTime(0,t,.25);ng.gain.setTargetAtTime(0,t,.25);until=t}
  return {note,hold,release,get busy(){return ctx.currentTime<until+.1},get midi(){return current}}
 }
 const flute=Singer(.28,.2,1.08,.55,0),echo=Singer(-.3,.2,1,.25,1)

 // ── 小鈴與手鼓 ───────────────────────────────
 const bellCache=new Map()
 function bellBuf(m){
  if(bellCache.has(m))return bellCache.get(m)
  const f=mtof(m),len=round(sr*3),b=ctx.createBuffer(1,len,sr),d=b.getChannelData(0)
  const parts=[[.5,.22,2.6],[1,1,2.1],[1.19,.3,1.5],[1.5,.22,1.3],[2,.42,1],[2.52,.12,.62],[3.01,.09,.45],[4.07,.05,.3]]
  for(const [ratio,a,t60] of parts){
   for(const det of [1,1.0013]){
    const w=2*PI*f*ratio*det/sr;if(f*ratio>sr*.45)continue
    const k=exp(-6.9/(t60*sr));let c=cos(w),s=sin(w),x=a*.5,y=0
    for(let i=0;i<len;i++){d[i]+=y;const nx=x*c-y*s;y=(x*s+y*c)*k;x=nx*k}
   }
  }
  for(let i=0;i<64;i++)d[i]*=i/64
  bellCache.set(m,b);return b
 }
 const bellBus=bus(.55,.5,.26)
 function bell(t,m,vel){
  const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=bellBuf(m);g.gain.value=vel*.32
  s.connect(g);g.connect(bellBus.input);s.start(t);mark(t,.25)
 }
 const tambs=[0,1,2,3].map(v=>{
  const len=round(sr*.55),b=ctx.createBuffer(1,len,sr),d=b.getChannelData(0),r=rng(40+v)
  // 鼓皮：短促的低音。
  for(let i=0;i<len;i++){const t=i/sr,f=96+60*exp(-t/.025);d[i]+=.6*sin(2*PI*f*t+.3)*exp(-t/.11)*min(1,t/.003)}
  let lp=0
  for(let i=0;i<len*.3;i++){const t=i/sr;lp+=(r()*2-1-lp)*.3;d[i]+=.25*lp*exp(-t/.018)}
  // 銅鈸片：幾組高頻金屬泛音，前後錯開幾毫秒。
  for(let z=0;z<7;z++){
   const on=round(sr*(r()*.034)),fs=[5200+r()*900,7300+r()*1100,9800+r()*1300],dec=.06+r()*.05,a=.008+r()*.006
   for(let i=on;i<len;i++){const t=(i-on)/sr;let s=0;for(const f of fs)s+=sin(2*PI*f*t);d[i]+=a*s*exp(-t/dec)*min(1,t/.0008)}
  }
  let hp=0,prev=0
  for(let i=0;i<len*.4;i++){const t=i/sr,w=r()*2-1;hp=.92*(hp+w-prev);prev=w;d[i]+=.03*hp*exp(-t/.04)}
  return b
 })
 const tambBus=bus(.6,.17,-.12)
 let tambN=0
 function tambourine(t,vel){
  const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=tambs[tambN++%4];g.gain.value=vel*.42
  s.playbackRate.value=.97+.06*((tambN*37)%11)/11
  s.connect(g);g.connect(tambBus.input);s.start(t);mark(t,.25)
 }

 // ── 樂譜（每 28 秒一輪 = 10 小節，每小節 4 拍，每拍 0.7 秒） ──────────
 // 魯特琴 [小節, 拍, 音高, 力度]。開場花瓣張開時往上撥；約 10 秒花瓣飛散時一路往上，再像花瓣飄落般往下。
 const LUTE=[
  [0,0,50,.7],[0,.5,57,.5],[0,1,62,.55],[0,1.5,65,.5],[0,2,69,.55],[0,3,67,.42],[0,3.5,65,.38],
  [1,0,64,.45],[1,1,57,.28],[1,1,62,.5],[1,2,65,.42],[1,2.5,64,.36],[1,3,62,.45],[1,3.5,57,.3],
  [2,0,53,.6],[2,.5,60,.4],[2,1,65,.45],[2,2,69,.5],[2,2.5,67,.35],[2,3,65,.4],
  [3,0,48,.55],[3,1,55,.4],[3,1.5,60,.42],[3,2,64,.48],[3,2.5,67,.52],[3,3,72,.56],[3,3.5,76,.5],
  [4,0,77,.5],[4,.5,76,.42],[4,1,74,.44],[4,1.5,72,.4],[4,2,69,.45],[4,2.5,67,.36],[4,3,65,.42],[4,3.5,64,.32],
  [5,0,55,.5],[5,.5,62,.4],[5,1,71,.48],[5,2,69,.4],[5,2.5,67,.34],[5,3,62,.4],
  [6,0,60,.45],[6,1,64,.4],[6,2,67,.44],[6,3,64,.34],
  [7,0,57,.5],[7,.5,64,.4],[7,1,69,.45],[7,2,72,.4],[7,2.5,71,.34],[7,3,69,.4],
  [8,0,64,.42],[8,1,67,.36],[8,1.5,65,.34],[8,2,64,.4],[8,3,61,.42],
  [9,0,50,.42],[9,0,57,.32],[9,0,62,.5],[9,2,57,.3],[9,3,53,.26]
 ]
 // 女高音兩句，隔輪輪流：甲句在花瓣飄回時（G→C），乙句走向終止（Am→A→D，C♯ 是終止前的升記號）。
 const PHRASES=[
  [[5,0,74,1.5],[5,1.5,76,.5],[5,2,74,.5],[5,2.5,72,.5],[5,3,71,1],[6,0,72,.75],[6,.75,74,.25],[6,1,76,1.5],[6,2.5,74,.5],[6,3,72,1.2]],
  [[7,0,76,1.5],[7,1.5,74,.5],[7,2,72,.5],[7,2.5,71,.5],[7,3,69,1],[8,0,69,.5],[8,.5,71,.5],[8,1,73,1.5],[8,2.5,71,.5],[8,3,73,1],[9,0,74,2.2]]
 ]
 const BARS=[[5,6],[7,8,9]]
 function score(parity){
  const ev=[],phrase=PHRASES[parity],quiet=BARS[parity]
  for(let i=0;i<10;i++)ev.push({u:i*BAR,fn:t=>chord(t,i,false)})
  for(let i=0;i<LOOP/.2;i++){const c=i*.2;ev.push({u:c,fn:t=>ctl(t,c)})}
  let stack=new Map()
  LUTE.forEach(([bar,beat,m,vel],idx)=>{
   if(quiet.includes(bar)&&beat%2)return
   const u=bar*BAR+beat*BEAT,k=stack.get(u)||0;stack.set(u,k+1)
   ev.push({u:u+k*.026,fn:(t,loop)=>{
    const r=rng(loop*977+idx),v=((loop%4)+4)%4
    // 四輪一循環：原樣／加裝飾音／留白／高八度輕彈，避免每 28 秒一模一樣。
    if(![0,1,3,4].includes(bar)&&!(beat===0))return
    if(v===2&&beat%2&&bar!==9)return
    let mm=m,vv=.72*vel*(quiet.includes(bar)?.78:1)*(.92+.16*r())
    if(v===3&&bar<5&&m<70){mm=m+12;vv*=.72}
    const tt=t+(r()-.5)*.018
    if(v===1&&beat%1===0&&k===0&&r()<.55){
     let up=mm+1;while(![0,2,4,5,7,9,11].includes(up%12))up++
     lute(tt-.11,up,vv*.55);lute(tt-.055,mm,vv*.5)
    }
    lute(tt,mm,vv)
   }})
  })
  phrase.forEach(([bar,beat,m,dur],i)=>{
   const prev=phrase[i-1],joined=!!prev&&abs(prev[0]*4+prev[1]+prev[3]-(bar*4+beat))<.01
   ev.push({u:bar*BAR+beat*BEAT,fn:t=>{if(!answering())flute.note(t,m,dur*BEAT,.62+.12*(dur>=1),joined)}})
  })
  return ev.sort((a,b)=>a.u-b.u)
 }
 const SCORES=[score(0),score(1)]
 // 把 [U0,U1) 之間（以作品時間計，未折回）的事件排進音訊時間。
 function schedule(U0,U1,at){
  for(let k=floor(U0/LOOP);k<=floor(U1/LOOP);k++){
   const base=k*LOOP
   for(const e of SCORES[((k%2)+2)%2]){
    const U=base+e.u
    if(U>=U0&&U<U1)e.fn(at(U),k)
   }
  }
 }
 function prime(t,c){chord(t,min(9,floor(c/BAR)),true);ctl(t,c)}
 function barAt(c){return min(9,floor((((c%LOOP)+LOOP)%LOOP)/BAR))}

 // ── 觀眾 ───────────────────────────────────
 // 拍手：手鼓一聲，小鈴沿著花瓣一層層彈開的時間（約 0.1 秒一層）往上響。連拍時鈴聲一階一階往上走。
 const TRIADS=[[2,5,9],[2,5,9],[5,9,0],[0,4,7],[5,9,0],[7,11,2],[0,4,7],[9,0,4],[9,1,4],[2,5,9]]
 let bellStep=0,lastClap=-9
 function clap(t,power,c){
  if(t-lastClap>2.6)bellStep=0
  lastClap=t
  tambourine(t,.5+.4*power)
  // 魯特琴沿花瓣彈開的順序刷一下和弦（花心→內層→外層，約 0.1 秒一層）；連拍時把位一階一階往上。
  const tones=TRIADS[barAt(c)],ladder=[]
  for(let m=50;m<=76;m++)if(tones.includes(m%12))ladder.push(m)
  const s0=min(ladder.length-4,bellStep)
  for(let i=0;i<4;i++){const tt=t+.02+i*.051*(1+.6*(i>1));lute(tt,ladder[s0+i],(.62-.08*i)*(.6+.4*power));mark(tt,.08)}
  bellStep=(bellStep+1)%max(1,ladder.length-4)
 }
 // 哼唱：另一位歌者找最接近的多利安音陪你唱；聲音停了，唱兩三個音收回和弦音。
 const DORIAN=[0,2,4,5,7,9,11]
 function snap(f){
  const m=69+12*Math.log2(f/440)
  let best=62,bd=99
  for(let k=36;k<=96;k++)if(DORIAN.includes(k%12)&&abs(k-m)<bd){bd=abs(k-m);best=k}
  let r=best;while(r<64)r+=12;while(r>=76)r-=12
  return r
 }
 let answerOn=false,answerMidi=0
 function answering(){return answerOn||echo.busy}
 function hum(t,f,level){
  const m=snap(f)
  if(!answerOn||m!==answerMidi){answerMidi=m}
  answerOn=true
  echo.hold(t,m,.42+.35*min(1,level))
 }
 function humEnd(t,c){
  if(!answerOn)return
  answerOn=false
  const tones=CHORDS[barAt(c)].map(m=>m%12)
  let m=answerMidi,steps=[]
  for(let i=0;i<3;i++){
   if(tones.includes(m%12)&&i>0)break
   let k=m-1;while(!DORIAN.includes(((k%12)+12)%12))k--
   steps.push(k);m=k
  }
  if(!steps.length){echo.release(t);return}
  let tt=t+.05
  echo.note(tt,answerMidi,.32,.42,true);tt+=.32
  steps.forEach((s,i)=>{const last=i===steps.length-1,d=last?1.05:.3;echo.note(tt,s,d,last?.4:.38,true);tt+=d})
 }

 return {
  master,out,own,state,schedule,prime,clap,hum,humEnd,
  get answering(){return answering()},
  get soundingMidi(){return [...voices.map(v=>v.midi),flute.busy?flute.midi:-1,echo.busy?echo.midi:-1]},
  warm(){[...new Set(LUTE.map(n=>n[2]))].forEach(pluck)},
  LOOP
 }
}
if(typeof module!=='undefined')module.exports={createMusic}
