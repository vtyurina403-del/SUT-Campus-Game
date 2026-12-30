'use strict';
const enterGame=require('./enter-game.js');
// Offline journey using normal inputs, then controlled impacts to probe all
// five authored bridge footprints and their narrowest surviving routes.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const file=pathToFileURL(process.env.TEST_HTML||process.env.BURST_HTML||path.join(__dirname,'../又见沈工大.html')).href;
const out=path.join(__dirname,'../checks/bridge-sections');
const data={errors:[],file:path.basename(file),viewport:{width:1152,height:648}};
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--mute-audio']});
 try{
  const page=await browser.newPage({offline:true,viewport:data.viewport});
  page.on('pageerror',e=>data.errors.push(e.message.slice(0,450)));
  page.on('console',m=>{if(m.type()==='error')data.errors.push(m.text().slice(0,450))});
  const snap=name=>page.screenshot({path:path.join(out,name+'.jpg'),quality:92});
  await page.goto(file);await enterGame(page,60000);
  await page.evaluate(()=>{
   renderer.setAnimationLoop(null);
   const step=t=>{
    while(t>1e-5){
     const dt=Math.min(1/30,t);now+=dt;elapsed.value=now;
     t-=dt;drive(dt);tickActions(dt)
    }
    renderGame(0);paintUI()
   };
   function sample(b,t=.5,side=0){
    const p=spanPoint(b,t),e=spanPoint(b,1).sub(spanPoint(b,0)).normalize();
    p.x+=side*e.y;p.y-=side*e.x;
    const {x,y}=p,z=height(x,y),h=pick(new V(x,y,15),new V(0,0,-1),24);
    return {z,x,y,lot:h?.object?.geometry?.attributes?.lot?.getX(h.face?.a),
     top:h?.point.z,walk:walkable(x,y,z),gone:downBridge(b,x,y)}
   }
   function hit(b,t,type,side=0){
    const {x,y,top}=sample(b,t,side);
    blast(new V(x,y,top),type);step(1.8)
   }
   function overhead(b){
    const p=spanPoint(b,.5);
    const offset=b===5?new V(-19,-56,52):new V(29,-26,38);
    camera.position.copy(p).add(offset);camera.lookAt(p);
    camera.fov=49;camera.updateProjectionMatrix();sky.position.copy(camera.position);
    trackSun(p);cull(p,false);debris.view(p,false);renderer.render(scene,camera);
    return canvas.toDataURL('image/jpeg',.94).split(',')[1]
   }
   function imprint(b,t){
    const {x,y}=spanPoint(b,t),i=deckIndex(b,Math.floor(x*4),Math.floor(-y*4));
    return deckPixels[i+3]&7
   }
   window.decks={step,sample,hit,overhead,imprint};
   const p=spanPoint(2,.5);
   warp(p.x,p.y);yaw=0;pitch=-.39;step(.2);
  });
  const observe=async name=>{
   data[name]=await page.evaluate(()=>{
    decks.step(0);return {mode,n:charges.length,damagedSpans,center:decks.sample(2),
     safe:walkable(player.x,player.y,player.z),ends:[decks.sample(2,.16),decks.sample(2,.85)]}
   });await snap(name);return data[name]
  };
  assert((await observe('one-start')).center.walk);
  await page.keyboard.press('2');
  await page.mouse.click(565,326);await page.waitForTimeout(100);await page.mouse.down();
  await page.evaluate(()=>decks.step(3));await page.mouse.up();
  assert.equal((await observe('two-place')).n,1);
  await page.keyboard.press('e');await page.keyboard.press('e');
  await page.evaluate(()=>decks.step(8));
  const broken=await observe('three-broken');
  assert(broken.center.gone&&broken.center.z<0&&broken.safe&&broken.ends.every(p=>p.walk));
  await page.keyboard.press('r');
  const restored=await observe('four-reset');
  assert(!restored.damagedSpans&&restored.center.walk&&restored.center.lot===60002);
  // The shot mask is cosmetic, even for overlapping air drops. A permitted
  // hit must still open the exact patch previously marked by an IFV.
  data.marks={};
  for(const b of [1,2,3,4,5]){
   const checks=data.marks[b]=await page.evaluate(b=>{
    const {sample,imprint,step}=decks;clearPlay();
    const types=['ifv','rpg','tank','salvo','encore','nuke'];
    const position=i=>.22+i*.56/(types.length-1);
    const samples=types.map((type,i)=>{
     const t=position(i),before=sample(b,t);
     const point=new V(before.x,before.y,before.top);
     blast(point,type);
     if(i===0){
      const single=imprint(b,t);blast(point,type);
      const burst=imprint(b,t);
      for(let j=0;j<7;j++)blast(point,type);
      if(!single||burst<=single||imprint(b,t)!==burst)throw Error('unbounded or missing IFV burst mark on '+b)
     }
     return {type,before,after:sample(b,t),size:imprint(b,t)}
    });
    step(2.2);
    return {samples,spans:damagedSpans,geometry:deckCuts.size,broken:deckGaps.size,
     safe:types.every((_,i)=>sample(b,position(i)).walk)}
   },b);
   assert(checks.safe&&!checks.spans&&!checks.geometry&&!checks.broken,'unexpected structural damage on '+b);
   for(const s of checks.samples){
    assert(s.size>0,s.type+' failed to mark '+b);
    assert.deepEqual(s.after,s.before,s.type+' changed the crossing '+b)
   }
   if(b===5){
    const image=await page.evaluate(()=>{decks.step(8);return decks.overhead(5)});
    fs.writeFileSync(path.join(out,'lake-marks.jpg'),Buffer.from(image,'base64'))
   }
   assert(await page.evaluate(b=>{
    const {hit,sample,imprint}=decks;hit(b,.22,'missile');
    const hole=sample(b,.22),size=deckCuts.get(b)?.length;
    blast(new V(hole.x,hole.y,hole.z),'tank');
    const open=hole.gone&&!imprint(b,.22)&&imprint(b,.78)>0;
    // Put new hits on both remaining approaches, including the extra
    // paving at the land end of the arch.
    for(const t of [b<=3?-.006:.025,b===4?1.06:.975]){
     const before=sample(b,t);
     hit(b,t,'ifv');
     const after=sample(b,t);
     if(before.lot!==60000+b||!imprint(b,t)||after.lot!==before.lot||after.z!==before.z||after.gone)return false
    }
    if(deckCuts.get(b).length!==size)return false;
    clearPlay();return open&&!deckPixels.some(Boolean)&&!deckCuts.size&&!deckGaps.size&&sample(b,.22).walk
   },b),'cut or reset failed on marked bridge '+b)
  }
  // Launch actual aircraft payloads at the same point. The weapon at
  // release, not the currently selected ammunition, determines the cut.
  data.flight=await page.evaluate(()=>{
   localStorage.setItem('sut.wallet.v1',JSON.stringify({version:1,atom:true,piano:true,balance:42000}));
   wallet.refresh();choose('plane');
   const shots=[];
   for(let b=1;b<=5;b++)for(const type of ['nuke','piano','atom','missile']){
    clearPlay();
    const p=spanPoint(b,.5),e=spanPoint(b,1).sub(spanPoint(b,0));
    jet.copy(p).setZ(85);heading=atan2(e.x,e.y);jet.addScaledVector(F(heading),-lead());
    renderGame(0);switchPayload(type);action();
    const shot=airborne[0]?.type;
    switchPayload(type==='missile'?'nuke':'missile');
    for(let i=0;i<108;i++){now+=1/40;elapsed.value=now;tickActions(1/40)}
    const {gone,walk,lot}=decks.sample(b);
    shots.push({b,type,shot,remaining:airborne.length,gone,walk,lot,marked:decks.imprint(b,.5),
     spans:damagedSpans,cut:deckCuts.get(b)?.length||0})
   }
   clearPlay();warp(HOME.x,HOME.y);
   return shots
  });
  for(const s of data.flight){
   assert.equal(s.shot,s.type);assert.equal(s.remaining,0);
   const cuts=['piano','atom','missile'].includes(s.type);
   assert.equal(s.gone,cuts,'unexpected collapse for '+s.type+' on '+s.b);
   assert.equal(s.walk,!cuts);assert.equal(s.lot===60000+s.b,!cuts);
   assert.equal(s.spans,s.gone?1:0);assert.equal(!!s.marked,!s.gone)
  }
  for(const b of [1,2,3,4,5]){
   const area=type=>data.flight.find(s=>s.b===b&&s.type===type).cut;
   assert(area('atom')>area('piano')&&area('piano')>area('missile'),'payload cut sizes on '+b);
   const result=data[b]=await page.evaluate(b=>{
    const {hit,sample,step}=decks;clearPlay();step(.1);
    const at=t=>sample(b,t),before=at(.5);
    hit(b,.5,'missile');
    const after=at(.5),ends=[at(.22),at(.78)];
    const size=deckCuts.get(b)?.length;
    const repeat=breakBridges(new V(before.x,before.y,before.top),8,'missile');
    hit(b,.22,'c4');
    const next=at(.22),far=at(.78),largest=deckCuts.get(b)?.length,between=at(.36);
    return {before,after,ends,size,repeat,next,far,between,largest,damagedSpans}
   },b);
   const image=await page.evaluate(b=>decks.overhead(b),b);
   fs.writeFileSync(path.join(out,'bridge-'+b+'.jpg'),Buffer.from(image,'base64'));
   assert(result.before.walk&&result.before.lot===60000+b);
   assert(result.after.gone&&!result.after.walk&&result.after.z<0&&result.after.lot!==60000+b);
   assert(result.ends.every(p=>p.walk&&p.lot===60000+b),'lost intact section '+b);
   assert(!result.repeat&&result.next.gone&&result.far.walk&&result.far.lot===60000+b);
   assert(result.largest>result.size&&result.damagedSpans===1);
   if(b===1)assert(result.between.gone,'unsupported part of narrow bridge remained airborne');
  }
  data.side=await page.evaluate(()=>{
   clearPlay();decks.hit(3,.5,'c4',-5);
   return {near:decks.sample(3,.5,-5),far:decks.sample(3,.5,4)}
  });
  assert(data.side.near.gone&&data.side.far.walk&&data.side.far.lot===60003);
  // Driving along the intact side should still be possible. Driving at the
  // damaged side should meet the actual edge, with reverse still available.
  for(const [name,side] of [['pass',4],['stop',-5]]){
   const route=data[name]=await page.evaluate(offset=>{
    const start=decks.sample(3,.12,offset),end=decks.sample(3,.88,offset);
    warp(start.x,start.y);yaw=Math.atan2(end.x-start.x,end.y-start.y);decks.step(.1);
    return {start,end}
   },side);
   await page.keyboard.press('4');
   await page.keyboard.down('w');
   route.forward=await page.evaluate(()=>{
    decks.step(2.8);const p=armor.active.pos;return {x:p.x,y:p.y,solid:solidAt(p.x,p.y)}
   });
   await page.keyboard.up('w');await snap('drive-'+name);
   const distance=p=>Math.hypot(p.x-route.start.x,p.y-route.start.y);
   assert(!route.forward.solid);
   if(name==='pass')assert(distance(route.forward)>27,'intact lane was blocked');
   else{
    assert(distance(route.forward)<13,'driver crossed missing road');
    await page.keyboard.down('s');
    route.reverse=await page.evaluate(()=>{decks.step(.84);const p=armor.active.pos;return {x:p.x,y:p.y}});
    await page.keyboard.up('s');
    assert(distance(route.reverse)+1<distance(route.forward),'could not back up');
   }
  }
  assert.deepEqual(data.errors,[]);console.log('Bridge sections OK');
 }finally{fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(data,null,2));await browser.close()}
})().catch(e=>{console.error(e.stack.slice(0,650));process.exitCode=1});
