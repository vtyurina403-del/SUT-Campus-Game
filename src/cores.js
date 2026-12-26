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
 bool lost(vec3 p,vec4 state,float t){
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
  s.vertexShader='varying vec3 loc;\n'+s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nloc=position;');
  s.fragmentShader='varying vec3 loc; uniform highp sampler2D breaks,volumeMap,soffits; uniform float simClock;\n'+shader+s.fragmentShader.replace('#include <clipping_planes_fragment>',`
   #include <clipping_planes_fragment>
   ivec2 uv=ivec2(floor(loc.xy*vec2(2.,-2.)+400.));
   float top=texelFetch(volumeMap,uv,0).r*63.75;
   if(top<.5||loc.z>top-.23||loc.z<(loc.y< -805.?-1.6:.19))discard;
   int spanMask=int(texelFetch(soffits,ivec2(uv.x>>3,uv.y),0).r*255.+.5);
   if((spanMask&(1<<(uv.x&7)))!=0&&loc.z<top-3.53)discard;
   int id=address(loc.xy);
   vec4 state=texelFetch(breaks,ivec2(id%256,id/256),0);
   if(lost(loc,state,simClock)||hollow(loc,state,-1.))discard;
  `).replace('#include <color_fragment>',`
   #include <color_fragment>
   float pix=length(fwidth(loc));
   float grain=fract(dot(floor(loc*14.),vec3(.561,.754,.324)));
   float chips=fract(sin(dot(floor(loc*6.),vec3(.723,3.91,7.26)))*78.13);
   diffuseColor.rgb*=.79+(.53*(grain-.5)+.33*(chips-.5))*(1.-smoothstep(.03,.18,pix));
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
  density.needsUpdate=soffits.needsUpdate=true;cavity.value.needsUpdate=true
 }
 function addCut(id,cut){
  let a=holes.get(id);
  if(!a){a=[];holes.set(id,a)}
  a.push(cut);
  if(!a.alloc||a.length>a.alloc){
   a.alloc=(a.alloc||4)*2;a.offset=next;next+=a.alloc;
   if(next>capacity*256){
    const old=cavity.value;
    capacity*=2;
    const data=new Float32Array(256*capacity*4);data.set(old.image.data);
    cavity.value=new T.DataTexture(data,256,capacity,T.RGBAFormat,T.FloatType);old.dispose()
   }
  }
  const data=cavity.value.image.data;
  for(let k=0;k<a.length;k++){
   const pos=a[k].center,i=4*(a.offset+k);
   data[i]=pos.x;data[i+1]=pos.y;data[i+2]=pos.z;data[i+3]=a[k].r
  }
  fallen[id*4+1]=a.offset;fallen[id*4+2]=a.length
 }
 function inside(p){
  const i=Math.floor(400+p.x*2),j=Math.floor(400-p.y*2);
  const top=volumes[i+j*3180];
  if(!top||p.z<(p.y< -805?-1.6:.19)||p.z>=top/4-.23||isGone(cellAt(p.x,p.y),p.z))return false;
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
 function removed(x,y,z){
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
   shells.set(r,g.attributes.position)
  }
  return shells.get(r)
 }
 function cap(cut,color,sitesHit){
  // Inverse-warp the inside of an impact bowl. A small overlap prevents
  // bright seams along shared cuts. Only material inside the survey renders.
  // The same projectile always uses the same unwarped shell. Each cut
  // owns its transformed vertices, so it can be retired independently.
  const g=new T.BufferGeometry(),p=shell(cut.r).clone();
  g.setAttribute('position',p);
  const v=new V(),rgb=new T.BufferAttribute(new Float32Array(p.count*3),3),tint=new T.Color();
  const color0=new T.Color(0x918f89).lerp(color,.12);
  for(let i=0;i<p.count;i++){
   v.fromBufferAttribute(p,i).add(cut.center);warpPoint(v,true);
   p.setXYZ(i,v.x,v.y,v.z);
   tint.copy(color0).multiplyScalar(.78+.45*abs(sin(v.x*38+v.y*63+v.z*5)));
   rgb.setXYZ(i,tint.r,tint.g,tint.b)
  }
  g.setAttribute('color',rgb);g.computeVertexNormals();g.computeBoundingSphere();
  const m=new T.Mesh(g,rubble);m.userData.core=true;m.name='破口 · 断面';
  m.receiveShadow=true;m.matrixAutoUpdate=false;
  m.userData.owners=Array.from(sitesHit);m.userData.cut=cut;
  indexTile(m);scene.add(m);caps.push(m)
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
  for(const a of l.rects){
   const {x,y,w,d,h,layers,bottom}=a;
   const start=max(0,Math.floor(2*(c.z-reach-bottom*.01)));
   const stop=min(layers,Math.ceil(2*(c.z+reach-bottom*.01)));
   if(start>=stop)continue;
   for(let i=0;i<d;i++)for(let j=0;j<w;j++){
    const px=x+.5*j,py=y-.5*i;
    if(abs(px-c.x)>reach||abs(py-c.y)>reach)continue;
    const col=(i*w+j)*layers,floor=a.clearance?.[i*w+j]||0;
    for(let k=max(start,Math.floor(floor/50));k<stop;k++){
     const bit=1<<((col+k)&31),word=(col+k)>>>5;
     if(a.mask&&(a.mask[word]&bit))continue;
     const lo=max(floor,k*50),dh=min(h,k*50+50)-lo;
     temp.set(px,py,(bottom+lo+.5*dh)*.01);
     if(warpPoint(temp).distanceToSquared(c)>=r2)continue;
     a.mask??=new Uint32Array(Math.ceil(w*d*layers/32));
     a.mask[word]|=bit;lost+=dh
    }
   }
  }
  return lost
 }
 const belowThreshold=site=>site.left*10<site.full*3;
 function fail(site,pos){
  if(site.done||!belowThreshold(site))return 0;
  site.done=true;site.remainingAtCollapse=site.left;site.left=0;
  if(site.campus)fallen[4*siteSlot(site.index)]=max(.001,now);
  let end=now;
  for(const l of site.units){
   const delay=hypot(l.x-pos.x,l.y-pos.y)*.016+.22*Math.random();
   fallen[l.id*4]=max(.001,now+delay);
   if(!l.fringe)tasks.push({l,t:now+delay});
   end=max(end,now+delay+.019*l.top+.14)
  }
  site.fellAt=end;retire.push(end);
  debris.fracture(site);
  queue.push({name:site.name,at:end});
  return site.units.length
 }
 function strike(pos,type,radius,normal,color,host){
  const r={rpg:2.2,tank:3.55,salvo:3.95,ifv:1.15,c4:5.1,missile:5.8,nuke:12.1}[type];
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
  cavity.value.needsUpdate=true;
  if(visible&&affected.size){pruneCaps(cut);cap(cut,color,affected.keys())}
  let n=0,largest=0;
  for(const [site,lost] of affected){
   site.left-=lost;site.hits++;n++;
   if(lost>largest){lastHit=site;largest=lost;showUntil=now+4}
   n+=fail(site,pos)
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
  if(now<until)return;
  if(queue.length&&now>=queue[0].at){
   const {name}=queue.shift();history.push(name);
   el.textContent='你炸毁了「'+name+'」';
   el.hidden=false;until=now+2.8;
   el.animate([{opacity:0,transform:'translate(-50%, -10px)'},{opacity:1,transform:'translate(-50%, 0)'}],{duration:220})
  }else el.hidden=true
 }
 function reset(){
  for(const site of sites.values()){site.left=site.full;site.done=false;site.hits=site.fragments=0;site.remainingAtCollapse=null;site.fellAt=null}
  aimed=lastHit=null;nextRead=0;history.length=0;
  for(const l of lots.values())if(l.rects)for(const a of l.rects)a.mask=null;
  for(const m of caps){scene.remove(m);m.geometry.dispose()}
  caps.length=tasks.length=queue.length=retire.length=next=until=0;holes.clear();$('#demolished').hidden=true;$('#demolished').textContent=''
 }
 function warmup(group,triangle){
  shell(5.8);shell(12.1);
  group.add(new T.Mesh(triangle,rubble))
 }
 return {warmup,shader,bind,init,update,reset,strike,meter,history,belowThreshold,lots,sites,inside,obstructed,removed,supported,missing,intersect}
})();
