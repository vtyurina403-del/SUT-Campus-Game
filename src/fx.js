'use strict';

// A single batch per shape, shared by overlapping impacts and projectile trails.
function makeBursts(scene) {
  const {sin, cos, PI, min, max, exp, random} = Math, tau = PI*2;
  const sat = t => min(1,max(0,t));
  function smooth(t) { t=sat(t); return t*t*(3-2*t) }
  const out = t => 1-(1-sat(t))**3;
  const batches = [], shots = [], tracks = [], exhaust = [];
  // Composite the flash in WebGL below the HUD to avoid allocating a
  // full-window CSS gradient layer on first impact.
  const glow=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    transparent:true,depthTest:false,depthWrite:false,uniforms:{strength:{value:0}},
    vertexShader:'varying vec2 q;void main(){q=position.xy;gl_Position=vec4(q,0.,1.);}',
    fragmentShader:`varying vec2 q;uniform float strength;
      void main(){
        float d=length(q)*.7071068;
        vec3 c=mix(vec3(1.,1.,.965),vec3(1.,.863,.459),smoothstep(.09,.6,d));
        gl_FragColor=vec4(mix(c,vec3(1.,.533,.267),smoothstep(.6,1.,d)),strength);
      }`
  }));
  glow.frustumCulled=false;glow.renderOrder=10000;scene.add(glow);
  function illuminate(amount){
    glow.visible=amount>=.008;glow.material.uniforms.strength.value=amount
  }
  const transform = new T.Object3D(), axis = new V(0,0,1), dir = new V(), color = new T.Color();
  function pool(name, geo, mat, limit) {
    const m = new T.InstancedMesh(geo, mat, limit);
    m.name = 'Burst / '+name;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    m.setColorAt(0,color);
    m.instanceColor.setUsage(T.DynamicDrawUsage);
    m.count=0;
    m.frustumCulled=m.visible=false;
    batches.push(m);
    scene.add(m);
    return m;
  }
  function put(batch,x,y,z,w,d,h,tint) {
    if(w<=.0001 || batch.count>=batch.instanceMatrix.count)return;
    transform.position.set(x,y,z);
    transform.scale.set(w,d,h);
    transform.updateMatrix();
    batch.setMatrixAt(batch.count,transform.matrix);
    batch.setColorAt(batch.count++,tint);
  }
  // Each lobe carries heat, smoke value and backlight. A stepped ramp gives
  // the fire a hot centre and separates cool folds even in bright daylight.
  const puffs=pool('clouds',new T.IcosahedronGeometry(1,2),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{clock:{value:0}},
    vertexShader:`
      varying vec3 info, n, eye, local;
      void main() {
        info=instanceColor;local=position;
        vec3 ripple=sin(normal.yzx*7.+normal.zxy*3.+info.y*32.);
        n=(normal+.14*ripple)/vec3(instanceMatrix[0].x,instanceMatrix[1].y,instanceMatrix[2].z);
        vec4 world=instanceMatrix*vec4(position*(1.+.069*dot(ripple,vec3(1.))),1.);
        eye=cameraPosition-world.xyz;
        gl_Position=projectionMatrix*modelViewMatrix*world;
      }`,
    fragmentShader:`
      varying vec3 info, n, eye, local;
      uniform float clock;
      float fume(vec3 p){
        vec3 k=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        vec4 b=dot(k,vec3(1.,57.,113.))+vec4(0.,57.,113.,170.);
        vec4 r=mix(fract(sin(b)*21844.1),fract(sin(b+1.)*21844.1),f.x);
        vec2 h=mix(r.xz,r.yw,f.y);
        return mix(h.x,h.y,f.z);
      }
      void main() {
        vec3 N=normalize(n);
        float rim=1.-max(0.,dot(N,normalize(eye)));
        float light=dot(N,vec3(.41,-.51,.75));
        float fill=.32*light+.14*smoothstep(-.23,.31,light)+.075*smoothstep(.47,.86,light);
        vec3 eddy=sin(9.*N+4.*N.zxy+info.y*42.);
        vec3 cell=local*4.+vec3(info.y*55.,info.y*13.,-clock*1.48);
        float density=.62*fume(cell)+.27*fume(cell*2.2)+.11*fume(cell*5.);
        float turbulence=density-.5;
        float heat=.58*turbulence+info.x+.09*light-.24*rim+.093*dot(eddy,vec3(1.))+.08;
        vec3 smoke=mix(vec3(.113,.101,.113),vec3(.84,.80,.74),clamp(info.y+fill,0.,1.));
        smoke+=vec3(.95,.28,.02)*info.z*(.09+.38*rim*rim);
        smoke*=1.-.43*max(0.,info.z)*smoothstep(-.24,.02,heat);
        vec3 fire=mix(vec3(.83,.153,.066),vec3(1.,.418,.019),smoothstep(.11,.33,heat));
        fire=mix(fire,vec3(1.,.816,.107),smoothstep(.42,.48,heat));
        fire=mix(fire,vec3(1.,.976,.697),smoothstep(.63,.84,heat));
        fire=mix(fire,vec3(1.),smoothstep(.94,1.14,heat));
        float hot=smoothstep(-.035,.21,heat);
        float alpha=1.-smoothstep(.45,1.,rim-turbulence*.86);
        float soot=smoothstep(-.64,.29,info.x);
        alpha*=mix(.45+soot*.3,1.,hot)*clamp(density*1.85,.25,1.);
        smoke*=.96+.44*turbulence;
        gl_FragColor=vec4(mix(smoke,fire,hot),alpha);
      }`
  }),1100);
  function puff(x,y,z,w,h,heat,tone,light=0) {
    put(puffs,x,y,z,w,w,h,color.setRGB(heat,tone,light));
  }
  const chips=pool('confetti',new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({fog:false}),480);
  const bolts=pool('sparks',new T.OctahedronGeometry(1),new T.MeshBasicMaterial({fog:false}),480);
  const star=new T.Shape();
  for(let i=0;i<10;i++) {
    const a=PI/2+i*PI/5, r=i%2?.47:1;
    star[i?'lineTo':'moveTo'](cos(a)*r,sin(a)*r);
  }
  const stars=pool('stars',new T.ShapeGeometry(star),new T.ShaderMaterial({
    vertexShader:`
      varying vec3 tint;
      void main() {
        tint=instanceColor*(1.+.23*position.y);
        vec4 p=modelViewMatrix*instanceMatrix[3];
        p.xy+=mat2(instanceMatrix[0].xy,instanceMatrix[1].xy)*position.xy;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 tint;
      void main(){ gl_FragColor=vec4(tint,1.); }`
  }),112);
  const halos=pool('flash',new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      varying vec2 point; varying vec3 tint;
      void main(){
        point=position.xy;
        tint=instanceColor;
        vec4 p=modelViewMatrix*instanceMatrix[3];
        p.z+=instanceMatrix[2].z;
        p.xy+=point*instanceMatrix[0].x;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 point; varying vec3 tint;
      void main() {
        float k=max(0.,1.-dot(point,point));
        gl_FragColor=vec4(tint,k*k*k);
      }`
  }),32);
  const waves=pool('pressure rings',new T.RingGeometry(.71,1,100),new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
    vertexShader:`
      varying vec2 p; varying vec3 tint;
      void main(){
        tint=instanceColor;
        p=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 p; varying vec3 tint;
      void main(){
        float d=length(p);
        float k=.34*smoothstep(.71,.94,d)+.66*smoothstep(.95,.974,d);
        k+=.28*(1.-smoothstep(.0,.009,abs(d-.895)));
        gl_FragColor=vec4(mix(vec3(1.,.42,.07),vec3(1.,1.,.94),smoothstep(.84,.97,d)),k*tint.x);
      }`
  }),52);
  const loops=pool('cloud rings',new T.TorusGeometry(1,.014,6,96),new T.MeshBasicMaterial({fog:false}),18);
  const palette=[0xff6336,0xffcf28,0x10ecda,0xfff9d6,0xff4673,0x273145].map(v=>new T.Color(v));
  const white=new T.Color(0xfff9dc), yellow=new T.Color(0xffc328);
  const seeds=Array.from({length:150},(_,i)=>({
    angle:(i+random()*.4)*2.39996, a:random(),b:random(),c:random(),d:random()
  }));
  function blast(pos,radius,type) {
    if(shots.length>=9)shots.shift();
    shots.push({x:pos.x,y:pos.y,z:pos.z,r:radius,age:0,phase:random()*tau,
      duration:type==='nuke'?5.1:type==='c4'?2.9:type==='ifv'?.87:1.95, big:type==='nuke', c4:type==='c4'});
  }
  function trail(pos,type) {
    const heavy=type==='nuke', size=heavy?1.25:.31;
    let last=null, gap=heavy?24:14;
    for(const h of tracks)if(!h.used&&h.type===type) {
      const d=h.p.distanceTo(pos);
      if(d<gap){last=h;gap=d}
    }
    if(!last) {
      last={p:new V().copy(pos),type};
      tracks.push(last);
      gap=0;
    }
    const n=min(12,max(1,Math.ceil(gap/(size*1.45))));
    for(let i=1;i<=n;i++) {
      if(exhaust.length>=210)exhaust.shift();
      const u=i/n;
      exhaust.push({x:last.p.x+(pos.x-last.p.x)*u,y:last.p.y+(pos.y-last.p.y)*u,
        z:last.p.z+(pos.z-last.p.z)*u,w:size*(.72+random()*.53),v:random()-.5,
        age:0,life:(heavy?.85:.52)*(.8+.4*random()),heavy});
    }
    last.p.copy(pos);last.used=true;
  }
  function drawImpact(s) {
    const {x,y,z,r,big,c4,phase}=s, t=s.age/s.duration;
    transform.quaternion.identity();
    const grow=out(t/.13), flash=1-smooth(t/.2);
    if(flash>0) {
      const a=(.38+.69*grow)*r;
      put(halos,x,y,z+.12*r*grow,a,a,r*(.12+.29*grow),color.setRGB(1,.54,.16).multiplyScalar(flash*.81));
    }
    for(let i=0;i<(big?3:2);i++) {
      const q=(t-i*.061)/(big?.44:.32);
      if(q<0||q>=1)continue;
      const span=r*(.052+(big?.235:.69)*(2*q-q*q))*(1-i*.14);
      put(waves,x,y,z+r*(.024+i*.037+.009*sin(q*PI)),span,span,1,color.setRGB(1-smooth(q),1,1));
    }
    // Low, spreading collar of kicked-up dust. Smaller puffs come loose first.
    const dust=big?57:c4?32:18;
    for(let i=0;i<dust;i++) {
      const {angle,a,b,c,d}=seeds[i];
      const q=t/(.4+.43*a);
      if(q>=1)continue;
      const span=r*(.14+(.45+.42*c)*out(q/.61));
      const w=r*(.05+.11*b)*out(q/.22)*(1-smooth((q-.28)/.72));
      puff(x+cos(angle+phase)*span,y+sin(angle+phase)*span,z+w*.24+r*.075*q,w*1.15,w*.78,
        .46*flash-.55,.42+.27*d,flash*.85);
    }
    if(big) {
      // The mushroom cap rolls over its rim while the stem curls into it.
      const rise=out((t-.027)/.39), capZ=z+r*(.1+.70*rise+.21*t);
      const span=r*(.12+.58*out(t/.365));
      const fade=1-smooth((t-.55)/.45);
      puff(x,y,capZ,span*.8*fade,span*.43*fade,1.1-1.56*t,.34);
      for(let i=0;i<38;i++) {
        const {angle,a,b,c,d}=seeds[i], h=i/38;
        const A=angle+phase+4*t, k=sin(PI*h);
        const dist=r*(.05+.055*d)*rise*k;
        const w=r*(.13+.045*b+.15*(1-k))*grow*(1-smooth((t-.41-h*.22)/.31));
        puff(x+cos(A)*dist,y+sin(A)*dist,z+h*(capZ-z),w,w*1.37,
          .82+.24*c-t*2.02-.22*k,.22+.2*a,1-sat(t*1.8));
      }
      for(let i=0;i<75;i++) {
        const {angle,a,b,c,d}=seeds[i];
        const ring=i<27, curl=t*5.1+2.1*a;
        const A=phase+angle+.24*t;
        const dist=span*(ring?.66+.09*sin(curl):.62*b);
        const height=ring?.12*cos(curl)+.08*d:.21+.13*a-.25*b*b;
        const w=span*(.16+.145*c)*(1-smooth((t-.48-.17*d)/.35));
        puff(x+cos(A)*dist,y+sin(A)*dist,capZ+height*span,w,w*(.93+.22*d),
          .92+.24*b-.44*d-1.47*t-(ring?.15:0),.17+.26*c,1-sat(t*1.55));
      }
      for(let i=0;i<2;i++) {
        const q=(t-.076-i*.073)/.51;
        if(q<=0||q>=1)continue;
        const w=r*(.045+out(q/.74)*(i?.49:.31));
        put(loops,x,y,z+(capZ-z)*(i?.88:.44),w,w,w*(1-smooth((q-.7)/.3)),white);
      }
    } else {
      const core=r*(.09+.14*grow)*(1-smooth(t/.29));
      puff(x,y,z+core*.34,core,core,1.23-2*t,.38);
      for(let i=0;i<(c4?41:27);i++) {
        const {angle,a,b,c,d}=seeds[i+17], A=angle+phase;
        const q=t/(.56+.44*b);
        if(q>=1)continue;
        const span=r*(.13+.35*a)*out(q/.43);
        const w=r*(.043+.128*d)*out(q/.22)*(1-smooth((q-.23)/.77));
        const h=r*(out(q/.47)*(.071+.32*c)+q*(.22+.4*b));
        puff(x+cos(A)*span,y+sin(A)*span,z+h,w,w*(1+.24*a),
          1.03-2.7*q-.49*c,.13+.34*d,max(0,1-1.61*q));
      }
    }
    // Long sparks taper as fragments fall back.
    for(let i=0;i<(big?132:c4?67:43);i++) {
      const {angle,a,b,c,d}=seeds[i], A=angle+phase;
      const q=t/(.42+.47*d);
      if(q>=1)continue;
      const u=1-exp(-4.85*q);
      const dist=r*(.53+.89*a)*u;
      const px=x+cos(A)*dist,py=y+sin(A)*dist;
      const pz=z+r*((.04+.79*b)*u+.56*q-1.81*q*q);
      if(pz<.17)continue;
      const w=r*(.016+.019*c)*(1-smooth((q-.53)/.47));
      if(q<.43) {
        dir.set(cos(A),sin(A),.1+.87*b-q*1.5).normalize();
        transform.quaternion.setFromUnitVectors(axis,dir);
        put(bolts,px,py,pz,w*.21,w*.21,r*(.062+.13*a)*(1-q/.43),i%3?white:yellow);
      }
      if(big&&i%6===0) {
        transform.rotation.set(0,0,A+q*5);
        put(stars,px,py,pz,2*w,2*w,1,color.setRGB(1,.82+.12*a,.07+.4*a));
      } else {
        transform.rotation.set(A+t*13,a+q*7,A-q*6);
        put(chips,px,py,pz,w,w*.27,w*(1.12+.95*b),big?palette[i%palette.length]:color.setHex(i%3?0x524742:0xb97243));
      }
    }
  }
  function update(dt) {
    puffs.material.uniforms.clock.value+=dt;
    for(const m of batches)m.count=0;
    transform.quaternion.identity();
    for(let i=tracks.length-1;i>=0;i--) {
      if(!tracks[i].used)tracks.splice(i,1);
      else tracks[i].used=false;
    }
    for(let i=exhaust.length-1;i>=0;i--) {
      const h=exhaust[i], t=h.age/h.life;
      if(t>=1){exhaust.splice(i,1);continue}
      const w=h.w*(1+.62*t)*(1-smooth((t-.3)/.7));
      puff(h.x+h.v*t*w,h.y-h.v*t*w,h.z+h.w*t*.75,w,w,h.heavy?-.55:1-t*3.81,.72+.15*h.v);
      h.age+=dt;
    }
    for(let i=shots.length-1;i>=0;i--) {
      const s=shots[i];
      if(s.age>=s.duration){shots.splice(i,1);continue}
      drawImpact(s);s.age+=dt;
    }
    for(const m of batches) {
      m.visible=m.count>0;
      if(!m.visible)continue;
      m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true;
    }
  }
  function clear() {
    shots.length=tracks.length=exhaust.length=0;
    update(0);
  }
  function warmup(group) {
    for(const {geometry,material} of batches){
      const sample=new T.InstancedMesh(geometry,material,1);
      sample.setColorAt(0,color);
      group.add(sample);
    }
  }
  return {blast,trail,update,clear,warmup,illuminate};
}