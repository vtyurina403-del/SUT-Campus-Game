'use strict';
const enterGame=require('./enter-game.js');
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert/strict');
const out=path.join(__dirname,'../checks/salvo-touch');fs.mkdirSync(out,{recursive:true});
const report={errors:[]};
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--mute-audio']});
 const p=await b.newPage({hasTouch:true,offline:true,viewport:{width:1152,height:648}});
 try{
 p.on('pageerror',e=>{report.errors.push(e.message); console.log(e.message.slice(0,540))});
 p.on('console',m=>{if(m.type()==='error'){report.errors.push(m.text().slice(-800));console.log(m.text().slice(-650))}});
 const file=process.env.TEST_HTML||path.join(__dirname,'../爆米猫·校园大爆破.html');
 await p.goto(require('url').pathToFileURL(file).href);
 await enterGame(p,35000);
 const cdp=await p.context().newCDPSession(p);
 const snap=async name=>p.screenshot({path:path.join(out,name+'.jpg'),quality:89,timeout:45000});
 await p.evaluate(()=>{
  renderer.setAnimationLoop(null);
  window.tick=(dur=.04)=>{
   for(let t=0;t<dur;t+=.04){now+=.04;elapsed.value=now;tickActions(.04);drive(.04)}
   renderGame(0);paintUI()
  };
  window.state=()=>({mode,score,done:cores.history.length,marks:marks.length,
    ammo:battery.remaining,flying:battery.activeShots,hud:ui.rounds.textContent});
 });
 for(const [width,height] of [[844,390],[390,844],[320,568]]){
  await p.setViewportSize({width,height});
  await p.evaluate(()=>{clearPlay();warp(353,-1052);yaw=-Math.PI/2;tick()});
  await p.waitForTimeout(310);
  const edges=await p.evaluate(()=>[...document.querySelectorAll('.slot')].map(b=>{
   const {left,bottom,width}=b.getBoundingClientRect();
   return left>=0&&left+width<=innerWidth&&bottom<=innerHeight&&document.elementFromPoint(left+width/2,bottom-9)?.closest('button')===b
  }));assert(edges.every(Boolean));
  await p.tap('#salvo');await p.evaluate(()=>tick());await snap('ready'+width);
  await p.tap('#interact');assert.equal(await p.evaluate(()=>mode),'rpg');
  await p.tap('#salvo');await p.evaluate(()=>tick());
  const result=report[width]={ready:await p.evaluate(()=>state())};
  assert(result.ready.mode==='salvo'&&result.ready.ammo===100&&result.ready.hud.includes('100'));
  const rect=await p.locator('#fire').boundingBox();
  const down=()=>cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:rect.x+rect.width/2,y:rect.y+rect.height/2}]});
  const up=(type='touchEnd')=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:[]});
  await down();
  result.tap=await p.evaluate(()=>{tick(.12);return {...state(),fireHeld}});
  await up();
  assert(result.tap.fireHeld&&result.tap.ammo===99);
  await p.evaluate(()=>tick(1.55));
  for(let i=0;i<5;i++)await p.tap('#fire');
  result.rapid=await p.evaluate(()=>{tick(0);return {...state(),fireHeld}});
  assert(!result.rapid.fireHeld&&result.rapid.ammo===94&&result.rapid.flying===5&&result.rapid.hud.includes('94'));
  await p.evaluate(()=>tick(.12));await snap('salvo'+width);
  result.end=await p.evaluate(()=>{tick(3.5);return state()});await snap('end'+width);
  const v=result.end;console.log(width,result);
  assert(v.mode==='salvo'&&!v.done&&v.ammo===94&&!v.flying&&v.marks>1&&v.marks<=6);
  await down();
  result.held=await p.evaluate(()=>{tick(.95);return {...state(),fireHeld}});
  await snap('held'+width);
  assert(result.held.fireHeld&&result.held.ammo===85&&result.held.hud.includes('连发'));
  await up();
  result.released=await p.evaluate(()=>{tick(.56);return {...state(),fireHeld}});
  assert(!result.released.fireHeld&&result.released.ammo===85);
  await down();await p.evaluate(()=>tick(.38));await up('touchCancel');
  result.cancelled=await p.evaluate(()=>{tick(.56);return {...state(),fireHeld}});
  assert(!result.cancelled.fireHeld&&result.cancelled.ammo===82);
  if(width===844){
   for(const key of ['Tab','1','r']){
    await down();await p.evaluate(()=>tick(.38));
    const current=await p.evaluate(()=>battery.remaining);
    await p.keyboard.press(key);
    assert(!await p.evaluate(()=>fireHeld));
    if(key==='Tab')await p.keyboard.press('Tab');
    if(key==='1')await p.keyboard.press('6');
    await p.evaluate(()=>tick(.57));await up();
    assert.equal(await p.evaluate(()=>battery.remaining),key==='r'?100:current)
   }
   // The touch button must keep its capture even when the magazine is empty.
   await down();
   result.loading=await p.evaluate(()=>{tick(10.2);return {...state(),fireHeld}});
   assert(result.loading.ammo===0&&result.loading.fireHeld&&result.loading.hud.includes('装填'));
   await up();await p.evaluate(()=>tick(1.5));
   assert(await p.evaluate(()=>battery.remaining===100&&!fireHeld));
  }
 }
 assert.deepEqual(report.errors,[]);
 }finally{fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,850));process.exitCode=1});
