'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const enter=require('./enter-game.js');
const url=pathToFileURL(path.resolve(process.env.TEST_HTML||'又见沈工大.html')).href;
const dir=fs.mkdtempSync('checks/earn9-');
async function test(browser,touch){
 const errors=[],name=touch?'phone':'pc';
 const p=await browser.newPage({offline:true,viewport:touch?{width:640,height:320}:{width:1440,height:810},isMobile:touch,hasTouch:touch});
 const snap=id=>p.screenshot({path:dir+'/'+name+'-'+id+'.jpg',quality:93});
 const click=id=>p.locator('#'+id)[touch?'tap':'click']();
 const state=()=>p.evaluate(()=>[wallet.balance,wallet.atom,wallet.piano,airborne.length]);
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto(url);await enter(p);p.setDefaultTimeout(5000);
 // Seed just the first visit. Never let an init script write during reload.
 await p.evaluate(()=>{
  renderer.setAnimationLoop(null);
  localStorage.setItem('sut.wallet.v1',JSON.stringify({version:1,balance:7000}));
  wallet.refresh()
 });
 const saved=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('sut.wallet.v1')));
 assert.deepEqual(await state(),[7000,false,false,0]);
 await snap('start');assert(await p.isVisible('#playNotice'));
 await click('earnNow');await snap('menu');
 assert.match(await p.innerText('#atomAccess'),/17,000/);
 assert.match(await p.innerText('#libraryAccess'),/摧毁图书馆/);
 for(const id of ['paperStart','runStart','atomAccess','libraryAccess']){
  const box=await p.locator('#'+id).boundingBox();
  assert(box.y+box.height<=p.viewportSize().height,id+' outside viewport '+JSON.stringify(box))
 }
 await click('atomAccess');assert.match(await p.innerText('#sheetHeading'),/金币不足/);
 await click('confirmAction');await click('libraryAccess');await snap('library');
 await click('confirmAction');
 await p.evaluate(()=>{renderGame(0);paintUI()});await snap('arrival');
 assert.deepEqual(await state(),[7000,false,false,0]);
 if(touch)await click('pianoDrop');else await p.keyboard.press('7');
 assert.match(await p.innerText('#sheetHeading'),/未解锁/);
 await click('cancelAction');
 await p.evaluate(()=>{choose('plane');switchPayload('piano');launchBomb()});
 assert.match(await p.innerText('#sheetHeading'),/未解锁/);
 await click('cancelAction');
 assert.deepEqual(await state(),[7000,false,false,0]);
 const partial=await p.evaluate(()=>{
  choose('rpg');
  const lib=[...cores.sites.values()].find(s=>s.name==='图书馆');
  const other=[...cores.sites.values()].find(s=>s.campus&&s.name!=='图书馆'&&s.full>0);
  cores.wave(other,player);
  const t=lib.units.find(u=>u.rects?.length&&!u.fringe),r=t.rects[0];
  const point=new V(r.x,r.y,1.5);
  cores.strike(point,'ifv',2,Z,new T.Color(0xaaaaaa),lib);
  return [!!lib.done,lib.left<lib.full,wallet.buyPiano(()=>true)]
 });
 assert.deepEqual(partial,[false,true,false]);assert.deepEqual(await state(),[9000,false,false,0]);
 await p.evaluate(()=>{
  const lib=[...cores.sites.values()].find(s=>s.name==='图书馆');
  cores.wave(lib,player);cores.wave(lib,player);
  clearPlay()
 });
 assert.deepEqual(await state(),[11000,false,true,0]);
 const unlocked=await saved();
 assert.equal(unlocked.balance,11000);assert.equal(unlocked.piano,true);
 await p.reload();await enter(p);await p.evaluate(()=>renderer.setAnimationLoop(null));
 assert.deepEqual(await saved(),unlocked);
 assert.deepEqual(await state(),[11000,false,true,0]);
 await click('pianoDrop');assert.deepEqual(await state(),[5000,false,true,1]);
 await p.evaluate(()=>{clearPlay();wallet.earn(19000,'测试')});
 if(touch){await click('earnNow');await click('atomAccess')}else await p.keyboard.press('8');
 assert.match(await p.innerText('#sheetHeading'),/永久解锁/);
 await snap('atom');await click('confirmAction');
 assert.deepEqual(await state(),[0,true,true,0]);
 assert(await p.evaluate(()=>inAir()&&airMode==='atom'));
 await p.evaluate(()=>{clearPlay();renderGame(0);paintUI()});
 if(touch)await click('earnNow');else await p.keyboard.press('k');
 await click('atomAccess');assert.deepEqual(await state(),[0,true,true,0]);
 assert(await p.evaluate(()=>inAir()&&airMode==='atom'));
 assert.deepEqual(errors,[]);await p.close()
}
(async()=>{
 console.log(dir);
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{for(const touch of [true,false])await test(b,touch)}finally{await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,700));process.exitCode=1});
