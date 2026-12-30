'use strict';
// The installed game recognises a gesture in GameActivity. Web builds use
// DeviceMotion when available. Neither source controls distance or scoring.
const rideMotion=(()=>{
 const native=location.href==='file:///android_asset/game.html';
 const channel=native?'sutrideshake':'devicemotion';
 let action=null,listening=false,suspended=false,permission='idle';
 let previous=-1,peak=-1,until=-1,wasLinear,gx,gy,gz,bx,by,bz,px,py,pz;
 function fire(){
  if(listening&&!document.hidden&&!paused)action()
 }
 function valid(v){return v&&Number.isFinite(v.x)&&Number.isFinite(v.y)&&Number.isFinite(v.z)}
 function motion(e){
  const linear=!!valid(e.acceleration);
  const a=linear?e.acceleration:e.accelerationIncludingGravity;
  if(!valid(a))return;
  const ms=e.timeStamp;
  if(!Number.isFinite(ms)||ms<=previous)return;
  if(previous<0||ms-previous>340||wasLinear!==linear){
   gx=linear?0:a.x;gy=linear?0:a.y;gz=linear?0:a.z;
   wasLinear=linear;peak=-1
  }
  // Keep the same reference for both impulses. Otherwise one hard tap
  // shifts the gravity filter and returning to rest looks like a reversal.
  if(ms-peak>340)peak=-1;
  if(peak<0){bx=gx;by=gy;bz=gz}
  const x=a.x-bx,y=a.y-by,z=a.z-bz;
  if(!linear){
   const dt=ms-previous,blend=dt/(240+dt);
   gx+=(a.x-gx)*blend;gy+=(a.y-gy)*blend;gz+=(a.z-gz)*blend
  }
  previous=ms;
  if(ms<until)return;
  const power=x*x+y*y+z*z;
  // A gentle shake can have a softer return stroke. Match RideShake in
  // GameActivity.java so Android and web share thresholds and timing.
  if(peak<0){
   if(power<2.25*2.25)return;
   peak=ms;px=x;py=y;pz=z
  }else if(ms-peak>=35&&power>=1.8*1.8&&x*px+y*py+z*pz<-.5*Math.sqrt(power*(px*px+py*py+pz*pz))){
   peak=-1;until=ms+750;fire()
  }
 }
 function sync(){
  const on=!!action&&!suspended&&!document.hidden&&permission==='granted';
  if(listening===on)return;
  listening=on;
  previous=peak=until=-1;
  if(on)window.addEventListener(channel,native?fire:motion);
  else window.removeEventListener(channel,native?fire:motion);
  if(native)location.href='sutgame://motion/'+(on?'on':'off')
 }
 function start(onShake){
  if(action){action=onShake;return}
  action=onShake;suspended=paused;
  if(permission==='pending'||permission==='denied')return;
  if(native||!window.DeviceMotionEvent?.requestPermission)permission='granted';
  if(permission==='granted'){sync();return}
  // Request only from the run start gesture. A late response must never
  // revive a cancelled run or attach a second listener.
  permission='pending';
  try{
   window.DeviceMotionEvent.requestPermission().then(result=>{
    permission=result;sync()
   }).catch(()=>{permission='denied'})
  }catch{permission='denied'}
 }
 function stop(){action=null;sync()}
 function pause(on){suspended=on;sync()}
 document.addEventListener('visibilitychange',sync);
 return {start,stop,pause,get active(){return listening}}
})();
