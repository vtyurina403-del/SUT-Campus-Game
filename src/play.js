'use strict';
const ix=(x,y)=>round(-y*2)*2400+round(x*2);
function height(x,y){return scars.sample(x,y)}
function plinthRemoved(x,y){
 return plazaDrop.value&&abs(x-569.08)<6.1&&abs(y+479.02)<7.15&&heights[ix(x,y)]>45
}
function baseHeight(x,y){
 if(plinthRemoved(x,y))return .4;
 if(outskirts.outside(x,y))return outskirts.height(x,y);
 if(damagedSpans){
  const b=bridgeAt(x,y);
  if(downBridge(b,x,y))return b===5?-.8:-3.8
 }
 const j=ix(x,y),z=heights[j]||0;
 if(x<=.5||x>=1199||y>=-.5||y<=-1249||flags[j]===2)return z*.01;
 const a=x*2,b=-y*2,i=Math.floor(a),k=Math.floor(b),u=a-i,v=b-k,p=k*2400+i;
 const h=heights[p],r=heights[p+1],l=heights[p+2400],t=heights[p+2401];
 if(max(h,r,l,t)-min(h,r,l,t)>160)return z*.01;
 return mix(mix(h,r,u),mix(l,t,u),v)*.01
}
const desktop=new URLSearchParams(location.search).get('desktop')==='1';
let life,battery,lastYaw=0;
const F=(yaw,pitch=0)=>new V(sin(yaw)*cos(pitch),cos(yaw)*cos(pitch),sin(pitch));
const right=yaw=>new V(cos(yaw),-sin(yaw),0);
const Z=new V(0,0,1),Y=new V(0,1,0);
const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
const HOME=new V(655,-454,0),azimuth=-2.71;
const player=new V(),velocity=new V(),jet=new V(),dropPoint=new V();
const keys=new Set(),held=k=>Number(keys.has(k));
const rockets=[],charges=[],completed=new Set(),marks=[];
const sound=(()=>{
 const pool={},voices=new Set();
 let muted=false,engine,fxVolume=1,bgmVolume=1;
 for(const name in audioFiles){pool[name]=new Audio(audioFiles[name]);pool[name].preload='auto'}
 // Menu feedback stays audible while the simulation and its voices are paused.
 // Keep both short samples resident, including on offline Android WebViews.
 let context,bus,press,warningSource;
 const samples={};
 const hz=24000;
 function sample(warning){
  const data=new Float32Array(hz*(warning?.36:.052));
  let seed=817;
  for(let i=0;i<data.length;i++){
   const t=i/hz;
   if(warning){
    const second=t>=.17,u=second?t-.17:t;
    const phase=2*Math.PI*u*(second?1160:890);
    const env=Math.min(1,u/.006,Math.max(0,(.14-u)/.055));
    data[i]=env*(.52*Math.sin(phase)+.1*Math.sin(phase*2.03))
   }else{
    // A short key impact and a damped body, with no pitch sweep.
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    const phase=2*Math.PI*t;
    const attack=(seed/2147483648-1)*.31+.22*Math.sin(phase*2140);
    data[i]=Math.min(1,t/.00065,(.052-t)/.005)*(
     attack*Math.exp(-420*t)+.31*Math.sin(phase*970)*Math.exp(-185*t)+
     .38*Math.sin(phase*370)*Math.exp(-120*t))
   }
  }
  return data
 }
 // Browsers without Web Audio use the same two samples as mono PCM.
 function fallback(warning,rate,gain){
  if(!samples[warning]){
   const data=sample(warning),size=data.length*2,bytes=new Uint8Array(44+size);
   const view=new DataView(bytes.buffer);
   bytes.set(new TextEncoder().encode('RIFF    WAVEfmt '));
   bytes.set([16,0,0,0,1,0,1,0],16);
   bytes.set([2,0,16,0,100,97,116,97],32);
   for(const [offset,value] of [[4,size+36],[24,hz],[28,hz*2],[40,size]])view.setUint32(offset,value,true);
   data.forEach((v,i)=>view.setInt16(44+i*2,v*32767,true));
   samples[warning]=new Audio('data:audio/wav;base64,'+btoa(String.fromCharCode(...bytes)))
  }
  const a=voice(samples[warning],gain,rate);
  return {stop(){a.pause();voices.delete(a)}}
 }
 function cue(warning=false,rate=1,gain=1){
  if(muted||!fxVolume)return;
  if(context===null)return fallback(warning,rate,gain);
  if(!context){
   try{
    context=new AudioContext({latencyHint:'interactive'});
    bus=context.createGain();bus.gain.value=fxVolume;bus.connect(context.destination)
   }catch{context=null;return fallback(warning,rate,gain)}
  }
  if(context.state==='suspended')context.resume().catch(()=>{});
  const source=context.createBufferSource();
  if(!samples[warning]){
   const data=sample(warning);
   samples[warning]=context.createBuffer(1,data.length,hz);
   samples[warning].copyToChannel(data,0)
  }
  source.buffer=samples[warning];
  source.playbackRate.value=rate;
  if(gain===1)source.connect(bus);
  else{
   const level=context.createGain();level.gain.value=gain;source.connect(level);level.connect(bus)
  }
  source.start();
  return source
 }
 function correct(on=true){
  warningSource?.stop();warningSource=null;
  if(on&&!paused)warningSource=cue(true)
 }
 // Press-and-hold controls capture their pointers and may never dispatch a click.
 // Other controls commit on click, after their handler (including mute / resume).
 const heldUI='#fire,#scope,#rise,#lower,#drivePad,#runSprint';
 for(const kind of ['pointerdown','click']){
  addEventListener(kind,e=>{
   if(!e.isTrusted||e.button!==0)return;
   const el=e.target.closest?.('button,a[href],summary,input:not([type=checkbox]),textarea,#radar,#drivePad');
   if(!el||el.matches(':disabled,[aria-disabled=true]'))return;
   if((kind==='pointerdown')!==!!el.closest(heldUI))return;
   press={event:e,rate:1}
  },true);
  addEventListener(kind,e=>{
   if(press?.event!==e)return;
   const rate=press.rate;press=null;cue(false,rate)
  })
 }
 addEventListener('change',e=>{
  if(e.isTrusted&&e.target.matches?.('select,input[type=checkbox]'))cue()
 });
 function play(name,gain=1,rate=1){
  // Some actions already request a click. Preserve their pitch and emit it once.
  if(name==='click'&&press?.event.eventPhase){press.rate=rate;return}
  if(name==='click')return cue(false,rate,gain);
  if(muted||!fxVolume||!pool[name])return;
  voice(pool[name],gain,rate)
 }
 function voice(clip,gain,rate){
  if(voices.size>=12){const first=voices.values().next().value;first.pause();voices.delete(first)}
  const a=clip.cloneNode();a.volume=gain*fxVolume;a.playbackRate=rate;a.preservesPitch=false;voices.add(a);
  a.onended=()=>voices.delete(a);
  a.play().catch(()=>voices.delete(a));return a
 }
 function hum(on,level,rate=1){
  if(!pool.plane)return;
  engine??=pool.plane;engine.loop=true;engine.volume=level*fxVolume;engine.preservesPitch=false;
  if(abs(engine.playbackRate-rate)>.025)engine.playbackRate=rate;
  if(muted||!fxVolume||!on){if(!engine.paused)engine.pause()}
  else if(engine.paused)engine.play().catch(()=>{})
 }
 let music=true;
 try{music=localStorage.getItem('burst.music')!=='off'}catch{}
 function sync(){
  const a=pool.theme;if(!a)return;
  a.loop=true;a.volume=(calling?.085:.19)*bgmVolume;
  if(muted||paused||!music||!bgmVolume){a.pause();return}
  if(a.paused)a.play().catch(()=>{})
 }
 function stop(){correct(false);for(const a of voices)a.pause();voices.clear();hum(false,0);pool.theme?.pause()}
 function levels(fx,bgm){
  fxVolume=fx;bgmVolume=bgm;
  if(bus)bus.gain.value=muted?0:fxVolume;
  if(!fxVolume)correct(false);
  sync()
 }
 function toggle(){
  muted=!muted;
  if(bus)bus.gain.value=muted?0:fxVolume;
  if(muted)stop();else sync()
 }
 return {play,hum,stop,sync,levels,correct,toggle,get music(){return music},toggleMusic(){music=!music;try{localStorage.setItem('burst.music',music?'on':'off')}catch{}sync()},get muted(){return muted}}
})();
let now=0,paused=false,mode='rpg',night=0,score=0,combo=0,streakUntil=0;
let hero,plane,shade,fx,grounded=true,yaw=azimuth,pitch=.067,arm=6.15,camLift=0;
let joyX=0,joyY=0,drag,fireHeld=false,aimHeld=false,zoom=0,planeLook=0;
let armor,skin='mech',plant=null,phone=false,touchLift=0,closeUp=0;
let firstPerson=false,viewModel,lookUntil=0,carBoom=1;
function togglePerspective(){
 if(paused||busy())return;
 firstPerson=!firstPerson;
 carBoom=camRatio=1;camLift=player.z;
 // Make an immediate second tap use the new reticle ray.
 renderGame(0);paintUI()
}
const pilots={mech:'白隼',ace:'赤翼',cat:'爆米猫'},crew={};
const onWheels=()=>!!armor?.active;
const onFoot=()=>!inAir()&&!onWheels();
const PLANT_TIME=.94;
const reloadTime=()=>mode==='tank'?1.12:mode==='ifv'?.195:RELOAD;
function setPilot(id){
 if(!pilots[id])return;
 if(hero)scene.remove(hero.root,plane.root);
 skin=id;
 if(!crew[id])crew[id]={hero:Toys.hero(id),plane:Toys.plane(id)};
 ({hero,plane}=crew[id]);scene.add(hero.root,plane.root);
 try{localStorage.setItem('burst.pilot.v2',skin)}catch{}
}
let aimTurn=0,camRatio=1,kick=0,shake=0,flash=0,readyAt=0,airReady=0,gunPitch=0;
let heading=0,bank=0,climb=0,throttle=0,maneuver=0,jetTurns=0;
let calling=null,drop=null,clean=false,best=0;
const inAir=()=>mode==='plane';
const busy=()=>!!calling;
const MAX_PINS=12,RELOAD=.64;
let airMode='missile';
const payloads=['missile','nuke','piano','atom'];
const airInterval=.34;
const airLoaded=()=>airReady-now<=1e-8;
const rapidAir=()=>airMode==='missile'||airMode==='nuke';
const airborne=[],loadTime={nuke:airInterval,missile:airInterval,piano:1.75,atom:2},nextAir={nuke:0,missile:0,piano:0,atom:0};
try{best=Math.max(Number(localStorage.getItem('burst.best.v1'))||0,0)}catch{}
function recordBest(){
 if(wallet.developer||score<=best)return;
 best=score;try{localStorage.setItem('burst.best.v1',String(score))}catch{}
}
function home(){
 player.copy(HOME);player.z=height(player.x,player.y);
 velocity.set(0,0,0);grounded=true;yaw=azimuth;pitch=.067;camLift=player.z;arm=6.15;lastYaw=yaw;
 planeLook=zoom=aimTurn=closeUp=0;camRatio=1;gunPitch=pitch
}
function initPlay(){
 home();
 try{const saved=localStorage.getItem('burst.pilot.v2');if(Object.hasOwn(pilots,saved))skin=saved}catch{}
 setPilot(skin);shade=shadowDisk(1.62,1.83);fx=makeBursts(scene);
 armor=makeArmor(scene);armor.reset();life=makeLife(scene);scars.init(scene);signs.init();quest.init();battery=makeSalvo(scene,armor.launcher);
 camera.fov=57;
 bindControls()
}
function clearPlay(){
 const vehicle=armor.active,from=(inAir()?jet:vehicle?.pos||player).clone();
 const facing=vehicle?.yaw;
 sound.stop();releaseInput();battery.reset();fx.clear();restoreWorld();scars.clear();hydro.reset();quest.reset();
 rockets.forEach(a=>scene.remove(a.mesh));charges.forEach(a=>scene.remove(a.mesh));
 for(const d of airborne)scene.remove(d.mesh);
 airborne.length=0;for(const type of payloads)nextAir[type]=0;
 pianos.reset();atomic.reset();
 marks.length=rockets.length=charges.length=0;
 signs.reset();armor.reset();life.reset();plant=calling=drop=null;phone=false;score=combo=shake=flash=kick=readyAt=airReady=streakUntil=0;
 completed.clear();clean=false;velocity.set(0,0,0);grounded=true;
 zoom=aimTurn=closeUp=0;camRatio=1;gunPitch=pitch;lastYaw=yaw;
 let moved=false;
 if(vehicle&&armor.restoreRide(mode,from,facing,yaw)){
  player.copy(armor.active.pos);moved=player.distanceTo(from.clone().setZ(player.z))>.1
 }else if(!inAir()){
  if(vehicle)mode='rpg';
  const p=safeFloor(from.x,from.y);
  if(p){
   player.copy(p);moved=hypot(p.x-from.x,p.y-from.y)>.1;
   if(!moved)player.z=shelter.floor(p.x,p.y,from.z)
  }
  else{player.copy(from);rescuePlayer();moved=true}
  camLift=player.z
 }
 resetUI();setPause(false);renderGame(0);paintUI();
 announce(moved?'原位置已恢复建筑，已移到旁边的空地':'已在原地复原校园')
}
// Search around the requested world point, never around the old launch site.
function safeFloor(x,y){
 for(let ring=0;ring<95;ring++){
  const radius=ring<10?ring*.6:6+(ring-10)*1.75,n=ring?min(160,ring*8):1;
  for(let j=0;j<n;j++){
   const u=x+radius*sin(j*2*PI/n),v=y+radius*cos(j*2*PI/n);
   if(!outskirts.contains(u,v,1.1)||solidAt(u,v)||armor.blocks(u,v,.51))continue;
   const z=height(u,v);
   if(walkable(u,v,z))return new V(u,v,z)
  }
 }
 return null
}
function relocate(p){

 armor.park();sound.hum(false,0);cancelPlant();phone=false;
 if(inAir())yaw=heading;
 mode='rpg';player.copy(p);camLift=p.z;velocity.set(0,0,0);grounded=true;
 kick=zoom=aimTurn=closeUp=0;arm=6.15;camRatio=1;pitch=gunPitch=.015;
 fireHeld=aimHeld=false;drag=null;readyAt=now
}
function warp(x,y){
 if(campusRun.active||papers.active)return false;
 if(calling||!Number.isFinite(x+y))return false;
 const p=safeFloor(x,y);if(!p)return false;
 relocate(p);releaseInput();renderGame(0);paintUI();
 announce(hypot(x-p.x,y-p.y)>.8?'目标点有障碍，已抵达附近空地':'已抵达所选位置');
 return true
}
function choose(next,parked=false){
 if(paused||calling)return;
 if(papers.active&&next==='plane'){announce('请先完成送报或在赚金币页结束接单');return}
 if(campusRun.active&&(next==='plane'||next==='c4')){announce('校园跑中 · 先在赚金币页结束本次跑步');return}

 cancelPlant();phone=false;fireHeld=aimHeld=false;
 if(next===mode)return;
 if(onWheels()){
  if(!armor.leave(player)){announce('这里空间不足，请开到空地下车');return}
  camLift=player.z;grounded=true;velocity.set(0,0,0);pitch=.02;mode='rpg'
 }
 if(inAir()){
  const p=safeFloor(jet.x,jet.y);
  if(!p){announce('下方没有合适的落点');return}
  relocate(p)
 }
 if(next==='salvo'||next==='tank'||next==='ifv'){
  if(!armor.enter(next,player,yaw,parked)){thumbs.update();announce('附近空间不足，请换一处空地');return}
  yaw=armor.active.yaw;pitch=next==='salvo'?-.135:next==='tank'?-.06:.02;velocity.set(0,0,0)
 }else if(next==='plane'){
  heading=yaw;throttle=39;bank=climb=maneuver=jetTurns=planeLook=0;
  jet.set(player.x,player.y,128);
  if(!outskirts.contains(jet.x+sin(heading)*115,jet.y+cos(heading)*115,30))
   heading=atan2(560-jet.x,-615-jet.y);
  velocity.set(0,0,0);player.z=height(player.x,player.y);grounded=true;
  sound.hum(true,.27)
 }
 sound.play('click',.58);zoom=aimTurn=0;readyAt=now;gunPitch=pitch;
 mode=next;campusRun.changed();drag=null;toastUntil=0;carBoom=camRatio=1;lookUntil=0;
 // A second finger may press a direction before the next animation frame.
 thumbs.update()
}
function interact(){
 if(paused||calling||plant)return;
 if(campusRun.active){campusRun.swap();return}
 if(phone){dial();return}
 if(!onFoot()){choose('rpg');return}
 const near=armor.nearby(player);
 const found=charges.findIndex(c=>player.distanceTo(c.mesh.position)<2.45);
 if(near&&(mode!=='c4'||found<0)){choose(near,true);return}
 if(found>=0){
  scene.remove(charges.splice(found,1)[0].mesh);sound.play('click',.75);
  announce('已回收一枚 C4',1.1);return
 }
 if(signs.nearWall(player)){setPause(true);quest.page('wall');return}
 if(letter.near(player)){setPause(true);quest.page('author');return}
 const pet=life.interact(player);
 if(pet){announce(pet);quest.pet();return}
 announce('靠近动物、载具或已安装的装置按 F 互动',2)
}
function jump(){
 if(campusRun.ride)return;
 if(!paused&&!busy()&&onFoot()&&grounded&&!phone){
  cancelPlant();grounded=false;
  const forward=held('KeyW')-held('KeyS')+joyY,side=held('KeyD')-held('KeyA')+joyX;
  const direction=F(yaw);
  if(hypot(forward,side)>.08)direction.multiplyScalar(forward).addScaledVector(right(yaw),side).normalize();
  velocity.z=shelter.jumpSpeed(player,direction)
 }
}
function walkable(x,y,z,feet){
 if(!outskirts.contains(x,y,1))return false;
 for(const [dx,dy] of [[0,0],[.32,0],[-.32,0],[0,.32],[0,-.32]]){
  if(solidAt(x+dx,y+dy,1.65,feet)||abs(height(x+dx,y+dy)-z)>.85)return false
 }
 return true
}
function rescuePlayer(){
 if(paused||busy()||inAir())return;
 campusRun.skip();
 if(onWheels()){
  announce(armor.rescue()?'已把载具移到附近空地':'请尝试倒车离开');return
 }
 cancelPlant();
 for(let d=1;d<=90;d+=1.5)for(let i=0;i<48;i++){
  const x=player.x+d*sin(i*PI/24),y=player.y+d*cos(i*PI/24),z=height(x,y);
  if(walkable(x,y,z)&&!armor.blocks(x,y,.56)){
   player.set(x,y,z);camLift=z;grounded=true;velocity.set(0,0,0);announce('已返回附近空地');return
  }
 }
 home()
}
function drive(dt){
 const side=clamp(held('KeyD')-held('KeyA')+joyX,-1,1);
 const gas=clamp(held('KeyW')-held('KeyS')+joyY,-1,1);
 const look=held('ArrowRight')-held('ArrowLeft'),tilt=held('ArrowUp')-held('ArrowDown');
 if(inAir()){

  const turn=clamp(side+look,-1,1);
  const elevate=clamp(held('Space')-max(held('ControlLeft'),held('ControlRight'),held('KeyC'))+touchLift,-1,1);
  if(maneuver<=0&&!outskirts.contains(jet.x,jet.y,72)){
   maneuver=1;jetTurns=atan2(545-jet.x,-620-jet.y);announce('飞到地图边缘，自动返航')
  }
  const auto=angle(jetTurns-heading);
  bank=decay(bank,maneuver?clamp(auto*2,-1,1):turn,5.3,dt);
  if(maneuver&&abs(auto)<.24)maneuver=0;
  heading+=bank*dt*(maneuver?1.72:1.09);
  throttle=decay(throttle,maneuver?37:gas>0?39+gas*34:39+gas*23,2.25,dt);
  climb=decay(climb,elevate*32,4,dt);
  jet.x+=sin(heading)*throttle*dt;jet.y+=cos(heading)*throttle*dt;
  jet.z=clamp(jet.z+climb*dt,81,215);
  return
 }
 if(calling)return;
 if(onFoot()&&damagedSpans&&downBridge(bridgeAt(player.x,player.y),player.x,player.y))rescuePlayer();
 if(plant&&(abs(side)+abs(gas)>.08))cancelPlant();
 if(plant)return;
 if(onWheels()){
  yaw+=look*dt*1.84;pitch=clamp(pitch+tilt*dt*1.06,-.48,.48);
  const car=armor.active,previous=car.yaw;
  if(look||drag||aimHeld||fireHeld)lookUntil=now+.6;
  armor.step(dt,side,gas,yaw,pitch);
  // Follow steering, but keep the sight independent during a manual pan.
  if(now>=lookUntil){
   yaw+=angle(car.yaw-previous);
   if(gas>0&&abs(car.speed)>2)yaw+=angle(car.yaw-yaw)*(1-exp(-dt*2.4));
   car.aim=yaw
  }
  return
 }
 yaw+=look*dt*1.84;pitch=clamp(pitch+tilt*dt*1.06,-.83,.84);
 // Full stick is a sustainable jog. Sprinting is deliberate in a timed run.
 const sprint=held('ShiftLeft')||held('ShiftRight')||(campusRun.active?held('RunSprint'):coarse&&hypot(joyX,joyY)>.92);
 const top=campusRun.active?(sprint?runWatch.sprint:runWatch.jog):(sprint?13:6.7);
 const speed=top*(1-.55*zoom)/max(1,hypot(gas,side));
 let dx,dy;
 if(campusRun.ride){
  const v=campusRun.steer(dt,side,gas,look);
  dx=sin(campusRun.heading)*v;dy=cos(campusRun.heading)*v
 }else{
  dx=(sin(yaw)*gas+cos(yaw)*side)*speed;dy=(cos(yaw)*gas-sin(yaw)*side)*speed
 }
 velocity.x=decay(velocity.x,dx,grounded?13:6,dt);velocity.y=decay(velocity.y,dy,grounded?13:6,dt);
 const nx=player.x+velocity.x*dt,ny=player.y+velocity.y*dt,z=height(player.x,player.y);
 const steps=max(1,Math.ceil(hypot(nx-player.x,ny-player.y)/.17)),sx=(nx-player.x)/steps,sy=(ny-player.y)/steps;
 for(let k=0;k<steps;k++){
  const x=player.x+sx,y=player.y+sy;
  if(walkable(x,player.y,height(player.x,player.y),player.z)&&!armor.blocks(x,player.y))player.x=x;else velocity.x=0;
  if(walkable(player.x,y,height(player.x,player.y),player.z)&&!armor.blocks(player.x,y))player.y=y;else velocity.y=0
 }
 const floor=shelter.floor(player.x,player.y,player.z);
 const headroom=shelter.ceiling(player.x,player.y,player.z)-shelter.head;
 velocity.z-=18*dt;player.z+=velocity.z*dt;
 if(velocity.z>0&&player.z>headroom){player.z=headroom;velocity.z=0}
 if(player.z<=floor||grounded&&player.z-floor<.75){velocity.z=0;grounded=true;player.z=floor}
 else grounded=false
}
function aimAt(){
 const ray=new T.Raycaster();
 ray.setFromCamera({x:0,y:0},camera);
 const hit=quest.pick(ray.ray.origin,ray.ray.direction,365);
 const point=hit?hit.point:ray.ray.at(310,new V());
 return {point,hit}
}
function launch(){
 const {point,hit}=aimAt(),mounted=onWheels();
 const pivot=mounted?armor.shoot():player.clone().addScaledVector(right(yaw),.7);
 if(!mounted){
  pivot.z+=1.25;
  aimTurn=clamp(angle(atan2(point.x-player.x,point.y-player.y)-yaw),-1.24,1.24)
 }
 const eye=mounted?armor.active.pos.clone().addScaledVector(Z,1.88):player.clone().addScaledVector(Z,1.3);
 const reach=pivot.clone().sub(eye),wall=quest.pick(eye,reach.clone().normalize(),reach.length());
 if(wall)pivot.lerpVectors(eye,wall.point,.78);
 const dir=(wall?wall.point:point).clone().sub(pivot).normalize();
 const block=wall||quest.pick(pivot,dir,min(360,pivot.distanceTo(point)+.45));
 const end=block?block.point:point;
 const mesh=Toys.rocket();mesh.position.copy(pivot).addScaledVector(dir,min(.88,pivot.distanceTo(end)*.45));
 mesh.quaternion.setFromUnitVectors(Y,dir);mesh.scale.setScalar(mode==='ifv'?.61:mode==='tank'?1.68:1.37);
 const contact=block||hit,attr=contact?.object?.geometry?.attributes?.color;
 const normal=contact?.face?contact.face.normal.clone().transformDirection(contact.object.matrixWorld):dir.clone().negate();
 if(normal.dot(dir)>0)normal.negate();
 const surface=attr&&contact?.face?new T.Color().fromBufferAttribute(attr,contact.face.a):null;
 scene.add(mesh);rockets.push({mesh,dir,end,valid:!!contact,type:mode,normal,surface,host:faceSite(contact)});
 gunPitch=Math.asin(clamp(dir.z,-1,1));kick=mode==='ifv'?.24:1;
 shake=max(shake,mode==='tank'?.14:mode==='ifv'?.021:.045);
 sound.play(mounted?'cannon':'rocket',mode==='ifv'?.29:.77,mode==='ifv'?1.76:1);
 readyAt=now+reloadTime()
}
function cancelPlant(){
 if(!plant)return;
 if(plant.mesh)scene.remove(plant.mesh);
 plant=null;fireHeld=false;announce('安装已取消',.84)
}
function startPlant(){
 if(plant)return;

 if(!grounded||held('KeyW')||held('KeyA')||held('KeyS')||held('KeyD')||hypot(joyX,joyY)>.1){
  announce('站稳后长按安装',1);return
 }
 // Place the toy in arm’s reach. The icon sequence is an animation only.
 const d=F(yaw),pos=player.clone().addScaledVector(d,1.12);
 if(armor.blocks(pos.x,pos.y)){announce("请离载具远一点");return}
 const ray=pick(player.clone().addScaledVector(Z,.92),d,1.38);
 const normal=Z.clone();
 if(ray?.face&&ray.object){
  normal.copy(ray.face.normal).transformDirection(ray.object.matrixWorld);
  if(normal.dot(d)>0)normal.negate();
  if(ray.distance<.57||abs(normal.z)>.56){announce('请退半步，选一块平整表面');return}
  pos.copy(ray.point).addScaledVector(normal,.018);
 }else{
  const surface=(x,y)=>shelter.floor(x,y,player.z);
  if(!cellAt(pos.x,pos.y)||solidAt(pos.x,pos.y,1.65,player.z)||abs(surface(pos.x,pos.y)-player.z)>.65){
   announce('请换到平坦的地面');return
  }
  normal.set(surface(pos.x-.31,pos.y)-surface(pos.x+.31,pos.y),surface(pos.x,pos.y-.31)-surface(pos.x,pos.y+.31),.62).normalize();
  pos.z=surface(pos.x,pos.y)+.022;
 }
 if(charges.some(a=>pos.distanceTo(a.mesh.position)<1.05)){
  announce('这里已经装过了，换个位置吧');return
 }
 velocity.set(0,0,0);aimHeld=false;toastUntil=0;
 const target=new T.Quaternion();
 const up=abs(normal.z)<.56?Z:d;
 const side=new V().crossVectors(up,normal).normalize();
 target.setFromRotationMatrix(new T.Matrix4().makeBasis(side,new V().crossVectors(normal,side),normal));
 plant={start:now,progress:0,pos,yaw,target,stage:0,wall:abs(normal.z)<.56};
 sound.play('place',.54,1.38)
}
function tickPlant(){
 if(!plant)return;
 plant.progress=clamp((now-plant.start)/PLANT_TIME,0,1);
 const t0=plant.progress,stage=t0>=1?4:t0>=.65?3:t0>=.45?2:t0>=.25?1:0;
 if(stage!==plant.stage){plant.stage=stage;sound.play(stage===1||stage===4?'arm':'click',.55,stage===4?.92:1.15)}
 if(plant.progress<.8)return;
 if(!plant.mesh){
  plant.mesh=Toys.charge();scene.add(plant.mesh);
  const device=firstPerson&&viewModel?.held()||hero.device;
  plant.origin=device.getWorldPosition(new V());
  plant.rotation=device.getWorldQuaternion(new T.Quaternion());
  plant.size=device.getWorldScale(new V()).x
 }
 const {mesh,origin,rotation,pos,target}=plant,t=ease((plant.progress-.8)*5);
 mesh.position.lerpVectors(origin,pos,t);mesh.position.z+=sin(t*PI)*.062;mesh.quaternion.slerpQuaternions(rotation,target,t);
 mesh.scale.setScalar(mix(plant.size,.84,t));
 if(plant.progress<1)return;
 charges.push({mesh,at:now,wall:plant.wall});plant=null;
 fireHeld=false;readyAt=now+.09;
 announce(coarse?'已安装，点电话打开遥控器':'已安装，按 E 拿出手机',1.35)
}
function handset(){
 if(!onFoot()||paused||busy()||plant)return;
 if(!charges.length){choose('c4');announce('先长按安装一枚 C4');return}
 if(phone){dial();return}
 choose('c4');phone=true;aimHeld=fireHeld=false;
 toastUntil=0;sound.play('click',.58)
}
function dial(){
 if(paused||busy()||!phone||!charges.length)return;
 phone=false;mode='c4';fireHeld=aimHeld=false;
 const center=charges[0].mesh.position.clone();
 calling={start:now,initial:charges.length,focus:center,last:0,yaw};
 sound.play('dial',.47)
}
function impact(hit,dir,type){
 const g=hit.object?.geometry,attr=g?.attributes?.color;
 const tint=attr&&hit.face?new T.Color().fromBufferAttribute(attr,hit.face.a):null;
 const n=hit.face?hit.face.normal.clone().transformDirection(hit.object.matrixWorld):dir.clone().negate();
 if(n.dot(dir)>0)n.negate();
 blast(hit.point,type,n,tint,faceSite(hit));
 return n
}
function switchPayload(requested){
 if(!inAir()||paused)return;
 airMode=payloads.includes(requested)?requested:payloads[(payloads.indexOf(airMode)+1)%payloads.length];
 airReady=nextAir[airMode];
 sound.play('click',.48);fireHeld=false
}
function lead(){return jet.z*clamp(.51+planeLook,.32,.76)}
function targetBelow(){
 dropPoint.copy(jet).addScaledVector(F(heading),lead());
 // Aim at the static surface. Moving props are intersected during flight.
 const h=pick(dropPoint,new V(0,0,-1),jet.z+40);
 dropPoint.z=h?h.point.z:height(dropPoint.x,dropPoint.y)
}
function launchBomb(){
 if(airMode==='piano'){
  targetBelow();pianos.release(dropPoint,heading,true);return
 }
 const type=airMode,atom=type==='atom',heavy=type==='nuke'||atom;
 if(atom){
  wallet.refresh();
  if(!wallet.atom){front.offerAtom();return}
 }
 targetBelow();
 if(atom&&!outskirts.contains(dropPoint.x,dropPoint.y,1)){announce('落点超出地图，请先转向');return}
 const end=dropPoint.clone(),origin=plane.release(atom?'nuke':type);
 const mesh=heavy?Toys.bomb():Toys.rocket();
 mesh.position.copy(origin);mesh.scale.setScalar(atom?3.95:heavy?2.6:2.05);
 const duration=heavy?.93:.47;
 const shot={start:now,mesh,origin,end,heading,duration,type};
 airborne.push(shot);if(heavy)drop=shot;
 if(atom)atomic.launch();
 // Standard rounds have a firing cadence, not a separate reload cycle.
 nextAir[type]=airReady=now+loadTime[type];
 scene.add(mesh);sound.play(heavy?'click':'rocket',heavy?.66:.45,heavy?.95:1.35)
}
function tickAir(dt){
 for(let j=airborne.length-1;j>=0;j--){
  const d=airborne[j],t=clamp((now-d.start)/d.duration,0,1),p=d.mesh.position;
  if(d.type==='piano'){
   if(pianos.tick(d,t,dt)){airborne.splice(j,1);scene.remove(d.mesh)}
   continue
  }
  const q=d.origin.clone().lerp(d.end,t);
  const heavy=d.type==='nuke'||d.type==='atom';
  if(heavy)q.z=mix(d.origin.z,d.end.z,t*t);
  const dir=q.clone().sub(p),step=dir.length();
  if(step<1e-6&&t<1)continue;
  dir.normalize();
  const hit=quest.pick(p,dir,step+.04,.001);
  d.mesh.quaternion.setFromUnitVectors(Y,dir);p.copy(hit?.point||q);
  fx.trail(p,heavy?'nuke':'salvo');
  if(t>=1||hit){
   airborne.splice(j,1);scene.remove(d.mesh);if(drop===d)drop=null;
   if(hit)impact(hit,dir,d.type);
   else if(outskirts.contains(q.x,q.y,1)){
    const ground=height(q.x,q.y);
    if(abs(q.z-ground)<.5)blast(q,d.type);
    else if(d.type==='atom')blast(q.setZ(ground),d.type)
   }
  }
 }
}
function action(){
 if(paused||busy()||campusRun.active)return;
 if(mode==='salvo'){battery.fire();return}
 if(phone){dial();return}
 if(inAir()){
  if(airLoaded())launchBomb();
  else if(airMode==='piano')pianos.playBeat();
  return
 }
 if(now<readyAt)return;
 if(mode==='c4')startPlant();else launch()
}
function blast(pos,type,normal=Z,surface,host){
 const atom=type==='atom',nuke=type==='nuke'||atom,isC4=type==='c4';
 const echo=type==='encore',piano=type==='piano'||echo;
 const radius=atom?34:nuke?19:echo?9.8:piano?16:type==='missile'?8:isC4?9:type==='salvo'?6.8:type==='ifv'?2.4:type==='tank'?6.3:4.2;
 if(atom)atomic.impact(pos);
 const {points,count,spans}=collapse(pos,radius,type,normal,surface,host);
 const water=(outskirts.kind(pos.x,pos.y)===2||downBridge(bridgeAt(pos.x,pos.y),pos.x,pos.y))&&
  min(abs(pos.z+.8),abs(pos.z+3.8))<.19;
 if(water)hydro.blast(pos,type,radius);
 else scars.blast(pos,radius,type);
 const pet=life.flee(pos,radius,type);
 for(const a of charges){
  const p=a.mesh.position;
  if(!a.wall||fallen[cellAt(p.x,p.y)*4]){p.z=shelter.floor(p.x,p.y,p.z)+.022;a.wall=false;a.mesh.quaternion.identity()}
 }
 const goal=quest.hit(pos,radius,type);
 const deckHit=!spans&&markBridge(pos,type);
 if(deckHit&&!echo&&now>=bridgeNoticeAt){
  announce('桥面已留痕 · 可用 C4、对地导弹、钢琴或原子弹断桥',2.4);bridgeNoticeAt=now+10
 }
 signs.blast(pos,radius,type);
 if(!piano){
  // Keep the cloud below the flight path, even at lower cruising heights.
  const cloud=atom?clamp((jet.z-pos.z)*.62,35,76):52;
  fx.blast(pos,nuke?cloud:type==='salvo'?10:radius*1.23,atom?'nuke':type)
 }
 const stone=!water&&(host||spans||deckHit||pos.z>baseHeight(pos.x,pos.y)+.54||outskirts.kind(pos.x,pos.y)===1);
 if(type==='piano'){
  sound.play('boom',.48,.72);
  sound.play('pianoCrash',.89,.94+Math.random()*.12)
 }
 else if(!echo)sound.play(nuke?'nuke':stone||isC4||type==='tank'||type==='salvo'||type==='missile'?'blast':'boom',
  nuke?.89:isC4?.74:type==='salvo'?.42:type==='ifv'?.21:.57,type==='ifv'?1.38:type==='tank'?.86:.89+.18*Math.random());
 if(stone)sound.play('concrete',piano?.2:type==='ifv'?.28:type==='salvo'?.36:.55,.78+Math.random()*.32);
 shake=max(shake,nuke?1.68:echo?.12:piano?.36:isC4?.22:type==='salvo'?.11:type==='ifv'?.026:.095);flash=max(flash,nuke?.12:echo?.018:piano?.05:isC4?.045:type==='salvo'?.012:type==='ifv'?0:.016);
 marks.push({x:pos.x,y:pos.y,radius:atom?atomic.range:radius});
 if(points||count||goal||pet){
  combo=now<streakUntil?min(8,combo+1):1;streakUntil=now+3.25;
  const gain=round(points*(1+.15*(combo-1)))+goal+(pet?.points||0);
  score+=gain;
  recordBest()
  const before=completed.size;completed.add(type==='missile'||piano||atom?'nuke':type);
  popScore(gain,combo,before<6&&completed.size===6);
  if(pet)ui.streak.textContent=pet.name+' 互动 +'+pet.points
 }
 quest.after(type,spans,count)
}
function tickActions(dt){
 battery.step(dt);tickPlant();zoom=decay(zoom,aimHeld&&!busy()&&!phone&&!plant?1:0,14,dt);
 for(let i=rockets.length-1;i>=0;i--){
  const {mesh,dir,end,valid,type,normal,surface,host}=rockets[i];
  const left=mesh.position.distanceTo(end),step=dt*(type==='ifv'?175:type==='tank'?128:84);
  mesh.position.addScaledVector(dir,min(step,left));fx.trail(mesh.position,'rpg');
  if(left<=step){
   scene.remove(mesh);rockets.splice(i,1);
   if(valid&&end.z<95&&end.z> -32)blast(end,type,normal,surface,host);else announce('超出射程，瞄准近处的模型',1.2)
  }
 }
 if(calling){
  const age=now-calling.start;
  if(charges.length&&age>=1.17+min(.24,1.85/calling.initial)*(calling.initial-charges.length)){
   const a=charges.shift();scene.remove(a.mesh);calling.last=now;
   blast(a.mesh.position,'c4')
  }
  if(!charges.length&&now-calling.last>1.68)calling=null
 }
 tickAir(dt);
 pianos.advance(dt);
 atomic.update();
 pianoFX.update(dt);
 if(fireHeld&&mode!=='salvo'&&mode!=='c4'){
  if(inAir()){
   if(rapidAir()&&airLoaded())action()
  }else if(now>=readyAt)action()
 }
 aimTurn=decay(aimTurn,0,3.9,dt);kick=decay(kick,0,8,dt);gunPitch=decay(gunPitch,pitch,4,dt);
 shake=decay(shake,0,6,dt);flash=decay(flash,0,5,dt);
 fx.update(dt);hydro.update(dt);updateDamage(dt);signs.update(dt)
}
function liftForTerrain(origin,offset){
 let lift=offset.z;
 for(let i=2;i<=18;i++){
  const t=i/18;
  const x=origin.x+offset.x*t,y=origin.y+offset.y*t,h=height(x,y);
  if(h+.42>origin.z+t*lift)lift=max(lift,(h+.42-origin.z)/t)
 }
 offset.z=min(offset.z+7,lift)
}
const eyeHeight=()=>onWheels()?(mode==='salvo'?2.53:2.16):1.59;
function pilotView(dt){
 const air=inAir(),ride=onWheels();
 let pos,dir,fov;
 if(air){
  targetBelow();
  pos=jet.clone();
  // A downward-facing cockpit sight keeps the actual ground marker visible.
  dir=F(heading,-.83+.74*planeLook);
  fov=72-zoom*12
 }else{
  const pivot=ride?armor.active.pos:player;
  pos=pivot.clone();pos.z+=eyeHeight();
  if(!ride){
   closeUp=clamp(closeUp+(plant?2.75:-3.2)*dt,0,1);
   camLift=decay(camLift,player.z,grounded?24:15,dt);
   pos.z+=clamp(camLift-player.z,-.13,.06)-.54*ease(closeUp)
  }
  dir=F(yaw,mix(pitch,plant?.wall ? .01 : -.74,ease(closeUp)));
  fov=(ride?68:71)-zoom*32+kick*1.6
 }
 return {pos,at:pos.clone().addScaledVector(dir,30),fov}
}
// Reuse the actual toy meshes, with the same daylight and lighting as the world.
// They live in front of the lens and never enter world picking or collisions.
function cockpit(){
 const basis=new T.Quaternion().setFromAxisAngle(new V(1,0,0),-PI/2);
 const root=new T.Group(),models={};
 root.name='第一人称';scene.add(root);
 let current;
 function hand(model,grip,point){
  const palm=hero.root.getObjectByName(skin+' • '+grip).clone();
  const arm=hero.root.getObjectByName(skin+' • sleeve').clone();
  palm.visible=arm.visible=true;
  palm.scale.setScalar(1.48);palm.position.copy(point);
  const v=new V(),inv=new T.Quaternion();
  model.userData.reach=()=>{
   arm.position.set(.859,.552,-.917).sub(model.position)
      .applyQuaternion(inv.copy(model.quaternion).invert()).divide(model.scale);
   v.subVectors(arm.position,point);
   arm.scale.set(1.38,1.38,v.length()/.267);
   arm.quaternion.setFromUnitVectors(Z,v.normalize())
  };
  model.add(arm,palm)
 }
 function select(key){
  if(current)root.remove(current);
  if(!models[key]){
   const model=mode==='rpg'?hero.root.getObjectByName('Pop launcher').clone():
               mode==='c4'?Toys.charge():armor.cabin(mode);
   if(mode==='c4')hand(model,'cradle',new V(.492,-.057,.136));
   else if(mode==='rpg')hand(model,'gloves',new V(.065,.218,-.317));
   model.traverse(m=>{m.castShadow=m.receiveShadow=false});
   models[key]=model
  }
  current=models[key];current.visible=true;root.add(current)
 }
 function update(){
  root.visible=firstPerson&&!phone&&!busy()&&!plant?.mesh&&!campusRun.active;
  if(!root.visible)return;
  const key=onFoot()?mode+skin:mode;
  if(models[key]!==current||!current)select(key);
  const cone=Math.tan(camera.fov*PI/360),a=camera.aspect;
  root.position.copy(camera.position);root.quaternion.copy(camera.quaternion).multiply(basis);
  if(onFoot()){
   root.scale.set(.22*cone,.22,.22*cone);
   const walk=min(1,hypot(velocity.x,velocity.y)*.14)*(grounded?1:0),x=min(.72,a*.52);
   const bob=walk*.021*sin(now*15);
   if(mode==='rpg'){
    current.position.set(x-.27*zoom+walk*.025*sin(now*7.5),1.12-kick*.087,-.672+bob+kick*.05-.05*zoom);
    current.rotation.set(.12+kick*.06,0,.195-.12*zoom,'ZXY');
    current.scale.set(.833,.52,.833)
   }else{
    const t=plant?ease(plant.progress/.81):0;
    current.position.set(x*(1-t),1.12+t*.09,-.742+bob+.41*t);
    current.rotation.set(.795-.6*t,0,.12*(1-t));
    current.scale.set(.825,.825*cone,.825)
   }
   current.userData.reach()
  }else{
   root.scale.set(.23*cone*a,.23,.23*cone);
   current.position.z=-.042*kick-.086*zoom;
   current.rotation.y=inAir()?bank*.078:armor.active.roll*.42;
   current.userData.instruments(a)
  }
 }
 update.held=()=>current===models['c4'+skin]&&root.visible?current:null;
 return update
}
function groundCamera(dt){
 camLift=decay(camLift,player.z,grounded?20:11,dt);
 const under=shelter.ceiling(player.x,player.y,player.z);
 if(under<Infinity)camLift=min(camLift,under-2.13);
 closeUp=clamp(closeUp+(plant?2.75:-3.2)*dt,0,1);
 const kneel=ease(closeUp);
 const lookPitch=pitch;
 const facing=F(yaw,lookPitch),eye=player.clone();eye.z=camLift+1.8;
 const reach=mix(arm,4.5,zoom)*(camera.aspect<.87?1.44:1);
 const offset=right(yaw).multiplyScalar(campusRun.active?0:reach*clamp(camera.aspect*.237,.104,.411));
 offset.addScaledVector(F(yaw),-reach);
 offset.z=.057-clamp(lookPitch,-.83,.19)*reach*.94;
 liftForTerrain(eye,offset);
 offset.z=min(offset.z,under-.35-eye.z);
 let safe=1;
 for(let t=.07;t<1;t+=.034){
  const x=eye.x+t*offset.x,y=eye.y+t*offset.y;
  // A thin lamppost should not force a switch to first person.
  const z=eye.z+t*offset.z;
  const wide=cores.obstructed(x,y,z)&&((cores.obstructed(x-.65,y,z)&&cores.obstructed(x+.65,y,z))||(cores.obstructed(x,y-.65,z)&&cores.obstructed(x,y+.65,z)));
  const sheet=shelter.surface(x,y);
  if(wide||height(x,y)+.26>z||sheet&&z>=sheet.bottom-.25&&z<=sheet.top+.25){safe=max(.04,t-.05);break}
 }
 camRatio=min(safe,decay(camRatio,safe,8,dt));safe=camRatio;
 hero.root.visible=safe*reach>3.36;
 const pos=eye.addScaledVector(offset,safe),at=pos.clone().addScaledVector(facing,25);
 at.z-=max(0,offset.z-(.057-clamp(lookPitch,-.83,.19)*reach*.94))*safe*25/reach;
 if(kneel>0){
  const scale=camera.aspect<.85?1.57:1;
  const anchor=player.clone().addScaledVector(F(yaw),.4);
  anchor.z+=.91-.19*ease(((plant?.progress||0)-.77)*5);
  const side=right(yaw),close=player.clone().addScaledVector(side,2.86*scale).addScaledVector(F(yaw),-.53*scale);
  close.z+=.94+1.43*scale;
  const occluded=p=>{
   for(let i=1;i<=9;i++){
    const x=mix(player.x,p.x,i/9),y=mix(player.y,p.y,i/9);
    if(solidAt(x,y))return true
   }
   return false
  };
  if(occluded(close))close.addScaledVector(side,-5.72*scale);
  if(occluded(close))close.copy(player).addScaledVector(F(yaw),-1.65).addScaledVector(Z,3.7);
  close.z=min(close.z,under-.32);
  // Interpolate the two sight lines at the same distance so the hands remain in frame.
  const target=pos.clone().addScaledVector(facing,close.distanceTo(anchor));
  pos.lerp(close,kneel);at.copy(target.lerp(anchor,kneel));hero.root.visible=true
 }
 if(calling){
  const age=now-calling.start;
  const w=ease((age-.62)/.82)*(charges.length?1:1-ease((now-calling.last-1.03)/.65));
  const focus=calling.focus;
  if(charges.length)focus.lerp(charges[0].mesh.position,1-exp(-dt*5));
  const scale=1+max(0,.91-camera.aspect)*1.33;
  const dest=focus.clone().addScaledVector(F(calling.yaw+.19*age),-43*scale);
  dest.z+=(24+min(20,4*max(0,calling.initial-1)))*scale;
  pos.lerp(dest,w);at.lerp(focus.clone().addScaledVector(Z,6.3),w)
 }
 return {pos,at,fov:57+kick*3-zoom*23-kneel*16+pianos.frame(pos,at)}
}
const boomRay=new T.Raycaster();
function armorCamera(dt){
 const car=armor.active;
 const salvo=mode==='salvo';
 // Leave the bottom band for the touch loadout and keep the rear wheels
 // clear of the steering pad. Maintain the same centre sight direction.
 const touchWide=coarse&&camera.aspect>=1;
 const back=touchWide?(salvo?17.9+zoom*8:11.45+zoom*5):
  (camera.aspect<.87?(salvo?18:14):(salvo?12.1:9.8))-zoom*1.3;
 const eye=car.pos.clone().addScaledVector(Z,2.55);
 const desired=eye.clone().addScaledVector(F(yaw),-back);
 desired.z+=1.74-clamp(pitch+.115,-.45,.14)*back;
 if(salvo){
  desired.z+=2.68-.25*zoom+max(0,-pitch-.13)*1.65;
  desired.addScaledVector(right(yaw),(touchWide?2.62:camera.aspect>.9?3.24:1.21)+zoom*.91)
 }
 const viewOffset=desired.clone().sub(eye);
 liftForTerrain(eye,viewOffset);desired.copy(eye).add(viewOffset);
 if(salvo)desired.z=max(desired.z,car.pos.z+5.85+back*max(0,-pitch));
 // Sweep the final boom (including the high launcher offset and both sides
 // of the near plane). Pull in immediately, extend smoothly after a corner.
 const axis=right(yaw).multiplyScalar(.24),q=new V();
 const length=desired.distanceTo(eye),steps=Math.ceil(length/.31);
 let safe=1;
 for(let i=1;i<=steps;i++){
  q.lerpVectors(eye,desired,i/steps);
  const {x,y,z}=q,sheet=shelter.surface(x,y);
  if(cores.obstructed(x,y,z)||cores.obstructed(x+axis.x,y+axis.y,z)||
     cores.obstructed(x-axis.x,y-axis.y,z)||sheet&&z>=sheet.bottom-.24&&z<=sheet.top+.24||
     height(x,y)+.28>z){
   safe=max(0,(i-2)/steps);break
  }
 }
 carBoom=min(safe,decay(carBoom,safe,8,dt));
 // A thin roadside sign crossing the boom should not cause an abrupt
 // close-up or intercept the aim ray behind the car. signs.update restores it.
 boomRay.far=length*carBoom;
 boomRay.set(eye,q.subVectors(desired,eye).normalize());
 const panel=signs.pick(boomRay);
 if(panel)panel.object.parent.visible=false;
 const pos=eye.lerp(desired,carBoom);
 const at=pos.clone().addScaledVector(F(yaw,pitch),35);
 return {pos,at,fov:61-zoom*(touchWide?19:28)+kick*2}
}
function flightCamera(){
 const forward=F(heading);
 const fov=62-zoom*15;
 // Frame the landing behind the bomber without steering it or moving the target.
 const wide=front.steady?0:atomic.follow()*(1-zoom);
 const follow=front.steady?0:pianos.follow()*(1-zoom);
 const cone=Math.tan(fov*PI/360),tilt=.692-.48*planeLook+.165*follow;
 const distance=max(21.4,16/camera.aspect)*(.601/cone)*(1+.57*follow);
 const pos=jet.clone().addScaledVector(forward,-distance*cos(tilt));
 pos.z+=distance*sin(tilt);
 if(wide){
  pos.addScaledVector(forward,-93*wide);
  pos.z+=68*wide
 }
 const at=pos.clone().addScaledVector(forward,48);
 at.z-=48*mix(Math.tan(tilt+Math.atan((.375+.25*follow)*cone)),1.91,wide);
 targetBelow();
 return {pos,at,fov}
}
function renderGame(dt){
 const high=inAir();
 hero.root.visible=shade.visible=onFoot();
 hero.root.position.copy(player);hero.root.rotation.z=campusRun.ride?-campusRun.heading:-yaw-aimTurn;
 shade.position.set(player.x,player.y,shelter.floor(player.x,player.y,player.z)+.045);
 if(onFoot()){
  hero.animate(dt,hypot(velocity.x,velocity.y),grounded,campusRun.active?'run':calling||phone?'phone':plant?'plant':mode,gunPitch,kick,plant?.progress||0,zoom,{
   forward:velocity.x*sin(yaw)+velocity.y*cos(yaw),side:velocity.x*cos(yaw)-velocity.y*sin(yaw),
   turn:dt?clamp(angle(yaw-lastYaw)/dt,-7,7):0,vz:velocity.z,handoff:plant?.mesh
  });
  if(plant?.mesh)hero.device.visible=false
 }else closeUp=0;
 cycles.update(dt,campusRun.ride);
 lastYaw=yaw;armor.animate(dt,yaw,pitch);
 plane.root.visible=high;plane.root.position.copy(jet);
 plane.root.rotation.set(climb*.004,bank*.77,-heading,'ZXY');plane.animate(dt,throttle,airMode);
 const internal=firstPerson&&!busy();
 const {pos,at,fov}=internal?pilotView(dt):high?flightCamera():onWheels()?armorCamera(dt):groundCamera(dt);
 if(internal){hero.root.visible=plane.root.visible=shade.visible=false}
 if(shake>.002&&!front.steady){
  const amount=internal?min(.045,shake*.36):min(.23,shake);
  pos.x+=amount*sin(91*now);pos.z+=amount*cos(68*now);at.y+=amount*sin(34*now)
 }
 // Remove parked vehicles only while they block the view back to the pilot.
 for(const car of armor.list){
  let visible=car!==armor.active||!internal&&carBoom>(mode==='salvo'?.44:.35);
  if(!high&&car!==armor.active){
   const origin=onWheels()?armor.active.pos:player,dx=pos.x-origin.x,dy=pos.y-origin.y;
   const s=sin(car.yaw),c=cos(car.yaw);
   for(let i=1;i<=24;i++){
    const t=i/24,x=origin.x+dx*t-car.pos.x,y=origin.y+dy*t-car.pos.y;
    if(mix(origin.z+1.2,pos.z,t)>car.pos.z+2.58)continue;
    if(abs(c*x-s*y)<car.halfX+.12&&abs(s*x+c*y)<car.halfY+.09){visible=false;break}
   }
  }
  car.root.visible=car.shade.visible=visible
 }
 camera.near=internal?.094:high?1.2:.32;camera.position.copy(pos);camera.lookAt(at);camera.fov=fov;camera.updateProjectionMatrix();camera.updateMatrixWorld();
 if(internal&&!viewModel)viewModel=cockpit();
 viewModel?.();
 scene.fog.density=high?.00163:.0037;
 sky.position.copy(pos);
 const focus=high?jet:calling?pos:onWheels()?armor.active.pos:player;
 updateShadows(focus,high);
 debris.view(focus,high);life.update(dt,focus,high);quest.update();
 elapsed.value=now;cull(focus,high);fx.illuminate(flash);
 renderer.render(scene,camera)
}
let last=0,frames=0,sampleTime=0,fps=0,fastWindows=0,slowFrames=0;
const fullQuality=quality;
let smoothGraphics=false;
function loop(ms){
 const frameTime=last?max(0,(ms-last)/1000):.016,dt=min(frameTime,.1);last=ms;
 if(penalty.active){if(!document.hidden)penalty.step(dt);return}
 if(paused||document.hidden){sampleTime=frames=fastWindows=slowFrames=0;return}
 now+=dt;elapsed.value=now;
 const steps=Math.ceil(dt*90);
 for(let i=0;i<steps;i++)drive(dt/steps);
 campusRun.step(dt,frameTime);papers.step(dt);tickActions(dt);renderGame(dt);paintUI();
 const speed=abs(armor.active?.speed||0);
 sound.hum(!paused&&(inAir()||onWheels()),onWheels()?.13+min(.23,speed*.012):drop?.092:.18+throttle*.0024,
  onWheels()?(mode==='tank'?.56:.73)+min(.39,speed*.02):.84+throttle*.004);
 if(!sampleTime){sampleTime=ms;slowFrames=frames=0;return}
 frames++;
 if(dt>1/(coarse?28:45))slowFrames++;
 if(ms-sampleTime>1600){
  fps=round(frames*1000/(ms-sampleTime));
  const uneven=slowFrames>frames*.14;
  frames=slowFrames=0;sampleTime=ms;
  // A sustained slowdown gets a quick response. Recover slowly to avoid
  // bouncing between two render sizes or counting time in the pause menu.
  fastWindows=fps>=56&&!uneven?fastWindows+1:0;
  const floor=smoothGraphics?.70:.80,ceiling=smoothGraphics?.86:fullQuality;
  const target=fps<(coarse?35:52)||uneven?max(floor,quality-.15):
   fastWindows>=5?min(ceiling,quality+.1):quality;
  if(target!==quality){quality=target;fastWindows=0;resize()}
 }
}
