'use strict'
// 聲音總控：音樂、麥克風、試聽模擬，並提供 garden.js 需要的 lab 介面（與共鳴版相同）。
const lab=(()=>{
 const $=s=>document.querySelector(s)
 const micB=$('#mic'),musB=$('#music'),out=$('output')
 const ear=createEar()
 let ctx=null,music,ears,meter,data,stream=null,src=null,seq=0,micOn=false,started=false,muted=false,simUntil=0
 let quick=0,slow=0,inner=0,middle=0,phase=0
 let U=0,lastClock=0,anchorU=0,anchorCtx=null,done=0
 let voiceOn=false,voiceLast=-9,voiceLevel=0,cand=null,candN=0,quietAfter=0,lift=0
 function audio(){
  if(ctx)return
  ctx=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'})
  music=createMusic(ctx);music.warm()
  ears=ctx.createGain()
  const hp=ctx.createBiquadFilter();hp.type='highpass';hp.frequency.value=68
  meter=ctx.createAnalyser();meter.fftSize=ctx.sampleRate>60000?8192:4096
  data=new Float32Array(meter.fftSize)
  ears.connect(hp);hp.connect(meter)
 }
 function session(type){try{if(navigator.audioSession)navigator.audioSession.type=type}catch(e){}}
 // 必須在點擊裡呼叫：iPad 要使用者點一下才准發聲。
 async function begin(){
  audio()
  session(micOn?'play-and-record':'playback')
  const unlock=ctx.createBufferSource();unlock.buffer=ctx.createBuffer(1,1,ctx.sampleRate);unlock.connect(ctx.destination);unlock.start()
  if(!running)toggle()
  // 有些瀏覽器的 resume 會遲遲不回應；最多等 0.8 秒就照樣開始排程。
  await Promise.race([ctx.resume(),new Promise(r=>setTimeout(r,800))])
  if(!started){
   started=true
   lastClock=clock;U=clock;anchorU=U;anchorCtx=ctx.currentTime+.05;done=U
   music.prime(ctx.currentTime+.05,clock)
   if(!muted)music.master.gain.setTargetAtTime(1,ctx.currentTime+.05,.9)
   showMusic()
  }
 }
 function showMusic(text){
  musB.setAttribute('aria-pressed',String(!muted))
  musB.textContent=muted?'♪ 靜音中 / Muted':'♪ 音樂 / Music'
  out.textContent=text??(muted?'已靜音 / Muted':'文藝復興聲景・即時合成 / Live Renaissance soundscape')
 }
 musB.onclick=async()=>{
  try{
   if(!started){muted=false;await begin();return}
   muted=!muted
   music.master.gain.setTargetAtTime(muted?0:1,ctx.currentTime,muted?.18:.6)
   if(!muted&&ctx.state!=='running'&&running)await ctx.resume()
   showMusic()
  }catch(e){out.textContent='音訊未啟動 / Audio unavailable'}
 }
 micB.onclick=()=>micOn?stopMic('已停止收音 / Microphone off'):startMic()
 async function startMic(){
  const id=++seq
  micOn=true
  micB.textContent='停止收音 / Stop Listening';micB.setAttribute('aria-pressed','true')
  try{
   await begin()
   out.textContent='請允許收音 / Allow microphone access'
   // 開啟回音消除，讓喇叭放出的音樂盡量不回到麥克風。
   const s=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:false,autoGainControl:false}})
   if(id!==seq){s.getTracks().forEach(t=>t.stop());return}
   stream=s;src=ctx.createMediaStreamSource(s);src.connect(ears)
   s.getAudioTracks()[0].onended=()=>{if(seq===id)stopMic('已停止收音 / Microphone off')}
   ear.reset()
   out.textContent='本機聆聽，不錄音 / Listening locally · Not recording'
  }catch(e){if(id===seq)stopMic('無法收音，音樂與動畫繼續 / Microphone unavailable · Music and animation continue')}
 }
 function stopMic(text){
  seq++;micOn=false
  stream?.getTracks().forEach(t=>t.stop());src?.disconnect();stream=src=null
  micB.textContent='啟用麥克風 / Start Microphone';micB.setAttribute('aria-pressed','false')
  if(ctx)session('playback')
  if(voiceOn)endVoice()
  if(text!==undefined)out.textContent=text
 }
 // ── 試聽模擬：這台裝置不能收音時，用合成的拍手與哼唱走同一條偵測路線。
 let humN=0
 const simClap=$('#sim-clap'),simHum=$('#sim-hum')
 if(simClap)simClap.onclick=async()=>{
  try{await begin()}catch(e){out.textContent='音訊未啟動 / Audio unavailable';return}
  const t=ctx.currentTime+.03,sr=ctx.sampleRate,b=ctx.createBuffer(1,round(sr*.3),sr),d=b.getChannelData(0)
  let s=humN*7919+3;const r=()=>((s=s*16807%2147483647)/2147483647)*2-1
  let hp=0,prev=0,lp=0
  for(let i=0;i<d.length;i++){
   const t2=i/sr,w=r();hp=.97*(hp+w-prev);prev=w;lp+=(hp-lp)*.62
   const env=[0,.0068,.0141].reduce((a,o,k)=>a+(t2>=o?[1,.7,.55][k]*Math.exp(-(t2-o)/.0075):0),0)+.12*Math.exp(-t2/.05)
   d[i]=.75*lp*env
  }
  const a=ctx.createBufferSource(),g=ctx.createGain();a.buffer=b;g.gain.value=.6
  a.connect(ears);a.connect(g);g.connect(ctx.destination);a.start(t)
  simUntil=Math.max(simUntil,t+1.6);humN++
  out.textContent='模擬拍手 / Simulated clap'
 }
 if(simHum)simHum.onclick=async()=>{
  try{await begin()}catch(e){out.textContent='音訊未啟動 / Audio unavailable';return}
  const pairs=[[220,262],[196,224],[294,262],[247,220]],[f0,f1]=pairs[humN++%pairs.length]
  const t=ctx.currentTime+.04,o=ctx.createOscillator(),lfo=ctx.createOscillator(),lg=ctx.createGain(),env=ctx.createGain(),g=ctx.createGain()
  o.type='sawtooth';o.frequency.setValueAtTime(f0,t);o.frequency.setValueAtTime(f0,t+1.25);o.frequency.exponentialRampToValueAtTime(f1,t+1.4)
  lfo.frequency.value=5.3;lg.gain.value=16;lfo.connect(lg);lg.connect(o.detune)
  env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(.5,t+.14);env.gain.setValueAtTime(.5,t+2.45);env.gain.linearRampToValueAtTime(0,t+2.7)
  for(const [f,q,a] of [[360,6,1],[860,8,.32],[2450,10,.1]]){
   const bp=ctx.createBiquadFilter(),bg=ctx.createGain();bp.type='bandpass';bp.frequency.value=f;bp.Q.value=q;bg.gain.value=a*3
   o.connect(bp);bp.connect(bg);bg.connect(env)
  }
  g.gain.value=.4;env.connect(ears);env.connect(g);g.connect(ctx.destination)
  o.start(t);lfo.start(t);o.stop(t+2.8);lfo.stop(t+2.8)
  simUntil=Math.max(simUntil,t+3.6)
  out.textContent='模擬哼唱 / Simulated humming'
 }
 const {round,abs,min,max,exp,log2}=Math
 function gate(t){
  const lat=(ctx.baseLatency||0)+(ctx.outputLatency||0)+.03
  return music.own.some(([a,b])=>t>=a+lat-.03&&t<=b+lat+.06)
 }
 // 哼唱：音高穩定約 0.15 秒才算數；停 0.3 秒就收尾。
 function hear(t,L){
  let p=null,ok=false,m=0
  if(L.x>.003)p=ear.pitch(data,ctx.sampleRate)
  if(p&&p.clarity>.8&&p.f>75&&p.f<900&&L.level>1.8*L.floor+.006){
   ok=true;m=69+12*log2(p.f/440)
   const pc=((round(m)%12)+12)%12
   const mine=music.soundingMidi.some(k=>k>=0&&k%12===pc)
   if(!voiceOn&&(t<quietAfter||(mine&&L.level<3.5*L.floor+.02)))ok=false
   if(voiceOn&&mine&&L.level<.35*voiceLevel)ok=false
  }
  if(ok){
   if(cand!==null&&abs(m-cand)<.8)candN++;else{cand=m;candN=1}
   if(!voiceOn&&candN>=5){voiceOn=true;voiceLevel=L.level}
   if(voiceOn){voiceLast=t;voiceLevel=max(voiceLevel*.995,L.level);music.hum(t+.02,p.f,min(1,L.x*20))}
  }else candN=max(0,candN-1)
  if(voiceOn&&t-voiceLast>.32)endVoice()
 }
 function endVoice(){
  voiceOn=false;cand=null;candN=0
  if(ctx){music.humEnd(ctx.currentTime+.02,clock);quietAfter=ctx.currentTime+1.6}
 }
 function play(v){
  if(!ctx)return
  if(v){if(started&&!document.hidden){ctx.resume().catch(()=>{});showMusic()}}
  else{
   if(micOn)stopMic('已暫停，麥克風已關閉 / Paused · Microphone off')
   if(voiceOn)endVoice()
   ctx.suspend().catch(()=>{})
  }
 }
 addEventListener('pagehide',()=>{if(micOn)stopMic('')})
 document.addEventListener('visibilitychange',()=>{
  if(!ctx)return
  if(document.hidden){if(micOn)stopMic('已停止收音 / Microphone off');ctx.suspend().catch(()=>{})}
  else if(running&&started)ctx.resume().catch(()=>{})
 })
 function tick(dt){
  let goal=0
  if(ctx&&(micOn||ctx.currentTime<simUntil)){
   meter.getFloatTimeDomainData(data)
   const t=ctx.currentTime
   const hit=ear.inspect(data,ctx.sampleRate,t,gate)
   if(hit&&started)music.clap(t+.01,hit.power,clock)
   const L=ear.loudness(data,dt),x=L.x
   goal=min(1,1.11*x/(x+.014))*ease(x/.004)
   hear(t,L)
  }else if(voiceOn&&ctx)endVoice()
  // 以下與共鳴版相同：快速包絡控制花絲，較慢的一層控制花心。
  quick+=(goal-quick)*(1-exp(-dt/(goal>quick?.035:.23)))
  slow+=(quick-slow)*(1-exp(-dt/(quick>slow?.105:.29)))
  if(!goal&&quick<.001)quick=0
  if(!quick&&slow<.001)slow=0
  inner+=(slow-inner)*(1-exp(-dt/.089))
  middle+=(inner-middle)*(1-exp(-dt/.137))
  if(!slow&&inner<.001)inner=0
  if(!inner&&middle<.001)middle=0
  phase+=dt*(2.8+quick*1.9)
  if(started){
   lift+=((voiceOn?1:0)-lift)*(1-exp(-dt/(voiceOn?.45:.9)));music.state.lift=lift
   // 音樂跟著作品的時鐘走：畫面時間與音訊時間差超過 0.15 秒就重新對齊。
   let delta=clock-lastClock;if(delta<-14)delta+=music.LOOP;lastClock=clock;U+=delta
   const now=ctx.currentTime
   if(anchorCtx===null||abs(anchorU+(now-anchorCtx)-U)>.15){anchorU=U;anchorCtx=now+.04;done=max(done,U)}
   const ahead=anchorU+(now-anchorCtx)+.35
   if(ahead>done){music.schedule(done,ahead,u=>max(now+.01,anchorCtx+(u-anchorU)));done=ahead}
  }
 }
 return {tick,locked:false,
  get hits(){return ear.count},
  pulse(layer){return !ctx?0:ear.wave(ctx.currentTime,layer)},
  get lift(){return slow*(.88+.12*Math.sin(phase*.56))},
  opening(row,q){
   const drive=row===2?inner:middle
   return drive*(.86+.14*Math.sin(phase*.56-(row===2?.45:1.1)+.32*Math.sin(q)))
  },
  tremor(i){
   const group=i%3,offset=group*2.094+i*.13
   return quick*(32*Math.sin(phase+offset)+11*Math.sin(phase*1.83+i*2.4))+(quick-slow)*17*Math.cos(offset)
  },
  play
 }
})()
