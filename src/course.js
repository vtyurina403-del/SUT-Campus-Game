'use strict';
// Campus roads and track lanes. The final number is the lane bearing in
// degrees from +X, so the marker can vary along the path without leaving it.
const runCourse=(()=>{
 const lanes=[
  ['北门',257,-172,-65],['汇智楼',225,-253,25],
  ['实训中心',378,-164,25],['启智楼',463,-145,25],
  ['高压大厅',541,-110,25],['北区小环岛',534,-216,0],
  ['校部',656,-252,25],['电气学院',450,-235,25],
  ['机械学院',399,-263,25],['北区路口',320,-298,25],
  ['北区跑道',204,-386,-102],['北区球场',245,-407,-98],
  ['理学院',406,-322,25],['东门',724,-378,25],
  ['东门大道',655,-428,-65],['第一食堂',212,-544,2],
  ['A 区宿舍',178,-608,-89],['图书馆',305,-567,-58],
  ['翔源湖东岸',577,-475,-65],['钟楼',600,-565,-65],
  ['教学楼东路',726,-566,-65],['滨河步道',550,-712,2],
  ['慧月桥北',667,-708,2],['滨河西路',276,-722,2],
  ['第二食堂',353,-868,-77],['青春广场',479,-846,0],
  ['文科楼',752,-783,2],['教师公寓',902,-826,2],
  ['南区网球场',174,-868,-90],['南区球场',262,-926,-90],
  ['南区跑道',352,-1055,-88],['南体育馆',491,-1053,-88],
  ['南门',501,-1126,-88],['校医院',625,-954,2],
  ['大学生活动中心',510,-955,2],['南区环岛',803,-969,-90],
  ['第三食堂',809,-1013,-88],['C 区宿舍',758,-1050,2],
  ['B 区宿舍',260,-841,-90],['南区东路',995,-1041,2],
  ['滨河东路',864,-701,2]
 ];
 const dist=(a,b)=>hypot(a.x-b.x,a.y-b.y);
 const south=p=>-p.y+.0375*(p.x-80)>775;
 function open(x,y){
  const z=height(x,y);
  if(!walkable(x,y,z)||armor.blocks(x,y,2.6))return false;
  // The two halves of campus are at different elevations. Check the
  // nearby surface, not sea level, for a clear approach in all directions.
  for(let i=0;i<8;i++){
   const u=x+1.85*cos(i*PI/4),v=y+1.85*sin(i*PI/4);
   if(solidAt(u,v)||abs(height(u,v)-z)>.64)return false
  }
  return true
 }
 function marker([name,x,y,angle],random){
  const c=cos(angle*PI/180),s=sin(angle*PI/180);
  for(let i=0;i<5;i++){
   const t=i===4?0:random()*18-9,v=i===4?0:random()*1.6-.8;
   const u=x+t*c-v*s,w=y+t*s+v*c;
   if(open(u,w))return {x:u,y:w,name}
  }
 }
 function generate(x,y,goal,random=Math.random){
  const start={x,y},spans=[];
  // Don't send a player across the river on a broken deck. The fifth
  // bridge is over the lake and cannot connect the two campuses.
  for(let b=1;b<=4;b++)if(!deckCuts.has(b))spans.push(spanPoint(b,.5));
  const near=[],far=[];
  for(const lane of lanes){
   const p=marker(lane,random);
   if(!p||dist(start,p)<55)continue;
   if(south(p)===south(start))near.push(p);
   else if(spans.length)far.push(p)
  }
  if(near.length+far.length<5)return [];
  // The five stops and the mileage are separate goals. Prefer a shorter
  // course a little more often since paths around buildings add distance.
  // The long course allows for clipping the edges of the 6 m check-in rings.
  const short=random()<.6;
  const lower=goal*(short ? .70 : 1.04),upper=goal*(short ? .81 : 1.11);
  // Shuffle the two banks separately to avoid zigzagging back and forth
  // across the water. Allow any split, including all five on one side.
  const lo=max(0,5-far.length),hi=min(5,near.length);
  let best=Infinity,course=[];
  const sample=[];
  for(let trial=0;trial<500;trial++){
   const split=lo+Math.floor(random()*(hi-lo+1));
   let d=0,direct=0,penalty=0,last=start;
   for(let i=0;i<5;i++){
    const pool=i<split?near:far,k=i<split?i:i-split;
    const j=k+Math.floor(random()*(pool.length-k)),p=pool[j];
    pool[j]=pool[k];pool[k]=p;sample[i]=p;
    const length=dist(last,p);direct+=length;d+=length;
    if(i===split){
     let via=Infinity;
     for(const span of spans)via=min(via,dist(last,span)+dist(span,p));
     d+=via-length
    }
    penalty+=max(0,100-length,length-goal*.36);
    for(let h=0;h<i-1;h++)penalty+=max(0,80-dist(sample[h],p));
    last=p
   }
   // Enforce the lower bound on the straight segments, and include the
   // detour to a usable bridge when checking the upper bound.
   const cost=max(0,lower-direct,d-upper)*5+penalty;
   if(cost<best){best=cost;course=sample.slice()}
   if(!cost)break
  }
  return course
 }
 return {generate}
})();
