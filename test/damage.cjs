'use strict';
const enterGame=require('./enter-game.js');
// Exercise the packed, offline build. Control the simulation clock separately
// from the camera so the before/after pairs have the same framing.
const {chromium}=require('playwright');
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const file=pathToFileURL(process.env.BURST_HTML||path.join(__dirname,'../爆米猫·校园大爆破.html')).href;
const out=path.join(__dirname,'../checks/damage');
const data={},errors=[];

(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,
  args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling','--mute-audio']});
 try{
  const page=await browser.newPage({offline:true,viewport:{width:1440,height:810}});
  page.on('pageerror',e=>errors.push(e.message.slice(0,300)));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))});
  page.on('request',r=>{if(r.url()!==file&&!r.url().startsWith('data:'))errors.push(r.url().slice(0,120))});
  await page.goto(file,{waitUntil:'load'});
  await enterGame(page,60000);
  await page.evaluate(()=>{
   renderer.setAnimationLoop(null);
   // These helpers leave geometry, collisions, the blast() implementation and
   // the renderer untouched. Only fast-forward the game ticks between shots.
   const canopy=new V(753,-866,1.145),awning=new V(752.6,-840.3,1.735);
   const entrance=new V(688.09,-340.97,8.24);
   const down=new V(0,0,-1),inward=new V(-.438,.899,0).normalize();
   const original=new Set(scene.children);
   function advance(seconds){
    for(let i=0;i<Math.round(seconds*20);i++){
     now+=.05;elapsed.value=now;tickActions(.05)
    }
   }
   function measure(hit){
    if(!hit)return null;
    return {z:+hit.point.z.toFixed(3),distance:+hit.distance.toFixed(3),
     lot:hit.object?.geometry.attributes.lot?.getX(hit.face.a)??-1,obj:hit.object?.name}
   }
   const roof=(p=canopy)=>measure(pick(new V(p.x,p.y,4),down,16));
   const facade=()=>measure(pick(entrance.clone().addScaledVector(inward,-18),inward,45));
   function span(b){
    const p=spanPoint(b,.5),{x,y}=p;
    return {deck:measure(pick(new V(x,y,13),down,24)),height:height(x,y),
     solid:solidAt(x,y),walk:walkable(x,y,height(x,y)),gone:downBridge(b,x,y)}
   }
   function count(){
    let rocks=0,clods=0;
    for(const obj of scene.children){
     if(original.has(obj)||!obj.isInstancedMesh)continue;
     if(obj.name==='Scorched earth')clods+=obj.count;
     else if(obj.material.flatShading&&obj.material.vertexColors)rocks+=obj.count
    }
    const s=rigid.stats();return {writeAt:writeAt+s.active+s.settled,rocks:rocks+s.active+s.settled,clods,damagedSpans,totalBroken,marks:marks.length,pole:poleDrop.value}
   }
   function render(label){
    const b=Number(label.split('-')[1]);
    const [center,offset,fov]=label.startsWith('shelter')?[canopy,[11,-4,10],54]:
     label.startsWith('awning')?[awning,[11,-6,5],57]:
     label.startsWith('entrance')?[new V(689.09,-340.49,4.7),[13.14,-26.97,3.6],43]:
      [spanPoint(b,.5),[39,-30,25],47];
    camera.position.copy(center).add(new V(...offset));camera.lookAt(center);
    camera.fov=fov;camera.updateProjectionMatrix();sky.position.copy(camera.position);
    sun.target.position.copy(center);sun.position.copy(center).add(new V(49,-64,86));
    cull(center,false);debris.view(center,false);renderer.render(scene,camera);
    let red=0;
    if(label.startsWith('entrance')){
     // The fixture retracts with its mounting. Check real pixels
     // at the relocated flag center instead of counting stale mesh vertices.
     const p=new V(689.09,-340.49,8.24).project(camera);
     const gl=renderer.getContext(),samples=new Uint8Array(16*16*4);
     gl.readPixels(round((p.x+1)*canvas.width/2)-8,round((p.y+1)*canvas.height/2)-8,
      16,16,gl.RGBA,gl.UNSIGNED_BYTE,samples);
     for(let i=0;i<samples.length;i+=4)if(samples[i]>140&&samples[i+1]<65&&samples[i+2]<65)red++
    }
    return {red,jpeg:canvas.toDataURL('image/jpeg',.95).split(',')[1]}
   }
   window.damageTest={advance,roof,facade,count,span,render,canopy,awning,entrance}
  });
  async function shot(label){
   const {red,jpeg}=await page.evaluate(name=>damageTest.render(name),label);
   fs.writeFileSync(path.join(out,label+'.jpg'),Buffer.from(jpeg,'base64'));
   return red
  }
  data.initial=await page.evaluate(()=>({roof:damageTest.roof(),wall:damageTest.facade()}));
  await shot('shelter-before');
  data.shelter=await page.evaluate(()=>{
   const d=damageTest;blast(d.canopy.clone(),'tank');d.advance(8);
   return {roof:d.roof(),...d.count()}
  });
  await shot('shelter-after');
  data.flagBefore=await shot('entrance-before');
  data.entrance=await page.evaluate(()=>{
   const d=damageTest;for(let n=0;n<14&&!isGone(poleTile);n++){
    const wall=pick(new V(698,-362,3.5),new V(-9.91+(n%4)*.8,21.03,5.5+(n%3)).normalize(),90);
    if(wall)blast(wall.point,'tank');d.advance(.65)
   }
   d.advance(8);
   const site=cores.lots.get(poleTile).site;return {wall:d.facade(),gone:isGone(poleTile),integrity:site.left/site.full,notice:!ui.demolished.hidden,...d.count()}
  });
  data.flagSupported=await shot('entrance-after');
  data.fixture=await page.evaluate(()=>{
   const d=damageTest;
   blast(new V(d.entrance.x,d.entrance.y,5.66),'tank');d.advance(4);
   return {gone:isGone(poleTile),...d.count()}
  });
  data.flagAfter=await shot('entrance-fixture');
  for(const [b,type] of [[4,'c4'],[2,'missile']]){
   await shot('bridge-'+b+'-before');
   data[b]=await page.evaluate(({b,type})=>{
    const d=damageTest,p=spanPoint(b,.5);
    const before=d.span(b),checks={};
    for(const name of ['tank','ifv','rpg','salvo']){
     blast(p.clone(),name);d.advance(1);
     checks[name]=d.span(b)
    }
    // Start on the deck. Move the pilot to a surviving surface after
    // the cut, block only the gap and keep both approaches available.
    player.set(p.x,p.y,height(p.x,p.y));
    blast(p.clone(),type);d.advance(10);
    drive(1/90);
    const safe=walkable(player.x,player.y,player.z)&&!downBridge(bridgeAt(player.x,player.y),player.x,player.y);
    const blocked=[.46,.5,.54].every(t=>{
     const {x,y}=spanPoint(b,t);return solidAt(x,y)&&!walkable(x,y,height(x,y))
    });
    const ends=[.2,.8].every(t=>{
     const {x,y}=spanPoint(b,t);return walkable(x,y,height(x,y))&&d.roof({x,y})?.lot===60000+b
    });
    return {before,checks,after:d.span(b),safe,blocked,ends,...d.count()}
   },{b,type});
   await shot('bridge-'+b+'-after')
  }
  data.late=await page.evaluate(()=>{
   const d=damageTest;d.advance(60);debris.view(HOME,false);debris.view(d.canopy,false);
   return d.count()
  });
  await shot('shelter-late');
  data.reset=await page.evaluate(()=>{
   clearPlay();
   const d=damageTest;
   return {roof:d.roof(),wall:d.facade(),deck4:d.span(4),deck2:d.span(2),...d.count()}
  });
  // Swap ammunition and targets after reset. This time the driver is still
  // in a stationary vehicle at the instant its supporting deck disappears.
  data.vehicles=await page.evaluate(()=>{
   const d=damageTest;
   return [[2,'c4','tank'],[4,'missile','ifv']].map(([b,type,car])=>{
    clearPlay();
    const p=spanPoint(b,.5),end=spanPoint(b,1);
    // Reset now retains the current vehicle. Use the normal map transfer
    // to park it before placing a fresh vehicle on the next bridge.
    if(!warp(p.x,p.y))throw Error('could not transfer to bridge '+b);
    yaw=atan2(end.x-p.x,end.y-p.y);
    choose(car);
    const v=armor.active,initial=v&&bridgeAt(v.pos.x,v.pos.y);
    blast(p,type);d.advance(5);
    for(let i=0;i<90;i++)drive(1/90);
    return {b,type,car,initial,recovered:!!v&&!solidAt(v.pos.x,v.pos.y),gone:d.span(b).gone}
   })
  });
  await page.evaluate(()=>clearPlay());
  await shot('awning-before');
  data.awning=await page.evaluate(()=>{
   const d=damageTest,p=d.awning.clone(),before=d.roof(p);
   blast(p,'rpg');d.advance(8);
   return {before,after:d.roof(p),...d.count()}
  });
  await shot('awning-after');
  assert.equal(data.initial.roof?.z,1.145,'shelter roof missing at start');
  // The canopy is model group 201, part of the arts building.
  assert.equal(data.initial.roof.lot,61041);
  assert((data.shelter.roof?.z??-Infinity)<1,'shelter still over the lot');
  assert.equal(data.awning.before?.z,1.735,'covered walkway missing at start');
  assert((data.awning.after?.z??-Infinity)<1,'covered walkway survived impact');
  assert(data.initial.wall&&!data.entrance.gone&&data.entrance.integrity>=.30&&!data.entrance.notice,'local fixture loss should not remove the whole building');
  assert((data.entrance.wall?.distance??Infinity)>data.initial.wall.distance+1,'facade still hit');
  assert(data.flagBefore>100&&data.flagSupported>100&&data.flagAfter<100&&data.fixture.pole>0&&!data.fixture.gone,'fixture visibility did not follow support');
  // The canopy is inside the original building. Its footprint may be
  // completely obstructed at impact. The entrance has open ground for clods.
  assert(data.entrance.rocks>0);
  for(const b of [4,2]){
   const result=data[b];
   assert.equal(result.before.deck?.lot,60000+b);
   assert(result.before.walk&&!result.before.solid);
   for(const [weapon,state] of Object.entries(result.checks))assert.deepEqual(state,result.before,weapon+' damaged bridge '+b);
   assert(result.after.gone&&result.after.deck?.lot!==60000+b&&result.after.height<0);
   assert(result.safe&&result.blocked&&result.ends,'invalid crossing after bridge '+b);
   assert.deepEqual(data.reset['deck'+b],result.before)
  }
  let previous=0;
  for(const result of [data.shelter,data.entrance,data[4],data[2]]){
   assert(result.writeAt>previous);
   assert.equal(result.rocks,result.writeAt,'rendered fragment count differs from allocated count');
   previous=result.writeAt
  }
  for(const [key,value] of Object.entries(data.late))assert.equal(value,data[2][key],key+' changed after 60s');
  assert.deepEqual(data.reset.roof,data.initial.roof);assert.deepEqual(data.reset.wall,data.initial.wall);
  for(const k of ['writeAt','rocks','clods','damagedSpans','totalBroken','marks','pole'])assert.equal(data.reset[k],0,k);
  for(const v of data.vehicles)assert(v.initial===v.b&&v.gone&&v.recovered,'vehicle stranded on bridge '+v.b);
  assert.deepEqual(errors,[]);
  console.log('Damage OK',data.late,'flag pixels',data.flagBefore,data.flagAfter)
 }finally{
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({data,errors},null,2));
  await browser.close()
 }
})().catch(e=>{console.error(e.message.slice(0,600));process.exitCode=1});
