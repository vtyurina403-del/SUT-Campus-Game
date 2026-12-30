'use strict';
const $=q=>document.querySelector(q),T=THREE,V=T.Vector3;
const {sin,cos,atan2,abs,hypot,min,max,PI,exp,round}=Math, clamp=(x,a,b)=>max(a,min(b,x)),mix=(a,b,t)=>a+(b-a)*t,decay=(a,b,k,h)=>mix(a,b,1-exp(-k*h)),angle=a=>atan2(sin(a),cos(a));
const canvas=$('#screen'),atlas=new Image(),coarse=matchMedia('(pointer:coarse)').matches;
let renderer,camera,scene,sky,hemi,sun,worldMat,depthMat,worldMeshes=[],quality=coarse?1.24:1.1;
let heights,flags;
const waitFrame=()=>new Promise(r=>requestAnimationFrame(r));
function fatal(e){
 $('#boot').hidden=false;$('#progress').hidden=true;
 $('#loading').textContent='校园加载失败。请检查图形加速是否开启，或更新浏览器和系统 WebView 后重试。';
 $('#retryLoad').hidden=false;$('#retryLoad').onclick=()=>location.reload();
 console.error(e)
}
async function unpack(id){
 const node=$('#'+id),base=node.textContent.trim();node.remove();
 let bytes;
 if(Uint8Array.fromBase64)bytes=Uint8Array.fromBase64(base);
 else {const s=atob(base);bytes=new Uint8Array(s.length);for(let i=0;i<s.length;i++)bytes[i]=s.charCodeAt(i)}
 return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}
