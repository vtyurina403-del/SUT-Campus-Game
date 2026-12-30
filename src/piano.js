'use strict';
// All instruments share the same impact decals and cooldown.
// The same ballistic path and swept collision test work on foot and in flight.
const pianos=(()=>{
 const rings=[],wrecks=[],echoes=[],down=new V(0,0,-1);
 const scale=1.52,footHeight=2.436*scale;
 let airStart=-Infinity,street;
 // The second half of the descent is a free, optional timing challenge.
 // Bind the result to the live instrument so reset/cancel can't pay twice.
 function beat(){
  if(paused||busy()||phone||plant||now>=nextAir.piano)return;
  const air=inAir();
  if(air?airMode!=='piano':!onFoot())return;
  return airborne.find(d=>d.type==='piano'&&d.air===air)
 }
 function playBeat(){
  const d=beat();
  if(!d||d.inTime||now<d.start+d.duration*.5||now>=d.start+d.duration)return;
  d.inTime=true;sound.play('click',.66,1.42)
 }
 function ring(point){
  let m=rings.find(x=>!x.visible);
  if(!m){
   // A contracting brass keyboard around the target. Gaps between keys
   // leave the ground texture readable, even looking straight down.
   const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{phase:{value:0}},
    vertexShader:`varying vec2 p;
     void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;uniform float phase;
     void main(){
      float r=length(p),f=max(.003,fwidth(r));
      float a=atan(p.y,p.x)*6.6845+phase;
      float arc=1.-smoothstep(.018,.018+f,min(abs(r-.715),abs(r-.966)));
      float key=smoothstep(.025,.105,abs(fract(a)-.5))*smoothstep(.752,.78,r)*(1.-smoothstep(.914,.932,r));
      float c=mod(floor(a+.5),7.);
      float cut=1.-.85*step(.85,r)*step(abs(fract(a+.5)-.5),.18)*step(abs(c-3.),2.);
      vec3 col=mix(vec3(1.,.52,.04),vec3(1.,.97,.71),arc);
      gl_FragColor=vec4(col,.84*arc+.62*key*cut);
     }`});
   m=new T.Mesh(new T.RingGeometry(.665,1,84),mat);
   rings.push(m);scene.add(m)
  }
  m.position.copy(point);m.position.z+=.09;m.visible=true;m.scale.setScalar(6.8);
  return m
 }
 function release(end,angle,air){
  if(paused||busy()||now<nextAir.piano)return;
  wallet.refresh();
  if(!wallet.piano){front.needLibrary();return}
  if(!outskirts.contains(end.x,end.y,1)||!Number.isFinite(end.z)||(air&&jet.z<=end.z+footHeight+1)){
   announce('请在地图范围内选择落点');return
  }
  const shot=wallet.buyPiano(model=>spawn(model,end,angle,air));
  if(!shot){
   if(wallet.balance<wallet.cost)front.lowFunds(true);
   return
  }
  sound.play('pianoFall',.58,1.05/shot.duration)
 }
 function spawn(model,end,angle,air){
  const mesh=GrandPiano.create(model.id);
  // Keep a full-size instrument in view longer at close street distances.
  const start=air?plane.release('piano'):end.clone().addScaledVector(Z,clamp(9+player.distanceTo(end)*.33,12,21));
  mesh.scale.setScalar(scale);
  mesh.position.copy(start);
  mesh.rotation.z=-angle;
  const duration=air?clamp(Math.sqrt((start.z-end.z)/112),.8,1.32):1.35;
  const origin=start.clone(),target=end.clone();
  // Stop on the underside of the instrument, before the centre buries itself.
  target.z+=footHeight;
  if(air)airStart=now;
  else street={start:now,origin,target,duration,yaw,pitch};
  const shot={type:'piano',mesh,origin,end:target,start:now,duration,angle,air,ring:ring(end)};
  airborne.push(shot);scene.add(mesh);
  nextAir.piano=now+loadTime.piano;
  if(airMode==='piano')airReady=nextAir.piano;
  return shot
 }
 function call(){
  if(campusRun.active||!onFoot()||paused||busy()||phone||plant)return;
  if(now<nextAir.piano){playBeat();return}
  const {point,hit}=aimAt(),dir=F(yaw);
  const target=hit&&point.distanceTo(player)<95?point.clone():player.clone().addScaledVector(dir,21);
  // Advance just inside the footprint if the reticle is on a vertical facade.
  if(hit&&hit.face&&abs(hit.face.normal.z)<.5)target.addScaledVector(dir,.6);
  const high=target.clone().setZ(96);
  const roof=pick(high,down,145);
  target.z=roof?.point.z??height(target.x,target.y);
  release(target,yaw,false)
 }
 function tick(d,t,dt){
  const p=d.mesh.position,q=d.origin.clone().lerp(d.end,t);
  q.z=mix(d.origin.z,d.end.z,t*t);
  // Tilt the keyboard towards the viewer, easing the legs level at contact.
  const bank=sin(PI*t*t);
  d.mesh.rotation.set((d.air?.12:.78)*bank,.17*sin(2*PI*t),-d.angle+1.05*t-.68,'ZXY');
  d.ring.material.uniforms.phase.value=t*3;
  d.ring.scale.setScalar(4.5+(d.air?5.5:2.3)*(1-t*t));
  const dir=q.clone().sub(p),len=dir.length();
  if(len<1e-6&&t<1)return false;
  if(len>0)dir.normalize();else dir.copy(down);
  const foot=p.clone();foot.z-=footHeight;
  const hit=quest.pick(foot,dir,len+.04,.001);
  p.copy(q);
  if(!hit){
   if(t<1)return false;
   // If another impact destroyed the roof in mid-flight, continue falling.
   const ground=height(q.x,q.y);
   if(q.z-footHeight>ground+.15){
    d.end.z=max(ground+footHeight,q.z-100*dt);return false
   }
  }
  const point=hit?.point||q.clone().setZ(height(q.x,q.y));
  p.copy(point).z+=footHeight;
  d.ring.visible=false;
  const pieces=GrandPiano.breakApart(d.mesh);
  const normal=hit?impact(hit,dir,'piano'):Z;
  if(!hit)blast(point,'piano');
  pianoFX.impact(point,normal,d.mesh.userData.pianoId,false,d.inTime);
  if(d.inTime&&wallet.earn(2000,'完美合拍'))announce(wallet.developer?'完美合拍':'完美合拍　返还 2,000 金币',1.8);
  // Two answering beats spread across the target's left and right.
  // Resample each surface when the beat arrives, after the first cut.
  const side=right(d.angle);
  for(const s of [-1,1]){
   const end=point.clone().addScaledVector(side,s*12.5);
   if(outskirts.contains(end.x,end.y,1))
    echoes.push({at:now+(s<0?.45:.75),end,id:d.mesh.userData.pianoId,last:s>0})
  }
  wrecks.push(pieces);
  for(const part of pieces){scene.add(part);rigid.fragment(part,point,normal,2.75)}
  if(wrecks.length>(coarse?3:6))rigid.retire(wrecks.shift());
  return true
 }
 function advance(){
  while(echoes.length&&echoes[0].at<=now){
   const {end,id,last}=echoes.shift();
   const top=end.clone().setZ(max(96,end.z+8));
   const hit=pick(top,down,top.z+36,.001);
   const point=hit?.point||end.clone().setZ(height(end.x,end.y));
   if(hit)impact(hit,down,'encore');else blast(point,'encore');
   pianoFX.impact(point,Z,id,true);
   sound.play('pianoCrash',last?.58:.49,last?1.45:1.17)
  }
 }
 function frame(pos,at){
  if(!street)return 0;
  const d=street,t=now-d.start;
  if(t>d.duration+.64||aimHeld||fireHeld||plant||busy()||front.steady||firstPerson||
     abs(angle(d.yaw-yaw))>.045||abs(d.pitch-pitch)>.035){
   street=null;return 0
  }
  // Tilt only if the falling instrument would be above the top edge.
  // Keep the collision-tested camera position and hand control back on look.
  const k=clamp(t/d.duration,0,1),z=mix(d.origin.z,d.target.z,k*k);
  const elevation=atan2(z-pos.z,hypot(d.origin.x-pos.x,d.origin.y-pos.y));
  const delta=clamp(elevation-pitch-.185,0,.76)*ease(t/.34)*ease((d.duration+.64-t)/.59);
  at.z+=25*(Math.tan(min(1.24,pitch+delta))-Math.tan(pitch))*cos(pitch);
  return delta*13
 }
 function reset(){
  street=null;
  echoes.length=0;airStart=-Infinity;pianoFX.reset();
  for(const m of rings)m.visible=false;
  for(const group of wrecks)for(const m of group)scene.remove(m);
  wrecks.length=0
 }
 function follow(){
  const age=now-airStart;
  return ease((age-.24)*1.42)*ease((2.85-age)*1.22)
 }
 return {release,call,tick,advance,reset,follow,beat,playBeat,frame}
})();
