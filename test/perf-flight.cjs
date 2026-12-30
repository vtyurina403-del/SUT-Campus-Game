'use strict';
const enterGame=require('./enter-game.js');
// Each frame is completed with a one-pixel WebGL readback. This includes GPU
// work and synchronization. It is a regression check, not an FPS prediction.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const src=path.resolve(process.argv[2]||path.join(__dirname,'../爆米猫·校园大爆破.html'));
const out=path.resolve(process.argv[3]||path.join(__dirname,'../checks/perf-flight'));
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const b=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,args:['--enable-unsafe-swiftshader','--mute-audio']});
 const p=await b.newPage({offline:true,viewport:{width:1920,height:1080}});
 const report={errors:[],runs:[]};
 p.on('pageerror',e=>report.errors.push(e.message.slice(0,600)));
 p.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(-500))});
 try{
  const start=Date.now();
  await p.goto(pathToFileURL(src).href);await enterGame(p,50000);
  report.loadMs=Date.now()-start;
  report.system=await p.evaluate(()=>{
   renderer.setAnimationLoop(null);renderer.info.autoReset=false;
   const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
   const pixel=new Uint8Array(4);
   let time=0,aim=0;
   const target=targetBelow;
   targetBelow=()=>{const t=performance.now();target();aim+=performance.now()-t};
   const sync=()=>gl.readPixels(20,20,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
   window.fly=(mode,i,n)=>{
    const t=performance.now();aim=0;
    const dt=1/30;now+=dt;elapsed.value=now;
    for(let j=0;j<3;j++)drive(dt/3);
    if(mode==='blast'&&i===0){airMode='nuke';action()}
    if(mode==='blast'&&i===1){airMode='missile';airReady=0;action()}
    if(mode==='blast'&&i===2){now+=.89;elapsed.value=now}
    if(mode==='blast'&&i>2&&i%11===0)action();
    tickActions(dt);renderer.info.reset();
    const step=performance.now();renderGame(dt);paintUI();
    const submit=performance.now();sync();
    const end=performance.now(),info=renderer.info.render;
    const row={ms:end-t,aim,cpu:submit-t,physics:step-t,gpuWait:end-submit,calls:info.calls,triangles:info.triangles};
    if(i===n-1){
     row.world=[0,0,0,0];
     const f=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
     for(const m of worldMeshes)if(m.visible&&f.intersectsObject(m))row.world[m.userData.type]+=m.geometry.attributes.position.count/3;
     row.hits=marks.length;
     row.img=canvas.toDataURL('image/jpeg',.9).split(',')[1]
    }
    return row
   };
   window.positionFlight=(mode)=>{
    clearPlay();warp(667,-408);choose('plane');
    const high=mode==='high';heading=-2.22;jet.set(667,-408,high?211:128);planeLook=high?.178:0;
    const start=performance.now();renderGame(0);paintUI();sync();return performance.now()-start
   };
   const totals=[0,0,0,0];
   for(const m of worldMeshes)totals[m.userData.type]+=m.geometry.attributes.position.count/3;
   return {renderer:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),width:canvas.width,height:canvas.height,totals,tiles:worldMeshes.length}
  });
  console.log('system',report.system);
  const n=Number(process.env.FRAMES)||30,loops=Number(process.env.RUNS)||3;
  const stats=rows=>{
   const result={};for(const k of ['ms','aim','cpu','physics','gpuWait','calls','triangles']){
    const values=rows.map(r=>r[k]).sort((a,b)=>a-b);
    result[k]=[.5,.95].map(q=>+values[Math.ceil(values.length*q)-1].toFixed(2))
   }return result
  };
  for(let j=0;j<loops;j++)for(const mode of ['cruise','high','blast']){
   const firstMs=await p.evaluate(m=>positionFlight(m),mode);
   const rows=await p.evaluate(({mode,n})=>{
    const data=[];for(let i=-3;i<n;i++){const frame=fly(mode,i,n);if(i>=0)data.push(frame)}
    return data
   },{mode,n});
   const last=rows.at(-1);
   fs.writeFileSync(path.join(out,mode+'.jpg'),Buffer.from(last.img,'base64'));delete last.img;
   console.log(j,mode,stats(rows),last.world,last.hits);
   assert(last.hits>=(mode==='blast'?2:0));
   report.runs.push({mode,firstMs,rows});
  }
  report.summary={};
  for(const m of ['cruise','high','blast'])report.summary[m]=stats(report.runs.filter(r=>r.mode===m).flatMap(r=>r.rows));
  console.log(report.summary);
  // The broad phase may only skip impossible hits, never alter a face ID,
  // a distance, or an existing crater/bridge opening.
  report.probes=await p.evaluate(()=>{
   const rays=[];
   for(let i=0;i<32;i++){
    const x=110+(i*137.17)%904,y=-147-(i*319.31)%977;
    const p=new V(x,y,128),q=new V(0,0,-1);
    rays.push([p,q,170],[p.clone().setZ(3),new V(sin(i),cos(i),.05).normalize(),190]);
   }
   for(const m of marks)rays.push([new V(m.x,m.y,128),new V(0,0,-1),175]);
   function sample(){return rays.map(args=>{
    const h=pick(...args);return h?[h.object.id,h.faceIndex,h.distance]:null
   })}
   const accelerated=sample(),custom=worldMeshes.map(m=>m.raycast);
   worldMeshes.forEach(m=>m.raycast=T.Mesh.prototype.raycast);
   const original=sample();
   worldMeshes.forEach((m,i)=>m.raycast=custom[i]);
   return {count:rays.length,mismatches:original.filter((h,i)=>JSON.stringify(h)!==JSON.stringify(accelerated[i])).length}
  });
  assert.equal(report.probes.mismatches,0);
  assert.deepEqual(report.errors,[]);
 }finally{fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,960));process.exitCode=1});
