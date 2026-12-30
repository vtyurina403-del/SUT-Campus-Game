'use strict';
const enterGame=require('./enter-game.js');
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert/strict');
const out=path.join(__dirname,'../checks/fracture');fs.mkdirSync(out,{recursive:true});
const report={errors:[]};
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--mute-audio']});
 const p=await b.newPage({offline:true,viewport:{width:1152,height:648}});
 try{
 p.on('pageerror',e=>{report.errors.push(e.message); console.log(e.message.slice(0,540))});
 p.on('console',m=>{if(m.type()==='error'){report.errors.push(m.text().slice(-800));console.log(m.text().slice(-650))}});
 await p.goto(require('url').pathToFileURL(path.join(__dirname,'../爆米猫·校园大爆破.html')).href);
 await enterGame(p,35000);
 const snap=async name=>p.screenshot({path:path.join(out,name+'.jpg'),quality:89,timeout:45000});
 await snap('start');
 await p.evaluate(()=>{
   window.auditioned=[];
   const play=HTMLMediaElement.prototype.play;
   HTMLMediaElement.prototype.play=function(){
    const name=Object.keys(audioFiles).find(n=>audioFiles[n]===this.src);
    if(name)auditioned.push({name,volume:this.volume,loop:this.loop});
    return play.call(this)
   }
 });await p.keyboard.press('w');await p.keyboard.up('w');await p.waitForTimeout(320);
 report.initial=await p.evaluate(()=>{
  renderer.setAnimationLoop(null);
  window.advance=(dur)=>{for(let i=0;i<dur*25;i++){now+=.04;elapsed.value=now;tickActions(.04)}};
  window.view=(eye,at)=>{
   camera.position.set(...eye);camera.lookAt(...at);camera.fov=54;camera.updateProjectionMatrix();camera.updateMatrixWorld();sky.position.copy(camera.position);
   trackSun(camera.position);cull(camera.position,false);renderer.render(scene,camera)
  };
  window.cast=(eye,at)=>pick(new V(...eye),new V(...at).sub(new V(...eye)).normalize(),120);
  window.left=()=>Array.from(cores.sites.values()).filter(a=>a.hits>0).map(a=>[a.name,a.hits,a.left,a.full]);
  return {n:cores.sites.size,music:sound.music}
 });
 const see=async (name,fn)=>{report[name]=await p.evaluate(fn);console.log(name,JSON.stringify(report[name]).slice(0,340));if(name==='whole')await p.waitForTimeout(270);await snap(name)};
 await see('stands',()=>{
  const eye=[293,-1056,2],at=[247,-1058,11];const hit=cast(eye,at);
  blast(hit.point,'rpg');advance(2.3);view(eye,at);
  return {hit:hit.point.toArray(),left:left(),rigid:rigid.stats(),notice:ui.demolished.hidden}
 });
 await see('pole',()=>{
  clearPlay();const a=new V(569.08,-479.02,.9);blast(a,'c4');advance(3.2);view([583,-478,4],[569,-479,1]);
  return {drop:plazaDrop.value,h:height(a.x,a.y),base:baseHeight(a.x,a.y),notice:ui.demolished.hidden}
 });
 await see('wall',()=>{
  clearPlay();window.eye=[698,-362,3.5];window.at=[688.09,-340.97,9];const h=cast(eye,at);
  window.center=h.point.clone();window.building=cores.lots.get(cellAt(center.x,center.y)).site;blast(center,'tank');advance(1.6);view(eye,at);
  const h2=cast(eye,at);paintUI();
  return {point:center.toArray(),advance:h2?.distance-h.distance,hitCore:!!h2?.object?.userData.core,left:left(),rigid:rigid.stats(),notice:ui.demolished.hidden}
 });
 await see('wall2',()=>{
  const h=cast(eye,at);blast(h.point,'tank');advance(.42);view(eye,at);
  return {left:left(),rigid:rigid.stats(),notice:ui.demolished.hidden}
 });
 await see('whole',()=>{
  const site=building,afterTwo=site.left;
  // Repeating either an empty hit or a completely contained smaller cut
  // cannot cost the building any more volume.
  for(let i=0;i<30;i++)cores.strike(center,i%2?'tank':'ifv',0,Z,new T.Color());
  const repeated=site.left;
  for(let j=0;j<4;j++){
    const h=cast(eye,at);if(!h||!cores.lots.has(cellAt(h.point.x,h.point.y)))break;
    blast(h.point,'tank');advance(.25)
  }
  const six=site.left/site.full;
  if(site.done||!ui.demolished.hidden)throw Error('early demolition');
  // Exercise the real volume union on different parts of the same mesh.
  // Use broad cuts to keep this test fast, never edit any site's state.
  let shots=0,prior=site.left;
  for(const unit of site.units){
   if(!unit.rects)continue;
   for(let z=6;z<unit.top+6&&!site.done;z+=12){
    prior=site.left;
    cores.strike(new V(unit.x,unit.y,z),'nuke',0,Z,new T.Color(0x944d24));shots++;
    if(!site.done&&site.left*10<site.full*3)throw Error('did not collapse below 30%')
   }
   if(site.done)break
  }
  wreckMap.needsUpdate=true;
  advance(3);view(eye,at);paintUI();
  // Project rays through the former hanging mullion, down to a tenth of a pixel.
  const info=[];for(let i=955;i<980;i+=.1){pickRay.setFromCamera({x:i/576-1,y:1-268/324},camera);const h=pick(pickRay.ray.origin,pickRay.ray.direction,200);if(h){const id=cellAt(h.point.x,h.point.y);info.push([i,h.point.toArray(),h.object.userData.type,h.object.geometry.attributes.lot?.getX(h.face?.a),id,cores.lots.get(id)?.site.name,fallen[4*id]]);break}} return {info,shots,prior:prior/site.full,final:site.remainingAtCollapse/site.full,full:site.full,afterTwo,repeated,six,done:site.done,rigid:rigid.stats(),left:left(),notice:ui.demolished.hidden,title:ui.demolished.textContent}
 });
 assert(!report.whole.info.length,'facade slivers');
 await see('water',()=>{
  clearPlay();blast(new V(483,-758,-3.8),'tank');advance(.36);view([490,-775,6],[483,-758,0]);
  return {notice:ui.demolished.hidden,rigid:rigid.stats()}
 });
 report.flight=await p.evaluate(()=>{
  clearPlay();choose('tank');const car=armor.active.pos.distanceTo(player);choose('rpg');
  const log=[];
  for(const next of ['rpg','c4','f']){
   choose('plane');for(let i=0;i<120;i++)drive(.01);
   const from=jet.clone();if(next==='f')interact();else choose(next);
   log.push([mode,Math.hypot(player.x-from.x,player.y-from.y),player.z-height(player.x,player.y)])
  }
  return {car,log}
 });
 report.audio=await p.evaluate(()=>{
  clearPlay();choose('c4');startPlant();advance(2.62);handset();dial();advance(5);choose('rpg');launch();advance(1);
  return [...new Set(auditioned.map(a=>a.name))]
 });
 console.log('audio',report.audio);
 for(const n of ['place','arm','rocket','theme','dial','blast'])assert(report.audio.includes(n),n);
 console.log('flight',report.flight);
 assert(report.stands.notice&&report.pole.drop>100&&report.pole.h<report.pole.base);
 assert(report.wall.notice&&report.wall2.notice&&report.wall.advance>1);
 const w=report.whole;
 assert.equal(w.afterTwo,w.repeated);assert(w.six>=.3&&w.six<1);
 assert(w.prior>=.3&&w.final<.3&&w.done&&!w.notice&&w.title.includes('校部'));
 const boundary=await p.evaluate(()=>[29999,30000,30001].map(left=>cores.belowThreshold({left,full:100000})));
 assert.deepEqual(boundary,[true,false,false]);
 assert(!report.water.rigid.settled&&report.water.notice);
 assert(report.flight.car<5&&report.flight.log.every(a=>a[0]!=='plane'&&a[1]<15&&!a[2]));
 assert.deepEqual(report.errors,[]);
 }finally{fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));await b.close()}
})().catch(e=>{console.error(e.message.slice(0,400));process.exitCode=1});