function resize(){
 // Scale relative to the real pixel budget. At 1440p and 4K, capping
 // the ratio *after* adaptation used to cancel every downward step.
 const limit=smoothGraphics?1200000:2200000;
 const ceiling=smoothGraphics?.86:fullQuality;
 const ratio=min(ceiling,Math.sqrt(limit/(innerWidth*innerHeight)))*(quality/ceiling);
 const size=renderer.getSize(new T.Vector2());
 // Keep high-DPI canvas allocation to one pass.
 if(size.x!==innerWidth||size.y!==innerHeight||ratio!==renderer.getPixelRatio())
  renderer.setDrawingBufferSize(innerWidth,innerHeight,ratio);
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
}
function paintCampus(s){
  s.uniforms.hourGlow=nightGlow;s.uniforms.uTime=elapsed;
  s.vertexShader='varying vec3 coords;varying float tag;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncoords=position;tag=kind;').replace('#include <project_vertex>', '#include <project_vertex>\n if(kind==4.||kind==40.) gl_Position.z-=min(.000015,gl_Position.w*0.00000048);');
  s.fragmentShader='uniform float hourGlow;uniform float uTime; varying vec3 coords;varying float tag;\n'+FIELD_PAINT+s.fragmentShader.replace('#include <color_fragment>',MATERIAL);
}
function initWorld(){
 renderer=new T.WebGLRenderer({canvas,antialias:!coarse,powerPreference:'high-performance',alpha:false});
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
 scene=new T.Scene();camera=new T.PerspectiveCamera(61,1,.32,1180);camera.up.set(0,0,1);resize();
 scene.fog=new T.FogExp2(0xc5e2ee,.0040);
 hemi=new T.HemisphereLight(0xd2e9ff,0xf4d7c9,1.76);hemi.position.set(0,0,1);
 sun=new T.DirectionalLight(0xffefda,2.91);sun.castShadow=true;
 const sc=sun.shadow.camera;sc.up.set(0,0,1);Object.assign(sc,{left:-46,right:46,top:46,bottom:-46,near:1,far:250});sc.updateProjectionMatrix();
 sun.shadow.mapSize.setScalar(coarse?1024:2048);sun.shadow.normalBias=.011;sun.shadow.bias=coarse?-.00045:-.00029;
 scene.add(hemi,sun,sun.target);
 const material=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{night:{value:0}},
 vertexShader:'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:SKY});
 sky=new T.Mesh(new T.SphereGeometry(1100,32,20),material);sky.renderOrder=1;sky.frustumCulled=false;scene.add(sky);
 worldMat=new T.MeshPhongMaterial({side:T.DoubleSide,vertexColors:true,flatShading:true,specular:0x090b0e,shininess:14});
 worldMat.onBeforeCompile=s=>{
  applyDamage(s);scars.patch(s);paintCampus(s)
 };
 depthMat=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide});
 depthMat.onBeforeCompile=s=>{applyDamage(s);scars.patch(s)};
 addEventListener('resize',resize);
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();location.reload()},{once:true})
}
// Snap in shadow-texel space. Moving the vehicle should not keep
// changing the sample points on a stationary window or fence.
const lightOffset=new V(49,-64,86),sunX=new V(64,49,0).normalize();
const sunY=new V().crossVectors(lightOffset,sunX).normalize();
function trackSun(focus){
 const t=sun.target.position.set(focus.x,focus.y,0),px=92/sun.shadow.mapSize.x;
 for(const basis of [sunX,sunY]){
  const v=t.dot(basis);t.addScaledVector(basis,round(v/px)*px-v)
 }
 sun.position.copy(t).add(lightOffset)
}
// The high camera sees a 92 m patch of fixed ground shadows. Keep the light
// and its projection paired between updates, including on very fast turns.
let shadowAt=-Infinity,shadowMarks=-1,shadowHigh=false;
function updateShadows(focus,high){
 const t=sun.target.position;
 // Cap near shadow work on high-refresh displays. A new impact, a large
 // translation or a camera mode change still forces a fresh depth pass.
 const period=high?.31:quality<=.9?.05:coarse?.031:1/36;
 const fresh=high!==shadowHigh||now<shadowAt||now-shadowAt>=period||shadowMarks!==marks.length||
  (focus.x-t.x)**2+(focus.y-t.y)**2>(high?121:1);
 renderer.shadowMap.autoUpdate=fresh;
 if(!fresh)return;
 trackSun(focus);shadowAt=now;shadowMarks=marks.length;shadowHigh=high
}
const elapsed={value:0},nightGlow={value:0};
function lighting(n){
 nightGlow.value=n;sky.material.uniforms.night.value=n;
 hemi.intensity=mix(1.76,1.48,n);
 hemi.color.set(0xd2e9ff).lerp(new T.Color(0x829df4),n);
 hemi.groundColor.set(0xf4d7c9).lerp(new T.Color(0x8390b4),n);
 sun.color.set(0xffefda).lerp(new T.Color(0x92baff),n);
 sun.intensity=mix(2.91,1.46,n);
 scene.fog.color.set(0xc8e7fa).lerp(new T.Color(0x27345a),n);
}
// World triangles and the new inner faces of an impact both have fixed
// world-space vertices. Reject entire runs outside the projectile's *step*,
// not just outside an infinite ray. Keep source order, face IDs and the
// actual Three.js intersection test, including shared edges and long faces.
const probeBox=new T.Box3(),probeEnd=new V(),probeSegment=new T.Box3();
function indexTile(mesh){
 const geo=mesh.geometry,p=geo.attributes.position.array,step=12*9;
 if(p.length<step*5)return;
 // Each group of 16 adjacent leaf boxes has a parent, up to a single
 // root. No vertex reordering or duplicate geometry is needed.
 let count=Math.ceil(p.length/step);
 const levels=[new Float32Array(count*6)];
 for(let i=0,k=0;i<p.length;i+=step,k+=6){
  let a=Infinity,b=Infinity,c=Infinity,d=-Infinity,e=-Infinity,f=-Infinity;
  const end=min(i+step,p.length);
  for(let j=i;j<end;j+=3){
   a=min(a,p[j]);b=min(b,p[j+1]);c=min(c,p[j+2]);
   d=max(d,p[j]);e=max(e,p[j+1]);f=max(f,p[j+2])
  }
  const boxes=levels[0];
  boxes[k]=a;boxes[k+1]=b;boxes[k+2]=c;boxes[k+3]=d;boxes[k+4]=e;boxes[k+5]=f
 }
 while(count>1){
  const src=levels.at(-1);
  count=Math.ceil(count/16);
  const dest=new Float32Array(count*6);
  for(let k=0;k<dest.length;k+=6){
   probeBox.makeEmpty();
   const end=min(src.length,(k+6)*16);
   for(let j=k*16;j<end;j+=6){
    probeBox.expandByPoint(probeEnd.fromArray(src,j));
    probeBox.expandByPoint(probeEnd.fromArray(src,j+3))
   }
   probeBox.min.toArray(dest,k);probeBox.max.toArray(dest,k+3)
  }
  levels.push(dest)
 }
 mesh.raycast=function(caster,hits){
  const ray=caster.ray,{start,count}=geo.drawRange;
  if(!Number.isFinite(caster.far))return T.Mesh.prototype.raycast.call(mesh,caster,hits);
  ray.at(caster.far,probeEnd);
  probeSegment.makeEmpty().expandByPoint(ray.origin).expandByPoint(probeEnd).expandByScalar(.00001);
  let first=-1,last=-1;
  function emit(){
   if(first<0)return;
   geo.setDrawRange(first,last-first);
   T.Mesh.prototype.raycast.call(mesh,caster,hits)
  }
  function visit(level,k){
   const boxes=levels[level],end=min(boxes.length,k+16*6);
   for(;k<end;k+=6){
    probeBox.min.fromArray(boxes,k);probeBox.max.fromArray(boxes,k+3);
    if(!probeBox.intersectsBox(probeSegment)||!ray.intersectsBox(probeBox))continue;
    if(level){visit(level-1,k*16);continue}
    const i=k/6*(step/3);
    if(last!==i){emit();first=i}
    last=i+step/3
   }
  }
  try{visit(levels.length-1,0);emit()}finally{geo.setDrawRange(start,count)}
 }
}
// The largest two tiles include roads across the entire map and remote
// buildings. Keep their original meshes for collision and damage. Render
// local index lists sharing the same attributes, so frustum and shadow
// culling can reject distant walls without duplicating vertex buffers.
// Survey coordinates are already in world space. Freeze just this branch:
// actors, fractured surfaces and moving debris still update normally.
const drawTiles=[],staticCampus=new T.Group();
staticCampus.matrixAutoUpdate=staticCampus.matrixWorldAutoUpdate=false;
staticCampus.updateMatrixWorld=()=>{};
let tileRanges,lastCullX,lastCullY,lastCullLevel;
function prepareTiles(){
 scene.add(staticCampus);
 tileRanges=new Float64Array(drawTiles.length*5);
 for(let i=0;i<drawTiles.length;i++){
  const m=drawTiles[i],{center:c,radius}=m.geometry.boundingSphere,d=m.userData;
  tileRanges.set([c.x,c.y,d.limit**2,min(d.limit,490+radius)**2,d.high**2],i*5)
 }
}
function addDrawTile(mesh,limit){
 const r=mesh.geometry.boundingSphere.radius,type=mesh.userData.type;
 mesh.userData.limit=limit+r;
 mesh.userData.high=[920,500,130,245][type]+r;
 drawTiles.push(mesh);staticCampus.add(mesh)
}
function groupTile(mesh){
 const source=mesh.geometry,p=source.attributes.position.array;
 if(p.length<45000*9){addDrawTile(mesh,[435,285,115,215][mesh.userData.type]);return}
 const batches=new Map();
 for(let i=0;i<p.length;i+=9){
  const x0=min(p[i],p[i+3],p[i+6]),x1=max(p[i],p[i+3],p[i+6]);
  const y0=min(p[i+1],p[i+4],p[i+7]),y1=max(p[i+1],p[i+4],p[i+7]);
  const key=max(x1-x0,y1-y0)>96?'ground':Math.floor((x1+x0)/384)+128*Math.floor((y1+y0)/384);
  let batch=batches.get(key);
  if(!batch){batch={indices:[],box:new T.Box3()};batches.set(key,batch)}
  const a=i/3;batch.indices.push(a,a+1,a+2);
  for(let j=i;j<i+9;j+=3)batch.box.expandByPoint(probeEnd.fromArray(p,j))
 }
 for(const {indices,box} of batches.values()){
  const geo=new T.BufferGeometry();
  for(const [name,value] of Object.entries(source.attributes))geo.setAttribute(name,value);
  geo.setIndex(indices);geo.boundingBox=box;geo.boundingSphere=box.getBoundingSphere(new T.Sphere());
  const part=new T.Mesh(geo,mesh.material);
  part.castShadow=mesh.castShadow;part.receiveShadow=true;part.customDepthMaterial=depthMat;
  part.userData.type=mesh.userData.type;part.matrixAutoUpdate=false;
  addDrawTile(part,615)
 }
}
// Short projectile steps cannot leave a 16 m halo around their starting
// cell. Store the intersecting immutable tiles in the same order as before.
// Long aim and flight probes keep the full map, including offscreen targets.
const pickTiles=new Map();
function registerTile(m){
 const {center:c,radius:r}=m.geometry.boundingSphere,d=r+16.001;
 // Limit the lookup to the playable district, not the 7 km horizon mesh.
 // Probes outside this cache fall back to the complete list.
 const loX=max(-5,Math.floor((c.x-d)/48)),hiX=min(29,Math.floor((c.x+d)/48));
 const loY=max(-31,Math.floor((c.y-d)/48)),hiY=min(4,Math.floor((c.y+d)/48));
 for(let y=loY;y<=hiY;y++)
  for(let x=loX;x<=hiX;x++){
   const key=x+y*512;
   let group=pickTiles.get(key);
   if(!group){group=[];pickTiles.set(key,group)}
   group.push(m)
  }
}
function setupTiles(buf,owners){
 let offset=0;
 const src=new Uint8Array(buf), ints=new Uint32Array(buf),count=ints[0],lut=new Float32Array(256);let k=4;
 for(let i=0;i<256;i++)lut[i]=Math.round(255*Math.pow(i/255,2.15));
 for(let tile=0;tile<count;tile++){
  const n=ints[k>>2],type=ints[(k>>2)+1];k+=8;
  const v=n*3,xyz=new Float32Array(3*v),col=new Uint8Array(3*v),kind=new Uint8Array(v);
  for(let a=0;a<3;a++){
   let last=0;
   for(let i=0;i<v;i++) {
    last+=src[k+i]|(src[k+v+i]<<8)|(src[k+2*v+i]<<16)|(src[k+3*v+i]<<24);
    xyz[i*3+a]=last*.001
   }
   k+=4*v
  }
  for(let i=0;i<n;i++){
   if(type===0&&owners[offset+i]>=18&&owners[offset+i]<=32)
    shelter.fit(xyz,i*9,owners[offset+i],src[k+i],src[k+n+i],src[k+2*n+i]);
   const r=lut[src[k+i]],g=lut[src[k+n+i]],b=lut[src[k+2*n+i]],q=src[k+3*n+i];
   for(let j=3*i;j<3*i+3;j++){col[3*j]=r;col[3*j+1]=g;col[3*j+2]=b;kind[j]=q}
  }
  k+=n*4;
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(xyz,3));
  geo.setAttribute('color',new T.BufferAttribute(col,3,true));geo.setAttribute('kind',new T.BufferAttribute(kind,1));
  assignCells(geo,type,owners,offset);if(!type)offset+=n;geo.computeBoundingSphere();
  const m=new T.Mesh(geo,worldMat);m.castShadow=type!==3&&type!==2;m.receiveShadow=true;
  indexTile(m);
  m.matrixAutoUpdate=false;m.customDepthMaterial=depthMat;
  m.userData.type=type;
  worldMeshes.push(m);registerTile(m);groupTile(m)
 }
 prepareTiles();
 if(offset!==owners.length)throw Error('立面编号与模型不一致');
 if(k!==src.length)throw Error('校园网格数据不完整')
}
function cull(o,high){
 // Only reduce sight distance for the broad city blocks hidden in the
 // ground fog. Keep the skyline in flight and the same nearby vegetation.
 const level=high?4:quality<=.9?3:2,x=o.x,y=o.y;
 if(lastCullX===x&&lastCullY===y&&lastCullLevel===level)return;
 lastCullX=x;lastCullY=y;lastCullLevel=level;
 for(let i=0,j=0;i<drawTiles.length;i++,j+=5){
  const dx=tileRanges[j]-x,dy=tileRanges[j+1]-y;
  drawTiles[i].visible=dx*dx+dy*dy<tileRanges[j+level]
 }
}
function shadowDisk(radius,width){
 const geom=new T.PlaneGeometry(width,radius);
 const s=new T.Mesh(geom,new T.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-3,
 vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
 fragmentShader:'varying vec2 v;void main(){gl_FragColor=vec4(.02,.04,.06,.59*(1.-smoothstep(.14,.52,length(v-.5))));}'}));
 scene.add(s);return s;
}
async function init(){
 $('#arrival').src=$('#memoryPhoto img').src;
 await $('#authorPic').decode();
 initWorld();$('#progress').value=14;
 atlas.src='data:image/png;base64,'+$('#atlas').textContent.trim();$('#atlas').remove();await atlas.decode();
 $('#loading').textContent='正在铺设路网和桥面…';
 const terrain=await unpack('terrain');heights=new Int16Array(terrain,0,6000000);flags=new Uint8Array(terrain,12000000);
 $('#progress').value=38;$('#loading').textContent='装配可拆解的校园模型…';await waitFrame();
 treeAnchors=new Uint16Array(await unpack('grove'));
 outskirts.init(await unpack('outskirts'));
 const buf=await unpack('world');setupTiles(buf,new Uint8Array(await unpack('owners')));
 cores.init(await unpack('cores'),new Uint8Array(await unpack('hosts')));
 if(treeIndex!==treeAnchors.length)throw Error('树木数据不完整');
 treeAnchors=null;
 $('#progress').value=82;$('#loading').textContent='正在准备驾驶员与载具…';await waitFrame();
 lighting(0);initDamage();initPlay();initUI();
 // Loading screen only. Compile the hidden plane, effects and materials
 // normally created on the first impact, without triggering gameplay.
 // A compile alone doesn't bind the volume textures, instance buffers or
 // material variants. Draw one real primitive for each in the boot frame.
 const samples=new T.Group(),triangle=new T.PlaneGeometry(1,1);
 triangle.setAttribute('color',new T.BufferAttribute(new Float32Array(12).fill(1),3));
 triangle.setAttribute('cutDepth',new T.BufferAttribute(new Float32Array(4),1));
 hydro.init();cores.warmup(samples,triangle);scars.warmup(samples,triangle);
 rigid.warmup(samples);fx.warmup(samples);pianoFX.warmup(samples);debris.warmup(samples);
 samples.add(Toys.bomb(),Toys.rocket(),...GrandPiano.models.map(m=>GrandPiano.create(m.id)));
 // The sunlight frustum only covers the ground. Keep the samples in it
 // so the instanced depth pass is ready before the first crater.
 samples.position.copy(player).setZ(player.z+1);
 samples.traverse(m=>{if(m.isMesh)m.frustumCulled=false});
 scene.add(samples);await renderer.compileAsync(scene,camera);
 // Exercise the transparent canopy and cached terrain buffers under the
 // loading screen. Keep the viewport tiny and restore normal controls
 // without changing the selected tool, camera heading or pilot position.
 const p=plane.root.position.copy(player).setZ(128);
 plane.root.visible=true;
 camera.position.copy(p).addScaledVector(F(yaw),-16);camera.position.z+=14;
 camera.lookAt(p);sky.position.copy(camera.position);
 cull(p,true);trackSun(p);
 renderer.setViewport(0,0,2,2);renderer.render(scene,camera);
 scene.remove(samples);triangle.dispose();
 for(const m of samples.children)if(m.isInstancedMesh)m.dispose();
 // Exercise the first terrain texture sub-upload and the actual effect
 // buffers, including lit debris, while the loading screen is still up.
 // Don't call gameplay blast() here. No score, quest or save is touched.
 camera.lookAt(player);
 scars.blast(player,8,'missile');wreckMap.needsUpdate=true;
 fx.blast(player,9.84,'missile');fx.update(.07);fx.update(0);fx.illuminate(.016);
 renderer.render(scene,camera);
 scars.clear();fx.clear();
 renderer.setViewport(0,0,innerWidth,innerHeight);
 renderGame(0);paintUI();await waitFrame();
 $('#progress').value=100;$('#boot').hidden=true;front.open();renderer.setAnimationLoop(loop)
}
const SKY=`
varying vec3 ray;uniform float night;
float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(0.06711056,0.00583715))));}
float noise(vec2 p){vec2 i=floor(p),s=fract(p);s=s*s*(3.-2.*s);return mix(mix(hash(i),hash(i+vec2(1,0)),s.x),mix(hash(i+vec2(0,1)),hash(i+1.),s.x),s.y);}
void main(){
 vec3 d=normalize(ray);
 float t=pow(max(d.z,0.),.55);
 vec3 col=mix(vec3(.81,.935,.998),vec3(.065,.49,.97),t);
 float sun=max(0.,dot(d,normalize(vec3(.43,-.54,.62))));
 col+=vec3(.5,.35,.19)*pow(sun,12.);
 col=mix(col,vec3(1.,.98,.88),smoothstep(.9975,.999,sun));
 vec2 p=d.xy/max(.035,d.z)*3.;p.x*=.58;
 float cloud=noise(p)*.58+.27*noise(2.4*p)+.15*noise(6.*p);
 col=mix(col,vec3(1.,.98,.94),smoothstep(.51,.85,cloud)*smoothstep(.045,.32,d.z)*.82);
 vec3 dark=mix(vec3(.19,.25,.38),vec3(.016,.034,.096),t);
 dark+=step(.9984,hash(floor(d.xy*510.)))*smoothstep(.18,.34,d.z)*.65;
 gl_FragColor=vec4(mix(col,dark,night),1.);
}`;
// Paint is part of the receiving material: same depth, lighting, and crater
// mask as the running surface. Widths and field axes are in model metres.
const FIELD_PAINT=`
float fieldBox(vec2 p, vec2 extent){
 vec2 d=abs(p)-extent;
 return max(d.x,d.y);
}
vec3 fieldPaint(vec3 base, vec2 world, float surface){
 bool north=world.y>-700.;
 vec2 axis=north?vec2(.9781476,-.2079117):vec2(.99939083,.0348995);
 vec2 v=world-(north?vec2(165.,-374.):vec2(312.,-1055.));
 vec2 local=vec2(dot(v,axis),dot(v,vec2(-axis.y,axis.x)));
 vec2 p=abs(local);
 vec3 paint=north?vec3(1.,.893,.70):vec3(1.,.983,.918);
 float d;
 if(surface<43.5){
  float run=north?42.:38.482;
  float start=north?35.:33.288;
  float stepSize=north?1.25:1.1126;
  vec2 curve=vec2(p.x,max(0.,p.y-run));
  float r=length(curve);
  float lane=clamp(floor((r-start)/stepSize+.5),1.,7.);
  float halfWidth=north?.115:.1095;
  // Inset the two edge strokes to keep all the paint on the track,
  // including on the polygonal turns and the step down to the apron.
  // Take the nearest edge rather than switching radii at a lane midpoint.
  // The wider south borders would otherwise create a discontinuity in
  // fwidth and a faint dotted line parallel to each boundary.
  float edgeWidth=north?.115:.205;
  float edge=min(r-start,(north?44.955:42.272)-r);
  d=min(abs(r-(start+stepSize*lane))-halfWidth,abs(edge-edgeWidth)-edgeWidth);
  if(!north){
   d=min(d,abs(p.y-run)-.137);
   if(local.x*local.y>0.){
    float index=clamp(floor((r-start)/stepSize),0.,7.);
    float mid=start+(index+.5)*stepSize;
    float angleMark=6.2831853*index*stepSize/mid;
    vec2 mark=vec2(p.x,p.y-run)-mid*vec2(cos(angleMark),sin(angleMark));
    float tick=max(abs(r-mid)-.547,abs(dot(mark,vec2(-sin(angleMark),cos(angleMark))))-.183);
    d=min(d,tick);
    float bar=abs(p.y-33.744)-.264;
    if(bar<d){paint=vec3(1.,.55,.166);d=bar;}
   }
  }
 }else if(surface<44.5){
  vec2 field=north?vec2(30.74,49.):vec2(29.92,47.70);
  float line=north?.225:.155;
  d=abs(fieldBox(p,field))-line;
  d=min(d,max(p.y-(north?.195:line),p.x-field.x));
  d=min(d,abs(length(p)-(north?8.2:8.345))-(north?.20:line));
  vec2 box=north?vec2(16.,35.):vec2(18.377,32.832);
  d=min(d,max(abs(max(p.x-box.x,box.y-p.y))-line,p.y-field.y));
  if(!north){
   d=min(d,max(abs(max(p.x-8.354,42.864-p.y))-line,p.y-field.y));
   float pen=length(p-vec2(0.,37.83));
   d=min(d,max(abs(pen-8.345)-line,p.y-32.832));
   d=min(d,min(length(p),pen)-.374);
  }
 }else{
  // Two training bars beyond each end of the south pitch.
  d=fieldBox(vec2(p.x,abs(p.y-58.546)-4.56),vec2(8.208,.164));
  paint=vec3(.901,.383,.212);
 }
 float aa=max(.0008,.55*fwidth(d));
 return mix(base,paint,1.-smoothstep(-aa,aa,d));
}
`;
const MATERIAL=`
#include <color_fragment>
vec2 p=coords.xy;
if(abs(tag-43.)<.1||abs(tag-44.)<.1||abs(tag-46.)<.1){
 diffuseColor.rgb=fieldPaint(diffuseColor.rgb,p,tag);
}
if(scarEdge<.76){
 vec3 g=floor(coords*13.);
 float speck=fract(dot(g,vec3(.64,.357,.179)));
 float edge=scarEdge+speck*.084+.056*sin(7.*coords.z+3.*coords.y);
 float ash=1.-smoothstep(.05,.54,edge);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.044,.03,.024)*(1.+.54*speck),ash*.86);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.265,.155,.09)*(.72+.34*speck),1.-smoothstep(.03,.11,edge));
}
vec3 finishCode=floor(diffuseColor.rgb*255.+.5);
float value=dot(diffuseColor.rgb,vec3(.21,.71,.08));
diffuseColor.rgb=max(vec3(.007),mix(vec3(value),diffuseColor.rgb,1.11));
// Work in view space for derivatives. At the far side of town, subtracting
// large world coordinates per pixel would make close reflections shimmer.
vec3 dxCampus=dFdx(vViewPosition),dyCampus=dFdy(vViewPosition);
float footprint=max(length(dxCampus),length(dyCampus));
if(abs(tag-40.)<.1){
 totalEmissiveRadiance+=hourGlow*vec3(2.8,1.85,.7);
}else if(abs(tag-2.)<.1){
 vec3 eye=normalize(vViewPosition);
 float grazing=1.-abs(dot(eye,viewMatrix[2].xyz));
 float ripple=sin(p.y*7.+uTime*1.5+2.*sin(p.x*1.1+uTime*.6))+sin(p.y*16.+p.x*3.+uTime*1.1);
 float shimmer=1.-smoothstep(.045,.28,footprint);
 diffuseColor.rgb=mix(vec3(.032,.288,.319),vec3(.17,.492,.567),grazing*grazing);
 diffuseColor.rgb+=shimmer*(.013*ripple+vec3(.081)*smoothstep(1.6,1.99,ripple));
}else if(abs(tag-5.)<.1||abs(tag-1.)<.1){
 vec3 speck=fract(floor(p.xyx*17.)*vec3(.1031,.103,.0973));
 speck+=dot(speck,speck.yzx+33.33);
 float grain=fract((speck.x+speck.y)*speck.z)-.5;
 float patchiness=sin(p.x*.76+.21*p.y)*cos(p.y*.49-p.x*.08);
 diffuseColor.rgb*=1.+.141*grain*(1.-smoothstep(.021,.072,footprint))+.037*patchiness;
 if(tag<2.)diffuseColor.rgb*=vec3(.95,1.,.96);
}else if(abs(tag-4.)<.1){
 vec3 nView=normalize(cross(dxCampus,dyCampus));
 vec3 eye=normalize(vViewPosition);
 vec3 skyDir=(vec4(reflect(-eye,nView),0.)*viewMatrix).xyz;
 float edge=1.-clamp(abs(dot(eye,nView)),0.,1.);
 float facing=edge*edge*edge;
 // Soft horizon, a distant tree line and broad cloud reflections. No
 // second camera pass or full-resolution reflection texture is required.
 float skyline=.042+.035*sin(skyDir.x*16.)+.022*sin(skyDir.y*29.);
 float skyMask=smoothstep(skyline-.03,skyline+.06,skyDir.z);
 float cloud=smoothstep(.84,1.88,sin(skyDir.y*13.+skyDir.x*8.)+sin(skyDir.z*31.+skyDir.x*3.));
 vec3 skyTint=mix(vec3(.148,.296,.39),vec3(.026,.123,.286),smoothstep(.02,.59,skyDir.z));
 vec3 tint=mix(vec3(.009,.028,.039),skyTint+.062*cloud,skyMask);
 diffuseColor.rgb*=vec3(.55,.72,.87);
 totalEmissiveRadiance+=tint*(.54+.83*facing)*mix(1.,.127,hourGlow);
 if(hourGlow>.001){
  // Each modelled pane has one paint code. Keep the lights whole
  // rather than cutting a bright square across the middle of a window.
  float room=fract(dot(finishCode,vec3(.382,.635,.084)));
  float lit=smoothstep(.55,.75,room);
  float shade=.72+.24*sin(coords.z*1.43+p.x*.18-p.y*.34);
  float vents=1.-smoothstep(.04,.137,footprint);
  float blind=.93+.07*vents*sin(coords.z*31.);
  totalEmissiveRadiance+=hourGlow*lit*shade*blind*vec3(.97,.568,.188);
 }
}else if(tag<.1||abs(tag-10.)<.1){
 vec3 face=(vec4(normalize(cross(dxCampus,dyCampus)),0.)*viewMatrix).xyz;
 if(abs(face.z)<.18){
  float streetLevel=.37-1.58*smoothstep(803.,909.,-p.y+.0375*(p.x-80.));
  diffuseColor.rgb*=.76+.24*smoothstep(.08,2.45,coords.z-streetLevel);
  if(tag>9.&&footprint<.093){
   // Staggered courses, filtered in metres. Fade the smaller features
   // before a pixel spans a course to avoid moving stripes on distant walls.
   vec2 uv=vec2(abs(face.y)>abs(face.x)?p.x:p.y,coords.z);
   vec2 size=vec2(.396,.149);
   vec2 grid=uv/size;
   grid.x+=.5*mod(floor(grid.y),2.);
   vec2 seam=abs(fract(grid+.5)-.5)*size;
   float aa=max(.001,footprint*.55);
   float joint=1.-smoothstep(.005-aa,.005+aa,min(seam.x,seam.y));
   vec3 course=fract(floor(grid.xyx)*vec3(.1031,.103,.0973));
   course+=dot(course,course.yzx+33.33);
   float bake=fract((course.x+course.y)*course.z)-.5;
   float nearWall=1.-smoothstep(.025,.093,footprint);
   float contrast=.005/max(.005,aa);
   vec3 clay=diffuseColor.rgb*(1.+.196*bake);
   clay=mix(clay,vec3(.512,.315,.197),.66*joint*contrast);
   diffuseColor.rgb=mix(diffuseColor.rgb,clay,nearWall);
  }
 }
}
`;
