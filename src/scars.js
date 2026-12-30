'use strict';
// A half-metre lattice in the same coordinates as the driving map.
// Elevation changes are in millimetres. The mask only cuts holes in the
// original, often kilometre-long, overlapping triangles of road and turf.
// The pit itself is a new, raycastable mesh. No screen-space depth effect.
const scars=(()=>{
 const W=3180,H=3320,N=32,delta=new Int16Array(W*H),fill=new Uint8Array(W*H);
 // Four half-metre cells per texel. Share this aperture across colour,
 // shadow and CPU hit testing. No decals are placed over the opening.
 const mask=new T.DataTexture(fill,W/2,H/2);
 const tiles=new Map(),clods=new Map();
 const soil=new T.MeshStandardMaterial({side:T.DoubleSide,flatShading:true,vertexColors:true,roughness:1});
 // Depth is measured from the local unbroken surface. Colour follows
 // cut strata, with a thin carbonised crust and small mineral inclusions.
 soil.onBeforeCompile=s=>{
  s.vertexShader='attribute float cutDepth; varying vec4 soilPos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsoilPos=vec4(position,cutDepth);');
  s.fragmentShader=`varying vec4 soilPos;
   float mineral(vec2 p){
    vec3 h=fract(p.xyx*vec3(.1031,.103,.0973));
    h+=dot(h,h.yzx+33.33);return fract((h.x+h.y)*h.z);
   }
   float strata(vec2 p){
    vec2 i=floor(p),t=fract(p);
    return mix(mix(mineral(i),mineral(i+vec2(1.,0.)),t.x),mix(mineral(i+vec2(0.,1.)),mineral(i+1.),t.x),t.y);
   }
  `+s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 p=soilPos.xy;
   float pix=length(fwidth(p));
   float s=strata(p*1.26),n=strata(p*4.2);
   float grain=(mineral(floor(p*17.))-.5)*(1.-smoothstep(.025,.14,pix));
   float d=soilPos.w+.24*(s-.5)+.103*(n-.5)+.032*grain;
   float w=clamp(pix*.65,.014,.2);
   vec3 rock=vec3(.069,.053,.049);
   rock=mix(rock,vec3(.24,.163,.111),smoothstep(.12-w,.12+w,d));
   rock=mix(rock,vec3(.172,.096,.063),smoothstep(.39-w,.39+w,d));
   rock=mix(rock,vec3(.225,.130,.076),smoothstep(.85-w,.85+w,d));
   rock=mix(rock,vec3(.142,.073,.046),smoothstep(1.18-w,1.18+w,d));
   rock=mix(rock,vec3(.116,.079,.061),smoothstep(1.87-w,1.87+w,d));
   rock=mix(rock,vec3(.052,.039,.035),smoothstep(2.22,2.82,d));
   float seam=abs(fract(d*2.37+s*.16)-.5);
   rock*=.8+.20*s+.17*n+.21*grain-.18*(1.-smoothstep(.0,.075+w,seam))*(1.-smoothstep(.06,.24,pix));
   diffuseColor.rgb*=rock;
  `)
 };
 const stone=new T.IcosahedronGeometry(1,0),earth=new T.MeshLambertMaterial({flatShading:true});
 const pose=new T.Object3D(),tint=new T.Color();
 let world,dirtyAll=true,count=0;
 mask.onUpdate=()=>dirtyAll=false;
 function init(scene){world=scene;mask.needsUpdate=true}
 function clear(){
  delta.fill(0);fill.fill(0);count=0;dirtyAll=true;
  mask.clearUpdateRanges();mask.needsUpdate=true;
  for(const mesh of tiles.values()){world.remove(mesh);mesh.geometry.dispose()}
  for(const batch of clods.values()){world.remove(batch);batch.dispose()}
  tiles.clear();clods.clear()
 }
 const idx=(u,v)=>((u>>1)+(v>>1)*(W>>1))*4+(u&1)+2*(v&1);
 function removed(x,y){
  if(!count||!outskirts.contains(x,y))return false;
  return fill[idx(Math.floor(x*2)+400,Math.floor(-y*2)+400)]===255
 }
 function sample(x,y){
  if(!count||!outskirts.contains(x,y,1))return baseHeight(x,y);
  const u=x*2+400,v=400-y*2,i=Math.floor(u),j=Math.floor(v),k=j*W+i;
  const a=delta[k],b=delta[k+1],c=delta[k+W],d=delta[k+W+1];
  if(!(a||b||c||d))return baseHeight(x,y);
  const s=u-i,t=v-j;
  // Same b-c diagonal and winding as the renderer, even on a steep lip.
  const X=i*.5-200,Y=200-j*.5,B=baseHeight(X+.5,Y)+b*.001,C=baseHeight(X,Y-.5)+c*.001;
  return s+t<=1 ? (baseHeight(X,Y)+a*.001)*(1-s-t)+B*s+C*t :
   (baseHeight(X+.5,Y-.5)+d*.001)*(s+t-1)+B*(1-t)+C*(1-s)
 }
 function intersect(ray,hits){
  for(const m of tiles.values()){
   const sphere=m.geometry.boundingSphere;
   if(ray.ray.origin.distanceToSquared(sphere.center)>(ray.far+sphere.radius)**2)continue;
   if(ray.ray.intersectsSphere(sphere))m.raycast(ray,hits)
  }
 }
 function land(x,y){
  return outskirts.contains(x,y,1)&&!deckSurfaceAt(x,y)&&outskirts.kind(x,y)!==2&&!cores.supported(x,y)&&!props.supported(x,y)
 }
 function hash(k){
  k=Math.imul(k^(k>>>16),0x45d9f3b);k=Math.imul(k^(k>>>16),0x45d9f3b);
  return ((k^(k>>>16))>>>0)/4294967296
 }
 function rebuild(tx,ty){
  const key=tx+ty*128,old=tiles.get(key);
  const vertices=[],indices=[],colors=[],depths=[],lut=new Int32Array((N+1)*(N+1));
  const l=tx*N,t=ty*N,r=min(l+N,W-1),b=min(t+N,H-1);
  function vert(i,j){
   const n=(i-l)+(j-t)*(N+1);
   if(lut[n])return lut[n]-1;
   const k=i+j*W,z=delta[k]*.001,at=vertices.length/3;
   lut[n]=at+1;
   // Bury only the outer, untouched fringe. Its intersection with the
   // surviving road produces a torn edge instead of a half-metre staircase.
   const h=z===0?-.165:z;
   vertices.push(i*.5-200,200-j*.5,baseHeight(i*.5-200,200-j*.5)+h);depths.push(-z);
   const noise=hash(k);
   tint.setRGB(1,1,1).multiplyScalar((.83+.28*noise)*clamp(1.03+z*.12,.48,1.05));
   colors.push(tint.r,tint.g,tint.b);return at
  }
  function closeEdge(a,b){
   const c=vertices.length/3;
   for(const f of [a,b]){
    const x=vertices[3*f],y=vertices[3*f+1],z=vertices[3*f+2],ref=baseHeight(x,y);
    vertices.push(x,y,z<ref-.06?ref+.06:ref-.48);depths.push(.02);colors.push(.51,.51,.51)
   }
   indices.push(a,b,c,b,c+1,c)
  }
  for(let j=t;j<b;j++)for(let i=l;i<r;i++){
   const k=i+j*W;
   if(!delta[k]&&!delta[k+1]&&!delta[k+W]&&!delta[k+W+1])continue;
   const a=vert(i,j),c=vert(i,j+1),d=vert(i+1,j+1),e=vert(i+1,j);
   indices.push(a,c,e,e,c,d);
   if(fill[idx(i,j)]!==255)continue;
   if(fill[idx(i-1,j)]!==255)closeEdge(a,c);
   if(fill[idx(i+1,j)]!==255)closeEdge(d,e);
   if(fill[idx(i,j-1)]!==255)closeEdge(e,a);
   if(fill[idx(i,j+1)]!==255)closeEdge(c,d)
  }
  if(old){old.geometry.dispose();world.remove(old);tiles.delete(key)}
  if(!indices.length)return;
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setAttribute('lot',new T.Uint16BufferAttribute(new Uint16Array(vertices.length/3),1));
  g.setAttribute('cutDepth',new T.Float32BufferAttribute(depths,1));
  g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();
  const mesh=new T.Mesh(g,soil);
  mesh.name='Excavated terrain';mesh.userData.pit=true;
  mesh.castShadow=mesh.receiveShadow=true;mesh.matrixAutoUpdate=false;
  tiles.set(key,mesh);world.add(mesh)
 }
 function carve(x,y,r,depth){
  const ext=r*1.22+1.6;
  const left=max(2,Math.floor((x-ext)*2+400)),right=min(W-3,Math.ceil((x+ext)*2+400));
  const top=max(2,Math.floor((-y-ext)*2+400)),bottom=min(H-3,Math.ceil((-y+ext)*2+400));
  const seed=.78*x+.33*y;
  for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++){
   const px=i*.5-200,py=200-j*.5,dx=px-x,dy=py-y,k=i+j*W;
   if(dx*dx+dy*dy>ext*ext||!land(px,py))continue;
   const a=atan2(dy,dx),edge=1+.034*sin(a*5+seed)+.027*cos(a*9-seed)+.014*sin(a*14);
   const u=hypot(dx,dy)/(r*edge),noise=hash(k)-.5;
   if(u>1.17)continue;
   // A broad impact floor, sloping inner wall and displaced raised rim.
   const inner=1-ease((u-.12)/.89),lip=1-ease(abs(u-.968)/.205);
   const rim=min(.34,.105+r*.019)*lip*(1+noise*.59);
   let z=rim-depth*inner+noise*min(.123,depth*.065)*inner;
   if(z<0&&(!land(px+.6,py)||!land(px-.6,py)||!land(px,py+.6)||!land(px,py-.6)))z=0;
   const prev=delta[k]*.001;
   // Merged bowls have a single surface. Repeated strikes lower the
   // existing floor with bounded additional excavation.
   if(z<0&&prev<0){
    const lower=min(prev,z);
    z=min(lower,max(-1.38*depth,lower+.15*max(prev,z)))
   }else if(prev<0||z<0)z=min(prev,z);
   else z=max(prev,z);
   delta[k]=round(z*1000)
  }
  // A wall or kerb can protect just one sample in an overlapping footprint.
  // Bound the rise towards every protected point, including diagonals. The
  // render mesh and ground probes read this same lattice, so neither sees a
  // vertical shard of soil or an invisible step halfway up the crater.
  for(const sign of [1,-1]){
   const dy=sign*W;
   for(let j=sign>0?top:bottom;j>=top&&j<=bottom;j+=sign){
    for(let i=sign>0?left:right;i>=left&&i<=right;i+=sign){
     const k=i+j*W;
     if(delta[k]<0)delta[k]=max(delta[k],delta[k-sign]-413,delta[k-dy]-413,
       delta[k-dy-1]-584,delta[k-dy+1]-584)
    }
   }
  }
  for(let j=top-1;j<=bottom;j++)for(let i=left-1;i<=right;i++){
   const k=i+j*W,a=delta[k],b=delta[k+1],c=delta[k+W],d=delta[k+W+1];
   if(min(a,b,c,d)<0||min(a,b,c,d)>0)fill[idx(i,j)]=255
  }
  if(!dirtyAll)for(let row=(top-1)>>1;row<=bottom>>1;row++)
   mask.addUpdateRange((row*(W/2)+((left-1)>>1))*4,((right>>1)-((left-1)>>1)+1)*4);
  mask.needsUpdate=true;
  for(let b=(top-1)>>5;b<=bottom>>5;b++)for(let a=(left-1)>>5;a<=right>>5;a++)rebuild(a,b);
  debris.resettle(x,y,ext);
  // Previously scattered stones follow the new floor when pits overlap.
  for(let v=Math.floor((-y-ext)/72);v<=Math.floor((-y+ext)/72);v++)
  for(let u=Math.floor((x-ext)/72);u<=Math.floor((x+ext)/72);u++){
   const batch=clods.get(u+32*v);if(!batch)continue;
   const a=batch.instanceMatrix.array;
   for(let k=0;k<batch.count*16;k+=16){
    const px=a[k+12],py=a[k+13];
    if(abs(px-x)>ext||abs(py-y)>ext)continue;
    a[k+14]=sample(px,py)-batch.userData.sink[k/16];
    batch.instanceMatrix.needsUpdate=true;batch.boundingSphere=null
   }
  }
 }
 function chunks(x,y){
  const tile=Math.floor(x/72)+32*Math.floor(-y/72);
  const prev=clods.get(tile);
  if(prev&&prev.count<prev.instanceMatrix.count)return prev;
  const next=new T.InstancedMesh(stone,earth,prev?prev.count*2:96);
  next.name='Scorched earth';next.count=0;next.castShadow=!coarse;next.receiveShadow=true;
  next.userData.sink=new Float32Array(next.instanceMatrix.count);
  if(prev){
   next.userData.sink.set(prev.userData.sink);
   next.setColorAt(0,tint);
   next.instanceMatrix.array.set(prev.instanceMatrix.array);
   next.instanceColor.array.set(prev.instanceColor.array);
   next.count=prev.count;world.remove(prev);prev.dispose()
  }
  world.add(next);clods.set(tile,next);
  return next
 }
 function blast(pos,radius,type){
  const x=pos.x,y=pos.y;
  if(!land(x,y)||pos.z>baseHeight(x,y)+radius*.75+1)return;
  const z=baseHeight(x,y);
  const factor=clamp(1-max(0,pos.z-z-1)/(radius*1.9),.5,1);
  const r=({c4:5.4,tank:3.55,salvo:3.8,ifv:1.25,rpg:2.55,nuke:14,atom:20,missile:4.6,piano:8,encore:4.5})[type]*factor;
  const depth=min(10.5,r*.357);
  count++;
  carve(x,y,r,depth);
  const n=type==='nuke'||type==='atom'?385:type==='ifv'?24:type==='c4'?115:62;
  let seed=Math.floor(x*8381-y*5033);
  const jitter=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296};
  for(let i=0;i<n;i++){
   const fine=i%3!==0;
   const a=jitter()*2*PI,d=r*(fine?(i%4===1?.07+jitter()*.86:.78+jitter()*.55):.87+jitter()*.28);
   const px=x+cos(a)*d,py=y+sin(a)*d;
   if(!land(px,py)||solidAt(px,py))continue;
   const floor=height(px,py);
   if(abs(baseHeight(px,py)-z)>2.3)continue;
   const shale=i%7===0;
   const size=min(.68,r*.097)*(.28+.73*jitter())*(fine?.29:1);
   pose.position.set(px,py,floor-size*.137);
   pose.scale.set(size*(.7+.32*jitter()),size*(1.15+jitter()),size*(shale?.28:.46+.46*jitter()));
   pose.rotation.set(.39*jitter(),.61*jitter(),a+.56*jitter()-.28);pose.updateMatrix();
   const batch=chunks(px,py);
   batch.userData.sink[batch.count]=size*.137;
   batch.setMatrixAt(batch.count,pose.matrix);
   tint.setHex([0x54463e,0x7c6453,0x967754,0x423732,0x322e2b,0x5e4a40,0x706967][i%7]).multiplyScalar(.71+jitter()*.64);
   batch.setColorAt(batch.count++,tint);
   batch.instanceMatrix.needsUpdate=batch.instanceColor.needsUpdate=true;
   batch.boundingSphere=null
  }
 }
 function patch(shader){
  shader.uniforms.excavation={value:mask};
  shader.vertexShader='varying float groundTag;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ngroundTag=kind;');
  shader.fragmentShader='varying float groundTag;uniform highp sampler2D excavation;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
   #include <clipping_planes_fragment>
   if(breakCoord.w<.5&&abs(groundTag-2.)>.1&&abs(groundTag-45.)>.1&&breakCoord.z<8.){
    ivec2 q=ivec2(floor(breakCoord.xy*vec2(2.,-2.)))+ivec2(400);
    if(q.x>=0&&q.x<3180&&q.y>=0&&q.y<3320){
     vec4 lanes=texelFetch(excavation,q/2,0);
     if(lanes[(q.x&1)+2*(q.y&1)]>.5)discard;
    }
   }`)
 }
 function warmup(group,triangle){
  const clod=new T.InstancedMesh(stone,earth,1);
  clod.setColorAt(0,tint);
  const pit=new T.Mesh(triangle,soil);
  pit.castShadow=true;clod.castShadow=!coarse;group.add(pit,clod)
 }
 return {warmup,init,clear,blast,patch,removed,intersect,sample}
})();
