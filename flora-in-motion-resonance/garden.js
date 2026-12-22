'use strict'
const canvas=document.querySelector('canvas'),g=canvas.getContext('2d',{alpha:false}),button=document.querySelector('button')
const {sin,cos,PI,min,max,pow}=Math, tau=2*PI
let seed=812
const rnd=()=> (seed=seed*16807%2147483647)/2147483647
function ease(x){x=max(0,min(1,x));return x*x*(3-2*x)}
function plate(w,h,fn){
 const c=document.createElement('canvas');c.width=w;c.height=h
 fn(c.getContext('2d'),w,h);return c
}
function line(c,color,width,...pts){
 c.beginPath();c.moveTo(...pts[0])
 for(const p of pts.slice(1))p.length===2?c.lineTo(...p):c.bezierCurveTo(...p)
 c.strokeStyle=color;c.lineWidth=width;c.stroke()
}
function dot(c,x,y,r,col){c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=col;c.fill()}
const ink='#142e32',paper='#fff1c7'
const hues=[['#501c26','#cc3523','#ff7141'],['#8b562c','#f4d49d','#fff8df'],['#732c20','#ed8922','#ffcf54'],['#102a2e','#276361','#87b397'],['#09232b','#113e42','#497973'],['#382038','#a24551','#f5a08a']]
// 用同一曲面座標刻出瓣脈、木刻線與不規則花緣。
function carve(id,k){
 return plate(300,430,c=>{
 let leaf=id===3||id===4,colors=hues[id],p=k*2.32+id
 function xy(u,v){
 let w=(leaf?89:133)*pow(max(0,sin(PI*pow(u,leaf?1.06:1.65))),leaf?.85:.51)
 return [150+17*sin(u*4+p)*u+v*w*(.91+.045*sin(17*u+p)+.03*sin(49*u+v)),
 420-389*u+pow(u,4)*(9*sin(14*v+p)+5*cos(29*v)+13*sin(6*v+p))+v*18*sin(u*4+p)]
 }
 const grad=c.createLinearGradient(0,412,0,18)
 colors.forEach((v,i)=>grad.addColorStop([0,.54,1][i],v))
 c.beginPath()
 for(let i=0;i<=240;i++)c.lineTo(...xy(i<=120?i/120:2-i/120,i<=120?1:-1))
 c.closePath();c.fillStyle=grad;c.fill();c.lineWidth=3;c.strokeStyle=colors[0];c.stroke();c.clip()
 for(let j=0;j<158;j++){
 let v=j/79-1,from=rnd()*.23,to=1-rnd()**4*.54
 c.beginPath()
 for(let i=0;i<=38;i++){
 let u=from+(to-from)*i/38
 c.lineTo(...xy(u,v+.026*sin(7*u+v*5+p)+.003*rnd()))
 }
 c.strokeStyle=j%4===0?'#fff3c985':j%3?'#27162766':'#27162730';c.lineWidth=.5+1.7*rnd();c.stroke()
 }
 for(let i=0;i<2100;i++)dot(c,rnd()*300,rnd()*430,rnd()*1.3,i%2?'#fff6cf55':'#180c2040')
 if(leaf){
 for(let j=1;j<27;j++)for(let side of [-1,1]){
 let u=j/30
 line(c,'#e5dc9a99',1.3,xy(u,0),[...xy(u+.06,.18*side),...xy(u+.09,.77*side),...xy(u+.1,side)])
 }
 c.beginPath();for(let j=0;j<=80;j++)c.lineTo(...xy(j/80,0));c.strokeStyle='#f1d899';c.lineWidth=3;c.stroke()
 }
 })
}
const plates=hues.map((_,i)=>[0,1,2].map(j=>carve(i,j)))
// 沿用原先的抽樣順序，只有主花的長花絲與雌蕊分層。
const moving=[],filaments=[]
const ring=plate(400,400,c=>{
 c.translate(200,200);dot(c,0,0,119,'#381b22')
 for(let j=0;j<190;j++){
  let a=j*2.4,r=123+60*rnd()+10*sin(a*6)
  let f={a,r,w:3+rnd()*5,stem:j%3?'#e29b37':paper,tip:j%4?'#ffbd42':paper}
  filaments.push(f)
  if(r>164 && moving.every(o=>cos(o.a-a)<.94) && moving.length<13) moving.push(f)
  else filament(c,f,0)
 }
})
function filament(c,f,bend){
 c.save();c.rotate(f.a)
 line(c,f.stem,1.9,[0,0],[75,0,f.r-34,bend*.32,f.r,bend])
 dot(c,f.r,bend,f.w,f.tip);c.restore()
}
const pistil=plate(180,180,c=>{
 c.translate(90,90)
 dot(c,0,0,85,ink)
 for(let i=0;i<500;i++){
 let a=i*2.4,r=3.7*Math.sqrt(i)
 dot(c,r*cos(a),r*sin(a),2+rnd()*2,i%5?'#819570':paper)
 }
})
const heart=plate(400,400,c=>{
 c.translate(200,200);dot(c,0,0,119,'#381b22')
 for(const f of filaments){let x=f.r*cos(f.a),y=f.r*sin(f.a);line(c,f.stem,1.9,[0,0],[x,y]);dot(c,x,y,f.w,f.tip)}
 c.drawImage(pistil,-90,-90)
})
function swayHeart(c,r,a){
 c.save();c.scale(r/200,r/200)
 c.drawImage(ring,-200,-200)
 const wind=sin(5*a+.38*sin(2*a))
 moving.forEach((f,i)=>{
  const phase=f.a+i*.75
  const gain=1.15+.28*ease((clock-10)/3)*(1-ease((clock-16)/4))
  const bend=lab.pulse(0)*22*sin(f.a*3+i*.32)+lab.tremor(i)+gain*(4*wind*cos(f.a)+8*sin((7+i%4)*a+phase)+2*sin(13*a+phase))
  filament(c,f,bend)
 })
 c.translate(1.4*(4.8*wind+1.2*sin(8*a)),3.92*sin(4*a+.6))
 c.rotate(.034*sin(5*a-.65))
 c.drawImage(pistil,-90,-90)
 c.restore()
}
const fern=plate(540,960,c=>{
 for(let j=0;j<19;j++){
 let u=j/19
 for(let s of [-1,1]){
 c.save();c.translate(270+66*sin(u*4),945-860*u);c.rotate(s*(1.2-.57*u)+.26*cos(4*u))
 let l=(208-151*u)*(.8+.2*rnd())
 c.drawImage(plates[3][j%3],-l*.165,-l,l*.33,l*1.04);c.restore()
 }}
 c.beginPath();for(let j=0;j<110;j++)c.lineTo(270+66*sin(j*.04),945-8.6*j)
 c.strokeStyle='#c3b679';c.lineWidth=4;c.stroke()
})
const grain=plate(320,320,(c,w,h)=>{
 let d=c.createImageData(w,h)
 for(let i=0;i<d.data.length;i+=4){d.data[i]=d.data[i+1]=d.data[i+2]=rnd()<.5?0:255;d.data[i+3]=rnd()*27}
 c.putImageData(d,0,0)
})
const texture=g.createPattern(grain,'repeat')
const moon=plate(960,960,c=>{
 c.translate(480,480);dot(c,0,0,423,'#ecd69d')
 for(let i=0;i<82;i++){
 let r=8+i*5.5
 c.beginPath();for(let j=0;j<=320;j++){
 let a=tau*j/320,R=r+sin(a*4+i*.09)*r*.022
 c.lineTo(R*cos(a)+23*sin(i*.06),R*sin(a))
 }
 c.strokeStyle=i<75?'#68472e':'#d7ac61';c.lineWidth=2+1.6*sin(i*.23);c.stroke()
 }
})
let W,H,S,clock=0,running=true,last=0,look=0,target=0
function resize(){
 let scale=min(devicePixelRatio||1,1.7,Math.sqrt(1720000/(innerWidth*innerHeight)))
 W=canvas.width=Math.round(innerWidth*scale);H=canvas.height=Math.round(innerHeight*scale);S=min(W,H)
 draw()
}
// 外部輸入僅接受音量及已解碼的本機圖像，預設不請求裝置權限。
let botanical=null
window.FloraMotion={

 async plant(file){if(!file){botanical=null;return}const img=new Image(),url=URL.createObjectURL(file)
 try{img.src=url;await img.decode();let f=min(1,900/max(img.width,img.height));botanical=plate(img.width*f,img.height*f,c=>c.drawImage(img,0,0,c.canvas.width,c.canvas.height))}finally{URL.revokeObjectURL(url)}},
 seek(seconds){clock=((seconds%28)+28)%28;draw()}
}
function stamp(img,len,width,angle,x=0,y=0){
 g.save();g.translate(x,y);g.rotate(angle);g.drawImage(img,-width/2,-len,width,len*1.035);g.restore()
}
function bloom(id,a,phase,hero,g){
 const t=min(clock,(28-clock)*1.62),breath=.03*sin(a*3+phase)
 let open=hero?ease((t-.3)/5.7):.66+.32*cos(a*2+phase)
 g.rotate(.17*sin(phase+a));g.scale(1,.84+.1*cos(phase+a))
 for(let row=0;row<3;row++){
 let n=[10,8,6][row]
 for(let j=0;j<n;j++){
 let q=j*2.399+row*4+phase,theta=tau*j/n+.32*row+.08*sin(q)
 let b=hero?ease((t-.48*row-.53*(1+sin(q)))/5):open
 let spread=hero?ease((clock-10-.65*row-.72*sin(q))/3.9)*(1-ease((clock-15.1-.62*cos(q))/4.3)):0
 let spin=spread*(1.8+sin(q)*2.8+cos(a*3+q)),d=spread*(.76+1.11*(1+cos(q)))
 let x=d*sin(theta+.82*spread)+spread*.48*sin(q+3*a)
 let y=-d*cos(theta+.82*spread)+spread*(.36*sin(q+5*a)+.25)
 let length=(1-.19*row)*(.95+.11*sin(q)+breath)*(.28+.72*b)
 let width=length*(id===1?.48:.77)*(.48+.52*b)*(.13+.87*Math.abs(cos(spin*.84)))
 // 以瓣根作軸，內外兩列有不同的傾角與展幅。離枝後回到原本軌跡。
 if(hero&&row>0){
  const wave=lab.opening(row,q)*(1-spread)**2
  const inside=row===2
  length*=1+wave*(inside?.195:.092)
  width*=1+wave*(inside?.135:.068)
  theta+=wave*(inside?.125:-.076)*(.76+.24*sin(q))
 }
 // 由內而外，瓣根保持在花托，飛離後不再接收震動。
 if(hero){
  const bounce=lab.pulse(3-row)*(1-spread)**2
  length*=1+bounce*(.093+.035*row)
  width*=1-bounce*.054
  theta+=bounce*(row===1?-.092:.074)*(.78+.22*sin(q))
 }
 stamp(plates[id][j%3],length,width,theta+spin+.19*(1-b)*sin(q)+.036*sin(q+a*4),x,y)
 }}
 let r=.14+.19*open+breath
 if(hero)swayHeart(g,r*(1+.156*lab.lift+.13*lab.pulse(0)),a)
 else g.drawImage(heart,-r,-r,r*2,r*2)
}
// 場景座標以畫面短邊為單位。鏡頭先穿過兩排枝葉，再沿另一側返回。
const garden=[]
function add(x,y,z,r,id,angle=0){garden.push({x,y,z,r,id,angle,p:rnd()*tau})}
for(let j=0;j<48;j++){
 let s=j%2?1:-1
 add(s*(.18+rnd()*2.65),.2+rnd()*1.65,2.14+rnd()*1.6,.65+rnd()*1.5,j%3?-1:-2,s*(rnd()-.85))
}
for(let j=0;j<23;j++)add((rnd()-.5)*4.5,rnd()*1.64-.74,2.08+rnd()*.98,.09+rnd()*.26,[1,2,5][j%3])
for(let s of [-1,1]){
 for(let j=0;j<10;j++)add(s*(.26+j*.115),1.08+.22*rnd(),1.82+rnd()*.24,.77+.7*rnd(),j%2?-2:-1,-s*rnd()*.68)
 for(let j=0;j<6;j++)add(s*(.44+j*.162),.45*sin(j*2.3+s),1.66+j*.024,.18+.13*rnd(),[1,2,5,1,0,2][j])
}
add(.13,-.065,1.59,.48,0)
add(-.46,.21,1.43,.26,1)
add(.63,.29,1.23,.22,2)
for(let s of [-1,1]){
 for(let j=0;j<7;j++){
 let z=.49+j*.12
 add(s*(.19+.061*j),.53+.04*j,z,.56+.44*rnd(),j%2?-2:-1,s*(rnd()*.78-.21))
 }
 add(s*.44,-.24*s,.81,.179,s<0?5:1)
 add(s*.31,-.06*s,.56,.115,s<0?2:0)
 add(s*.66,-.63,1.12,.7,-2,PI+s*.41)
}
garden.sort((a,b)=>b.z-a.z)
function draw(){
 let a=tau*clock/28,travel=.46*(1-cos(a)),eye=.125*sin(a)+look*.093,up=.06*sin(2*a)
 let aspect=W/H,wide=aspect>1?min(1.45,aspect/1.44):.83
 let bg=g.createRadialGradient(W*.51,H*.39,0,W*.5,H*.45,max(W,H)*.75)
 bg.addColorStop(0,'#45746b');bg.addColorStop(.7,'#112f35');bg.addColorStop(1,'#081d25')
 g.fillStyle=bg;g.fillRect(0,0,W,H)
 g.save();g.translate(W/2,H/2);g.scale(S,S)
 g.save();g.translate(-.16-eye*.24,-.17-up*.18);g.rotate(.09*sin(a));let m=.66+.1*travel;g.drawImage(moon,-m/2,-m/2,m,m);g.restore()
 for(let o of garden){
 let {x,y,z,r,id,p,angle}=o,d=z-travel
 if(d<.085)continue
 let sway=.019*sin(a*2+p)+.013*cos(3*a+x*5)
 let X=(x*wide-eye+sway)/d,Y=(y-up+.013*sin(a*2+p))/d,R=r/d
 if(Math.abs(X)>W/S/2+R*(id===0?4.6:1.4)+.28/d)continue
 g.save();g.translate(X,Y);g.globalAlpha=ease((d-.085)/.17)*(z>2?.56:.99)
 if(id<0){
 let img=id===-1?fern:plates[z>1?3:4][Math.floor(p*3)%3]
 if(botanical&&id===-2&&p<3)img=botanical
 stamp(img,R,R*img.width/img.height,angle+.063*sin(a*2+p))
 }else{
 let h=max(.1,H/S*.55-Y),dx=.19*sin(p)/d-sway/d
 for(let [col,w] of [[ink,1],['#829460',.63],['#f1cd86',.16]])
 line(g,col,.012*w/d,[0,0],[dx-.13*cos(p)/d,h*.39,.08/d,h*.75,dx,h])
 if(z<2){
 for(let j=0;j<2;j++){
 let u=.38+j*.26
 let xx=3*(1-u)**2*u*(dx-.13*cos(p)/d)+3*(1-u)*u*u*.08/d+dx*u**3
 stamp(plates[3][j],R*1.14,R*.45,(j?1:-1)*(.7+.31*cos(a+p)),xx,h*(3*(1-u)**2*u*.39+3*(1-u)*u*u*.75+u**3))
 }}
 g.scale(R,R)
 if(z>2){
   if(!o.print)o.print=plate(208,208,c=>{c.translate(104,104);c.scale(91,91);bloom(id,0,p,false,c)})
   g.rotate(.09*sin(a+p));g.drawImage(o.print,-1.14,-1.14,2.28,2.28)
 }else bloom(id,a,p,z===1.59,g)
 }
 g.restore()
 }
 g.restore()
 g.fillStyle=texture;g.fillRect(0,0,W,H)
}
function toggle(){running=!running;lab.play(running);last=0;button.textContent=running?'Ⅱ':'▶';button.setAttribute('aria-label',running?'暫停 / Pause':'播放 / Play')}
button.onclick=toggle
onkeydown=e=>{if(e.code==='Space'&&e.target===document.body){e.preventDefault();toggle()}}
canvas.onpointermove=e=>{target=2*e.clientX/innerWidth-1}
canvas.onpointerleave=canvas.onpointerup=()=>target=0
function frame(now){
 if(running&&(!last||now-last>=30)){
 let dt=last?min(.12,(now-last)/1000):0;last=now
 lab.tick(dt);if(!lab.locked){clock=(clock+dt)%28;look+=(target-look)*.09}draw()
 }
 requestAnimationFrame(frame)
}
onresize=resize;resize();requestAnimationFrame(frame)
