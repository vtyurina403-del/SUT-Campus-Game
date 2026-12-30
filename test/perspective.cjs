'use strict';
const enterGame=require('./enter-game.js');
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const url=pathToFileURL(path.resolve(process.env.TEST_HTML||path.join(__dirname,'../又见沈工大.html'))).href;
const out=path.join(__dirname,'../checks/perspective');
const modes={rpg:'1',c4:'2',tank:'4',ifv:'5',salvo:'6',plane:'3'};
async function exercise(browser,mobile){
 const device=mobile?'touch':'desktop',errors=[];
 const p=await browser.newPage({offline:true,hasTouch:mobile,isMobile:mobile,
  viewport:mobile?{width:750,height:364}:{width:1280,height:720}});
 p.on('pageerror',e=>errors.push(e.message.slice(0,200)));
 try{
  await p.goto(url);await enterGame(p,60000);
  await p.evaluate(()=>{renderer.setAnimationLoop(null);window.present=()=>{renderGame(.03);paintUI()};present()});
  assert.equal(await p.evaluate(()=>firstPerson),false);
  const button=p.locator('#perspective');
  const toggle=()=>mobile?button.tap():p.keyboard.press('x');
  for(const [kind,key] of Object.entries(modes)){
   if(mobile)await p.tap('#'+kind);else await p.keyboard.press(key);
   await p.evaluate(()=>present());
   for(const first of [true,false]){
    await toggle();
    const state=await p.evaluate(()=>{
     const pivot=inAir()?jet:onWheels()?armor.active.pos:player;
     const actor=inAir()?plane.root:onWheels()?armor.active.root:hero.root;
     const hands=scene.getObjectByName('第一人称');
     const ray=camera.getWorldDirection(new V());
     return {mode,firstPerson,actor:actor.visible,viewmodel:!!hands?.visible&&hands.children.length===1,
      distance:camera.position.distanceTo(pivot),aligned:inAir()||ray.dot(F(yaw,pitch))>.99999}
    });
    assert.deepEqual(errors,[]);
    assert.equal(state.mode,kind);
    assert.equal(state.firstPerson,first);
    assert.equal(state.actor,!first);
    assert.equal(state.viewmodel,first);
    assert.equal(state.aligned,true);
    assert.equal(state.distance<3,first);
    assert.equal(await button.getAttribute('aria-pressed'),String(first));
    await p.screenshot({path:path.join(out,[device,kind,first?'first':'third'].join('-')+'.jpg'),quality:87});
   }
  }
  assert.deepEqual(errors,[]);
  console.log(device,'OK',Object.keys(modes).join(', '));
 }finally{await p.close()}
}
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const b=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,args:['--enable-unsafe-swiftshader','--mute-audio']});
 try{for(const mobile of [true,false])await exercise(b,mobile)}
 finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
