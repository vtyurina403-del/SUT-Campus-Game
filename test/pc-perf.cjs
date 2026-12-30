'use strict';
const enterGame=require('./enter-game.js');
// Measure a live, fully rendered desktop route. No GPU readback in the timed sections.
const {chromium}=require('playwright'),path=require('node:path'),fs=require('node:fs');
const {pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const html=path.resolve(process.argv[2]||path.join(__dirname,'../又见沈工大.html'));
const out=path.resolve(process.argv[3]||path.join(__dirname,'../checks/perf2/desktop'));
// Timings are [p50,p95,max] in ms. "submit" measures the renderer call on
// the main thread, not elapsed GPU time. Frame intervals include pacing.
const trials=Number(process.argv[4]||1);
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const b=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,args:['--mute-audio']});
 try{
  for(let i=0;i<trials;i++){
   const p=await b.newPage({offline:true,viewport:{width:1920,height:1080}});
   const errors=[],report={errors,version:b.version()};
   p.on('pageerror',e=>errors.push(e.message));
   await p.goto(pathToFileURL(html).href);
   await enterGame(p,50000);
   report.device=await p.evaluate(()=>{
    const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const acc={drive:0,tick:0,render:0,paint:0,submit:0},before=renderer.render.bind(renderer);
    function timed(name,f){return function(...args){const t=performance.now();const value=f(...args);acc[name]+=performance.now()-t;return value}}
    renderer.render=timed('submit',before);
    drive=timed('drive',drive);tickActions=timed('tick',tickActions);
    renderGame=timed('render',renderGame);paintUI=timed('paint',paintUI);
    renderer.info.autoReset=false;
    window.measure=(duration)=>new Promise(resolve=>{
     let first,last;const rows=[];
     function read(){
      const t=performance.now(),{calls,triangles}=renderer.info.render;
      if(first)rows.push({ms:t-last,...acc,triangles,calls,shadow:renderer.shadowMap.autoUpdate,marks:marks.length});
      else first=t;
      last=t;for(const k in acc)acc[k]=0;renderer.info.reset();
      if(t-first<duration)requestAnimationFrame(read);
      else resolve({rows,width:canvas.width,height:canvas.height,mode,hits:marks.length})
     }
     requestAnimationFrame(read)
    });
    return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)
   });
   const measure=async(name,duration)=>{
    const data=await p.evaluate(t=>measure(t),duration);
    const summary={run:i,scene:name,hits:data.hits,width:data.width};
    for(const col of ['ms','drive','tick','paint','render','submit','calls','triangles']){
     const values=data.rows.map(r=>r[col]).sort((a,b)=>a-b),n=values.length;
     const mean=values.reduce((a,b)=>a+b,0)/n;
     if(col==='ms'){
      summary.fps=+(1000/mean).toFixed(1);
      summary.long33=values.filter(t=>t>33.34).length;
      summary.long50=values.filter(t=>t>50).length;
      summary.p99=+values[Math.floor(n*.99)].toFixed(2);
     }
     summary[col]=[values[Math.floor(n*.5)],values[Math.floor(n*.95)],values[n-1]].map(x=>+x.toFixed(2))
    }
    report[name]={summary,...data};console.log(JSON.stringify(summary));
    if(i===0)await p.screenshot({path:path.join(out,name+'.jpg'),quality:88})
   };
   console.log(report.device);
   await p.waitForTimeout(1200);
   await p.keyboard.down('w');await measure('walk',2700);await p.keyboard.up('w');
   await p.mouse.click(640,360);await p.waitForFunction(()=>locked||relativeFallback);
   await p.evaluate(()=>{warp(698,-378);yaw=-.34});
   await p.keyboard.press('6');
   await p.evaluate(()=>{pitch=.075});
   await p.waitForTimeout(450);await p.mouse.down();
   await measure('burst',4500);await p.mouse.up();
   await p.keyboard.press('3');
   await p.waitForTimeout(250);await p.keyboard.down('w');await measure('flight',3200);await p.keyboard.up('w');
   await p.keyboard.press('1'); await p.evaluate(()=>warp(698,-378));
   await p.waitForTimeout(350);
   await p.keyboard.down('ArrowRight');await measure('turn',3000);await p.keyboard.up('ArrowRight');
   await p.keyboard.press('4');await p.waitForTimeout(350);await p.keyboard.down('w');await p.keyboard.down('d');
   await measure('drive',3000);await p.keyboard.up('d');await p.keyboard.up('w');
   // After timing, compare short per-frame sweeps, including exposed walls,
   // against the original full triangle test. Keep this out of FPS samples.
   if(i===0)report.probes=await p.evaluate(()=>{
    renderer.setAnimationLoop(null);
    const rays=[];
    for(let k=0;k<40;k++){
     const x=-120+(k*137.17)%1460,y=80-(k*319.31)%1440;
     rays.push([new V(x,y,5),new V(0,0,-1),16]);
     rays.push([new V(x,y,2),new V(sin(k),cos(k),.025).normalize(),4]);
    }
    const caps=scene.children.filter(o=>o.userData.core);
    for(const m of caps){
     const d=new V(.2,-.79,.45).normalize();
     rays.push([m.geometry.boundingSphere.center.clone().addScaledVector(d,7),d.negate(),14]);
    }
    const run=()=>rays.map(ray=>{
     const h=pick(...ray);return h?[h.object?.id,h.faceIndex,h.distance]:null
    });
    const fast=run();
    for(const mesh of worldMeshes.concat(caps))mesh.raycast=T.Mesh.prototype.raycast;
    if(typeof pickTiles!=='undefined')pickTiles.clear();
    const full=run();
    return {count:rays.length,mismatches:full.filter((v,j)=>JSON.stringify(v)!==JSON.stringify(fast[j])).length}
   });
   await p.close();
   if(i===0){console.log('Probes',report.probes);assert.equal(report.probes.mismatches,0)}
   fs.writeFileSync(path.join(out,i+'.json'),JSON.stringify(report));
   assert.ok(report.burst.hits>0&&report.flight.mode==='plane');assert.deepEqual(errors,[])
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,850));process.exitCode=1});
