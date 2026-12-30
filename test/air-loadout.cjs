'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const enter=require('./enter-game.js'),root=path.resolve(__dirname,'..');
const url=pathToFileURL(path.resolve(root,process.env.TEST_HTML||'又见沈工大.html')).href;
fs.mkdirSync(path.join(root,'checks'),{recursive:true});
const out=fs.mkdtempSync(path.join(root,'checks','air-loadout-'));
async function play(browser,mobile){
 const name=mobile?'phone':'pc',errors=[];
 const viewport=mobile?{width:844,height:390}:{width:1440,height:810};
 const p=await browser.newPage({offline:true,viewport,isMobile:mobile,hasTouch:mobile});
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-240))});
 const snap=id=>p.screenshot({path:path.join(out,name+'-'+id+'.jpg'),quality:93});
 await p.goto(url);await enter(p);p.setDefaultTimeout(7000);
 await p.evaluate(()=>{
  renderer.setAnimationLoop(null);
  // Start with both unlocks in an isolated profile. Observe actual projectile
  // instances, including the ones which leave the scene during a long press.
  localStorage.setItem('sut.wallet.v1',JSON.stringify({version:1,piano:true,atom:true,balance:30000}));
  wallet.refresh();
  const seen=new WeakSet(),shots=[];
  function observe(){
   for(const s of airborne)if(!seen.has(s)){
    seen.add(s);shots.push({type:s.type,t:s.start})
   }
  }
  window.airStep=n=>{
   observe();
   for(let i=0;i<n;i++){
    now+=.01;elapsed.value=now;drive(.01);tickActions(.01);observe()
   }
   renderGame(.01);paintUI();
   const beat=pianos.beat();
   return {shots,airMode,held:fireHeld,ready:airReady-now,label:ui.landing.firstElementChild.textContent,
    fire:ui.fire.textContent,disabled:ui.fire.disabled,beat:beat?.duration,hit:!!beat?.inTime}
  }
 });
 const step=(ticks=0)=>p.evaluate(n=>airStep(n),ticks);
 const cycle=async()=>{if(mobile)await p.tap('#payload');else await p.keyboard.press('q');return step()};
 const cdp=await p.context().newCDPSession(p);
 async function down(){
  if(!mobile)return p.mouse.down();
  const b=await p.locator('#fire').boundingBox();
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+b.width/2,y:b.y+b.height/2}]})
 }
 const up=()=>mobile?cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}):p.mouse.up();
 const tap=async()=>{await down();await up();return step()};
 if(mobile)await p.tap('#plane');
 else{
  await p.keyboard.press('3');
  if(!await p.evaluate(()=>locked||relativeFallback)){
   await p.mouse.click(viewport.width/2,viewport.height/2);
   await p.waitForFunction(()=>locked||relativeFallback)
  }
 }
 const ready=await step(3);
 assert.equal(ready.airMode,'missile');assert.equal(ready.shots.length,0);
 await snap('ready');
 for(const type of ['missile','nuke']){
  assert.equal((await step()).airMode,type);
  await down();
  const burst=await step(80),rounds=burst.shots.filter(s=>s.type===type);
  assert.equal(rounds.length,3,JSON.stringify(rounds));
  for(let i=1;i<rounds.length;i++){
   const interval=rounds[i].t-rounds[i-1].t;
   assert(Math.abs(interval-.34)<.015,type+' interval '+interval)
  }
  assert.doesNotMatch(burst.label,/装填|装载/);
  if(mobile){assert(!burst.disabled);assert.doesNotMatch(burst.fire,/\d\.\d\s*s/)}
  assert(await p.evaluate(()=>{
   if(ui.beacon.hidden||ui.landing.hidden)return true;
   const a=ui.landing.getBoundingClientRect(),b=ui.beacon.getBoundingClientRect();
   return a.right<=b.left||b.right<=a.left||a.bottom<=b.top||b.bottom<=a.top
  }),'objective overlaps landing marker');
  await snap(type+'-burst');await up();
  const released=await step(50);
  assert(!released.held);assert.equal(released.shots.length,burst.shots.length);
  console.log(name,type,rounds.map(s=>s.t.toFixed(2)));await cycle()
 }
 const piano=await tap();
 assert.equal(piano.airMode,'piano');assert(piano.beat>0);
 await step(Math.floor(piano.beat*65));
 const timed=await tap();
 assert(timed.hit);assert.equal(timed.shots.length,piano.shots.length);
 assert.equal((await cycle()).airMode,'atom');
 // Allow the piano's follow camera to hand back the landing reticle.
 await step(110);
 await down();
 const atom=await step();
 assert(Math.abs(atom.ready-2)<1e-6);assert.equal(atom.shots.at(-1).type,'atom');
 const loading=await step(8);
 assert.match(loading.label,/装填|装载/);assert(await p.isVisible('#landing'));
 if(mobile)assert(await p.evaluate(()=>ui.toast.hidden||
  ui.toast.getBoundingClientRect().bottom<=ui.landing.firstElementChild.getBoundingClientRect().top),
  'toast obscures reload timer');
 await snap('atom-loading');
 // Keep holding beyond the cooldown. Only a new press should launch again.
 const held=await step(195);
 assert.equal(held.shots.length,atom.shots.length);assert(held.ready<=0);await up();
 const again=await tap();assert.equal(again.shots.length,atom.shots.length+1);
 for(let i=0;i<4;i++)await cycle();
 const early=await step(199);
 assert.equal(early.airMode,'atom');assert(early.ready>0);
 assert.equal((await tap()).shots.length,again.shots.length);
 await step(1);const last=await tap();
 assert.equal(last.shots.length,again.shots.length+1);assert.equal(last.shots.at(-1).type,'atom');
 assert.deepEqual(errors,[]);console.log(name,'release, piano beat, atom cooldown and switching OK');
 await p.close()
}
(async()=>{
 console.log(out);
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--mute-audio']});
 try{for(const mobile of [false,true])await play(b,mobile)}finally{await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,900));process.exitCode=1});
