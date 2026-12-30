'use strict';
// Two campus-run mounts. Z up, +Y forward. Each rigid part is batched once
// with the same materials and lighting as the pilot.
const cycles=(()=>{
 const {part,lamp}=Toys,side=[-1,1],half=PI/2;
 const navy=0x172c46,ink=0x0f192a,tire=0x1c2532,alloy=0x9ebbd0,steel=0x50627b,
  teal=0x00c3ab,mint=0x8cffe1,sea=0x067770,cream=0xfff3d0,gold=0xffbd24,
  amber=0xff8c0b,orange=0xe65813,red=0xff3823;
 const models=new Map();
 function hoop(add,color,r,t,n=32){
  add(new T.TorusGeometry(r,t,8,n),color,0,0,0,1,1,1,0,half);
 }
 function fender(add,color,y,z,r,w,h,from,to){
  const points=[];
  for(let i=0;i<=14;i++){
   const theta=mix(from,to,i/14);
   points.push(new V(0,r*sin(theta),r*cos(theta)))
  }
  add(new T.TubeGeometry(new T.CatmullRomCurve3(points),16,h,10,false),color,0,y,z,w/h,1,1)
 }
 function wheel(parent,motor,y,r){
  const wheel=part(parent,motor?'Scooter wheel':'Bicycle wheel',({add,rod,tube})=>{
   const t=motor?.092:.046;
   hoop(add,tire,r-t,t);
   hoop(add,motor?navy:cream,r-t*1.69,t*.44);
   hoop(add,alloy,r-t*2.1,t*.3);
   const n=motor?6:12;
   for(let i=0;i<n;i++){
    const a=i*PI*2/n,b=a+.35,R=r-2*t;
    rod(motor?alloy:steel,[0,.047*sin(b),.047*cos(b)],[0,R*sin(a),R*cos(a)],motor?.022:.008);
    if(i===0||i===n/2)tube(gold,0,0,(i?-1:1)*(R-.023),.023,motor?.11:.05,.022,0,0,half,8)
   }
   tube(ink,0,0,0,motor?.094:.051,motor?.213:.143,motor?.094:.051,0,0,half);
   tube(motor?gold:teal,0,0,0,motor?.069:.034,motor?.223:.156,motor?.069:.034,0,0,half)
  });
  wheel.position.set(0,y,r);
  return wheel
 }
 function bicycle(root){
  part(root,'Jade • frame',({add,rod,ball,box,tube})=>{
   // Open city-bike frame, seat post and twin rear stays.
   rod(teal,[0,-.046,.348],[0,-.197,.732],.06,.045);
   rod(teal,[0,-.046,.348],[0,.55,.815],.064,.05);
   rod(mint,[0,.17,.518],[0,.26,.588],.064);
   rod(sea,[0,.296,.616],[0,.327,.64],.063);
   rod(steel,[0,-.19,.70],[0,-.222,.812],.032);
   box(navy,0,-.204,.808,.319,.315,.09,.044);
   ball(ink,0,-.131,.817,.113,.177,.039);
   box(mint,0,-.34,.798,.23,.044,.024,.009);
   fender(add,teal,-.665,.366,.389,.076,.016,-1.67,1.1);
   for(const s of side){
    const axle=[s*.079,-.665,.366];
    rod(teal,axle,[s*.041,-.046,.348],.022);
    rod(steel,axle,[s*.032,-.192,.709],.022);
    rod(sea,axle,[s*.135,-.87,.804],.016);
    rod(sea,[s*.134,-.36,.804],[0,-.176,.697],.017);
    rod(sea,[s*.144,-.916,.804],[s*.144,-.354,.804],.015)
   }
   for(let i=0;i<4;i++)rod(teal,[-.146,-.365-.18*i,.804],[.146,-.365-.18*i,.804],.014);
   box(navy,0,-.907,.776,.272,.067,.127,.023);
   box(cream,0,-.945,.775,.23,.022,.089,.01);
   box(red,0,-.962,.775,.192,.02,.062,.009);
   rod(steel,[.096,-.665,.315],[.096,-.046,.217],.011);
   rod(steel,[.096,-.665,.415],[.096,-.046,.479],.011);
   tube(sea,.094,-.665,.366,.057,.04,.057,0,0,half);
   tube(navy,0,-.046,.348,.073,.224,.073,0,0,half)
  });
  const crank=part(root,'Jade • crank',({add,rod,tube})=>{
   add(new T.TorusGeometry(.128,.014,6,24),sea,.096,0,0,1,1,1,0,half);
   for(const s of side){
    rod(alloy,[s*.132,0,0],[s*.132,0,s*.135],.026);
    rod(steel,[s*.131,0,s*.135],[s*.248,0,s*.135],.019)
   }
   tube(gold,0,0,0,.032,.327,.032,0,0,half)
  });
  crank.position.set(0,-.046,.348);
  const pedals=side.map(()=>part(root,'Jade • pedal',({box})=>{
   box(ink,0,0,0,.214,.138,.04,.012);
   for(const s of side)box(gold,0,s*.07,0,.15,.009,.023)
  }));
  return {crank,pedals}
 }
 function scooter(root){
  part(root,'Sun • motor and fairing',({add,rod,box,tube,loft})=>{
   // Step-through deck, raised saddle and separate battery compartment.
   box(orange,0,.059,.179,.64,.648,.096,.043);
   box(gold,0,.059,.225,.664,.64,.063,.029);
   box(ink,0,.059,.258,.598,.612,.025,.012);
   for(let j=0;j<6;j++)box(steel,0,-.089+.064*j,.272,.557,.012,.006);
   loft(amber,[[.20,.193,.15,0,-.21],[.27,.248,.175,0,-.22],[.49,.26,.17,0,-.238],
    [.54,.294,.37,0,-.414],[.593,.306,.474,0,-.456],[.691,.293,.428,0,-.418],[.727,.22,.337,0,-.393]]);
   box(navy,0,-.375,.724,.48,.782,.123,.061,.041);
   box(ink,0,-.397,.75,.451,.734,.094,.046,.041);
   box(navy,0,-.68,.493,.28,.386,.09,.043);
   fender(add,orange,-.665,.296,.33,.139,.027,-1.77,1.07);
   box(navy,0,-.865,.618,.432,.108,.136,.045);
   box(cream,0,-.91,.619,.398,.044,.106,.018);
   box(red,0,-.925,.622,.35,.044,.077,.014);
   // Small rear bumper, shocks, motor housings, turn signals and stripes.
   for(const s of side){
    rod(steel,[s*.136,-.665,.296],[s*.158,-.216,.309],.057);
    rod(navy,[s*.142,-.665,.296],[s*.222,-.5,.609],.043);
    for(let j=0;j<4;j++){
     const k=j*.16+.233;
     rod(gold,[s*(.142+.08*k),-.665+.165*k,.296+.313*k],[s*(.146+.08*k),-.657+.165*k,.312+.313*k],.054)
    }
    tube(navy,s*.143,-.665,.296,.114,.078,.114,0,0,half);
    tube(steel,s*.178,-.665,.296,.069,.037,.069,0,0,half);
    tube(gold,s*.2,-.665,.296,.04,.02,.04,0,0,half);
    box(gold,s*.25,-.832,.62,.102,.122,.058,.022);
    box(cream,s*.289,-.401,.62,.039,.283,.054,.015,.12);
    rod(steel,[s*.19,-.612,.679],[s*.19,-.85,.767],.024);
   }
   rod(navy,[-.19,-.85,.767],[.19,-.85,.767],.029);
   box(navy,0,-1.02,.356,.215,.052,.128,.022,-.195);
   box(gold,0,-1.049,.361,.194,.02,.101,.01,-.195);
   for(const s of side)box(ink,s*.031,-1.062,.363,.057,.012,.028,0,-.195,0,-s*.35);
   // Rounded leg shield with a contrasting face and vent slits.
   box(amber,0,.388,.566,.658,.12,.776,.05,-.334);
   box(gold,0,.482,.779,.57,.16,.38,.064,-.334);
   box(navy,0,.576,.82,.354,.12,.227,.04,-.206);
   for(let j=0;j<3;j++)box(alloy,0,.654-.011*j,.885-.053*j,.248-.044*j,.016,.02,.004,-.206)
  });
  part(root,'Sun • tail light',({box})=>box(0xff342a,0,-.949,.625,.313,.01,.039,.004),lamp);
  return {}
 }
 function frontFork(root,motor,r){
  const fork=new T.Group(),h=motor?1.151:1.194;
  root.add(fork);
  fork.position.y=.55;
  part(fork,motor?'Sun • fork':'Jade • fork',({add,box,ball,tube,rod})=>{
   const frame=motor?amber:teal;
   fender(add,frame,.115,r,r+.03,motor?.139:.066,.022,-.84,1.19);
   rod(navy,[0,.014,.787],[0,-.059,h],.037);
   rod(frame,[0,.022,.737],[0,-.02,.966],.05);
   rod(alloy,[0,-.056,h-.019],[0,-.095,h],.036);
   rod(steel,[-.245,-.095,h],[.245,-.095,h],.027);
   for(const s of side){
    const x=motor?.125:.077;
    rod(steel,[s*x,.115,r],[s*x,.054,.65],motor?.035:.022);
    rod(frame,[s*x,.065,.57],[s*x,.024,.73],motor?.053:.03);
    rod(frame,[s*x,.024,.73],[0,.02,.765],.033);
    tube(gold,s*x,.115,r,.039,.05,.039,0,0,half);
    rod(steel,[s*.245,-.095,h],[s*.336,-.164,h],.027);
    rod(ink,[s*.326,-.164,h],[s*.558,-.164,h],.041);
    rod(frame,[s*.548,-.164,h],[s*.572,-.164,h],.045);
    rod(gold,[s*.325,-.164,h],[s*.346,-.164,h],.043);
    rod(alloy,[s*.308,-.14,h],[s*.485,-.057,h-.061],.012);
    if(motor){
     rod(steel,[s*.31,-.11,h],[s*.536,.004,h+.236],.016);
     box(navy,s*.553,.011,h+.243,.172,.063,.124,.03,0,0,s*.287);
     box(0x82ceec,s*.559,-.018,h+.244,.136,.014,.094,.006,0,0,s*.287);
     box(gold,s*.199,.045,h-.029,.15,.143,.061,.027)
    }
   }
   if(motor){
    box(amber,0,-.043,h,.55,.217,.182,.079);
    tube(navy,0,.075,h,.136,.194,.128);
    tube(cream,0,.174,h,.115,.039,.113);
    box(navy,0,-.133,h+.043,.227,.089,.123,.026,.301);
    box(0x49ecd9,0,-.18,h+.055,.157,.022,.059,.008,.301)
   }else{
    tube(navy,0,.061,.921,.072,.144,.073);
    tube(gold,0,.126,.921,.068,.055,.063);
    ball(gold,-.265,-.121,h+.047,.052,.052,.041)
   }
  });
  part(fork,motor?'Sun • light':'Jade • light',({tube})=>{
   const radi=motor?.093:.052;
   tube(0xfffbc6,0,motor?.201:.156,motor?h:.921,radi,.021,radi)
  },lamp);
  return {fork,h,front:wheel(fork,motor,.115,r)}
 }
 function make(kind){
  const root=new T.Group(),motor=kind==='ebike',r=motor?.296:.366;
  root.name=motor?'校园跑 • 电动车':'校园跑 • 自行车';
  const spots=side.map(s=>{
   const spot=shadowDisk(.63,motor?.39:.27);
   spot.position.set(0,s*.665,.022);root.add(spot);return spot
  });
  return {root,r,motor,spots,rear:wheel(root,motor,-.665,r),
   ...frontFork(root,motor,r),...(motor?scooter:bicycle)(root)}
 }
 const feet=side.map(()=>new V()),hands=side.map(()=>new V());
 let model,prevYaw=0,steer=0,roll=0,theta=0;
 function contact(s,heading){
  const x=player.x+s*.665*sin(heading),y=player.y+s*.665*cos(heading);
  return clamp(shelter.floor(x,y,player.z)-player.z,-.24,.24)
 }
 function update(dt,kind){
  if(!onFoot()||!(kind==='bike'||kind==='ebike'))kind=null;
  const current=kind&&models.get(kind);
  if(model&&(model!==current||model.root.parent!==hero.root)){
   const parent=model.root.parent;
   parent.rotation.x=parent.rotation.y=0;
   model.root.removeFromParent();
   model=null
  }
  if(!kind)return;
  const heading=-hero.root.rotation.z;
  if(!model){
   model=current||make(kind);models.set(kind,model);
   hero.root.add(model.root);
   prevYaw=heading;steer=roll=theta=0
  }
  const {r,rear,front,fork,motor,h,crank,pedals,spots}=model;
  const speed=velocity.x*sin(heading)+velocity.y*cos(heading);
  const turn=dt?clamp(angle(heading-prevYaw)/dt,-3,3):0;
  prevYaw=heading;
  steer=decay(steer,clamp(-turn*.086,-.182,.182),13,dt);
  roll=decay(roll,clamp(speed*turn*.006,-.18,.18),9,dt);
  // Follow the slope under both tires without moving the gameplay collider.
  const back=grounded?contact(-1,heading):0,ahead=grounded?contact(1,heading):0;
  hero.root.position.z=player.z+(back+ahead)*.5;
  hero.root.rotation.set(atan2(ahead-back,1.33),roll,-heading,'ZXY');
  for(const spot of spots){spot.visible=grounded;spot.rotation.y=-roll}
  const advance=grounded?speed*dt/r:0;
  rear.rotation.x=front.rotation.x=(rear.rotation.x-advance)%(PI*2);
  fork.rotation.z=steer;
  if(!motor){
   theta=(theta-advance*.216)%(PI*2);
   crank.rotation.x=theta
  }
  for(let i=0;i<2;i++){
   const s=side[i];
   hands[i].set(s*.438,-.164,h).applyQuaternion(fork.quaternion).add(fork.position);
   if(motor)feet[i].set(s*.176,.049,.275);
   else{
    const p=pedals[i].position;
    p.set(s*.247,0,s*.135).applyQuaternion(crank.quaternion).add(crank.position);
    feet[i].set(p.x,p.y-.07,p.z+.019)
   }
  }
  hero.ride(motor?-.211:-.2,motor?.795:.848,motor?.131:.233,feet,hands)
 }
 return {update,get active(){return !!model}}
})();
