'use strict';
// The boulder and the iron perimeter do not share demolition state with
// neighbouring five-metre lots. Keep the original draw batches until hit.
const props=(()=>{
 const original=[],boulder=[],fence=[],lookup=new Map(),pieces=new Set();
 const stoneId=60006,topDown=new T.Raycaster(new V(),new V(0,0,-1),0,6);
 const material=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true,flatShading:true});
 // Preserve the original inscription and silhouette. Fresh cut surfaces
 // get broken facets and a grain anchored to the stone as it tumbles.
 const strata=material.clone();
 strata.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 mineral;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\n mineral=position;');
  shader.fragmentShader=`varying vec3 mineral;
   float grit(vec3 p){
    vec3 q=fract(p*.1031);
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
   }
   float vein(vec3 p){
    vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    vec3 e=vec3(1.,0.,0.);
    return mix(mix(mix(grit(i),grit(i+e.xyy),f.x),mix(grit(i+e.yxy),grit(i+e.xxy),f.x),f.y),
               mix(mix(grit(i+e.yyx),grit(i+e.xyx),f.x),mix(grit(i+e.yxx),grit(i+1.),f.x),f.y),f.z);
   }
  `+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec3 p=mineral;
   float speck=grit(floor(p*94.));
   float layer=vein(p*vec3(3.7,4.,8.))*.66+vein(p*18.)*.34;
   float dark=1.-smoothstep(.02,.075,abs(layer-.36));
   float detail=1.-smoothstep(.012,.06,length(fwidth(p)));
   diffuseColor.rgb*=.83+.34*layer-.09*dark+detail*(.19*(speck-.5)-.18*step(.96,speck));
  `)
 };
 function breakFace(a,b,c,col,xyz,rgb,depth){
  const normal=b.clone().sub(a).cross(c.clone().sub(a));
  const twiceArea=normal.length();
  if(twiceArea<.000001)return;
  if(twiceArea>.065&&depth<2){
   const span=max(a.distanceTo(b),b.distanceTo(c),c.distanceTo(a));
   const trench=min(.049,.18*twiceArea/span);
   const mid=a.clone().lerp(b,.43).lerp(c,.34).addScaledVector(normal,-trench/twiceArea);
   breakFace(a,b,mid,col,xyz,rgb,depth+1);breakFace(b,c,mid,col,xyz,rgb,depth+1);
   breakFace(c,a,mid,col,xyz,rgb,depth+1);return
  }
  const tint=1+.102*sin(84*a.x+38*b.y-22*c.z);
  for(const p of [a,b,c]){
   xyz.push(p.x,p.y,p.z);rgb.push(col[0]*tint,col[1]*tint,col[2]*tint)
  }
 }
 const blocks=new Map(),faces=new Map();
 const vertex=(p,i)=>new V().fromArray(p,i);
 const bin=(x,y)=>Math.floor(x/12)-128*Math.floor(y/12);
 function register(g,slots,i,code){
  const p=g.attributes.position.array,c=g.attributes.color.array;
  if(code<=112){
   const col=[c[i]/255,c[i+1]/255,c[i+2]/255];
   original.push([[vertex(p,i),vertex(p,i+3),vertex(p,i+6)],col,code===112]);
   slots.fill(stoneId,i/3,i/3+3);return
  }
  // The red horizontal base rectangle is the centreline survey. Two
  // triangles agree on its diagonal midpoint. Use one record per panel.
  let refs=faces.get(g);
  if(!refs)faces.set(g,refs=[]);
  refs.push(code===114?~i:i);
  if(p[i+2]!==p[i+5]||p[i+2]!==p[i+8]||c[i+1]>40||c[i]<80)return;
  const z=round(p[i+2]*1000),post=code===114;
  if(post?z!==2579&&z!==1029:z!==429&&z!==-1121)return;
  const a=vertex(p,i),b=vertex(p,i+3),d=vertex(p,i+6);
  const sides=[[a,b],[b,d],[d,a]].sort(([x,y],[u,v])=>v.distanceToSquared(u)-x.distanceToSquared(y));
  const [m,n]=sides[0],mid=m.clone().lerp(n,.5);
  const key=round(mid.x*50)+':'+round(mid.y*50);
  if(blocks.has(key))return;
  const [e,f]=sides[1],line=f.clone().sub(e),w=post?.32:line.length()*.5;
  line.normalize();
  const s={x:mid.x,y:mid.y,z:z<(post?1500:0)?-1.55:0,a:line.x,b:line.y,w,post,
   id:stoneId+1+fence.length,ranges:[[-w,w]]};
  blocks.set(key,s);fence.push(s);
  for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++){
   const k=bin(s.x,s.y)+u+128*v;
   if(!lookup.has(k))lookup.set(k,[]);
   lookup.get(k).push(s)
  }
 }
 function init(){
  // Associate all details, including finials and feet, with their own
  // post or panel. Slots end before the first building address (61001).
  if(fence.length>=994)throw Error('围墙编号超出范围');
  for(const [g,refs] of faces){
   const p=g.attributes.position.array,slots=g.attributes.lot.array;
   for(const ref of refs){
    const post=ref<0,i=post?~ref:ref,x=(p[i]+p[i+3]+p[i+6])/3,y=(p[i+1]+p[i+4]+p[i+7])/3;
    let closest=Infinity,found;
    for(const s of lookup.get(bin(x,y))||[]){
     if(post!==s.post)continue;
     const u=x-s.x,v=y-s.y;
     const d=post?u*u+v*v:(v*s.a-u*s.b)**2+max(0,abs(u*s.a+v*s.b)-s.w)**2;
     if(d<closest){closest=d;found=s}
    }
    slots.fill(closest<1?found.id:65535,i/3,i/3+3)
   }
  }
  faces.clear();blocks.clear();
  if(original.length)partition(original,0,1);
  original.length=0;
  for(const a of boulder)for(const b of boulder){
   if(a===b||!a.box.intersectsBox(b.box))continue;
   let shared=0;
   for(const key of a.keys)if(b.keys.has(key)&&++shared===2){a.links.push(b);break}
  }
  for(const a of boulder)delete a.keys
 }
 function meshOf(xyz,rgb,name){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.computeVertexNormals();g.computeBoundingBox();
  const pivot=g.boundingBox.getCenter(new V());
  g.translate(-pivot.x,-pivot.y,-pivot.z);g.computeBoundingSphere();
  const mesh=new T.Mesh(g,material);
  mesh.name=name;mesh.position.copy(pivot);mesh.updateMatrixWorld();
  mesh.castShadow=mesh.receiveShadow=true;mesh.userData.fracture=true;return mesh
 }
 // Recursively bisect the photographed contour along oblique planes.
 // Each split creates matching stone cross sections on BOTH pieces. The
 // thin red lettering follows the cuts but never contributes a cap.
 function partition(polygons,depth,seed){
  const box=new T.Box3();
  for(const [points,,text] of polygons)if(!text)for(const p of points)box.expandByPoint(p);
  const span=box.getSize(new V()),mid=box.getCenter(new V());
  if(depth<6&&span.x*span.y*span.z>1.35){
   const axis=span.x>span.y&&span.x>span.z?'x':span.z>span.y?'z':'y';
   const n=new V(.36*cos(seed*53),.39*sin(seed*38),.42*cos(seed*13));
   n[axis]=1;n.normalize();
   // First separate front and back in the entrance's own coordinate
   // frame. A shallow chip on the inscription cannot remove its backing.
   if(!depth)n.set(bx,by,0);
   const plane=depth?n.dot(mid)+.082*span[axis]*sin(seed*11):567*bx-480*by+89.073;
   const halves=[[],[]],seam=[];
   for(const [points,col,text] of polygons){
    const sides=[[],[]];
    let a=points.at(-1),d=n.dot(a)-plane;
    for(const b of points){
     const e=n.dot(b)-plane;
     if((d>0)!==(e>0)){
      const p=a.clone().lerp(b,d/(d-e));sides[0].push(p);sides[1].push(p);
      if(!text)seam.push(p)
     }
     sides[+(e>0)].push(b);a=b;d=e
    }
    for(let i=0;i<2;i++)if(sides[i].length>=3)halves[i].push([sides[i],col,text])
   }
   if(seam.length>=6){
    const u=new V().crossVectors(n,abs(n.z)<.85?Z:Y).normalize(),v=new V().crossVectors(n,u);
    // Follow actual shared edges, including concave contours. Sorting
    // points around a centre would leave gaps on the low end of the rock.
    while(seam.length>=6){
     const loop=[seam.pop(),seam.pop()];
     while(loop[0].distanceToSquared(loop.at(-1))>1e-12){
      const at=seam.findIndex(p=>p.distanceToSquared(loop.at(-1))<1e-12);
      if(at<0)break;
      loop.push(seam[at^1]);seam.splice(at&~1,2)
     }
     if(loop.at(-1).distanceToSquared(loop[0])<1e-12)loop.pop();
     const path=loop.map(p=>new T.Vector2(p.dot(u),p.dot(v)));
     const t=.395+.04*sin(12*seed),col=[t*1.05,t,t*.91];col.interior=true;
     for(const [a,b,c] of T.ShapeUtils.triangulateShape(path,[])){
      halves[0].push([[loop[a],loop[b],loop[c]],col]);
      halves[1].push([[loop[c],loop[b],loop[a]],col])
     }
    }
    halves.forEach((half,i)=>partition(half,depth+1,seed*2+i));
    return
   }
  }
  const xyz=[],rgb=[],keys=new Set();
  for(const [points,col] of polygons){
   if(col.interior)for(let i=2;i<points.length;i++)breakFace(points[0],points[i-1],points[i],col,xyz,rgb,0);
   for(let i=2;i<points.length;i++)for(const p of [points[0],points[i-1],points[i]]){
    if(!col.interior){xyz.push(p.x,p.y,p.z);rgb.push(...col)}
    keys.add(round(p.x*500)+','+round(p.y*500)+','+round(p.z*500))
   }
  }
  const mesh=meshOf(xyz,rgb,'校训石 · 断石');mesh.material=strata;
  boulder.push({mesh,pivot:mesh.position.clone(),box,keys,links:[],loose:false})
 }
 function cutStone(pos,type,normal){
  if(abs(pos.x-647.6)>10||abs(pos.y+442)>10)return 0;
  // A direct hit sends cracks through neighbouring stone. A nearby miss
  // only chips the exposed surface and cannot cause a full-strength break.
  const power={ifv:5,rpg:8,tank:12,salvo:10,c4:16,missile:14,nuke:35,atom:35,piano:24,encore:10}[type]||5;
  const range=power>=30?5.9:.47+power*.076;
  let best=Infinity;
  const nearest=new V(),tri=new T.Triangle(),local=new V();
  for(const rock of boulder){
   rock.dist=Infinity;
   if(rock.loose)continue;
   const p=rock.mesh.geometry.attributes.position;
   local.subVectors(pos,rock.pivot);
   for(let i=0;i<p.count;i+=3){
    tri.setFromAttributeAndIndices(p,i,i+1,i+2);tri.closestPointToPoint(local,nearest);
    // A split through a glyph vertex can leave a zero-area triangle.
    // Ignore its undefined distance without poisoning the whole chunk.
    const d=nearest.distanceToSquared(local);
    if(d<rock.dist)rock.dist=d
   }
   best=min(best,rock.dist)
  }
  if(best>range*range)return 0;
  const direct=best<.22*.22;
  const amount=direct?power:Math.ceil(power*(1-Math.sqrt(best)/range));
  const hits=boulder.filter(b=>!b.loose&&(direct||b.dist<=range*range))
   .sort((a,b)=>a.dist-b.dist).slice(0,amount);
  for(const a of hits)a.loose=true;
  // Only detach a remaining island if it has lost its connection to the base.
  const anchored=new Set(boulder.filter(a=>!a.loose&&a.box.min.z<.43));
  for(const a of anchored)for(const b of a.links)if(!b.loose)anchored.add(b);
  // Crumble the last weak footing into persistent rubble. Do not require
  // the player to aim at a hidden shard below the terrain.
  if(anchored.size<boulder.length*.30||![...anchored].some(a=>a.box.max.z>.57))anchored.clear();
  fallen[stoneId*4]=.00001;dirtyCells(wreckMap,stoneId);
  for(const a of boulder){
   if(!a.loose&&!anchored.has(a)){a.loose=true;hits.push(a)}
   if(!a.loose&&!pieces.has(a.mesh)){scene.add(a.mesh);pieces.add(a.mesh)}
  }
  for(const a of hits){
   pieces.delete(a.mesh);scene.add(a.mesh);rigid.fragment(a.mesh,pos,normal)
  }
  rigid.burst(pos,normal,new T.Color(0xd4d0c5),type,.6);
  return hits.length
 }
 function clearRail(s){
  if(!s.mesh)return;
  pieces.delete(s.mesh);scene.remove(s.mesh);s.mesh.geometry.dispose();s.mesh=null
 }
 // Bent ends are genuine closed rectangular bars. Keep the bottom rails
 // attached to the sill and curl torn upper rails out of their old plane.
 function buildRail(s){
  clearRail(s);if(s.post||!s.ranges.length)return;
  const xyz=[],rgb=[];
  const at=(u,v,h)=>new V(s.x+u*s.a-v*s.b,s.y+u*s.b+v*s.a,s.z+h);
  const iron=[.04,.047,.057],brick=[.43,.092,.05],slab=[.61,.49,.35];
  function beam(start,end,w,h,col){
   const dir=end.clone().sub(start).normalize();
   const across=new V(-s.b,s.a,0),up=new V().crossVectors(dir,across).normalize();
   across.crossVectors(up,dir).multiplyScalar(w/2);up.multiplyScalar(h/2);
   const corners=[];
   for(const p of [start,end])for(const [i,j] of [[1,1],[-1,1],[-1,-1],[1,-1]])
    corners.push(p.clone().addScaledVector(across,i).addScaledVector(up,j));
   for(let i=0;i<6;i++){
    const j=(i+1)%4,[a,b,c,d]=i===4?[3,2,1,0]:i===5?[4,5,6,7]:[i,j,j+4,i+4];
    for(const k of [a,b,c,a,c,d]){
     const p=corners[k];xyz.push(p.x,p.y,p.z);rgb.push(...col)
    }
   }
  }
  for(const [start,end] of s.ranges){
   const left=start> -s.w+.01,right=end<s.w-.01;
   const a=start+(left?.34:0),b=end-(right?.34:0);
   beam(at(start,0,.212),at(end,0,.212),.39,.434,brick);
   beam(at(start,0,.44),at(end,0,.44),.445,.09,slab);
   for(const z of [.65,2.13]){
    beam(at(a,0,z),at(b,0,z),.092,.082,iron);
    for(const side of [-1,1]){
     if(side<0?!left:!right)continue;
     const u=side<0?a:b,top=z>1;
     const tip=at(u+side*(top?.76:.48),top?.29*side:-.11*side,z-(top?.39:.105));
     beam(at(u,0,z),tip,.081,.072,iron)
    }
   }
   const step=.239;
   for(let u=a+.08;u<=b;u+=step){
    const bend=(u<a+.41&&left?-1:u>b-.41&&right?1:0);
    const v=bend*(.35+.16*sin(u*41)),t=2.32-abs(v)*1.64;
    beam(at(u,0,.47),at(u,0,1.17),.061,.064,iron);
    beam(at(u,0,1.17),at(u+v,-v*.69,t),.061,.064,iron)
   }
  }
  s.mesh=meshOf(xyz,rgb,'围墙 · 弯折栏杆');scene.add(s.mesh);pieces.add(s.mesh)
 }
 function strike(pos,radius,type,normal){
  let count=cutStone(pos,type,normal);
  const r=max(1.08,radius*.51);
  for(const s of fence){
   if(!s.ranges.length||abs(s.x-pos.x)>r+7||abs(s.y-pos.y)>r+7)continue;
   const x=pos.x-s.x,y=pos.y-s.y,h=max(0,s.z-pos.z,pos.z-s.z-(s.post?2.89:2.34));
   const off=s.post?hypot(x,y):abs(y*s.a-x*s.b);
   if(off*off+h*h>=r*r)continue;
   const u=x*s.a+y*s.b,width=Math.sqrt(r*r-off*off-h*h);
   const keep=[];
   let cut=false;
   for(const [a,b] of s.ranges){
    if(!s.post&&(u-width>=b||u+width<=a)){keep.push([a,b]);continue}
    cut=true;
    if(!s.post&&u-width-a>.83)keep.push([a,u-width]);
    if(!s.post&&b-u-width>.83)keep.push([u+width,b])
   }
   if(!cut)continue;
   fallen[s.id*4]=.00001;dirtyCells(wreckMap,s.id);count++;s.ranges=keep;buildRail(s);
   const t=s.post?0:clamp(u,-s.w,s.w),origin=new V(s.x+t*s.a,s.y+t*s.b,s.z+1.19);
   if(!s.post)rigid.burst(origin,normal,new T.Color(0x393f44),'rail');
   rigid.burst(origin,normal,new T.Color(0xad533d),'brick')
  }
  return count
 }
 function solidAt(x,y,clearance=1.65){
  if(abs(x-647.6)<2.75&&abs(y+442)<4.15){
   // Ignore the old coarse raster and sample the upper/lower surfaces
   // of each surviving chunk, even if a piece overhangs the opening.
   const z=height(x,y);topDown.ray.origin.set(x,y,5);
   for(const a of boulder){
    if(a.loose||a.box.min.x>x||a.box.max.x<x||a.box.min.y>y||a.box.max.y<y)continue;
    const hits=[];a.mesh.raycast(topDown,hits);
    if(hits.some(h=>h.point.z>z+.25)&&hits.some(h=>h.point.z<z+clearance))return true
   }
   return false
  }
  const nearby=lookup.get(bin(x,y));
  if(!nearby)return;
  let inside;
  for(const s of nearby){
   const dx=x-s.x,dy=y-s.y,u=dx*s.a+dy*s.b,v=dy*s.a-dx*s.b;
   if(abs(v)>1.03||abs(u)>s.w+.62)continue;
   inside=false;
   if(abs(v)<(s.post?.41:.29)&&s.ranges.some(([a,b])=>u>=a-.06&&u<=b+.06))return true
  }
  return inside
 }
 function supported(x,y){
  // Keep the turf under the stone undisturbed until its base lets go.
  // Include the half-metre terrain sampling margin at the outer contour.
  if(abs(x-647.6)<2.75&&abs(y+442)<4.15){
   return boulder.some(a=>!a.loose&&x>a.box.min.x-.46&&x<a.box.max.x+.46&&
    y>a.box.min.y-.46&&y<a.box.max.y+.46)
  }
  return solidAt(x,y)===true
 }
 function intersect(ray,hits){
  for(const m of pieces)m.raycast(ray,hits)
 }
 function reset(){
  pieces.clear();
  for(const a of boulder){
   scene.remove(a.mesh);a.mesh.position.copy(a.pivot);a.mesh.quaternion.identity();a.mesh.updateMatrixWorld();a.loose=false
  }
  for(const s of fence){clearRail(s);s.ranges=[[-s.w,s.w]]}
 }
 return {register,init,strike,solidAt,supported,intersect,reset}
})();
