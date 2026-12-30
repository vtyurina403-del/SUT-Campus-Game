'use strict';
// Actual keyboard, mouse and touch events. Pause the animation callback so
// the camera can sample a fast falling prop at the same time on any GPU.
const enterGame=require('./enter-game.js');
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..');
const url=pathToFileURL(path.resolve(root,process.env.TEST_HTML||'又见沈工大.html')).href;
fs.mkdirSync(path.join(root,'checks'),{recursive:true});
const out=fs.mkdtempSync(path.join(root,'checks','piano-'));
async function journey(browser,touch){
 const viewport=touch?{width:844,height:390}:{width:1600,height:900};
 const p=await browser.newPage({offline:true,isMobile:touch,hasTouch:touch,viewport,deviceScaleFactor:touch?2:1});
 const name=touch?'mobile':'desktop',errors=[],record={errors};
 p.on('pageerror',e=>errors.push(e.message.slice(0,320)));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-320))});
 const press=(key,button)=>touch?p.tap('#'+button):p.keyboard.press(key);
 const snap=stage=>p.screenshot({path:path.join(out,name+'-'+stage+'.jpg'),quality:94});
 const step=async(seconds,stage)=>{
  const state=await p.evaluate(seconds=>{
   const frames=Math.ceil(seconds*30);
   for(let i=0;i<frames;i++){
    now+=1/30;elapsed.value=now;
    for(let n=0;n<3;n++)drive(1/90);
    tickActions(1/30)
   }
   renderGame(1/30);paintUI();
   const shots=airborne.filter(a=>a.type==='piano'),piano=shots[0]?.mesh;
   const accents=scene.children.filter(o=>o.name.startsWith('Piano / ')&&o.visible&&o.count);
   return {mode,airMode,marks:marks.length,count:shots.length,
    accents:accents.length,radius:marks.at(-1)?.radius,follow:pianos.follow(),
    balance:wallet.balance,id:piano?.userData.pianoId,
    position:piano?.position.toArray(),pieces:piano?.children.length,
    projection:piano?.position.clone().project(camera).toArray()}
  },seconds);
  if(stage){record[stage]=state;await snap(stage)}
  assert.deepEqual(errors,[]);
  return state
 };
 try{
  await p.addInitScript(()=>{if(!localStorage.getItem('sut.wallet.v1'))localStorage.setItem('sut.wallet.v1',JSON.stringify({version:1,balance:30000,piano:true}))});
  await p.goto(url);await enterGame(p);
  await p.evaluate(()=>renderer.setAnimationLoop(null));
  // Check the tiny seam between consecutive sweeps. At 4.5 cm the previous
  // sweep ends just short of the roof, inside the normal camera near clip.
  const roof=await p.evaluate(()=>{
   const high=new V(665,-488,94),down=new V(0,0,-1),surface=pick(high,down,100);
   const edge=surface.point.clone().addScaledVector(Z,.045);
   return [surface.point.z,quest.pick(edge,down,.085,.001)?.point.z]
  });
  assert(roof[0]>8&&Math.abs(roof[0]-roof[1])<1e-4,'short sweep missed the roof');
  p.setDefaultTimeout(5500);
  if(!touch){
   await p.mouse.click(viewport.width/2,viewport.height/2);
   await p.waitForFunction(()=>locked||relativeFallback)
  }
  const cdp=touch&&await p.context().newCDPSession(p);
  async function pan(dx,dy){
   if(!touch){await p.mouse.move(viewport.width/2+dx,viewport.height/2+dy);return}
   const x=viewport.width*.55,y=viewport.height*.48;
   const event=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
   await event('touchStart',[{x,y,id:1}]);
   await event('touchMove',[{x:x+dx*.57,y:y+dy*.57,id:1}]);
   await event('touchEnd',[])
  }
  // Aim at the paving just ahead, then tilt back up to follow the drop.
  await pan(350,touch?90:110);
  const wallet=await p.evaluate(()=>({initial:wallet.initial,cost:wallet.cost}));
  const ready=await step(.1,'ready');
  assert.equal(ready.balance,wallet.initial);
  assert.equal(await p.innerText('#pianoDrop .price'),wallet.cost.toLocaleString('en-US'));
  assert.equal(ready.marks,0);assert.equal(ready.count,0);
  await press('7','pianoDrop');
  const drop=await step(.1);
  assert.equal(drop.balance,ready.balance-wallet.cost);
  assert.equal(drop.count,1);assert(drop.pieces>=4);
  if(!touch)await pan(184,-65);
  const falling=await step(touch?1.16:1.1,'street');
  assert.equal(falling.count,1);assert.equal(falling.marks,0);
  assert(falling.position[2]<drop.position[2]);
  const landed=await step(.35,'impact');
  assert(landed.accents>=4&&landed.radius>9,'missing piano strike or impact effect');
  assert.equal(landed.count,0);assert.equal(landed.marks,1);
  const reprise=await step(.6,'echo');
  assert.equal(reprise.marks,3);
  await press('3','plane');
  await p.waitForFunction(()=>mode==='plane');
  assert.equal((await step(.1)).mode,'plane');
  assert(!await p.isVisible('#pianoDrop'));
  for(const type of ['nuke','piano']){
   await press('q','payload');assert.equal((await step(.1)).airMode,type)
  }
  assert.match(await p.innerText('#payload'),/钢琴/);
  assert.equal(await p.innerText('#payload .price'),wallet.cost.toLocaleString('en-US'));
  const release=()=>touch?p.tap('#fire'):p.mouse.click(viewport.width/2,viewport.height/2);
  const launchBalance=await p.evaluate(()=>wallet.balance);
  await release();
  const flight=await step(.5,'air');
  assert.equal(flight.balance,launchBalance-wallet.cost);
  assert.notEqual(flight.id,drop.id);
  assert.equal(flight.count,1);assert.equal(flight.marks,3);
  assert.equal(flight.airMode,'piano');
  await press('q','payload');
  assert.equal(await p.evaluate(()=>airMode),'atom');
  await press('q','payload');
  const switched=await step(.2);
  assert.equal(switched.airMode,'missile');assert.equal(switched.count,1);
  assert(switched.position[2]<flight.position[2]);
  // Catch the first beat even if a roof shortens the flight.
  let hit=switched;
  for(let i=0;i<12&&hit.count;i++)hit=await step(.067);
  hit=await step(.13,'landed');
  assert.equal(hit.count,0);assert.equal(hit.marks,4);
  assert(hit.accents&&hit.follow>0);
  const tail=await step(.8,'air-echo');
  assert.equal(tail.marks,6);
  // Restart while a new drop is still aloft. It must not land after reset.
  await press('q','payload');await step(.05);
  await press('q','payload');await step(.05);
  await release();assert.equal((await step(.1)).count,1);
  await press('r','restart');
  if(touch&&await p.isVisible('#confirmAction'))await p.tap('#confirmAction');
  const reset=await step(2,'reset');
  assert.equal(reset.balance,tail.balance-wallet.cost);
  assert.equal(reset.count,0);assert.equal(reset.marks,0);
  assert.equal(reset.accents,0);assert.equal(reset.follow,0);
  console.log(name,'street, airplane, payload change and restart passed')
 }finally{
  fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify(record,null,2));
  await p.close()
 }
}
(async()=>{
 console.log(path.basename(out));
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
 try{await journey(browser,false);await journey(browser,true)}finally{await browser.close()}
})().catch(e=>{console.error(e.stack.slice(0,700));process.exitCode=1});
