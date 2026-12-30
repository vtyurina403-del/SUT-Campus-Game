'use strict';
// Both props use a single vertex-coloured mesh. Z up, the kicker looks along +Y.
const footballArt=(()=>{
 const T=THREE, V=T.Vector3, navy=0x10273e, mint=0x41f5cf, gold=0xffc331;
 function mesh(draw,material){
  const xyz=[],rgb=[],ink=new T.Color();
  function tri(a,b,c,color){
   ink.setHex(color);
   for(const p of [a,b,c]){
    xyz.push(p.x,p.y,p.z);
    rgb.push(ink.r,ink.g,ink.b)
   }
  }
  function quad(a,b,c,d,color){
   tri(a,b,c,color);tri(a,c,d,color)
  }
  draw(tri,quad);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.computeVertexNormals();
  return new T.Mesh(g,material)
 }
 function ball(){
  return mesh((tri,quad)=>{
   // Cut each edge of an icosahedron at thirds: 12 pentagons and 20 hexagons.
   const vertices=[],phi=(1+Math.sqrt(5))/2;
   for(const a of [-1,1])for(const b of [-phi,phi])
    vertices.push(new V(0,a,b),new V(a,b,0),new V(b,0,a));
   const adjacent=(a,b)=>a!==b&&a.distanceToSquared(b)<4.01;
   const cut=(a,b)=>a.clone().lerp(b,1/3).setLength(.1415);
   function panel(points){
    const dark=points.length===5;
    const center=points.reduce((v,p)=>v.add(p),new V()).setLength(.145);
    const right=points[0].clone().sub(center),up=new V().crossVectors(center,right).normalize();
    right.crossVectors(up,center).normalize();
    const angle=p=>Math.atan2(p.dot(up),p.dot(right));
    points.sort((a,b)=>angle(a)-angle(b));
    const rim=points.map(p=>p.clone().lerp(center,.048).setLength(.1425));
    const inset=points.map(p=>p.clone().lerp(center,.22).setLength(.1436));
    for(let i=0;i<points.length;i++){
     const j=(i+1)%points.length;
     // Recess the seams, then round the leather slightly toward the panel centre.
     quad(points[i],points[j],rim[j],rim[i],dark?0x071326:0x94a4b4);
     const a=rim[i],b=rim[j],c=inset[i],d=inset[j];
     if(dark&&i<2){
      const l=a.clone().lerp(b,.2),r=a.clone().lerp(b,.8);
      const u=c.clone().lerp(d,.32),v=c.clone().lerp(d,.68);
      quad(a,l,u,c,0x132334);quad(l,r,v,u,i?mint:gold);quad(r,b,d,v,0x132334)
     }else quad(a,b,d,c,dark?0x132334:0xe7eff5);
     tri(c,d,center,dark?0x192d43:0xfffef8)
    }
   }
   for(const [i,a] of vertices.entries()){
    const around=vertices.filter(b=>adjacent(a,b));
    panel(around.map(b=>cut(a,b)));
    for(const b of around)for(const c of around){
     if(vertices.indexOf(b)>i&&vertices.indexOf(c)>vertices.indexOf(b)&&adjacent(b,c))
      panel([cut(a,b),cut(b,a),cut(b,c),cut(c,b),cut(c,a),cut(a,c)])
    }
   }
  },new T.MeshStandardMaterial({vertexColors:true,roughness:.57}))
 }
 function target(){
  return mesh((tri,quad)=>{
   // A shallow enamel badge with a luminous face and a navy rim.
   const n=40;
   const point=(i,r,y)=>new V(-r*Math.sin(i*2*Math.PI/n),y,r*Math.cos(i*2*Math.PI/n));
   const rings=[[.47,.05],[.47,-.017,0x234766],[.446,-.034,navy],[.41,-.034,gold],
    [.34,-.034,mint],[.301,-.034,0xfffdf2],[.258,-.034,0x00b49f],[.235,-.034,0xfffdf2]];
   const center=new V(0,-.05,0),back=new V(0,.05,0);
   const star=i=>point(i*4,i%2 ? .098 : .207,-.034);
   for(let i=0;i<n;i++){
    tri(back,point(i+1,.47,.05),point(i,.47,.05),navy);
    for(let j=1;j<rings.length;j++){
     const [r0,y0]=rings[j-1],[r,y,color]=rings[j];
     quad(point(i,r0,y0),point(i+1,r0,y0),point(i+1,r,y),point(i,r,y),color)
    }
    const k=Math.floor(i/4),a=star(k),b=star(k+1);
    tri(point(i,.235,-.034),point(i+1,.235,-.034),a,navy);
    if(i%4===3){
     tri(point(i+1,.235,-.034),b,a,navy);
     tri(a,b,center,k%2?0xffab17:0xffdf59)
    }
   }
  },new T.MeshBasicMaterial({vertexColors:true}))
 }
 return {ball,target}
})();
