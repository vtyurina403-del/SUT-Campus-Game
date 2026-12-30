'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const enter=require('./enter-game.js');
const url=pathToFileURL(path.resolve(process.env.TEST_HTML||'又见沈工大.html')).href;
const dir=fs.mkdtempSync('checks/penalty-');
async function match(browser,touch){
 const width=touch?640:1440,height=touch?320:810;
 const p=await browser.newPage({offline:true,viewport:{width,height},isMobile:touch,hasTouch:touch});
 const errors=[],name=touch?'phone':'pc';
 const cdp=touch?await p.context().newCDPSession(p):null;
 const drag=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
 const click=id=>p.locator('#'+id)[touch?'tap':'click']();
 const snap=id=>p.screenshot({path:dir+'/'+name+'-'+id+'.jpg',quality:94});
 const money=()=>p.evaluate(()=>wallet.balance);
 const state=()=>p.evaluate(()=>[now,player.toArray(),mode,yaw,pitch,marks.length,papers.active,papers.index,campusRun.active,campusRun.meters]);
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,220))});
 await p.goto(url);await enter(p);p.setDefaultTimeout(6000);
 await p.evaluate(()=>renderer.setAnimationLoop(null));
 const advance=ms=>p.evaluate(value=>{
  for(let i=0;i<value;i+=20)penalty.step(Math.min(20,value-i)/1000)
 },ms);
 await click('earnNow');await snap('menu');
 for(const id of ['paperStart','penaltyStart','runStart','atomAccess','libraryAccess']){
  const b=await p.locator('#'+id).boundingBox();
  assert(b&&b.y>=0&&b.y+b.height<=height&&b.x+b.width<=width,id+' cropped '+JSON.stringify(b))
 }
 const original=await state(),balance=await money();
 await click('penaltyStart');await advance(100);await snap('aim');
 assert(await p.isVisible('#pitch'));assert(!await p.isVisible('#menu'));
 await p.keyboard.down('Space');await advance(300);
 if(touch)await p.evaluate(()=>window.sutBack());else await p.keyboard.press('Escape');
 await p.keyboard.up('Space');await advance(1000);
 assert(await p.isVisible('#pitchDialog'));assert.equal(await money(),balance);
 await click('playMore');await advance(100);
 assert(await p.isVisible('#aimSpot'));
 // A corner shot, a wide shot, a shot off the crossbar, then two centre shots.
 const ratio=width/height;
 const point=(x,z)=>{
  const a=Math.atan(.152),d=15.05*Math.cos(a)-(z-1.6)*Math.sin(a);
  const y=15.05*Math.sin(a)+(z-1.6)*Math.cos(a);
  const c=Math.max(Math.tan(Math.PI/10),.34/ratio);
  return [width/2+height*x/(2*d*c),height/2-height*y/(2*d*c)]
 };
 let sum=0;
 for(let i=0;i<5;i++){
  const [x,y]=point(...[[2.2,1.5],[4.1,1],[0,2.15],[0,1.1],[0,1.1]][i]);
  if(touch&&i===4)await p.touchscreen.tap(x,y);
  else{
   if(touch){await drag('touchStart',width/2,height*.68);await drag('touchMove',x,y)}
   else{await p.mouse.move(x,y);await p.mouse.down()}
   await advance(620);
   if(!i)await snap('power');
   if(touch)await drag('touchEnd');else await p.mouse.up()
  }
  await advance(830);
  const delta=await money()-balance-sum;
  if(i===1||i===2)assert.equal(delta,0);
  else assert([300,600].includes(delta),'goal '+i+' paid '+delta);
  sum+=delta;
  if(i===2)assert.match(await p.innerText('#shotOutcome'),/门框/);
  if(!i)await snap('goal');
  await p.keyboard.press('Space');await advance(1000);
  assert.equal(await money(),balance+sum)
 }
 assert(await p.isVisible('#pitchDialog'));assert.match(await p.innerText('#matchTitle'),/3 球/);
 await snap('complete');await advance(800);
 assert.equal(await money(),balance+sum);
 await click('playMore');assert.equal(await p.innerText('#goalPay'),'0');
 await click('pitchPause');await click('pitchExit');
 assert.deepEqual(await state(),original);
 assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('sut.wallet.v1')).balance),balance+sum);
 // A deterministic moving-target hit. Keep the live physics and real input.
 await p.evaluate(()=>{const rand=Math.random;Math.random=()=>0;try{ui.book.querySelector('#penaltyStart').click()}finally{Math.random=rand}});
 await p.mouse.move(...point(2.44,.78));await p.mouse.down();await advance(620);
 await p.mouse.up();await advance(630);
 assert.equal(await money(),balance+sum+600);
 await snap('star');await p.keyboard.press('Escape');await click('pitchExit');
 for(const id of ['paperStart','runStart']){
  await click(id);
  if(touch)await click('earnNow');else await p.keyboard.press('k');
  const before=await state();assert(before[id==='paperStart'?6:8]);
  await click('penaltyStart');await advance(200);
  await click('pitchPause');await click('pitchExit');assert.deepEqual(await state(),before)
 }
 assert.deepEqual(errors,[]);await p.close();console.log(name,'PASS',sum,'+ 600')
}
(async()=>{
 console.log(dir);
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--enable-unsafe-swiftshader']});
 try{await match(browser,false);await match(browser,true)}finally{await browser.close()}
})().catch(e=>{console.error(e.stack.slice(0,950));process.exitCode=1});
