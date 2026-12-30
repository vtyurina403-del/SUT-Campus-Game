'use strict';
// Small hard fragments use the same convex prism in Cannon and in Three.
// Only moving bodies participate in the solver. Sleeping pieces stay in
// regional instance batches until the player explicitly resets the world.
const rigid=(()=>{
 const C=CANNON,limit=coarse?24:48,step=1/75,side=6;
 const world=new C.World({gravity:new C.Vec3(0,0,-19),allowSleep:true});
 // Long, thin shards and nearby heightfields overlap far more often in
 // sphere tests than in the actual scene. Reject non-contact pairs early.
 world.broadphase.useBoundingBoxes=true;
 world.solver.iterations=6;
 Object.assign(world.defaultContactMaterial,{friction:.61,restitution:.17});
 const moving=[],ground=new Map(),stored=new Map(),impacts=[],blocks=[];
 const pose=new T.Object3D(),corner=new C.Vec3(),tint=new T.Color();
 const stone=new T.MeshLambertMaterial({vertexColors:true});
 const pane=new T.MeshPhongMaterial({vertexColors:true,shininess:72,specular:0x92b3bd});
 const random=Math.random,signed=()=>random()*2-1;
 let accumulator=0,settled=0,stamp=0;
 function model(outline,glass){
  const n=outline.length,points=[],faces=[],xyz=[],rgb=[];
  for(const [x,y] of outline)points.push([x,y,-.5]);
  for(const [x,y] of outline)points.push([.78*x+.045,.78*y-.073,.5]);
  faces.push(outline.map((_,i)=>n-1-i),outline.map((_,i)=>i+n));
  for(let i=0;i<n;i++){
   const j=(i+1)%n;faces.push([i,j,j+n,i+n])
  }
  faces.forEach((f,i)=>{
   const value=i===0?.71:i===1?1:.81+.05*(i%4);
   for(let k=2;k<f.length;k++)for(const v of [f[0],f[k-1],f[k]]){
    xyz.push(...points[v]);rgb.push(value,value,value)
   }
  });
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geo.computeVertexNormals();
  return {geo,points,faces,glass,live:null}
 }
 const models=[
  model([[-.5,-.14],[-.19,-.49],[.34,-.4],[.5,.2],[.06,.49],[-.42,.38]],false),
  model([[-.48,-.4],[.26,-.47],[.5,.15],[-.27,.49]],false),
  model([[-.5,-.37],[.49,-.2],[-.13,.5]],true),
  model([[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]],false)
 ];
 function batch(index,size,live){
  const m=models[index],mesh=new T.InstancedMesh(m.geo,m.glass?pane:stone,size);
  mesh.name=live?'Moving shards':'Settled shards';mesh.count=0;mesh.visible=false;
  mesh.castShadow=!coarse;mesh.receiveShadow=true;
  mesh.setColorAt(0,tint);
  if(live){
   mesh.frustumCulled=false;
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.instanceColor.setUsage(T.DynamicDrawUsage)
  }else mesh.userData.base=new Float32Array(size);
  scene.add(mesh);return mesh
 }
 function write(mesh,a){
  const {body,size,color}=a,k=mesh.count++;
  pose.position.copy(body.position);pose.quaternion.copy(body.quaternion);pose.scale.copy(size);
  pose.updateMatrix();mesh.setMatrixAt(k,pose.matrix);mesh.setColorAt(k,color);
  mesh.visible=true;mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
 }
 // The box solver approximates curved piano lids, pedals and split cases.
 // At rest, seat the actual lowest point of the visible geometry against
 // the updated crater. Never alter the cached geometry shared across drops.
 const support=new V(),contacts=new WeakMap();
 function supports(geometry){
  if(contacts.has(geometry))return contacts.get(geometry);
  // Front, side and bevel normals duplicate most contact vertices.
  // Keep one index per position across cloned instruments.
  const v=geometry.attributes.position,unique=new Map();
  for(let i=0;i<v.count;i++){
   const key=Math.round(v.getX(i)*1000)*1e8+Math.round(v.getY(i)*1000)*1e4+Math.round(v.getZ(i)*1000);
   unique.set(key,i)
  }
  const indices=Array.from(unique.values());
  contacts.set(geometry,indices);return indices
 }
 function seat(mesh){
  mesh.updateMatrix();
  const vertices=mesh.geometry.attributes.position;
  let gap=Infinity;
  for(const i of supports(mesh.geometry)){
   support.fromBufferAttribute(vertices,i).applyMatrix4(mesh.matrix);
   gap=Math.min(gap,support.z-height(support.x,support.y))
  }
  mesh.position.z+=.005-gap
 }
 function save(a){
  if(a.mesh){
   a.mesh.position.copy(a.body.position);a.mesh.quaternion.copy(a.body.quaternion);
   if(a.mesh.userData.pianoPart)seat(a.mesh);
   a.floor=height(a.mesh.position.x,a.mesh.position.y);blocks.push(a);
   world.removeBody(a.body);settled++;return
  }
  const p=a.body.position,index=a.index;
  const key=Math.floor(p.x/80)+32*Math.floor(p.y/80)+index*2048;
  let mesh=stored.get(key);
  if(!mesh||mesh.count>=mesh.instanceMatrix.count){
   const next=batch(index,mesh?mesh.count*2:96,false);
   if(mesh){
    next.instanceMatrix.array.set(mesh.instanceMatrix.array);
    next.instanceColor.array.set(mesh.instanceColor.array);
    next.userData.base.set(mesh.userData.base);
    next.count=mesh.count;scene.remove(mesh);mesh.dispose()
   }
   mesh=next;stored.set(key,mesh)
  }
  mesh.userData.base[mesh.count]=height(p.x,p.y);
  write(mesh,a);mesh.boundingSphere=null;settled++;
  world.removeBody(a.body)
 }
 function clearGround(){
  for(const b of ground.values())world.removeBody(b);
  ground.clear()
 }
 // Only a cut in the terrain, deck or plinth can change height(). A mark
 // on a facade or a scorch on an intact bridge leaves all contacts valid.
 // Include half a metre for lattice rounding and another for interpolation.
 function invalidateGround(x,y,rx,ry=rx){
  impacts.push({x,y,rx:rx+1,ry:ry+1})
 }
 function overlaps(x,y,r=0){
  for(const p of impacts)if(Math.abs(p.x-x)<=p.rx+r&&Math.abs(p.y-y)<=p.ry+r)return true;
  return false
 }
 function refresh(){
  // Sample only after all changes for this tick have landed.
  if(!impacts.length)return;
  for(const [k,b] of ground){
   if(overlaps(b.tileX,b.tileY,side*.5)){
    world.removeBody(b);ground.delete(k)
   }
  }
  for(const mesh of stored.values()){
   const arr=mesh.instanceMatrix.array,base=mesh.userData.base;
   if(!mesh.boundingSphere)mesh.computeBoundingSphere();
   const {center,radius}=mesh.boundingSphere;
   if(!overlaps(center.x,center.y,radius))continue;
   for(let i=0;i<mesh.count;i++){
    const k=i*16+12,x=arr[k],y=arr[k+1];
    if(!overlaps(x,y))continue;
    const z=height(x,y);
    if(Math.abs(z-base[i])>.005){
     arr[k+2]+=z-base[i];base[i]=z;
     mesh.instanceMatrix.needsUpdate=true;mesh.boundingSphere=null
    }
   }
  }
  for(const a of blocks){
   const p=a.mesh.position,piano=a.mesh.userData.pianoPart;
   if(!overlaps(p.x,p.y,piano?a.body.boundingRadius+1:0))continue;
   const h=height(p.x,p.y);
   if(piano)seat(a.mesh);
   else p.z+=h-a.floor;
   a.floor=h
  }
  impacts.length=0
 }
 function terrain(u,v){
  const key=u+v*512;
  let body=ground.get(key);
  if(!body){
   // Local +X is north and +Y west. The SE origin puts the diagonal
   // between SW and NE, exactly as in the excavated half-metre lattice.
   const x=(u+1)*side,y=v*side,n=2*side;
   const data=[];
   let low=Infinity,high=-Infinity;
   for(let i=0;i<=n;i++){
    const row=[];
    for(let j=0;j<=n;j++){
     const h=height(x-j*.5,y+i*.5);row.push(h);low=Math.min(low,h);high=Math.max(high,h)
    }
    data.push(row)
   }
   if(high-low<.0001){
    // A flat tile has the exact same contact plane with one convex box.
    const half=side*.5;
    body=new C.Body({mass:0,position:new C.Vec3(x-half,y+half,low-.5),
     shape:new C.Box(new C.Vec3(half,half,.5))})
   }else{
    for(const row of data)for(let i=0;i<=n;i++)row[i]-=low;
    body=new C.Body({mass:0,position:new C.Vec3(x,y,low),shape:new C.Heightfield(data,{elementSize:.5})});
    body.quaternion.setFromEuler(0,0,Math.PI*.5);
    // Cannon gives heightfields an infinite AABB. These static, quarter-
    // turned tiles have a known footprint and are replaced when carved.
    body.aabb.lowerBound.set(x-side-.001,y-.001,-Infinity);
    body.aabb.upperBound.set(x+.001,y+side+.001,high+.001);
    body.aabbNeedsUpdate=false
   }
   // The rotated heightfield uses a corner origin, the box uses its centre.
   body.tileX=x-side*.5;body.tileY=y+side*.5;
   ground.set(key,body);world.addBody(body)
  }
  body.lastUsed=stamp
 }
 function prepare(a){
  const b=a.body,{x,y,z}=b.position;
  const r=b.boundingRadius+.23;
  if(z>height(x,y)+max(2,r))return;
  for(let u=Math.floor((x-r)/side);u<=Math.floor((x+r)/side);u++)
   for(let v=Math.floor((y-r)/side);v<=Math.floor((y+r)/side);v++)terrain(u,v)
 }
 function clearance(a){
  const b=a.body,p=b.position;
  let gap=Infinity;
  for(const point of b.shapes[0].vertices||b.shapes[0].convexPolyhedronRepresentation.vertices){
   b.quaternion.vmult(point,corner);
   gap=Math.min(gap,p.z+corner.z-height(p.x+corner.x,p.y+corner.y))
  }
  return gap
 }
 // Hand-cut granite keeps its actual surface and inscription as it falls.
 // A conservative inner box avoids the cost of solving all carved facets.
 function fragment(mesh,pos,normal,spread=1){
  const piano=mesh.userData.pianoPart;
  const size=mesh.geometry.boundingBox.getSize(new V()).multiply(mesh.scale).multiplyScalar(piano?.481:.35);
  const shape=new C.Box(new C.Vec3(max(.08,size.x),max(.08,size.y),max(.08,size.z)));
  const body=new C.Body({mass:1+size.length(),shape,angularDamping:.45,sleepTimeLimit:.46,sleepSpeedLimit:.27});
  body.position.copy(mesh.position);
  // Interlocking pedal rods and lids overlap at the moment of separation.
  // Ignore sibling boxes during the initial impulse to prevent catapults.
  if(piano){body.collisionFilterGroup=2;body.collisionFilterMask=1}
  body.quaternion.copy(mesh.quaternion);
  const kick=mesh.position.clone().sub(pos).normalize().multiplyScalar(2.65).addScaledVector(normal,1.9);
  body.velocity.set(kick.x*spread,kick.y*spread,max(1.3,kick.z+2.3));
  body.angularVelocity.set(signed()*5,signed()*5,signed()*5);
  world.addBody(body);moving.push({body,mesh,age:0})
 }
 function burst(pos,normal,color,type,scale=1){
  const glass=type==='glass',amount=({glass:6,rpg:6,ifv:3,tank:9,salvo:10,c4:14,piano:15,nuke:22})[type]||5;
  const count=Math.min(limit-moving.length,Math.ceil(amount*(coarse?.7:1)));
  if(count<=0)return;
  // Sample a disk in the struck face, so lateral hits eject from the
  // exposed wall, rather than emitting a horizontal cloud through it.
  const forward=normal.clone().normalize();
  const across=new T.Vector3().crossVectors(forward,Math.abs(forward.z)>.88?new T.Vector3(0,1,0):new T.Vector3(0,0,1)).normalize();
  const along=new T.Vector3().crossVectors(forward,across);
  const spread={ifv:.68,rpg:1.47,c4:2.5,tank:2.18,salvo:2.34,piano:2.95,nuke:4,glass:1.7}[type]||1;
  const factor=Math.max(.45,Math.min(1.35,scale));
  for(let i=0;i<count;i++){
   const index=glass?2:type==='rail'||type==='brick'?3:i%2,m=models[index];
   const w=Math.min(.94,(glass?.13+.36*random():.17+.55*random())*factor);
   const size=new T.Vector3(w,w*(.46+random()*.53),glass?.032:w*(.31+.46*random()));
   if(type==='rail')size.set(.065,.065,.8+random()*.88);
   if(type==='brick')size.set(.38,.21,.145);
   const vertices=m.points.map(([x,y,z])=>new C.Vec3(x*size.x,y*size.y,z*size.z));
   const shape=new C.ConvexPolyhedron({vertices,faces:m.faces});
   const body=new C.Body({mass:.12+w*w*1.8,shape,linearDamping:.16,angularDamping:.42,
    sleepSpeedLimit:.28,sleepTimeLimit:.48,allowSleep:true});
   const p=body.position,r=spread*Math.sqrt((i+.5)/count),ang=i*2.39996+random()*.37;
   const dx=Math.cos(ang),dy=Math.sin(ang);
   const dir=across.clone().multiplyScalar(dx).addScaledVector(along,dy);
   const source=pos.clone().addScaledVector(dir,r).addScaledVector(forward,.39+.18*signed());
   p.set(source.x,source.y,source.z);
   p.z=Math.max(p.z,height(p.x,p.y)+body.boundingRadius+.06);
   body.quaternion.setFromEuler(signed()*2,signed()*2,signed()*3);
   const kick=dir.multiplyScalar(1.5+random()*3).addScaledVector(forward,1.5+random()*3.6);
   body.velocity.set(kick.x,kick.y,kick.z+1.4+random()*2.2);
   body.angularVelocity.set(signed()*8,signed()*8,signed()*8);
   world.addBody(body);
   const shade=color.clone().multiplyScalar(.76+.31*random());
   if(glass)shade.lerp(tint.setHex(0x9adedf),.24+.28*random());
   moving.push({body,size,index,color:shade,age:0});
   m.live??=batch(index,limit,true)
  }
 }
 // A long brace may be balanced across a ridge with every box corner
 // above ground. Confirm sustained low motion and a real terrain contact
 // before letting save() seat its visible surface on the crater.
 function restsAcrossRim(a){
  if(!a.mesh?.userData.pianoPart)return false;
  const b=a.body;
  if(b.velocity.lengthSquared()>.45*.45||b.angularVelocity.lengthSquared()>.55*.55){
   a.quiet=0;return false
  }
  a.quiet=(a.quiet||0)+step;
  return a.quiet>=.32&&world.contacts.some(c=>
   c.bi===b&&c.bj.mass===0||c.bj===b&&c.bi.mass===0)
 }
 function tick(){
  stamp++;
  for(const a of moving)prepare(a);
  for(const [k,b] of ground)if(b.lastUsed<stamp-5){world.removeBody(b);ground.delete(k)}
  world.step(step);
  for(let i=moving.length-1;i>=0;i--){
   const a=moving[i],b=a.body,p=b.position;
   a.age+=step;
   if(b.collisionFilterGroup===2&&a.age>.22)b.collisionFilterMask=-1;
   if(b.sleepState!==C.Body.SLEEPING&&p.z>height(p.x,p.y)+b.boundingRadius+.48)continue;
   const gap=clearance(a);
   // A thin shard can cross its entire thickness in one fixed step.
   // Catch only deep penetration, leaving normal contacts to Cannon.
   if(gap<-.04){
    p.z-=gap;b.aabbNeedsUpdate=true;
    if(b.velocity.z<0)b.velocity.z*=-.14
   }
   if(b.sleepState===C.Body.SLEEPING||a.age>6&&(gap<.12||restsAcrossRim(a))){
    b.sleep();if(gap<0&&gap>=-.04)p.z-=gap;
    save(a);moving.splice(i,1)
   }
  }
  if(!moving.length)clearGround()
 }
 function update(dt){
  refresh();
  if(!moving.length)return;
  accumulator+=Math.min(dt,.1);
  while(accumulator>=step&&moving.length){tick();accumulator-=step}
  if(!moving.length)accumulator=0;
  for(const {live} of models)if(live){live.count=0;live.visible=false}
  for(const a of moving){
   if(a.mesh){a.mesh.position.copy(a.body.position);a.mesh.quaternion.copy(a.body.quaternion)}
   else write(models[a.index].live,a)
  }
 }
 function clear(){
  for(const a of moving)world.removeBody(a.body);
  blocks.length=moving.length=impacts.length=0;clearGround();
  for(const mesh of stored.values()){scene.remove(mesh);mesh.dispose()}
  for(const m of models)if(m.live){m.live.visible=false;m.live.count=0}
  stored.clear();accumulator=settled=stamp=0
 }
 function stats(){return {active:moving.length,settled,limit,ground:ground.size}}
 function warmup(group){
  for(const i of [0,2]){
   const sample=new T.InstancedMesh(models[i].geo,i===2?pane:stone,1);
   sample.setColorAt(0,tint);group.add(sample)
  }
 }
 function retire(meshes){
  for(const m of meshes)scene.remove(m);
  for(const list of [moving,blocks])for(let i=list.length-1;i>=0;i--){
   if(!meshes.includes(list[i].mesh))continue;
   if(list===moving)world.removeBody(list[i].body);
   else settled--;
   list.splice(i,1)
  }
 }
 return {warmup,burst,fragment,retire,update,clear,stats,invalidateGround}
})();
