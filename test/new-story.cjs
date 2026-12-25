'use strict';
// Pass a different packed HTML and output directory to smoke-test a private build.
const {chromium}=require('playwright');
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const url=pathToFileURL(path.resolve(process.argv[2]||path.join(__dirname,'../爆米猫·校园大爆破.html'))).href;
const out=path.resolve(process.argv[3]||path.join(__dirname,'../checks/new-story'));
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,
  args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling','--mute-audio']});
 const page=await browser.newPage({offline:true,viewport:{width:1280,height:720}});
 const errors=[],report=[];
 page.on('pageerror',e=>errors.push(e.message.slice(0,200)));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))});
 const key=k=>page.keyboard.press(k),down=k=>page.keyboard.down(k),up=k=>page.keyboard.up(k);
 const state=()=>page.evaluate(()=>({
  level:quest.stage,mode,time:+now.toFixed(2),order:ui.order.textContent,pos:(armor.active?.pos||player).toArray(),
  goal:quest.target?.toArray(),yaw,paused,air:inAir()?jet.toArray():null,last:marks.at(-1),
  data:JSON.parse(localStorage.getItem('burst.time.v1'))
 }));
 const tick=seconds=>page.evaluate(seconds=>window.storyStep(seconds),seconds);
 async function setup(){
  await page.goto(url);await page.waitForSelector('#hud',{timeout:60000});
  // Real key and pointer events, deterministic physics time. Render once per
  // sampling interval rather than tying the race to capture performance.
  await page.evaluate(()=>{
   renderer.setAnimationLoop(null);
   window.storyStep=seconds=>{
    if(paused)return;
    for(let i=0;i<Math.ceil(seconds*30);i++){
     now+=1/30;elapsed.value=now;
     for(let j=0;j<3;j++)drive(1/90);
     tickActions(1/30);quest.update()
    }
    renderGame(1/30);paintUI()
   }
  });
  await page.mouse.click(640,360);await page.waitForFunction(()=>locked||relativeFallback);
  await tick(.1)
 }
 async function snap(label,expected){
  const s=await state();report.push({label,...s});
  console.log(label,s.level,s.order);
  const data=await page.evaluate(()=>{renderGame(0);return canvas.toDataURL('image/jpeg',.92).split(',')[1]});
  fs.writeFileSync(path.join(out,label+'.jpg'),Buffer.from(data,'base64'));
  assert.equal(s.level,expected,label)
 }
 async function aim(){await key('g');await tick(.066)}
 async function shoot(){await page.mouse.down();await page.mouse.up()}
 async function hold(k,t){await down(k);await tick(t);await up(k)}
 try{
  await setup();await snap('01-courier',0);
  await key('f');await tick(1);await aim();await snap('02-seal',1);
  await shoot();await tick(1.5);await snap('03-route',2);
  await aim();await key('4');await tick(.2);
  await down('w');await tick(2.3);await snap('03-driving',2);
  await tick(3.6);await up('w');await tick(1.5);await snap('04-pursuit',3);
  await key('5');await aim();await shoot();await tick(.45);
  const saved=await state();assert.equal(saved.data.hits,1);
  for(let i=0;i<8&&(await state()).level===3;i++){
   await aim();await shoot();await tick(.45)
  }
  await tick(1.1);await key('2');await tick(.2);await aim();await snap('05-box',4);
  const range=await page.evaluate(()=>player.distanceTo(quest.target));
  if(range>5)await hold('w',(range-4)/6.7);
  await tick(.4);await page.mouse.down();await tick(2.8);await page.mouse.up();
  assert.equal(await page.evaluate(()=>charges.length),1,'C4');
  await key('e');await key('e');await tick(4);await snap('06-lake',5);
  const lakeProgress=(await state()).data;
  // The bomber starts on the single-target payload. Select the heavy
  // bomb for the original one-drop, three-lantern ending.
  await key('3');await key('q');await aim();
  assert.equal(await page.evaluate(()=>airMode),'nuke');
  for(let i=0;i<50;i++){
   const diff=await page.evaluate(()=>Math.hypot(jet.x-quest.target.x,jet.y-quest.target.y)-lead());
   if(diff<2)break;
   await tick(Math.min(.5,diff/39))
  }
  await snap('06-drop',5);await shoot();await tick(3.5);await snap('07-finale',6);
  assert(await page.evaluate(()=>scene.getObjectByName('湖畔烟花').count>0));
  await tick(8);
  const done=await state();assert.equal(done.data.earned[7],6);
  assert.equal(await page.evaluate(()=>nightGlow.value),0);
  await page.reload();await page.waitForSelector('#hud',{timeout:60000});
  assert.equal((await state()).level,6);await key('r');
  const restored=await state();assert.deepEqual(restored.data.earned,done.data.earned);
  assert.equal(restored.level,0);
  // The pedestrian ending is independent of the aircraft. Resume its last
  // checkpoint and start from a clear spot on the lake crossing.
  await page.evaluate(data=>localStorage.setItem('burst.time.v1',JSON.stringify(data)),lakeProgress);
  await setup();
  await page.evaluate(()=>{
   const p=spanPoint(5,.57);
   player.set(p.x,p.y,height(p.x,p.y));camLift=player.z;
   if(!walkable(player.x,player.y,player.z))throw Error('lake observation point unavailable')
  });
  for(let i=0;i<3;i++){
   await aim();await shoot();await tick(1.15);
   if(i<2)assert.equal((await state()).data.hits,i+1)
  }
  await tick(.72);await snap('08-foot',6);
  assert.deepEqual(errors,[]);
  console.log('Story OK')
 }catch(error){
  console.error(error.message.slice(0,280),await state().catch(()=>null),errors.slice(0,3));
  process.exitCode=1
 }finally{
  fs.writeFileSync(path.join(out,'story.json'),JSON.stringify({report,errors},null,2));await browser.close()
 }
})().catch(e=>{console.error(e.message.slice(0,300));process.exitCode=1});
