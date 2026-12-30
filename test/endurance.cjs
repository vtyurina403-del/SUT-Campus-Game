'use strict';
// One magazine at close range. Check that updating the same terrain many
// times doesn't upload the entire campus every frame or leave stale objects.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url'),enterGame=require('./enter-game.js');
const file=path.resolve(__dirname,'..',process.env.TEST_HTML||'又见沈工大.html');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
 try{
  const page=await browser.newPage({viewport:{width:1100,height:620},offline:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message.slice(0,200)));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-200))});
  await page.goto(pathToFileURL(file).href);await enterGame(page);
  await page.evaluate(()=>renderer.setAnimationLoop(null));
  await page.mouse.click(550,310);await page.waitForFunction(()=>locked||relativeFallback);
  await page.evaluate(()=>{warp(675.66,-474.3);yaw=-2.581});
  await page.keyboard.press('6');
  await page.evaluate(()=>{
   pitch=-.21;renderGame(.1);paintUI();
   const gl=renderer.getContext(),upload=gl.texSubImage2D.bind(gl);
   window.audit={bytes:0,full:0};
   gl.texSubImage2D=(...args)=>{
    if(args[4]===256&&args[5]>=256&&args[7]===gl.FLOAT)audit.full++;
    if(args[7]===gl.FLOAT)audit.bytes+=args[4]*args[5]*16;
    return upload(...args)
   };
   window.step=(frames,sweep=false)=>{
    for(let i=0;i<frames;i++){
     if(sweep){yaw=-2.581+.64*sin(.049*i);pitch=-.19+.14*sin(.122*i)}
     now+=1/30;elapsed.value=now;
     for(let j=0;j<3;j++)drive(1/90);
     tickActions(1/30);
     if(sweep||i===frames-1){renderGame(1/30);paintUI()}
    }
    return {ammo:battery.remaining,hits:marks.length,flying:battery.activeShots,physics:rigid.stats(),
     cores:scene.children.filter(o=>o.userData.core).length,damage:fallen.some(Boolean),...audit}
   }
  });
  await page.mouse.down();
  const spent=await page.evaluate(()=>step(306,true));
  await page.mouse.up();
  const settled=await page.evaluate(()=>step(255));
  await page.keyboard.press('r');
  const reset=await page.evaluate(()=>step(12));
  console.log({spent,settled,reset});
  assert.equal(spent.ammo,0);assert.equal(settled.ammo,100);assert.equal(settled.flying,0);
  assert(settled.hits>=85&&settled.hits<=100&&settled.damage);
  assert(settled.bytes>0&&settled.full<5,'unexpected full RGBA32F texture uploads');
  assert(!reset.damage&&!reset.physics.active&&!reset.physics.settled&&!reset.physics.ground);
  assert.equal(reset.hits+reset.cores+reset.flying,0);assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e.stack.slice(0,600));process.exitCode=1});
