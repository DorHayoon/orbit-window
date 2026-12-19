import {Window3D} from './window.js';
import {Tracker} from './tracker/tracker.js';

const el=id=>document.getElementById(id);
const tiles=Array.from(document.querySelectorAll('.tile'));
const body=document.body, canvas=el('world'),panel=el('panel');
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const locale=window.orbitWords,{t}=locale;
const native=location.hostname==='appassets.androidplatform.net'||/OrbitWindow\//.test(navigator.userAgent);
const mobile=native||/Android|iPhone|iPad/i.test(navigator.userAgent)||matchMedia('(pointer:coarse)').matches;
const hasFull=!native&&document.fullscreenEnabled&&!!document.documentElement.requestFullscreen;
el('full').hidden=!hasFull;
body.classList.toggle('mobile',mobile);
if(mobile){
  el('distance').min=20;el('distance').step=1;
  el('height').min=6;
}
const defaults=mobile?{sensitivity:115,distance:35,height:15,preview:true}:{sensitivity:120,distance:70,height:39,preview:true};
const options={...defaults};
const storeKey=mobile?'orbit-mobile-1':'orbit-settings-1';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
try{
  const stored=JSON.parse(localStorage.getItem(storeKey)||'{}');
  for(const k of Object.keys(defaults))if(typeof stored[k]===typeof defaults[k])options[k]=stored[k];
}catch{}
let engine,active=0,changing=false,paused=reduced,manual=false,camMode=false,hadFace=false;
let lastActivity=performance.now(),noticeTimer,seekTimer;
let time=0,last=0,eye={x:0,y:0,z:18},cursor={x:0,y:0,z:1},state='stopped';
const controller=new Tracker(el('webcam'),report,{diagonalFov:mobile?77:60,mobile});
function translate(){
  el('language').value=locale.value;
  for(const node of document.querySelectorAll('[data-word]'))node.textContent=t(node.dataset.word);
  for(const [id,key] of [['ptitle','settings'],['guide',mobile?'mobileGuide':'desktopGuide'],['displayLabel',mobile?'deviceSize':'height'],['current','s'+active]])el(id).textContent=t(key);
  tiles.forEach((tile,i)=>tile.setAttribute('aria-label',tile.dataset.tip=t('s'+i)));
  document.querySelector('nav').setAttribute('aria-label',t('scenes'));
  for(const [id,key] of [['world','world'],['webcam','preview'],['dismiss','close']])el(id).setAttribute('aria-label',t(key));
  tooltip('adjust',t('settings'));
  tooltip('full',t(document.fullscreenElement?'shrink':'full'),'F');
  tooltip('center',t('center'),'C');
  label('center',t('center'));
  setMotion();controls();
  if(!el('failure').hidden)fail();
}
el('language').onchange=()=>{locale.set(el('language').value);translate();info('')};
window.addEventListener('languagechange',()=>{if(locale.value==='auto'){locale.set('auto',false);translate()}});
for(const details of document.querySelectorAll('[data-file]')){
  details.ontoggle=async()=>{
    const pre=details.querySelector('pre');
    if(!details.open||pre.textContent)return;
    try{
      const response=await fetch('./'+details.dataset.file);
      if(!response.ok)throw Error();
      pre.textContent=await response.text();
    }catch{pre.textContent=t('missingLicense')}
  };
}
function icon(id,name){el(id).querySelector('use').setAttribute('href','#'+name)}
function label(id,label){el(id).querySelector('span').textContent=label}
function tooltip(id,title,key){
 el(id).setAttribute('aria-label',title);
 el(id).title=title+(key?' ('+key+')':'');
}
function info(txt,ms=3000){
 clearTimeout(noticeTimer);
 el('notice').textContent=txt;el('notice').hidden=!txt;
 if(txt)noticeTimer=setTimeout(()=>el('notice').hidden=true,ms);
}
function size(){
 // Default workspace is the 39 cm high display. Correct for a non-maximized view.
 const displayFraction=clamp(innerHeight/(screen.height||innerHeight),.69,1);
 const portrait=innerHeight>innerWidth;
 const fraction=mobile?1:displayFraction;
 const physicalHeight=options.height*(mobile&&!portrait?innerHeight/innerWidth:1);
 const scaledHeight=mobile?10*Math.max(1,1.06*innerHeight/innerWidth):10;
 engine?.resize(innerWidth,innerHeight,devicePixelRatio,scaledHeight*options.distance/physicalHeight/fraction);
}
function values(){
 for(const [key,to] of [['sensitivity','sValue'],['distance','dValue'],['height','hValue']]){
   el(key).value=options[key];options[key]=+el(key).value;
   el(to).textContent=options[key]+(key==='sensitivity'?'%':t('cm'));
 }
 el('preview').checked=options.preview;
 el('mirror').classList.toggle('show',options.preview&&['searching','tracking','lost'].includes(state));
}
function save(){
 try{localStorage.setItem(storeKey,JSON.stringify(options))}catch{}
 values();size();
}
for(const key of Object.keys(defaults)){
 el(key).oninput=()=>{options[key]=key==='preview'?el(key).checked:+el(key).value;save()};
}
el('reset').onclick=()=>{Object.assign(options,defaults);save();resetEye()};
function settings(open){
 panel.hidden=!open;
 el('adjust').setAttribute('aria-expanded',String(open));
 if(open){info('');panel.scrollTop=0;el('dismiss').focus({preventScroll:true})}
 else if(panel.contains(document.activeElement))el('adjust').focus();
 wake();
}
el('adjust').onclick=()=>settings(panel.hidden);
el('dismiss').onclick=()=>settings(false);
document.addEventListener('pointerdown',e=>{if(!panel.hidden&&!panel.contains(e.target)&&!el('adjust').contains(e.target))settings(false)});
function setMotion(){
 icon('motion',paused?'play':'pause');
 tooltip('motion',t(paused?'play':'pause'),t('space'));
 el('motion').setAttribute('aria-pressed',String(paused));
}
document.addEventListener('click',e=>{if(e.detail>0)e.target.closest('button')?.blur()});
el('motion').onclick=()=>{paused=!paused;setMotion()};
function controls(){
 body.dataset.state=state;
 el('mode').textContent=t(camMode?state:(manual?(mobile?'touch':'mouse'):'demo'));
 icon('cam',camMode?'camOff':'camera');
 label('cam',t(camMode?(['loading','requesting'].includes(state)?'cancel':'stop'):'cam'));
 el('cam').setAttribute('aria-pressed',String(camMode));
 el('cam').title=t(camMode?'stopTip':'camTip');
 el('center').hidden=!camMode;el('source').hidden=camMode;
 el('center').disabled=state!=='tracking';
 icon('source',manual?'wand':(mobile?'touch':'mouse'));
 const method=t(manual?'back':(mobile?'manualTouch':'manualMouse'));
 label('source',method);tooltip('source',method,'M');
 values();
}
function report(code,detail){
 clearTimeout(seekTimer);
 state=code;camMode=!['error','stopped'].includes(code);
 if(code==='error'){
   const aliases=native?{NotFoundError:'noMobile',NotAllowedError:'deniedMobile',ModelError:'ModelMobile',NotSupportedError:'ModelMobile'}:{};
   info(t(aliases[detail]||detail||'error'),7600);
 }else if(code==='tracking'){
   if(!hadFace)info(t('started'),3200);
   else info('');
   hadFace=true;
 }else if(code==='searching'||code==='lost'){
   seekTimer=setTimeout(()=>info(t('seek'),4400),1200);
 }else if(code==='requesting'){info(t('prompt'),4500)}
 else info('');
 controls();wake();
}
el('cam').onclick=async()=>{
 if(camMode){controller.stop();return}
 if(document.hidden)return;
 hadFace=false;
 try{await controller.start()}catch{ /* reported by the tracker */ }
};
function resetEye(){
 if(camMode){info(controller.calibrate()?t('centered'):t('noFace'));}
 else {cursor={x:0,y:0,z:1};if(manual)info(t('centered'),1300)}
}
el('center').onclick=resetEye;
window.orbitPause=()=>{controller.stop();clearTouches();last=0};
window.orbitBack=()=>{
 if(!panel.hidden){settings(false);return true}
 return false;
};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mobile)window.orbitPause()});
window.addEventListener('pagehide',window.orbitPause);
window.addEventListener('orientationchange',()=>{clearTouches();size()});
el('source').onclick=()=>{
 if(camMode)return;
 manual=!manual;cursor={x:0,y:0,z:1};
 if(manual&&mobile&&!reduced){
   const g=options.sensitivity/100;
   cursor={x:eye.x/(4.2*g),y:eye.y/(2.2*g),z:eye.z/(engine?.neutral||eye.z)};
 }
 if(manual)info(t(mobile?'drag':'move'),3600);
 else info('');
 controls();
};
function changeView(e){
 cursor.x=clamp(2*e.clientX/innerWidth-1,-1,1);
 cursor.y=clamp(1-2*e.clientY/innerHeight,-1,1);
}
// Relative drag prevents jumps on first contact. Rebase when a second finger lifts.
const touches=new Map();
let gesture=null,lastTap=null;
function clearTouches(){touches.clear();gesture=null;lastTap=null}
function centerOfTouches(){
 const [a,b=a]=touches.values();
 return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,span:Math.max(10,Math.hypot(a.x-b.x,a.y-b.y))};
}
function startGesture(){
 gesture=touches.size?{...centerOfTouches(),origin:{...cursor},start:performance.now(),tap:touches.size===1}:null;
}
canvas.addEventListener('pointerdown',e=>{
 if(e.pointerType!=='touch'||camMode||!panel.hidden||touches.size>=2)return;
 canvas.setPointerCapture(e.pointerId);
 touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
 startGesture();
});
canvas.addEventListener('pointermove',e=>{
 if(camMode||!panel.hidden)return;
 if(e.pointerType!=='touch'){if(manual)changeView(e);return}
 if(!touches.has(e.pointerId)||!gesture)return;
 touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
 const next=centerOfTouches(),dx=next.x-gesture.x,dy=next.y-gesture.y;
 if(gesture.tap&&Math.hypot(dx,dy)<4)return;
 gesture.tap=false;lastTap=null;
 if(!manual){
   manual=true;controls();
   const g=options.sensitivity/100;
   gesture.origin={x:eye.x/(4.2*g),y:eye.y/(2.2*g),z:eye.z/(engine?.neutral||eye.z)};
 }
 cursor.x=clamp(gesture.origin.x+dx*2.4/innerWidth,-1,1);
 cursor.y=clamp(gesture.origin.y-dy*3.4/innerHeight,-1,1);
 cursor.z=clamp(gesture.origin.z*gesture.span/next.span,.46,1.63);
});
function endTouch(e){
 if(!touches.delete(e.pointerId))return;
 const now=performance.now();
 if(e.type==='pointerup'&&gesture?.tap&&now-gesture.start<300){
   if(lastTap&&now-lastTap.time<325&&Math.hypot(e.clientX-lastTap.x,e.clientY-lastTap.y)<42){
     resetEye();lastTap=null;
   }else lastTap={x:e.clientX,y:e.clientY,time:now};
 }
 startGesture();
 if(gesture)gesture.tap=false;
}
for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,endTouch);
canvas.addEventListener('wheel',e=>{
 if(camMode||!panel.hidden)return;
 if(!manual){manual=true;controls()}
 cursor.z=clamp(cursor.z*Math.exp(.00115*clamp(e.deltaY,-200,200)),.46,1.63);
},{passive:true});
function wake(){
 lastActivity=performance.now();body.classList.remove('immersive');
}
['pointermove','pointerdown','keydown','wheel','focusin'].forEach(name=>document.addEventListener(name,wake,{passive:true}));
async function full(){
 if(!hasFull)return;
 try{
  if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();
 }catch{info(t('fullError'))}
 wake();
}
document.addEventListener('fullscreenchange',()=>{
 const on=!!document.fullscreenElement;icon('full',on?'shrink':'expand');
 tooltip('full',on?t('shrink'):t('full'),'F');wake();size();
});
el('full').onclick=full;if(!mobile)canvas.ondblclick=full;
async function scene(i){
 if(changing||!engine||i===active)return;
 changing=true;
 try{
   await engine.load(i);
   body.classList.add('switch');
   if(!reduced)await wait(175);
   active=i;
   tiles.forEach((tile,n)=>tile.setAttribute('aria-pressed',String(i===n)));
   el('current').textContent=tiles[i].getAttribute('aria-label');
   await new Promise(requestAnimationFrame);
   await new Promise(requestAnimationFrame);
 }catch(e){console.error(e);info(t('loadError'))}
 finally{body.classList.remove('switch');changing=false}
}
tiles.forEach((tile,i)=>tile.onclick=()=>scene(i));
window.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.shiftKey||e.altKey||e.metaKey||e.repeat)return;
 if(e.code==='Escape'&&!panel.hidden){settings(false);return}
 if(e.target.matches('input,select,summary'))return;
 if(e.code==='Space'){
  if(e.target.matches('button:focus-visible'))return;
  e.preventDefault();el('motion').click();
 }
 if(e.code==='KeyC')resetEye();
 if(e.code==='KeyF')full();
 if(e.code==='KeyM'&&!camMode)el('source').click();
 if(/^Digit[123]$/.test(e.code))scene(+e.code.slice(-1)-1);
 if(e.code==='ArrowRight')scene((active+(document.dir==='rtl'?2:1))%3);
 if(e.code==='ArrowLeft')scene((active+(document.dir==='rtl'?1:2))%3);
});
function render(now){
 const dt=last?Math.min(.08,(now-last)/1000):0;last=now;
 if(!paused)time+=dt;
 const neutral=engine.neutral,gain=options.sensitivity/100;
 let x=0,y=0,z=neutral,speed=7.6;
 if(camMode){
   const pose=controller.sample();
   if(pose.confidence){
     x=pose.x*neutral*gain;
     y=pose.y*neutral*gain;
     z=neutral*(1+(pose.z-1)*gain);
     speed=46;
   }else speed=3.2;
 }else if(manual){
   x=cursor.x*4.2*gain;y=cursor.y*2.2*gain;
   z=neutral*cursor.z;speed=13;
 }else if(!reduced){
   x=2.46*Math.sin(.425*time);
   y=1.16*Math.sin(.545*time);
   z=neutral*(1-.205*Math.sin(time*.369));
 }
 const k=1-Math.exp(-speed*dt);
 eye.x+=(clamp(x,-engine.w*.89,engine.w*.89)-eye.x)*k;
 eye.y+=(clamp(y,-engine.h*.86,engine.h*.86)-eye.y)*k;
 eye.z+=(clamp(z,7.3,mobile?98:43)-eye.z)*k;
 engine.draw(active,time,paused?0:dt,eye.x,eye.y,eye.z);
 if(now-lastActivity>3700&&panel.hidden&&(document.fullscreenElement||state==='tracking'||(native&&manual))&&!body.classList.contains('immersive'))body.classList.add('immersive');
 requestAnimationFrame(render);
}
function fail(){
 el('failure').textContent=t(mobile?'webglMobile':'webgl');
 el('failure').hidden=false;
}
async function boot(){
 translate();
 engine=new Window3D(canvas,mobile);
 size();eye.z=engine.neutral;
 await engine.load(0);
 engine.draw(0,0,0,0,0,eye.z);
 body.classList.add('ready');
 requestAnimationFrame(render);
 window.addEventListener('resize',size);
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();controller.stop();fail()});
 canvas.addEventListener('webglcontextrestored',()=>location.reload());
}
boot().catch(e=>{console.error(e);fail()});

