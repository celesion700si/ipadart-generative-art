// 類拍手的近似條件：快速起音、相鄰及跨距樣本的變化、短尾音。
// 直接讀取呼吸分析器的時域窗，只保存幾個標量和最多五次脈衝。
function resonance(){
 let previous=0,pending=null,last=-1,events=[],count=0
 function reset(){previous=0;pending=null;last=-1;events=[];count=0}
 function inspect(data,sr,t){
  const step=Math.max(1,Math.round(sr/48000)),n=256*step
  let peak=0,wide=0,tail=0
  for(let end=data.length;end>=n;end-=n){
   let sum=0,d1=0,d5=0
   for(let j=end-n+5*step;j<end;j+=step){
    let v=data[j];sum+=v*v;d1+=(v-data[j-step])**2;d5+=(v-data[j-5*step])**2
   }
   const rms=Math.sqrt(sum/251)
   if(end>data.length-.014*sr)tail=Math.max(tail,rms)
   peak=Math.max(peak,rms)
   if(d1>.078*sum&&d5>.32*sum&&d1<2.75*sum)wide=Math.max(wide,rms)
  }
  if(!pending&&t-last>.235&&wide>.031&&wide>previous*2.3&&wide>peak*.48)
   pending={start:t,value:wide}
  if(pending){
   pending.value=Math.max(pending.value,wide)
   const age=t-pending.start
   if(age>.16)pending=null
   else if(age>=.023&&tail<pending.value*.45){
    events.push({t,power:Math.min(1,.55+pending.value*2.6)})
    if(events.length>5)events.shift()
    count++;last=t;pending=null
   }
  }
  previous=peak
 }
 function wave(t,layer){
  let s=0
  for(const event of events){
   const u=t-event.t-layer*.103
   if(u>0&&u<1.18)s+=event.power*1.36*Math.sin(15*u)*Math.exp(-3.9*u)*ease(u/.052)*(1-ease((u-.85)/.33))
  }
  return Math.tanh(1.32*s)
 }
 return {inspect,wave,reset,get count(){return count}}
}
