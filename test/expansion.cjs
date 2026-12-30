'use strict';
const enterGame=require('./enter-game.js');
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert/strict');
const out=path.join(__dirname,'../checks/expansion');fs.mkdirSync(out,{recursive:true});
const errors=[],report={errors};
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--mute-audio']});
 try {
 for(const mobile of [false,true]){
 const p=await b.newPage({offline:true,hasTouch:mobile,isMobile:mobile,viewport:mobile?{width:390,height:844}:{width:1280,height:720}});
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-550))});
 await p.goto(require('url').pathToFileURL(process.env.TEST_HTML||path.join(__dirname,'../爆米猫·校园大爆破.html')).href);
 await enterGame(p,45000);
 const snap=async name=>p.screenshot({path:path.join(out,name+'.jpg'),quality:92,timeout:45000});
 const key=k=>p.keyboard.press(k);
 const step=t=>p.evaluate(t=>advance(t),t);
 await p.evaluate(()=>{
  renderer.setAnimationLoop(null);
  window.advance=t=>{while(t>1e-6){const dt=Math.min(t,1/30);now+=dt;elapsed.value=now;drive(dt);tickActions(dt);t-=dt} renderGame(0);paintUI()};
  window.state=()=>[mode,...(inAir()?jet:armor.active?.pos||player).toArray(),yaw,heading];
  if(letter.near(new V(696.635,-427.409,0)))throw Error('Old billboard location still active');
  warp(714,-404.65);yaw=179.45*PI/180;pitch=-.118;advance(.12);toastUntil=0;paintUI()
 });
 if(!mobile){
 await snap('across');
 await p.evaluate(()=>{warp(721.8,-401.9);yaw=2.701;pitch=.21;advance(.1);toastUntil=0;paintUI()});
 await snap('author');
 await p.evaluate(()=>{warp(729.5,-418.2);yaw=2.701;pitch=.327;advance(.1);toastUntil=0;paintUI()});
 await snap('close');
 }
 await p.evaluate(()=>{warp(729.5,-418.2);yaw=2.701;pitch=.33;advance(.1)});
 assert(await p.evaluate(()=>!letter.near(player)&&[-5.3,5.3].every(u=>
   !signs.blocks(letter.x+u*cos(letter.angle*PI/180),letter.y+u*sin(letter.angle*PI/180)))));
 if(mobile){await p.tap('#pause');await p.tap('#authorTab')}
 else{await key('f');assert(!await p.isVisible('#authorPane'));await key('Tab');await p.click('#authorTab')}
 assert(await p.isVisible('#authorPane'));
 const metrics=await p.evaluate(()=>{const a=document.querySelector('#menu article');return [a.scrollWidth-a.clientWidth,ui.authorPic.naturalWidth,a.scrollHeight-a.clientHeight]});
 console.log('letter',mobile,metrics);
 assert(metrics[0]<3&&metrics[1]>0);
 await snap(mobile?'letter-phone':'letter');
 await p.evaluate(()=>{const a=document.querySelector('#menu article');a.scrollTop=a.scrollHeight});
 await snap(mobile?'invite-phone':'invite');
 if(mobile)await p.tap('#resume');else await key('Tab');
 if(mobile){
  await key('3');await step(.25);await snap('flight-phone');
  await p.tap('#payload');await step(.01);assert.equal(await p.evaluate(()=>airMode),'nuke');
  await p.setViewportSize({width:844,height:390});await step(.1);await snap('flight-wide');
  await p.close();continue
 }
 const reset=async name=>{
  const v=await p.evaluate(()=>state());await key('r');
  const w=await p.evaluate(()=>state());console.log(name,v,w);report[name]=[v,w];
  assert.equal(v[0],w[0]);for(const i of [1,2,4,5])assert(Math.abs(v[i]-w[i])<.001)
 };
 await p.evaluate(()=>{warp(670,-434);yaw=-2.01;advance(.1)});
 await reset('foot');
 await key('2');await step(.1);
 if(!await p.evaluate(()=>locked||relativeFallback)){await p.mouse.click(604,345);await p.waitForTimeout(300)}
 for(let i=1;i<=6;i++){
  await p.mouse.down();await step(.99);await p.mouse.up();await step(.12);
  const x=await p.evaluate(()=>[charges.length,mode,paused,locked,player.toArray(),ui.toast?.textContent]);console.log(x);
  assert.equal(x[0],i);
  await p.keyboard.down('w');await step(.33);await p.keyboard.up('w');await step(.42)
 }
 await key('e');await step(.25);await snap('device');await key('e');await step(4.9);
 const detonated=await p.evaluate(()=>[charges.length,!!calling,marks.length]);console.log('result',detonated);
 assert.deepEqual(detonated,[0,false,6]);report.detonated=detonated;
 await key('r');await key('4');await step(.1);
 await p.keyboard.down('w');await step(1);await p.keyboard.up('w');await step(.38);
 assert.equal(await p.evaluate(()=>mode),'tank');await reset('tank');
 await key('3');await step(.23);await reset('jet');
 await step(.03);await snap('flight');
 const shot=async()=>{await p.mouse.down();await p.mouse.up()};
 await shot();await step(.35);await shot();assert.equal(await p.evaluate(()=>airborne.length),2);await step(.61);
 await key('q');await step(.15);await shot();await step(.26);await snap('heavy');
 assert.equal(await p.evaluate(()=>airborne.length),1);
 await key('f');await step(.95);
 const result=await p.evaluate(()=>[mode,airborne.length,marks.map(m=>m.radius),player.toArray(),jet.toArray()]);
 console.log(result);report.flight=result;assert.deepEqual(result.slice(0,3),['rpg',0,[8,8,19]]);
 await p.close();
 }
 assert.deepEqual(errors,[]);console.log('Expansion checks passed')
 }finally{fs.writeFileSync(path.join(out,'test.json'),JSON.stringify(report,null,2));await b.close()}
})().catch(e=>{console.error(e,errors);process.exitCode=1})
