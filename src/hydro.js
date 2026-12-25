'use strict';

// Render in three shared batches even during rapid fire. Water levels match
// the lake and canal meshes. Their banks naturally occlude the wave fronts.
const hydro=(()=>{
 const shots=[],batches=[],pose=new T.Object3D(),color=new T.Color();
 const up=new V(0,0,1),dir=new V();
 let rings,crown,spray;
 function batch(name,geo,mat,cap){
  const m=new T.InstancedMesh(geo,mat,cap);
  m.name='Water / '+name;m.count=0;m.frustumCulled=m.visible=false;
  m.setColorAt(0,color);
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  m.instanceColor.setUsage(T.DynamicDrawUsage);
  batches.push(m);scene.add(m);return m
 }
 function stamp(m,x,y,z,w,h,tint){
  if(m.count>=m.instanceMatrix.count)return;
  pose.position.set(x,y,z);pose.scale.set(w,w,h);pose.updateMatrix();
  m.setMatrixAt(m.count,pose.matrix);m.setColorAt(m.count++,tint)
 }
 function init(){
  rings=batch('ripples',new T.PlaneGeometry(2,2),new T.ShaderMaterial({
   transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,
   vertexShader:`
   varying vec3 state;
   varying vec2 xy;
   void main(){
    state=instanceColor;xy=position.xy;
    gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
   }`,
   fragmentShader:`
   varying vec3 state;
   varying vec2 xy;
   void main(){
    float p=state.x,seed=state.y;
    float angle=atan(xy.y,xy.x+.00001);
    float fold=.011*sin(angle*7.+seed)+.007*sin(angle*17.+seed);
    float d=length(xy)*(1.+fold);
    float crest=.035+.91*p*(1.68-.68*p);
    float wake=crest-d;
    float blur=.005+min(.04,fwidth(d));
    float foam=0.;
    for(int i=0;i<3;i++){
     float j=float(i);
     float a=abs(wake-j*(.037+.084*p)-.005*sin(14.*angle+seed+j));
     float fleck=.71+.11*sin(9.*angle+seed+3.*j)+.12*cos(19.*angle+14.*p);
     float width=blur+.011*fleck;
     foam+=fleck*(1.-smoothstep(0.,width,a))*(1.-j*.23);
    }
    float fizz=sin(98.*xy.x+2.*sin(xy.y*37.))*cos(165.*xy.y+5.*p);
    float mist=(1.-smoothstep(.025,.26+.1*p,d))*(1.-smoothstep(.17,.67,p));
    float wash=clamp(foam+.77*mist+.11*mist*fizz,0.,1.);
    float alpha=(wash+.19*(1.-smoothstep(.03,.11,abs(wake))))*(1.-smoothstep(.22,1.,p));
    gl_FragColor=vec4(mix(vec3(.04,.48,.61),vec3(.89,1.,1.),wash),min(.96,alpha));
    #include <colorspace_fragment>
   }`
  }),20);
  // UVs of a cylinder parameterise the curved sheet thrown out at impact.
  const sheet=new T.CylinderGeometry(1,1,1,88,7,true);
  crown=batch('crown',sheet,new T.ShaderMaterial({
   transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true,
   vertexShader:`
   varying float foam;
   varying float fade;
   void main(){
    float a=uv.x*6.2831853,h=uv.y,p=instanceColor.x,seed=instanceColor.y;
    float spray=.46+.22*sin(7.*a+seed)+.19*cos(13.*a+seed)+.14*sin(22.*a+seed);
    float fan=4.*p*(1.-p),jet=instanceColor.z;
    float r=mix((.31+2.16*p)*(.71+.36*h*h)+spray*.41*fan,
     (.44+.66*p)*(.93-.46*h+.16*sin(17.*h-3.*p+seed))+.45*spray*fan,jet);
    float z=fan*h*mix(1.28+3.36*h*spray,3.54+3.*h*spray,jet);
    vec3 point=vec3(cos(a)*r,sin(a)*r,z);
    foam=.18+.57*h+.17*sin(24.*a+seed+1.77*h)+.31*smoothstep(.78,1.,h);
    fade=(1.-smoothstep(.46,1.,p))*(.35+.5*h);
    gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(point,1.);
   }`,
   fragmentShader:`
   varying float foam;
   varying float fade;
   void main(){
    gl_FragColor=vec4(mix(vec3(.024,.38,.56),vec3(.82,.995,1.),clamp(foam,0.,1.)),fade);
    #include <colorspace_fragment>
   }`
  }),40);
  spray=batch('spray',new T.IcosahedronGeometry(1,1),
   new T.MeshLambertMaterial({flatShading:true,transparent:true,opacity:.88,depthWrite:false}),coarse?800:1600);
  crown.renderOrder=1;spray.renderOrder=2
 }
 function blast(pos,type,radius){
  if(!rings)init();
  if(shots.length>=20)shots.shift();
  const scale=clamp(.27*Math.sqrt(radius),.64,4.2);
  const shot={x:pos.x,y:pos.y,z:pos.z< -2.3?-3.8:-.8,scale,p:0,drops:[],seed:Math.random()*6.28};
  const n=round((coarse?78:138)*clamp(scale,.78,1.63));
  for(let i=0;i<n;i++){
   const a=2.39996*i+shot.seed,jet=i%6===0,foam=i%5===1;
   const v=jet?.76+Math.random()*2.41:foam?3.8+Math.random()*2:2.5+Math.random()*5;
   shot.drops.push({u:cos(a),v:sin(a),speed:v,delay:Math.random()*(jet?.24:.16),
    vz:jet?10.5+Math.random()*6:foam?2+Math.random()*5:6+Math.random()*8,
    size:jet?.091+Math.random()*.129:foam?.08+Math.random()*.12:.036+Math.random()*.071,
    jet,foam,tint:jet?(i%12===0?0x53cdf8:0xa7f5ff):i%3===0?0xffffff:i%3===1?0x99edff:0x57cde6})
  }
  shots.push(shot)
 }
 function draw(s){
  const {x,y,z,p,seed,scale}=s;
  pose.quaternion.identity();
  stamp(rings,x,y,z+.025,11*scale,1,color.setRGB(p/3.32,seed,0));
  if(p<.89)stamp(crown,x,y,z,scale,scale,color.setRGB(p/.89,seed,0));
  if(p<1.14)stamp(crown,x,y,z,scale,scale,color.setRGB(p/1.14,seed+1.89,1));
  if(p>1.91)return;
  for(const drop of s.drops){
   const t=p-drop.delay;
   if(t<=0)continue;
   const h=t*(drop.vz-10*t);
   if(h<=0)continue;
   const d=(.24+drop.speed*t)*scale;
   const speed=drop.vz-20*t;
   const breakup=drop.jet?1-.78*clamp((t-.37)*2.1,0,1):1;
   const r=drop.size*scale*min(1,t*20,(drop.vz/10-t)*8)*breakup;
   const stretch=drop.foam?1.14:1.12+abs(speed)*(drop.jet?.28:.125);
   dir.set(drop.u*drop.speed,drop.v*drop.speed,speed).normalize();
   pose.quaternion.setFromUnitVectors(up,dir);
   stamp(spray,x+d*drop.u,y+d*drop.v,z+h*scale,r,r*stretch,color.setHex(drop.tint))
  }
 }
 function update(dt){
  if(!shots.length)return;
  for(const m of batches)m.count=0;
  for(let i=shots.length-1;i>=0;i--){
   const s=shots[i];s.p+=dt/Math.sqrt(s.scale);
   if(s.p>=3.32){shots.splice(i,1);continue}
   draw(s)
  }
  for(const m of batches){
   m.visible=m.count>0;
   if(m.visible)m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true
  }
 }
 function reset(){
  shots.length=0;
  for(const m of batches){m.count=0;m.visible=false}
 }
 return {init,blast,update,reset}
})();
