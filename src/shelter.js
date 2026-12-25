'use strict';
// Residence bicycle racks. living.py's slab is at .472, with a soffit at
// 2.225. Raise the skin and ribs by .95 m, stretching only the steel posts.
// Bake the contacts from those same triangles, including transverse racks
// and the south district's different ground datum.
const shelter=(()=>{
 const roofs=new Map(),columns=new Map(),oldPosts=new Set(),head=2.32;
 const key=(x,y)=>Math.floor(x/6)+512*Math.floor(y/6);
 function insert(map,k,item){
  if(!map.has(k))map.set(k,[]);
  map.get(k).push(item)
 }
 function fit(p,i,owner,r,g,b){
  const color=(r<<16)|(g<<8)|b;
  const post=color===0x51616b,rib=color===0x8ec8b7;
  if(!post&&!rib&&color!==0x509184)return;
  const base=p[i+1]<-800?-1.55:0;
  const end=i+9,top=base+(post?2.27:rib?2.52:2.455);
  const low=min(p[i+2],p[i+5],p[i+8]),high=max(p[i+2],p[i+5],p[i+8]);
  if(high>top+.002||low<base+(post?.008:rib?2.438:2.223))return;
  for(let j=i+2;j<end;j+=3)if(!post||p[j]>base+1)p[j]+=.95;
  if(low<top-.002)return;
  const a=p[i],b0=p[i+1],c=p[i+3],d=p[i+4],e=p[i+6],f=p[i+7];
  const left=min(a,c,e),right=max(a,c,e),front=min(b0,d,f),back=max(b0,d,f);
  const slot=siteSlot(owner);
  if(post){
   // Both cap triangles share the long diagonal, whose midpoint is the
   // column axis even on the rotated rows.
   const ab=(a-c)**2+(b0-d)**2,ac=(a-e)**2+(b0-f)**2,bc=(c-e)**2+(d-f)**2;
   const x=.5*(ab>ac&&ab>bc?a+c:ac>bc?a+e:c+e);
   const y=.5*(ab>ac&&ab>bc?b0+d:ac>bc?b0+f:d+f);
   if(columns.get(key(x,y))?.some(t=>abs(t.x-x)<.025&&abs(t.y-y)<.025))return;
   const item={x,y,slot,base,top:top+.95};
   for(let u=Math.floor((x-.5)/6);u<=Math.floor((x+.5)/6);u++)
    for(let v=Math.floor((y-.5)/6);v<=Math.floor((y+.5)/6);v++)insert(columns,u+v*512,item);
   // The original half-metre terrain cache included an approximation of
   // each post. Replace just these cells with the precise moving contact.
   for(let u=Math.ceil(2*x-.8);u<=2*x+.8;u++)for(let v=Math.ceil(2*y-.8);v<=2*y+.8;v++)
    oldPosts.add(ix(u*.5,v*.5));
   return
  }
  const ux=c-a,uy=d-b0,vx=e-a,vy=f-b0,det=ux*vy-uy*vx;
  if(abs(det)<1e-7)return;
  const face={a,b:b0,ux:ux/det,uy:uy/det,vx:vx/det,vy:vy/det,slot,top:top+.95,bottom:base+3.175};
  for(let u=Math.floor(left/6);u<=Math.floor(right/6);u++)
   for(let v=Math.floor(front/6);v<=Math.floor(back/6);v++)insert(roofs,u+v*512,face)
 }
 function surface(x,y){
  const list=roofs.get(key(x,y));if(!list)return;
  let best;
  for(const t of list){
   const dx=x-t.a,dy=y-t.b,s=dx*t.vy-dy*t.vx;
   if(s<-.00001||s>1.00001)continue;
   const q=dy*t.ux-dx*t.uy;
   if(q<-.00001||q+s>1.00001||isGone(t.slot,t.top)||cores.removed(x,y,t.top))continue;
   if(!best||best.top<t.top)best=t
  }
  return best
 }
 function floor(x,y,z){
  const sheet=surface(x,y);
  return sheet&&z>=sheet.top-.085?sheet.top:height(x,y)
 }
 function blocks(x,y,feet,tall){
  const k=key(x,y),posts=columns.get(k);
  if(!posts&&!roofs.has(k))return false;
  const z=feet??height(x,y);
  if(posts)for(const post of posts){
   const r=tall>2.5?.38:.236;
   if((post.x-x)**2+(post.y-y)**2>r*r||z>=post.top||isGone(post.slot))continue;
   const lo=max(post.base+.02,z+.12),hi=min(post.top-.01,z+tall);
   if(lo<=hi&&(!cores.removed(post.x,post.y,lo)||!cores.removed(post.x,post.y,hi)||!cores.removed(post.x,post.y,(lo+hi)*.5)))return true
  }
  const sheet=surface(x,y);
  return !!sheet&&z<sheet.top-.085&&z+tall>sheet.bottom+.002
 }
 const probes=[[0,0],[.32,0],[-.32,0],[0,.32],[0,-.32]];
 function ceiling(x,y,z){
  let limit=Infinity;
  for(const [a,b] of probes){
   const sheet=surface(x+a,y+b);
   if(sheet&&z<sheet.top-.085)limit=min(limit,sheet.bottom)
  }
  return limit
 }
 // Only offer a higher mounting jump from outside the eave. The vertical
 // impulse still follows the same gravity, and never teleports the feet.
 function jumpSpeed(p,d){
  if(!Number.isFinite(ceiling(p.x,p.y,p.z))){
   for(let i=1;i<=16;i++){
    const sheet=surface(p.x+d.x*i*.25,p.y+d.y*i*.25);
    if(!sheet)continue;
    const rise=sheet.top-p.z;
    if(rise>1.8&&rise<=3.45)return Math.sqrt(36*(rise+.54))
   }
  }
  return 8.1
 }
 return {fit,surface,floor,blocks,ceiling,head,jumpSpeed,oldPosts}
})();
