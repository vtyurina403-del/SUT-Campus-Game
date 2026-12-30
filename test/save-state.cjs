'use strict';
// Exercise the shipped offline game with temporary browser profiles only.
const {chromium}=require('playwright'),enterGame=require('./enter-game.js');
const assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
const url=pathToFileURL(path.resolve(__dirname,'..',process.env.TEST_HTML||'又见沈工大.html')).href;
const options={offline:true,viewport:{width:1120,height:680}},errors=[];
async function open(context,native=false){
 const p=await context.newPage();
 p.on('pageerror',e=>errors.push(e.message.slice(0,260)));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-260))});
 await p.addInitScript(native=>{
  if(native)window.chrome.webview={postMessage:()=>{}};
  // Simulate one failed key and a background tab with delayed notifications.
  const write=Storage.prototype.setItem;
  Storage.prototype.setItem=function(key,value){
   if(key===window.failKey)throw new DOMException('test quota','QuotaExceededError');
   return write.call(this,key,value)
  };
  addEventListener('storage',e=>{if(window.delayStorage)e.stopImmediatePropagation()},true)
 },native);
 await p.goto(url+(native?'?desktop=1':''));await enterGame(p);
 // Seed one unlocked wallet per context, never on reload.
 await p.evaluate(()=>{
  renderer.setAnimationLoop(null);
  if(!localStorage.getItem('sut.wallet.v1')){
   localStorage.setItem('sut.wallet.v1',JSON.stringify({version:1,balance:30000,piano:true}));
   wallet.refresh()
  }
 });
 p.setDefaultTimeout(6500);
 return p
}
async function key(p,k){
 await p.bringToFront();
 if(await p.evaluate(()=>paused))await p.keyboard.press('p');
 await p.keyboard.press(k)
}
async function balance(p,n){
 await p.waitForFunction(n=>wallet.balance===n&&ui.coinBalance.textContent===formatScore(n),n,{polling:75}).catch(async err=>{
  console.error('balance expected',n,'got',await p.evaluate(()=>[wallet.balance,wallet.piano,ui.coinBalance.textContent,paused,ui.sheetHeading.textContent]));throw err
 });
 const data=await p.evaluate(()=>JSON.parse(localStorage.getItem('sut.wallet.v1')));
 assert.equal(data.balance,n);return data
}
async function drop(p){
 await key(p,'7');
 return p.evaluate(()=>airborne.find(d=>d.type==='piano')?.mesh.userData.pianoId)
}
async function exitText(p,native=false){
 if(!await p.evaluate(()=>paused))await p.keyboard.press('p');
 await p.click('#quit');
 if(!native){await p.click('#confirmAction');await p.click('#homeQuit')}
 return p.innerText('#explain')
}
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--enable-unsafe-swiftshader']});
 try{
  const shared=await browser.newContext(options);
  const a=await open(shared),b=await open(shared);
  const ids=[await drop(a)];await balance(b,24000);
  // A window may act before receiving the notification. The payout and
  // next purchase must each read the latest wallet before settling.
  await a.evaluate(()=>window.delayStorage=true);
  ids.push(await drop(b));await balance(b,18000);
  await b.evaluate(()=>window.delayStorage=true);
  await a.evaluate(()=>{wallet.collapse();window.delayStorage=false});
  await balance(a,20000);
  await key(b,'r');ids.push(await drop(b));
  assert(ids.every(Boolean));assert.equal(new Set(ids).size,3);
  assert.equal((await balance(a,14000)).bag.length,1);
  await b.close();
  for(const expected of [8000,2000]){
   await key(a,'r');assert(await drop(a));await balance(a,expected)
  }
  await key(a,'r');assert.equal(await drop(a),undefined);
  assert(await a.isVisible('#sheet'));await a.click('#cancelAction');
  assert.match(await exitText(a),/会保留/);
  await a.click('#confirmAction');await a.click('#enterGame');
  await a.evaluate(()=>window.failKey='burst.time.v1');
  await key(a,'f');
  assert.deepEqual(await a.evaluate(()=>[quest.stage,quest.stored,wallet.stored]),[1,false,true]);
  assert.match(await exitText(a),/未能保存/);
  await a.reload();await enterGame(a);
  assert.equal(await a.evaluate(()=>quest.stage),0);
  await balance(a,4000);await shared.close();

  const native=await open(await browser.newContext(options),true);
  await native.evaluate(()=>window.failKey='burst.best.v1');
  await key(native,'f');
  assert.deepEqual(await native.evaluate(()=>[best,quest.stored,wallet.stored]),[1500,true,true]);
  assert.match(await exitText(native,true),/未能保存/);
  await native.click('#cancelAction');await key(native,'r');
  assert(await drop(native));await balance(native,26000);
  await native.evaluate(()=>window.failKey='sut.wallet.v1');
  for(let i=0;i<4;i++){await key(native,'r');assert(await drop(native))}
  assert.deepEqual(await native.evaluate(()=>[wallet.balance,wallet.stored]),[2000,false]);
  assert.deepEqual(errors,[]);
  console.log('Shared balance, piano shuffle, failed writes and exit warnings passed.')
 }finally{await browser.close()}
})().catch(e=>{console.error(e.stack.slice(0,1000));process.exitCode=1});
