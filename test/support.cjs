'use strict';
const enterGame=require('./enter-game.js');
// Replay low-level impacts against a shipped multi-storey mesh. No edits to
// damage masks, support data or site state. Press the actual reset key.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..');
const file=path.resolve(root,process.env.TEST_HTML||'又见沈工大.html');
fs.mkdirSync(path.join(root,'checks'),{recursive:true});
const out=fs.mkdtempSync(path.join(root,'checks','support-')),report={errors:[]};
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
 try{
  const p=await browser.newPage({offline:true,viewport:{width:1024,height:600}});
  p.on('pageerror',e=>report.errors.push(e.message.slice(0,320)));
  p.on('console',msg=>{if(msg.type()==='error')report.errors.push(msg.text().slice(-320))});
  await p.goto(pathToFileURL(file).href);
  await enterGame(p,45000);
  await p.keyboard.press('h');
  await p.evaluate(()=>{
   renderer.setAnimationLoop(null);
   const site=cores.sites.get(3),adjacent=cores.sites.get(4);
   const cells=site.units.filter(l=>l.rects),columns=[];
   for(const l of cells)for(const a of l.rects){
    for(let i=0;i<a.d;i++)for(let j=0;j<a.w;j++)if(!a.clearance?.[i*a.w+j])
     columns.push([a.x+.5*j,a.y-.5*i])
   }
   const occupied=columns.filter(([x,y])=>solidAt(x,y)&&cores.obstructed(x,y,10));
   const roof=([x,y])=>faceSite(pick(new V(x,y,34),new V(0,0,-1),27))===site;
   const probes=occupied.filter((q,i)=>i%50===0&&roof(q));
   function tick(frames){
    for(let i=0;i<frames;i++){now+=1/30;elapsed.value=now;tickActions(1/30)}
   }
   function snapshot(){
    camera.position.set(333,-186,3);camera.lookAt(319,-226,10);camera.fov=56;
    camera.updateProjectionMatrix();camera.updateMatrixWorld();sky.position.copy(camera.position);
    trackSun(camera.position);cull(camera.position,false);renderer.render(scene,camera);paintUI();
    return {
     name:site.name,done:!!site.done,cause:site.cause||null,ratio:(site.remainingAtCollapse??site.left)/site.full,
     adjacentStanding:!adjacent.done&&adjacent.left>0,
     supports:columns.filter(([x,y])=>cores.supported(x,y)).length,
     low:columns.filter(([x,y])=>cores.obstructed(x,y,1.7)).length,
     blocked:occupied.filter(([x,y])=>solidAt(x,y)).length,
     upper:probes.filter(([x,y])=>cores.obstructed(x,y,10)).length,
     roof:probes.filter(roof).length,history:cores.history.slice()
    }
   }
   window.scenario={
    before:snapshot,
    gap(){blast(new V(...occupied[0],1.7),'rpg',Z,null,site);tick(60);return snapshot()},
    cut(){
     let shots=0,partial=false;
     for(const c of cells){
      if(site.done)break;
      blast(new V(c.x,c.y,1.7),'salvo',Z,null,site);shots++;tick(3)
      if(!site.done&&cells.some(l=>fallen[4*l.id+3]))partial=true
     }
     tick(12);return {...snapshot(),shots,partial}
    },
    settled(){tick(150);return snapshot()},
    reset(){tick(12);return snapshot()}
   }
  });
  for(const stage of ['before','gap','cut','settled','reset']){
   if(stage==='reset'){await p.keyboard.press('r');await p.keyboard.press('h')}
   report[stage]=await p.evaluate(key=>scenario[key](),stage);
   console.log(stage,JSON.stringify(report[stage]));
   await p.screenshot({path:path.join(out,stage+'.jpg'),quality:89})
  }
  const {before,gap,settled,reset}=report;
  assert(before.supports>100&&before.upper>10&&before.roof>10&&before.blocked>100);
  assert(gap.ratio<1&&gap.ratio>.9&&gap.supports>0&&gap.supports<before.supports);
  assert(!gap.done&&gap.roof===before.roof&&gap.upper===before.upper&&!gap.history.length);
  assert(report.cut.partial,'expected a local detachment before total support loss');
  assert(settled.ratio>.3,'ordinary 30% cleanup would mask a support failure');
  assert.equal(settled.supports,0);assert.equal(settled.low,0);
  assert.equal(settled.upper,0,'unsupported upper floor still blocks the camera');
  assert.equal(settled.roof,0,'ray still hits the suspended roof');
  assert.equal(settled.blocked,0,'ground collision survived collapse');
  assert.equal(settled.cause,'support');
  assert(settled.adjacentStanding,'collapse propagated across the gap to the next building');
  assert(settled.done);assert.deepEqual(settled.history,[before.name]);
  assert.deepEqual(reset,before,'R must restore mesh, volume, support and collisions');
  assert.deepEqual(report.errors,[])
 }finally{
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
  console.log(path.basename(out));await browser.close()
 }
})().catch(e=>{console.error(e.stack.slice(0,600));process.exitCode=1});
