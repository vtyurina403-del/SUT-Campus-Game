'use strict';

// 烟花快车 • Z up, nose along +Y. Each port recoils and refills independently.
function makeSalvoModel(scene){
 const {PI,sin,cos,min,max}=Math,H=PI/2,sides=[-1,1];
 const ink=0x101d29,rubber=0x263442,steel=0x46566a,chrome=0xafc5cc,
       red=0xff4629,cherry=0xa6292a,apricot=0xff8b14,lemon=0xffda42,cream=0xfffae7,
       sea=0x007787,teal=0x0fc9bf,mint=0x81fff1,glass=0x08485d;
 const paint=new T.MeshStandardMaterial({vertexColors:true,metalness:.075,roughness:.43});
 const glow=new T.MeshBasicMaterial({vertexColors:true});
 function node(parent,x=0,y=0,z=0){
  const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g
 }
 const root=node(scene),cab=node(root),turret=node(cab,0,-1.54,0),rack=node(turret,0,.16,3.03);
 const wheelsAt=[-2.065,-.755,1.83],wheelX=1.12,wheelR=.554;
 turret.name='旋转底座';
 root.name='烟花快车';root.visible=false;
 // One colour-indexed mesh per rigid assembly. Repeated or animated pieces use instances.
 function batch(parent,name,draw,mat=paint,count=0){
  const p=[],n=[],rgb=[],idx=[],v=new T.Vector3(),q=new T.Quaternion(),e=new T.Euler(),tint=new T.Color();
  function append(g,c,x,y,z,rx=0,ry=0,rz=0){
   const start=p.length/3,{position:a,normal:b}=g.attributes;
   tint.setHex(c);q.setFromEuler(e.set(rx,ry,rz,'ZXY'));
   for(let i=0;i<a.count;i++){
    v.fromBufferAttribute(a,i).applyQuaternion(q);p.push(v.x+x,v.y+y,v.z+z);
    v.fromBufferAttribute(b,i).applyQuaternion(q);n.push(v.x,v.y,v.z);
    rgb.push(tint.r,tint.g,tint.b)
   }
   if(g.index)for(const i of g.index.array)idx.push(start+i);
   else for(let i=0;i<a.count;i++)idx.push(start+i)
  }
  const box=(c,x,y,z,w,l,h,rx,ry,rz)=>append(new T.BoxGeometry(w,l,h),c,x,y,z,rx,ry,rz);
  const tube=(c,x,y,z,r,l,r2=r,rx=0,rz=0,steps=16)=>append(new T.CylinderGeometry(r2,r,l,steps),c,x,y,z,rx,0,rz);
  // Soft octagonal toy panels with a narrow bevel on the horizontal edges.
  function panel(c,x,y,z,w,l,h,b=.085){
   const u=min(w*.21,l*.21,b),f=min(h*.32,u*.54),a=w/2-f,d=l/2-f;
   const s=new T.Shape();
   for(const [i,[dx,dy]] of [[u-a,-d],[a-u,-d],[a,u-d],[a,d-u],[a-u,d],[u-a,d],[-a,d-u],[-a,u-d]].entries())
    s[i?'lineTo':'moveTo'](dx,dy);
   s.closePath();
   const g=new T.ExtrudeGeometry(s,{depth:h-f*2,bevelThickness:f,bevelSize:f,bevelSegments:1});
   append(g,c,x,y,z-h*.5+f)
  }
  function star(c,x,y,z,r,rx=0,rz=0){
   const s=new T.Shape();
   for(let j=0;j<10;j++){
    const a=j*PI/5,f=j%2?r*.49:r;
    s[j?'lineTo':'moveTo'](f*sin(a),f*cos(a))
   }
   append(new T.ShapeGeometry(s),c,x,y,z,rx,0,rz)
  }
  draw({box,tube,panel,star,append});
  const g=new T.BufferGeometry();
  for(const [key,data] of [['position',p],['normal',n],['color',rgb]])g.setAttribute(key,new T.Float32BufferAttribute(data,3));
  g.setIndex(idx);
  const obj=count?new T.InstancedMesh(g,mat,count):new T.Mesh(g,mat);
  obj.name=name;obj.castShadow=obj.receiveShadow=mat!==glow;
  if(count){obj.frustumCulled=false;obj.instanceMatrix.setUsage(T.DynamicDrawUsage)}
  parent.add(obj);return obj
 }
 const temp=new T.Object3D();
 function place(mesh,i,x,y,z,scale=1,spin=0,tilt=0,turn=0){
  temp.position.set(x,y,z);temp.rotation.set(tilt,spin,turn,'ZXY');temp.scale.setScalar(scale);
  temp.updateMatrix();mesh.setMatrixAt(i,temp.matrix)
 }
 const wheels=batch(root,'轮毂',({box,tube})=>{
  tube(ink,0,0,0,.521,.558,.521,0,H,20);
  for(let i=0;i<20;i++){
   const a=PI*i/10;
   box(rubber,0,.519*cos(a),.519*sin(a),.55,.07,.107,a,0,i%2?.12:-.12)
  }
  for(const s of sides){
   tube(rubber,s*.272,0,0,.49,.064,.49,0,H,20);
   tube(ink,s*.302,0,0,.374,.035,.374,0,H);
   tube(chrome,s*.322,0,0,.323,.028,.323,0,H);
   tube(cherry,s*.342,0,0,.266,.04,.266,0,H);
   tube(red,s*.364,0,0,.164,.048,.164,0,H,8);
   tube(lemon,s*.392,0,0,.082,.04,.082,0,H,6);
   for(let j=0;j<6;j++)tube(cream,s*.372,.216*cos(j*PI/3),.216*sin(j*PI/3),.028,.035,.028,0,H,6)
  }
 },new T.MeshStandardMaterial({vertexColors:true,roughness:.73}),6);
 function roll(v){
  let index=0;
  for(let side=0;side<2;side++){
   const x=(side?1:-1)*wheelX,spin=-(v?.distance?.[side]??0)/wheelR;
   for(const y of wheelsAt){
    const z=wheelR+(v?.stroke?.[index]??0);
    const turn=y>0?-.36*(v?.steer??0):0;
    place(wheels,index++,x,y,z,1,0,spin,turn)
   }
  }
  wheels.instanceMatrix.needsUpdate=true
 }
 batch(cab,'朱红驾驶室',({box,panel,tube,star})=>{
  // Low bumper, deck and paired tool lockers.
  panel(ink,0,0,.728,1.909,5.35,.629,.153);
  panel(cherry,0,0,1.126,2.692,5.385,.242);
  panel(red,0,-.983,1.303,2.904,3.508,.175);
  panel(ink,0,-1.144,1.425,2.461,2.905,.122);
  panel(steel,0,-1.243,1.513,1.882,2.418,.146);
  panel(ink,0,2.65,.837,2.805,.389,.428);
  panel(chrome,0,2.694,.763,1.874,.383,.136);
  panel(ink,0,-2.695,.906,2.776,.26,.453);
  box(lemon,0,-2.842,.925,1.625,.068,.231);
  for(let j=-3;j<=3;j++)box(ink,.211*j,-2.881,.925,.095,.018,.246,0,.56);
  // The wraparound windscreen sits above the colour stripe.
  panel(red,0,1.764,1.554,2.568,1.766,.911,.171);
  panel(cream,0,1.738,1.899,2.571,1.774,.158,.152);
  panel(ink,0,1.693,2.237,2.513,1.669,.663,.153);
  panel(cream,0,1.668,2.627,2.672,1.815,.196,.136);
  panel(red,0,1.635,2.747,2.204,1.426,.098,.086);
  box(ink,0,2.728,1.426,1.27,.129,.539);
  for(let i=-2;i<=2;i++)box(steel,0,2.799,1.431+.093*i,1.185,.041,.036);
  tube(red,0,2.841,1.461,.196,.072);
  star(cream,0,2.88,1.461,.153,-H);
  for(const s of sides){
   panel(ink,s*1.175,1.823,1.193,.606,1.435,.114);
   panel(red,s*1.186,1.823,1.301,.574,1.401,.145);
   panel(ink,s*1.18,-1.42,1.183,.568,2.69,.098);
   panel(steel,s*1.112,.453,.757,.58,.941,.608);
   box(ink,s*1.359,.456,.739,.141,.819,.472);
   for(const y of [.206,.704])box(chrome,s*1.456,y,.761,.092,.096,.554);
   for(const z of [.571,.849])box(steel,s*1.467,.459,z,.079,.641,.072);
   box(ink,s*1.016,-2.79,1.234,.683,.145,.26);
   box(red,s*1.12,-2.878,1.236,.314,.046,.15);
   box(cream,s*.843,-2.877,1.236,.175,.039,.15);
   for(const y of [-2.276,-2.071,-.562,-.357])box(cream,s*1.466,y,1.301,.047,.094,.149,.448);
   // Oversize frowning headlamps and painted streaks on the windows.
   box(ink,s*.967,2.697,1.472,.514,.11,.341);
   box(cream,s*.967,2.765,1.469,.425,.054,.233);
   box(mint,s*.967,2.802,1.433,.31,.022,.087);
   box(apricot,s*1.077,2.655,1.755,.269,.05,.084);
   box(glass,s*.553,2.535,2.254,.988,.031,.478);
   box(teal,s*.553,2.553,2.416,.974,.015,.068);
   box(sea,s*.553,2.554,2.358,.972,.015,.052);
   box(glass,s*1.263,1.724,2.253,.044,1.21,.467);
   box(teal,s*1.292,1.724,2.409,.018,1.208,.075);
   box(ink,s*1.304,1.353,2.239,.044,.079,.564);
   box(ink,s*1.294,1.117,1.743,.043,.256,.082);
   box(chrome,s*1.319,1.117,1.743,.034,.181,.039);
   tube(cream,s*1.296,1.729,1.612,.204,.038,.204,0,H);
   star(red,s*1.32,1.729,1.614,.157,H,H*s);
   box(ink,s*1.373,2.316,2.198,.446,.05,.052);
   box(ink,s*1.546,2.317,2.316,.163,.122,.337);
   box(chrome,s*1.546,2.245,2.316,.129,.045,.28);
   tube(ink,s*.909,2.017,2.825,.136,.088,.136,H);
   tube(lemon,s*.909,2.017,2.927,.108,.135,.085,H);
  }
  tube(ink,0,-1.54,1.575,1.047,.14,1.01,H,0,32);
  tube(chrome,0,-1.54,1.676,.981,.072,.981,H,0,32)
 });
 // The entire cradle swivels with the rack. Its pivot sits aft of centre
 // to clear the cab, including when the low rear corners swing forward.
 batch(turret,'旋转支架',({box,tube})=>{
  tube(sea,0,0,1.774,.982,.176,.943,H,0,32);
  tube(lemon,0,0,1.859,.941,.041,.94,H,0,32);
  box(ink,0,.033,1.918,1.957,1.07,.145);
  for(const s of sides){
   box(sea,s*.89,.203,2.096,.287,1.192,.324);
   box(teal,s*.89,.366,2.374,.268,.689,.514);
   tube(ink,s*1.087,.244,2.413,.294,.224,.294,0,H);
   tube(apricot,s*1.215,.244,2.413,.198,.08,.198,0,H,8);
   tube(chrome,s*1.264,.244,2.413,.12,.067,.12,0,H,6);
   tube(ink,s*.89,.824,2.339,.106,.85,.106,.994);
   tube(chrome,s*.89,1.207,2.928,.073,.694,.073,.994);
   tube(ink,s*.89,1.374,3.172,.143,.291,.143,0,H)
  }
 });
 const count=10,ports=[];
 for(const col of [0,-1,1,-2,2])for(const row of [1,-1])ports.push({x:.532*col,z:.263*row});
 batch(rack,'薄荷色烟花架',({box,tube,star})=>{
  box(ink,0,-.063,-.528,2.663,2.889,.125);
  for(const y of [-1.167,.423,1.045]){
   box(steel,0,y,0,2.713,.183,1.109);
   box(teal,0,y,.567,2.79,.178,.096)
  }
  for(const {x,z} of ports){
   tube(steel,x,-.141,z,.233,2.866);
   tube(ink,x,-1.447,z,.249,.491);
   tube(teal,x,-1.652,z,.256,.129);
   tube(ink,x,-1.734,z,.213,.048);
   tube(apricot,x,-1.766,z,.138,.019);
   tube(cherry,x,-1.784,z,.099,.027);
   tube(ink,x,1.145,z,.251,.416);
   tube(cream,x,1.303,z,.253,.107);
   tube(ink,x,1.367,z,.218,.039);
   tube(sea,x,1.391,z,.172,.026)
  }
  for(const s of sides){
   box(sea,s*1.374,-.065,-.01,.129,2.692,1.11);
   box(teal,s*1.45,-.065,.01,.094,2.361,.849);
   box(ink,s*1.511,-.334,.01,.056,1.54,.568);
   for(let j=0;j<4;j++)box(lemon,s*1.546,-.856+.339*j,.01,.036,.156,.523,-.416);
   tube(cream,s*1.518,.761,.01,.294,.066,.294,0,H);
   star(red,s*1.555,.761,.01,.234,H,s*H);
   for(const y of [-1.31,1.162])box(red,s*1.441,y,0,.145,.119,1.081)
  }
 });
 const caps=batch(rack,'星屑玩具火箭',({tube})=>{
  tube(cream,0,.16,0,.15,.495);
  tube(apricot,0,.245,0,.162,.093);
  tube(ink,0,.388,0,.17,.081);
  tube(red,0,.598,0,.183,.345,.058);
  tube(lemon,0,.775,0,.063,.076,.023)
 },paint,count);
 const flash=batch(rack,'星光',({tube,append})=>{
  tube(lemon,0,.287,0,.292,.721,.014,0,0,7);
  tube(cream,0,.141,0,.387,.392,.049,0,0,7);
  for(let j=0;j<8;j++){
   const len=j%2?.571:.825;
   const ray=new T.CylinderGeometry(.01,.145,len,6).translate(0,len/2,0).rotateX(H).rotateY(j*PI/4);
   append(ray,j%2?lemon:cream,0,0,0)
  }
 },glow,count);
 const bursts=batch(rack,'尾光',({tube})=>{
  tube(apricot,0,-.249,0,.015,.514,.236,0,0,7);
  tube(lemon,0,-.169,0,.084,.36,.273,0,0,7)
 },glow,count);
 function muzzle(i=0){
  const port=ports[((i|0)%count+count)%count];
  return rack.localToWorld(new T.Vector3(port.x,2.18,port.z))
 }
 function pose(dt,age=-1,v){
  roll(v);
  turret.rotation.z=(v?.yaw??0)-(v?.aim??v?.yaw??0);
  let kick=0,bank=0;
  caps.count=flash.count=bursts.count=0;
  for(let i=0;i<count;i++){
   const t=v?.ports?now-v.ports[i]:Infinity,{x,z}=ports[i];
   if(t>=.19&&!(v?.loaded>now))place(caps,caps.count++,x,1.408,z);
   if(t<0||t>=.18)continue;
   const pulse=sin((t/.18)**.64*PI),bounce=pulse*pulse;
   kick+=bounce;bank+=bounce*x;
   place(flash,flash.count++,x,1.48,z,pulse,7*t+i);
   place(bursts,bursts.count++,x,-1.795,z,pulse,13*t+i)
  }
  for(const m of [caps,flash,bursts]){
   m.visible=m.count>0;
   if(m.visible)m.instanceMatrix.needsUpdate=true
  }
  cab.position.z=-.043*kick;cab.rotation.set(.016*kick,.024*bank,0);
  rack.rotation.x=.563+.025*kick;rack.position.y=.16-.062*kick;
 }
 pose(0);
 return {root,pose,muzzle};
}