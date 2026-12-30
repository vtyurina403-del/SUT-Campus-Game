'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const enter=require('./enter-game.js'),dir=fs.mkdtempSync('checks/deadline-');
const url=pathToFileURL(path.resolve(process.env.TEST_HTML||'又见沈工大.html')).href;

async function test(browser,touch){
 const viewport=touch?{width:640,height:320}:{width:1440,height:810};
 const p=await browser.newPage({offline:true,viewport,hasTouch:touch,isMobile:touch});
 const errors=[],name=touch?'phone':'pc',goal=touch?1600:2000;
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-180))});
 const snap=id=>p.screenshot({path:dir+'/'+name+'-'+id+'.jpg',quality:93});
 const tap=s=>p.locator(s)[touch?'tap':'click']();
 const menu=()=>touch?tap('#earnNow'):p.keyboard.press('k');
 await p.goto(url);await enter(p);p.setDefaultTimeout(5500);
 const balance=await p.evaluate(()=>{
  renderer.setAnimationLoop(null);
  // Repeat a short route with exact binary strides. Only the player's position
  // and simulation ticks are supplied. The watch and wallet settle normally.
  runCourse.generate=(x,y)=>[16,0,16,0,16].map(d=>({name:'北区跑道',x:x+d,y}));
  let direction=1;
  window.advanceRun=(duration,mps)=>{
   const dt=1/32;
   if(!duration)campusRun.step(0);
   for(let i=0;i<duration*32&&campusRun.active;i++){
    if(!paused){
     now+=dt;
     if(mps){
      const end=campusRun.route[0].x;
      if(player.x>=end)direction=-1;
      if(player.x<=end-16)direction=1;
      player.x+=direction*mps*dt;
      player.z=height(player.x,player.y)
     }
    }
    campusRun.step(dt)
   }
   if(!paused){renderGame(0);paintUI()}
   return {active:campusRun.active,due:campusRun.due,meters:campusRun.meters,
    points:campusRun.count,coins:wallet.balance,paused,elapsed:ui.runTime.textContent,
    left:ui.runLeft.textContent,avg:ui.runAverage.textContent,
    risk:ui.runRisk.hidden?'':ui.runRisk.textContent}
  };
  return wallet.balance
 });
 const step=(duration,mps=0)=>p.evaluate(args=>advanceRun(...args),[duration,mps]);
 const fits=()=>p.evaluate(()=>{
  const box=el=>el.getBoundingClientRect(),meter=box(ui.runMeter);
  return meter.left>=0&&meter.right<=innerWidth&&meter.bottom<innerHeight/2&&
   [ui.runMeters,ui.runTime,ui.runLeft,ui.runRisk].filter(el=>!el.hidden).every(el=>{
    const r=box(el);
    return r.width>0&&r.left>=meter.left-1&&r.right<=meter.right+1&&el.scrollWidth<=el.clientWidth+1
   })
 });
 await menu();await tap('[data-km="'+goal+'"]');await tap('[data-cycle="foot"]');await tap('#runStart');
 const start=await step(0);
 assert.match(start.left,/20:00/);assert.match(start.elapsed,/00:00/);
 await snap('start');
 const fast=await step(10,8);
 assert.equal(fast.meters,80);assert.equal(fast.points,5);assert(fast.risk);
 const rest=await step(1);
 assert.equal(rest.meters,80);assert.match(rest.avg,/2′17″/);
 assert.match(rest.risk,/静止|再等/);assert.match(rest.risk,/3\s*秒|0:03/);
 assert.match(rest.left,/19:49/);assert(await fits());await snap('rest');
 await menu();assert((await step(35)).paused);await tap('#runStart');
 const resumed=await step(0);
 assert.equal(resumed.left,rest.left);assert.equal(resumed.elapsed,rest.elapsed);
 const almost=await step(2);
 assert.equal(almost.meters,80);assert.match(almost.risk,/1\s*秒|0:01/);
 const valid=await step(1);
 assert.equal(valid.meters,80);assert.equal(valid.risk,'');assert.match(valid.avg,/2′55″/);
 await snap('recovered');

 // The final 12.5 cm arrive at 20:00 exactly, before a timeout can preempt them.
 const remaining=(goal-80)/4;
 await step(1200-14-remaining);
 const near=await step(remaining-1/32,4);
 assert(near.active);assert.equal(near.coins,balance);assert.equal(near.meters,goal-.125);
 assert.match(near.left,/00:01/);assert(await fits());await snap('last-second');
 const finish=await step(1/32,4);
 assert(!finish.active&&!finish.paused);assert.equal(finish.coins,balance+6000);
 await menu();const record=await p.innerText('#routeTip');assert.match(record,/20:00/);
 await tap('[data-cycle="ebike"]');await tap('#runStart');await step(0);

 // Inactivity consumes the remaining time, including during a missed cadence check.
 await step(1178);
 const due=await step(17,8);
 assert(due.active&&due.due);assert.match(await p.innerText('#rhythm'),/计程暂停/);
 const frozen=await step(4,8);
 assert.equal(frozen.meters,due.meters);assert.match(frozen.left,/00:01/);
 await snap('frozen');
 const timeout=await step(1);
 assert(!timeout.active&&!timeout.due&&timeout.paused);
 assert.equal(timeout.coins,finish.coins);assert.match(await p.innerText('#sheetHeading'),/超时/);
 assert.match(await p.innerText('#explain'),/还差 .*米.*0 金币/);
 assert.doesNotMatch(await p.innerText('#explain'),/未打卡/);
 await snap('timeout');
 await tap('#confirmAction');
 const retry=await step(0);
 assert(retry.active&&!retry.paused&&!retry.due);
 assert.equal(retry.coins,finish.coins);assert.equal(retry.points,0);assert.equal(retry.meters,0);
 assert.match(retry.left,/20:00/);assert.match(retry.elapsed,/00:00/);
 // Clock time must not inherit the physics step cap on slow hardware.
 await p.evaluate(()=>{last=1000;loop(5000)});
 assert.equal(await p.innerText('#runTime'),'00:04');
 await p.evaluate(()=>{campusRun.skip();campusRun.step(.1,1196.2)});
 assert.match(await p.innerText('#explain'),/5 个点未打卡.*还差 .*米/);
 await tap('#cancelAction');await menu();await tap('[data-cycle="foot"]');await tap('#runStart');await step(0);
 // Crossing the finish line *after* the deadline cannot award coins.
 await step(1199.96875-(goal-.125)/4);
 await step((goal-.125)/4,4);
 const late=await p.evaluate(()=>{
  player.x+=.125;campusRun.step(1/16);
  return [ui.sheetHeading.textContent,wallet.balance,campusRun.active]
 });
 assert.match(late[0],/超时/);assert.equal(late[1],finish.coins);assert(!late[2]);
 await tap('#cancelAction');await menu();
 assert.match(await p.innerText('#routeTip'),/20:00/);
 assert.deepEqual(errors,[]);console.log(name,goal,'rest, pause, exact finish, timeout and retry OK');
 await p.close()
}
(async()=>{
 console.log(dir);
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{for(const touch of [true,false])await test(b,touch)}finally{await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,900));process.exitCode=1});
