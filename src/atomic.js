'use strict';
// The gold ring and the affected game pieces share one clock and radius.
const atomic=(()=>{
 const range=96,duration=1.25,rings=[],waves=[];
 let start=-Infinity,dropped=-Infinity,latest;
 function launch(){dropped=now}
 function follow(){
  const t=now-dropped;
  return ease((t-.12)/.88)*ease((loadTime.atom-.08-t)/.72)
 }
 function impact(point){
  // A second drop must not discard the first one's pending buildings on slow devices.
  const pending=[];
  start=now;
  latest={start,center:point.clone(),pending,cleared:0,pieces:0};
  waves.push(latest);
  // Ignore trim and overhangs. A building with only a corner inside the
  // circle must not cause an entire distant block to be removed.
  for(const site of cores.sites.values()){
   if(site.done||!site.full)continue;
   let near=Infinity,inside=0,total=0;
   for(const u of site.units){
    if(!u.rects)continue;
    const d=(u.x-point.x)**2+(u.y-point.y)**2;
    near=min(near,d);total++;
    if(d<=range*range)inside++
   }
   if(inside&&(inside*2>=total||near<=18*18))pending.push({site,d:Math.sqrt(near)})
  }
  pending.sort((a,b)=>b.d-a.d);
  if(!rings.length){
   for(const [color,inner] of [[0xffefab,.984],[0xffab38,.965],[0x8efff5,.993]]){
    const mesh=new T.Mesh(new T.RingGeometry(inner,1,100),new T.MeshBasicMaterial({
     color,transparent:true,depthWrite:false,side:T.DoubleSide,fog:false
    }));
    mesh.visible=false;scene.add(mesh);rings.push(mesh)
   }
  }
  const z=baseHeight(point.x,point.y);
  rings.forEach((m,i)=>m.position.set(point.x,point.y,z+2+i*2.5))
 }
 function radius(t){return range*(1-(1-clamp(t/duration,0,1))**2)}
 function update(){
  if(!waves.length)return;
  const t=now-start;
  rings.forEach((m,i)=>{
   const age=t-i*.12;
   m.visible=age>0&&age<duration;
   if(m.visible){
    m.scale.setScalar(radius(age));
    m.material.opacity=(front.steady?.43:.9)*clamp((duration-age)*3,0,1)
   }
  });
  // Amortise the lots and their visual debris even on low-refresh phones.
  const wave=waves[0],age=now-wave.start;
  const {pending,center}=wave;
  if(pending.length&&pending.at(-1).d<=radius(age)){
   const n=cores.wave(pending.pop().site,center);
   if(n){wave.cleared++;wave.pieces+=n;totalBroken+=n}
  }
  if(!pending.length&&age>duration+.24){
   waves.shift();
   const {pieces,cleared}=wave;
   if(pieces){
    const bonus=pieces*100;
    score+=bonus;completed.add('nuke');popScore(bonus,max(1,combo),false);
    recordBest()
    quest.after('atom',0,pieces);
    announce('原子弹 · '+cleared+' 栋倒塌　+'+formatScore(cleared*wallet.reward)+' 金币',2.7)
   }
  }
 }
 function reset(){
  latest=null;waves.length=0;dropped=start=-Infinity;
  rings.forEach(m=>m.visible=false)
 }
 return {range,launch,follow,impact,update,reset,get count(){return latest?.cleared||0}}
})();
