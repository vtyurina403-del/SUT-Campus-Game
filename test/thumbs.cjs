'use strict';
const enterGame=require('./enter-game.js');
// Real multi-touch inputs on the packaged offline page. No game state setters.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const root=path.join(__dirname,'..'),file=process.env.TEST_HTML||path.join(root,'又见沈工大.html');
const out=path.join(root,'checks','thumbs');fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
 try{
 const p=await b.newPage({viewport:{width:752,height:364},deviceScaleFactor:2,hasTouch:true,isMobile:true,offline:true});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.setDefaultTimeout(5500);
 const c=await p.context().newCDPSession(p);
 const move=(type,...touchPoints)=>c.send('Input.dispatchTouchEvent',{type,touchPoints});
 const release=()=>move('touchEnd');
 const tap=id=>p.tap('#'+id);
 const snap=async(id)=>{await p.waitForTimeout(155);await p.screenshot({path:path.join(out,id+'.jpg'),quality:90})};
 const wait=f=>p.waitForFunction(f);
 async function point(name,id=1){
  const box=await p.locator('#'+name).boundingBox();assert(box,name);
  return {x:box.x+box.width/2,y:box.y+box.height/2,id}
 }
 async function open(){
  await p.goto(pathToFileURL(file).href,{timeout:40000});await enterGame(p,50000)
 }
 await open();
 await tap('avatar');await snap('switch');
 await p.tap('#quickCrew [data-pilot=ace]');await wait(()=>skin==='ace'&&!paused);
 await tap('perspective');await wait(()=>firstPerson);await snap('walk1');
 const look={id:2,x:460,y:135},stick={id:1,x:236,y:208};
 const before=await p.evaluate(()=>[yaw,pitch,player.x,player.y]);
 await move('touchStart',stick);await move('touchMove',{...stick,y:158});
 await wait(()=>joyY>.9);
 await move('touchStart',{...stick,y:158},look);
 await move('touchMove',{...stick,y:158},{...look,x:525,y:108});
 await p.waitForTimeout(120);
 const a=await p.evaluate(()=>[yaw,pitch,joyY,player.x,player.y]);
 assert(a[0]>before[0]+.1&&a[1]>before[1]+.04&&a[2]>.85,'right-up swipe while walking');
 assert(Math.hypot(before[2]-a[3],before[3]-a[4])>.25);
 await move('touchMove',{...stick,y:158},{...look,x:410,y:175});
 await p.waitForTimeout(100);assert(await p.evaluate(y=>yaw<y,before[0]),'left swipe');
 await release();await wait(()=>!drag&&joyX===0&&joyY===0);
 await tap('perspective');await tap('salvo');await wait(()=>mode==='salvo');
 await snap('drive3');
 const f=await point('driveForward'),left=await point('driveLeft'),r=await point('driveRight'),back=await point('driveBack');
 for(const [pt,x,y] of [[back,0,-1],[left,-1,0],[r,1,0],[f,0,1]]){
  await move('touchStart',pt);
  assert.deepEqual(await p.evaluate(()=>[joyX,joyY]),[x,y]);
  await release()
 }
 await move('touchStart',f);
 await move('touchMove',{...f,x:(f.x+r.x)/2,y:(f.y+r.y)/2});
 await wait(()=>joyX===1&&joyY===1&&armor.active.speed>1);
 const fire=await point('fire',2),diag={...f,x:(f.x+r.x)/2,y:(f.y+r.y)/2};
 const initial=await p.evaluate(()=>yaw);
 await move('touchStart',diag,fire);await move('touchMove',diag,{...fire,x:fire.x+51});
 await wait(()=>fireHeld&&battery.remaining<=98&&joyX===1&&joyY===1);
 assert(await p.evaluate(old=>yaw>old+.08,initial),'right fire drag');
 await snap('driveAim');
 await move('touchCancel');await wait(()=>!fireHeld&&!drag&&!joyX&&!joyY);
 await tap('perspective');await wait(()=>firstPerson&&mode==='salvo');await snap('drive1');
 await tap('plane');await wait(()=>firstPerson&&mode==='plane');await snap('flight1');
 await tap('perspective');await wait(()=>!firstPerson);await snap('flight3');
 await tap('interact');await wait(()=>onFoot());await tap('pause');
 await tap('graphics');await wait(()=>smoothGraphics&&quality<.9);
 await p.locator('#sensitivity').tap({position:{x:24,y:13}});
 const speed=await p.evaluate(()=>lookSpeed);
 assert(speed<.95&&speed>=.5);
 await snap('menu');await tap('resume');
 await open();assert(await p.evaluate(n=>lookSpeed===n&&smoothGraphics,speed));
 assert.deepEqual(errors,[]);
 console.log('PASS: thumb movement, directional look, driving, hold and aim, cancel, view, role, preferences');
 }finally{await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,650));process.exitCode=1});
