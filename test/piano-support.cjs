'use strict';
// Long split piano frames can straddle crater rims. Their box corners may
// all clear the terrain even with a resting contact along the middle.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const enter=require('./enter-game.js');
const url=require('node:url').pathToFileURL(path.resolve(process.env.TEST_HTML||'又见沈工大.html')).href;
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
 try{
  const p=await b.newPage({offline:true,viewport:{width:1280,height:720}});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{
   const original=Math.random;
   Math.random=()=>window.fragmentSeed==null?original():
    ((window.fragmentSeed=(Math.imul(1664525,window.fragmentSeed)+1013904223)>>>0)/4294967296)
  });
  await p.goto(url);await enter(p);
  const result=await p.evaluate(()=>{
   renderer.setAnimationLoop(null);
   const point=new V(646.0335058818698,-452.72591684869514,0);point.z=height(point.x,point.y);
   const echoes=[new V(647.798879829071,-465.10062714132596,0),new V(644.2681319346686,-440.3512065560643,0)];
   blast(point,'piano');
   for(const q of echoes){q.z=height(q.x,q.y);blast(q,'encore')}
   const results=[];
   for(const seed of [16,44,51,85,115]){
    rigid.clear();
    const piano=GrandPiano.create('stage');piano.scale.setScalar(1.52);
    piano.position.copy(point);piano.position.z+=1.52*2.436;piano.rotation.z=1.8;
    const parts=GrandPiano.breakApart(piano);
    window.fragmentSeed=seed;
    for(const m of parts)rigid.fragment(m,point,Z,2.75);
    window.fragmentSeed=null;
    for(let i=0;i<278;i++)rigid.update(1/30);
    const gaps=parts.map(m=>{
     m.updateMatrixWorld(true);
     const pos=m.geometry.attributes.position,v=new V();
     let gap=Infinity;
     for(let i=0;i<pos.count;i++){
      v.fromBufferAttribute(pos,i).applyMatrix4(m.matrixWorld);
      gap=min(gap,v.z-height(v.x,v.y))
     }
     return abs(gap)
    });
    results.push([seed,rigid.stats().active,max(...gaps)])
   }
   return results
  });
  console.log(result);
  assert.deepEqual(errors,[]);
  for(const [seed,active,gap] of result){
   assert.equal(active,0,'unsettled parts at seed '+seed);
   assert(gap<.03,'suspended at seed '+seed+' gap '+gap)
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,640));process.exitCode=1});
