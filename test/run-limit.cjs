'use strict';
// Metered 0.5 m strides, same game step as the live loop. Never write the
// earned distance, checkpoint index, elapsed time, result or balance.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const enter=require('./enter-game.js'),dir=fs.mkdtempSync('checks/limit-');
const url=pathToFileURL(path.resolve(process.env.TEST_HTML||'又见沈工大.html')).href;
async function test(b,touch){
 const p=await b.newPage({offline:true,hasTouch:touch,isMobile:touch,viewport:touch?{width:640,height:320}:{width:1440,height:810}});
 const click=selector=>p.locator(selector)[touch?'tap':'click']();
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const snap=id=>p.screenshot({path:dir+'/'+(touch?'phone':'pc')+'-'+id+'.jpg',quality:92});
 await p.goto(url);await enter(p);p.setDefaultTimeout(5000);
 await p.evaluate(()=>{
  renderer.setAnimationLoop(null);
  runCourse.generate=(x,y)=>[15,0,15,0,15].map(d=>({name:'测试点',x:x+d,y}));
  window.testRun=pace=>{
   const origin=player.x,dt=.5*pace/1000;
   campusRun.step(0);
   for(let i=1;i<=campusRun.goal*2;i++){
    now+=dt;
    player.x=origin+15-Math.abs(i%60-30)*.5;
    player.z=height(player.x,player.y);
    campusRun.step(dt);
    if(campusRun.due)campusRun.shake();
    if(!campusRun.active)break
   }
   renderGame(0);paintUI();
   return [wallet.balance,campusRun.active,campusRun.count,ui.sheet.open]
  }
 });
 const menu=async()=>{if(touch)await click('#earnNow');else await p.keyboard.press('k')};
 const goal=touch?1600:2000;
 await menu();await click('[data-km="'+goal+'"]');await click('[data-cycle="bike"]');await click('#runStart');
 const run=pace=>p.evaluate(pace=>testRun(pace),pace);
 assert.deepEqual(await run(170),[36000,false,5,false]);
 await menu();assert.match(await p.innerText('#routeTip'),/2′50″/);
 await click('#runStart');
 assert.deepEqual(await run(169.99),[36000,false,5,true]);
 assert.match(await p.innerText('#explain'),/2′49″.*0 金币/);await snap('retry');
 await click('#confirmAction');
 assert.deepEqual(await p.evaluate(()=>[campusRun.active,campusRun.meters,campusRun.count,campusRun.goal,paused]),[true,0,0,goal,false]);
 assert.deepEqual(await run(66),[36000,false,5,true]);
 await click('#cancelAction');await menu();assert.match(await p.innerText('#routeTip'),/2′50″/);
 await click('#runStart');assert.deepEqual(await run(171),[42000,false,5,false]);
 assert.deepEqual(errors,[]);await p.close()
}
(async()=>{
 console.log(dir);
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{for(const touch of [true,false])await test(b,touch)}finally{await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,800));process.exitCode=1});
