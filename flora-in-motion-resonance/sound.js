const lab=(()=>{
 const mic=document.querySelector('#mic'),out=document.querySelector('output')
 let ctx,stream,node,filter,meter,data,seq=0,active='',phase=0,quick=0,slow=0,inner=0,middle=0,original=false
 const pulse=resonance()
 const demo=!!document.querySelector('#demo')
 function stop(text='已停止 / Stopped'){
  seq++
  stream?.getTracks().forEach(track=>track.stop())
  if(node&&active==='demo'){node.onended=null;node.stop()}
  node?.disconnect();filter?.disconnect();meter?.disconnect()
  stream=node=filter=meter=null;active=''
  if(mic){mic.textContent='啟用麥克風 / Start Microphone';mic.setAttribute('aria-pressed','false')}
  if(demo)document.querySelector('#demo').textContent='播放示範 / Play demo'
  out.textContent=text
 }
 async function start(kind){
  if(active){stop();return}
  const id=++seq;active=kind;pulse.reset()
  try{
   ctx ||= new (window.AudioContext||window.webkitAudioContext)()
   if(!running)toggle()
   if(mic){mic.textContent='停止收音 / Stop Listening';mic.setAttribute('aria-pressed','true');out.textContent='請允許收音 / Allow microphone access'}
   await ctx.resume()
   if(id!==seq)return
   if(kind==='mic'){
    const s=await navigator.mediaDevices.getUserMedia({audio:{autoGainControl:false,echoCancellation:false,noiseSuppression:false}})
    if(id!==seq){s.getTracks().forEach(t=>t.stop());return}
    stream=s;node=ctx.createMediaStreamSource(s)
    s.getAudioTracks()[0].onended=()=>{if(seq===id)stop()}
    out.textContent='本機聆聽，不錄音 / Listening locally · Not recording'
   }else{
    node=ctx.createBufferSource();node.buffer=makeDemo(ctx)
    node.connect(ctx.destination)
    node.onended=()=>{if(seq===id)stop('示範結束 / Finished')}
    document.querySelector('#demo').textContent='停止示範 / Stop demo'
    out.textContent='木敲・拍手・語音・長音・連拍 / Wood · Clap · Voice · Hum · Claps'
   }
   // 兩種來源共用濾波與分析。只有示範音連接喇叭。
   filter=ctx.createBiquadFilter();filter.type='highpass';filter.frequency.value=68
   meter=ctx.createAnalyser();meter.fftSize=ctx.sampleRate>60000?8192:4096
   data=new Float32Array(meter.fftSize);node.connect(filter);filter.connect(meter)
   if(kind==='demo')node.start()
  }catch(e){if(id===seq)stop(kind==='mic'?'無法收音，動畫繼續 / Microphone unavailable · Animation continues':'音訊未啟動 / Audio unavailable')}
 }
 if(mic)mic.onclick=()=>start('mic')
 if(demo){
  document.querySelector('#demo').onclick=()=>start('demo')
  document.querySelector('#compare').onclick=e=>{
   original=!original;e.currentTarget.textContent=original?'僅呼吸 / Breath only':'共振開 / Resonance on';draw()
  }
 }
 addEventListener('pagehide',()=>stop(''))
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&active==='mic')stop()})
 // 快速包絡控制花絲，較慢的一層控制花心。壓縮後的目標值始終在 0–1。
 function tick(dt){
  let goal=0
  if(meter){
   meter.getFloatTimeDomainData(data)
   pulse.inspect(data,ctx.sampleRate,ctx.currentTime)
   let sum=0,peak=0
   for(let i=0;i<data.length;i+=256){
    let w=0
    for(let k=i;k<i+256;k++)w+=data[k]*data[k]
    peak=Math.max(peak,Math.sqrt(w/256));sum+=w
   }
   const rms=Math.sqrt(sum/data.length)
   const x=Math.max(0,.76*rms+.24*peak-.005)
   goal=Math.min(1,1.11*x/(x+.014))*ease(x/.004)
  }
  quick+=(goal-quick)*(1-Math.exp(-dt/(goal>quick?.035:.23)))
  slow+=(quick-slow)*(1-Math.exp(-dt/(quick>slow?.105:.29)))
  if(!goal&&quick<.001)quick=0
  if(!quick&&slow<.001)slow=0
  // 兩道串聯的包絡讓開合由花心傳向中層，不會疊加前一聲的位移。
  inner+=(slow-inner)*(1-Math.exp(-dt/.089))
  middle+=(inner-middle)*(1-Math.exp(-dt/.137))
  if(!slow&&inner<.001)inner=0
  if(!inner&&middle<.001)middle=0
  phase+=dt*(2.8+quick*1.9)
 }
 return {tick,locked:demo,
  get hits(){return pulse.count},
  pulse(layer){return original||!ctx?0:pulse.wave(ctx.currentTime,layer)},
  get lift(){return slow*(.88+.12*Math.sin(phase*.56))},
  opening(row,q){
   const drive=row===2?inner:middle
   return drive*(.86+.14*Math.sin(phase*.56-(row===2?.45:1.1)+.32*Math.sin(q)))
  },
  tremor(i){
   const group=i%3,offset=group*2.094+i*.13
   return quick*(32*Math.sin(phase+offset)+11*Math.sin(phase*1.83+i*2.4))+(quick-slow)*17*Math.cos(offset)
  },
  play(v){if(ctx)(v?ctx.resume():ctx.suspend()).catch(()=>stop())}
 }
})()
