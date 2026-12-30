'use strict';
// A half lap around one of the two running tracks. Only the next stamp
// counts. Course progress is local to this attempt, so a reload cannot pay it.
const treasure=(()=>{
 const count=6,seconds=45,reward=3000;
 const route=[],previous=new V();
 let index=-1,deadline=0,north=true,marker,next,ground;
 const active=()=>index>=0;
 const here=()=>armor.active?.pos||player;
 const name=()=>north?'北区操场':'南区体育场';
 function artwork(){
  const c=document.createElement('canvas');c.width=c.height=256;
  const g=c.getContext('2d');
  function circle(r,fill){
   g.beginPath();g.arc(128,128,r,0,2*PI);g.fillStyle=fill;g.fill()
  }
  circle(126,'#112337');circle(119,'#ffbf36');circle(109,'#ffedaf');circle(103,'#137971');
  g.beginPath();g.arc(128,128,92,0,2*PI);g.setLineDash([4,8]);g.strokeStyle='#99e9ca';g.lineWidth=4;g.stroke();g.setLineDash([]);
  g.save();g.translate(128,128);g.rotate(-.17);
  g.lineJoin='round';g.strokeStyle='#112337';g.lineWidth=8;
  g.fillStyle='#fff5d9';g.fillRect(-65,-41,130,88);g.strokeRect(-65,-41,130,88);
  g.beginPath();g.moveTo(-62,44);g.lineTo(0,-2);g.lineTo(62,44);g.lineWidth=5;g.stroke();
  g.beginPath();g.moveTo(-64,-39);g.lineTo(0,13);g.lineTo(64,-39);g.fill();g.stroke();
  g.restore();g.translate(0,7);circle(17,'#112337');circle(12,'#ff6541');circle(6,'#ffb646');
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;return map
 }
 function create(){
  const map=artwork();
  function pin(size){
   const m=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false}));
   m.scale.set(size,size,1);scene.add(m);return m
  }
  marker=pin(3.3);next=pin(1.9);
  ground=new T.Mesh(new T.RingGeometry(3.65,3.97,56),new T.MeshBasicMaterial({
   color:0xffcc42,transparent:true,opacity:.88,side:T.DoubleSide,depthWrite:false}));
  scene.add(ground)
 }
 function draw(){
  const p=route[index];
  p.z=height(p.x,p.y)+2.25;
  marker.position.copy(p);
  if(!front.steady)marker.position.z+=.19*sin(now*3.5);
  ground.position.copy(p);ground.position.z-=2.14;
  marker.visible=ground.visible=true;
  next.visible=index+1<count;
  if(next.visible)next.position.copy(route[index+1])
 }
 function start(){
  if(active()||busy())return false;
  const x=north?165:312,y=north?-374:-1055,a=(north?-12:2)*PI/180;
  const r=north?40:37.74,h=north?42:38.48;
  const point=(u,v)=>new V(x+u*cos(a)-v*sin(a),y+u*sin(a)+v*cos(a),0);
  const start=point(r,-h);
  if(!warp(start.x,start.y))return false;
  route.length=0;
  for(const [u,v] of [[r,-h+17],[r,h-12],[.84*r,h+.54*r],[0,h+r],[-.84*r,h+.54*r],[-r,h-12]]){
   const p=point(u,v);p.z=height(p.x,p.y)+2.25;route.push(p)
  }
  if(!marker)create();
  previous.copy(player);index=0;deadline=0;
  yaw=lastYaw=-a;pitch=-.04;draw();
  announce('拾光邮路 · 拾取第一枚开始计时',2);
  return true
 }
 function stop(msg){
  index=-1;deadline=0;
  if(marker)marker.visible=next.visible=ground.visible=false;
  if(msg)announce(msg,2.2)
 }
 function update(){
  if(!active()||paused)return;
  const p=here();
  if(inAir()||previous.distanceTo(p)>12){
   stop('本趟中断，请步行或驾车集邮');return
  }
  if(deadline&&now>=deadline){stop('时间到 · 已集齐 '+index+'/'+count+' 枚，任务页可以再试');return}
  previous.copy(p);draw();
  const q=route[index];
  if(hypot(q.x-p.x,q.y-p.y)>4.2||abs(p.z-q.z+2.25)>4)return;
  if(!index)deadline=now+seconds;
  sound.play('click',.72,1.12+index*.08);
  if(++index<count){draw();return}
  const elapsed=seconds-(deadline-now);
  stop();
  north=!north;
  const paid=wallet.earn(reward,'拾光邮路');
  announce('集齐 6 枚 · '+elapsed.toFixed(1)+' 秒'+(paid?'　+'+formatScore(paid)+' 金币':''),3)
 }
 function order(){
  return deadline?'剩 '+Math.ceil(max(0,deadline-now))+' 秒':'首枚开始计时'
 }
 function card(){
  const note=active()?('已收集 '+index+'/'+count+' 枚 · '+order()):name()+' · '+seconds+' 秒内依次收齐 '+count+' 枚邮票，步行或驾车均可。';
  return '<section class="postRun"><svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22" fill="#137971" stroke="#ffbf36" stroke-width="4"/><path d="M10 15h28v19H10z M10 15l14 11 14-11" fill="#fff5d9" stroke="#143449" stroke-width="2"/><circle cx="24" cy="26" r="4" fill="#ff6541"/></svg>'+
   '<div><b>拾光邮路</b><em>每趟 +'+formatScore(reward)+' 金币</em><p>'+note+'</p></div>'+
   '<button id="postRunToggle" type="button" '+(busy()&&!active()?'disabled':'')+'>'+(active()?'结束挑战':busy()?'请稍候':'传送开跑')+'</button></section>'
 }
 return {start,stop,update,order,card,get active(){return active()},get collected(){return index},get target(){return route[index]}}
})();
