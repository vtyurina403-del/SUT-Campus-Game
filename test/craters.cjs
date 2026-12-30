'use strict';
const enterGame=require('./enter-game.js');
// The packed game must agree across rendering, ground contact and ray picking.
// Run with Playwright available to Node: node test/craters.cjs
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const file=pathToFileURL(path.resolve(__dirname,'../爆米猫·校园大爆破.html')).href;
const out=path.resolve(__dirname,'../checks/craters');
const report={weapons:{},errors:[]};
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,
  args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling','--mute-audio']});
 try{
  const page=await browser.newPage({offline:true,viewport:{width:1440,height:810}});
  page.on('pageerror',e=>report.errors.push(e.message.slice(0,280)));
  page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,280))});
  page.on('request',r=>{if(r.url()!==file&&!r.url().startsWith('data:'))report.errors.push(r.url().slice(0,150))});
  await page.goto(file,{waitUntil:'load'});
  await enterGame(page,60000);
  await page.evaluate(()=>{
   renderer.setAnimationLoop(null);
   const down=new V(0,0,-1),forward=new V(-1,2,0).normalize();
   const site=(x,y)=>new V(x,y,baseHeight(x,y));
   const lane=site(650.33,-428.81),crossing=site(644.71,-417.43),lawn=site(698,-423);
   const water=site(483,-758),bridge=spanPoint(2,.5);
   const round3=n=>+n.toFixed(3);
   function impact(p,type){
    blast(p.clone(),type);
    for(let i=0;i<140;i++){now+=.05;elapsed.value=now;tickActions(.05)}
   }
   const depth=({x,y})=>baseHeight(x,y)-height(x,y);
   const cast=p=>pick(p.clone().addScaledVector(Z,14),down,100);
   function sample(p){
    const {x,y}=p,h=height(x,y),hit=cast(p);
    return {base:round3(baseHeight(x,y)),height:round3(h),depth:round3(depth(p)),
     pit:!!hit?.object.userData.pit,z:hit?round3(hit.point.z):null,delta:hit?round3(abs(hit.point.z-h)):null}
   }
   function profile(p){
    // Sweep both ways along a lane and across it, independently of the
    // crater implementation. Ignore bumps outside the depressed area.
    const radii=[],crest=[];
    for(let i=0;i<4;i++){
     const axis=forward.clone().applyAxisAngle(Z,i*PI/2);
     let r=0;
     while(r<85&&depth(p.clone().addScaledVector(axis,r))>.05)r+=.1;
     radii.push(round3(r));
     let offset=r,rise=0;
     for(let t=r;t<=r*1.7;t+=.05){
      const dh=-depth(p.clone().addScaledVector(axis,t));
      if(dh>rise){offset=t;rise=dh}
     }
     crest.push({offset:round3(offset),rise:round3(rise)})
    }
    const edges=[.55,.85,1,1.7].map(k=>sample(p.clone().addScaledVector(forward,radii[0]*k)));
    return {...sample(p),radii,opening:round3(radii[0]+radii[2]),crest,
     diameter:round3(crest[0].offset+crest[2].offset),edges}
   }
   function oblique(p){
    // A ray from above must cross the old asphalt and hit the new bottom.
    // A nearly horizontal ray from inside must hit the opposite inner wall.
    const floor=new V(p.x,p.y,height(p.x,p.y)),eye=p.clone().addScaledVector(forward,-9);
    eye.z+=8;
    const dir=floor.clone().sub(eye).normalize(),hit=pick(eye,dir,30);
    const mid=floor.clone().lerp(p,.48),side=pick(mid,forward,18);
    return {bottomError:hit?round3(hit.point.distanceTo(floor)):null,
     hitTerrain:!!(hit?.object.userData.pit&&side?.object.userData.pit),
     shortRay:!!pick(eye,dir,eye.distanceTo(floor)-.5),
     wallDistance:side?round3(side.point.distanceTo(mid)):null,
     wallError:side?round3(abs(side.point.z-height(side.point.x,side.point.y))):null}
   }
   function render(name,offset,fov){
    const center=sites[name].clone(),origin=center.clone().add(new V(...offset));
    center.z-=.6;camera.position.copy(origin);camera.lookAt(center);
    camera.fov=fov;camera.updateProjectionMatrix();sky.position.copy(camera.position);
    sun.target.position.copy(center);sun.position.copy(center).add(new V(49,-64,86));
    cull(center,false);debris.view(center,false);renderer.render(scene,camera);
    // Read pixels projected at the original road stripe; a floating strip
    // would remain bright there even if the new soil exists underneath.
    const gl=renderer.getContext(),s=sites[name].clone().project(camera),buf=new Uint8Array(9*9*4);
    gl.readPixels(round((s.x+1)*canvas.width*.5)-4,round((s.y+1)*canvas.height*.5)-4,
     9,9,gl.RGBA,gl.UNSIGNED_BYTE,buf);
    let white=0;
    for(let i=0;i<buf.length;i+=4)if(min(buf[i],buf[i+1],buf[i+2])>165)white++;
    return {white,image:canvas.toDataURL('image/jpeg',.95).split(',')[1]}
   }
   const sites={lane,lawn,crossing,bridge,water};
   window.testGround={sites,impact,sample,cast,profile,oblique,render,forward}
  });
  const shot=async(label,site,offset,fov=55)=>{
   const {image,white}=await page.evaluate(args=>testGround.render(...args),[site,offset,fov]);
   fs.writeFileSync(path.join(out,label+'.jpg'),Buffer.from(image,'base64'));
   return white
  };
  const read=()=>page.evaluate(()=>Object.fromEntries(Object.entries(testGround.sites).map(([key,p])=>[key,testGround.sample(p)])));
  const roadView=[6.8,-13.6,8.6],grassView=[2.8,-14.9,8.6];
  report.initial=await read();
  report.stripeBefore=await shot('road-before','lane',roadView);
  await shot('grass-before','lawn',grassView);
  for(const type of ['ifv','rpg','tank','c4','nuke']){
   report.weapons[type]=await page.evaluate(type=>{
    clearPlay();
    const d=testGround,p=type==='nuke'?d.sites.lawn:d.sites.lane;
    d.impact(p,type);return d.profile(p)
   },type);
   if(type==='nuke')await shot('grass-nuke','lawn',[20,-73,54],56);
   else if(type!=='c4'){
    const scale=report.weapons[type].diameter/15;
    await shot('road-'+type,'lane',roadView.map(v=>v*scale))
   }
   if(type!=='c4')continue;
   report.stripeAfter=await shot('road-c4','lane',roadView);
   await shot('road-c4-low','lane',[5.6,-11.2,2.8],57);
   report.rays=await page.evaluate(()=>testGround.oblique(testGround.sites.lane));
   report.repeat=await page.evaluate(()=>{
    const d=testGround,p=d.sites.lane,bottom=d.cast(p)?.point;
    if(!bottom)return null;
    d.impact(bottom,'rpg');
    const afterRpg=d.sample(p);
    d.impact(d.cast(p).point,'c4');
    return {impactZ:bottom.z,afterRpg,...d.sample(p)}
   });
   report.overlap=await page.evaluate(()=>{
    const d=testGround,p=d.sites.lane,q=p.clone().addScaledVector(d.forward,7);
    q.z=height(q.x,q.y);
    d.impact(q,'c4');
    return Array.from({length:9},(_,i)=>d.sample(p.clone().lerp(q,i/8)))
   });
   await shot('road-overlap','lane',[12,-10,13]);
  }
  await page.evaluate(()=>{clearPlay();testGround.impact(testGround.sites.lawn,'c4')});
  report.grass=await page.evaluate(()=>testGround.profile(testGround.sites.lawn));
  await shot('grass-c4','lawn',grassView);
  // Follow the normal movement path down into the bowl and back up. The
  // starting pose is the only manually assigned character position.
  report.walk=await page.evaluate(()=>{
   const d=testGround,p=d.sites.lawn;
   player.copy(p).addScaledVector(d.forward,-10);
   player.z=height(player.x,player.y);
   yaw=atan2(d.forward.x,d.forward.y);keys.add('KeyW');
   let lowest=player.z,gap=0;
   for(let i=0;i<142;i++){
    drive(1/90);lowest=min(lowest,player.z);gap=max(gap,abs(player.z-height(player.x,player.y)))
   }
   renderGame(1/60);
   return {lowest,gap}
  });
  await shot('grass-inside','lawn',[3,-9.5,5.5],55);
  report.exit=await page.evaluate(()=>{
   for(let i=0;i<150;i++)drive(1/90);
   keys.delete('KeyW');
   const {sites,forward}=testGround;
   const progress=player.clone().sub(sites.lawn).dot(forward);
   const error=abs(player.z-baseHeight(player.x,player.y));
   return {progress,error,grounded}
  });
  await page.evaluate(()=>{clearPlay();renderGame(0)});
  report.crossBefore=await shot('crossing-before','crossing',roadView);
  await page.evaluate(()=>testGround.impact(testGround.sites.crossing,'c4'));
  report.crossAfter=await shot('crossing-after','crossing',roadView);
  report.crossing=await page.evaluate(()=>testGround.sample(testGround.sites.crossing));
  report.protected=await page.evaluate(()=>{
   clearPlay();
   const d=testGround,{bridge,water}=d.sites;
   d.impact(bridge,'tank');d.impact(water,'c4');
   return {bridge:d.sample(bridge),water:d.sample(water)}
  });
  await page.evaluate(()=>clearPlay());
  report.reset=await read();
  report.stripeReset=await shot('road-reset','lane',roadView);
  const validHit=sample=>sample.delta!==null&&sample.delta<.18;
  const {weapons,rays,repeat}=report;
  let prior=0;
  for(const [type,result] of Object.entries(weapons)){
   assert(result.depth>.12&&result.diameter>prior,type+' crater size');
   assert(validHit(result)&&result.pit,type+' vertical hit differs from excavated mesh');
   prior=result.diameter
  }
  for(const p of [weapons.c4,report.grass]){
   // Sample the displaced crests, which lie just inside a 5.4 m radius.
   assert(Math.abs(p.depth-1.93)<.12&&Math.abs(p.diameter-10.45)<.85,'C4 dimensions');
   assert(p.crest.every(c=>c.rise>.05),'C4 raised rim');
   assert(p.edges[0].depth>0&&p.edges[0].depth<p.depth&&Math.abs(p.edges[3].depth)<.06,'C4 rim');
   assert(p.edges.every(validHit),'C4 edge ray hits')
  }
  assert(rays.hitTerrain&&rays.bottomError!==null&&rays.bottomError<.3&&!rays.shortRay,'oblique bottom hit');
  assert(rays.wallDistance>1&&rays.wallDistance<9&&rays.wallError<.18,'hit from inside pit');
  assert(repeat&&Math.abs(repeat.impactZ-weapons.c4.height)<.18&&repeat.afterRpg.depth>=weapons.c4.depth-.1&&
   repeat.depth>weapons.c4.depth&&validHit(repeat),'second impact');
  assert(report.overlap.every(p=>validHit(p)&&p.pit&&p.depth>.2),'overlap surfaces');
  assert(Math.abs(report.walk.lowest-report.grass.height)<.12&&report.walk.gap<.16,'walking into pit');
  assert(report.exit.progress>9&&report.exit.error<.15&&report.exit.grounded,'walking back out');
  assert(validHit(report.crossing)&&Math.abs(report.crossing.depth-1.93)<.12,'crosswalk hit');
  for(const k of ['stripe','cross'])assert(report[k+'Before']>15&&report[k+'After']<8,k+' pixels');
  assert(report.stripeReset>15,'road marking not restored');
  for(const key of ['water','bridge'])assert.deepEqual(report.protected[key],report.initial[key],key);
  assert.deepEqual(report.reset,report.initial,'terrain not restored');
  assert.deepEqual(report.errors,[]);
  console.log('Craters OK',Object.fromEntries(Object.entries(weapons).map(([name,v])=>[name,[v.diameter,v.depth]])),rays);
 }finally{
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
  await browser.close()
 }
})().catch(e=>{console.error(e.message.slice(0,550));process.exitCode=1});
