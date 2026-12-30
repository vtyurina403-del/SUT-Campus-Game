'use strict';
const enterGame=require('./enter-game.js');
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const root=path.join(__dirname,'..'),dir=path.join(root,'checks','shelter');
fs.mkdirSync(dir,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
 const p=await browser.newPage({viewport:{width:1280,height:720},offline:true});
 const errors=[],report={errors};
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,350))});
 try{
  await p.goto(require('node:url').pathToFileURL(path.join(root,'又见沈工大.html')).href);
  await enterGame(p,45000);
  const snap=async name=>p.screenshot({path:path.join(dir,name+'.jpg'),quality:90});
  const step=t=>p.evaluate(t=>window.run(t),t);
  const key=k=>p.keyboard.press(k);
  const move=async(k,t)=>{await p.keyboard.down(k);await step(t);await p.keyboard.up(k);return step(.4)};
  report.racks=await p.evaluate(()=>{
   renderer.setAnimationLoop(null);setPilot('ace');
   const ang=2.15*PI/180,c=cos(ang),s=sin(ang);
   const center=(x,y,u,v)=>[x+c*u-s*v,-y+c*v+s*u];
   const racks=[];
   for(const [x,y,t] of [[133,509.5,1],[126.9,594.7,1],[130,678.4,1],[211,849.4,1],[310,844.8,-1],[660,1011,1],[664,1103,1],[765,1007,-1],[769,1098,-1],[858,1094,-1],[1027,1088,-1]])
    for(const v of [-4.8,.42])racks.push(center(x,y,-5*t+1,v));
   for(const u of [10.2,16.3,22.4,28.5])racks.push(center(233,569.6,u,-11.93));
   for(const u of [12,18.3,24.6,30.9])racks.push(center(255.5,609.3,u,-10.43));
   for(const v of [14,19.5,25])racks.push(center(940,1112.15,14.8,v));
   window.localPoint=(u,v)=>center(660,1011,-5+u,.42+v);
   window.spawnAt=(u,v)=>{const a=localPoint(u,v);warp(...a);yaw=PI-ang;pitch=-.23;toastUntil=0;run(.15)};
   window.rate=30;
   window.run=(t=0)=>{
    for(;t>.000001;){const h=min(t,1/rate),n=Math.ceil(h*90);
     now+=h;elapsed.value=now;
     for(let i=0;i<n;i++)drive(h/n);
     tickActions(h);t-=h;
     if(t>.000001)groundCamera(h);else renderGame(h)
    }
    paintUI();
    const {x,y,z}=player,r=shelter.surface(x,y);
    return {xyz:[x,y,z],grounded,z,vz:velocity.z,roof:r?.top,bottom:r?.bottom,ground:height(x,y),cam:camera.position.z,visible:hero.root.visible}
   };
   return racks.map(([x,y])=>{
    const h=pick(new V(x,y,5),new V(0,0,-1),8),r=shelter.surface(x,y);
    return {x,y,roof:r?.top,hit:h?.point.z,headroom:r?.bottom-height(x,y)}
   });
  });
  assert.equal(report.racks.length,33);
  for(const r of report.racks)assert(Math.abs(r.roof-r.hit)<.001&&r.headroom>2.56,JSON.stringify(r));
  await p.evaluate(()=>spawnAt(2.22,5.35));await snap('approach');
  report.below=await move('w',.79);console.log('below',report.below);await snap('below');
  await p.evaluate(()=>{switchTime();run(.1)});await snap('below-night');await p.evaluate(()=>{switchTime();run(.1)});
  assert(report.below.roof&&report.below.z<report.below.bottom&&report.below.visible);
  await key('Space');report.bump=await step(.132);console.log('bump',report.bump);await snap('ceiling');
  assert(report.bump.z+2.32<=report.bump.bottom+.001);
  const stand=await step(.95);assert(stand.grounded&&Math.abs(stand.ground-stand.z)<.001);
  await p.evaluate(()=>spawnAt(0,5.35));
  report.pillar=await move('w',.89);console.log('pillar',report.pillar);await snap('pillar');
  assert(report.pillar.xyz[1]>report.below.xyz[1]+1.85);
  await p.evaluate(()=>spawnAt(2.22,5.35));
  await p.keyboard.down('w');await key('Space');report.air=await step(.59);console.log('air',report.air);await snap('air');
  await step(.18);await p.keyboard.up('w');report.landed=await step(.46);console.log('landed',report.landed);await snap('landed');
  assert(!report.air.grounded&&report.landed.grounded&&report.landed.z===report.landed.roof);
  await key('r');report.reset=await step(.1);assert.equal(report.reset.z,report.landed.z);
  report.stepOff=await move('s',.67);console.log('stepOff',report.stepOff);
  await step(.45);assert.equal(report.stepOff.ground,report.stepOff.z);
  await p.evaluate(()=>spawnAt(2.22,5.35));await p.keyboard.down('w');await key('Space');await step(.77);await p.keyboard.up('w');await step(.4);
  await key('2');await step(.3);await p.mouse.click(560,335);await p.waitForTimeout(160);
  await p.mouse.down();await step(1.05);await p.mouse.up();
  report.charge=await p.evaluate(()=>charges.at(-1)?.mesh.position.z);
  console.log('charge',report.charge);assert(report.charge>1.8);
  await key('e');await key('e');await step(3.55);report.broken=await step(.4);
  console.log('broken',report.broken);await snap('broken');
  assert(!report.broken.roof&&report.broken.z===report.broken.ground);
  await key('r');report.restored=await step(.5);assert(report.restored.roof&&report.restored.z<report.restored.bottom);
  await snap('restored');await key('1');
  report.byRate=[];
  for(const rate of [30,60,144]){
   await p.evaluate(rate=>{window.rate=rate;spawnAt(2.22,5.35)},rate);
   await p.keyboard.down('w');await key('Space');await step(.77);await p.keyboard.up('w');
   const q=await step(.45);assert(q.grounded&&q.z===q.roof);report.byRate.push([rate,...q.xyz])
  }
  console.log('Landings',report.byRate);
  await p.evaluate(()=>{warp(655,-454);run(.1)});
  await key('Space');report.normal=await step(.44);assert(!report.normal.grounded&&report.normal.z-report.normal.ground<1.9);
  assert.deepEqual(errors,[]);console.log('Bicycle rack checks passed')
 }finally{fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2));await browser.close()}
})().catch(e=>{console.error(e.stack.slice(0,850));process.exitCode=1});