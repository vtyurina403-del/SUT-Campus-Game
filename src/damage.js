'use strict';
// 5 x 5 model cells. Slot 0 is permanent scenery, 65535 means "use the
// position on the surface". Whole trees keep their original trunk anchor.
const stride=240,cells=256*704,peaks=new Float32Array(cells),fallen=new Float32Array(cells*4);
const wreckMap=new T.DataTexture(fallen,256,704,T.RGBAFormat,T.FloatType);
// Both damage textures are RGBA32F, 256 texels wide. A shot normally
// changes just a few rows. Reset and growth require a full first upload.
function uploadAll(map){
 map.clearUpdateRanges();map.userData.whole=true;map.needsUpdate=true;
 map.onUpdate=()=>{map.userData.whole=false}
}
function dirtyCells(map,id,count=1){
 if(map.userData.whole)return;
 if(map.updateRanges.length>=192){uploadAll(map);return}
 while(count>0){
  const n=min(count,256-(id&255));
  map.addUpdateRange(4*id,4*n);id+=n;count-=n
 }
 map.needsUpdate=true
}
uploadAll(wreckMap);
function cellAt(x,y){
 const u=Math.floor(x/5),v=Math.floor(-y/5);
 if(u>=0&&u<240&&v>=0&&v<250)return 1+u+v*stride;
 return outskirts.contains(x,y)?65536+(u+40)+(v+40)*318:0
}
function isGone(id,z=0,clock=elapsed.value){
 const at=fallen[id*4];
 return !!id&&at>0&&at+.043*Math.floor(max(z,0)/3.8)<=clock
}
// The five spans have separate footprints. Shoreline and roadway geometry
// sharing the same five-metre lot get independent hit tests.
const bridges=[
 null,
 [256.92,259.52,3.1],[363.69,360.27,8],[792.77,799.32,8.5],[669.91,674.5,5],[80,152,10.3]
];
const bridgeSlot=b=>60000+b;
const bx=Math.cos(25.25*PI/180),by=Math.sin(25.25*PI/180);
function bridgeAt(x,y,reach=0){
 if(y> -626+reach&&y< -303){
  const t=(x-410.6)*bx+(y+553.74)*by,l=abs(-(x-410.6)*by+(y+553.74)*bx);
  if(hypot(max(0,80-t,t-152),max(0,l-10.3))<=reach)return 5
 }
 const q=-y+.0375*(x-80);
 if(q<751.8-reach||q>798.1+reach)return 0;
 for(let i=1;i<=4;i++){
  const [u,v,w]=bridges[i],a=i===4?751.8:753.45;
  const t=clamp(q,a,798.1),e=i===4?(t-a)/46.3:(t-747)/60.8;
  if(hypot(q-t,max(0,abs(x-mix(u,v,e))-w))<=reach)return i
 }
 return 0
}
function spanPoint(b,t){
 const [u,v]=bridges[b];
 if(b===5)return new V(410.6+bx*mix(u,v,t),-553.74+by*mix(u,v,t),1.75);
 const q=mix(b===4?751.8:753.45,798.1,t),x=mix(u,v,b===4?t:(q-747)/60.8);
 return new V(x,-q+.0375*(x-80),b===4?4.9:.55)
}
// The north approaches begin 45 cm before the water crossing. The arch
// also has a paved landing on the south bank. Both carry deck material
// but the landing rests directly on soil and must not open onto water.
function deckSurfaceAt(x,y,margin=0){
 const b=bridgeAt(x,y,margin);
 if(b)return b;
 const q=-y+.0375*(x-80);
 if(q>=753-margin&&q<753.45)return bridgeAt(x,y+q-753.46,margin);
 if(q>=798.1-margin&&q<=804.21+margin&&abs(x-674.5)<=5.51+margin)return 4;
 return 0
}
// The widest authored bridge bounding box is 77 x 56. A separate 96 x 64
// patch per deck can therefore use wrapped world coordinates without aliases.
// The quarter-metre cells also select the rail, truss and pier pixels above
// and below the same point, even on long triangles crossing the opening.
// R alone controls structural cuts. GBA address a shallow impact in the
// same texel, so overlapping shots never punch through or add draw calls.
const deckPixels=new Uint8Array(384*256*5*4);
const deckMap=new T.DataTexture(deckPixels,384,256*5);
uploadAll(deckMap);
const deckIndex=(b,u,v)=>4*(u%384+384*((v&255)+(b-1)*256));
const downBridge=(b,x,y)=>!!b&&deckPixels[deckIndex(b,Math.floor(x*4),Math.floor(-y*4))]===255;
const deckEdges=new Map(),deckCuts=new Map(),deckGaps=new Map();
const deckRoots=bridges.map(()=>new Set()),deckSupport=new Map();
const coreStone=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true,flatShading:true});
let damagedSpans=0,bridgeNoticeAt=0;
// Only the piano itself cuts the deck. Its two answering beats and the
// conventional heavy bomb use the cosmetic mask, even on repeated hits.
const deckMarkSize={ifv:1,rpg:2,tank:3,salvo:3,encore:3,nuke:5};
const deckCutRadius={c4:5.6,missile:4.6,piano:7,atom:18};
function markBridge(pos,type){
 const base=deckMarkSize[type],b=deckSurfaceAt(pos.x,pos.y);
 if(!base||!b||downBridge(b,pos.x,pos.y)||abs(pos.z-baseHeight(pos.x,pos.y))>.66)return false;
 // Store centre offsets at 1/32 m resolution. The shader reconstructs
 // them relative to each cell to keep even small IFV hits sharp on slopes.
 const x=round(pos.x*32),y=round(-pos.y*32),u0=Math.floor(x/8),v0=Math.floor(y/8);
 const center=deckIndex(b,u0,v0);
 // A burst at the same point widens the rim once, without endless growth.
 const repeat=hypot(x-u0*8-4-deckPixels[center+1]+128,y-v0*8-4-deckPixels[center+2]+128)<6;
 const size=min(6,base+(repeat?1:0)),reach=18*size+6;
 const left=Math.floor((x-reach)/8),right=Math.floor((x+reach)/8);
 let fresh=false;
 for(let v=Math.floor((y-reach)/8);v<=Math.floor((y+reach)/8);v++){
  let dirty=false;
  for(let u=left;u<=right;u++){
   const dx=x-u*8-4,dy=y-v*8-4,d=dx*dx+dy*dy;
   if(d>reach*reach)continue;
   const i=deckIndex(b,u,v),old=deckPixels[i+3]&7;
   if(deckPixels[i])continue;
   // Retain the stronger part of either hit where two rims intersect.
   if(old){
    const r=(deckPixels[i+1]-128)**2+(deckPixels[i+2]-128)**2;
    const diff=r*size*size-d*old*old;
    if(diff<0||diff===0&&size<=old)continue
   }
   const px=(u+.5)/4,py=-(v+.5)/4;
   if(deckSurfaceAt(px,py,.2)!==b)continue;
   const z=clamp(round(baseHeight(px,py)*4)+4,0,31);
   deckPixels[i+1]=128+dx;deckPixels[i+2]=128+dy;deckPixels[i+3]=(z<<3)|size;
   dirty=fresh=true
  }
  if(!dirty||deckMap.userData.whole)continue;
  if(deckMap.updateRanges.length>=192){uploadAll(deckMap);continue}
  // A wrapped patch may cross the right edge of the texture.
  const n=min(384-left%384,right-left+1);
  deckMap.addUpdateRange(deckIndex(b,left,v),4*n);
  if(left+n<=right)deckMap.addUpdateRange(deckIndex(b,left+n,v),4*(right-left+1-n));
  deckMap.needsUpdate=true
 }
 if(fresh)debris.chipBridge(pos,size);
 return true
}
// A surviving stretch can stand on either bank or on its own piers. Derive
// pier footprints from the authored mesh. Only build a graph for a deck
// that has actually been cut. Detached slivers become rubble on that cut.
function deckGraph(b){
 const a=spanPoint(b,0),z=spanPoint(b,1),w=bridges[b][2]+2;
 const x0=Math.floor((min(a.x,z.x)-w)*4),y0=Math.floor((-max(a.y,z.y)-w)*4);
 const cols=Math.ceil((max(a.x,z.x)+w)*4)-x0,rows=Math.ceil((-min(a.y,z.y)+w)*4)-y0;
 const n=cols*rows,flags=new Uint8Array(n),indices=new Uint32Array(n);
 const cells=[],anchors=[],todo=new Uint32Array(n),seen=new Uint8Array(n);
 const dx=z.x-a.x,dy=z.y-a.y,len=hypot(dx,dy);
 for(let v=1;v<rows-1;v++)for(let u=1;u<cols-1;u++){
  const x=(u+x0+.5)/4,y=-(v+y0+.5)/4;
  if(bridgeAt(x,y,.15)!==b)continue;
  const k=u+v*cols,i=deckIndex(b,u+x0,v+y0);
  const along=((x-a.x)*dx+(y-a.y)*dy)/len;
  if(along<.48||along>len-.48||deckRoots[b].has(i))anchors.push(k);
  cells.push(k);indices[k]=i;flags[k]=1
 }
 const dirs=[-1,1,-cols,cols];
 return fresh=>{
  seen.fill(0);
  let head=0,tail=0;
  function visit(k){
   if(seen[k]||!flags[k]||deckPixels[indices[k]])return;
   seen[k]=1;todo[tail++]=k
  }
  for(const k of anchors)visit(k);
  while(head<tail){
   const k=todo[head++];
   for(const offset of dirs)visit(k+offset)
  }
  for(const k of cells){
   if(seen[k]||deckPixels[indices[k]])continue;
   const u=x0+k%cols,v=y0+Math.floor(k/cols);
   deckPixels[indices[k]]=255;
   fresh.push([u,v,heights[ix((u+.5)/4,-(v+.5)/4)]*.01])
  }
 }
}
function forgetEdge(m){
 scene.remove(m);m.geometry.dispose()
}
function clearBridges(){
 for(const m of deckEdges.values())forgetEdge(m);
 deckEdges.clear();deckCuts.clear();deckGaps.clear();damagedSpans=0;
 deckPixels.fill(0);uploadAll(deckMap);bridgeNoticeAt=0
}
// Bake only after a change. Both map views reuse the same transparent cutout.
function drawDeckDamage(ctx,x,y,scale){
 for(const {canvas,u,v} of deckGaps.values()){
  ctx.drawImage(canvas,(u*.25-x)*scale,(v*.25+y)*scale,96*scale,64*scale)
 }
}
// Close only the exposed cross-section, with concrete of the original slab
// thickness. Rebuild after overlaps so old rims cannot survive inside a hole.
function rebuildEdge(b,cuts){
 let gap=deckGaps.get(b);
 if(!gap){
  const p=spanPoint(b,.5),canvas=document.createElement('canvas');
  canvas.width=384;canvas.height=256;
  gap={canvas,u:round(p.x*4)-192,v:round(-p.y*4)-128};
  deckGaps.set(b,gap)
 }
 const map=gap.canvas.getContext('2d');
 map.fillStyle='#0c4051';
 for(const [u,v] of cuts)map.fillRect(u-gap.u,v-gap.v,1,1);
 map.fillStyle='#ffe18a';
 const old=deckEdges.get(b);
 if(old){forgetEdge(old);deckEdges.delete(b)}
 const vertices=[],colors=[];
 function edge(u,v,s,t,z){
  map.fillRect(u-gap.u-1,v-gap.v-1,2+s,2+t);
  const x=u/4,y=-v/4,dx=s/4,dy=-t/4;
  const depth=b===5?.59:b===4?1.04:.92;
  const a=heights[ix(x,y)]*.01,h=abs(a-z)<.38?a:z;
  const d=heights[ix(x+dx,y+dy)]*.01,k=abs(d-z)<.38?d:z;
  const shade=.17+.08*abs(sin(u*37+v*11));
  const l=[x,y,h+.014],m=[x+dx,y+dy,k+.014],n=[x,y,h-depth],o=[x+dx,y+dy,k-depth];
  vertices.push(...l,...m,...o,...l,...o,...n);
  for(const f of [1,.79,.68,1,.68,.51])colors.push(shade*f,shade*.91*f,shade*.81*f)
 }
 for(const [u,v,z] of cuts){
  const intact=(i,j)=>!deckPixels[deckIndex(b,i,j)]&&bridgeAt((i+.5)/4,-(j+.5)/4)===b;
  if(intact(u-1,v))edge(u,v,0,1,z);
  if(intact(u+1,v))edge(u+1,v,0,1,z);
  if(intact(u,v-1))edge(u,v,1,0,z);
  if(intact(u,v+1))edge(u,v+1,1,0,z)
 }
 if(!vertices.length)return;
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 g.setAttribute('lot',new T.Uint16BufferAttribute(new Uint16Array(vertices.length/3).fill(bridgeSlot(b)),1));
 g.computeVertexNormals();g.computeBoundingSphere();
 const m=new T.Mesh(g,coreStone);m.name='Exposed bridge deck';m.userData.deckEdge=true;
 m.castShadow=m.receiveShadow=true;deckEdges.set(b,m);scene.add(m)
}
function breakBridges(pos,radius,type){
 const r=deckCutRadius[type];
 if(!r)return 0;
 const b=bridgeAt(pos.x,pos.y,r+.5);
 if(!b)return 0;
 const fresh=[],cuts=deckCuts.get(b)||[];
 const left=Math.floor((pos.x-r-1)*4),top=Math.floor((-pos.y-r-1)*4);
 const width=Math.ceil(8*(r+1))+1;
 for(let v=top;v<top+width;v++)for(let u=left;u<left+width;u++){
  const i=deckIndex(b,u,v);
  if(deckPixels[i])continue;
  const x=(u+.5)/4,y=-(v+.5)/4;
  const d=hypot(x-pos.x,y-pos.y);
  if(d>r+.24*sin(x*3.8+y*2.6)+.15*cos(y*6.1-x*2.7))continue;
  if(bridgeAt(x,y,b===5?1.95:.54)!==b)continue;
  const z=heights[ix(x,y)]*.01;
  if(abs(pos.z-z)>radius+1.8)continue;
  deckPixels[i]=255;fresh.push([u,v,z])
 }
 if(!fresh.length)return 0;
 if(!deckSupport.has(b))deckSupport.set(b,deckGraph(b));
 deckSupport.get(b)(fresh);
 // Include disconnected sections even when they extend past the blast.
 let u0=Infinity,v0=Infinity,u1=-Infinity,v1=-Infinity;
 for(const p of fresh){
  const i=deckIndex(b,p[0],p[1]);
  deckPixels[i+1]=deckPixels[i+2]=deckPixels[i+3]=0;
  u0=min(u0,p[0]);v0=min(v0,p[1]);u1=max(u1,p[0]+1);v1=max(v1,p[1]+1);
  cuts.push(p)
 }
 rigid.invalidateGround((u0+u1)/8,-(v0+v1)/8,(u1-u0)/8,(v1-v0)/8);
 deckCuts.set(b,cuts);damagedSpans=deckCuts.size;uploadAll(deckMap);
 rebuildEdge(b,cuts);debris.span(b,fresh);
 return 1
}
function solidAt(x,y,clearance=1.65,feet){
 if(signs.blocks(x,y))return true;
 if(!outskirts.contains(x,y,1))return true;
 if(shelter.blocks(x,y,feet,feet===undefined?clearance:shelter.head))return true;
 const obstacle=props.solidAt(x,y,clearance);
 if(obstacle!==undefined&&outskirts.kind(x,y)!==2)return obstacle;
 if(plinthRemoved(x,y))return false;
 const id=cellAt(x,y);
 if(fallen[id*4+2]||fallen[id*4+3]){
  const kind=outskirts.kind(x,y);
  if(kind===1||kind===4){
   // Compare the whole moving body to the opening at the current terrain
   // height. The pre-crater ground plane can sit above the driver's head.
   const floor=height(x,y),base=baseHeight(x,y);
   const low=max(floor+.37,base+.12),high=floor+clearance;
   if(high<low||cores.removed(x,y,low)&&cores.removed(x,y,(low+high)*.5)&&cores.removed(x,y,high))return false
  }
 }
 if(outskirts.outside(x,y))return outskirts.solid(x,y);
 const j=ix(x,y),flag=flags[j];
 if(flag===2)return true;
 if(flag===1&&shelter.oldPosts.has(j))return false;
 if(!damagedSpans&&flag!==1)return false;
 const b=bridgeAt(x,y);
 if(b)return downBridge(b,x,y)||flag===1;
 return flag===1&&!isGone(cellAt(x,y))
}
const plazaDrop={value:0},poleDrop={value:0},poleTile=cellAt(688.09,-340.97);
let treeAnchors,treeIndex=0;
const wallArea=new Float32Array(cells),wallAngle=new Float32Array(cells),
      wallX=new Float32Array(cells),wallY=new Float32Array(cells),
      wallColor=new Uint32Array(cells),plantTop=new Float32Array(cells),
      buildingTop=new Float32Array(cells),protectedLots=new Uint8Array(cells);
