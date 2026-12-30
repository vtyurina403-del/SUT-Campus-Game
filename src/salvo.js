'use strict';
// A tap fires on the press edge. Only a sustained hold repeats in game time.
const salvoDelay=1.15;
function makeSalvo(scene,car){
 const capacity=100,holdDelay=.22,interval=.10,flights=[],pool=[];
 let ammo=capacity,nextShot=Infinity,automatic=false;
 function reload(){
  if(!ammo&&now>=car.loaded){
   ammo=capacity;car.loaded=0;if(armor.active===car)sound.play('click',.45)
  }
 }
 function fire(){
  reload();
  automatic=false;launch();
  nextShot=max(now+holdDelay,car.loaded)
 }
 function launch(){
  if(!ammo||armor.active!==car)return;
  const {point,hit}=aimAt(),slot=(capacity-ammo)%10;
  const origin=car.muzzle(slot),dir=point.clone().sub(origin).normalize();
  const eye=car.pos.clone().addScaledVector(Z,2.5),arm=origin.clone().sub(eye);
  const cover=quest.pick(eye,arm.clone().normalize(),arm.length());
  if(cover){origin.lerpVectors(eye,cover.point,.8);dir.subVectors(cover.point,origin).normalize()}
  // A faster click can carve out the reticle's old target mid-flight.
  // Keep probing behind it. Expiring in empty space never creates a hit.
  const reach=hit?Math.max(18,origin.distanceTo(point)+24):315;
  const mesh=pool.pop()||Toys.rocket();
  mesh.visible=true;mesh.scale.setScalar(1.33);mesh.position.copy(origin);
  mesh.quaternion.setFromUnitVectors(Y,dir);scene.add(mesh);
  flights.push({mesh,dir,reach});
  car.ports[slot]=car.start=now;
  if(--ammo===0)car.loaded=now+salvoDelay;
  shake=max(shake,.074);kick=.38;sound.play('rocket',.46,.96+Math.random()*.1)
 }
 function retire(i){
  const {mesh}=flights.splice(i,1)[0];scene.remove(mesh);mesh.visible=false;pool.push(mesh)
 }
 function step(dt){
  reload();
  if(fireHeld&&mode==='salvo'&&armor.active===car&&!paused&&!busy()){
   if(now>=nextShot&&ammo){
    automatic=true;launch();
    // Preserve the cadence across frames. Never queue a burst during reload.
    nextShot=!ammo?car.loaded:now-nextShot>=interval?now+interval:nextShot+interval
   }
  }else {automatic=false;nextShot=Infinity}
  for(let i=flights.length-1;i>=0;i--){
   const f=flights[i],{mesh,dir}=f;
   const step=min(f.reach,dt*147);if(step<=0)continue;
   const hit=quest.pick(mesh.position,dir,step+.002,.001);
   if(hit)mesh.position.copy(hit.point);else mesh.position.addScaledVector(dir,step);
   f.reach-=step;fx.trail(mesh.position,'salvo');
   if(hit)impact(hit,dir,'salvo');
   if(hit||f.reach<=0)retire(i)
  }
 }
 function reset(){
  while(flights.length)retire(flights.length-1);
  nextShot=Infinity;automatic=false;
  car.ports=Array(10).fill(-Infinity);car.loaded=0;car.start=null;ammo=capacity
 }
 reset();
 return {fire,step,reset,get repeating(){return automatic&&fireHeld},get remaining(){return ammo},get activeShots(){return flights.length}}
}
