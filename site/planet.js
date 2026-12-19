import * as THREE from 'three';
import {makeOrrery} from './orbital.js';
async function go(){
 const stage=document.getElementById('space'),canvas=document.getElementById('sky'),motion=document.getElementById('motion');
 const R=new THREE.WebGLRenderer({canvas,powerPreference:'low-power',antialias:true});
 R.toneMapping=THREE.ACESFilmicToneMapping;
 const world=new THREE.Scene(),C=new THREE.PerspectiveCamera(36,1,.15,240);
 const move=makeOrrery(THREE,world);
 await move.ready;
 let x=0,y=0,dx=0,dy=0,last=performance.now(),t=0,w,h,active=true;
 let paused=matchMedia('(prefers-reduced-motion: reduce)').matches;
 function size(){
    const rect=stage.getBoundingClientRect();let W=Math.max(2,rect.width),H=Math.max(2,rect.height);
    let ratio=Math.min(1.6,devicePixelRatio,Math.sqrt(3800000/W/H));
    R.setSize(Math.round(W*ratio),Math.round(H*ratio),false);
    w=7.42;h=w*H/W;
 }
 new ResizeObserver(size).observe(stage);size();
 function update(e){
   const r=stage.getBoundingClientRect();
   dx=Math.max(-1,Math.min(1,2*(e.clientX-r.left)/r.width-1))*3.5;
   dy=Math.max(-1,Math.min(1,1-2*(e.clientY-r.top)/r.height))*2.6;
 }
 stage.addEventListener('pointermove',update);
 stage.addEventListener('pointerdown',update);
 stage.addEventListener('pointerleave',()=>{dx=dy=0});
 const state=()=>{motion.setAttribute('aria-pressed',String(paused)); motion.querySelector('use').setAttribute('href',paused?'#playIcon':'#pauseIcon')};
 motion.onclick=()=>{paused=!paused;state()};state();
 function frame(now){
   requestAnimationFrame(frame);
   if(!active||document.hidden||now-last<23)return;
   const dt=Math.min(.05,(now-last)/1000); last=now;
   if(!paused)t+=dt;
   x+=(dx-x)*(1-Math.exp(-dt*6));y+=(dy-y)*(1-Math.exp(-dt*6));
   let a=x+Math.sin(t*.29)*1.3,b=y+.93*Math.sin(t*.51),z=15.05+1.9*Math.cos(t*.51),f=.15/z;
   C.position.set(a,b,z);C.projectionMatrix.makePerspective((-w-a)*f,(w-a)*f,(h-b)*f,(-h-b)*f,.15,240);
   C.projectionMatrixInverse.copy(C.projectionMatrix).invert();
   move(t,dt,C);R.render(world,C);
   if(!stage.classList.contains('on')){stage.classList.add('on');motion.hidden=false}
 }
 new IntersectionObserver(([entry])=>{active=entry.isIntersecting}).observe(stage);
 frame(performance.now()+30);
}
go().catch(()=>document.getElementById('space').classList.add('poster'));