// Authored triangles carry their own structure ID. A shared ground cell
// can therefore lose its attached corridor without deleting the next facade.
const siteSlot=index=>61000+index;
function faceSite(hit){
 const code=hit?.object?.geometry?.attributes?.lot?.getX(hit.face?.a);
 return code>61000&&code<65535?cores.sites.get(code-61000):null
}
function assignCells(geo,type,owners,offset){
 const p=geo.attributes.position.array,arr=new Uint16Array(p.length/3);
 const normal=new Int8Array(p.length),color=geo.attributes.color.array,tag=geo.attributes.kind.array;
 for(let i=0,j=0;i<p.length;i+=9,j+=3){
  const ax=p[i+3]-p[i],ay=p[i+4]-p[i+1],az=p[i+5]-p[i+2];
  const bx=p[i+6]-p[i],by=p[i+7]-p[i+1],bz=p[i+8]-p[i+2];
  const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;
  const area=Math.sqrt(nx*nx+ny*ny+nz*nz),f=127/(area||1);
  for(let k=i;k<i+9;k+=3){normal[k]=round(nx*f);normal[k+1]=round(ny*f);normal[k+2]=round(nz*f)}

  const x=(p[i]+p[i+3]+p[i+6])/3,y=(p[i+1]+p[i+4]+p[i+7])/3;
  const id=type===1?treeAnchors[treeIndex++]:cellAt(x,y);
  const code=tag[j],kind=code&63,layer=code>>6;
  tag[j]=tag[j+1]=tag[j+2]=layer===2?0:kind;
  if(!type&&code>=111&&code<=114){
   props.register(geo,arr,i,code);
   tag[j]=tag[j+1]=tag[j+2]=code===112?10:0;
   continue
  }
  if(code===45){protectedLots[id]=1;continue}
  if(layer===2){
   arr[j]=arr[j+1]=arr[j+2]=bridgeSlot(kind);
   for(let q=i;q<i+9;q+=3)if(p[q+2]<(kind===5?-1:-3.4))
    deckRoots[kind].add(deckIndex(kind,Math.floor(p[q]*4),Math.floor(-p[q+1]*4)));
   continue
  }
  const owner=type===0?owners[offset+j/3]:0;
  if(!id||layer===3&&!owner)continue;
  const h=max(p[i+2],p[i+5],p[i+8]);
  if(!owner&&!layer&&type===0&&(kind===2||h<=baseHeight(x,y)+.5))continue;
  if(owner&&area>1.02&&h>.55)debris.remember(owner,geo,i);
  arr[j]=arr[j+1]=arr[j+2]=type===1?id:owner?siteSlot(owner):65535;
  peaks[id]=max(peaks[id],.15,h);
  if(type===1||type===2){plantTop[id]=max(plantTop[id],h);continue}
  buildingTop[id]=max(buildingTop[id],h);
  // Remember the pose and colour of the largest upright face at each address.
  if(type===0&&abs(nz*f)<40&&area>wallArea[id]){
   wallArea[id]=area;wallAngle[id]=atan2(nx,-ny);wallX[id]=x;wallY[id]=y;
   wallColor[id]=(color[i]<<16)|(color[i+1]<<8)|color[i+2]
  }
  // A single roof triangle can span several cells. Include its corners and
  // edge midpoints, even if its centroid lies outside the broken area.
  if(type===0&&h>2&&(abs(ax)+abs(ay)>5||abs(bx)+abs(by)>5)){
   for(let q=i;q<i+9;q+=3){
    const neighbor=q===i+6?i:q+3;
    for(let r=0;r<2;r++){
     const k=r?neighbor:q;
     const lot=cellAt((p[q]+p[k])*.5,(p[q+1]+p[k+1])*.5);
     if(!lot)continue;
     const z=(p[q+2]+p[k+2])*.5;
     peaks[lot]=max(peaks[lot],z);buildingTop[lot]=max(buildingTop[lot],z)
    }
   }
  }
 }
 geo.setAttribute('normal',new T.BufferAttribute(normal,3,true));
 geo.setAttribute('lot',new T.BufferAttribute(arr,1))
}
function applyDamage(shader){
 shader.uniforms.deckMap={value:deckMap};
 cores.bind(shader);shader.uniforms.breaks={value:wreckMap};
 shader.uniforms.simClock=elapsed;shader.uniforms.poleDrop=poleDrop;shader.uniforms.plazaDrop=plazaDrop;
 // True per-fragment cuts, including the shadow pass. Long triangles are
 // never stretched apart. Trees use a single id for root, trunk and crown.
 shader.vertexShader='uniform float poleDrop,plazaDrop; attribute float lot; attribute float kind; varying vec4 breakCoord;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
 #include <begin_vertex>
 if(kind==45.)transformed.z-=position.x>680.?poleDrop:plazaDrop;
 breakCoord=vec4(position,lot);`);
 shader.fragmentShader='varying vec4 breakCoord; uniform highp sampler2D breaks,deckMap; uniform float simClock;\n'+cores.shader+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
 #include <clipping_planes_fragment>
 vec4 deckHit=vec4(0.);
 if(breakCoord.w>.5){
   bool panel=breakCoord.w>61000.5;
   if(breakCoord.w>60000.5&&breakCoord.w<60005.5){
    int bridge=int(breakCoord.w+.5)-60001;
    ivec2 uv=ivec2(floor(breakCoord.xy*vec2(4.,-4.)))%ivec2(384,256);
    deckHit=texelFetch(deckMap,uv+ivec2(0,bridge*256),0);
    if(deckHit.r>.5)discard;
   }
   ivec2 xy=ivec2(floor(breakCoord.xy*vec2(.2,-.2)));
   bool localMap=xy.x>=0&&xy.x<240&&xy.y>=0&&xy.y<250;
   int id=panel?(localMap?1+xy.x+240*xy.y:65536+(xy.x+40)+318*(xy.y+40)):int(breakCoord.w+.5);
   if(!panel||(xy.x>=-40&&xy.x<278&&xy.y>=-40&&xy.y<292)){
    vec4 state=texelFetch(breaks,ivec2(id%256,id/256),0);
    if(panel){
     if(breakCoord.w<65534.5){
      int slot=int(breakCoord.w+.5);
      vec4 building=texelFetch(breaks,ivec2(slot%256,slot/256),0);
      // Lots in this building can have small, individual crumble delays.
      state.r=building.r>0.?max(building.r,state.r):0.;
     }
     if(lost(breakCoord.xyz,state,simClock,breakCoord.w)||hollow(breakCoord.xyz,state,-1.))discard;
    }else if(state.r>0.&&simClock>=state.r)discard;
   }
 }`).replace('#include <color_fragment>',`
 #include <color_fragment>
 // The bridge mesh itself carries the scorch, chipped facets and hairline
 // cracks. Deck height in the upper five bits keeps the piers clean.
 if(deckHit.a>0.){
   float code=floor(deckHit.a*255.+.5);
   if(abs(breakCoord.z-(floor(code/8.)*.25-1.))<.32){
    vec2 point=breakCoord.xy*vec2(1.,-1.);
    vec2 centre=(floor(point*4.)+.5)*.25+(floor(deckHit.gb*255.+.5)-128.)/32.;
    vec2 local=(point-centre)/(.56*mod(code,8.));
    float radius=length(local);
    float seed=fract(dot(centre,vec2(.286,.594)));
    float angle=atan(local.y,local.x+.0001);
    float section=angle*2.864789+seed*18.;
    float chip=fract(floor(section)*.618+seed);
    float edge=radius+.026*sin(5.*angle+seed*17.)+.025*sin(11.*angle)+chip*.06;
    vec3 grain=fract(floor(point.xyx*17.)*vec3(.1031,.103,.0973));
    grain+=dot(grain,grain.yzx+33.33);
    float fleck=fract((grain.x+grain.y)*grain.z);
    float ash=1.-smoothstep(.59,.84,edge+fleck*.04);
    float vein=abs(fract(section/3.+.14*sin(23.*radius+seed*11.))-.5);
    float crack=(1.-smoothstep(.003,.022,vein))*(1.-smoothstep(.7,1.,edge));
    vec3 rubble=vec3(.026,.021,.019)*(1.+.76*fleck);
    float light=max(0.,dot(local,vec2(-.65,-.76)));
    vec3 bevel=vec3(.26,.226,.196)*(.16+light*2.1+chip*.41);
    vec3 pit=mix(rubble,bevel,smoothstep(.26,.33,edge)*(1.-smoothstep(.51,.54,edge)));
    pit=mix(pit,vec3(.32,.28,.24)*chip,1.-smoothstep(.014,.052,abs(edge-.59)));
    pit*=.65+.58*fleck+.19*chip;
    diffuseColor.rgb=mix(diffuseColor.rgb,pit,max(ash,crack));
   }
 }`)
}
let writeAt=0,totalBroken=0;
const debris=(()=>{
 const q=new T.Object3D(),tint=new T.Color(),random=Math.random,rand=()=>random()*2-1;
 // Keep the authored panels as triangle references. No second copy of
 // vertices or geometry. Material and orientation follow the actual facade.
 const panels=new Map();
 function remember(owner,geo,i){
  let set=panels.get(owner);
  if(!set){set=new Map();panels.set(owner,set)}
  let offsets=set.get(geo);
  if(!offsets){offsets=[];set.set(geo,offsets)}
  offsets.push(i)
 }
 // Immutable page allocation. Settled pieces keep their transform indefinitely.
 const limit=512,pages=[],zones=new Map(),active=[],dust=[];
 let stone,rockMat,plane,contactMat;
 const dt=1/90;
 let left=0,cloud,steps=0;
 const mounds=new Map();
 // Low-poly chipped masonry: two intact painted faces, darker unpainted
 // sides, seven different edge lengths and an uneven fracture across a corner.
 function stoneShape(outline){
  const xyz=[],colors=[],n=outline.length;
  const top=outline.map(([x,y],i)=>[x,y,i===n-2?.27:.5]);
  const bottom=outline.map(([x,y],i)=>[x*.82-.052,y*.87+.025,i===0?-.18:-.5]);
  function tri(a,b,c,v){xyz.push(...a,...b,...c);for(let j=0;j<3;j++)colors.push(v,v,v)}
  for(let i=0;i<n;i++){
   const j=(i+1)%n;
   tri([0,0,.5],top[i],top[j],1);tri([0,0,-.5],bottom[j],bottom[i],.81);
   tri(top[i],bottom[i],top[j],.72);tri(top[j],bottom[i],bottom[j],.65)
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
  return g
 }
 function batch(geometry,material,count){
  const mesh=new T.InstancedMesh(geometry,material,count);
  mesh.count=0;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled=false;scene.add(mesh);return mesh
 }
 function init(){
  stone=[
   stoneShape([[-.5,-.3],[-.32,-.5],[.39,-.46],[.5,-.36],[.47,.29],[.22,.49],[-.47,.45]]),
   stoneShape([[-.5,-.48],[.26,-.36],[.5,.1],[-.22,.5],[-.45,.12]]),
   stoneShape([[-.5,-.3],[-.35,-.5],[.45,.01],[.5,.15],[.09,.32],[-.44,.5]]),
   stoneShape([[-.5,-.48],[.5,-.35],[.26,.18],[-.31,.5],[-.48,.36]]),
   stoneShape([[-.5,-.47],[-.455,-.5],[.46,-.5],[.48,-.453],[.034,.44],[-.022,.5]])
  ];rockMat=new T.MeshLambertMaterial({vertexColors:true,flatShading:true});
  plane=new T.PlaneGeometry();
  cloud=batch(new T.IcosahedronGeometry(1,0),new T.MeshLambertMaterial({color:0xd8bea3,transparent:true,opacity:.22,depthWrite:false}),coarse?65:156);
  contactMat=new T.ShaderMaterial({
   transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3,
   vertexShader:'varying vec2 v;void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
   fragmentShader:'varying vec2 v;void main(){gl_FragColor=vec4(.082,.051,.04,.39*(1.-smoothstep(.11,.48,length(v))));}'
  });
 }
 function allocate(x,y,shape){
  const u=Math.floor(x/66),v=Math.floor(y/66),key=u+v*256+65536*shape;
  let page=zones.get(key);
  if(!page||page.slots.length===limit){
   const rock=batch(stone[shape],rockMat,limit),shade=batch(plane,contactMat,limit);
   rock.receiveShadow=true;rock.castShadow=!coarse;shade.renderOrder=-1;
   page={rock,shade,x:66*u+33,y:66*v+33,slots:[]};
   // One conservative bound per page, expanded for pieces tossed outside
   // their original sector. Avoid scanning settled instances every frame.
   rock.boundingSphere=shade.boundingSphere=new T.Sphere(new V(page.x,page.y,12),68);
   rock.frustumCulled=shade.frustumCulled=true;
   pages.push(page);zones.set(key,page);
  }
  return page
 }
 function view(focus,air){
  for(const page of pages){
   const d=(focus.x-page.x)**2+(focus.y-page.y)**2;
   page.rock.visible=air||d<540*540;
   page.rock.castShadow=!air&&!coarse&&d<140*140;
   page.shade.visible=air||d<250*250
  }
 }
 function chipBridge(pos,size){
  // Small chips use the existing rubble pool, including its support check
  // for pieces that later lose the bridge beneath them.
  for(let i=0;i<size+2;i++){
   const a=random()*PI*2,v=(.32+size*1.22)*(.72+random()*.55),w=(.066+.043*size)*(.7+random()*.7);
   spawn(pos.x,pos.y,pos.z+.06,w,w*.8,w*.52,rand()*.4,a,i%2?0x8b827a:0x534d49,
    0,cos(a)*v,sin(a)*v,1+random()*1.8,.7)
  }
 }
 function span(b,fresh){
  const p=spanPoint(b,0),e=spanPoint(b,1),a=atan2(e.y-p.y,e.x-p.x);
  // When the deck falls, wake any older wreckage resting on it.
  for(const {slots,shade} of pages)for(const piece of slots){
   if(!piece.settled||bridgeAt(piece.x,piece.y,.6)!==b||!downBridge(b,piece.x,piece.y)||piece.z<-.6)continue;
   removeFromPile(piece);
   piece.grounded=piece.settled=false;piece.touches=0;piece.age=-.19;
   active.push(piece);
   q.scale.setScalar(0);q.updateMatrix();shade.setMatrixAt(piece.index,q.matrix);shade.instanceMatrix.needsUpdate=true
  }
  // Distribute rubble over only the newly opened surface, at deck height.
  const count=Math.ceil(fresh.length/43);
  for(let i=0;i<count;i++){
   const [u,v,z]=fresh[Math.floor((i+random())*fresh.length/count)];
   const x=(u+.5)/4,y=-(v+.5)/4,size=.49+random()*.54;
   if(bridgeAt(x,y)!==b)continue;
   spawn(x,y,z,(b===5?1.43:1.18)*size,1.2*size,.28+.24*random(),rand()*.17,a+rand()*.18,
    b===2||b===3?0x626970:0xb3ada2,.11*random(),rand()*3.55,rand()*3.55,1.2+rand()*2.8,2.3)
  }
 }
 function removeFromPile(b){
  if(b.pile===undefined)return;
  const z=mounds.get(b.pile)-b.deposit;
  if(z>.001)mounds.set(b.pile,z);else mounds.delete(b.pile);
  b.pile=undefined
 }
 function spawn(x,y,z,w,d,h,rx,rz,col,delay,vx,vy,vz,weight,wood=false,face=null){
  const page=allocate(x,y,face?4:wood||w<.7?0:Math.floor(random()*4)),index=page.slots.length,rubble=page.rock,stain=page.shade;
  writeAt++;
  // Angular velocity and settling angle are per fragment, not per vertex.
  const b={index,page,x,y,z,w,d,h,rx,ry:face?face.ry:rand()*.075,skew:face?.skew||0,rz,vx,vy,vz,weight,
   wx:rand()*(1.2+2.4/weight),wy:rand()*(.6+1.4/weight),wz:rand()*2/weight,
   age:-delay,touches:0,grounded:false,wood,tipX:rand(),tipY:rand()};
  page.slots.push(b);active.push(b);
  if(typeof col==='number')tint.setHex(col);else tint.setRGB(col.r,col.g,col.b);
  tint.multiplyScalar(.89+.16*random());
  rubble.setColorAt(index,tint);
  q.scale.setScalar(0);q.updateMatrix();
  rubble.setMatrixAt(index,q.matrix);
  stain.setMatrixAt(index,q.matrix);stain.instanceMatrix.needsUpdate=true;
  rubble.count=index+1;rubble.instanceColor.needsUpdate=true
 }
 function fracture(site,section){
  const set=panels.get(site.index);if(!set)return;
  // Split surviving triangles along their longest edge. Work on the original
  // mesh in world space, preserving the pitch, skew and colour of each piece.
  // Keep a bounded area-weighted selection on large buildings.
  const budget=section?(coarse?65:135):(coarse?240:560),faces=[];
  let total=0;
  const ab=new V(),ac=new V(),n=new V(),v=new V(),basis=new T.Matrix4(),angles=new T.Euler();
  function chip(a,b,c,col,glass,depth){
   // Reject triangles outside a detached wing before recursive subdivision.
   if(section&&(max(a.z,b.z,c.z)<section.z0||
    max(a.x,b.x,c.x)<section.x0||min(a.x,b.x,c.x)>section.x1||
    max(a.y,b.y,c.y)<section.y0||min(a.y,b.y,c.y)>section.y1))return;
   const e=a.distanceToSquared(b),f=b.distanceToSquared(c),g=c.distanceToSquared(a);
   if(f>e&&f>g)[a,b,c]=[b,c,a];else if(g>e)[a,b,c]=[c,a,b];
   const w=Math.sqrt(max(e,f,g));
   if(w>(glass?2.12:2.78)&&depth<14){
    // Slightly off-centre to avoid a regular grid along the fracture.
    const m=a.clone().lerp(b,.38+random()*.24);
    chip(a,m,c,col,glass,depth+1);chip(m,b,c,col,glass,depth+1);return
   }
   if(w<.27||w>3.25)return;
   ab.subVectors(b,a).multiplyScalar(1/w);ac.subVectors(c,a);
   n.crossVectors(ab,ac);
   const d=n.length();
   if(d<.18||random()>w*d*1.45)return;
   const x=(a.x+b.x+c.x)/3,y=(a.y+b.y+c.y)/3,z=(a.z+b.z+c.z)/3;
   const floor=section?.floor(x,y);
   if(section&&(floor===undefined||z<floor)||z<baseHeight(x,y)+.44||cores.removed(x,y,z))return;
   // A corner on the far side of an existing hole should not grow back.
   if([a,b,c].some(p=>cores.removed(.78*p.x+.22*x,.78*p.y+.22*y,.78*p.z+.22*z)))return;
   const k=total++<budget?faces.length:Math.floor(random()*total);
   if(k>=budget)return;
   n.multiplyScalar(1/d);v.crossVectors(n,ab);basis.makeBasis(ab,v,n);
   angles.setFromRotationMatrix(basis,'ZXY');
   const h=glass?.052:min(.31,.12+.15*d),skew=ab.dot(ac)-w*.5;
   const start=fallen[4*cellAt(x,y)]||now;
   faces[k]={x:(a.x+b.x+2*c.x)*.25-n.x*h*.48,y:(a.y+b.y+2*c.y)*.25-n.y*h*.48,
    z:(a.z+b.z+2*c.z)*.25-n.z*h*.48,w,d,h,skew,rx:angles.x,ry:angles.y,rz:angles.z,
    col,glass,delay:section ? .055+.019*(z-floor) : max(0,start-now+.019*z+.037),nx:n.x,ny:n.y}
  }
  for(const [geo,offsets] of set){
   const p=geo.attributes.position.array,col=geo.attributes.color.array;
   for(const i of offsets){
    const paint={r:col[i]/255,g:col[i+1]/255,b:col[i+2]/255};
    chip(new V().fromArray(p,i),new V().fromArray(p,i+3),new V().fromArray(p,i+6),paint,col[i+2]>1.65*col[i],0)
   }
  }
  site.fragments=(site.fragments||0)+faces.length;
  for(const face of faces){
   const {x,y,z,w,d,h,rx,rz,col,glass,delay,nx,ny}=face;
   const kick=(.42+random()*1.82)*(random()<.36?-1:1);
   spawn(x,y,z,w,d,h,rx,rz,col,delay,rand()*.75+nx*kick,rand()*.75+ny*kick,-.2-random()*1.4,glass?.65:1.45,false,face)
  }
 }
 function release(id,x,y,delay,vx,vy,big,base=height(x,y),h=buildingTop[id]-base){
  const wall=wallArea[id]>1;
  if(fallen[id*4]&&plantTop[id]>base+.35){
   const ph=plantTop[id]-base;
   for(let i=0;i<(big?1:3);i++){
    const twig=i===0;
    spawn(x+rand(),y+rand(),base+ph*(twig?.32:.72),twig?.4:1.2,twig?min(3.2,ph*.52):.92,twig?.36:.68,
     twig?1.42:rand(),random()*PI,twig?0x67513e:0x4d7136,delay,vx+rand()*2,vy+rand()*2,1+random()*2,.81,true)
   }
  }
  if(h<=.14)return;
  const a=wall?wallAngle[id]:random()*PI;
  const wx=wall?wallX[id]:x,wy=wall?wallY[id]:y;
  const sides=wall?clamp(Math.ceil(h/3.8),1,big?5:8):h>5?(big?1:2):1;
  const shade=wallColor[id],surface=shade?{r:(shade>>16)/255,g:((shade>>8)&255)/255,b:(shade&255)/255}:0xb59274;
  const tall=wall&&h>4;
  for(let i=0;i<sides;i++){
   const roof=!wall,level=roof?h-i*.64:h*(i+.5)/sides;
   const z=base+level,t=delay+(big?.019*max(0,z)+random()*.14:.043*Math.floor(max(0,z)/3.8));
   const span=h>5?.45+.85*random():.29+.55*random();
   const vertical=tall?min(h/sides*.95,.45+random()*.73):span*.67;
   const thick=(h>5?.22:.12)+random()*.125;
   spawn(wx+rand()*.28,wy+rand()*.28,z,span,vertical,thick,tall?PI*.5:rand()*.12,a,
    roof?0x9d8b77:surface,t,vx*.56+rand()*1.9,vy*.56+rand()*1.9,rand()*1.7,1.8);
   if(!big&&h>5){
    // Pieces of lintel and dark glass accompany the much heavier wall panels.
    const glass=i%2;
    spawn(wx+rand()*1.7,wy+rand()*1.7,z+.48, .44+random()*.42,glass?.5:.3,glass?.15:.42,
     .75+rand()*.55,a,glass?0x39566b:0xcebc9f,t+.035,vx+rand()*4.5,vy+rand()*4.5,random()*4,.84)
   }
  }
  const chips=big?3:h>4?6:2;
  for(let i=0;i<chips;i++){
   const size=.14+random()*.34;
   const z=base+h*(.22+random()*.73);
   spawn(wx+rand()*2,wy+rand()*2,z,size,size*(.37+random()*.5),size*(.27+random()*.26),
    rand(),a+rand()*1.75,i%3?surface:0xe2cfb6,delay+.043*Math.floor(max(z,0)/3.8),
    vx+rand()*5,vy+rand()*5,2+random()*5,.62)
  }
 }
 function touchShadow(b,z){
  const i=b.index,stain=b.page.shade;
  q.position.set(b.x,b.y,z+.049);q.rotation.set(0,0,b.rz);
  q.scale.set(b.w*1.94,b.d*1.87,1);q.updateMatrix();
  stain.setMatrixAt(i,q.matrix);stain.count=max(stain.count,i+1);
  stain.instanceMatrix.needsUpdate=true
 }
 function write(b){
  q.position.set(b.x,b.y,b.z);
  const bound=b.page.rock.boundingSphere;
  const extent=b.w+b.d+b.h+abs(b.skew);
  if(q.position.distanceToSquared(bound.center)>(bound.radius-extent)**2)
   bound.radius=q.position.distanceTo(bound.center)+extent;
  q.rotation.set(b.rx,b.ry,b.rz,'ZXY');
  q.scale.set(b.w,b.d,b.h);q.updateMatrix();
  if(b.skew){
   const e=q.matrix.elements;
   for(let j=0;j<3;j++)e[4+j]+=e[j]*b.skew/b.w
  }
  b.page.rock.setMatrixAt(b.index,q.matrix);b.page.rock.instanceMatrix.needsUpdate=true
 }
 function clearance(b){
  // Exact vertical support of a rotated box for Z-X-Y orientation.
  const c=abs(cos(b.rx));
  return .5*(c*(abs(sin(b.ry))*b.w+abs(cos(b.ry))*b.h)+abs(sin(b.rx))*b.d)
 }
 function blocked(x,y,z,clock){
  const id=cellAt(x,y);
  if(!id||buildingTop[id]<z||isGone(id,z,clock))return false;
  return !cores.missing(id,z)&&(outskirts.kind(x,y)===1||cores.supported(x,y))
 }
 function physics(b,clock){
  b.age+=dt;
  if(b.age<0)return;
  const nx=b.x+b.vx*dt,ny=b.y+b.vy*dt;
  // A shard that starts inside an unbroken neighbour can move out freely.
  // Bounce on entry. Steps are small enough to sweep the half-unit map.
  if(!blocked(b.x,b.y,b.z,clock)&&blocked(nx,ny,b.z,clock)){
   if(blocked(nx,b.y,b.z,clock))b.vx*=-.32;else b.vy*=-.32;
   b.wz*=-.58
  }else{b.x=nx;b.y=ny}
  b.vz-=29*dt;b.z+=b.vz*dt;
  b.rx+=b.wx*dt;b.ry+=b.wy*dt;b.rz+=b.wz*dt;
  const key=Math.floor(b.x*.72)+1024*Math.floor(-b.y*.72);
  const floor=height(b.x,b.y),pile=mounds.get(key)||0;
  const bridge=damagedSpans&&bridgeAt(b.x,b.y,.6);
  const water=outskirts.kind(b.x,b.y)===2||downBridge(bridge,b.x,b.y);
  const waterZ=bridge?(bridge===5?-.8:-3.8):floor;
  const level=water?waterZ-(b.wood?.18:b.h*.79+.27+.6*(1+b.tipX)):floor+min(1.78,pile);
  if(b.grounded){
   const t=1-exp(-14*dt);
   b.rx+=(b.tx-b.rx)*t;b.ry+=(b.ty-b.ry)*t;
   b.vx*=.88;b.vy*=.88;b.wz*=.92;
   if(b.age>=b.end){
    b.rx=b.tx;b.ry=b.ty;
    b.z=level+clearance(b);
    if(!water){
     b.deposit=b.h*.68;b.pile=key;mounds.set(key,pile+b.deposit);
     touchShadow(b,floor)
    }
    b.settled=true;return
   }
  }
  const bottom=b.z-clearance(b);
  if(bottom>level&&!b.grounded)return;
  b.z+=level-bottom;
  if(b.grounded)return;
  if(!water&&!b.touches&&b.weight>1.05&&dust.length<cloud.instanceMatrix.count&&b.vz< -7){
   dust.push({x:b.x,y:b.y,z:level,s:.86+random()*.9,t:0,vx:b.vx*.22,vy:b.vy*.22})
  }
  b.touches++;
  b.vx*=.55;b.vy*=.55;
  b.wx*=-.46;b.wy*=-.46;b.wz*=.47;
  b.vz=water?0:max(0,-b.vz)*(.13+.075/b.weight);
  if(b.vz<1.2||b.touches>2){
   b.grounded=true;b.wx=b.wy=b.vz=0;
   b.tx=round(b.rx/PI)*PI+b.tipX*(water?.52:pile>.25?.32:.11);
   b.ty=round(b.ry/PI)*PI+b.tipY*(water?.44:pile>.25?.39:.09);
   b.end=b.age+(water?.68:.34)
  }
 }
 // A moving chassis wakes settled blocks. Contact shadows share their slot.
 function clearTracks(car){
  if(!car||abs(car.speed)<.5||!writeAt)return;
  const c=cos(car.yaw),s=sin(car.yaw),p=car.pos;
  for(const {x,y,slots,shade:stain} of pages){
   if(abs(x-p.x)>90||abs(y-p.y)>90)continue;
   for(let i=0;i<slots.length;i++){
   const b=slots[i],dx=b.x-p.x,dy=b.y-p.y;
   if(b.age<0||abs(dx)>6||abs(dy)>6||b.z>p.z+2.02)continue;
   const x=dx*c-dy*s,y=dx*s+dy*c,side=x<0?-1:1;
   const pad=min(1.55,max(b.w,b.d)*.42);
   if(abs(x)>=car.halfX+pad||abs(y)>car.halfY+pad)continue;
   if(b.settled){
    removeFromPile(b);b.settled=false;active.push(b);
    q.scale.setScalar(0);q.updateMatrix();
    stain.setMatrixAt(i,q.matrix);stain.instanceMatrix.needsUpdate=true
   }
   const sweep=side*(car.halfX+pad+.01)-x;
   const impulse=side*min(5.4,abs(car.speed)*.46+1.2)/Math.sqrt(b.weight);
   b.x+=sweep*c;b.y-=sweep*s;
   b.vx=impulse*c+car.speed*s*.16;b.vy=-impulse*s+car.speed*c*.16;
   b.grounded=false;b.touches=1;b.vz=max(b.vz,min(3.35,abs(car.speed)*.23));
   b.wx=.37*impulse;b.wy=-.24*impulse;b.wz=.44*impulse;
   if(dust.length<cloud.instanceMatrix.count&&b.weight>1)
    dust.push({x:b.x,y:b.y,z:p.z,s:.72,t:0,vx:b.vx*.18,vy:b.vy*.18})
  }
 }
 }
 function resettle(x,y,r){
  rigid.invalidateGround(x,y,r);
  // Re-open sleeping contacts in the footprint of a new cut, including
  // older rubble left on a previously flat road or the lip of another pit.
  for(const page of pages){
   if(abs(page.x-x)>r+72||abs(page.y-y)>r+72)continue;
   for(const b of page.slots){
    if(!b.settled||abs(b.x-x)>r||abs(b.y-y)>r)continue;
    removeFromPile(b);b.settled=b.grounded=false;b.touches=0;
    b.vx=b.vy=b.vz=0;active.push(b);
    q.scale.setScalar(0);q.updateMatrix();
    page.shade.setMatrixAt(b.index,q.matrix);page.shade.instanceMatrix.needsUpdate=true
   }
  }
 }
 function update(delta){
  left+=clamp(delta,0,.1);
  steps=Math.floor((left+1e-9)/dt);left-=steps*dt;
  if(steps)clearTracks(armor?.active);
  if(active.length&&steps){
   for(let j=0;j<steps;j++)for(let i=active.length-1;i>=0;i--){
    const b=active[i];
    if(!b.dead){
     physics(b,now-left-(steps-1-j)*dt);
     if(b.age>=0&&(j===steps-1||b.settled))write(b)
    }
    if(b.settled||b.dead){active[i]=active[active.length-1];active.pop()}
   }

  }
  cloud.count=0;
  for(let i=dust.length-1;i>=0;i--){
   const d=dust[i];d.t+=delta;
   if(d.t>.67){dust.splice(i,1);continue}
   const s=d.s*Math.sqrt(sin(d.t*PI/.67));
   q.position.set(d.x+d.t*d.vx,d.y+d.t*d.vy,d.z+.16+d.t*.88);
   q.rotation.set(0,0,d.x+d.t*.6);q.scale.set(s,1.27*s,.54*s);q.updateMatrix();
   cloud.setMatrixAt(cloud.count++,q.matrix)
  }
  if(cloud.count)cloud.instanceMatrix.needsUpdate=true
 }
 function clear(){
  left=cloud.count=active.length=dust.length=0;
  for(const {rock,shade} of pages){scene.remove(rock,shade);rock.dispose();shade.dispose()}
  mounds.clear();pages.length=0;zones.clear()
 }
 function warmup(group){
  const rock=new T.InstancedMesh(stone[0],rockMat,1);
  rock.setColorAt(0,new T.Color());
  group.add(rock,new T.InstancedMesh(plane,contactMat,1))
 }
 return {init,release,update,clear,span,chipBridge,view,resettle,remember,fracture,warmup,panels:id=>panels.get(id)}
})();
function initDamage(){debris.init();props.init()}
function updateDamage(dt){
 if(fallen[poleTile*4]&&fallen[poleTile*4]<=now||cores.removed(688.09,-340.97,5.66))poleDrop.value=2000;
 debris.update(dt);cores.update();rigid.update(dt)
}
function collapse(pos,radius,type,normal=Z,surface,host){
 const spans=breakBridges(pos,radius,type);
 const pieces=props.strike(pos,radius,type,normal);
 const m=wallColor[cellAt(pos.x,pos.y)],color=surface||new T.Color();
 if(!surface){if(m)color.setRGB((m>>16)/255,((m>>8)&255)/255,(m&255)/255);else color.setHex(0xac927b)}
 // The platform, three poles and their flags form one removable assembly.
 // Its visual, ground test and hit test switch at the same instant.
 const px=pos.x-569.08,py=pos.y+479.02;
 const gap=hypot(max(0,abs(px*bx+py*by)-3.24),max(0,abs(-px*by+py*bx)-5.94));
 const platform=gap<radius&&pos.z<radius+1.8&&!plazaDrop.value;
 if(platform){
  plazaDrop.value=2000;
  rigid.invalidateGround(569.08,-479.02,6.1,7.15)
 }
 if(hypot(pos.x-688.09,pos.y+340.97,pos.z-5.66)<radius*.75)poleDrop.value=2000;
 const removed=cores.strike(pos,type,radius,normal,color,host);
 if(removed||platform||pos.z>baseHeight(pos.x,pos.y)+.9&&buildingTop[cellAt(pos.x,pos.y)]>1){
  rigid.burst(pos,normal,platform?new T.Color(0xcebea6):color,type);
  if(surface&&surface.b>1.25*surface.r)rigid.burst(pos,normal,surface,'glass');
 }
 let points=spans*1500+removed*100+pieces*15,count=spans+removed+pieces;
 const c=Math.floor(pos.x/5),r=Math.floor(-pos.y/5),k=Math.ceil(radius/5)+1,big=type==='nuke'||type==='atom';
 for(let row=max(-40,r-k);row<=min(291,r+k);row++)for(let col=max(-40,c-k);col<=min(277,c+k);col++){
  const x=col*5+2.5,y=-row*5-2.5,dx=x-pos.x,dy=y-pos.y;
  const id=cellAt(x,y),j=id*4;
  if(!id||fallen[j])continue;
  const h=peaks[id],direct=id===cellAt(pos.x,pos.y);
  const dist=direct?0:hypot(dx,dy);
  if(dist>=radius||!direct&&pos.z>h+radius*.7)continue;
  const force=(big?7:4)*(1-dist/radius)/(hypot(dx,dy)+.4);
  const delay=.02+dist*(big?.006:.012);
  if(cores.lots.has(id)&&!cores.lots.get(id).fringe)continue;
  fallen[j]=max(.001,now)+delay;dirtyCells(wreckMap,id);
  if(!h)continue;
  count++;points+=h>10?100:h>4?35:10;
  debris.release(id,x,y,delay,dx*force,dy*force,big)
 }

 totalBroken+=count;
 return {points,count,spans}
}
function restoreWorld(){
 clearBridges();poleDrop.value=plazaDrop.value=0;fallen.fill(0);uploadAll(wreckMap);
 totalBroken=writeAt=0;debris.clear();cores.reset();rigid.clear();props.reset()
}
// Pick uses the same address and floor delay as the fragment shader.
const pickRay=new T.Raycaster();
function pick(start,direction,far,near=.05){
 pickRay.set(start,direction);pickRay.far=far;pickRay.near=near;
 const hits=[];
 const key=Math.floor(start.x/48)+Math.floor(start.y/48)*512;
 const tiles=far<=16?pickTiles.get(key):worldMeshes;
 for(const mesh of tiles||worldMeshes){
  const bound=mesh.geometry.boundingSphere;
  if(start.distanceToSquared(bound.center)>(far+bound.radius)**2)continue;
  if(!pickRay.ray.intersectsSphere(bound))continue;
  mesh.raycast(pickRay,hits)
 }
 scars.intersect(pickRay,hits);
 props.intersect(pickRay,hits);
 cores.intersect(pickRay,hits);
 for(const m of deckEdges.values())m.raycast(pickRay,hits);
 let best=signs.pick(pickRay);
 const pet=life?.pick(start,direction,far);
 if(pet&&pet.distance>near&&(!best||pet.distance<best.distance))best=pet;
 for(const h of hits){
  if(best&&best.distance<=h.distance)continue;
  if(h.object.userData.pit||h.object.userData.deckEdge||h.object.userData.fracture){best=h;continue}
  const p=h.point;
  if(h.object.userData.core){
   if(cores.inside(p,h)&&!isGone(cellAt(p.x,p.y),p.z)&&!cores.removed(p.x,p.y,p.z))best=h;
   continue
  }
  const lot=h.object.geometry.attributes.lot.array[h.face.a];
  if(lot>=60006&&lot<61000){if(!fallen[lot*4])best=h;continue}
  const tag=h.object.geometry.attributes.kind.array[h.face.a];
  if(tag===45){
   if(!(p.x>680?poleDrop:plazaDrop).value&&p.x<680&&p.z<1.02)best=h;
   continue
  }
  if((!lot&&tag!==2&&h.point.z<8&&scars.removed(h.point.x,h.point.y)))continue;
  const id=lot===65535?cellAt(h.point.x,h.point.y):lot;
  if(lot>=60001&&lot<=60005&&downBridge(lot-60000,p.x,p.y))continue;
  if(isGone(id,h.point.z)||lot>61000&&cores.removed(p.x,p.y,p.z,lot))continue;
  best=h
 }
 return best
}
