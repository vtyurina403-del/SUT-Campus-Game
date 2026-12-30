'use strict';
const enterGame=require('./enter-game.js');
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert/strict');
const out=path.join(__dirname,'../checks/'+(process.env.FOLDER||'building-remnants'));fs.mkdirSync(out,{recursive:true});
const report={errors:[]};
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--mute-audio']});
 const p=await b.newPage({offline:true,viewport:{width:960,height:540}});
 try{
 p.on('pageerror',e=>report.errors.push(e.message.slice(0,500)));
 p.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(-500))});
 await p.goto(require('url').pathToFileURL(path.resolve(__dirname,'..',process.env.TEST_HTML||'又见沈工大.html')).href);
 await enterGame(p,35000);
 const snap=async name=>p.screenshot({path:path.join(out,name+'.jpg'),quality:89,timeout:45000});
 await p.evaluate(()=>{
  renderer.setAnimationLoop(null);
  window.advance=sec=>{for(let i=0;i<sec*30;i++){now+=1/30;elapsed.value=now;tickActions(1/30)}};
  window.view=(eye,at)=>{
   camera.position.set(...eye);camera.lookAt(...at);camera.fov=54;camera.updateProjectionMatrix();camera.updateMatrixWorld();sky.position.copy(camera.position);
   trackSun(camera.position);cull(camera.position,false);renderer.render(scene,camera);paintUI()
  };
  window.look=()=>view([276,-494,7],[215,-508,6]);window.cast=(eye,at)=>pick(new V(...eye),new V(...at).sub(new V(...eye)).normalize(),120);
  window.canteen=cores.sites.get(35);window.annex=cores.sites.get(36);
  window.trace=()=>[canteen,annex].map(s=>[s.name,s.done,+((s.left/s.full)*100).toFixed(1)]);
  window.countWalls=()=>{
   const walls=[];
   for(let x=190;x<246;x+=.5)for(let y=-491;y>-531;y-=.5){
    if(solidAt(x,y))walls.push([x,y])
   }
   return {walls:walls.length,sample:walls.slice(0,10)}
  };
  window.carveSite=(site,type,sample=5)=>{let shots=0;
   const units=site.units.filter(u=>u.rects).sort((a,b)=>b.x-a.x);
   for(const u of units){
    for(let z=2.5;z<u.top+2&&!site.done;z+=sample){
      blast(new V(u.x,u.y,z),type,Z,new T.Color(0x994a35),site);shots++;
      now+=.12;elapsed.value=now;tickActions(.05)
    }
    if(site.done||shots>400)break
   }
   return shots
  };
  look();
 });
 async function run(name,fn){report[name]=await p.evaluate(fn);console.log(name,JSON.stringify(report[name]).slice(0,550));await snap(name)}
 await run('before',()=>{look();return [trace(),countWalls()]});
 await run('fall',()=>{let shots=carveSite(canteen,'salvo');advance(.84);view([218,-530,7],[196,-514,6]);return [shots,trace(),countWalls(),canteen.fragments]});
 await run('annex',()=>{advance(5);view([237,-504,6],[195,-495,4]);return [trace(),countWalls()]});
 await run('repeat',()=>{
   const eye=[235,-497,3],at=[185,-497,4];const hits=[];
   for(let i=0;i<3;i++){
    const h=cast(eye,at);if(!h)break;
    const host=faceSite(h)||cores.lots.get(cellAt(h.point.x,h.point.y))?.site;
    hits.push([host?.name,h.point.toArray(),annex.left,!!h.object.userData.core]);
    blast(h.point,'tank',Z,null,host);advance(.45)
   }
   advance(3);view(eye,at);return hits
 });
 await run('finished',()=>{let shots=carveSite(annex,'tank',4);advance(5);view([233,-502,4.5],[191,-491,1]);return [shots,trace(),countWalls(),cores.history]});
 await run('residue',()=>{view([216,-508,12],[213,-510,0]);return [trace(),countWalls(),scene.children.filter(a=>a.userData.core).length]});
  const route=async(kind,button)=>{
  await p.evaluate(()=>{player.set(262,-507,height(262,-507));camLift=player.z;grounded=true;yaw=-Math.PI/2;velocity.set(0,0,0)});
  if(button)await p.keyboard.press(button);
  await p.keyboard.down('w');
  const v=report[kind]=await p.evaluate(()=>{
   const origin=onFoot()?player:armor.active.pos,x0=origin.x;
   let worst=0;
   for(let i=0;i<450&&origin.x>184;i++){
    now+=1/30;elapsed.value=now;drive(1/30);tickActions(1/30);
    if(i%5===0)worst=Math.max(worst,Math.abs(height(origin.x,origin.y)-height(origin.x+.5,origin.y)))
   }
   renderGame(0);paintUI();return [mode,x0-origin.x,origin.toArray(),worst]
  });
  await p.keyboard.up('w');
  console.log(kind,JSON.stringify(v));await snap(kind)
 };
 await route('foot');await route('tank','4');
 await run('stand',()=>{
   clearPlay();const y=-1032;
   for(let x=264;x>=240;x-=3)blast(new V(x,y,.3),'tank');
   advance(4);view([274,y,1],[244,y,.15]);
   const blockers=[];for(let x=237;x<271;x+=.25)if(solidAt(x,y))blockers.push(x);
   return [cores.sites.get(84).left/cores.sites.get(84).full,blockers]
 });
 assert(report.before[1].walls>5000);
 assert(report.fall[3]>50,'no falling facade pieces');
 assert(report.annex[0][0][1]&&!report.annex[0][1][1],'a neighbouring site disappeared');
 assert(report.repeat.length===3&&report.repeat.every(h=>h[0]==='第一食堂后勤配楼'));
 assert(report.repeat[1][2]<report.repeat[0][2]&&report.repeat[2][2]<report.repeat[1][2]);
 assert(report.repeat[1][3]&&report.repeat[2][3],'exposed material could not be hit');
 assert.deepEqual(report.finished[3],['第一食堂','第一食堂后勤配楼']);
 assert.equal(report.residue[1].walls,0);assert.equal(report.residue[2],0,'orphaned internal surfaces');
 assert(report.foot[1]>76&&report.tank[1]>76&&report.tank[0]==='tank');
 assert(!report.stand[1].length&&report.stand[0]>.3,'obstacles in the opening');
 assert.deepEqual(report.errors,[]);
 }finally{fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,550));process.exitCode=1});
