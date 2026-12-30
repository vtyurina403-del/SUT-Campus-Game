'use strict';
const enterGame=require('./enter-game.js');
// End-to-end pacing with a live game loop, without forced GPU readbacks.
const {chromium}=require('playwright'),path=require('node:path'),fs=require('node:fs');
const {pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,args:['--mute-audio']});
 const p=await b.newPage({offline:true,viewport:{width:1920,height:1080}});
 const errors=[];
 fs.mkdirSync(path.resolve(__dirname,'../checks/perf-flight'),{recursive:true});
 p.on('pageerror',e=>errors.push(e.message));
 try{
  await p.goto(pathToFileURL(path.resolve(process.env.TEST_HTML||path.join(__dirname,'../又见沈工大.html'))).href);
  await enterGame(p,50000);
  await p.waitForTimeout(1350);
  await p.evaluate(()=>{
   // The second payload change uses the piano. Use an unlocked local
   // profile for the benchmark. earn-unlocks covers the locked prompt.
   localStorage.setItem('sut.wallet.v1',JSON.stringify({version:1,piano:true,balance:30000}));
   wallet.refresh();
   window.route=[];
   let last=performance.now();
   function sample(){
    const t=performance.now();
    if(inAir())route.push([+(t-last).toFixed(2),Math.round(jet.x),Math.round(jet.y),marks.length]);
    last=t;requestAnimationFrame(sample)
   }
   requestAnimationFrame(sample)
  });
  await p.keyboard.press('Digit3');
  await p.keyboard.down('w');
  await p.waitForTimeout(4500);
  await p.keyboard.down('a');await p.waitForTimeout(1750);await p.keyboard.up('a');
  for(let i=0;i<12;i++){
   if(i===5||i===7)await p.keyboard.press('q');
   await p.evaluate(()=>action());
   await p.waitForTimeout(540)
  }
  await p.keyboard.up('w');await p.keyboard.down('d');await p.waitForTimeout(3200);await p.keyboard.up('d');
  await p.waitForTimeout(4200);
  assert(await p.evaluate(()=>inAir()&&!paused&&!ui.sheet.open&&airMode==='piano'&&nextAir.piano>0));
  const frames=await p.evaluate(()=>route);
  const ms=frames.map(f=>f[0]).sort((a,b)=>a-b);
  const report={frames:frames.length,averageFps:+(1000*ms.length/ms.reduce((a,b)=>a+b,0)).toFixed(1),first:frames[0],last:frames.at(-1),p50:ms[Math.floor(ms.length*.5)],p95:ms[Math.floor(ms.length*.95)],p99:ms[Math.floor(ms.length*.99)],above50:ms.filter(t=>t>50).length,worst:ms.at(-1),errors};
  console.log(JSON.stringify(report));
  fs.writeFileSync(path.resolve(__dirname,'../checks/perf-flight/realtime.json'),JSON.stringify({report,frames}));
  assert.ok(frames.length&&frames.at(-1)[3]>1);assert.deepEqual(errors,[]);
  await p.keyboard.press('f');assert.equal(await p.evaluate(()=>onFoot()),true);
 }finally{await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,850));process.exitCode=1});
