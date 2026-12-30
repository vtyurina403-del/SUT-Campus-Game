'use strict';
// Pavement outside each building, in world coordinates. The first stop
// is the collection desk. Only the next address can accept a copy.
const papers=(()=>{
 const desk=['校部',666,-367],reward=1000,radius=4.5,lift=2.85;
 const colleges=[
  ['信息学院',578,-314],['电气学院',455,-252],['机械学院',399,-268],
  ['理学院',398,-326],['材料学院',299,-363]
 ];
 const halls=[
  ['A1 宿舍',172,-522],['A2 宿舍',178,-608],['A3 宿舍',169,-691],
  ['A4 宿舍',219,-589],['A5 宿舍',245,-624],['Y1 宿舍',229,-720],['Y2 宿舍',311,-717]
 ];
 const southHalls=[['B1 宿舍',178,-840],['B2 宿舍',265,-864],['C1 宿舍',623,-1026],['C3 宿舍',766,-1048]];
 const crossing=()=>[1,2,3,4].some(b=>!deckCuts.has(b));
 const south=p=>-p.y+.0375*(p.x-80)>775;
 const here=()=>armor.active?.pos||player;
 const previous=new V();
 let route=[],index=-1,sent=0,earned=0,station,sign,face,pickup,dropoff;
 function point([name,x,y]){
  // Parked vehicles and previous craters can occupy a doorway. Keep the
  // marker on the same approach and move it only a few metres if needed.
  for(const [dx,dy] of [[0,0],[4,0],[-4,0],[0,4],[0,-4]]){
   const u=x+dx,v=y+dy,z=height(u,v);
   if(walkable(u,v,z)&&!armor.blocks(u,v,1.5))return Object.assign(new V(u,v,z+lift),{name})
  }
 }
 function take(pool){
  return pool.splice(Math.floor(Math.random()*pool.length),1)[0]
 }
 function chooseRoute(){
  const start=point(desk),schools=colleges.map(point).filter(Boolean),rooms=halls.map(point).filter(Boolean);
  if(!start||schools.length<2||rooms.length<2||south(here())&&!crossing())return [];
  const a=take(schools),b=take(schools);
  const c=take(rooms),d=take(crossing()?rooms.concat(southHalls.map(point).filter(Boolean)):rooms);
  // Run the short leg first in each district, and cross the river at most
  // once after collection. Don't reshuffle a route when the menu reopens.
  const pair=(from,u,v)=>from.distanceToSquared(u)<from.distanceToSquared(v)?[u,v]:[v,u];
  const stops=pair(start,a,b);
  return [start,...stops,...(south(d)?[c,d]:pair(stops[1],c,d))]
 }
 function cover(collect){
  const c=document.createElement('canvas');c.width=512;c.height=384;
  const g=c.getContext('2d'),ink='#102f44',gold='#ffbe30',mint='#51e0bf';
  const rect=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h)};
  rect(0,0,512,384,ink);rect(10,10,492,364,'#fff6d9');
  rect(28,30,456,104,collect?gold:mint);
  g.font='900 76px "Microsoft YaHei UI",sans-serif';g.textAlign='center';g.fillStyle=ink;
  g.fillText(collect?'领取校报':'投递校报',256,108);
  rect(28,150,456,8,ink);rect(28,178,217,168,'#2c7c86');
  g.fillStyle=gold;g.beginPath();g.arc(107,254,54,0,2*PI);g.fill();
  rect(45,258,183,85,'#e66f40');rect(55,245,163,13,ink);
  for(let x=61;x<220;x+=28)rect(x,263,12,80,'#fff6d9');
  rect(28,329,217,17,ink);
  for(let i=0;i<6;i++)rect(268,180+i*29,i%3===2?156:214,i===0?17:12,ink);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  return new T.MeshBasicMaterial({map})
 }
 function create(){
  station=new T.Group();station.name='校报站';scene.add(station);
  // One instanced letterbox with a gold hood, inset slots and a paper
  // peeking out on both sides. Share the desk and its marker across runs.
  const ink=0x132d44,green=0x11948b,gold=0xffb423;
  const pieces=[
   [0,0,.09,1.27,.88,.18,ink],[0,0,.47,.29,.31,.82,ink],
   [0,0,.66,.35,.37,.12,gold],[0,0,1.16,1.27,.72,.86,green],
   [0,0,1.61,1.43,.85,.14,ink],[0,0,1.72,1.38,.82,.1,gold]
  ];
  for(const s of [-1,1])pieces.push([0,.367*s,1.29,.96,.04,.21,ink],
   [0,.4*s,1.225,.74,.055,.15,0xfff2d7],[0,.42*s,1.43,1,.12,.065,gold]);
  const box=new T.BoxGeometry(),solid=new T.MeshLambertMaterial();
  const mesh=new T.InstancedMesh(box,solid,pieces.length);
  pieces.forEach(([x,y,z,w,d,h,color],i)=>{
   mesh.setMatrixAt(i,new T.Matrix4().makeScale(w,d,h).setPosition(x,y,z));
   mesh.setColorAt(i,new T.Color(color))
  });
  const ground=new T.Mesh(new T.RingGeometry(radius-.18,radius,64),
   new T.MeshBasicMaterial({color:0xffcf49,transparent:true,opacity:.86,depthWrite:false,side:T.DoubleSide}));
  const shade=shadowDisk(2,2.7);shade.position.z=.046;ground.position.z=.075;
  station.add(mesh,shade,ground);
  sign=new T.Group();sign.scale.setScalar(1.18);station.add(sign);
  const pages=new T.Mesh(box,new T.MeshBasicMaterial({color:0xffedae}));
  pages.scale.set(1.9,.13,1.4);pages.rotation.y=.075;
  pickup=cover(true);dropoff=cover(false);
  face=new T.Mesh(new T.PlaneGeometry(1.92,1.44),pickup);
  face.position.y=-.075;face.rotation.x=PI/2;sign.add(face,pages)
 }
 function draw(){
  const p=route[index],z=height(p.x,p.y),a=here();
  p.z=z+lift;station.position.set(p.x,p.y,z);
  sign.position.z=lift+(front.steady?0:.085*sin(now*3.2));
  sign.rotation.z=atan2(a.x-p.x,p.y-a.y)
 }
 function show(){
  if(!station)create();
  face.material=index?dropoff:pickup;
  station.visible=true;draw();quest.sideQuest()
 }
 function start(){
  if(index>=0||busy()||inAir())return false;
  route=chooseRoute();
  if(!route.length){announce('投递路线不通，请先复原校园',2.4);return false}
  previous.copy(here());earned=sent=index=0;show();
  announce('送校报 · 先去校部领 4 份报纸',2.2);
  return true
 }
 function stop(){
  if(index<0)return;
  route=[];index=-1;station.visible=false;quest.sideQuest()
 }
 function step(dt){
  if(index<0||paused||dt<=0)return;
  const p=here(),moved=hypot(p.x-previous.x,p.y-previous.y);
  previous.copy(p);
  if(inAir()||moved>18){
   stop();announce('送报中断 · 请步行或驾车投递',2);return
  }
  const q=route[index];
  if(south(q)!==south(p)&&!crossing()){
   // If the last bridge falls during a delivery, keep the copies already
   // delivered paid and replace the southern final stop whenever possible.
   const spare=index===4&&south(q)&&halls.filter(r=>!route.some(s=>s.name===r[0])).map(point).find(Boolean);
   if(spare){route[index]=spare;show();announce('桥面中断 · 改送 '+spare.name,2)}
   else{stop();announce('送报路线中断 · 已送报酬保留',2)}
   return
  }
  draw();
  if(busy()||moved>dt*42+.15||hypot(p.x-q.x,p.y-q.y)>radius||abs(p.z-q.z+lift)>2.6)return;
  sound.play('click',.85,1+index*.08);
  if(index===0){
   index=1;show();announce('领到 4 份校报 · 首站 '+route[index].name,2);return
  }
  const paid=wallet.earn(reward,'送校报');
  earned+=paid;sent++;index++;
  const note=paid?'　+'+formatScore(paid)+' 金币':'';
  if(index===route.length){
   stop();announce('4 份全部送达 · 本趟共赚 '+formatScore(earned)+' 金币',2.8)
  }else{
   show();announce(q.name+' 已送达'+note+' · 下一站 '+route[index].name,2)
  }
 }
 return {start,stop,step,get active(){return index>=0},get count(){return sent},get reward(){return reward},
  get route(){return route},get index(){return index},get target(){return route[index]||null}}
})();
