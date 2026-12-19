// Deterministic offline data maps, generated from seed.
const {sin,cos,sqrt,exp,abs,max,min,floor,PI,pow}=Math, TAU=2*PI
let seed=94318534
function rnd(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
const n=Float32Array.from({length:512*512},()=>rnd()*2-1)
function mix(x,y,t){return x+(y-x)*t}
const clamp=x=>min(max(x,0),1),h=t=>t*t*(3-2*t),step=(a,b,x)=>h(clamp((x-a)/(b-a)))
function noise(x,y,period=512) {
   const ix=floor(x),iy=floor(y),fx=h(x-ix),fy=h(y-iy)
   const a= ix&(period-1),b=(ix+1)&(period-1),c=(iy&511)*512,d=((iy+1)&511)*512
   return mix(mix(n[a+c],n[b+c],fx),mix(n[a+d],n[b+d],fx),fy)
}
function fbm(x,y,k=5,r=.55,period=512) {
  let t=0,a=1
  while(k-- >0){t+=noise(x,y,period)*a; a*=r;x=x*2+1.43;y=y*2+5.28;period=min(512,2*period)}
  return t
}
function build(w,fx,name,quality=96,ht=w/2){
   console.time(name)
   const data=Buffer.alloc(w*ht*3)
   for(let j=0,i=0;j<ht;j++)for(let k=0;k<w;k++) {
      const c=fx(k/w,j/ht,k,j)
      for(let t=0;t<3;t++) data[i++]=Math.round(clamp(c[t])*255)
   }
   const z=require('node:child_process').spawnSync('ffmpeg.exe', ['-loglevel','warning','-y','-f','rawvideo','-pix_fmt','rgb24','-s',w+'x'+ht,'-i','-','-frames:v','1','-c:v','libwebp','-quality',String(quality),name+'.webp'], {input:data});
   if(z.status)console.log(z.error,z.stderr.toString())
   console.timeEnd(name)
}
function bands(u,v){
   // Differential rotation stretches the fine detail of storms at each latitude.
   let y=(.5-v)*PI, x=u*TAU+0.43*noise(y*3,1.1)
   const high=fbm(y*54,u*512,3,.48)
   let a=u+.0065*fbm(u*32,y*49,4,.52,32)+.018*noise(y*52,5)
   let b=y+.017*fbm(a*32,y*41,4,.52,32)+.0012*high
   a+=.035*noise(19,b*33)+.0032*noise(a*128,103*b,128)
   let p=fbm(a*64,b*100,5,.6,64)
   let r=fbm(a*256,b*400,3,.6,256)
   let q=fbm(u*32,y*92,4,.6,32)
   let lat=y+.0052*p+.0018*r+.0022*q+.005*fbm(u*8,y*7,3,.45,8)
   // Horizontal belt layers and turbulence.
   let low=fbm(7*lat,27.3,4,.6),med=fbm(36*lat,1.4223,4,.52), hi=fbm(172*lat,53.117,3,.56)
   let brown=.42+.3*low+.19*med+.147*hi+.045*p+.0125*q+.028*r
   let l=abs(lat)
   brown+=.3*step(.095,.125,l)*step(.28,.234,l)+.21*step(.325,.36,l)*step(.52,.49,l)
   brown-=.295*step(.16,.1,l)+.127*step(.3,.24,l)*step(.275,.298,l)+.16*step(.71,.73,l)*step(.89,.81,l)
   let cool=step(.60,1.24,l+.074*low+.032*med+.036*hi)
   let val=.93-.20*step(.84,1.45,l)+.021*hi+.03*med+.04*r+.014*p+.008*high+.019*(rnd()-.5)
   return [val*mix(.992-.274*brown,.49-.12*brown,cool),val*mix(.914-.423*brown,.59-.167*brown,cool),val*mix(.748-.491*brown,.647-.135*brown,cool)]
}
function moon(){
   const w=2048,h=w/2,data=new Float32Array(w*h),density=new Float32Array(w*h)
   let t=0
   for(let j=0;j<h;j++)for(let k=0;k<w;k++) {
      const u=k/w,v=j/h
      const a=fbm(u*16,v*8,6,.556,16), b=fbm(u*32,v*16,6,.556,32)
      const rock=fbm(u*256+4*b,v*128+7*a,4,.64,256)
      const c=fbm(u*8+1.12*b,v*4+.79*a,7,.65,8)
      const d=1-abs(fbm(u*16+.72*b,v*8+1.1*a,6,.61,16))
      data[t]=a*1.7+b*1.2+c*.8+rock*.43+d*1.3+(rnd()-.5)*.32
      density[t]=clamp(.59+(.073*a+.073*b+.082*c+.084*d)+.071*rock+.034*(rnd()-.5));t++
   }
   for(let i=0;i<23500;i++){
      const x=rnd()*w,y=rnd()*h,r=min(103,.84*pow(23500/(i+1),.525))*(.69+.64*rnd()),asp=max(.35,sin(y/h*PI))
      const depth=.19*pow(r,.92)*(.72+.62*rnd()),dirt=rnd()*.146
      const peak=step(9,26,r)*rnd()*.61
      const decay=rnd()*.7+.3
      for(let j=Math.max(0,floor(y-r*1.65));j<min(h,y+r*1.65);j++)for(let k=floor(x-r*1.65/asp);k<x+r*1.65/asp;k++){
         const dx=(x-k)*asp,dy=y-j,ij=(k+w)%w+j*w
         let q=sqrt(dx*dx+dy*dy)/r
         if(q>1.6)continue
         let tc=.5+noise(dx/5,dy/5)*.33+rnd()*.12
         q*=1+.078*(tc-.5)
         const rim=exp(-((q-1.03)**2)*64),bowl=step(.995,.48,q),middle=exp(-q*q*54)
         const shock=step(1.6,.4,q)
         data[ij]+=depth*(.31*rim*(.69+.71*tc)-.81*bowl+peak*middle+shock*.075*(tc-.5))
         density[ij]+=decay*(rim*.13-bowl*dirt+shock*.117*(tc-.1))
      }
   }
   build(w,(u,v,x,y)=>{
      const i=x+w*y
      let dx=(data[(x+1)%w+w*y]-data[(x+w-1)%w+w*y])*.183
      let dy=(data[min(h-1,y+1)*w+x]-data[max(0,y-1)*w+x])*.183
      return [density[i],.5+dx,.5-dy]
   },'regolith',99)
}
function space(u,v){
   let x=(u-.5)*3.8,y=(.5-v)*2.62
   let q=fbm(x*2.74+5.7,y*3+13.2,6,.55)
   let a=fbm(x*3.1-.48*q,y*3.3+.4*q,8,.576)
   let z=fbm(x*8+a*2,y*8+q,8,.54)
   let r=abs(fbm(x*5+2*a,y*5+.75*z,8,.622))
   let arm=y-.35*x+.24+.166*q+.12*a
   let mist=exp(-4.22*arm*arm)+.11
   let nebula=mist*(.8+.3*q+.45*z+.24*a+.235*r)*(.63+.4*step(.2,.87,r))
   let dark=(1-.84*exp(-49*(arm+.12*z+.056*q)**2))*(.6+.38*step(-.24,.3,z))
   let cloudy=nebula*dark
   let shader=clamp(.5+.68*x-.28*q-.18*a)
   let l=.05*mist+.056*dark+.021*q+.011*z+.12*cloudy+.01*(rnd()-.5)
   return [.093+l*mix(1.47,.68,shader),.12+l*mix(1.15,1.31,shader),.172+l*mix(.9,1.97,shader)]
}
for(const item of process.argv.slice(2)){
 if(item==='bands')build(3072,bands,'bands',97)
 if(item==='space')build(3072,space,'veil',95,2048)
 if(item==='moon')moon()
}
