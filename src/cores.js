'use strict';
// The footprint survey supplies volume and building identity. It is never
// rendered as box geometry. Only newly exposed material has a cut surface.
const cores=(()=>{
 const lots=new Map(),sites=new Map(),queue=[],caps=[],holes=new Map();
 const volumes=new Uint8Array(3180*3320),density=new T.DataTexture(volumes,3180,3320,T.RedFormat);
 const open=new Uint8Array(398*3320),soffits=new T.DataTexture(open,398,3320,T.RedFormat);
 // Sparse pages: a lot points to its local list of intersecting cavities.
 let capacity=256,next=0,until=0;
 const cavity={value:new T.DataTexture(new Float32Array(256*capacity*4),256,capacity,T.RGBAFormat,T.FloatType)};
 const rubble=new T.MeshLambertMaterial({side:T.DoubleSide,flatShading:true,vertexColors:true});
 const shader=`
 uniform highp sampler2D cavities;
 int address(vec2 p){
  ivec2 xy=ivec2(floor(p*vec2(.2,-.2)));
  if(xy.x< -40||xy.x>=278||xy.y< -40||xy.y>=292)return 0;
  if(xy.x>=0&&xy.x<240&&xy.y>=0&&xy.y<250)return 1+xy.x+240*xy.y;
  return 65536+(xy.x+40)+318*(xy.y+40);
 }
 vec3 fracture(vec3 p){
  p.x+=.146*sin(3.15*p.y+1.4*p.z)+.061*sin(8.1*p.z);
  p.y+=.125*sin(2.84*p.z+1.8*p.x)+.071*cos(7.4*p.x);
  p.z+=.16*sin(2.2*p.x+2.43*p.y)+.053*cos(9.1*p.y);
  return p;
 }
 float scarEdge=1.;
 bool hollow(vec3 p,vec4 state,float ignoreId){
  if(state.b<.5)return false;
  vec3 v=fracture(p);
  for(int i=0;i<int(state.b+.5);i++){
   int k=int(state.g+.5)+i;
   vec4 hole=texelFetch(cavities,ivec2(k%256,k/256),0);
   float residual=distance(v,hole.xyz)-hole.w;
   if(residual<0.&&abs(float(k)-ignoreId)>.25)return true;
   scarEdge=min(scarEdge,residual);
  }
  return false;
 }
 bool lost(vec3 p,vec4 state,float t,float owner){
  if(state.a>0.){
   ivec2 sub=ivec2(floor(p.xy*vec2(.4,-.4)))&ivec2(1);
   int k=int(state.a-.5)+sub.x+2*sub.y;
   vec4 cut=texelFetch(cavities,ivec2(k%256,k/256),0);
   if(cut.y>0.&&(owner>65534.5||abs(owner-cut.z)<.5)&&p.z>=cut.x&&t>=cut.y+.019*max(0.,p.z-cut.x))return true;
  }
  if(state.r<=0.)return false;
  vec3 q=fracture(p);
  // Cohesive patches separate along cracked edges rather than fading pixels.
  vec3 joint=floor(vec3(q.x+.17*q.z,q.y-.21*q.x,q.z+.13*q.y)*.84);
  float delay=.055+.024*sin(dot(joint,vec3(5.37,1.16,2.59)));
  return t>state.r+max(0.,p.z)*.019+delay;
 }
 `;
 function warpPoint(v,inv=false){
  if(inv){
   v.z-=.16*sin(2.2*v.x+2.43*v.y)+.053*cos(9.1*v.y);
   v.y-=.125*sin(2.84*v.z+1.8*v.x)+.071*cos(7.4*v.x);
   v.x-=.146*sin(3.15*v.y+1.4*v.z)+.061*sin(8.1*v.z)
  }else{
   v.x+=.146*sin(3.15*v.y+1.4*v.z)+.061*sin(8.1*v.z);
   v.y+=.125*sin(2.84*v.z+1.8*v.x)+.071*cos(7.4*v.x);
   v.z+=.16*sin(2.2*v.x+2.43*v.y)+.053*cos(9.1*v.y)
  }
  return v
 }
 function bind(s){s.uniforms.cavities=cavity}
 rubble.onBeforeCompile=s=>{
  bind(s);s.uniforms.breaks={value:wreckMap};s.uniforms.volumeMap={value:density};s.uniforms.soffits={value:soffits};s.uniforms.simClock=elapsed;
  s.vertexShader='attribute float rim; varying float backing; varying vec3 loc;\n'+s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nloc=position;backing=rim;');
  s.fragmentShader='varying float backing; varying vec3 loc; uniform highp sampler2D breaks,volumeMap,soffits; uniform float simClock;\n'+shader+s.fragmentShader.replace('#include <clipping_planes_fragment>',`
   #include <clipping_planes_fragment>
   ivec2 uv=ivec2(floor(loc.xy*vec2(2.,-2.)+400.));
   float top=texelFetch(volumeMap,uv,0).r*63.75;
   if(loc.z<(loc.y< -805.?-1.6:.19))discard;
   int spanMask=int(texelFetch(soffits,ivec2(uv.x>>3,uv.y),0).r*255.+.5);
   if(backing<0.&&(top<.5||loc.z>=top-.23||((spanMask&(1<<(uv.x&7)))!=0&&loc.z<top-3.53)))discard;
   int id=address(loc.xy);
   vec4 state=texelFetch(breaks,ivec2(id%256,id/256),0);
   if(lost(loc,state,simClock,65535.)||hollow(loc,state,-1.))discard;
  `).replace('#include <color_fragment>',`
   #include <color_fragment>
   float pix=length(fwidth(loc));
   vec3 seed=fract(floor(loc*36.)*vec3(.1031,.103,.0973));
   seed+=dot(seed,seed.yzx+33.33);
   float grain=fract((seed.x+seed.y)*seed.z);
   float chips=fract(sin(dot(floor(loc*9.),vec3(.723,3.91,7.26)))*78.13);
   diffuseColor.rgb*=.79+(.34*(grain-.5)+.21*(chips-.5))*(1.-smoothstep(.02,.12,pix));
   float seam=fract(loc.z*.269+.012*chips);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.41,.405,.39),.46*smoothstep(.895,.975,seam));
   diffuseColor.rgb*=.7+.3*smoothstep(0.,.32,scarEdge);
  `)
 };
 function init(buf,hosts){
  const a=new Int16Array(buf),campusIds=new Set(hosts);
  for(let k=0;k<a.length;k+=6){
   const u=a[k],v=a[k+1],w=a[k+2],d=a[k+3],top=a[k+4]/10,index=a[k+5];
   const x=Math.floor((u+.5*w)/10)*5+2.5,y=Math.floor((v-.5*d)/10)*5+2.5,id=cellAt(x,y);
   if(!id)continue;
   let site=sites.get(index);
   if(!site){site={index,name:siteNames[index],campus:campusIds.has(index),units:[],full:0,left:0,hits:0};sites.set(index,site)}
   let lot=lots.get(id);
   if(!lot){
    lot={id,x,y,top,site};lots.set(id,lot);site.units.push(lot);
    peaks[id]=max(peaks[id],top);buildingTop[id]=max(buildingTop[id],top)
   }
   lot.top=max(lot.top,top);
   const heightByte=clamp(round(4*top),1,255);
   // Match the clipped solid used by the renderer and ray tests. A column
   // is 50 x 50 cm. Its last layer ends at the roof, even for sloped roofs.
   const bottom=y< -805?-160:19,h=heightByte*25-23-bottom;
   const rect={x:(u+.5)*.5,y:(v-.5)*.5,w,d,bottom,h,layers:Math.ceil(h/50),mask:null};
   let mass=0;
   for(let i=0;i<d;i++)for(let j=0;j<w;j++){
    const q=u+j,r=v-i,kind=outskirts.kind(q/2,r/2);
    // Elevated slabs need a raycastable inner face too. A one-bit clearance
    // map distinguishes their underside from full ground-to-roof columns.
    volumes[(400-r)*3180+400+q]=heightByte;
    if(kind!==1&&kind!==4){
     open[(400-r)*398+((400+q)>>3)]|=1<<(q&7);
     (rect.clearance??=new Uint16Array(w*d))[i*w+j]=max(0,h-330);
     mass+=min(h,330)
    }else mass+=h
   }
   (lot.rects??=[]).push(rect);
   site.full+=mass
  }
  // Include facade trims that protrude past the inset volume.
  for(let i=0;i<hosts.length;i++){
   const site=sites.get(hosts[i]);if(!site)continue;
   const x=i%318*5-197.5,y=197.5-Math.floor(i/318)*5,id=cellAt(x,y);
   if(!id||lots.has(id))continue;
   const lot={id,x,y,site,top:max(buildingTop[id],3),trim:true};
   site.units.push(lot);lots.set(id,lot)
  }
  const actual=[...lots.values()];
  for(const l of actual)for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
   const x=l.x+5*a,y=l.y+5*b,id=cellAt(x,y);
   if(!id||lots.has(id)||buildingTop[id]<2.85&&!hosts[(40+Math.floor(-l.y/5))*318+40+Math.floor(l.x/5)])continue;
   // Sub-centimetre slivers of a diagonal wall can cross a lot boundary
   // without any vertex or pixel landing inside it. Include the fringe.
   if(buildingTop[id]<2.85&&(plantTop[id]>0||outskirts.kind(x,y)===2))continue;
   const lot={id,x,y,site:l.site,top:buildingTop[id]||.1,trim:true,fringe:buildingTop[id]<2.85};
   l.site.units.push(lot);lots.set(id,lot)
  }
  for(const site of sites.values())site.left=site.full;
  density.needsUpdate=soffits.needsUpdate=true;uploadAll(cavity.value)
 }
 function allocate(count){
  const offset=next;next+=count;
  if(next>capacity*256){
   const old=cavity.value;
   capacity*=2;
   const data=new Float32Array(256*capacity*4);data.set(old.image.data);
   cavity.value=new T.DataTexture(data,256,capacity,T.RGBAFormat,T.FloatType);uploadAll(cavity.value);old.dispose()
  }
  return offset
 }
 function addCut(id,cut){
  let a=holes.get(id);
  if(!a){a=[];holes.set(id,a)}
  let first=a.length;
  a.push(cut);
  if(!a.alloc||a.length>a.alloc){
   a.alloc=(a.alloc||4)*2;a.offset=allocate(a.alloc);first=0
  }
  const data=cavity.value.image.data;
  for(let k=first;k<a.length;k++){
   const pos=a[k].center,i=4*(a.offset+k);
   data[i]=pos.x;data[i+1]=pos.y;data[i+2]=pos.z;data[i+3]=a[k].r
  }
  fallen[id*4+1]=a.offset;fallen[id*4+2]=a.length;
  dirtyCells(cavity.value,a.offset+first,a.length-first);dirtyCells(wreckMap,id)
 }
 function inside(p,hit){
  const i=Math.floor(400+p.x*2),j=Math.floor(400-p.y*2);
  const top=volumes[i+j*3180];
  if(p.z<(p.y< -805?-1.6:.19)||isGone(cellAt(p.x,p.y),p.z)||detached(p.x,p.y,p.z))return false;
  if(hit){
   // Interpolate the same signed distances as the cut shader, even on
   // diagonal walls which cross several cells of the coarse survey.
   const {face:f,barycoord:b,object}=hit,rim=object.geometry.attributes.rim.array;
   if(b.x*rim[f.a]+b.y*rim[f.b]+b.z*rim[f.c]>=0)return true
  }
  if(!top||p.z>=top/4-.23)return false;
  return !(open[j*398+(i>>3)]&(1<<(i&7)))||p.z>=top/4-3.53
 }
 const temp=new V();
 // Camera probes use their actual altitude. A tunnel at ground level can
 // leave solid material above it, and a hole high up cannot open the road.
 function obstructed(x,y,z){
  const id=cellAt(x,y);
  if(!id||peaks[id]<z||isGone(id,z)||outskirts.kind(x,y)===2)return false;
  if(removed(x,y,z))return false;
  if(inside(temp.set(x,y,z)))return true;
  return solidAt(x,y)
 }
 function detached(x,y,z,owner){
  const offset=fallen[4*cellAt(x,y)+3];
  if(!offset)return false;
  const i=4*(offset-1+(Math.floor(x*.4)&1)+2*(Math.floor(-y*.4)&1)),map=cavity.value.image.data;
  return map[i+1]>0&&(owner===65535||owner===undefined||owner===map[i+2])&&z>=map[i]&&now>=map[i+1]+.019*(z-map[i])
 }
 function removed(x,y,z,owner){
  if(detached(x,y,z,owner))return true;
  const arr=holes.get(cellAt(x,y));if(!arr)return false;
  warpPoint(temp.set(x,y,z));
  return arr.some(c=>temp.distanceToSquared(c.center)<c.r*c.r)
 }
 function supported(x,y){
  const id=cellAt(x,y);
  const k=outskirts.kind(x,y);
  return (k===1||k===4)&&!!lots.get(id)&&!fallen[4*id]&&inside(temp.set(x,y,baseHeight(x,y)+.91))&&!removed(x,y,temp.z)
 }
 function missing(id,z){
  const l=lots.get(id);return !!l&&removed(l.x,l.y,z)
 }
 const shells=new Map();
 function shell(r){
  if(!shells.has(r)){
   const g=new T.IcosahedronGeometry(r*1.034+.045,clamp(Math.ceil(3*r),5,26));
   // Preserve the non-indexed faces needed for flat shading and picking,
   // but evaluate each shared point only once when fitting the backing.
   const p=g.attributes.position,shared=new Uint32Array(p.count),index=new Map();
   const extent=Math.ceil(r*1.034+.45),side=extent+1,bins=[];
   for(let i=0;i<p.count;i++){
    const id=round(p.getX(i)*1000)+65536*(round(p.getY(i)*1000)+65536*round(p.getZ(i)*1000));
    if(!index.has(id)){
     index.set(id,i);
     const col=Math.floor((p.getX(i)+extent)/2),row=Math.floor((p.getY(i)+extent)/2);
     (bins[col+side*row]??=[]).push(i)
    }
    shared[i]=index.get(id)
   }
   shells.set(r,{p,shared,extent,side,bins,unique:Uint32Array.from(index.values())})
  }
  return shells.get(r)
 }
 // Only large, vertical facade triangles can back the edge of a hole.
 // Their geometry is immutable. Filter once per building and keep the
 // original offsets in draw order. The support test is still per impact.
 const facades=new WeakMap();
 function facade(site){
  if(facades.has(site))return facades.get(site);
  const panels=[],a=new V(),b=new V(),c=new V();
  for(const [geo,offsets] of debris.panels(site.index)||[]){
   const pos=geo.attributes.position.array,kind=geo.attributes.kind.array,faces=[];
   for(const f of offsets){
    if(kind[f/3]!==10&&kind[f/3]!==0)continue;
    a.fromArray(pos,f);b.fromArray(pos,f+3);c.fromArray(pos,f+6);
    b.sub(a).cross(c.sub(a));
    if(b.lengthSq()>=4&&abs(b.normalize().z)<=.02)faces.push(f)
   }
   if(faces.length)panels.push({pos,faces})
  }
  facades.set(site,panels);return panels
 }
 // The survey is inset behind the exterior brick and glass. Extrude the
 // nearby facade triangles inwards to close this gap on the bowl itself.
 // This adds no new draw calls or permanent collision walls.
 function lining(p,cut,owners,{shared,extent,side,bins}){
  const rim=new Float32Array(p.count).fill(-.4),v=p.array;
  const a=new V(),b=new V(),c=new V(),n=new V(),u=new V(),w=new V(),t=new V();
  const {center:o,r}=cut,reach=r*1.034+.48,depth=1.9;
  for(const site of owners)for(const {pos,faces} of facade(site)){
   for(const f of faces){
    a.fromArray(pos,f);b.fromArray(pos,f+3);c.fromArray(pos,f+6);
    const z0=min(a.z,b.z,c.z)-.12,z1=max(a.z,b.z,c.z)+.12;
    if(z0>o.z+reach||z1<o.z-reach||max(a.x,b.x,c.x)<o.x-reach-depth||min(a.x,b.x,c.x)>o.x+reach+depth||
       max(a.y,b.y,c.y)<o.y-reach-depth||min(a.y,b.y,c.y)>o.y+reach+depth)continue;
    n.crossVectors(u.subVectors(b,a),w.subVectors(c,a)).normalize();
    const h=a.dot(n);
    if(h-o.dot(n)<-reach||h-o.dot(n)>reach+depth)continue;
    // Skip the backs of inset wall panels and freestanding trim.
    t.copy(a).add(b).add(c).multiplyScalar(1/3).addScaledVector(n,-depth);
    if(!inside(t))continue;
    u.crossVectors(n,u).normalize();w.crossVectors(w,n).normalize();
    t.subVectors(c,b).cross(n).negate().normalize();
    const du=a.dot(u)-.12,dw=a.dot(w)-.12,dt=b.dot(t)-.12;
    // Cache two-metre bins per projectile size. Pad by the fracture warp
    // and interpolation band, then examine only bins crossing this panel.
    const x0=max(0,Math.floor(.5*(min(a.x,b.x,c.x)-o.x+extent-max(0,n.x*depth)-1)));
    const x1=min(side-1,Math.floor(.5*(max(a.x,b.x,c.x)-o.x+extent-min(0,n.x*depth)+1)));
    const y0=max(0,Math.floor(.5*(min(a.y,b.y,c.y)-o.y+extent-max(0,n.y*depth)-1)));
    const y1=min(side-1,Math.floor(.5*(max(a.y,b.y,c.y)-o.y+extent-min(0,n.y*depth)+1)));
    for(let row=y0;row<=y1;row++)for(let col=x0;col<=x1;col++){
     const bin=bins[col+side*row];if(!bin)continue;
     for(let j=0;j<bin.length;j++){
      const k=bin[j],i=k*3;
      const x=v[i],y=v[i+1],z=v[i+2];
      if(z<z0-.4||z>z1+.4)continue;
      const d=h-x*n.x-y*n.y-z*n.z;
      if(d<rim[k]||d>depth-rim[k])continue;
      const dist=min(d,depth-d,x*u.x+y*u.y+z*u.z-du,x*w.x+y*w.y+z*w.z-dw,x*t.x+y*t.y+z*t.z-dt);
      if(dist>rim[k])rim[k]=dist
     }
    }
   }
  }
  for(let i=0;i<rim.length;i++)rim[i]=rim[shared[i]];
  return new T.BufferAttribute(rim,1)
 }
 // Each triangle is independent. Normalize once per face, including the
 // Float32 rounding of Three's intermediate normal, then copy to its corners.
 function flatNormals(p){
  const out=new Float32Array(p.length);
  for(let i=0;i<p.length;i+=9){
   const ux=p[i+6]-p[i+3],uy=p[i+7]-p[i+4],uz=p[i+8]-p[i+5];
   const vx=p[i]-p[i+3],vy=p[i+1]-p[i+4],vz=p[i+2]-p[i+5];
   const x=Math.fround(uy*vz-uz*vy),y=Math.fround(uz*vx-ux*vz),z=Math.fround(ux*vy-uy*vx);
   const scale=1/(Math.sqrt(x*x+y*y+z*z)||1);
   out[i]=out[i+3]=out[i+6]=x*scale;
   out[i+1]=out[i+4]=out[i+7]=y*scale;
   out[i+2]=out[i+5]=out[i+8]=z*scale
  }
  return new T.BufferAttribute(out,3)
 }
 function makeCap(cut,color,sitesHit){
  // Inverse-warp the inside of an impact bowl. A small overlap prevents
  // bright seams along shared cuts. Clip against both the survey and skin.
  // The same projectile always uses the same unwarped shell. Each cut
  // owns its transformed vertices, so it can be retired independently.
  const shape=shell(cut.r),g=new T.BufferGeometry(),p=shape.p.clone(),owners=Array.from(sitesHit);
  g.setAttribute('position',p);
  const v=new V(),rgb=new T.BufferAttribute(new Float32Array(p.count*3),3),tint=new T.Color();
  const color0=new T.Color(0x918f89).lerp(color,.12);
  const bounds=new T.Box3(),sphere=new T.Sphere();
  for(const i of shape.unique){
   v.fromBufferAttribute(p,i).add(cut.center);warpPoint(v,true);
   p.setXYZ(i,v.x,v.y,v.z);
   tint.copy(color0).multiplyScalar(.78+.45*abs(sin(v.x*38+v.y*63+v.z*5)));
   rgb.setXYZ(i,tint.r,tint.g,tint.b);
   bounds.expandByPoint(v.fromBufferAttribute(p,i))
  }
  bounds.getCenter(sphere.center);
  let r2=0;
  for(const i of shape.unique)r2=max(r2,sphere.center.distanceToSquared(v.fromBufferAttribute(p,i)));
  sphere.radius=Math.sqrt(r2);g.boundingSphere=sphere;
  const xyz=p.array,colors=rgb.array;
  for(let i=0;i<p.count;i++){
   const j=shape.shared[i];if(j===i)continue;
   const dst=i*3,src=j*3;
   xyz[dst]=xyz[src];xyz[dst+1]=xyz[src+1];xyz[dst+2]=xyz[src+2];
   colors[dst]=colors[src];colors[dst+1]=colors[src+1];colors[dst+2]=colors[src+2]
  }
  g.setAttribute('rim',lining(p,cut,owners,shape));
  g.setAttribute('color',rgb);g.setAttribute('normal',flatNormals(xyz));
  const m=new T.Mesh(g,rubble);m.userData.core=true;m.name='破口 · 断面';
  m.receiveShadow=true;m.matrixAutoUpdate=false;
  m.userData.owners=owners;m.userData.cut=cut;
  indexTile(m);return m
 }
 // Retire both the draw call and the raycast, even for bowls originally
 // straddling two buildings. A neighbour keeps only its own surviving face.
 function pruneCaps(cut){
  for(let i=caps.length-1;i>=0;i--){
   const m=caps[i],data=m.userData,old=data.cut;
   if(cut){
    const margin=cut.r-old.r*1.034-.18;
    if(margin<0||old.center.distanceToSquared(cut.center)>margin*margin)continue
   }else if(!data.owners.every(s=>s.done&&s.fellAt<=now))continue;
   scene.remove(m);m.geometry.dispose();caps[i]=caps.at(-1);caps.pop()
  }
 }
 function intersect(ray,hits){
  for(const m of caps){
   const {center,radius}=m.geometry.boundingSphere;
   if(ray.ray.origin.distanceToSquared(center)>(ray.far+radius)**2)continue;
   if(ray.ray.intersectsSphere(m.geometry.boundingSphere))m.raycast(ray,hits)
  }
 }
 const tasks=[],history=[],retire=[];
 let lastHit=null,showUntil=0;
 // One bit per half-metre sample, allocated only in touched sections.
 // Each bit transitions just once. Integer column heights avoid a roundoff
 // collapse at exactly 30%, and repeated hits inside a void cost nothing.
 function carve(l,cut){
  if(!l.rects)return 0;
  const {center:c,r}=cut,reach=r+.23,r2=r*r;
  let lost=0;
  const grid=l.site.frame??=layout(l.site);
  for(const a of l.rects){
   const {x,y,w,d,h,layers,bottom}=a;
   const start=max(0,Math.floor(2*(c.z-reach-bottom*.01)));
   const stop=min(layers,Math.ceil(2*(c.z+reach-bottom*.01)));
   if(start>=stop)continue;
   for(let i=0;i<d;i++)for(let j=0;j<w;j++){
    const px=x+.5*j,py=y-.5*i;
    if(abs(px-c.x)>reach||abs(py-c.y)>reach)continue;
    const col=(i*w+j)*layers,floor=a.clearance?.[i*w+j]||0;
    let cutHere=false;
    for(let k=max(start,Math.floor(floor/50));k<stop;k++){
     const bit=1<<((col+k)&31),word=(col+k)>>>5;
     if(a.mask&&(a.mask[word]&bit))continue;
     const lo=max(floor,k*50),dh=min(h,k*50+50)-lo;
     temp.set(px,py,(bottom+lo+.5*dh)*.01);
     if(warpPoint(temp).distanceToSquared(c)>=r2)continue;
     a.mask??=new Uint32Array(Math.ceil(w*d*layers/32));
     a.mask[word]|=bit;lost+=dh;cutHere=true
    }
    if(cutHere){const b=grid.get(bayId(px,py));b.touched=b.dirty=true}
   }
  }
  return lost
 }
 // Reconstruct the load paths of damaged buildings only. A bay spans 5 x 5
 // survey columns. Runs preserve half-metre vertical gaps, even halfway up
 // a building. The original bridge-like overhangs never act as foundations.
 const bayId=(x,y)=>Math.floor(x*.4)+2048*Math.floor(-y*.4);
 function layout(site){
  const grid=new Map();
  for(const l of site.units)for(const a of l.rects||[]){
   for(let i=0;i<a.d;i++)for(let j=0;j<a.w;j++){
    const x=a.x+.5*j,y=a.y-.5*i,key=bayId(x,y);
    let b=grid.get(key);
    if(!b){
     b={key,l,x:(Math.floor(x*.4)+.5)*2.5,y:-(Math.floor(-y*.4)+.5)*2.5,
      cols:[],bottom:a.bottom/100,levels:0,base:0,runs:[],adj:[]};
     grid.set(key,b)
    }
    const index=i*a.w+j,floor=a.clearance?.[index]||0;
    b.cols.push({a,first:index*a.layers,floor});
    b.levels=max(b.levels,a.layers);
    if(!floor)b.base++
   }
  }
  for(const b of grid.values()){
   b.adj=[b.key-1,b.key+1,b.key-2048,b.key+2048].map(k=>grid.get(k)).filter(Boolean);
   b.live=new Uint8Array(b.levels);
   spans(b);b.ready=true
  }
  // Remember original attachments so an intact elevated walkway is not
  // mistaken for a severed floor when another part of the site is hit.
  const initial=loadPaths(grid);
  for(const r of initial.queue)r.bay.anchored=true;
  // The survey is inset. Cladding, projecting windows and eaves often land
  // in the next bay with no column of their own. Bind these once, only to
  // the nearest supports on this site, preferring shared edges over corners.
  site.skin=[];
  for(const l of site.units)for(const dx of [-1.25,1.25])for(const dy of [-1.25,1.25]){
   const x=l.x+dx,y=l.y+dy,key=bayId(x,y);
   if(grid.has(key))continue;
   for(const offsets of [[1,-1,2048,-2048],[2047,-2047,2049,-2049],[2,-2,4096,-4096]]){
    const anchors=offsets.map(d=>grid.get(key+d)).filter(Boolean);
    if(!anchors.length)continue;
    site.skin.push({x,y,l,key,anchors});break
   }
  }
  return grid
 }
 function spans(b){
  // Only re-scan the sample bits of bays affected by this new cut.
  const {live,levels,runs,bottom}=b;
  // The initial survey is mostly solid, uniform columns. A single fill
  // has the same occupancy as counting every sample up to the roof.
  if(!b.ready&&levels&&b.base===b.cols.length&&b.cols.every(c=>!c.a.mask&&c.a.layers===levels)){
   live.fill(b.base);runs.push({bay:b,lo:bottom,hi:bottom+.5*levels,root:true});return
  }
  live.fill(0);runs.length=0;
  for(const {a,first,floor} of b.cols){
   const m=a.mask;
   for(let k=Math.floor(floor/50);k<a.layers;k++){
    if(!m||!(m[(first+k)>>>5]&(1<<((first+k)&31))))live[k]++
   }
  }
  for(let k=0;k<levels;){
   if(!live[k]){k++;continue}
   const start=k;
   while(k<levels&&live[k])k++;
   runs.push({bay:b,lo:bottom+.5*start,hi:bottom+.5*k,root:start===0&&b.base>0})
  }
 }
 function shed(b,z){
  let loss=0;
  for(const {a,first,floor} of b.cols){
   const k0=max(Math.floor(floor/50),round((z-b.bottom)*2));
   for(let k=k0;k<a.layers;k++){
    const mask=a.mask??=new Uint32Array(Math.ceil(a.w*a.d*a.layers/32));
    const w=(first+k)>>>5,bit=1<<((first+k)&31);
    if(mask[w]&bit)continue;
    mask[w]|=bit;
    loss+=min(a.h,50*(k+1))-max(floor,50*k)
   }
  }
  b.dirty=true;
  return loss
 }
 function loadPaths(grid){
  const queue=[];
  let roots=0,columns=0;
  for(const b of grid.values()){
   if(!b.ready||b.dirty){spans(b);b.ready=true;b.dirty=false}
   columns+=b.base;
   for(const r of b.runs){
    r.distance=r.root?0:Infinity;
    if(r.root){queue.push(r);roots+=b.live[0]}
   }
  }
  // Propagate loads across overlapping walls and floors. Short lintels
  // may bridge a doorway. A distant column cannot hold an entire wing.
  for(let i=0;i<queue.length;i++){
   const r=queue[i];
   for(const b of r.bay.adj)for(const t of b.runs){
    if(t.distance<=r.distance+1||min(t.hi,r.hi)-max(t.lo,r.lo)<.24)continue;
    if(r.distance>=3&&b.base)continue;
    t.distance=r.distance+1;queue.push(t)
   }
  }
  return {columns,roots,queue}
 }
 function checkSupport(site){
  const grid=site.frame??=layout(site);
  const {columns,roots}=loadPaths(grid);
  if(!columns)return false;
  if(!roots)return true;
  const broken=new Map();
  const region={x0:Infinity,x1:-Infinity,y0:Infinity,y1:-Infinity,z0:Infinity,
   floor:(x,y)=>broken.get(bayId(x,y))?.cut};
  function detach(b,z){
   if(z>=(b.cut??Infinity))return;
   b.cut=z;broken.set(b.key,b);
   region.x0=min(region.x0,b.x-1.25);region.x1=max(region.x1,b.x+1.25);
   region.y0=min(region.y0,b.y-1.25);region.y1=max(region.y1,b.y+1.25);
   region.z0=min(region.z0,z)
  }
  let mass=0;
  for(const b of grid.values()){
   if(!b.anchored&&!b.touched)continue;
   let supportedTop=b.bottom;
   for(const r of b.runs){
    if(r.distance!==Infinity){supportedTop=r.hi;continue}
    mass+=shed(b,r.lo);
    break
   }
   // A fully carved bay has no runs left to shed, but its facade must
   // still fall. Start at the last support, not above the empty interval.
   if(supportedTop<b.bottom+.5*b.levels)detach(b,supportedTop)
  }
  if(!broken.size)return false;
  if((site.left-mass)*10<site.full*3)return true;
  site.left-=mass;
  for(const b of site.skin){
   let top=-Infinity;
   for(const a of b.anchors)top=max(top,a.cut??Infinity);
   if(top<Infinity)detach(b,top)
  }
  debris.fracture(site,region);
  // The fourth channel of the existing damage texture points to four
  // small per-bay records. Geometry, shadows and picking share the cut.
  const at=now+.055;
  for(const b of broken.values()){
   const z=b.cut,slot=b.l.id*4+3;
   if(!fallen[slot]){
    fallen[slot]=allocate(4)+1;
    cavity.value.image.data.fill(0,(fallen[slot]-1)*4,(fallen[slot]+3)*4);
    dirtyCells(wreckMap,b.l.id)
   }
   const off=(fallen[slot]-1+(Math.floor(b.x*.4)&1)+2*(Math.floor(-b.y*.4)&1))*4;
   const data=cavity.value.image.data;
   // A second cut lower down must not resurrect the discarded upper floors.
   if(data[off+1]>0)data[off+1]=max(.001,data[off+1]-.019*(data[off]-z));
   else data[off+1]=at;
   data[off]=z;data[off+2]=siteSlot(site.index);
   dirtyCells(cavity.value,fallen[slot]-1,4);
   const h=b.l.top-z;
   if(!b.anchors&&b.dirty&&h>.25)debris.release(b.l.id,b.x,b.y,.05,(Math.random()-.5)*2,(Math.random()-.5)*2,true,z,h)
  }
  return false
 }
 const belowThreshold=site=>site.left*10<site.full*3;
 function fail(site,pos,cause='integrity'){
  if(site.done)return 0;
  site.cause=cause;
  site.done=true;site.remainingAtCollapse=site.left;site.left=0;
  wallet.collapse(site);
  if(site.campus){
   fallen[4*siteSlot(site.index)]=max(.001,now);
   dirtyCells(wreckMap,siteSlot(site.index))
  }
  let end=now;
  for(const l of site.units){
   const delay=cause==='wave'?Math.random()*.18:hypot(l.x-pos.x,l.y-pos.y)*.016+.22*Math.random();
   fallen[l.id*4]=max(.001,now+delay);dirtyCells(wreckMap,l.id);
   if(!l.fringe)tasks.push({l,t:now+delay});
   end=max(end,now+delay+.019*l.top+.14)
  }
  site.fellAt=end;retire.push(end);
  // Area events already emit per-lot masonry through the bounded task queue.
  // Avoid subdividing several entire meshes on the impact frame.
  if(cause!=='wave')debris.fracture(site);
  queue.push({name:site.name,at:end,wave:cause==='wave'});
  return site.units.length
 }
 function strike(pos,type,radius,normal,color,host){
  const r={rpg:2.2,tank:3.55,salvo:3.95,ifv:1.15,c4:5.1,missile:5.8,nuke:12.1,piano:12.1,encore:8}[type];
  if(!(r>0))return 0;
  const center=warpPoint(pos.clone()),cut={center,r};
  const affected=new Map(),limit=Math.ceil((r+.8)/5);
  let visible=false;
  for(let i=-limit;i<=limit;i++)for(let j=-limit;j<=limit;j++){
   const id=cellAt(pos.x+i*5,pos.y+j*5),l=lots.get(id);
   if(!id||(!l&&!buildingTop[id]&&!host))continue;
   if(fallen[id*4]&&(!host||host.done))continue;
   if(l){
    const dist=hypot(max(0,abs(l.x-center.x)-2.5),max(0,abs(l.y-center.y)-2.5));
    if(dist>r+.32)continue
   }
   if(holes.get(id)?.some(a=>a.r>=r&&a.center.distanceToSquared(center)<=(a.r-r)**2))continue;
   addCut(id,cut);
   if(!l||l.fringe||l.site.done)continue;
   visible=true;
   const lost=carve(l,cut);
   if(lost)affected.set(l.site,(affected.get(l.site)||0)+lost)
  }
  if(visible&&affected.size){
   pruneCaps(cut);
   const m=makeCap(cut,color,affected.keys());scene.add(m);caps.push(m)
  }
  let n=0,largest=0;
  for(const [site,lost] of affected){
   site.left-=lost;site.hits++;n++;
   if(lost>largest){lastHit=site;largest=lost;showUntil=now+4}
   if(belowThreshold(site))n+=fail(site,pos);
   else if(checkSupport(site))n+=fail(site,pos,'support')
  }
  if(host&&!host.done){lastHit=host;showUntil=now+4}
  return n
 }
 let aimed=null,nextRead=0;
 function meter(){
  if(aimHeld&&!inAir()&&!busy()){
   if(now>=nextRead){
    const hit=aimAt().hit;
    aimed=faceSite(hit)||(hit?.object?.userData.core?lots.get(cellAt(hit.point.x,hit.point.y))?.site:null);
    nextRead=now+.15
   }
  }else {aimed=null;nextRead=0}
  const site=aimed||(now<showUntil?lastHit:null);
  ui.integrity.hidden=!site||site.done||busy();
  if(ui.integrity.hidden)return;
  const ratio=site.left/site.full;
  ui.siteTitle.textContent=site.name;
  ui.condition.textContent=(Math.floor(1000*ratio)/10).toFixed(1)+'%';
  ui.remaining.style.transform='scaleX('+ratio+')'
 }
 function update(){
  for(let i=retire.length-1;i>=0;i--)if(retire[i]<=now){
   retire.splice(i,1);pruneCaps()
  }
  let budget=20;
  for(let i=tasks.length-1;i>=0&&budget;i--){
   const {l,t}=tasks[i];if(t>now)continue;
   budget--;
   debris.release(l.id,l.x,l.y,0,(Math.random()-.5)*4,(Math.random()-.5)*4,true);
   if(wallArea[l.id]>3&&rigid.stats().active<18){
    const dir=new V(sin(wallAngle[l.id]),-cos(wallAngle[l.id]),.12);
    rigid.burst(new V(wallX[l.id],wallY[l.id],max(1.5,l.top*.57)),dir,new T.Color(0x497589),'glass')
   }
   tasks[i]=tasks.at(-1);tasks.pop()
  }
  const el=$('#demolished');
  // Every building is logged. Area rewards share one receipt and one banner.
  for(let j=queue.length-1;j>=0;j--){
   if(queue[j].wave&&now>=queue[j].at){history.push(queue[j].name);queue.splice(j,1)}
  }
  if(now<until)return;
  const ready=queue.findIndex(item=>!item.wave&&now>=item.at);
  if(ready!==-1){
   const [{name}]=queue.splice(ready,1);history.push(name);
   el.textContent='「'+name+'」倒塌　+'+formatScore(wallet.reward)+' 金币';
   el.hidden=false;until=now+2.8;
   el.animate([{opacity:0,transform:'translate(-50%, -10px)'},{opacity:1,transform:'translate(-50%, 0)'}],{duration:220})
  }else el.hidden=true
 }
 function reset(){
  for(const site of sites.values()){site.left=site.full;site.done=false;site.hits=site.fragments=0;site.remainingAtCollapse=null;site.fellAt=null;site.cause=null;site.frame=site.skin=null}
  aimed=lastHit=null;nextRead=0;history.length=0;
  for(const l of lots.values())if(l.rects)for(const a of l.rects)a.mask=null;
  for(const m of caps){scene.remove(m);m.geometry.dispose()}
  caps.length=tasks.length=queue.length=retire.length=next=until=0;holes.clear();$('#demolished').hidden=true;$('#demolished').textContent=''
 }
 function warmup(group,triangle){
  for(const radius of [1.15,2.2,3.55,3.95,5.1,5.8,8,12.1])shell(radius);
  // Exercise geometry fitting and support traversal during loading.
  // Keep the preview out of the scene and never register a hit or a cut.
  for(const site of sites.values()){
   if(!site.campus||site.units.length<100)continue;
   const panel=facade(site)[0];if(!panel)continue;
   site.frame??=layout(site);
   const center=new V().fromArray(panel.pos,panel.faces[0]);
   const preview=makeCap({center,r:3.95},new T.Color(0x918f89),[site]);
   preview.geometry.dispose();break
  }
  group.add(new T.Mesh(triangle,rubble))
 }
 function wave(site,pos){return fail(site,pos,'wave')}
 return {warmup,shader,bind,init,update,reset,strike,wave,meter,history,belowThreshold,lots,sites,inside,obstructed,removed,supported,missing,intersect}
})();
