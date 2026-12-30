'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const enter=require('./enter-game.js'),dir=fs.mkdtempSync('checks/sandbox-');
const url=pathToFileURL(path.resolve(process.env.TEST_HTML||'又见沈工大.html')).href;
async function test(browser,touch){
 const errors=[],name=touch?'phone':'pc';
 const p=await browser.newPage({offline:true,viewport:touch?{width:640,height:320}:{width:1440,height:810},isMobile:touch,hasTouch:touch});
 const snap=id=>p.screenshot({path:dir+'/'+name+'-'+id+'.jpg',quality:94});
 const click=id=>p.locator('#'+id)[touch?'tap':'click']();
 const saved=()=>p.evaluate(()=>['sut.wallet.v1','burst.best.v1','burst.time.v1'].map(k=>localStorage.getItem(k)));
 const repeat=async times=>{for(let i=0;i<times;i++)await click('sheetHeading')};
 const state=()=>p.evaluate(()=>[wallet.developer,wallet.balance===Infinity,wallet.atom,wallet.piano,ui.coinBalance.textContent]);
 const ordinary=[false,false,false,false,'0'];
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto(url);await p.waitForSelector('#enterGame:visible',{timeout:60000});
 p.setDefaultTimeout(6000);
 await p.evaluate(()=>{
  localStorage.setItem('sut.wallet.v1',JSON.stringify({version:1,balance:0,atom:false,piano:false,claims:[]}));
  wallet.refresh()
 });
 const before=await saved();
 assert.deepEqual(await state(),ordinary);
 // The same entrance must work on the welcome screen and during a paused game.
 if(!touch){await enter(p);await click('earnNow');await click('options')}
 else await click('homeSettings');
 assert(!await p.isVisible('#developerExit'));
 await repeat(6);assert(await p.isVisible('#soundVision'));
 await click('sheetHeading');assert.match(await p.innerText('#sheetHeading'),/开发者模式/);
 await click('cancelAction');assert.deepEqual(await state(),ordinary);
 await repeat(7);await snap('prompt');await click('confirmAction');
 assert(await p.isVisible('#developerExit'));await snap('settings');
 assert.deepEqual(await state(),[true,true,true,true,'∞']);
 assert.match(await p.textContent('#guideSteps'),/开发者模式下金币无限/);
 assert.doesNotMatch(await p.textContent('#guideSteps'),/永久解锁/);
 await click('donePrefs');
 if(touch)await enter(p);
 else{
  assert.match(await p.innerText('#atomAccess'),/免费/);
  assert.match(await p.innerText('#libraryAccess'),/免费/);
  await p.keyboard.press('k')
 }
 await p.evaluate(()=>{renderer.setAnimationLoop(null);paintUI()});
 await snap('hud');
 assert.match(await p.innerText('#pianoDrop'),/免费/);
 if(touch)await click('pianoDrop');else await p.keyboard.press('7');
 assert.equal(await p.evaluate(()=>airborne.length),1);
 await p.evaluate(()=>{clearPlay();renderGame(0);paintUI()});
 if(touch)await click('earnNow');else await p.keyboard.press('k');
 assert.match(await p.innerText('.runTitle'),/∞/);
 await click('atomAccess');
 const payload=await p.evaluate(()=>{
  launchBomb();
  return [inAir(),airMode,airborne.some(s=>s.type==='atom'),ui.sheet.open]
 });
 assert.deepEqual(payload,[true,'atom',true,false]);
 await p.evaluate(()=>{
  clearPlay();wallet.earn(4000,'测试','stage0');wallet.collapse({campus:true,name:'图书馆'});
  score=100000;recordBest();quest.pet();quest.after('rpg',0,5);renderGame(0);paintUI()
 });
 assert.deepEqual(await saved(),before);
 if(touch)await click('pause');else await p.keyboard.press('Tab');
 await click('options');await click('developerExit');await click('cancelAction');
 assert(await p.evaluate(()=>wallet.developer));await click('developerExit');
 await Promise.all([p.waitForEvent('load',{timeout:60000}),click('confirmAction')]);
 await enter(p);assert.deepEqual(await state(),ordinary);
 assert.match(await p.textContent('#guideSteps'),/永久解锁/);
 assert.deepEqual(await saved(),before);
 await click('pianoDrop');assert.match(await p.innerText('#sheetHeading'),/未解锁/);
 await click('cancelAction');
 if(touch)await click('earnNow');else await p.keyboard.press('k');
 await click('atomAccess');
 assert.match(await p.innerText('#sheetHeading'),/金币不足/);
 assert.deepEqual(errors,[]);console.log(name,'gesture, cancellation, free drops, reload and save isolation OK');
 await p.close()
}
(async()=>{
 console.log(dir);
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{for(const touch of [true,false])await test(b,touch)}finally{await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,1000));process.exitCode=1});
