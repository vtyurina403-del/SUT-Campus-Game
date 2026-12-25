'use strict';

// Cosmetic reactions only. Animals hop away and eventually return to their path.
function makeLife(scene){
 const cream=0xfff3dc,white=0xfffdf5,ink=0x172236,coral=0xff7772,gold=0xffc440;
 const colors=[[0xf8902f,0xaf461e,0x19bfba],[0xd28b44,0x713725,0xed4946],
               [0x52617a,0x253349,0xf65d56],[0x534649,0x302e38,0xf6ad22],
               [0xd0aa8a,0x7f4939,0x50c7f9],[0xf6b14d,0xbd6b2a,0x18b8b2]];
 const sides=[-1,1],pets=[],flocks=[],batches=[],bursts=[],trail=[];
 const names={cat:'小猫',dog:'小狗',hen:'母鸡',rooster:'公鸡'};
 let friend;
 const fur=new T.MeshLambertMaterial(),tint=new T.Color();
 function batch(geo,count,name,mat=fur){
  const m=new T.InstancedMesh(geo,mat,count);
  m.name='Campus / '+name;m.count=0;m.frustumCulled=false;
  m.castShadow=m.receiveShadow=mat===fur;
  m.setColorAt(0,tint);m.instanceColor.setUsage(T.DynamicDrawUsage);
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);batches.push(m);scene.add(m);return m
 }
 // Batch each shape across every visible animal, including animated parts.
 const roundPart=batch(new T.SphereGeometry(1,10,7),1280,'Paws and feathers');
 const ear=batch(new T.ConeGeometry(1,2,7).rotateX(PI/2),80,'Ears');
 const wing=batch(new T.OctahedronGeometry(1),432,'Wings');
 const shade=batch(new T.PlaneGeometry(2,2),24,'Paw shadows',new T.ShaderMaterial({
  transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-3,
  vertexShader:'varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec2 p;void main(){gl_FragColor=vec4(.035,.052,.09,.58*(1.-smoothstep(.16,1.,length(p))));}'
 }));
 const heart=new T.Shape().moveTo(0,-1).bezierCurveTo(-2, .49,-.53,1.42,0,.58)
  .bezierCurveTo(.53,1.42,2,.49,0,-1);
 const star=new T.Shape();
 for(let i=0;i<10;i++){
  const r=i%2?.47:1,u=i*PI/5;
  if(i)star.lineTo(r*sin(u),r*cos(u));else star.moveTo(0,1)
 }
 const gleam=new T.MeshBasicMaterial({side:T.DoubleSide});
 const hearts=batch(new T.ShapeGeometry(heart,7),9,'Hearts',gleam);
 const stars=batch(new T.ShapeGeometry(star),40,'Stars',gleam);
 const pose=new T.Object3D(),root=new T.Matrix4(),head=new T.Matrix4(),bone=new T.Matrix4(),temp=new T.Matrix4();
 function joint(out,parent,x,y,z,rx=0,ry=0,rz=0,w=1,d=w,h=w){
  pose.rotation.set(rx,ry,rz,'ZXY');pose.position.set(x,y,z);pose.scale.set(w,d,h);pose.updateMatrix();
  if(parent)return out.multiplyMatrices(parent,pose.matrix);
  return out.copy(pose.matrix)
 }
 function part(mesh,parent,color,x,y,z,w,d,h,rx=0,ry=0,rz=0){
  if(mesh.count>=mesh.instanceMatrix.count)return;
  joint(temp,parent,x,y,z,rx,ry,rz,w,d,h);
  mesh.setMatrixAt(mesh.count,temp);mesh.setColorAt(mesh.count++,tint.setHex(color))
 }
 function oval(...a){part(roundPart,...a)}
 let time=0,seed;
 function random(){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  return seed/4294967296
 }
 function open(x,y,r=.48){
  return x>4&&x<1195&&y< -4&&y> -1245&&!solidAt(x,y)&&!armor.blocks(x,y,r)
 }
 function flat(x,y){
  if(!open(x,y,1.3))return false;
  for(const s of sides)for(const [dx,dy] of [[0,s],[s,0]]){
   if(!open(x+dx,y+dy)||abs(height(x+dx,y+dy)-height(x,y))>.19)return false
  }
  return true
 }
 function addPet(x,y,id,kind=id%2?'dog':'cat'){
  const dog=kind==='dog',fowl=kind==='hen'||kind==='rooster';
  // Start the two nearest animals with their faces turned towards the camera.
  const dir=fowl?(kind==='hen'?1.2:-.59):id>1?random()*PI*2:dog?1.2:-.18;
  pets.push({x,y,z:height(x,y),homeX:x,homeY:y,dir,goal:dir,dog,kind,fowl,colors:colors[id%colors.length],
   size:id<2?1.06:.92+.22*random(),phase:random()*23,speed:0,step:0,sniff:0,look:0,
   rest:true,timer:id>1?random()*4:4+id,alert:0,scan:.1*random(),avoid:0,
   lift:0,jump:-5,rewardAt:0,pat:-5,visible:false})
 }
 function reset(){
  time=0;seed=271;flocks.length=pets.length=bursts.length=trail.length=0;friend=null;
  // A pair on the main promenade, then clusters near other paths and lawns.
  const paths=[[652.20,-454.70],[648.8,-454.06],[696,-358],[704,-357],[728,-390],[581,-467],[582,-470],
   [632,-442],[527,-416],[503,-431],[411,-511],[423,-507],[780,-562],[787,-556],
   [682,-683],[662,-698],[651,-659],[590,-575],[566,-556],[381,-689],[304,-694],
   [168,-446],[235,-472],[212,-536],[320,-344],[290,-326],[278,-196],[447,-251],
   [537,-312],[582,-194],[203,-607],[320,-605],[346,-580],[461,-397],[416,-349],
   [581,-785],[681,-795],[710,-858],[645,-889],[465,-873],[423,-895],[509,-929],
   [257,-805],[206,-859],[302,-862],[183,-946],[355,-985],[456,-1090],[512,-1122],
   [622,-991],[677,-1046],[750,-1058],[821,-971],[873,-918],[841,-816],[971,-1043],
   [960,-1106],[720,-1115],[335,-1127],[253,-1054],[177,-1088],[802,-709],[510,-703]];
  paths.forEach(([u,v],id)=>{
   for(let i=0;i<110;i++){
    const t=i*2.39996,x=u+cos(t)*i*.28,y=v+sin(t)*i*.28;
    if(flat(x,y)){addPet(x,y,id);break}
   }
  });
  for(const [u,v] of [[657,-456.55],[690,-354],[637,-440],[412,-513],[208,-537],[280,-189],
   [345,-578],[564,-556],[786,-564],[681,-792],[500,-924],[301,-864],[621,-996],[878,-910],[332,-1121]]){
   for(let i=0;i<2;i++)for(let j=0;j<44;j++){
    const x=u-i*1.2+j*.27*cos(j*2.4),y=v-i*.61+j*.27*sin(j*2.4);
    if(flat(x,y)&&!pets.some(a=>hypot(a.x-x,a.y-y)<1.08)){
     addPet(x,y,u===657?i:30+i,i?'hen':'rooster');break
    }
   }
  }
  // Ellipses centred over the lawn, water, tracks and courtyards.
  for(const [x,y,z,rx,ry] of [[590,-471,18,34,13],[488,-479,20,43,27],
   [447,-754,21,105,15],[693,-745,19,79,14],[481,-844,31,47,43],
   [311,-1042,25,62,36],[172,-388,22,41,36],[352,-331,36,69,58],
   [819,-990,39,71,64],[696,-314,31,53,64],[699,-604,43,87,74],[242,-595,37,78,52]]){
   flocks.push({x,y,z,rx,ry,phase:flocks.length?random()*2*PI:0,count:flocks.length?4+Math.floor(3*random()):5})
  }
 }
 function scare(a,x,y,seconds){
  a.alert=max(a.alert,seconds);a.goal=atan2(a.x-x,a.y-y);a.rest=false;a.timer=a.alert
 }
 function sizeOf(a){return a.size*(a.dog?1.14:a.kind==='hen'?.84:a.fowl?1:.93)}
 function pick(o,d,len){
  let best=len,found=false;
  for(const a of pets){
   if(!a.visible)continue;
   const unit=sizeOf(a);
   for(const face of [false,true]){
    const lead=face?.29*unit:0,r=unit*(face?.27:.345);
    const x=a.x+lead*sin(a.dir)-o.x,y=a.y+lead*cos(a.dir)-o.y;
    const z=a.z+a.lift+unit*(face?.68-.22*a.sniff:.4)-o.z;
    const t=x*d.x+y*d.y+z*d.z;
    if(t<=0||t-r>best)continue;
    const disc=r*r-x*x-y*y-z*z+t*t;
    if(disc<0)continue;
    const hit=max(0,t-Math.sqrt(disc));
    if(hit<best){best=hit;found=true}
   }
  }
  return found?{point:o.clone().addScaledVector(d,best),distance:best}:null
 }
 function flee(pos,radius,type){
  let hit,closest=min(2.6,max(1.25,radius*.128));
  for(const a of pets){
   const dist=hypot(pos.x-a.x,pos.y-a.y,pos.z-a.z-.48-a.lift);
   if(dist>=radius+12)continue;
   scare(a,pos.x,pos.y,1.3+random());
   if(dist<min(8,radius+1)&&time-a.jump>1.1)a.jump=time;
   if(type&&a.visible&&dist<closest){hit=a;closest=dist}
  }
  if(!hit||hit.rewardAt>time)return null;
  hit.rewardAt=time+8;
  bursts.push({x:hit.x,y:hit.y,z:hit.z+.72,fowl:hit.fowl,start:time,phase:hit.phase});
  return {points:hit.fowl?120:100,name:names[hit.kind],kind:hit.kind}
 }
 function nearest(p){
  let best=3.1,found=null;
  for(const a of pets){
   if(!a.visible||time-a.jump<.5)continue;
   const d=hypot(p.x-a.x,p.y-a.y,p.z-a.z);
   if(d<best&&abs(p.z-a.z)<1.2&&route(a,p)){found=a;best=d}
  }
  return found
 }
 function near(p){
  const a=nearest(p);
  return a?(a===friend?'让'+names[a.kind]+'自由活动':'摸摸'+names[a.kind]):false
 }
 function nearestPet(p){
  let target=nearest(p);
  if(target)return target;
  let best=Infinity;
  for(const a of pets){
   const d=(p.x-a.x)**2+(p.y-a.y)**2;
   if(d<best){best=d;target=a}
  }
  return target
 }
 function interact(p){
  const a=nearest(p);
  if(!a)return false;
  const letGo=friend===a;
  friend=letGo?null:a;trail.length=0;
  a.pat=time;a.rest=true;a.alert=0;a.timer=1.8;a.goal=atan2(p.x-a.x,p.y-a.y);
  if(letGo){a.homeX=a.x;a.homeY=a.y}
  return names[a.kind]+(letGo?'去玩了':'跟上你了')
 }
 function route(a,to){
  const n=Math.ceil(hypot(to.x-a.x,to.y-a.y)*2);
  let prev=a.z;
  for(let i=1;i<n;i++){
   const x=mix(a.x,to.x,i/n),y=mix(a.y,to.y,i/n),h=height(x,y);
   if(!open(x,y,.23)||abs(h-prev)>.38)return false;
   prev=h
  }
  return true
 }
 function follow(a,dist){
  // Follow the player's recent steps around corners. Trim the trail as soon
  // as the direct route is clear, and use hysteresis to stop at their feet.
  const last=trail[trail.length-1];
  if(!last||hypot(last.x-player.x,last.y-player.y)>.85)trail.push({x:player.x,y:player.y});
  if(trail.length>28)trail.shift();
  if(dist<1.44||a.rest&&dist<2.16){a.rest=true;a.goal=atan2(player.x-a.x,player.y-a.y);return}
  a.rest=false;
  for(let i=trail.length-1;i>0;i--)if(route(a,trail[i])){trail.splice(0,i);break}
  const dest=trail[0];
  a.goal=atan2(dest.x-a.x,dest.y-a.y);
  if(hypot(dest.x-a.x,dest.y-a.y)<.61)trail.shift()
 }
 function clearPath(a,dir,d){
  const x=a.x+sin(dir)*d,y=a.y+cos(dir)*d;
  return open(x,y)&&abs(height(x,y)-a.z)<.32
 }
 function decide(a){
  if(a.timer<=0){
   a.rest=!a.rest;
   a.timer=a.rest?1.3+random()*3.5:2.7+random()*3;
   if(!a.rest){
    const dx=a.homeX-a.x,dy=a.homeY-a.y;
    a.goal=hypot(dx,dy)>5?atan2(dx,dy)+(random()-.5)*.7:a.dir+(random()-.5)*3.8
   }
  }
  // Avoid both the actual chassis and a short prediction along its path.
  for(const car of armor.list){
   const advance=clamp(car.speed*.28,-4,7);
   const x=car.pos.x+sin(car.yaw)*advance,y=car.pos.y+cos(car.yaw)*advance;
   if(hypot(x-a.x,y-a.y)<4.3||hypot(car.pos.x-a.x,car.pos.y-a.y)<3.6)scare(a,x,y,1.3)
  }
  const dist=hypot(player.x-a.x,player.y-a.y);
  if(a===friend&&a.alert<=0&&onFoot())follow(a,dist);
  else if(dist<.73)scare(a,player.x,player.y,.4);
  else if(a.alert<=0&&dist<3.1&&time-a.pat>=1.8){
   a.rest=true;a.timer=1.25;a.goal=atan2(player.x-a.x,player.y-a.y)
  }
  else if(a.alert<=0&&!a.rest&&a.avoid<=0){
   for(const b of pets){
    if(b===a||abs(b.x-a.x)>1.45||abs(b.y-a.y)>1.45)continue;
    a.goal=atan2(a.x-b.x,a.y-b.y);a.avoid=1;break
   }
  }
  if(a.rest||clearPath(a,a.goal,.75))return;
  const step=random()<.5?.62:-.62;
  for(const n of [1,-1,2,-2,3,-3,4,-4,5]){
   if(clearPath(a,a.goal+n*step,.75)){a.goal+=n*step;return}
  }
  a.rest=true;a.timer=.6
 }
 function move(a,dt){
  a.alert-=dt;a.timer-=dt;a.scan-=dt;a.avoid-=dt;
  if(a.scan<=0){a.scan+=.13;decide(a)}
  const delta=angle(a.goal-a.dir);
  const rate=a.alert>0?7.7:3.1;
  a.dir+=clamp(delta*min(1,dt*10),-rate*dt,rate*dt);
  const run=a.alert>0?4.9:a===friend?clamp((hypot(a.x-player.x,a.y-player.y)-.94)*3.1,1,14):a.dog?1.34:.86;
  a.speed=decay(a.speed,a.rest?0:run*max(0,cos(delta)),9,dt);
  const d=dt*a.speed;
  if(d>.00001&&clearPath(a,a.dir,d+.22)){
   a.x+=sin(a.dir)*d;a.y+=cos(a.dir)*d;a.step+=d*(8-2*clamp((a.speed-1.4)/2.5,0,1))
  }else if(d>.00001)a.speed=0;
  a.z=decay(a.z,height(a.x,a.y),24,dt);
  const jump=clamp((time-a.jump)/.73,0,1);
  a.lift=jump*(1-jump)*(a.fowl?6.3:4.6);
  const dx=player.x-a.x,dy=player.y-a.y;
  const look=angle(atan2(dx,dy)-a.dir);
  const watching=a.rest&&dx*dx+dy*dy<49&&abs(look)<1.8;
  a.look=decay(a.look,watching?clamp(look,-.76,.76):sin(time*1.7+a.phase)*.23,5,dt);
  a.sniff=decay(a.sniff,a.rest&&!watching&&sin(time*1.7+a.phase)>.12?1:0,5,dt)
 }
 function pet(a){
  const {x,y,z,dir,dog,step,sniff,speed}=a,[coat,mark,collar]=a.colors;
  const size=sizeOf(a),t=time+a.phase;
  const stride=clamp(speed*1.1,0,1),bounce=.032*stride*abs(cos(step))+.007*sin(3*t);
  const happy=time-a.pat<1.15,blink=sin(t*1.88)>.995||happy,swish=sin(t*(happy?12:dog?7:2.5));
  joint(root,null,x,y,z+.014,0,0,-dir,size);
  part(shade,root,ink,0,0,.034,.44,.68,1);
  root.elements[14]+=a.lift;
  oval(root,coat,0,0,.389+bounce,.198,.375,.199,-sniff*.19);
  oval(root,cream,0,.172,.38+bounce,.198,.221,.18,-sniff*.19);
  if(!dog){
   for(const s of sides)oval(root,mark,0,-.105+s*.071,.492+bounce,.155,.033,.098)
  }
  // Diagonal pairs trot in phase, with a longer stride during flight.
  for(const f of sides)for(const s of sides){
   const phase=step+(s===f?0:PI),off=sin(phase)*stride;
   const lift=max(0,cos(phase))*stride*.097,dx=s*.116,dy=f*.208;
   oval(root,f===1?cream:coat,dx,dy+.057*off,.212+lift*.5+bounce*.35,.075,.086,.18-lift*.47,.4*off);
   oval(root,cream,dx,dy+.105*off+.019,.06+lift,.074,.097,.064,.15*off)
  }
  // Tapered tail bends along its length. The cat hooks its white tip.
  let u=0,v=-.286,w=.413+bounce;
  for(let j=0;j<8;j++){
   const p=dog?.42+j*.13+.14*sin(t*5):.71+j*.258+.16*sin(t*2);
   const sideways=dog?.91*swish:.31*sin(t*2+j*.34);
   u+=.078*sin(sideways);v-=.078*cos(p)*cos(sideways);w+=.078*sin(p)*cos(sideways);
   const r=(dog?.066:.055)+.011*sin(j*.51);
   oval(root,j>5?cream:!dog&&j%3===1?mark:coat,u,v,w,r,r,r+.009)
  }
  const neckZ=.52+bounce-.161*sniff;
  oval(root,collar,0,.273,neckZ,.195,.17,.095);
  oval(root,gold,0,.437,neckZ-.034,.049,.023,.052);
  const tilt=.07*sin(1.86*t)+.049*stride*sin(step)+(happy?.22*sin((time-a.pat)*8):0);
  joint(head,root,0,.323+.084*sniff,neckZ+.156-.075*sniff,-.72*sniff+.028*cos(step)*stride,tilt,-a.look);
  oval(head,coat,0,0,0,.245,.21,.21);
  oval(head,cream,0,.095,-.06,.217,.151,.136);
  if(!dog)for(let j=-1;j<=1;j++)oval(head,mark,j*.06,.115,.143,.018,.052,.054);
  else oval(head,cream,0,.151,.05,.048,.061,.135);
  for(const s of sides){
   if(dog){
    oval(head,mark,s*.21,-.028,.015,.094,.109,.193,.11*sin(2*t)+stride*.19*cos(step),-s*.27);
    oval(head,cream,s*.1,.179,.093,.045,.022,.022)
   }else{
    const twitch=.07*sin(3*t+s);
    part(ear,head,coat,s*.154,0,.195,.116,.084,.142,0,s*(.24+twitch));
    part(ear,head,coral,s*.154,.054,.198,.066,.039,.088,0,s*(.24+twitch));
    oval(head,mark,s*.221,.035,-.01,.021,.039,.023)
   }
   oval(head,ink,s*.101,.193,.025,.032,.025,blink?.006:.044);
   if(!blink)oval(head,white,s*.101-.008,.213,.042,.011,.01,.012);
   oval(head,cream,s*.041,dog?.224:.201,-.062,.078,dog?.09:.061,.058)
   if(!dog){
    oval(head,ink,s*.023,.258,-.06,.026,.006,.005,0,-s*.19);
    for(const q of sides)oval(head,mark,s*.177,.174,-.065+.021*q,.093,.005,.004,0,-q*s*.18,-s*.2)
   }
  }
  if(dog){
   oval(head,ink,0,.247,-.1,.084,.051,.054);
   oval(head,coral,0,.28,-.133+.012*sin(t*8),.046,.036,.062,.19)
  }
  oval(head,dog?ink:coral,0,dog?.308:.261,-.027,dog?.05:.029,.024,dog?.037:.019)
 }
 function chicken(a){
  const male=a.kind==='rooster',red=0xee3234,t=time+a.phase;
  const down=male?0xbc5331:white,neck=male?0xff9b32:cream,tail=male?0x154156:0xd2ac80;
  const step=a.step*1.24,stride=clamp(a.speed,0,1);
  const peck=a.sniff*max(0,sin(t*9)),raised=a.lift>.05;
  const hop=.026*stride*abs(sin(step))+.008*sin(4*t);
  joint(root,null,a.x,a.y,a.z+.014,0,0,-a.dir,sizeOf(a));
  part(shade,root,ink,0,0,.034,.42,.55,1);
  root.elements[14]+=a.lift;
  for(const s of sides){
   const u=sin(step)*s*stride,lift=raised?.09:.08*max(0,cos(step)*s)*stride;
   oval(root,gold,s*.079,.068*u,.175+lift*.4,.027,.028,.15-lift*.4,u*.43);
   for(let i=-1;i<=1;i++)oval(root,gold,s*.079+i*.038,.055+u*.121,lift+.023,.019,.096,.02,0,0,-i*.35)
  }
  joint(bone,root,0,0,.417+hop,-.23*peck,.068*sin(step)*stride);
  for(let j=-1;j<=1;j++){
   const rise=.56+j*.31+.066*sin(t*4);
   oval(bone,j===0&&male?0x107379:tail,j*.068,-.34,.122+j*.037,.081,male?.335:.196,.079,-rise,0,j*.29)
  }
  oval(bone,down,0,0,0,.242,.326,.228);
  oval(bone,neck,0,.183,.139,.174,.191,.243);
  for(const s of sides){
   const flap=raised?1.09+.73*sin(30*t):.1+.066*sin(t*4);
   oval(bone,male?0x803f30:cream,s*(.197+.158*sin(flap)),-.051,.072-.104*cos(flap),
    .082,.217,.144,-.23,-s*flap);
   for(let i=-1;i<=1;i++)oval(bone,male?(i?tail:0x107379):0xe8cda7,
    s*(.212+.246*sin(flap)),-.142+i*.074,.082-.163*cos(flap),.066,.081,.094,-.62,-s*flap)
  }
  joint(head,bone,0,.239+.031*sin(step)+.08*peck,.334-.17*peck,-.78*peck,.11*sin(t*2),-a.look);
  oval(head,neck,0,0,0,.165,.173,.168);
  for(let j=-1;j<=1;j++)oval(head,red,0,j*.071,.161+(j===0?.031:0),.052,.057,male?.107:.064,-.26);
  oval(head,red,0,.146,-.112,.058,.044,.084);
  part(wing,head,gold,0,.193,-.026,.081,.122,.056);
  for(const s of sides){
   oval(head,ink,.121*s,.107,.03,.029,.027,sin(t*2)>.992?.006:.038);
   oval(head,white,.125*s,.126,.047,.009,.009,.012)
  }
 }
 function symbol(mesh,x,y,z,r,color,roll){
  pose.position.set(x,y,z);pose.scale.setScalar(r);pose.quaternion.copy(camera.quaternion);
  pose.rotateZ(roll);pose.updateMatrix();
  if(mesh.count>=mesh.instanceMatrix.count)return;
  mesh.setMatrixAt(mesh.count,pose.matrix);mesh.setColorAt(mesh.count++,tint.setHex(color))
 }
 function reactions(){
  if(friend?.visible){
   const p=clamp((time-friend.pat)/1.48,0,1);
   if(p<1)for(let i=-1;i<=1;i++)symbol(hearts,friend.x+i*p*.58,friend.y,
    friend.z+1.02+p*.89+friend.lift-.12*abs(i),(.047+.106*sin(p*PI))*(1-.32*abs(i))*(1-p*p),
    i===0?0xff4062:0xff98a5,.17*sin(p*7+i))
  }
  for(let i=bursts.length-1;i>=0;i--){
   const b=bursts[i],p=(time-b.start)/1.62;
   if(p>=1){bursts.splice(i,1);continue}
   for(let j=0;j<12;j++){
    const ang=j*2.4+b.phase,r=.17+(.91+.23*(j%4))*Math.sqrt(p),k=1-p*p;
    const x=b.x+r*cos(ang),y=b.y+r*sin(ang),z=b.z+p*(8+j%3-9*p);
    if(b.fowl&&j%3!==0){
     joint(root,null,x,y,z,sin(p*10+j),cos(p*5+j),ang+p*9,k);
     oval(root,j%3===1?white:cream,0,0,0,.072,.029,.231);
     oval(root,0xb48451,0,0,-.121,.013,.032,.14)
    }else symbol(stars,x,y,z,.185*k,j%2?gold:white,p*6+ang)
   }
  }
 }
 function bird(x,y,z,dir,phase,bank,size){
  joint(root,null,x,y,z,.04*sin(phase),bank,-dir,size);
  oval(root,white,0,0,0,.103,.334,.097);
  oval(root,white,0,.261,.075,.082,.108,.088);
  part(wing,root,gold,0,.389,.056,.043,.115,.038);
  part(wing,root,0x526176,0,-.318,.016,.156,.215,.035,.21);
  const glide=clamp(1.42*sin(.19*phase)+.69,0,1);
  const lift=.14+.56*glide*sin(phase);
  for(const s of sides){
   const a=.382*cos(lift),h=.382*sin(lift);
   part(wing,root,0xf2f8ff,s*a,0,h,.493,.24,.056,0,-s*lift,s*.05);
   joint(bone,root,s*a*2,.023,h*2,0,-s*(lift-.45+glide*.19*sin(phase-.5)),0);
   part(wing,bone,0x38485d,s*.222,-.13,0,.344,.141,.04,0,0,-s*.46)
  }
 }
 function update(dt,focus,air){
  time+=dt;
  for(const b of batches)b.count=0;
  if(friend&&(!onFoot()||hypot(friend.x-player.x,friend.y-player.y)>33)){
   friend.homeX=friend.x;friend.homeY=friend.y;friend=null;trail.length=0
  }
  for(const a of pets){
   a.visible=false;
   if(abs(focus.x-a.x)>79||abs(focus.y-a.y)>79)continue;
   if(hypot(focus.x-a.x,focus.y-a.y)>79)continue;
   move(a,dt);
   a.visible=!air&&!solidAt(a.x,a.y)&&!armor.blocks(a.x,a.y,.23);
   if(a.visible){if(a.fowl)chicken(a);else pet(a)}
  }
  reactions();
  for(const f of flocks){
   if(hypot(f.x-focus.x,f.y-focus.y)>(air?310:240)+f.rx)continue;
   const t=time*(7.5/f.rx)+f.phase,ax=cos(t),ay=sin(t);
   const x=f.x+ax*f.rx,y=f.y+ay*f.ry;
   const dir=atan2(-f.rx*ay,f.ry*ax),dx=sin(dir),dy=cos(dir);
   for(let j=0;j<f.count;j++){
    const row=Math.ceil(j/2),k=j%2?row:-row;
    const bx=x+k*dy*3.5-row*dx*2.3,by=y-k*dx*3.5-row*dy*2.3;
    const bz=f.z+sin(time*.77+j*.42)*1.42+.69*k;
    bird(bx,by,bz,dir,time*(8.3+.29*j)+j*1.41,.17*sin(time+j*.4)+.18,.84+.071*(j%3))
   }
  }
  for(const b of batches){
   b.visible=!!b.count;
   if(!b.visible)continue;
   b.instanceMatrix.needsUpdate=b.instanceColor.needsUpdate=true
  }
 }
 reset();return {update,reset,flee,pick,near,interact,nearestPet}
}
