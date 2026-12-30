'use strict';
const enterGame=require('./enter-game.js');
// Fresh offline profile with real touch events, including held controls.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const root=path.join(__dirname,'..'),file=process.env.TEST_HTML||path.join(root,'又见沈工大.html');
fs.mkdirSync(path.join(root,'checks'),{recursive:true});
const out=fs.mkdtempSync(path.join(root,'checks','phone-'));
const report={errors:[],runs:[]};
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
 console.log(out);
 try{
  for(const [width,height] of [[750,364],[844,390],[740,360],[640,320]]){
   const p=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,offline:true});
   p.on('pageerror',e=>report.errors.push(e.message));
   p.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,160))});
   p.on('requestfailed',r=>report.errors.push(r.failure()?.errorText));
   p.setDefaultTimeout(4500);
   await p.goto(pathToFileURL(file).href,{timeout:30000});
   await enterGame(p,50000);
   const c=await p.context().newCDPSession(p);
   const tap=id=>p.tap('#'+id);
   const wait=f=>p.waitForFunction(f);
   const touch=async(type,...pts)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:pts});
   async function point(id,y=.5){
    const b=await p.locator('#'+id).boundingBox();assert(b,id);
    return {x:b.x+b.width/2,y:b.y+b.height*y}
   }
   const run={width,height,blocked:[]};report.runs.push(run);
   async function snap(name){
    await p.waitForTimeout(180);
    await p.screenshot({path:path.join(out,width+'-'+name+'.jpg'),quality:90});
    const blocked=await p.evaluate(()=>[...document.querySelectorAll('#hud button,#joystick,#menu footer button,#tabs button')].filter(el=>{
     const r=el.getBoundingClientRect();
     if(!r.width||!r.height)return false;
     const target=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
     return !target||!el.contains(target)||r.left<0||r.right>innerWidth||r.bottom>innerHeight||r.top<0
    }).map(el=>el.id));
    if(blocked.length)run.blocked.push({name,blocked});
   }
   await snap('start');assert(await p.evaluate(()=>coarse&&onFoot()));
   await tap('c4');await wait(()=>mode==='c4');
   await touch('touchStart',await point('fire'));await wait(()=>charges.length===1);
   await touch('touchEnd');await tap('rpg');await snap('armed');
   await touch('touchStart',await point('scope'));await wait(()=>aimHeld&&!phone);
   await touch('touchEnd');await wait(()=>!aimHeld);
   await tap('dial');await wait(()=>phone);await snap('phone');
   await tap('connect');await wait(()=>!!calling);await wait(()=>!calling);
   assert.equal(await p.evaluate(()=>charges.length),0);
   await tap('restart');
   if(await p.isVisible('#confirmAction'))await tap('confirmAction');
   await wait(()=>marks.length===0);
   await tap('rpg');
   const before=await p.evaluate(()=>player.toArray());
   await touch('touchStart',await point('joystick',.14));
   await wait(()=>joyY>.8);await p.waitForTimeout(360);await touch('touchEnd');
   await wait(()=>joyY===0);
   const after=await p.evaluate(()=>player.toArray());
   run.walk=Math.hypot(after[0]-before[0],after[1]-before[1]);assert(run.walk>.1);
   await tap('jump');await wait(()=>!grounded);await wait(()=>grounded);
   await tap('tank');await wait(()=>mode==='tank');
   assert(!(await p.isVisible('#joystick')));
   await touch('touchStart',await point('driveForward'));
   await wait(()=>armor.active.speed>1);await touch('touchEnd');
   await tap('fire');await wait(()=>marks.length>0||rockets.length>0);
   await snap('tank');await tap('interact');await wait(()=>onFoot());
   await tap('salvo');await wait(()=>mode==='salvo');
   await touch('touchStart',await point('fire'));await wait(()=>battery.remaining<98);
   await touch('touchEnd');run.ammo=await p.evaluate(()=>battery.remaining);await snap('salvo');
   assert(await p.evaluate(n=>!fireHeld&&battery.remaining===n,run.ammo));
   await tap('plane');await wait(()=>inAir());await tap('payload');await wait(()=>airMode==='nuke');
   await touch('touchStart',await point('rise'));await wait(()=>jet.z>129);await touch('touchEnd');
   await tap('fire');await wait(()=>airborne.length>0);await snap('air');
   await tap('interact');await wait(()=>onFoot());
   await tap('pause');await wait(()=>paused);await snap('menu');
   await tap('authorTab');await wait(()=>!ui.authorPane.hidden);await snap('author');
   await tap('resume');await wait(()=>!paused);
   await tap('openMap');await p.waitForSelector('#campusMap');await snap('map');
   await tap('atlasExit');await wait(()=>!paused);
   // Check before the next paint, including when the player switches back.
   assert(await p.evaluate(()=>{
    for(let i=0;i<3;i++){
     ui.tank.click();
     if(!onWheels()||!ui.joystick.hidden||ui.drivePad.hidden)return false;
     ui.rpg.click();
     if(!onFoot()||ui.joystick.hidden||!ui.drivePad.hidden)return false
    }
    return true
   }));
   if(width===640){
    // Positions reached just after a jump near the entrance lamp.
    const blocked=await p.evaluate(()=>{
     renderer.setAnimationLoop(null);
     return [4.66,4.68,5.91,5.931314,7.08].filter(d=>{
      armor.reset();mode='rpg';home();
      player.addScaledVector(F(yaw),d);player.z=height(player.x,player.y);
      choose('tank');
      if(!armor.active)return true;
      for(let i=0;i<7;i++)armor.step(1/30,0,1,yaw,pitch);
      return armor.active.speed<=1
     })
    });
    assert.deepEqual(blocked,[],'tank spawned too close to the lamp to move')
   }
   await p.close();console.log(JSON.stringify(run))
  }
  assert.deepEqual(report.errors,[]);for(const r of report.runs)assert.deepEqual(r.blocked,[])
 }finally{
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
  await browser.close()
 }
})().catch(e=>{console.error(e.stack.slice(0,750));process.exitCode=1});
