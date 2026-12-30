'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url');
const enter=require('./enter-game.js');
const root=path.resolve(__dirname,'..');
const url=pathToFileURL(path.resolve(root,process.env.TEST_HTML||'又见沈工大.html')).href;
const out=fs.mkdtempSync(path.join(root,'checks','atomic-'));
async function play(browser,mobile){
 const label=mobile?'phone':'desktop',errors=[];
 const viewport=mobile?{width:640,height:320}:{width:1440,height:810};
 const p=await browser.newPage({offline:true,viewport,hasTouch:mobile,isMobile:mobile});
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-200))});
 const click=sel=>mobile?p.tap(sel):p.click(sel);
 const snap=name=>p.screenshot({path:path.join(out,label+'-'+name+'.jpg'),quality:93});
 const step=n=>p.evaluate(n=>{
  for(let i=0;i<n;i++){
   now+=1/30;elapsed.value=now;
   for(let j=0;j<3;j++)drive(1/90);
   tickActions(1/30)
  }
  renderGame(1/30);paintUI();
  return {mode,airMode,coins:wallet.balance,unlocked:wallet.atom,shots:airborne.length,
   cleared:atomic.count,done:[...cores.sites.values()].filter(s=>s.done).length,
   logged:cores.history.length,marks:marks.length,paused,price:wallet.atomCost}
 },n);
 async function fire(){
  if(mobile)return click('#fire');
  if(!await p.evaluate(()=>locked||relativeFallback)){
   await p.mouse.click(720,405);
   await p.waitForFunction(()=>locked||relativeFallback)
  }
  await p.mouse.click(720,405)
 }
 async function choose(){
  if(mobile){
   await click('#plane');await step(1);
   for(let i=0;i<3;i++)await click('#payload')
  }else{
   await p.keyboard.press('3');await p.keyboard.press('8')
  }
  const state=await step(1);
  assert.equal(state.airMode,'atom');return state
 }
 await p.goto(url);await enter(p);
 await p.evaluate(()=>renderer.setAnimationLoop(null));
 p.setDefaultTimeout(6000);
 const first=await choose();
 assert.equal(first.coins,30000);assert(!first.unlocked);
 await snap('locked');await fire();await snap('confirm');
 assert(await p.isVisible('#unlockCard'));
 assert.equal(await p.innerText('#unlockPrice'),'24,000');
 await click('#cancelAction');
 const cancel=await step(1);
 assert.equal(cancel.coins,first.coins);assert(!cancel.paused&&!cancel.unlocked);
 await fire();await click('#confirmAction');
 const paid=await step(1);
 assert(paid.unlocked&&!paid.paused&&!paid.shots);assert.equal(paid.coins,6000);
 await fire();await fire();
 const launch=await step(4);
 assert.equal(launch.coins,paid.coins);assert.equal(launch.shots,1);
 await step(35);await snap('wave');
 await step(33);await snap('impact');
 await step(14);await snap('cleared');
 const result=await step(63);await snap('landed');
 console.log(label,result);
 assert(result.cleared>=2&&result.done===result.cleared&&result.done===result.logged);
 assert.equal(result.marks,1);
 assert.equal(await p.evaluate(()=>wallet.balance===6000+atomic.count*wallet.reward+
  JSON.parse(localStorage.getItem('sut.wallet.v1')).claims.filter(x=>x.startsWith('badge')).length*1000),true);
 assert.equal(await p.evaluate(()=>loadTime.atom),2);
 if(mobile)assert(await p.isEnabled('#fire'));
 await fire();assert.equal((await step(1)).shots,1);
 await p.keyboard.press('r');
 const reset=await step(1);
 assert.equal(reset.coins,result.coins);assert(reset.unlocked&&!reset.done&&!reset.marks);
 await fire();await step(30);await p.keyboard.press('r');
 const interrupted=await step(120);
 assert(!interrupted.done&&!interrupted.marks&&!interrupted.cleared);
 await p.reload();await enter(p);
 assert.deepEqual(await p.evaluate(()=>[wallet.atom,wallet.balance]),[true,interrupted.coins]);
 // A different player with no funds can go directly to the free challenge.
 await p.evaluate(()=>localStorage.setItem('sut.wallet.v1',JSON.stringify({version:1,balance:0,claims:['badge0','badge1']})));
 await p.reload();await enter(p);await p.evaluate(()=>renderer.setAnimationLoop(null));
 const poor=await choose();
 assert(poor.coins<poor.price);await fire();
 assert.match(await p.innerText('#explain'),/还差/);await click('#confirmAction');
 assert(await p.isVisible('#postRunToggle'));assert.equal(await p.evaluate(()=>wallet.atom),false);
 assert.deepEqual(errors,[]);await p.close()
}
(async()=>{
 console.log(out);
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
 try{await play(b,false);await play(b,true)}finally{await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,750));process.exitCode=1})
