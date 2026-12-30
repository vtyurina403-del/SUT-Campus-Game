'use strict';
const {chromium}=require('playwright'),enter=require('./enter-game.js');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),url=pathToFileURL(path.resolve(root,process.env.TEST_HTML||'又见沈工大.html')).href;
const dir=fs.mkdtempSync(path.join(root,'checks','beat-'));
async function test(browser,touch){
 const errors=[],name=touch?'phone':'pc';
 const p=await browser.newPage({offline:true,hasTouch:touch,isMobile:touch,viewport:touch?{width:640,height:320}:{width:1440,height:810}});
 p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{if(!localStorage.getItem('sut.wallet.v1'))localStorage.setItem('sut.wallet.v1',JSON.stringify({version:1,balance:30000,piano:true}))});
  await p.goto(url);await enter(p);p.setDefaultTimeout(5000);
 await p.evaluate(()=>renderer.setAnimationLoop(null));
 const step=async frames=>p.evaluate(frames=>{
  for(let i=0;i<frames;i++){
   now+=1/60;elapsed.value=now;drive(1/120);drive(1/120);tickActions(1/60)
  }
  renderGame(1/60);paintUI();
  const saved=JSON.parse(localStorage.getItem('sut.wallet.v1'));
  const badges=(saved?.claims||[]).filter(c=>c.startsWith('badge')).length;
  const sites=[...cores.sites.values()].filter(s=>s.done).length;
  return {net:wallet.balance-1000*badges-sites*wallet.reward,hit:!!pianos.beat()?.inTime,
   shots:airborne.length,marks:marks.length,visible:!ui.beatGuide.hidden}
 },frames);
 const snap=tag=>p.screenshot({path:path.join(dir,name+'-'+tag+'.jpg'),quality:92});
 const press=(key,btn)=>touch?p.tap('#'+btn):p.keyboard.press(key);
 if(!touch){
  await p.mouse.click(720,405);await p.waitForFunction(()=>locked||relativeFallback)
 }
 const shot=()=>press('7','pianoDrop');
 await shot();let state=await step(10);assert(state.visible&&!state.hit&&state.net===24000);
 if(!touch)await shot();else assert(await p.isDisabled('#pianoDrop'));
 assert(!(await step(1)).hit);
 await step(39);await snap('beat');await shot();
 if(!touch)await shot();
 state=await step(2);assert(state.hit&&state.shots===1&&state.net===24000);
 await snap('timed');
 state=await step(84);assert.equal(state.net,26000);assert(!state.visible&&state.marks===3);
 await snap('paid');
 await press('3','plane');await step(1);
 for(let i=0;i<2;i++)await press('q','payload');
 await step(1);
 const fire=()=>touch?p.tap('#fire'):p.mouse.click(720,405);
 await fire();
 const seconds=await p.evaluate(()=>pianos.beat().duration);
 await step(Math.ceil(seconds*34));await snap('air');await fire();
 assert((await step(1)).hit);
 state=await step(105);assert.equal(state.net,22000);assert.equal(state.marks,6);
 await fire();await step(44);
 await p.keyboard.press('r');state=await step(90);
 assert(!state.shots&&!state.visible&&!state.marks);
 assert.deepEqual(errors,[]);console.log(name,'timing, payout and reset passed');await p.close()
}
(async()=>{
 console.log(dir);
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
 try{await test(browser,false);await test(browser,true)}finally{await browser.close()}
})().catch(e=>{console.error(e.stack.slice(0,700));process.exitCode=1})
