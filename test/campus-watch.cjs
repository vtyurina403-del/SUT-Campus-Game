'use strict';
const {chromium}=require('playwright'),enter=require('./enter-game.js');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const file=require('node:url').pathToFileURL(path.resolve(process.env.TEST_HTML||'又见沈工大.html')).href;
const dir=fs.mkdtempSync('checks/watch-');
async function check(b,mobile){
 const errors=[],p=await b.newPage({offline:true,isMobile:mobile,hasTouch:mobile,viewport:mobile?{width:640,height:320}:{width:1280,height:720}});
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto(file);await enter(p);
 p.setDefaultTimeout(3500);
 const snap=n=>p.screenshot({path:dir+'/'+(mobile?'phone':'pc')+'-'+n+'.jpg',quality:94});
 const tap=s=>p.locator(s)[mobile?'tap':'click']();
 const step=t=>p.evaluate(t=>window.advanceTrack(t),t);
 const state=()=>p.evaluate(()=>[campusRun.active,campusRun.count,Math.floor(campusRun.meters),wallet.balance,campusRun.due]);
 const run=async(k,t)=>{await p.keyboard.down(k);await step(t);await p.keyboard.up(k)};
 const leg=async(k,t)=>{await run(k,t);await step(.5)};
 const gesture=()=>p.evaluate(()=>{
  const t=window.moveTime=(window.moveTime||0)+1000;
  for(const [ms,x] of [[0,.2],[30,2.75],[112,-2.4]]){
   const e=new DeviceMotionEvent('devicemotion',{acceleration:{x,y:0,z:0}});
   Object.defineProperty(e,'timeStamp',{value:t+ms});window.dispatchEvent(e)
  }
 });
 const metrics=()=>p.evaluate(()=>[ui.runMeters.textContent,ui.runPace.textContent,ui.runCadence.textContent,ui.runBand.textContent,ui.runTime.textContent]);
 const init=async(k,m)=>{
  if(mobile)await tap('#earnNow');else await p.keyboard.press('k');
  await tap('[data-km="'+m+'"]');await tap('[data-cycle="'+k+'"]');await tap('#runStart');await step(.1)
 };
 await p.evaluate(()=>{
  renderer.setAnimationLoop(null);
  const a=-12*PI/180;
  const point=v=>({x:165+40*cos(a)-v*sin(a),y:-374+40*sin(a)+v*cos(a),name:'北区跑道'});
  runCourse.generate=()=>[30,-30,12,-12,0].map(point);
  window.resetTrack=()=>{const q=point(-40);if(!warp(q.x,q.y))throw Error('track')};
  resetTrack();
  window.advanceTrack=t=>{
   if(paused)return;
   for(let i=0;i<Math.round(t*30);i++){
    now+=1/30;
    for(let j=0;j<3;j++)drive(1/90);
    campusRun.step(1/30)
   }
   renderGame(1/30);paintUI()
  }
 });
 const initial=(await state())[3],goal=mobile?1600:2000;
 await init('foot',goal);
 await run('w',3);await snap('jog');
 console.log('jog',await metrics());
 assert.deepEqual((await metrics()).slice(1,4),['3′12″','168','正常']);
 if(mobile){
  const before=await state(),time=(await metrics())[4];
  await gesture();assert(await p.isVisible('#runAd'));await snap('ad');
  await p.keyboard.press('r');await p.keyboard.press('k');await step(3);await gesture();
  assert(await p.evaluate(()=>paused&&campusRun.adVisible&&!rideMotion.active));
  assert.deepEqual(await state(),before);assert.equal((await metrics())[4],time);
  await tap('#runAdResume');assert(await p.evaluate(()=>!paused&&rideMotion.active));
  await gesture();assert(!await p.isVisible('#runAd'));
 }
 await run('w',7.3);await step(.5);
 assert.equal((await state())[1],0);
 // Cross the mileage threshold without entering the first checkpoint.
 // Alternate a short sprint and a jog to stay within the pace limit.
 for(let i=0;i<(mobile?19:24);i++){
  for(const key of ['s','w']){
   await p.keyboard.down('Shift');await run(key,1.1);await p.keyboard.up('Shift');
   await leg(key,6.7)
  }
 }
 const before=await state();
 console.log('over target',before);
 assert(before[0]&&before[1]===0&&before[2]>goal&&before[3]===initial);
 assert.equal((await metrics())[0],before[2]+' / '+goal+' m');
 assert(await p.evaluate(()=>ui.runBar.firstElementChild.style.transform==='scaleX(1)'));
 await run('w',1.3);await snap('extra');
 if(mobile)await tap('#runMeter');else await p.keyboard.press('k');
 assert.match(await p.innerText('#routeTip'),/里程达标/);
 await tap('#runStart');await leg('w',1.95);
 assert.equal((await state())[1],1);
 if(mobile){
  await run('s',3);
  await gesture();assert(await p.isVisible('#runAd'));
  await p.evaluate(()=>window.sutBack());
  assert(await p.evaluate(()=>!paused&&!campusRun.adVisible));
  await leg('s',8.6)
 }else await leg('s',11.6);
 await leg('w',8);await leg('s',4.64);await leg('w',2.32);
 const final=await state();console.log('paid',final);
 assert(!final[0]&&final[1]===5&&final[2]>before[2]&&final[3]===initial+6000);
 assert((await p.innerText('#toast')).includes(final[2]+' m'));
 await snap('result');await step(2);assert.deepEqual(await state(),final);
 await p.evaluate(()=>resetTrack());
 await init(mobile?'ebike':'bike',goal);
 await run('w',3.5);console.log('ride',await metrics());await snap('ride');
 assert.deepEqual((await metrics()).slice(2,4),['0','过快']);
 if(mobile){
  await gesture();assert(await p.isVisible('#runAd'));await tap('#runAdClose');
  assert(await p.evaluate(()=>!paused&&!campusRun.adVisible))
 }
 await leg('s',10);assert((await state())[4]);
 await snap('due');
 if(mobile)await gesture();else await p.keyboard.press('Space');
 assert(await p.evaluate(()=>!paused&&!campusRun.adVisible&&!campusRun.due));
 if(mobile)await tap('#runSwap');else await p.keyboard.press('f');
 await step(.8);
 assert.deepEqual((await metrics()).slice(1,4),['—','0','静止']);
 // A small joystick deflection should produce a slow-pace warning.
 if(mobile){
  const c=await p.context().newCDPSession(p);
  const r=await p.locator('#joystick').boundingBox();
  const touch=(type,fy)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:fy==null?[]:[{x:r.x+r.width*.5,y:r.y+r.height*fy}]});
  await touch('touchStart',.5);await touch('touchMove',.41);await step(2);
  console.log('slow',await metrics());await snap('slow');assert.equal((await metrics())[3],'过慢');
  await touch('touchEnd')
 }
 await p.keyboard.press('r');assert(await p.evaluate(()=>!campusRun.active&&!rideMotion.active));
 assert.deepEqual(errors,[]);await p.close()
}
(async()=>{
 console.log(dir);
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
 try{await check(b,true);await check(b,false)}finally{await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,870));process.exitCode=1})
