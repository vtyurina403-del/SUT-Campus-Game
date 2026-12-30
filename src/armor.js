'use strict';

// Two compact arcade rigs. Local forward is +Y. Steering is separate from the sight.
function makeArmor(scene){
 const {sin,cos,PI,hypot,abs,exp,min,max}=Math,half=PI/2,turn=2*PI;
 const black=0x101d29,tyre=0x263442,steel=0x46566a,silver=0x9faeb3,
       enamel=0xfffae7,lemon=0xffdc46,red=0xff4930,glass=0x0d425a,cyan=0x43e4ee,cream=0xffecad;
 const rubber=new T.MeshStandardMaterial({vertexColors:true,roughness:.76});
 const paint=new T.MeshStandardMaterial({vertexColors:true,metalness:.09,roughness:.4});
 const node=(parent,x=0,y=0,z=0)=>{
  const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g
 };
 const dummy=new T.Object3D();
 // Bake static trim into the same mesh as its parent part to keep draw counts low.
 function part(parent,build,material=paint,count=0){
  const positions=[],colors=[],normals=[],indices=[];
  const vec=new V(),tint=new T.Color(),q=new T.Quaternion(),r=new T.Euler();
  function append(geo,col,x,y,z,rx=0,ry=0,rz=0){
   q.setFromEuler(r.set(rx,ry,rz,'ZXY'));
   const k=positions.length/3,p=geo.attributes.position,n=geo.attributes.normal;
   tint.setHex(col);
   for(let i=0;i<p.count;i++){
    vec.fromBufferAttribute(p,i).applyQuaternion(q);positions.push(x+vec.x,y+vec.y,z+vec.z);
    vec.fromBufferAttribute(n,i).applyQuaternion(q);normals.push(vec.x,vec.y,vec.z);
    colors.push(tint.r,tint.g,tint.b)
   }
   if(geo.index){for(const j of geo.index.array)indices.push(k+j)}
   else for(let i=0;i<p.count;i++)indices.push(k+i)
  }
  function box(c,x,y,z,w,l,h,rx=0,ry=0,rz=0){
   append(new T.BoxGeometry(w,l,h),c,x,y,z,rx,ry,rz)
  }
  function tube(c,x,y,z,r,d,rx=0,rz=0,r2=r,n=16){
   append(new T.CylinderGeometry(r2,r,d,n),c,x,y,z,rx,0,rz)
  }
  // Bevelled, tapered cross sections allow for wedge noses and tiered turrets.
  function shell(c,x,y,z,sections){
   const p=[],idx=[];
   for(const [e,w,l,bevel,dy=0] of sections){
    const a=w/2,b=l/2,s=bevel,o=p.length/3;
    for(const [u,v] of [[-a+s,-b],[a-s,-b],[a,-b+s],[a,b-s],[a-s,b],[-a+s,b],[-a,b-s],[-a,-b+s]])
     p.push(u,v+dy,e);
    if(!o)continue;
    for(let j=0;j<8;j++){
     const h=o+j,k=o+(j+1)%8;
     idx.push(h-8,k-8,k,k,h,h-8)
    }
   }
   const k=p.length/3-8;
   for(let j=1;j<7;j++)idx.push(0,j+1,j,k,k+j,k+j+1);
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);
   const flat=g.toNonIndexed();flat.computeVertexNormals();append(flat,c,x,y,z)
  }
  build({box,tube,shell});
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(indices);
  const mesh=count?new T.InstancedMesh(g,material,count):new T.Mesh(g,material);
  mesh.castShadow=mesh.receiveShadow=true;
  if(count){mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)}
  parent.add(mesh);return mesh
 }
 function build(kind){
  const tank=kind==='tank',color=tank?0xffa013:0x14c1b8,bright=tank?0xffcc36:0x5ef2ca;
  const shadow=tank?0xc95717:0x00768b,sticker=tank?black:enamel;
  const root=node(scene),suspension=node(root);
  root.name=tank?'蜜蜂 · 履带车':'雨燕 · 轮式车';
  const deck=tank?1.47:1.65;
  const wheelsAt=tank?[-1.68,-.84,0,.84,1.68]:[-1.79,-.59,.59,1.79];
  const wheelR=tank?.393:.555,wheelX=tank?1.13:1.15;
  const halfX=tank?1.55:1.51,halfY=tank?2.38:2.44;
  const sides=[-1,1];
  // Lower hull, side armour skirts, utility racks, lights and the rear hatch.
  part(suspension,({box,tube,shell})=>{
   shell(black,0,0,0,[[.34,1.36,3.86,.19],[.7,1.93,4.33,.24],[1.1,2.16,4.31,.24]]);
   if(tank){
    shell(shadow,0,0,0,[[.65,1.7,4.08,.2],[1.15,2.42,4.56,.3],[1.24,2.42,4.55,.3]]);
    shell(color,0,0,0,[[1.15,2.81,4.45,.24],[1.27,2.84,4.5,.21],[1.47,2.4,3.86,.26,-.08]]);
    // Rear engine grilles, edge rails, hazard flashes.
    for(let j=0;j<8;j++)box(black,0,-1.9+j*.082,1.48,1.28,.054,.03);
    box(steel,0,-2.21,1,.85,.1,.27);
    for(const s of sides){
     box(black,s*.42,-2.275,1,.14,.055,.27,0,.44);
     tube(black,s*.73,-2.19,1.18,.136,.32);
     tube(silver,s*.73,-2.34,1.18,.115,.052);
     tube(black,s*.73,-2.372,1.18,.076,.034);
     box(sticker,s*.49,1.91,1.37,.17,.66,.032,-.56);
    }
   }else{
    shell(shadow,0,0,0,[[.64,1.74,3.78,.13],[1.11,2.66,4.79,.27],[1.23,2.77,4.85,.24]]);
    shell(color,0,0,0,[[1.21,2.77,4.86,.25],[1.4,2.68,4.57,.2,-.09],[1.65,2.33,3.69,.3,-.32]]);
    shell(enamel,0,1.05,1.65,[[0,2.03,1.12,.15],[.14,1.94,.99,.15,-.05],[.2,1.81,.89,.14,-.05]]);
    box(black,0,-2.27,1.13,1.42,.13,.95);
    box(steel,0,-2.352,1.13,1.27,.05,.83);
    for(const s of sides){
     box(color,s*.317,-2.394,1.1,.58,.07,.71);
     box(black,s*.317,-2.44,1.24,.37,.033,.23);
     box(glass,s*.317,-2.456,1.24,.27,.023,.14);
     box(silver,s*.097,-2.456,1,.093,.065,.08);
     box(black,s*.474,1.737,1.6,.82,.41,.055,-.386);
     box(glass,s*.474,1.735,1.63,.729,.337,.04,-.386);
     box(cyan,s*.474,1.62,1.691,.713,.049,.013,-.386);
     box(sticker,s*.181,2.12,1.458,.168,.54,.026,-.405);
    }
    box(tyre,0,-2.39,.674,1.52,.17,.12);
    box(silver,0,-2.49,.693,1.42,.114,.053)
   }
   for(const s of sides){
    const x=s*1.127;
    const top=tank?1.25:1.38;
    shell(black,x,0,top-.15,[[0,.81,4.64,.109],[.105,.84,4.72,.109]]);
    shell(color,x,0,top-.05,[[0,.886,4.65,.13],[.126,.847,4.58,.123],[.204,.73,4.41,.13]]);
    // Stepped fairings with fasteners, alternating high-visibility panels.
    if(tank){
     for(let j=0;j<5;j++){
      const y=(j-2)*.83;
      shell(j===2?black:shadow,x,y,0,[[.73,.76,.742,.095],[1.132,.833,.8,.067]]);
      box(j===2?steel:color,s*1.527,y,.941,.068,.691,.273);
      for(const k of sides)tube(silver,s*1.566,y+k*.252,.985,.03,.034,0,s*half,.03,7)
     }
    }else{
     for(const y of wheelsAt)box(black,x,y,1.104,.7,.853,.104);
     for(const y of [-1.18,0,1.18]){
      box(shadow,x,y,.98,.655,.29,.374);
      box(enamel,s*1.463,y,1,.05,.18,.257)
     }
    }
    for(const y of [-1.85,-1.68,.77])box(sticker,x,y,top+.119,.864,.096,.194);
    // Rear lamps wrap around the fenders.
    box(black,x,-2.33,top-.013,.61,.11,.238);
    box(red,x,-2.398,top-.008,.46,.04,.106);
    box(cream,x+s*.19,-2.412,top-.001,.06,.026,.089);
    box(black,x,2.283,top-.068,.6,.128,.28);
    box(enamel,x,2.357,top-.026,.407,.06,.132);
    box(cyan,x,2.394,top-.025,.22,.021,.094);
    tube(black,s*.771,-1.7,deck+.029,.111,.11,half);
    tube(steel,s*.771,-1.7,deck+.179,.066,.227,half);
    if(s<0){
     tube(black,s*.771,-1.7,deck+.84,.025,1.15,half,0,.01,6);
     tube(bright,s*.771,-1.7,deck+1.402,.041,.142,half,0,.033,7)
    }
    box(tyre,s*1.08,-.651,top+.243,.472,1,.156);
    box(steel,s*1.08,-.651,top+.338,.43,.95,.08);
    for(const y of [-.942,-.37])box(sticker,s*1.08,y,top+.305,.475,.064,.183);
   }
   tube(black,0,0,deck+.045,tank?.933:.742,.14,half,0,tank?.889:.707,24);
  });
  // Free-spinning hubs share a single instanced wheel mesh.
  const rollers=part(root,({box,tube})=>{
   const r=wheelR,w=tank?.399:.57;
   tube(black,0,0,0,r,w,0,half,r,20);
   for(const s of sides){
    tube(tyre,s*w*.51,0,0,r*.97,.077,0,half,r*.97,20);
    tube(tank?shadow:steel,s*(w*.5+.041),0,0,r*.744,.076,0,half);
    tube(black,s*(w*.5+.084),0,0,r*.586,.041,0,half);
    tube(color,s*(w*.5+.11),0,0,r*.353,.051,0,half,r*.353,8);
    tube(silver,s*(w*.5+.147),0,0,r*.17,.04,0,half,r*.17,6);
    for(let j=0;j<6;j++)tube(silver,s*(w*.5+.112),r*.48*cos(j*turn/6),r*.48*sin(j*turn/6),.022,.029,0,half,.022,6)
   }
   if(!tank)for(let i=0;i<20;i++){
    const a=i*turn/20;box(tyre,0,r*cos(a),r*sin(a),w*.98,.054,.103,a,0,.16*(i%2?1:-1))
   }
  },rubber,wheelsAt.length*2);
  // The tread pads run around a capsule instead of rotating in a circle.
  const linkCount=38,linkR=.457,axle=1.68,beltLength=axle*4+linkR*turn;
  const pads=tank?part(root,({box})=>{
   box(black,0,0,0,.696,beltLength/linkCount,.105);
   box(steel,0,0,.044,.725,.121,.064);
   box(tyre,0,0,.076,.541,.086,.028)
  },rubber,linkCount*2):null;
  const turret=node(suspension,0,0,deck+.086);
  part(turret,({box,tube,shell})=>{
   if(tank){
    shell(shadow,0,0,0,[[.021,1.83,1.85,.31],[.177,2.278,2.13,.32]]);
    shell(color,0,0,0,[[.17,2.274,2.156,.324],[.49,2.22,2.12,.304],[.849,1.738,1.62,.359,-.1]]);
    box(black,0,-1.054,.38,1.357,.165,.371);
    box(steel,0,-1.15,.379,1.174,.064,.253);
    for(let i=-3;i<=3;i++)box(black,i*.126,-1.189,.379,.064,.032,.165);
    for(const s of sides){
     box(bright,s*.845,-.192,.691,.27,.838,.216,0,s*.226);
     box(black,s*1.132,0,.35,.046,1.132,.27);
     for(let j=0;j<3;j++)box(enamel,s*1.16,(j-1)*.215,.35,.027,.116,.227,.3);
     box(bright,s*.582,-.588,.847,.136,.464,.034)
    }
   }else{
    shell(black,0,0,0,[[0,1.18,1.24,.238],[.206,1.834,1.643,.33]]);
    shell(enamel,0,0,0,[[.2,1.852,1.659,.33],[.356,1.807,1.59,.4],[.671,1.306,1.162,.24]]);
    box(steel,0,-.762,.384,.728,.121,.348);
    for(const s of sides){
     box(color,s*.56,-.544,.411,.321,.256,.344);
     box(black,s*.825,0,.415,.12,.685,.288,0,s*.474);
     box(cyan,s*.887,0,.441,.071,.5,.087,0,s*.474)
    }
   }
   const t=tank?.859:.68;
   tube(black,-.185,-.204,t,.431,.082,half);
   tube(color,-.185,-.204,t+.067,.385,.105,half,0,.342);
   tube(bright,-.185,-.204,t+.123,.273,.024,half);
   for(const s of sides)box(black,-.185+s*.108,-.204,t+.161,.044,.066,.097);
   box(steel,-.185,-.204,t+.223,.276,.069,.047);
   box(black,.389,.162,t+.103,.36,.348,.2);
   box(glass,.389,.34,t+.114,.304,.06,.138);
   box(cyan,.389,.379,t+.14,.243,.028,.038);
   box(red,.389,-.019,t+.136,.262,.046,.047);
  });
  const bore=node(turret,0,tank?.835:.694,tank?.405:.369);
  const barrel=node(bore);
  const length=tank?2.637:1.93;
  part(bore,({tube,box})=>{
   tube(steel,0,0,0,tank?.374:.261,1.06,0,half);
   for(const s of sides)tube(black,s*.517,0,0,tank?.353:.221,.098,0,half);
   if(!tank)box(color,0,0,.18,.987,.438,.182)
  });
  part(barrel,({tube,box})=>{
   for(const x of tank?[0]:[-.25,.25]){
    const r=tank?.182:.103;
    tube(black,x,length*.496,0,r,length);
    tube(tank?color:shadow,x,.553,0,r*1.406,.703);
    for(const f of [.69,.762,.832])tube(silver,x,length*f,0,r*1.1,length*.035);
    tube(steel,x,length-.225,0,r*1.42,.407);
    tube(bright,x,length-.203,0,r*1.447,.101);
    tube(black,x,length,0,r*1.325,.072);
    tube(tank?lemon:cyan,x,length+.04,0,r*.884,.025);
    tube(black,x,length+.061,0,r*.735,.027);
    if(tank)box(black,0,.587,.24,.199,.945,.092)
   }
  });
  const muzzle=node(barrel,0,length+.084,0);
  const flare=part(muzzle,({tube})=>{
   for(const x of tank?[0]:[-.25,.25]){
    tube(0xffca3b,x,.389,0,tank?.275:.17,.802,0,0,0,7);
    tube(cream,x,.243,0,tank?.356:.217,.491,0,0,.014,7)
   }
  },new T.MeshBasicMaterial({vertexColors:true}));
  flare.castShadow=flare.receiveShadow=flare.visible=false;
  const shade=shadowDisk(6.55,4.58);
  return {kind,root,suspension,turret,bore,barrel,muzzle,flare,shade,halfX,halfY,
   pos:new V(),body:new V(),previous:new V(),stroke:new Float32Array(wheelsAt.length*2),yaw:0,speed:0,steer:0,tank,wheelsAt,wheelR,wheelX,rollers,pads,linkCount,linkR,
   axle,beltLength,distance:[0,0],aim:0,elevation:.068,kick:0,tilt:0,roll:0,impact:0}
 }
 const truck=makeSalvoModel(scene);
 const launcher={kind:'salvo',root:truck.root,shade:shadowDisk(7.3,4.7),halfX:1.63,halfY:2.95,
  pos:new V(),body:new V(),previous:new V(),stroke:new Float32Array(6),tank:false,
  wheelsAt:[-2.065,-.755,1.83],wheelX:1.12,wheelR:.554,distance:[0,0],
  start:null,loaded:0,muzzle:truck.muzzle};
 const list=[build('tank'),build('ifv'),launcher];
 let active=null;
 // Rounded vehicle footprint in local space for contact and boarding.
 function proximity(car,x,y){
  const dx=x-car.pos.x,dy=y-car.pos.y,s=sin(car.yaw),c=cos(car.yaw);
  const a=abs(c*dx-s*dy)-car.halfX+.32,b=abs(s*dx+c*dy)-car.halfY+.32;
  return hypot(max(0,a),max(0,b))-.32
 }
 function blocks(x,y,r=.28){
  return list.some(v=>proximity(v,x,y)<r)
 }
 function nearby(p){
  let threshold=2.15,chosen=null;
  for(const v of list){
   const d=proximity(v,p.x,p.y);
   if(d<threshold&&abs(v.pos.z-p.z)<2.5){chosen=v.kind;threshold=d}
  }
  return chosen
 }
 // Collision is tested against every covered cell of the half-metre map.
 // Comparing adjacent heights lets a long hull straddle many stair treads.
 const hit={x:0,y:0,depth:0};
 function contact(car,x,y,yaw,margin=0,terrainOnly=false){
  hit.depth=0;
  if(!outskirts.contains(x,y,3)){hit.depth=Infinity;return true}
  const s=sin(yaw),c=cos(yaw),a=abs(s),b=abs(c);
  const w=car.halfX+margin,l=car.halfY+margin;
  if(!terrainOnly)for(const other of list){
  if(other===car)continue;
  const dx=x-other.pos.x,dy=y-other.pos.y;
  // SAT for each pair of chassis. Use the shortest separation as a slide direction.
  if(dx*dx+dy*dy<64){
   const u=abs(cos(other.yaw-yaw)),v=abs(sin(other.yaw-yaw));
   const cs=cos(other.yaw),sn=sin(other.yaw);
   const A=w+other.halfX*u+other.halfY*v-abs(dx*c-dy*s);
   const B=l+other.halfY*u+other.halfX*v-abs(dx*s+dy*c);
   const C=other.halfX+w*u+l*v-abs(dx*cs-dy*sn);
   const D=other.halfY+l*u+w*v-abs(dx*sn+dy*cs);
   const depth=min(A,B,C,D);
   if(depth>hit.depth){
    const nx=depth===A?c:depth===B?s:depth===C?cs:sn;
    const ny=depth===A?-s:depth===B?c:depth===C?-sn:cs;
    const sign=dx*nx+dy*ny<0?-1:1;
    hit.depth=depth;hit.x=nx*sign;hit.y=ny*sign;
   }
  }
  }
  const rx=b*w+a*l+.25,ry=a*w+b*l+.25,rw=w+.25*(a+b),rl=l+.25*(a+b);
  const x1=x+rx,y1=y+ry;
  const floor=height(x,y);
  for(let px=Math.ceil((x-rx)*2)*.5;px<x1;px+=.5){
   const dx=x-px;
   for(let py=Math.ceil((y-ry)*2)*.5;py<y1;py+=.5){
    const dy=y-py,u=dx*c-dy*s,v=dx*s+dy*c;
    const A=rw-abs(u),B=rl-abs(v);
    if(A<=0||B<=0)continue;
    if(!solidAt(px,py,car===launcher?2.72:2.16)&&!shelter.blocks(px,py,floor,car===launcher?4.6:3.18)){
     const h=height(px,py);
     if(abs(h-floor)<.48)continue;
     // Only the higher-contrast endpoint needs to test the edge. A slope
     // may change by much more than a kerb across the full wheelbase.
     if((abs(dx)<.25||abs(h-height(px+.5*Math.sign(dx),py))<=1.01)&&
        (abs(dy)<.25||abs(h-height(px,py+.5*Math.sign(dy)))<=1.01))continue
    }
    const C=rx-abs(dx),D=ry-abs(dy),depth=min(A,B,C,D);
    if(depth<=hit.depth)continue;
    const nx=depth===A?c:depth===B?s:depth===C?1:0;
    const ny=depth===A?-s:depth===B?c:depth===C?0:1;
    const sign=dx*nx+dy*ny<0?-1:1;
    hit.depth=depth;hit.x=nx*sign;hit.y=ny*sign
   }
  }
  return hit.depth>0
 }
 function position(car,x,y,yaw){
  car.pos.set(x,y,height(x,y));car.yaw=car.aim=yaw;car.elevation=.065;
  car.kick=car.steer=car.tilt=car.roll=car.impact=car.speed=0;
  car.distance.fill(0);
  car.clock=car.stuck=0;
  car.body.copy(car.pos);car.previous.copy(car.pos)
 }
 function findFree(car,origin,yaw,manual,avoid=null,clearAhead=0){
  const minimum=manual?2.4:0;
  for(const d of [0,1.25,2.4,3.5,4.5,6,8,10,13,17,22,27,33,40,50,65,80]){
   if(d<minimum||!manual&&d>17)continue;
   const n=d?Math.ceil(d*3.2):1;
   for(let i=0;i<n;i++){
    const a=yaw+PI+turn*Math.ceil(i*.5)*(i%2?1:-1)/n;
    const x=origin.x+sin(a)*d,y=origin.y+cos(a)*d;
    if(avoid&&hypot(x-avoid.x,y-avoid.y)<3.3)continue;
    if(solidAt(x,y)||contact(car,x,y,yaw,manual?.32:0))continue;
    if(clearAhead&&contact(car,x+clearAhead*sin(yaw),y+clearAhead*cos(yaw),yaw))continue;
    position(car,x,y,yaw);return true
   }
  }
  return false
 }
 function rescue(){
  return !!active&&findFree(active,active.pos,active.yaw,true)
 }
 function enter(kind,player,yaw,parked=false){
  const car=list.find(v=>v.kind===kind);
  if(!car)return false;
  if(active===car)return true;
  const ref=active?active.pos:player;
  if(!parked||car.pos.distanceTo(ref)>4.6||contact(car,car.pos.x,car.pos.y,car.yaw)){
   // A valid parking spot may have the bumper flush against a lamp.
   // Prefer space to pull out, but still allow summoning in narrow places.
   if(!findFree(car,ref,yaw,false,null,.6)&&!findFree(car,ref,yaw,false))return false
  }
  if(active)active.speed=0;
  active=car;car.speed=car.steer=0;car.aim=car.yaw;car.elevation=.065;
  return true
 }
 function leave(player){
  if(!active)return false;
  const a=active,c=cos(a.yaw),s=sin(a.yaw);
  for(const d of [2.28,2.92,3.45,4.9,6,8,11,15]){
   for(let j=0;j<16;j++){
    const b=j*PI/16*(j%2?1:-1),u=cos(b)*d,w=sin(b)*d;
    const x=a.pos.x+c*u+s*w,y=a.pos.y-s*u+c*w;
    const z=height(x,y);
    if(abs(z-a.pos.z)<(d<3?1.7:.85)&&!blocks(x,y,.55)&&walkable(x,y,z)){
     player.set(x,y,z);
     a.speed=a.steer=0;active=null;return true
    }
   }
  }
  return false
 }
 // Project a rejected move along the contact tangent. Limit separation to
 // this tick's travel so a tight corner cannot eject a vehicle through a wall.
 function settle(v,x,y,yaw,budget){
  let allowance=budget+.0001;
  for(let i=0;i<4;i++){
   if(!contact(v,x,y,yaw)){
    v.body.set(x,y,height(x,y));v.yaw=yaw;return true
   }
   const d=hit.depth+.00001;
   if(d>allowance)return false;
   x+=hit.x*d;y+=hit.y*d;allowance-=d
  }
  return false
 }
 const tick=1/180;
 function advance(v,side,gas){
  const t=v.tank,p=v.body,before=v.speed;
  v.previous.copy(p);
  v.steer=decay(v.steer,side,t?8:10,tick);
  const desired=gas*(gas>0?(t?17.4:v===launcher?21:29):(t?10:13));
  const limit=(gas*before<0?32:gas===0?(t?14:11):t?10.5:16)*tick;
  v.speed+=clamp(desired-before,-limit,limit);
  // Let the wheeled chassis turn out of a dead stop with the throttle held.
  const steerSpeed=abs(v.speed)<3.2*abs(gas)?3.2*gas:v.speed;
  const spin=t?v.steer*(1.68-.619*abs(v.speed)/17.4):v.steer*2.1*steerSpeed/(abs(steerSpeed)+5.9);
  const rot=spin*tick;
  let twist=0;
  if(abs(rot)>1e-8&&settle(v,p.x,p.y,v.yaw+rot,abs(rot)*3.25))twist=rot;
  const c=cos(v.yaw),s=sin(v.yaw),x=p.x,y=p.y;
  // Integrate speed along the road surface, not the horizontal projection.
  // Average the grade over a metre so a single stair edge cannot stop a car.
  const grade=height(x+s*.5,y+c*.5)-height(x-s*.5,y-c*.5);
  const pathScale=hypot(1,grade),distance=tick*v.speed/pathScale;
  let actual=0;
  if(distance&&settle(v,x+s*distance,y+c*distance,v.yaw,abs(distance)*1.01)){
   actual=(p.x-x)*s+(p.y-y)*c;
   if(abs(actual/distance)<.99)v.speed*=exp(-3.2*tick)
  }
  if(distance&&abs(actual)<abs(distance)*.02){
   if(abs(before)>2)v.impact=clamp(before*.05,-.5,1);
   v.speed=0
  }
  v.distance[0]+=actual*pathScale+twist*v.wheelX;
  v.distance[1]+=actual*pathScale-twist*v.wheelX;
  v.tilt=decay(v.tilt,clamp((v.speed-before)/tick,-12,12)*.0026,8,tick);
  v.roll=decay(v.roll,-.0036*v.speed*spin,6,tick)
 }
 function step(dt,side,gas,yaw,pitch){
  if(!active||dt<=0)return;
  const v=active;
  v.clock+=min(dt,.1);
  while(v.clock>=tick-1e-10){
   advance(v,side,gas);
   v.clock-=tick
  }
  v.pos.lerpVectors(v.previous,v.body,clamp(v.clock/tick,0,1));
  if(abs(v.steer)>.001&&contact(v,v.pos.x,v.pos.y,v.yaw))v.pos.copy(v.body);
  v.aim=yaw;v.elevation=clamp(pitch,-.14,.82);
  // The surface can change while parked on a bridge. Recover only if the
  // current pose itself has become illegal, never merely for hitting a wall.
  v.stuck=abs(v.speed)>.04?0:v.stuck+dt;
  if(v.stuck>.25){
   v.stuck=0;
   if(contact(v,v.body.x,v.body.y,v.yaw))rescue()
  }
 }
 function transform(mesh,i,x,y,z,rx,rz=0,size=1){
  dummy.position.set(x,y,z);dummy.rotation.set(rx,0,rz,'ZXY');dummy.scale.setScalar(size);
  dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix)
 }
 function animateWheels(v){
  const {axle,linkCount:n,linkR:r,beltLength:L}=v;
  const wheelY=v.wheelsAt;
  let idx=0;
  for(let i=0;i<2;i++){
   const x=(2*i-1)*v.wheelX;
   for(const y of wheelY){
    const turn=v.tank||y<0?0:-v.steer*(y>1?.36:.184);
    transform(v.rollers,idx,x,y,(v.tank?.55:.578)+v.stroke[idx],-v.distance[i]/v.wheelR,turn);idx++
   }
   if(!v.tank)continue;
   const phase=((v.distance[i]%L)+L)%L;
   for(let j=0;j<n;j++){
    const q=(phase+j*L/n)%L;
    let y,z,rot;
    if(q<axle*2){y=q-axle;z=r;rot=0}
    else if(q<axle*2+PI*r){
     rot=-(q-2*axle)/r;
     y=axle-r*sin(rot);z=r*cos(rot)
    }else if(q<4*axle+PI*r){
     y=axle*3+PI*r-q;z=-r;rot=-PI
    }else{
     rot=-PI-(q-4*axle-PI*r)/r;
     y=-axle-r*sin(rot);z=r*cos(rot)
    }
    const u=clamp((y+axle)*2/axle,0,4),k=min(3,Math.floor(u)),h=i*5+k;
    const spring=v.stroke[h]+(v.stroke[h+1]-v.stroke[h])*(u-k);
    transform(v.pads,j+i*n,x,y,.55+z+spring*(.5-.5*z/r),rot)
   }
  }
  v.rollers.instanceMatrix.needsUpdate=true;
  if(v.pads)v.pads.instanceMatrix.needsUpdate=true
 }
 // Least-squares contact plane through both rows of wheels. The remaining
 // height at each hub is its independent suspension stroke over steps.
 function support(v){
  const {x,y}=v.pos,s=sin(v.yaw),c=cos(v.yaw),ax=v.wheelX;
  // Craters can appear under a stationary vehicle, without a movement tick.
  v.pos.z=height(x,y);
  if(!v.speed)v.body.z=v.previous.z=v.pos.z;
  let base,longitudinal,lateral,i,pitch=0,bank=0;
  for(let pass=0;pass<2;pass++){
   base=longitudinal=lateral=i=0;
   let spread=0;
   const cp=cos(pitch),cb=cos(bank),cross=sin(pitch)*sin(bank);
   // On steep slopes the contact patches project closer to the chassis centre.
   // Refit using their tilted positions so an axle can follow a rounded lip.
   for(let side=-1;side<=1;side+=2){
    const u=side*ax;
    for(const w of v.wheelsAt){
     const dx=u*cb,dy=w*cp+cross*u;
     const z=height(x+c*dx+s*dy,y-s*dx+c*dy);
     v.stroke[i++]=z;
     base+=z;longitudinal+=z*w;lateral+=z*u;spread+=w*w
    }
   }
   base/=i;longitudinal/=spread;lateral/=i*ax*ax;
   if(!pass){
    pitch=Math.atan(longitudinal);bank=-Math.atan(lateral*cos(pitch));
    if(max(abs(pitch),abs(bank))<.15)break
   }else{
    pitch=Math.asin(clamp(longitudinal,-.72,.72));
    bank=-Math.asin(clamp(lateral/cos(pitch),-.68,.68))
   }
  }
  // Support the belly at a sharp crest without lifting it over a concave floor.
  base=max(base,v.pos.z-.22);
  v.root.position.set(x,y,base+.017);
  v.root.rotation.set(pitch,bank,-v.yaw,'ZXY');
  v.shade.position.set(x,y,v.pos.z+.061);v.shade.rotation.copy(v.root.rotation);
  const normalZ=cos(pitch)*cos(bank);
  i=0;
  for(let side=-1;side<=1;side+=2){
   for(const w of v.wheelsAt){
    const d=v.stroke[i]-base-w*longitudinal-side*ax*lateral;
    v.stroke[i++]=clamp(d*normalZ,-.25,.21)
   }
  }
 }
 function pose(v,dt){
  support(v);
  if(v===launcher){
   const age=v.start===null||now>=v.loaded?-1:now-v.start;
   truck.pose(dt,age,v);v.impact*=exp(-dt*8);
   return
  }
  const recoil=v.kick*(v.tank?.081:.026),sway=sin(v.distance[0]*2.85)*min(1,abs(v.speed)*.1);
  const yaw=v.yaw-v.aim;
  v.suspension.rotation.x=v.tilt-.09*v.impact+recoil*cos(yaw)+.008*sway;
  v.suspension.rotation.y=v.roll+recoil*sin(yaw);
  v.suspension.position.z=.017*sway-v.kick*.058;
  v.turret.rotation.z=yaw;
  v.bore.rotation.x=v.elevation;
  v.barrel.position.y=-v.kick*(v.tank?.322:.111);
  v.flare.visible=v.kick>.46;
  v.flare.scale.y=.5+v.kick*.85;
  v.kick*=exp(-dt*(v.tank?8:13));v.impact*=exp(-dt*8);
  v.roll*=exp(-dt*1.8);v.tilt*=exp(-dt*1.8);
  animateWheels(v)
 }
 const dust=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshLambertMaterial({
  color:0xdab789,transparent:true,opacity:.3,depthWrite:false
 }),36);
 dust.count=0;dust.frustumCulled=false;dust.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(dust);
 const motes=[];let nextDust=0,parkTimer=0;
 function animate(dt,yaw,pitch){
  parkTimer-=dt;
  const checkParked=parkTimer<0;
  if(checkParked)parkTimer=.3;
  for(const v of list){
   if(v===active){
    v.aim=yaw;v.elevation=clamp(pitch,-.14,.82);
    nextDust-=dt;
    if(abs(v.speed)>3&&nextDust<=0&&motes.length<34){
     const s=sin(v.yaw),c=cos(v.yaw),back=-Math.sign(v.speed)*v.halfY;
     const amount=clamp(abs(v.speed)*.045,.23,.89);
     for(const u of [-1.12,1.12])motes.push({
      x:v.pos.x+s*back+c*u,y:v.pos.y+c*back-s*u,z:v.pos.z+.12,
      vx:c*u*.42,vY:-s*u*.42,t:0,size:amount*(.48+.46*Math.random())
     });
     nextDust=.049
    }
   }else if(checkParked&&contact(v,v.pos.x,v.pos.y,v.yaw,0,true)){
    // Also handle a bridge removed after dismounting. Leave room for the pilot.
    findFree(v,v.pos,v.yaw,true,player)
   }
   pose(v,dt)
  }
  for(let i=motes.length-1;i>=0;i--){
   const m=motes[i];m.t+=dt*1.6;
   if(m.t>=1)motes.splice(i,1)
  }
  dust.count=motes.length;
  for(let i=0;i<motes.length;i++){
   const m=motes[i],t=m.t;
   transform(dust,i,m.x+m.vx*t,m.y+m.vY*t,m.z+t*.72,t*2,t*3,m.size*(.29+t*1.63)*(1-t*t))
  }
  dust.instanceMatrix.needsUpdate=true
 }
 function shoot(){
  if(!active)return null;
  const m=active.muzzle.getWorldPosition(new V());
  active.kick=1;
  return m
 }
 function reset(){
  active=null;nextDust=parkTimer=0;motes.length=dust.count=0;
  position(list[0],626,-454,1.13);
  position(list[1],629,-460,1.13);
  launcher.start=null;launcher.loaded=0;
  position(launcher,632,-466,1.13);
  if(contact(launcher,launcher.pos.x,launcher.pos.y,1.13))findFree(launcher,launcher.pos,1.13,false);
  launcher.root.visible=true;
  animate(0,0,0)
 }
 reset();
 function restoreRide(kind,p,angle,aim){
  const car=list.find(v=>v.kind===kind);
  if(!car)return false;
  for(const other of list)if(other!==car&&other.pos.distanceTo(p)<7)findFree(other,other.pos.clone(),other.yaw,true,p);
  if(!findFree(car,p,angle,false)&&!findFree(car,p,angle,true))return false;
  active=car;car.aim=aim;
  return true
 }
 // Bake fixed trim together. Instruments stay round at any aspect ratio.
 function cabin(kind){
  const air=kind==='plane',truck=kind==='salvo',tank=kind==='tank';
  const accent=air?0x3682a6:truck?red:tank?0xffa013:0x21c6b3;
  const panel=new T.Group();
  const dash=part(panel,({box,tube})=>{
   box(black,0,1.04,-1.04,2.36,.14,.33);
   box(accent,0,.958,-.886,2.31,.035,.032);
   box(steel,0,.965,-.936,2.23,.014,.019);
   for(const s of [-1,1]){
    const slope=s*(air?.56:.34);
    box(black,s*.795,1,-.887,.61,.08,.224,0,slope);
    box(accent,s*.774,1,-.778,.558,.084,.042,0,slope);
    box(steel,s*.776,.958,-.852,.43,.03,.05,0,slope);
    for(let k=-2;k<=2;k++)box(black,s*(.776+.076*k),.939,-.852-.076*k*Math.tan(slope),.037,.009,.056,0,slope);
    if(air){
     // Curved canopy bows, kept at the periphery even on a narrow screen.
     let a=.835,b=-.79;
     for(const [u,v] of [[.947,-.37],[.995,.05],[.95,.51],[.809,.936],[.65,1.12]]){
      const angle=atan2(u-a,v-b),len=hypot(u-a,v-b)+.018;
      box(black,s*(a+u)/2,1,(b+v)/2,.053,.109,len,0,s*angle);
      box(steel,s*(a+u)/2,.94,(b+v)/2,.017,.029,len,0,s*angle);
      a=u;b=v
     }
    }else if(truck){
     box(black,s*.977,1,-.22,.074,.1,1.63,0,s*.111);
     box(accent,s*.985,.962,-.24,.036,.05,1.62,0,s*.111);
     for(let k=-3;k<4;k++)box(k<1?cyan:steel,s*(.675+.019*k),.941,-.814,.014,.019,.032)
    }
   }
  });
  const barrel=air||truck?null:part(panel,({tube})=>{
    for(const x of tank?[0]:[-.062,.062]){
     const r=tank?.064:.034;
     tube(black,x,1.87,-.82,r,1.56);
     tube(accent,x,1.38,-.82,r*1.23,.56);
     for(const y of [1.73,1.89,2.05])tube(silver,x,y,-.82,r*1.1,.054);
     tube(steel,x,2.48,-.82,r*1.4,.34);
     tube(accent,x,2.55,-.82,r*1.44,.071)
    }
  });
  const gauge=part(panel,({tube,box})=>{
   tube(black,0,0,0,.128,.132);
   tube(steel,0,-.07,0,.107,.026);
   tube(glass,0,-.089,0,.092,.022);
   for(let k=-3;k<=3;k++){
    const a=k*.61;
    box(k===3?red:enamel,.071*sin(a),-.101,.071*cos(a),.008,.009,.019,0,a)
   }
   tube(silver,0,-.119,0,.015,.016)
  });
  const needle=part(gauge,({box})=>box(cyan,0,-.11,.036,.011,.008,.072));
  const opposite=gauge.clone();panel.add(opposite);
  gauge.position.set(-.543,.989,-.764);opposite.position.set(.543,.989,-.764);
  panel.traverse(m=>{m.castShadow=m.receiveShadow=false});
  panel.userData.instruments=aspect=>{
   gauge.scale.x=opposite.scale.x=1/aspect;
   if(barrel)barrel.scale.x=1/aspect;
   const speed=air?throttle/73:abs(active.speed)/(tank?17.4:truck?21:29);
   needle.rotation.y=3.66*(speed-.5);
   opposite.children[0].rotation.y=1.83*(air?(jet.z-148)/67:active.steer)
  };
  return panel
 }
 return {list,launcher,reset,restoreRide,enter,leave,cabin,park(){if(active)active.speed=0;active=null},step,animate,shoot,nearby,blocks,rescue,get active(){return active}}
}
