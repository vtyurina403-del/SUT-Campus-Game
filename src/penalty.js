'use strict';
// A separate match clock keeps a delivery, a campus run or a flight exactly
// where it was. Share the stadium's GPU buffers, never clear sandbox damage.
const penalty=(()=>{
 const line=10.05,r=.145,post=3.21,crossbar=2.15,gravity=9.81;
 const goalPay=300,starPay=300,shots=5;
 let stage,cam,field,ball,star,spot,guide,light,keyLight,phase='',hold=null,stopped=false;
 let goals,hits,paid,dots,t,clock,power,flight,aimX,aimZ,elapsedHold;
 const pos=new V(),vel=new V(),projected=new V(),direction=new V();
 function card(){
  return '<section class="kickCard"><div><strong>操场点球</strong><b>+'+goalPay+' / 球</b>'+
   '<small>每局 5 球 · 命中星靶再加 '+starPay+'</small></div><button id="penaltyStart">开踢</button></section>'
 }
 function stadium(){
  stage=new T.Scene();stage.fog=new T.FogExp2(0xc5e2ee,.0037);
  cam=new T.PerspectiveCamera(32,1,.075,1100);cam.up.set(0,0,1);
  const angle=PI/90,grass=new V(312,-1055,-.753);
  field=new T.Group();field.rotation.z=angle;
  field.position.copy(grass).addScaledVector(new V(-sin(angle),cos(angle),0),37.83);
  stage.add(field);field.updateMatrixWorld();
  cam.position.copy(field.localToWorld(posEye.clone()));
  cam.lookAt(field.localToWorld(new V(0,5,.08)));cam.updateMatrixWorld();
  // Use the actual field markings and net, with an intact surface even if
  // the player already excavated the penalty box in the main scene.
  const turf=worldMat.clone();
  turf.onBeforeCompile=s=>{
   paintCampus(s);s.vertexShader='attribute float kind;\n'+s.vertexShader;
   s.fragmentShader='const float scarEdge=1.;\n'+s.fragmentShader.replace('diffuseColor.rgb=fieldPaint',`
    if(abs(tag-44.)<.1){
     float stripe=.065*smoothstep(-.07,.07,sin(dot(coords.xy,vec2(-.0349,.99939))*1.07));
     vec2 seed=floor(coords.xy*39.);
     float blade=fract(dot(seed,vec2(.598,.321))+dot(seed,seed)*.0089)-.5;
     diffuseColor.rgb*=vec3(.86,1.03,.90)*(1.+stripe+blade*.18);
    }
    diffuseColor.rgb=fieldPaint`)
  };
  const backdrop=new T.Mesh(sky.geometry,sky.material);
  backdrop.position.copy(cam.position);backdrop.renderOrder=1;stage.add(backdrop);
  for(const tile of drawTiles){
   const b=tile.geometry.boundingSphere;
   if(b.center.distanceTo(grass)>tile.userData.limit+42)continue;
   const mesh=new T.Mesh(tile.geometry,turf);
   mesh.matrixAutoUpdate=false;mesh.castShadow=tile.castShadow;mesh.receiveShadow=true;
   stage.add(mesh)
  }
  light=hemi.clone();
  keyLight=new T.DirectionalLight(0xffefda,2.9);
  keyLight.position.copy(lightOffset);stage.add(light,keyLight);
  ball=footballArt.ball();star=footballArt.target();
  spot=new T.Mesh(new T.CircleGeometry(.169,32),new T.MeshBasicMaterial({color:0x13272a,opacity:.54,transparent:true,depthWrite:false}));
  guide=new T.InstancedMesh(new T.SphereGeometry(.043,8,6),new T.MeshBasicMaterial({color:0xfff1ac,transparent:true,opacity:.84}),10);
  guide.frustumCulled=false;
  const net=[];
  for(let i=-18;i<=18;i++){
   const x=i*.175;net.push(x,line+1.64,.04,x,line+.12,2.14)
  }
  for(let j=1;j<13;j++){
   const z=j*.171,y=line+1.66-.72*z;net.push(-3.18,y,z,3.18,y,z)
  }
  const netGeo=new T.BufferGeometry();
  netGeo.setAttribute('position',new T.Float32BufferAttribute(net,3));
  field.add(ball,star,spot,guide,new T.LineSegments(netGeo,new T.LineBasicMaterial({color:0xfffcdd,transparent:true,opacity:.53})));
 }
 const dotMatrix=new T.Matrix4();
 function shotHeight(){return aimZ+min(0,power-.56)*1.53+max(0,power-.78)*5.4}
 function draw(){
  if(!phase)return;
  const aspect=innerWidth/innerHeight;
  cam.aspect=aspect;cam.fov=max(36,2*Math.atan(.34/aspect)*180/PI);
  cam.updateProjectionMatrix();
  guide.visible=phase==='aim'&&hold!==null;
  if(guide.visible){
   const f=line/(14+power*11);
   for(let i=0;i<10;i++){
    const u=(i+1)/11;
    const z=mix(r,shotHeight(),u)+gravity*f*f*u*(1-u)*.5;
    guide.setMatrixAt(i,dotMatrix.makeTranslation(aimX*u,line*u,max(.05,z)))
   }
   guide.instanceMatrix.needsUpdate=true
  }
  ball.position.copy(pos);spot.position.set(pos.x,pos.y,.019);
  spot.material.opacity=.56/(1+pos.z*.85);
  spot.scale.setScalar(1+min(1,pos.z*.42));
  projected.set(aimX,line,aimZ).applyMatrix4(field.matrixWorld).project(cam);
  ui.aimSpot.style.left=(1+projected.x)*50+'%';
  ui.aimSpot.style.top=(1-projected.y)*50+'%';
  ui.shotPower.style.left=power*100+'%';
  renderer.render(stage,cam)
 }
 function resetBall(){
  phase='aim';t=0;power=0;hold=null;elapsedHold=0;
  pos.set(0,0,r);ball.rotation.set(.1,.2,.1);
  ui.shotOutcome.hidden=true;ui.aimSpot.hidden=ui.shotBar.hidden=false;
  ui.shotHelp.textContent=coarse?'按住拖动瞄准，绿区松手射门':'鼠标或方向键瞄准，按住左键或空格，绿区松开';
  ui.shotDots.children[dots.length].className='next';
  ui.shotDots.setAttribute('aria-label','第 '+(dots.length+1)+' 球，共 5 球')
 }
 function start(){
  if(!paused||phase&&phase!=='done')return;
  if(!stage)stadium();
  light.copy(hemi);keyLight.color.copy(sun.color);keyLight.intensity=sun.intensity;
  stage.fog.color.copy(scene.fog.color);
  ui.menu.hidden=ui.pitchDialog.hidden=true;ui.pitch.hidden=false;
  ui.pitch.focus({preventScroll:true});
  ui.shotDots.innerHTML='<i></i>'.repeat(shots);ui.goalPay.textContent='0';
  dots=[];goals=hits=paid=0;stopped=false;clock=Math.random()*6.28;
  aimX=0;aimZ=1.05;last=sampleTime=frames=fastWindows=0;
  resetBall();moveStar();draw()
 }
 function leave(){
  if(!phase)return;
  phase='';hold=null;stopped=false;last=0;
  ui.pitch.hidden=true;ui.menu.hidden=false;
  quest.page('earn');renderGame(0);paintUI();
  $('#penaltyStart').focus({preventScroll:true})
 }
 function panel(){
  const done=phase==='done';
  stopped=true;hold=null;power=0;
  ui.pitchDialog.hidden=false;
  ui.matchLabel.textContent=done?'南区体育场  /  五球挑战':'操场点球  /  已暂停';
  ui.matchTitle.textContent=done?(goals===shots?'五球全进！':goals+' 球入网'):'第 '+min(shots,dots.length+1)+' 球';
  ui.matchSummary.textContent='命中星靶 '+hits+' 次　已到账 '+formatScore(paid)+' 金币';
  ui.playMore.textContent=done?'再踢一局':'继续点球';ui.playMore.focus({preventScroll:true})
 }
 function resumeMatch(){
  if(phase==='done'){start();return}
  stopped=false;last=0;ui.pitchDialog.hidden=true;ui.pitch.focus({preventScroll:true})
 }
 function back(){if(phase==='done')leave();else if(stopped)resumeMatch();else panel()}
 function moveStar(){
  const a=clock*1.2;
  star.visible=true;star.position.set(2.54*sin(a),line-.06,1.08+.49*cos(a*1.7))
 }
 function aim(x,y){
  // Intersect the pointer with the goal plane in local pitch coordinates.
  direction.set(2*x/innerWidth-1,1-2*y/innerHeight,0).unproject(cam);
  field.worldToLocal(direction);direction.sub(posEye);
  if(direction.y<=0)return;
  direction.multiplyScalar((line-posEye.y)/direction.y).add(posEye);
  aimX=clamp(direction.x,-4.2,4.2);aimZ=clamp(direction.z,r,2.9)
 }
 const posEye=new V(0,-5,1.60);
 function arm(id){
  if(stopped||phase!=='aim'||hold!==null)return;
  hold=id;elapsedHold=power=0
 }
 function shoot(id){
  if(stopped||phase!=='aim'||hold!==id)return;
  hold=null;phase='flight';t=0;
  flight=line/(14+power*11);
  // The green band is accurate. Underhit balls dip, overhit balls climb.
  const height=shotHeight();
  vel.set(aimX/flight,line/flight,(height-r)/flight+gravity*flight*.5);
  ui.aimSpot.hidden=ui.shotBar.hidden=true;
  sound.play('place',.84,.86)
 }
 function adjudicate(x,z){
  const goal=abs(x)<=post-r&&z<=crossbar-r;
  const hit=goal&&hypot(x-star.position.x,z-star.position.z)<=.47+r;
  const frame=!goal&&abs(x)<post+.23+r&&z<crossbar+.25+r;
  const amount=goal?wallet.earn(goalPay+(hit?starPay:0),'操场点球'):0;
  if(hit)star.visible=false;
  if(goal)goals++;
  if(hit)hits++;
  paid+=amount;
  const result=hit?'star':goal?'goal':'miss';
  ui.shotDots.children[dots.length].className=result;dots.push(result);
  ui.goalPay.textContent=formatScore(paid);
  ui.shotOutcome.textContent=(hit?'命中星靶！':goal?'好球！':frame?'击中门框':z>crossbar?'踢高了':'偏出球门')+(amount?'　+'+amount:'');
  ui.shotOutcome.className=result;ui.shotOutcome.hidden=false;
  if(goal&&!front.steady)ui.shotOutcome.animate([{scale:'.8',opacity:.3},{scale:'1.1',offset:.62},{scale:'1'}],{duration:225});
  sound.play(goal?'click':'arm',.85,hit?1.63:goal?1.22:.74);
  if(frame){vel.y*=-.36;vel.x*=.74;vel.z*=.65}
  phase='result';t=0
 }
 function advance(dt){
  const during=phase==='flight',before=pos.y;
  pos.addScaledVector(vel,dt);pos.z-=.5*gravity*dt*dt;vel.z-=gravity*dt;
  ball.rotation.x-=vel.y*dt*2.35;ball.rotation.y+=vel.x*dt*2.35;
  if(pos.z<r){pos.z=r;vel.z=-vel.z*.39;vel.x*=.91;vel.y*=.94}
  if(during&&pos.y>=line){
   const f=(pos.y-line)/(pos.y-before);
   adjudicate(pos.x-vel.x*f*dt,max(r,pos.z-vel.z*f*dt))
  }
  if(phase==='result'&&dots.at(-1)!=='miss'&&vel.y>0){
   const net=line+max(.05,1.65*(1-pos.z/2.25)-r);
   if(pos.y>net){pos.y=net;vel.y*=-.12;vel.x*=.15;vel.z=min(0,vel.z*.2)}
  }
 }
 function step(dt){
  if(stopped)return;
  // Bound the step both at the posts and on a slow touch device.
  const steps=max(1,Math.ceil(dt*120)),h=dt/steps;
  for(let i=0;i<steps;i++){
   clock+=h;t+=h;
   if(phase!=='result')moveStar();
   if(phase==='aim'){
    if(hold!==null){elapsedHold+=h;power=1-abs(1-(elapsedHold/.94)%2)}
   }else if(phase==='flight'||phase==='result'){
    advance(h);
    if(phase==='result'&&t>1.06){
     if(dots.length===shots){phase='done';panel();break}
     resetBall()
    }
   }
  }
  draw()
 }
 function key(e){
  const k=e.code;
  if(k==='Escape'||k==='KeyP'){e.preventDefault();if(!e.repeat)back();return}
  if(stopped)return;
  if(k==='Tab'){e.preventDefault();if(!e.repeat)panel();return}
  if(phase!=='aim')return;
  if(k==='Space'){e.preventDefault();if(!e.repeat)arm(k)}
  if(k.startsWith('Arrow')){
   e.preventDefault();
   aimX=clamp(aimX+.19*((k==='ArrowRight')-(k==='ArrowLeft')),-4.2,4.2);
   aimZ=clamp(aimZ+.13*((k==='ArrowUp')-(k==='ArrowDown')),r,2.9)
  }
 }
 function bind(){
  const layer=ui.pitch;
  ui.pitchPause.onclick=panel;ui.playMore.onclick=resumeMatch;ui.pitchExit.onclick=leave;
  layer.onpointerdown=e=>{
   if(stopped||phase!=='aim'||hold!==null||e.button!==0||e.target.closest('button'))return;
   e.preventDefault();layer.setPointerCapture(e.pointerId);arm(e.pointerId);aim(e.clientX,e.clientY)
  };
  layer.onpointermove=e=>{
   if(!stopped&&phase==='aim'&&(hold===e.pointerId||hold===null&&e.pointerType==='mouse'))aim(e.clientX,e.clientY)
  };
  layer.onpointerup=e=>{
   if(hold===e.pointerId){aim(e.clientX,e.clientY);shoot(e.pointerId)}
  };
  layer.onlostpointercapture=layer.onpointercancel=e=>{
   if(hold===e.pointerId){hold=null;power=0}
  };
  addEventListener('keyup',e=>{if(phase&&e.code==='Space')shoot('Space')});
  const blur=()=>{if(phase&&!stopped)panel()};
  addEventListener('blur',blur);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)blur()})
 }
 return {bind,card,start,key,back,draw,step,get active(){return !!phase}}
})();
