'use strict';
// The full-size piano parts still belong to rigid.js. These smaller accents
// all run on game time and share one instance buffer per shape.
const pianoFX=(()=>{
 const {sin,cos,min,max,PI,random}=Math, tau=2*PI, up=new V(0,0,1);
 const sat=t=>max(0,min(1,t)), out=t=>1-(1-sat(t))**3;
 // Three beats per drop may overlap the next throw's first beat.
 const capacity=5, keyCount=coarse?12:19, dustCount=coarse?13:21, noteCount=coarse?5:8;
 const hits=Array.from({length:capacity},()=>({p:new V(),normal:new V(),basis:new T.Quaternion(),age:Infinity}));
 const seeds=Array.from({length:max(dustCount,keyCount)},(_,i)=>({
  angle:i*2.39996+random()*.35, a:random(),b:random(),c:random()
 }));
 const color=new T.Color(), obj=new T.Object3D(), axis=new V();
 const batches=[];
 let wave,flash,dust,keys,notes,glints,active=false;

 function pool(name,geo,material,limit){
  const m=new T.InstancedMesh(geo,material,capacity*limit);
  m.name='Piano / '+name;
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  m.setColorAt(0,color);
  m.instanceColor.setUsage(T.DynamicDrawUsage);
  m.frustumCulled=m.visible=false;m.count=0;
  batches.push(m);scene.add(m);
  return m
 }
 function put(m,w,d,h,tint){
  obj.scale.set(w,d,h);obj.updateMatrix();
  m.setMatrixAt(m.count,obj.matrix);m.setColorAt(m.count++,tint)
 }
 function noteGeometry(){
  // A single continuous outline keeps a bevel along the stem and flag.
  const s=new T.Shape();
  s.moveTo(-.026,-.21);s.lineTo(-.026,.49);s.lineTo(.072,.49);
  s.bezierCurveTo(.10,.32,.46,.31,.29,-.045);
  s.bezierCurveTo(.29,.14,.14,.185,.072,.188);
  s.lineTo(.072,-.295);
  s.bezierCurveTo(.072,-.49,-.37,-.60,-.37,-.38);
  s.bezierCurveTo(-.37,-.25,-.17,-.14,-.026,-.21);
  const g=new T.ExtrudeGeometry(s,{depth:.084,curveSegments:7,
   bevelThickness:.026,bevelSize:.022,bevelSegments:1});
  g.center();
  const {normal,position}=g.attributes,colors=[];
  for(let i=0;i<normal.count;i++){
   const nz=normal.getZ(i),ny=normal.getY(i);
   const shade=nz>.99?.89+.18*position.getY(i):ny>.25?1.8:nz>.1?.56:.09;
   colors.push(shade,shade,shade)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  return g
 }
 function init(){
  if(batches.length)return;
  // A shallow crest still catches the light when seen at street level.
  const ring=new T.RingGeometry(.64,1,80,8),p=ring.attributes.position;
  for(let i=0;i<p.count;i++){
   const r=Math.hypot(p.getX(i),p.getY(i));
   p.setZ(i,1-Math.abs(r-.91)*3.6)
  }
  wave=pool('resonance',ring,new T.ShaderMaterial({
   transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
   vertexShader:`
    varying vec2 xy; varying float fade;
    void main(){
     vec4 v=modelViewMatrix*instanceMatrix*vec4(position,1.);
     xy=position.xy;fade=instanceColor.x*smoothstep(.6,3.4,-v.z);
     gl_Position=projectionMatrix*v;
    }`,
   fragmentShader:`
    varying vec2 xy; varying float fade;
    void main(){
     float r=length(xy);
     float core=1.-smoothstep(.012,.039,abs(r-.925));
     float strings=1.-smoothstep(.008,.024,min(abs(r-.72),abs(r-.805)));
     float glow=smoothstep(.65,.94,r)*(1.-smoothstep(.95,1.,r));
     vec3 c=mix(vec3(1.,.57,.06),vec3(1.,1.,.82),core);
     gl_FragColor=vec4(c,fade*min(1.,.54*glow+.72*core+.75*strings));
    }`
  }),2);
  flash=pool('contact',new T.PlaneGeometry(2,2),new T.ShaderMaterial({
   transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   vertexShader:`
    varying vec2 xy; varying float fade;
    void main(){
     vec4 v=modelViewMatrix*instanceMatrix[3];
     xy=position.xy;fade=instanceColor.x*smoothstep(1.,5.,-v.z);
     v.xy+=position.xy*instanceMatrix[0].x;
     gl_Position=projectionMatrix*v;
    }`,
   fragmentShader:`
    varying vec2 xy; varying float fade;
    void main(){
     float k=max(0.,1.-dot(xy,xy));
     gl_FragColor=vec4(1.,.65,.26,fade*k*k*k);
    }`
  }),1);
  dust=pool('dust',new T.IcosahedronGeometry(1,1),new T.ShaderMaterial({
   transparent:true,depthWrite:false,
   vertexShader:`
    varying vec4 tint;
    void main(){
     vec4 v=modelViewMatrix*instanceMatrix*vec4(position,1.);
     vec3 n=normalize(mat3(modelViewMatrix)*mat3(instanceMatrix)*normal);
     float l=.43+.34*normal.z+.14*normal.x;
     vec3 c=mix(vec3(.51,.39,.32),vec3(1.,.94,.79),l+instanceColor.y);
     float edge=smoothstep(.1,.67,dot(n,normalize(-v.xyz)));
     tint=vec4(c,edge*instanceColor.x*smoothstep(.9,3.2,-v.z));
     gl_Position=projectionMatrix*v;
    }`,
   fragmentShader:'varying vec4 tint; void main(){gl_FragColor=tint;}'
  }),dustCount);
  keys=pool('loose keys',new T.BoxGeometry(),new T.MeshLambertMaterial({fog:false}),2*keyCount);
  notes=pool('eighth notes',noteGeometry(),new T.MeshBasicMaterial({vertexColors:true,fog:false}),noteCount);
  glints=pool('wire glints',new T.OctahedronGeometry(1),new T.MeshBasicMaterial({fog:false}),keyCount*2);
 }
 function place(hit,angle,r,h){
  obj.position.set(r*cos(angle),r*sin(angle),h).applyQuaternion(hit.basis).add(hit.p)
 }
 function draw(hit){
  const {p,basis,phase,age:t,size,echo}=hit;
  const power=echo?.66:1;
  if(t<.32){
   obj.position.copy(p).addScaledVector(hit.normal,.57);
   obj.quaternion.identity();
   const w=(3.1+4*out(t/.16))*power;
   put(flash,w,w,1,color.setRGB((1-t/.32)**2*(front.steady?.42:1),0,0))
  }
  for(let i=0;i<(echo?1:2);i++){
   const u=(t-i*.16)/.87;
   if(u<=0||u>=1)continue;
   const r=(2+15*(2*u-u*u))*power;
   obj.position.copy(p).addScaledVector(hit.normal,.24+.34*i);
   obj.quaternion.copy(basis);
   put(wave,r,r,.35+.96*sin(PI*u),color.setRGB((1-u*u)*(1-.26*i),0,0))
  }
  obj.quaternion.copy(basis);
  for(let i=0;i<(echo?dustCount/2:dustCount);i++){
   const {angle,a,b,c}=seeds[i],u=t/(.6+.45*c);
   if(u>=1)continue;
   const w=(.75+b*.82)*out(u/.23)*(1-u*u)*power;
   place(hit,phase+angle,1.2+(4.1+a*5.7)*out(u/.82)*power,w*.22+.42*u);
   put(dust,w,w,.63*w,color.setRGB(.72*(1-u*u),.25*c,0))
  }
  for(let i=0;i<(echo?keyCount/2:keyCount);i++){
   const {angle,a,b,c}=seeds[i],theta=phase+angle;
   if(t<.46){
    const u=t/.46,r=1.1+(4.3+a*7.8)*out(u)*power;
    axis.set(cos(theta),sin(theta),.12+.55*c).normalize().applyQuaternion(basis);
    obj.position.copy(p).addScaledVector(axis,r);
    obj.quaternion.setFromUnitVectors(up,axis);
    const w=(.085+.085*b)*(1-u);
    put(glints,w,w,(1.25+a)*(1-u),color.setHex(i%3?0xffc135:0xfff9cb))
   }
   // Tiny bright splinters trail the main pulse without covering the piano.
   if(t>.08&&t<.71){
    const u=(t-.08)/.63,r=(3+7.9*out(u))*power;
    place(hit,theta,r,.32+(3+7*a)*u*(1-u));
    const w=(.088+.09*c)*sin(PI*u);
    obj.quaternion.copy(basis);
    put(glints,w,w,w*2.9,color.setHex(i%2?0xffd34c:0xfff7ba))
   }
   // A short ballistic arc in world gravity, then one low bounce on
   // horizontal surfaces. Wall hits continue down the face instead.
   const life=.85+.49*b,u=t/life;
   if(u>=1.3)continue;
   const bounce=max(0,u-1),flat=hit.normal.z>.9;
   const rise=flat&&bounce?bounce*(.3-bounce):u*(1-u);
   place(hit,theta,1+(3.5+a*6.7)*(1-Math.exp(-2.8*u))*power,.19+(flat?0:2.7*u));
   // Match the wrecks' 19 m/s² world gravity.
   obj.position.z+=9.5*life*life*(hit.normal.z<-.5?-u*u:rise);
   const dark=i%3===1;
   const k=(1-(bounce/.3)**2)*size*(dark?.77:1)*power;
   obj.rotation.set(PI*u*(i%2?3:4),PI*u*(i%3+1),theta+u*(c-.5)*6);
   put(keys,.22*k,.87*k,.16*k,color.setHex(dark?0x111d30:0xfffae4));
   obj.translateY(.302*k);
   put(keys,.23*k,.096*k,.17*k,color.setHex(hit.trim))
  }
  for(let i=0;i<(echo?noteCount/2:noteCount);i++){
   const {a,b,c}=seeds[i],u=(t-.045*i)/(.83+.34*c);
   if(u<=0||u>=1)continue;
   const theta=phase+i*tau/noteCount+.24*sin(5*u+i);
   place(hit,theta,1.7+(3.5+4*a)*out(u/.88)*power,.9+(3.7+3.2*b)*out(u/.78)+u);
   const w=size*(1.07+.52*c)*out(u/.18)*(1-out((u-.7)/.3));
   obj.rotation.set(.29*cos(i+u*4),.57*sin(i+u*6),.41*sin(i*3.5+u*4));
   if(typeof camera!=='undefined'&&camera)obj.quaternion.premultiply(camera.quaternion);
   put(notes,w,w,w,color.setHex(i%3===2?0xfff4c7:0xffbe20))
  }
 }
 function impact(point,normal,modelId,echo=false,accent=false){
  init();
  const hit=hits.reduce((a,b)=>a.age>=b.age?a:b);
  hit.echo=echo;
  hit.p.copy(point);hit.age=0;hit.phase=random()*tau;
  hit.normal.copy(normal||up).normalize();
  if(!hit.normal.lengthSq())hit.normal.copy(up);
  hit.basis.setFromUnitVectors(up,hit.normal);
  hit.trim=modelId==='stage'?0xff7543:modelId==='ivory'?0xffd35c:0xffb61e;
  const distance=typeof camera!=='undefined'&&camera?camera.position.distanceTo(point):0;
  hit.size=(1+1.74*sat((distance-29)/86))*(accent?1.21:1);
  active=true
 }
 function update(dt){
  if(!active)return;
  active=false;
  for(const m of batches)m.count=0;
  for(const hit of hits){
   hit.age+=dt;
   if(hit.age<1.75){draw(hit);active=true}
  }
  for(const m of batches){
   m.visible=m.count>0;
   if(m.visible)m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true
  }
 }
 function reset(){
  for(const hit of hits)hit.age=Infinity;
  for(const m of batches){m.visible=false;m.count=0}
  active=false
 }
 function warmup(group){
  init();
  for(const {geometry,material} of batches){
   const m=new T.InstancedMesh(geometry,material,1);
   m.setColorAt(0,color);group.add(m)
  }
 }
 return {impact,update,reset,warmup}
})();
