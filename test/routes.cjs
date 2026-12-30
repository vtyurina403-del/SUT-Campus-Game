'use strict';
const enterGame=require('./enter-game.js');
// Run from the packed game with Playwright, e.g. node test/routes.cjs
const {chromium}=require('playwright');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const fs=require('node:fs'),assert=require('node:assert/strict');
const file=pathToFileURL(path.resolve(__dirname,'../爆米猫·校园大爆破.html')).href;
const out=path.resolve(__dirname,'../checks/routes');
const a=25.25*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
const library=lane=>[410.6+70*c-lane*s,-553.74+70*s+lane*c,-Math.PI/2-a];
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const results=[],errors=[];
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,
  args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling']});
 try{
  const page=await browser.newPage({offline:true,viewport:{width:1100,height:660}});
  page.on('pageerror',e=>errors.push(e.stack||e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  page.on('requestfailed',r=>errors.push(r.url().slice(0,100)));
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url().slice(0,100))});
  await page.goto(file);
  await enterGame(page,60000);
  const key=k=>page.keyboard.press(k),down=k=>page.keyboard.down(k),up=k=>page.keyboard.up(k);
  const until=(test,arg)=>page.waitForFunction(test,arg,{timeout:30000});
  const read=()=>page.evaluate(()=>{
   const v=armor.active,{x,y,z}=v.pos;
   return {mode,x,y,z,speed:v.speed,pitch:v.root.rotation.x,yaw:v.yaw,blocked:solidAt(x,y)}
  });
  async function shot(label){
   const state=await read();
   console.log(label,state.mode,[state.x,state.y,state.z,state.speed].map(v=>+v.toFixed(2)));
   results.push({label,...state});
   await page.screenshot({path:path.join(out,label+'.jpg'),quality:89});
   assert(!state.blocked,label+' entered a solid cell');
   return state
  }
  await page.mouse.click(550,330);
  await until(()=>locked||relativeFallback);
  async function start(kind,[x,y,heading]){
   await key('r');
   // Restoration keeps the active vehicle. Explicitly dismount before
   // setting the next on-foot pose for the summoning check.
   await key('1');
   await until(()=>onFoot()&&!paused);
   // Set only the on-foot starting pose. Vehicle summoning, driving, contact
   // resolution and recovery must all go through normal keyboard handlers.
   await page.evaluate(([x,y,heading])=>{
    player.set(x,y,height(x,y));yaw=heading;camLift=player.z
   },[x,y,heading]);
   await key(kind==='tank'?'4':'5');
   await until(id=>armor.active?.kind===id,kind);
   const state=await read();
   assert(distance(state,{x,y})<.3,kind+' could not start on the specified route');
   return state
  }
  for(const kind of ['tank','ifv']){
   for(const [side,lane] of [['left',-11],['middle',0],['right',11]]){
    const origin=await start(kind,library(lane));
    const label=kind+'-library-'+side;
    await down('w');
    await until(()=>armor.active.pos.z>1.6&&armor.active.root.rotation.x>.05);
    await shot(label+'-climb');
    await until(start=>{
     const p=armor.active.pos;
     return p.z>4.95&&Math.hypot(p.x-start.x,p.y-start.y)>30
    },origin);
    if(lane===-11)await until(()=>Math.abs(armor.active.speed)<.1);
    await up('w');
    const top=await shot(label+'-top');
    const travel=distance(origin,top);
    assert(travel>30&&travel<42&&Math.abs(top.z-5.02)<.15,label+' missed the upper landing');
    if(lane===-11){
     assert(travel>36&&travel<39.5,label+' did not stop at the facade');
     await down('s');
     await until(x=>armor.active.pos.x>x+2.7,top.x);
     await up('s');
     await until(()=>Math.abs(armor.active.speed)<.1);
     const back=await shot(kind+'-reverse');
     assert(distance(top,back)>3,'failed to reverse away from wall');
     await key('v');
     const free=await shot(kind+'-recover');
     assert(distance(back,free)>2&&distance(back,free)<7&&free.mode===kind&&Math.abs(free.speed)<.1,
      kind+' recovery did not move the vehicle onto nearby clear ground')
    }
   }
   // Drive along the south-bank track, then approach the bridge over the steps.
   const bank=await start(kind,[640,-781,-Math.PI/2-Math.atan(.0375)]);
   await down('w');await until(()=>armor.active.pos.x<600);await up('w');
   const end=await shot(kind+'-riverside');
   assert(distance(bank,end)>40&&Math.abs(end.z-bank.z)<.3,'unexpected riverbank barrier');
   await start(kind,[676.07,-791.65,-.09846]);
   await down('w');
   await until(()=>armor.active.pos.y>-786);
   await shot(kind+'-bridge-approach');
   await until(()=>armor.active.pos.z>2.5);
   await shot(kind+'-bridge-arch');
   await until(()=>armor.active.pos.y>-728);
   await up('w');
   const far=await shot(kind+'-bridge-exit');
   assert(Math.abs(far.x-669.8)<2&&Math.abs(far.z)<.8,kind+' missed north bank')
  }
  assert.deepEqual(errors,[]);
  console.log('Routes OK',results.length)
 }catch(e){
  const page=browser.contexts()[0]?.pages()[0];
  if(page&&!page.isClosed())await page.screenshot({path:path.join(out,'failure.jpg')});
  throw e
 }finally{
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({results,errors},null,2));
  await browser.close()
 }
})().catch(e=>{console.error(e,errors);process.exitCode=1});
