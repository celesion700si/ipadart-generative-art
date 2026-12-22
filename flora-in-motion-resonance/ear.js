'use strict'
// 聽覺：拍手、音量、音高。只讀取本機分析器的時域資料，不錄音，不上傳。
// 拍手判斷沿用共鳴版的條件（快速起音、寬頻、短尾音），另外加兩道防護：
// 1. 作品自己的魯特琴、手鼓、小鈴起音前後一小段時間不算拍手（避免喇叭的聲音繞回麥克風）。
// 2. 門檻跟著環境底噪浮動，持續的音樂或教室底噪不會一直觸發。
function createEar(){
 let previous=0,pending=null,last=-1,events=[],count=0,floor=0
 const {sqrt,max,min,exp,abs,round,floor:fl}=Math
 const ease=x=>{x=max(0,min(1,x));return x*x*(3-2*x)}
 function reset(){previous=0;pending=null;last=-1;events=[];count=0}
 // gate(t) 傳回 true 時，表示這一刻可能是作品自己的聲音。
 function inspect(data,sr,t,gate){
  const step=max(1,round(sr/48000)),n=256*step
  let peak=0,wide=0,tail=0
  for(let end=data.length;end>=n;end-=n){
   let sum=0,d1=0,d5=0
   for(let j=end-n+5*step;j<end;j+=step){
    const v=data[j];sum+=v*v;d1+=(v-data[j-step])**2;d5+=(v-data[j-5*step])**2
   }
   const rms=sqrt(sum/251)
   if(end>data.length-.014*sr)tail=max(tail,rms)
   peak=max(peak,rms)
   if(d1>.078*sum&&d5>.32*sum&&d1<2.75*sum)wide=max(wide,rms)
  }
  let hit=null
  const need=max(.031,2.4*floor)
  if(!pending&&t-last>.235&&wide>need&&wide>previous*2.3&&wide>peak*.48){
   if(!(gate&&gate(t)&&wide<.12))pending={start:t,value:wide}
  }
  if(pending){
   pending.value=max(pending.value,wide)
   const age=t-pending.start
   if(age>.16)pending=null
   else if(age>=.023&&tail<pending.value*.45){
    hit={t,power:min(1,.55+pending.value*2.6)}
    events.push(hit)
    if(events.length>5)events.shift()
    count++;last=t;pending=null
   }
  }
  previous=peak
  return hit
 }
 function wave(t,layer){
  let s=0
  for(const event of events){
   const u=t-event.t-layer*.103
   if(u>0&&u<1.18)s+=event.power*1.36*Math.sin(15*u)*exp(-3.9*u)*ease(u/.052)*(1-ease((u-.85)/.33))
  }
  return Math.tanh(1.32*s)
 }
 // 音量：與共鳴版同一個公式，只是先扣掉緩慢浮動的底噪。
 function loudness(data,dt){
  let sum=0,peak=0
  for(let i=0;i+256<=data.length;i+=256){
   let w=0
   for(let k=i;k<i+256;k++)w+=data[k]*data[k]
   peak=max(peak,sqrt(w/256));sum+=w
  }
  const rms=sqrt(sum/data.length),level=.76*rms+.24*peak
  const up=floor<.004?.8:level>floor*2.5?40:6
  floor+=(level-floor)*(1-exp(-dt/(level<floor?.35:up)))
  const x=max(0,level-1.25*floor-.004)
  return {level,floor,x,rms}
 }
 // 音高：降頻到約 12 kHz 後做 YIN。人聲約 75–900 Hz。
 function pitch(data,sr){
  const D=max(1,round(sr/12000)),rate=sr/D,n=fl(2048/D)
  const x=new Float32Array(n),off=data.length-n*D
  let e=0
  for(let i=0;i<n;i++){let s=0;for(let k=0;k<D;k++)s+=data[off+i*D+k];x[i]=s/D;e+=x[i]*x[i]}
  if(e/n<1e-6)return null
  const minTau=fl(rate/900),maxTau=min(fl(rate/75),n>>1),W=n-maxTau
  const d=new Float32Array(maxTau+1)
  for(let tau=1;tau<=maxTau;tau++){let s=0;for(let i=0;i<W;i++){const v=x[i]-x[i+tau];s+=v*v}d[tau]=s}
  let run=0,best=-1
  const c=new Float32Array(maxTau+1);c[0]=1
  for(let tau=1;tau<=maxTau;tau++){run+=d[tau];c[tau]=run?d[tau]*tau/run:1}
  for(let tau=max(2,minTau);tau<maxTau;tau++){
   if(c[tau]<.18){while(tau+1<maxTau&&c[tau+1]<c[tau])tau++;best=tau;break}
  }
  if(best<0)return null
  const a=c[best-1],b=c[best],g=c[best+1],den=a-2*b+g
  const tau=best+(den?(a-g)/(2*den):0)
  return {f:rate/tau,clarity:1-b}
 }
 return {inspect,wave,reset,loudness,pitch,get count(){return count},get floor(){return floor}}
}
if(typeof module!=='undefined')module.exports={createEar}
