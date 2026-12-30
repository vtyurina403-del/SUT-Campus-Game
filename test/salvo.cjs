'use strict';
const enterGame=require('./enter-game.js');
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert/strict');
const out=path.join(__dirname,'../checks/salvo');fs.mkdirSync(out,{recursive:true});
const report={errors:[]};
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--mute-audio']});
 const p=await b.newPage({offline:true,viewport:{width:1152,height:648}});
 try{
 p.on('pageerror',e=>{report.errors.push(e.message); console.log(e.message.slice(0,540))});
 p.on('console',m=>{if(m.type()==='error'){report.errors.push(m.text().slice(-800));console.log(m.text().slice(-650))}});
 const file=process.env.TEST_HTML||path.join(__dirname,'../爆米猫·校园大爆破.html');
 await p.goto(require('url').pathToFileURL(file).href);
 await enterGame(p,35000);
 const snap=async name=>p.screenshot({path:path.join(out,name+'.jpg'),quality:89,timeout:45000});

 await p.evaluate(()=>{
  renderer.setAnimationLoop(null);
  window.advance=t=>{
   while(t>1e-6){let dt=Math.min(t,1/30);t-=dt;now+=dt;elapsed.value=now;drive(dt);tickActions(dt)}
   renderGame(0);paintUI()
  };
  window.goal=new V();
  window.state=()=>({
   mode,ammo:battery.remaining,flying:battery.activeShots,wait:Math.max(armor.launcher.loaded-now,0),
   hud:ui.rounds.textContent,score,zoom,marks:marks.length,locked,pos:armor.launcher.pos.toArray(),
   done:[...cores.sites.values()].filter(s=>s.done).length,
   changed:[...cores.sites.values()].filter(s=>s.left!==s.full).map(s=>[s.name,s.left/s.full]),
   records:cores.history.length,
   maxDistance:marks.length?Math.max(...marks.map(p=>Math.hypot(p.x-goal.x,p.y-goal.y))):0
  });
 });
 async function check(name,t=0,save=true){
  const v=report[name]=await p.evaluate(t=>{advance(t);return state()},t);
  console.log(name,JSON.stringify(v));
  if(save)await snap(name);return v
 }
 const click=async()=>{await p.mouse.down();await p.mouse.up()};
 await check('start');await p.keyboard.press('6');
 const ready=await check('ready',.15);
 assert(ready.mode==='salvo'&&ready.ammo===100&&!ready.flying&&ready.hud.includes('100'));
 await p.keyboard.press('f');assert.equal((await check('cancel',.1,false)).mode,'rpg');
 await p.mouse.click(552,388);await p.waitForFunction(()=>locked||relativeFallback);
 await p.evaluate(()=>{warp(698,-378);yaw=-.34;advance(.13)});
 await p.keyboard.press('6');
 await p.evaluate(()=>{pitch=.075;advance(.11);window.goal=aimAt().point});
 await check('aim');
 // A quick tap fires immediately, with no automatic shot after release.
 await p.mouse.down();
 const launch=await check('launch',0,false);
 assert(launch.flying===1&&launch.ammo===99&&!launch.wait);
 assert.equal((await check('tap',.13,false)).ammo,99);
 await p.mouse.up();
 const first=await check('singleHit',2.5);
 assert(first.ammo===99&&!first.flying&&first.marks===1&&!first.done&&first.changed.length>0&&first.maxDistance<8);
 assert(first.hud.includes('99'));
 await p.keyboard.press('f');await p.keyboard.press('6');
 assert.equal((await check('reenter',.1,false)).ammo,99);
 await p.evaluate(()=>{pitch=.075;advance(.2)});
 await p.mouse.down({button:'right'});assert((await check('focus',.4)).zoom>.9);
 // Five distinct presses in the same simulation frame must launch five independent shots.
 for(let i=0;i<5;i++)await click();
 await p.mouse.up({button:'right'});
 const rapid=await check('rapid');
 assert(rapid.ammo===94&&rapid.flying===5&&!rapid.wait);
 const next=await check('impacts',3.5);
 assert(next.marks===6&&next.maxDistance>12&&!next.flying&&!next.done&&next.changed.length<=2&&next.mode==='salvo');
 await p.keyboard.down('s');const drive=await check('driving',1,false);await p.keyboard.up('s');
 assert(Math.hypot(next.pos[0]-drive.pos[0],next.pos[1]-drive.pos[1])>1);
 const stopped=await check('stopped',1,false);
 await p.keyboard.press('r');
 const reset=await check('reset');
 assert(!reset.marks&&!reset.score&&!reset.done&&!reset.changed.length&&reset.ammo===100&&reset.mode==='salvo');
 assert(Math.hypot(reset.pos[0]-stopped.pos[0],reset.pos[1]-stopped.pos[1])<1);
 await p.evaluate(()=>{pitch=.46;advance(.2)});
 await click();
 const miss=await check('miss',4,false);assert(miss.ammo===99&&!miss.flying&&!miss.marks&&!miss.changed.length&&!miss.records);
 // Hold for a full magazine, including automatic resumption after reload.
 await p.mouse.down();
 assert.equal((await check('pressed',.17,false)).ammo,98);
 const held=await check('held',.8);
 assert(held.ammo===90&&held.hud.includes('连发'));
 const spent=await check('spent',9,false);
 assert.equal(spent.ammo,0);assert(spent.wait>1&&spent.wait<1.15);
 const resume=await check('resume',spent.wait+.05,false);
 assert.equal(resume.ammo,99);
 await p.mouse.up();
 const released=await check('released',2.5,false);
 assert.equal(released.ammo,99);assert(!released.flying&&released.hud.includes('点射'));
 // Finish the magazine without a single loop step; even the next press cannot overfill the queue.
 for(let i=0;i<100;i++)await click();
 const empty=await check('empty');assert(!empty.ammo&&empty.flying===99&&Math.abs(empty.wait-1.15)<1e-5);
 const beforeBlocked=await p.evaluate(()=>{advance(1.1);return battery.activeShots});await click();
 const blocked=await check('blocked',0,false);assert(!blocked.ammo&&blocked.flying===beforeBlocked&&blocked.wait>0);
 const full=await check('reloaded',.08);
 assert(full.ammo===100&&!full.wait&&full.hud.includes('100'));
 await p.mouse.down();assert.equal((await check('newMagazine',0,false)).ammo,99);
 await p.keyboard.press('r');
 const aborted=await check('aborted',6,false);
 await p.mouse.up();
 assert(aborted.mode==='salvo'&&aborted.ammo===100&&!aborted.flying&&!aborted.marks&&!aborted.changed.length&&!aborted.score);
 await p.mouse.down();await check('switchFrom',.38,false);
 await p.keyboard.press('1');await p.keyboard.press('6');
 assert.equal((await check('switchBack',.7,false)).ammo,report.switchFrom.ammo);
 await p.mouse.up();
 await p.mouse.down();await check('pauseFrom',.38,false);
 await p.keyboard.press('Tab');
 await p.waitForFunction(()=>paused&&!locked&&!fireHeld);await p.mouse.up();
 await p.keyboard.press('Tab');
 await p.waitForFunction(()=>!paused&&(locked||relativeFallback));
 assert.equal((await check('unpaused',.7,false)).ammo,report.pauseFrom.ammo);
 await p.keyboard.press('r');

 // A stale reticle by itself cannot resurrect a missing wall in empty air.
 const stale=report.stale=await p.evaluate(()=>{
  const original=aimAt;
  const point=armor.launcher.pos.clone().addScaledVector(Z,18);
  aimAt=()=>({point,hit:true});
  try{action()}finally{aimAt=original}
  advance(1);
  return state()
 });
 assert(stale.ammo===99&&!stale.flying&&!stale.marks&&!stale.score);
 // Pretend the camera can see a point well beyond the first facade.
 // Only the reticle is overridden. Use the real wall mesh, flight, and impact code.
 const screen=report.occluded=await p.evaluate(()=>{
  warp(698,-378);yaw=-.34;advance(.13);choose('salvo');pitch=.075;advance(.2);
  const original=aimAt,near=original(),car=armor.launcher;
  const forward=near.point.clone().sub(car.pos).setZ(0).normalize();
  const behind=near.point.clone().addScaledVector(forward,46);
  aimAt=()=>({point:behind,hit:near.hit});
  try{action()}finally{aimAt=original}
  advance(3.5);
  const projection=p=>forward.x*(p.x-near.point.x)+forward.y*(p.y-near.point.y);
  return {marks:marks.length,firstOffset:marks.length?projection(marks[0]):null,
   furthestOffset:Math.max(...marks.map(projection)),done:cores.history.length}
 });
 console.log('occluded',screen);
 assert(screen.marks===1&&Math.abs(screen.firstOffset)<8&&!screen.done);
 assert.deepEqual(report.errors,[]);
 }finally{fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,850));process.exitCode=1});
