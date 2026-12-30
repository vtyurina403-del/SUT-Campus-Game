'use strict';
const {chromium}=require('playwright'),enter=require('./enter-game.js');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const file=require('node:url').pathToFileURL(path.resolve(process.env.TEST_HTML||'又见沈工大.html')).href;
const dir=fs.mkdtempSync('checks/sprint-');
async function check(browser,width,height,mobile){
 const p=await browser.newPage({offline:true,hasTouch:mobile,isMobile:mobile,viewport:{width,height}});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto(file);await enter(p);p.setDefaultTimeout(5200);
 const tap=s=>p.locator(s)[mobile?'tap':'click']();
 const shot=id=>p.screenshot({path:dir+'/'+width+'-'+id+'.jpg',quality:95});
 await p.evaluate(()=>{
  renderer.setAnimationLoop(null);
  const a=-12*PI/180;
  const point=v=>({x:165+40*cos(a)-v*sin(a),y:-374+40*sin(a)+v*cos(a),name:'北区跑道'});
  runCourse.generate=()=>[42,-30,12,-12,0].map(point);
  const q=point(-40);if(!warp(q.x,q.y))throw Error('track')
 });
 const advance=seconds=>p.evaluate(t=>{
  for(let i=0;i<Math.round(t*30);i++){
   now+=1/30;
   for(let j=0;j<3;j++)drive(1/90);
   campusRun.step(1/30);
   if(i%3===2||i===Math.round(t*30)-1)renderGame(1/30)
  }
  paintUI();
  return {speed:hypot(velocity.x,velocity.y),meters:campusRun.meters,mode:ui.runMode.textContent,
   cadence:Number(ui.runCadence.textContent),risk:!ui.runRisk.hidden,avg:ui.runAverage.textContent,
   pressed:ui.runSprint.classList.contains('pressed')}
 },seconds);
 const menu=()=>mobile?tap('#earnNow'):p.keyboard.press('k');
 await menu();await tap('[data-cycle="foot"]');
 assert.match(await p.innerText('#routeTip'),/冲刺/);
 assert.match(await p.innerText('.paceRule'),/2′50″.*成绩无效.*金币/);
 await shot('menu');await tap('#runStart');await advance(.1);
 assert(await p.isVisible('#runSprint'));
 const cdp=await p.context().newCDPSession(p);
 const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
 const center=async(selector,id)=>{
  const r=await p.locator(selector).boundingBox();
  return {id,x:r.x+r.width/2,y:r.y+r.height/2}
 };
 if(mobile){
  const stick=await center('#joystick',1);await touch('touchStart',stick);
  stick.y-=70;await touch('touchMove',stick)
 }else await p.keyboard.down('w');
 const jog=await advance(2.3);
 console.log(width,'jog',jog);
 assert(Math.abs(jog.speed-5.2)<.01&&jog.cadence===168&&!jog.risk&&!jog.pressed);
 await shot('jog');
 const button=await center('#runSprint',2);
 if(mobile)await touch('touchStart',button);
 else await p.keyboard.down('ShiftLeft');
 const fast=await advance(2.2);
 console.log(width,'sprint',fast);
 assert(fast.speed>jog.speed*1.5&&fast.meters-jog.meters>17&&fast.cadence>200);
 assert(fast.risk&&fast.pressed&&fast.mode==='冲刺');
 assert.match(await p.innerText('#runRisk'),/成绩无效.*金币/);
 const layout=await p.evaluate(()=>{
  const r=id=>ui[id].getBoundingClientRect();
  return (!r('beacon').width||r('beacon').top>r('runMeter').bottom)&&
   r('runRisk').right<=r('runMeter').right&&r('runRisk').left>=r('runMeter').left&&
   r('runSprint').right<=innerWidth&&r('runSprint').left>r('runSwap').right&&
   r('runSprint').bottom<innerHeight&&r('runMeter').bottom<innerHeight/2
 });
 assert(layout,'HUD fit '+width);
 await shot('fast');
 if(mobile)await touch('touchEnd',button);
 else await p.keyboard.up('ShiftLeft');
 const slow=await advance(1.2);
 assert(slow.risk&&slow.mode==='跑步'&&!slow.pressed&&Math.abs(slow.speed-5.2)<.01);
 await shot('slow');
 const ok=await advance(4.4);
 console.log(width,'recovered',ok);
 assert(!ok.risk&&ok.avg.includes('达标'));
 await shot('ok');
 if(mobile){
  await touch('touchStart',button);await touch('touchCancel');
  assert(!(await advance(.5)).pressed);
 }else{
  await p.keyboard.down('ShiftRight');assert((await advance(.4)).pressed)
 }
 await menu();await tap('#runStart');
 assert(!(await advance(.4)).pressed);
 await p.keyboard.up('w');await p.keyboard.up('ShiftRight');
 await menu();await tap('[data-cycle="bike"]');await tap('#runStart');await advance(.2);
 assert(!await p.isVisible('#runSprint'));
 if(mobile)await tap('#runSwap');else await p.keyboard.press('f');
 await advance(.2);assert(await p.isVisible('#runSprint'));
 await p.keyboard.press('r');assert(!await p.isVisible('#runSprint'));
 assert.deepEqual(errors,[]);await p.close()
}
(async()=>{
 console.log(dir);
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{for(const [w,h] of [[640,320],[844,390],[1920,950]])await check(b,w,h,w<1000)}
 finally{await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,900));process.exitCode=1});
