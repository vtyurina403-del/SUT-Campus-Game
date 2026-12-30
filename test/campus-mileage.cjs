'use strict';
const {chromium}=require('playwright'),enter=require('./enter-game.js');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const file=require('node:url').pathToFileURL(path.resolve(process.env.TEST_HTML||'又见沈工大.html')).href;
const dir=fs.mkdtempSync('checks/mileage-');
async function check(b,mobile){
 const errors=[],p=await b.newPage({offline:true,isMobile:mobile,hasTouch:mobile,viewport:mobile?{width:750,height:364}:{width:1280,height:720}});
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto(file);await enter(p);
 p.setDefaultTimeout(3500);
 const snap=n=>p.screenshot({path:dir+'/'+(mobile?'phone':'pc')+'-'+n+'.jpg',quality:90});
 const tap=s=>p.locator(s)[mobile?'tap':'click']();
 const press=k=>p.keyboard.press(k);
 const step=t=>p.evaluate(t=>window.advanceTrack(t),t);
 const drive=async(k,t)=>{await p.keyboard.down(k);await step(t);await p.keyboard.up(k);await step(.5)};
 const state=()=>p.evaluate(()=>[campusRun.active,campusRun.count,Math.floor(campusRun.meters),wallet.balance,campusRun.due]);
 // Reproducible course on the running track. No writes to player, wallet,
 // checkpoint, distance or clock state beyond advancing the normal simulation.
 await p.evaluate(()=>{
  renderer.setAnimationLoop(null);
  const a=-12*PI/180;
  const point=v=>({x:165+40*cos(a)-v*sin(a),y:-374+40*sin(a)+v*cos(a),name:'跑道'});
  runCourse.generate=()=>[30,-30,12,-12,0].map(point);
  const q=point(-40);if(!warp(q.x,q.y))throw Error('track');
  window.advanceTrack=t=>{
   if(paused)return;
   for(let i=0;i<Math.round(t*30);i++){
    now+=1/30;
    for(let j=0;j<3;j++)drive(1/90);
    campusRun.step(1/30);
   }
   renderGame(1/30);paintUI()
  }
 });
 const init=async(k,m)=>{
  await press('k');await tap('[data-km="'+m+'"]');await tap('[data-cycle="'+k+'"]');await tap('#runStart');await step(.1)
 };
 const initial=(await state())[3];
 await init('foot',mobile?1600:2000);
 await drive('w',10.3);await snap('skipped');
 assert.equal((await state())[1],0,'crossed 2,4,5 and 3 early');
 await drive('w',3.25);assert.equal((await state())[1],1);
 await drive('s',11.6);assert.equal((await state())[1],2);
 await drive('w',8);assert.equal((await state())[1],3);
 await drive('s',4.64);assert.equal((await state())[1],4);
 await drive('w',2.32);
 console.log('five stops',await state());
 assert.equal((await state())[1],5);assert.equal((await state())[3],initial);
 await drive('s',5.67);
 // Jog the extra distance. A sustained sprint now exceeds the finish limit.
 for(let i=0;i<36&&(await state())[0];i++)await drive(i%2?'s':'w',11.37);
 console.log('finish',await state());await snap('finish');
 assert.deepEqual(await state(),[false,5,mobile?1600:2000,initial+6000,false]);
 await step(2);assert.equal((await state())[3],initial+6000);
 await p.evaluate(()=>{const a=-12*PI/180;warp(165+40*cos(a)+40*sin(a),-374+40*sin(a)-40*cos(a))});
 await init(mobile?'ebike':'bike',2000);
 await p.waitForFunction(()=>rideMotion.active);
 await drive('w',2);assert((await state())[2]>11);
 await drive('s',21);
 assert((await state())[4]);await step(6);
 await snap('paused');const distance=(await state())[2];
 await drive('w',.9);assert.equal((await state())[2],distance);
 if(mobile){
  for(const x of [5.5,-5.5]){
   await p.evaluate(x=>window.dispatchEvent(new DeviceMotionEvent('devicemotion',{acceleration:{x,y:0,z:0}})),x);
   await p.waitForTimeout(95)
  }
 }else await press('Space');
 assert(!(await state())[4]);await drive('w',.8);assert((await state())[2]>distance);
 await press('4');await step(.2);assert(await p.evaluate(()=>onWheels()&&!cycles.active&&rideMotion.active));
 await press('r');assert(await p.evaluate(()=>!campusRun.active&&!rideMotion.active&&!cycles.active));
 await p.reload();await enter(p);assert.equal((await state())[3],initial+6000);
 assert.deepEqual(errors,[]);await p.close()
}
(async()=>{
 console.log(dir);
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
 try{await check(b,false);await check(b,true)}finally{await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,770));process.exitCode=1})
