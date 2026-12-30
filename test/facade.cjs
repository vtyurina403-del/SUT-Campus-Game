'use strict';
// Warp to the road northeast of teaching block A. Aim below the tall windows
// and fire the launcher with mouse presses, leaving the damage model untouched.
const {chromium}=require('playwright'),enterGame=require('./enter-game.js');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..'),file=path.resolve(root,process.env.TEST_HTML||'又见沈工大.html');
const folder=path.join(root,'checks','b5-facade');fs.mkdirSync(folder,{recursive:true});
const out=fs.mkdtempSync(path.join(folder,'facade-')),report={errors:[]};
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({offline:true,viewport:{width:1536,height:760}});
  p.on('pageerror',e=>report.errors.push(e.message.slice(0,350)));
  p.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(-350))});
  await p.goto(pathToFileURL(file).href);await enterGame(p);
  await p.evaluate(()=>renderer.setAnimationLoop(null));
  await p.mouse.click(768,380);await p.waitForFunction(()=>locked||relativeFallback);
  await p.evaluate(()=>{
   window.advance=t=>{
    while(t>1e-5){const dt=min(t,1/30);t-=dt;now+=dt;elapsed.value=now;drive(dt);tickActions(dt)}
   };
   // Screen positions use the original 1920 x 950 reference view.
   const ray=new T.Raycaster();
   function cast(x,y,far){
    ray.setFromCamera({x:x/960-1,y:1-y/475},reference);
    return pick(ray.ray.origin,ray.ray.direction,far)
   }
   let reference;
   const block=cores.sites.get(59),neighbor=cores.sites.get(60);
   window.snapshot=t=>{
    yaw=-2.581;pitch=.202;advance(t);renderGame(0);paintUI();
    reference??=camera.clone();
    // Both brick strips, the eave, the blue panel and the white window trim.
    // Stop before the intact walls visible through the new opening.
    const probes=[[870,250],[1000,250],[1290,250],[990,175],[860,350]];
    const hits=probes.map(([x,y])=>faceSite(cast(x,y,33))?.index||0);
    return {mode,ammo:battery.remaining,marks:marks.length,hits,
     ratio:block.left/block.full,neighbor:neighbor.left/neighbor.full}
   };
   window.aimFacade=(x,y)=>{
    const hit=cast(x,y,120);if(!hit)return false;
    const site=faceSite(hit)||cores.lots.get(cellAt(hit.point.x,hit.point.y))?.site;
    if(site!==block)return false;
    // Account for the offset of the third-person camera and its pitch-dependent height.
    const q=hit.point,v=q.clone().sub(armor.active.pos);
    yaw=atan2(v.x,v.y)-Math.asin(clamp(3.24/hypot(v.x,v.y),-.99,.99));
    for(let i=0;i<9;i++){
     const d=q.clone().sub(armorCamera(0).pos);
     pitch=clamp(atan2(d.z,hypot(d.x,d.y)),-.48,.48)
    }
    advance(.15);renderGame(.15);return true
   };
   warp(675.66,-474.3);yaw=-2.581;advance(.2);renderGame(0);paintUI()
  });
  async function capture(name,seconds){
   report[name]=await p.evaluate(t=>snapshot(t),seconds);
   console.log(name,report[name]);await p.screenshot({path:path.join(out,name+'.jpg'),quality:92})
  }
  await p.keyboard.press('6');await p.keyboard.press('h');await capture('before',.3);
  const sweep=[
   [760,740,810,880,960,1030,1100,1160,1225,1270],
   [715,730,810,890,970,1040,1120,1200,1260],
   [685,765,855,940,1030,1110,1190],[660,780,880,980,1080],
   [599,856],[597,1008],[570,736],[622,956],[620,927],[672,1105],[657,1142]
  ];
  for(const [y,...xs] of sweep)for(const x of xs){
   if(!await p.evaluate(([x,y])=>aimFacade(x,y),[x,y]))continue;
   await p.mouse.down();await p.mouse.up();await p.evaluate(()=>advance(.95))
  }
  await capture('after',4.2);
  await p.keyboard.press('r');await p.keyboard.press('h');await capture('reset',.25);
  const {before,after,reset}=report;
  assert.deepEqual(report.errors,[]);
  assert.equal(before.mode,'salvo');assert.deepEqual(before.hits,[59,59,59,59,59]);
  assert(after.ammo<before.ammo&&after.marks>0);
  assert(after.ratio>.3&&after.ratio<.95,'expected local damage without total collapse');
  assert.equal(after.neighbor,1,'the adjacent teaching block was damaged');
  assert.deepEqual(reset,before,'R did not restore the original facade');
  assert.deepEqual(after.hits,[0,0,0,0,0],'suspended facade still intercepts projectiles')
 }finally{
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
  console.log(out);await browser.close()
 }
})().catch(e=>{console.error(e.stack.slice(0,700));process.exitCode=1});
