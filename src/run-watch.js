'use strict';
// The watch follows game time and accepted horizontal movement only. The
// avatar uses this same cadence for its animation (two steps per cycle).
const runWatch=(()=>{
 const pad=n=>String(n).padStart(2,'0');
 const clock=t=>pad(Math.floor(t/60))+':'+pad(Math.floor(t%60));
 function pace(v){
  if(v<.25)return '—';
  const s=Math.round(1000/v);
  return Math.floor(s/60)+'′'+pad(s%60)+'″'
 }
 const jog=5.2,sprint=8;
 function cadence(v){
  if(v<.25)return 0;
  return Math.round(Math.min(1,v/.7)*(90+78*Math.min(1,v/jog)+36*Math.max(0,Math.min(1,(v-jog)/(sprint-jog)))))
 }
 // Compare unrounded seconds across the full run, including extra distance.
 const limit=170,duration=20*60;
 const recovery=(meters,seconds)=>Math.max(0,Math.ceil(meters*limit/1000-seconds-1e-9));
 const fast=(meters,seconds)=>meters>0&&seconds*1000+1e-6<meters*limit;
 function average(meters,seconds){
  if(!meters)return '—';
  const s=Math.floor(seconds*1000/meters+1e-8);
  return Math.floor(s/60)+'′'+pad(s%60)+'″'
 }
 const band=v=>v<.25?'静止':v<2.6?'过慢':fast(v,1)?'过快':'正常';
 function create(){
  let v=0,spm=0,refresh=0;
  function clear(){v=spm=refresh=0}
  function sample(dt,delta,foot){
   if(dt<=0)return;
   const instant=delta/dt;
   v=instant<.25?0:v+(instant-v)*(1-Math.exp(-dt*3.6));
   spm=foot?cadence(v):0;
   refresh-=dt
  }
  function updated(){
   if(refresh>0)return false;
   refresh=.2;return true
  }
  return {sample,updated,clear,get speed(){return v},get steps(){return spm}}
 }
 return {duration,recovery,jog,sprint,pace,clock,cadence,band,create,fast,average}
})();
