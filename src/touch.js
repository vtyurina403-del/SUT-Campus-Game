'use strict';
// One pointer can drive and a second can aim, including on a held fire button.
const thumbs=(()=>{
 const walking=()=>onFoot()&&!campusRun.ride;
 let stick=null,route='',padBounds;
 const arrows=new Map(),buttons=new Map(),holds=new Map();
 const dir={forward:[0,1],back:[0,-1],left:[-1,0],right:[1,0]};
 function centerStick(){
  stick=null;joyX=joyY=0;
  ui.joystick.classList.remove('engaged');
  ui.joystick.style.transform='';
  ui.joystick.firstElementChild.style.transform=''
 }
 function steer(e){
  if(stick?.id!==e.pointerId)return;
  const x=e.clientX-stick.x,y=e.clientY-stick.y,r=hypot(x,y),extent=stick.r;
  const distance=clamp((r/extent-.095)/.905,0,1);
  joyX=x*distance/max(.001,r);joyY=-y*distance/max(.001,r);
  ui.joystick.firstElementChild.style.transform='translate3d('+joyX*extent+'px,'+(-joyY*extent)+'px,0)'
 }
 function grab(e,floating){
  if(stick||!walking()||paused||busy())return;
  const el=ui.joystick,r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
  let cx=x,cy=y;
  if(floating){
   // Follow a thumb that lands outside the ring, without throwing it off-screen.
   cx=clamp(e.clientX,r.width*.38,innerWidth*.38);
   cy=clamp(e.clientY,innerHeight*.36,innerHeight-r.height*.35);
   el.style.transform='translate3d('+(cx-x)+'px,'+(cy-y)+'px,0)'
  }
  e.preventDefault();el.setPointerCapture(e.pointerId);
  el.classList.add('engaged');
  stick={id:e.pointerId,x:cx,y:cy,r:r.width*.305};steer(e)
 }
 function syncPad(){
  let x=0,y=0;
  for(const pair of arrows.values()){x+=pair[0];y+=pair[1]}
  joyX=clamp(x,-1,1);joyY=clamp(y,-1,1);
  for(const [k,el] of buttons){
   const [a,b]=dir[k];
   el.classList.toggle('pressed',a*joyX+b*joyY>0)
  }
 }
 function slidePad(e){
  if(!arrows.has(e.pointerId))return;
  const r=padBounds;
  const x=(e.clientX-r.left)/r.width-.5,y=.5-(e.clientY-r.top)/r.height;
  const d=hypot(x,y);
  // Diagonals keep the throttle down while the same thumb steers.
  const component=v=>d>.101&&abs(v)>.42*d?Math.sign(v):0;
  arrows.set(e.pointerId,[component(x),component(y)]);syncPad()
 }
 function startLook(e){
  if(drag||paused||busy())return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY}
 }
 function moveLook(e){
  if(drag?.id!==e.pointerId)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  drag.x=e.clientX;drag.y=e.clientY;
  if(dx||dy)lookAround(dx,dy,clamp(4.2/innerWidth,.0038,.007))
 }
 function stopLook(e){
  if(drag?.id===e.pointerId)drag=null
 }
 function hold(el,on,off,canAim=false){
  el.onpointerdown=e=>{
   if(paused||busy()||holds.has(el))return;
   e.preventDefault();el.setPointerCapture(e.pointerId);holds.set(el,{id:e.pointerId,off});
   if(canAim)startLook(e);
   on()
  };
  if(canAim)el.onpointermove=moveLook;
  el.onpointerup=el.onpointercancel=el.onlostpointercapture=e=>{
   if(holds.get(el)?.id!==e.pointerId)return;
   holds.delete(el);stopLook(e);off()
  }
 }
 function reset(){
  for(const {off} of holds.values())off();
  holds.clear();arrows.clear();syncPad();centerStick();drag=null;touchLift=0;
  ui.quickCrew.hidden=true
 }
 function bind(){
  canvas.onpointerdown=e=>{
   if(e.pointerType==='mouse'||paused||busy())return;
   if(coarse&&walking()&&e.clientX<innerWidth*.39&&e.clientY>innerHeight*.34){
    grab(e,true);return
   }
   e.preventDefault();canvas.setPointerCapture(e.pointerId);startLook(e)
  };
  canvas.onpointermove=moveLook;
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=stopLook;
  const stickEl=ui.joystick,pad=ui.drivePad;
  stickEl.onpointerdown=e=>grab(e,false);
  stickEl.onpointermove=steer;
  stickEl.onpointerup=stickEl.onpointercancel=stickEl.onlostpointercapture=e=>{
   if(stick?.id===e.pointerId)centerStick()
  };
  for(const el of pad.querySelectorAll('button'))buttons.set(el.dataset.dir,el);
  pad.onpointerdown=e=>{
   if(paused||busy()||walking())return;
   e.preventDefault();pad.setPointerCapture(e.pointerId);padBounds=pad.getBoundingClientRect();
   const k=e.target.closest('button')?.dataset.dir;
   arrows.set(e.pointerId,dir[k]||[0,0]);
   if(k)syncPad();else slidePad(e)
  };
  pad.onpointermove=slidePad;
  pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=e=>{
   if(arrows.delete(e.pointerId))syncPad()
  };
  hold(ui.runSprint,()=>keys.add('RunSprint'),()=>keys.delete('RunSprint'),true);
  hold(ui.fire,fireStart,fireEnd,true);
  hold(ui.scope,scopeStart,()=>aimHeld=false,true);
  hold(ui.rise,()=>touchLift=1,()=>{if(touchLift===1)touchLift=0});
  hold(ui.lower,()=>touchLift=-1,()=>{if(touchLift===-1)touchLift=0});
  if(coarse)window.addEventListener('resize',reset)
 }
 function update(){
  const next=walking()?'walk':inAir()?'air':mode;
  if(next===route)return;
  if(route)reset();
  route=next;ui.hud.dataset.travel=route;
  ui.drivePad.hidden=walking()||!coarse;
  ui.joystick.hidden=!walking()
 }
 return {bind,reset,update}
})();
