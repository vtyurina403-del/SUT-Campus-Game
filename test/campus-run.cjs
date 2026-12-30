'use strict';
const {chromium}=require('playwright'),path=require('node:path'),fs=require('node:fs');
const {pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const enter=require('./enter-game.js');
const url=pathToFileURL(path.resolve(process.env.TEST_HTML||'又见沈工大.html')).href;
const dir=fs.mkdtempSync('checks/campus-run-');
async function test(b,mobile){
 const errors=[],viewport=mobile?{width:640,height:320}:{width:1366,height:768};
 const p=await b.newPage({viewport,offline:true,hasTouch:mobile,isMobile:mobile});
 p.on('pageerror',e=>{console.log(e.message.slice(0,200));errors.push(e.message)});
 const click=id=>p.locator(id)[mobile?'tap':'click']();
 const shot=async name=>p.screenshot({path:dir+'/'+(mobile?'phone':'pc')+'-'+name+'.jpg',quality:91});
 await p.addInitScript(()=>localStorage.setItem('sut.wallet.v1',JSON.stringify({version:1,piano:true,balance:0})));
 await p.goto(url);await enter(p);p.setDefaultTimeout(3500);
 await shot('initial');assert(!await p.evaluate(()=>cycles.active));
 if(mobile)await click('#pianoDrop');else await p.keyboard.press('7');
 await shot('poor');assert.equal(await p.innerText('#confirmAction'),'去赚钱');
 await click('#confirmAction');await shot('menu');
 await click('[data-km="1600"]');await click('[data-cycle="bike"]');await shot('setup');
 await click('#runStart');await p.waitForTimeout(390);await shot('bike');
 const view=()=>p.evaluate(()=>[campusRun.active,campusRun.ride,cycles.active,Math.floor(campusRun.meters),campusRun.count,mode]);
 console.log(await view());
 assert.deepEqual(await view(),[true,'bike',true,0,0,'rpg']);
 assert.equal(await p.evaluate(()=>campusRun.goal),1600);
 const route=await p.evaluate(()=>campusRun.route.map(q=>[q.x,q.y]));
 assert.equal(new Set(route.map(String)).size,5);
 const pedal=async()=>{
  if(mobile){
   const c=await p.context().newCDPSession(p);
   const box=await p.locator('#driveForward').boundingBox();
   assert(box);
   await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+box.width/2,y:box.y+box.height/2}]});
   await p.waitForTimeout(920);
   await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }else{
   await p.keyboard.down('w');await p.waitForTimeout(920);await p.keyboard.up('w')
  }
 };
 await pedal();await shot('moving');console.log(await view());assert((await view())[3]>=1);
 if(mobile)await click('#openMap');else await p.keyboard.press('m');
 await shot('map');assert.equal(await p.locator('#atlasStops button').count(),5);await click('#atlasGo');
 if(mobile)await click('#runSwap');else await p.keyboard.press('f');
 await p.waitForFunction(()=>!cycles.active);
 assert(!(await view())[1]);
 if(mobile)await click('#runSwap');else await p.keyboard.press('f');
 await p.waitForFunction(()=>cycles.active);
 if(mobile)await click('#earnNow');else await p.keyboard.press('k');
 await click('[data-cycle="ebike"]');await click('#runStart');
 await p.waitForTimeout(250);await shot('ebike');
 assert.equal((await view())[1],'ebike');
 assert.deepEqual(await p.evaluate(()=>campusRun.route.map(q=>[q.x,q.y])),route);
 if(mobile)await click('#earnNow');else await p.keyboard.press('k');await click('#endRun');
 assert.deepEqual((await view()).slice(0,3),[false,null,false]);
 assert.equal(await p.evaluate(()=>wallet.balance),0);
 if(mobile)await click('#earnNow');else await p.keyboard.press('k');await click('[data-km="2000"]');await click('[data-cycle="foot"]');await click('#runStart');
 assert.deepEqual((await view()).slice(0,3),[true,null,false]);
 assert.notDeepEqual(await p.evaluate(()=>campusRun.route.map(q=>[q.x,q.y])),route);
 await shot('walk');await p.keyboard.press('r');assert(!(await view())[0]);assert(await p.isVisible('#dock'));
 assert.deepEqual(errors,[]);await p.close()
}
(async()=>{
 console.log(dir);
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
 try{await test(b,true);await test(b,false)}finally{await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,740));process.exitCode=1});
