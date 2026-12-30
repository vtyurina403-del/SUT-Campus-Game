'use strict';
// Drive actual keyboard input, advancing the clock manually to sample each beat.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url');
const enter=require('./enter-game.js');
const root=path.resolve(__dirname,'..');
const url=pathToFileURL(path.resolve(root,process.env.TEST_HTML||'又见沈工大.html')).href;
fs.mkdirSync(path.join(root,'checks'),{recursive:true});
const dir=fs.mkdtempSync(path.join(root,'checks','piano-encore-'));
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
 const p=await browser.newPage({offline:true,viewport:{width:1280,height:720}});
 const log=[],errors=[];
 p.on('pageerror',e=>errors.push(e.message.slice(0,200)));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-200))});
 try{
  console.log(dir);
  await p.addInitScript(()=>{if(!localStorage.getItem('sut.wallet.v1'))localStorage.setItem('sut.wallet.v1',JSON.stringify({version:1,balance:30000,piano:true}))});
  await p.goto(url);await enter(p);
  await p.evaluate(()=>renderer.setAnimationLoop(null));
  await p.mouse.click(640,360);
  await p.waitForFunction(()=>locked||relativeFallback);
  await p.mouse.move(990,470);
  async function step(frames,name){
   const state=await p.evaluate(frames=>{
    for(let i=0;i<frames;i++){
     now+=1/30;elapsed.value=now;
     for(let j=0;j<3;j++)drive(1/90);
     tickActions(1/30)
    }
    renderGame(1/30);paintUI();
    const parts=scene.children.filter(m=>m.userData.pianoPart);
    const gaps=parts.map(m=>{
     const pos=m.geometry.attributes.position,point=new V();
     let gap=Infinity;
     for(let n=0;n<pos.count;n++){
      point.fromBufferAttribute(pos,n).applyMatrix4(m.matrixWorld);
      gap=Math.min(gap,point.z-height(point.x,point.y))
     }
     return [m.name,gap]
    });
    return {balance:wallet.balance,cost:wallet.cost,marks:marks.slice(),gaps,physics:rigid.stats(),
     instrument:airborne[0]?.mesh.userData.pianoId,accents:scene.children.filter(m=>m.visible&&m.name.startsWith('Piano / ')).length}
   },frames);
   assert.deepEqual(errors,[]);log.push({name,...state});
   if(name)await p.screenshot({path:path.join(dir,name+'.jpg'),quality:90});
   return state
  }
  await step(3);
  const ids=new Set();
  for(let i=0;i<4;i++){
   if(i)await p.keyboard.press('r');
   const before=await step(2);
   await p.keyboard.press('7');
   const drop=await step(34,'drop-'+i);
   assert.equal(drop.balance,before.balance-before.cost);
   assert(drop.instrument);ids.add(drop.instrument);
   const main=await step(10,'strike-'+i);
   assert.equal(main.marks.length,1);
   assert.equal(main.marks[0].radius,16);
   const one=await step(13),two=await step(11,'echo-'+i);
   assert.equal(one.marks.length,2);
   assert.equal(two.marks.length,3);
   assert(two.balance>=main.balance,'echo charged a second fee');
   for(const m of two.marks.slice(1)){
    assert.equal(m.radius,9.8);
    const dx=m.x-main.marks[0].x,dy=m.y-main.marks[0].y;
    assert(Math.abs(Math.hypot(dx,dy)-12.5)<.1,'incorrect echo location')
   }
   const settled=await step(250,'settled-'+i);
   assert(settled.gaps.length>=4);
   for(const [name,gap] of settled.gaps){
    assert(!name.startsWith('琴键'));
    assert(Math.abs(gap)<.03,name+' floor gap '+gap)
   }
   assert.equal(settled.accents,0);
   assert.equal(settled.marks.length,3)
  }
  assert.equal(ids.size,4);
  await p.keyboard.press('r');await p.keyboard.press('7');
  assert.equal((await step(43)).marks.length,1);
  await p.keyboard.press('r');
  const end=await step(30);
  assert.equal(end.gaps.length,0);assert.equal(end.marks.length,0,'restore must cancel echoes');
  console.log('Single fee, three beats, interrupted reset and settled case contact passed',Array.from(ids))
 }finally{
  fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify({log,errors},null,2));
  await browser.close()
 }
})().catch(e=>{console.error(e.stack.slice(0,550));process.exitCode=1});
