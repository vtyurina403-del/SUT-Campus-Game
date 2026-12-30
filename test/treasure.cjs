'use strict';
const {chromium}=require('playwright'),enterGame=require('./enter-game.js');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(process.env.TEST_HTML||path.join(__dirname,'../又见沈工大.html')).href;
const out=fs.mkdtempSync(path.join(__dirname,'../checks/post-run-'));
console.log(out);
(async()=>{
 const b=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,args:['--mute-audio']});
 try{
  for(const mobile of [false,true]){
   const label=mobile?'phone':'desktop';
   const p=await b.newPage({offline:true,viewport:mobile?{width:640,height:320}:{width:1280,height:720},hasTouch:mobile,isMobile:mobile});
   const errors=[];
   p.on('pageerror',e=>{console.error(e.message.slice(0,180));errors.push(e.message)});
   const snap=name=>p.screenshot({path:path.join(out,label+'-'+name+'.jpg'),quality:92});
   const tap=selector=>p.locator(selector)[mobile?'tap':'click']({timeout:3000});
   const press=k=>p.keyboard.press(k);
   const balance=()=>p.evaluate(()=>wallet.balance);
   const state=()=>p.evaluate(()=>[treasure.active,treasure.collected,quest.stage,wallet.balance,paused]);
   const step=t=>p.evaluate(t=>window.stepPost(t),t);
   await p.addInitScript(()=>{
    if(localStorage.getItem('sut.wallet.v1')===null){
     localStorage.setItem('sut.wallet.v1',JSON.stringify({version:1,balance:0,bag:[]}));
     if(navigator.maxTouchPoints)localStorage.setItem('burst.time.v1',JSON.stringify({level:6,earned:[1,0,0,0,0,0,3,6]}))
    }
   });
   await p.goto(url);await enterGame(p);
   await p.evaluate(()=>{
    renderer.setAnimationLoop(null);
    window.stepPost=t=>{
     if(paused)return;
     for(let i=0;i<Math.ceil(t*30);i++){
      now+=1/30;
      for(let j=0;j<3;j++)drive(1/90);
      tickActions(1/30);quest.update()
     }
     renderGame(1/30);paintUI()
    }
   });
   const original=mobile?18000:0,stage=mobile?6:0;
   assert.equal(await balance(),original);
   const open=async()=>{
    if(mobile)await tap('#objective');else await press('j');
    assert(await p.locator('#postRunToggle').isVisible());
    assert(await p.evaluate(()=>ui.menu.querySelector('article').scrollWidth<=ui.menu.querySelector('article').clientWidth+1));
   };
   const run=async()=>{await tap('#postRunToggle');await step(.2)};
   await open();await snap('menu');await run();
   assert.deepEqual(await state(),[true,0,stage,original,false]);
   await step(2.3);await snap('start');
   if(!mobile){
    for(let pass=1;pass<=2;pass++){
     if(pass===2){await open();await run()}
     for(let index=0;index<6;index++){
      await press('g');
      const distance=await p.evaluate(()=>player.distanceTo(treasure.target));
      await p.keyboard.down('w');await step((distance-1)/6.7);await p.keyboard.up('w');await step(.18);
      if(index===1)await snap('running');
      if(index<5)assert.equal((await state())[1],index+1)
     }
     assert.deepEqual(await state(),[false,-1,stage,pass*3000,false]);
    }
    await snap('finish');
    await open();await run();await press('5');await p.keyboard.down('w');await step(1.8);await p.keyboard.up('w');
    assert(await p.evaluate(()=>onWheels()&&treasure.collected>=1));
    await step(46);assert.deepEqual(await state(),[false,-1,stage,6000,false])
   }else{
    await open();await snap('stop');await run();
    assert.deepEqual(await state(),[false,-1,stage,original,false])
   }
   const before=await balance();
   await p.reload();await enterGame(p);assert.equal(await balance(),before);
   if(!mobile){
    // The first chapter pays again after a real restart. Loading alone does not.
    for(let i=1;i<=2;i++){
     if(i===2)await press('r');
     await press('f');
     assert.equal(await p.evaluate(()=>quest.stage),1);
     assert.equal(await balance(),before+i*2000)
    }
    await p.reload();await enterGame(p);assert.equal(await balance(),before+4000)
   }
   assert.deepEqual(errors,[]);await p.close();console.log(label,'passed')
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,700));process.exitCode=1});
