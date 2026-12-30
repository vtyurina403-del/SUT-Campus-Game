'use strict';
// A close oblique view across the overlapping windows and brickwork of A.
// The old half-metre survey clipped the cut face behind the outer wall.
const {chromium}=require('playwright'),enterGame=require('./enter-game.js');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..'),file=path.resolve(root,process.env.TEST_HTML||'又见沈工大.html');
const dir=path.join(root,'checks','b6-wall');fs.mkdirSync(dir,{recursive:true});
const out=fs.mkdtempSync(path.join(dir,'test-')),errors=[];
(async()=>{
 const b=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,args:['--mute-audio','--enable-unsafe-swiftshader']});
 try{
  const p=await b.newPage({offline:true,viewport:{width:1344,height:665}});
  p.on('pageerror',e=>errors.push(e.message.slice(0,380)));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-380))});
  await p.goto(pathToFileURL(file).href);await enterGame(p,50000);
  await p.evaluate(()=>{
   renderer.setAnimationLoop(null);
   const normal=new V(.905,.426,0),along=new V(-.426,.905,0);
   const pos=(x,y,z)=>new V(666.32,-483.1,z).addScaledVector(normal,x).addScaledVector(along,y);
   function advance(n){for(let i=0;i<n;i++){now+=1/30;elapsed.value=now;tickActions(1/30)}}
   window.hitWall=()=>{
    const hits=[];
    for(const [y,z] of [[-.5,4],[-6.5,3.6],[4,5],[-.2,8]]){
     const h=pick(pos(7,y,z),normal.clone().negate(),25),host=faceSite(h);
     hits.push(host?.index);
     blast(h.point,'salvo',normal,new T.Color(0xb16033),host);advance(23)
    }
    advance(90);return hits
   };
   window.inspectWall=()=>{
    camera.position.copy(pos(5,6,3.5));camera.lookAt(pos(0,-2,6));camera.fov=54;
    camera.updateProjectionMatrix();camera.updateMatrixWorld();sky.position.copy(camera.position);
    trackSun(camera.position);cull(camera.position,false);renderer.render(scene,camera);
    const ray=new T.Raycaster(),gl=renderer.getContext(),pixel=new Uint8Array(4);
    const samples=[[475,366],[488,326],[489,337],[497,321],[507,380],[452,359],[510,221]];
    const hits=samples.map(([x,y])=>{
     ray.setFromCamera({x:x/672-1,y:1-y/332.5},camera);
     const h=pick(ray.ray.origin,ray.ray.direction,54);
     gl.readPixels(round(x*canvas.width/1344),round((1-y/665)*canvas.height),1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
     const host=faceSite(h)||cores.lots.get(cellAt(h.point.x,h.point.y))?.site;
     return {surface:h.object.userData.core?'core':host?.index,red:pixel[0]-pixel[1]}
    });
    return {hits,jpeg:canvas.toDataURL('image/jpeg',.92).split(',')[1]}
   }
  });
  async function capture(name){
   const {hits,jpeg}=await p.evaluate(()=>inspectWall());
   fs.writeFileSync(path.join(out,name+'.jpg'),Buffer.from(jpeg,'base64'));
   console.log(name,hits.map(h=>[h.surface,h.red]));return hits
  }
  const before=await capture('before');
  assert.deepEqual(await p.evaluate(()=>hitWall()),[59,59,59,59]);
  const after=await capture('after');
  await p.keyboard.press('r');
  const reset=await capture('reset');
  assert.deepEqual(errors,[]);
  assert(before.every(h=>h.surface===59)&&reset.every(h=>h.surface===59));
  assert.deepEqual(after.map(h=>h.surface),['core','core','core','core','core',59,59]);
  assert(after.slice(0,5).every(h=>h.red<45),'visible red brick underneath the concrete cut')
 }finally{console.log(out);await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,700));process.exitCode=1});
