'use strict';
// Deterministic checks for desktop adaptation and static visibility. Actual
// frame intervals are sampled separately in pc-perf.cjs with a live renderer.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),path=require('node:path');
const enter=require('./enter-game.js');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
 try{
  const p=await b.newPage({offline:true,viewport:{width:2560,height:1440}});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(pathToFileURL(path.resolve(process.env.TEST_HTML||'又见沈工大.html')).href);
  await enter(p);
  const result=await p.evaluate(()=>{
   renderer.setAnimationLoop(null);
   const start=canvas.width;
   let mismatches=0;
   for(const high of [false,true])for(const q of [fullQuality,.85]){
    quality=q;
    for(let j=0;j<40;j++){
     const x=(233.4*j)%1500-140,y=100-(317.5*j)%1430;
     cull({x,y},high);
     for(const tile of drawTiles){
      const {center,radius}=tile.geometry.boundingSphere,u=tile.userData;
      const range=high?u.high:q<=.9?Math.min(u.limit,490+radius):u.limit;
      if(tile.visible!==((center.x-x)**2+(center.y-y)**2<range**2))mismatches++
     }
    }
   }
   quality=fullQuality;
   // Only replace the expensive rendering part while playing back simulated
   // frame timestamps. No wall-clock assumptions about CI hardware.
   const orig=renderGame;
   renderGame=()=>{};
   let ms=100;last=frames=sampleTime=0;
   function play(n,dt){for(let i=0;i<n;i++)loop(ms+=dt);return canvas.width}
   const steady=play(120,16),slower=play(120,25),low=play(100,32);
   setPause(true);play(100,100);setPause(false);
   const afterPause=play(50,16),up=play(650,16);
   ui.graphics.click();const smooth=canvas.width,smoothLow=play(120,30);
   renderGame=orig;renderGame(0);
   return {tiles:drawTiles.length,mismatches,start,steady,slower,low,afterPause,up,smooth,smoothLow}
  });
  console.log(result);
  assert.equal(result.mismatches,0);assert.equal(result.steady,result.start);
  assert(result.low<result.start&&result.slower<result.start);
  assert.equal(result.afterPause,result.low);assert(result.up>result.low);
  assert(result.smoothLow<result.smooth&&result.smooth<result.start);
  assert.deepEqual(errors,[])
 }finally{await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,800));process.exitCode=1});
