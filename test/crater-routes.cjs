'use strict';
const enterGame=require('./enter-game.js');
// node test/crater-routes.cjs after packing the game. All three routes share one impact.
const {chromium}=require('playwright');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const fs=require('node:fs'),assert=require('node:assert/strict');
const file=pathToFileURL(path.resolve(__dirname,'../爆米猫·校园大爆破.html')).href;
const out=path.resolve(__dirname,'../checks/crater-routes');
// Keep the full rear of both vehicles clear of the median at y = -1078.
const centre={x:488.75,y:-1062};
const report={centre,results:[],errors:[]};
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,
  args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling']});
 try{
  const page=await browser.newPage({offline:true,viewport:{width:1100,height:660}});
  const error=message=>report.errors.push(message);
  page.on('pageerror',e=>error(e.stack||e.message));
  page.on('console',m=>{if(m.type()==='error')error(m.text())});
  page.on('requestfailed',r=>error(r.url().slice(0,100)));
  page.on('response',r=>{if(r.status()>=400)error(r.status()+' '+r.url().slice(0,100))});
  await page.clock.install();
  await page.goto(file);
  await enterGame(page,60000);
  await page.mouse.click(550,330);
  await page.waitForFunction(()=>locked||relativeFallback);
  // Freeze between rendered frames so the fastest vehicle cannot skip the
  // bottom while a screenshot is being written. All movement uses real keys.
  await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now()+2500)));
  const frame=ms=>page.clock.fastForward(ms);
  const key=k=>page.keyboard.press(k),down=k=>page.keyboard.down(k),up=k=>page.keyboard.up(k);
  report.surface=await page.evaluate(({x,y})=>{
   const ground=baseHeight(x,y);
   blast(new V(x,y,ground),'c4');
   return {ground,floor:height(x,y)}
  },centre);
  // Full-size C4 now excavates a 5.4 m radius and a nominal 1.93 m drop.
  assert(Math.abs(report.surface.ground-report.surface.floor-1.93)<.12,'C4 depression depth');
  for(let i=0;i<52;i++)await frame(100);
  const read=()=>page.evaluate(({y:cy})=>{
   const car=armor.active,p=car?car.pos:player;
   const floor=height(p.x,p.y),base=baseHeight(p.x,p.y);
   return {mode,at:p.y-cy,x:p.x,z:p.z,floor,base,depth:base-floor,
    speed:car?car.speed:velocity.y,grounded:car?null:grounded,
    body:car?.root.position.z,pitch:car?.root.rotation.x,blocked:solidAt(p.x,p.y)}
  },centre);
  async function shot(label,state){
   console.log(label,[state.at,state.z,state.depth,state.body,state.pitch].map(v=>v?.toFixed(2)));
   report.results.push({label,...state});
   await page.screenshot({path:path.join(out,label+'.jpg'),quality:91})
  }
  for(const [kind,button] of [['rpg',null],['tank','4'],['ifv','5']]){
   // Reset the on-foot approach position only. Leave the crater, vehicles
   // and debris in the world between passes to verify persistence.
   await page.evaluate(({x,y})=>{
    player.set(x,y-14,height(x,y-14));yaw=0;camLift=player.z;
    velocity.set(0,0,0);grounded=true
   },centre);
   if(button)await key(button);
   await frame(40);
   const start=await read();
   assert.equal(start.mode,kind);
   assert(Math.abs(start.x-centre.x)<.15&&Math.abs(start.at+14)<.2&&Math.abs(start.depth)<.1,'route origin obstructed');
   await down('ArrowDown');await frame(100);await up('ArrowDown');
   await down('w');
   const marks=[['entry',-3.8],['low',-.55],['climb',2.9],['exit',11]];
   const samples={};
   for(let i=0;i<180&&marks.length;i++){
    await frame(40);
    const state=await read();
    assert(!state.blocked&&Math.abs(state.x-centre.x)<.15,kind+' moved off the route');
    assert(Math.abs(state.floor-state.z)<.075&&state.grounded!==false,kind+' lost contact with the surface');
    if(state.at>=marks[0][1]){
     const [label]=marks.shift();
     samples[label]=state;
     await shot(kind+'-'+label,state)
    }
   }
   await up('w');
   assert.equal(marks.length,0,kind+' could not leave the crater');
   const {entry,low,climb,exit}=samples;
   assert(low.depth>1.78&&Math.abs(low.at)<1.1&&entry.z>low.z&&climb.z>low.z&&Math.abs(exit.depth)<.12,
    kind+' did not follow the full crater profile');
   if(button){
    assert(entry.pitch<-.12&&climb.pitch>.12,kind+' did not tilt on both slopes');
    assert(low.base-low.body>1.5&&Math.abs(exit.body-exit.base)<.16,kind+' chassis failed to follow ground');
    // Coast clear for the next vehicle before dismounting.
    for(let i=0;i<30&&Math.abs((await read()).speed)>.05;i++)await frame(100);
    await key('f');await frame(40);
    assert(await page.evaluate(()=>onFoot()),'failed to dismount')
   }
  }
  const floor=await page.evaluate(({x,y})=>height(x,y),centre);
  assert(Math.abs(floor-report.surface.floor)<.025,'pit changed between passes');
  assert.deepEqual(report.errors,[]);
  console.log('Crater routes OK',report.results.length)
 }catch(e){
  const page=browser.contexts()[0]?.pages()[0];
  if(page&&!page.isClosed())await page.screenshot({path:path.join(out,'failure.jpg')});
  throw e
 }finally{
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
  await browser.close()
 }
})().catch(e=>{console.error(e,report.errors);process.exitCode=1});
