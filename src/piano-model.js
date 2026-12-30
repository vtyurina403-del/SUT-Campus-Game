'use strict';
// Z up, keyboard at -Y. Each detachable part is a single draw, with its
// origin and local axes also usable as the centre and axes of a box collider.
const GrandPiano=(()=>{
 const ink=0x070b15,black=0x121b30,edge=0x263752,glint=0x4a6580,
       gold=0xf3b64b,bright=0xffdc86,bronze=0xae5825,felt=0xc81c34,ivory=0xfffbee,
       wood=0x994329,walnut=0x61251e,shade=0x381a19,maple=0xd48246;
 const H=Math.PI/2,X=new T.Vector3(1,0,0),Y=new T.Vector3(0,1,0),Z=new T.Vector3(0,0,1);
 const models=[
  {id:'grand',name:'黑金三角钢琴'},
  {id:'upright',name:'胡桃木立式钢琴'},
  {id:'stage',name:'红色舞台电钢琴'},
  {id:'ivory',name:'象牙白小三角钢琴'}
 ];
 const cache=new Map();
 // One packed byte per vertex distinguishes satin, lacquer, brass and wood.
 // The campus has no environment map. Reflect a soft strip of sky across
 // polished surfaces as the instrument rolls, without a second render pass.
 const finish=new T.MeshStandardMaterial({vertexColors:true,roughness:.37,metalness:.09});
 finish.onBeforeCompile=s=>{
  const shared='varying vec4 pianoSurface;\n';
  s.vertexShader=shared+'attribute float polish;\n'+s.vertexShader.replace(
   '#include <begin_vertex>','#include <begin_vertex>\npianoSurface=vec4(position,polish);');
  s.fragmentShader=shared+s.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 p=pianoSurface.xyz;
   float coat=pianoSurface.w;
   if(coat>2.5){
    float grain=p.z*28.+p.y*21.+1.2*sin(p.x*2.+p.z*3.);
    outgoingLight*=1.+.06*sin(grain)+.04*sin(grain*2.3+p.x);
   }
   vec3 eye=normalize(vViewPosition);
   float sky=dot(reflect(-eye,normal),vec3(.31,.86,.4));
   float band=sky+.09*p.x+.075*p.y+.08*p.z;
   float glint=1.-smoothstep(.025,.15,abs(band-.6));
   float rim=1.-abs(dot(eye,normal));
   vec3 gleam=coat>1.5&&coat<2.5?vec3(.24,.16,.054):vec3(.042,.065,.105);
   outgoingLight+=gleam*(.055+.47*rim*rim+.54*glint)*(coat<.5?.13:1.);
   #include <opaque_fragment>`);
 };

 function build({id,name}){
  const piano=new T.Group();
  piano.name='空降'+name;piano.userData.pianoId=id;
  const unitBox=new T.BoxGeometry(),quat=new T.Quaternion(),v=new T.Vector3(),tint=new T.Color();
  function part(name,draw,rotate=new T.Quaternion(),pivot=[0,0,0]){
   const pos=[],normal=[],colors=[],polish=[],index=[];
   function add(g,color,x,y,z,q,w=1,d=1,h=1){
    const base=pos.length/3,{position:a,normal:b}=g.attributes;tint.setHex(color);
    const coat=color===gold||color===bright||color===bronze?2:
     color===wood||color===walnut||color===maple?3:
     color===ink||color===ivory||color===felt||color===shade?0:1;
    for(let i=0;i<a.count;i++){
     v.fromBufferAttribute(a,i);v.x*=w;v.y*=d;v.z*=h;
     if(q)v.applyQuaternion(q);
     pos.push(x+v.x,y+v.y,z+v.z);
     v.fromBufferAttribute(b,i);if(q)v.applyQuaternion(q);
     normal.push(Math.round(32767*v.x),Math.round(32767*v.y),Math.round(32767*v.z));
     colors.push(Math.round(65535*tint.r),Math.round(65535*tint.g),Math.round(65535*tint.b));
     polish.push(coat)
    }
    if(g.index)for(const i of g.index.array)index.push(base+i);
    else for(let j=0;j<a.count;j++)index.push(base+j)
   }
   const box=(color,x,y,z,w,d,h,rz=0)=>add(unitBox,color,x,y,z,
    rz?quat.setFromAxisAngle(Z,rz):null,w,d,h);
   function panel(color,outline,z,h,b=0,q=null,x=0,y=0){
    const shape=new T.Shape(outline.map(([x,y])=>new T.Vector2(x,y)));shape.closePath();
    const geo=new T.ExtrudeGeometry(shape,{depth:h-2*b,bevelEnabled:!!b,bevelSegments:1,bevelThickness:b,bevelSize:b});
    add(geo,color,x,y,z+b,q)
   }
   // A chamfered outline plus a light-catching bevel on both faces.
   function soft(color,x,y,z,w,d,h,r=.05){
    r=Math.min(r,w*.29,d*.29);
    const b=Math.min(h*.32,r*.5),a=w/2-b,l=d/2-b;
    panel(color,[[r-a,-l],[a-r,-l],[a,r-l],[a,l-r],[a-r,l],[r-a,l],[-a,l-r],[-a,r-l]],z-h/2,h,b,null,x,y)
   }
   function facade(color,outline,y,d,b=0){
    panel(color,outline,-b,d,b,quat.setFromAxisAngle(X,H),0,y-b)
   }
   function cheek(color,x,outline,w){
    panel(color,outline,-.034,w,.034,quat.setFromAxisAngle(new T.Vector3(1,1,1).normalize(),Math.PI*2/3),x-w/2+.034,0)
   }
   function rod(color,a,b,r,s=r,sides=8){
    v.fromArray(b).sub(new T.Vector3(...a));
    const g=new T.CylinderGeometry(s,r,v.length(),sides);
    add(g,color,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,quat.setFromUnitVectors(Y,v.normalize()))
   }
   draw({box,panel,rod,soft,facade,cheek});
   const geometry=new T.BufferGeometry();
   geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
   geometry.setAttribute('normal',new T.Int16BufferAttribute(normal,3,true));
   geometry.setAttribute('color',new T.Uint16BufferAttribute(colors,3,true));
   geometry.setAttribute('polish',new T.Uint8BufferAttribute(polish,1));
   geometry.setIndex(index);geometry.computeBoundingBox();
   const center=geometry.boundingBox.getCenter(new T.Vector3());
   geometry.translate(-center.x,-center.y,-center.z);
   geometry.computeBoundingSphere();
   const mesh=new T.Mesh(geometry,finish);
   mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;
   mesh.position.copy(center).sub(v.fromArray(pivot)).applyQuaternion(rotate).add(v);
   mesh.quaternion.copy(rotate);piano.add(mesh);
   return mesh
  }

  if(id==='upright')upright(part);
  else if(id==='stage')stage(part);
  else grand(part,id==='ivory');
  return piano
 }

 // Four banks share geometry in flight. Loose keys take over at contact.
 function keys(part,y,z=0,trim=gold){
  // Clones share the bevelled key geometry and still move independently.
  const first=part('琴键 1',({box,soft})=>{
   const base=-2.06;
   box(ink,base+.515,y+.042,z-.285,1.03,1.12,.15);
   box(trim,base+.515,y-.514,z-.298,1.026,.024,.04);
   box(felt,base+.515,y+.527,z-.046,1.03,.089,.078);
   for(let k=0;k<7;k++){
    const x=base+1.03*(k+.5)/7;
    soft(ivory,x,y,z-.124,.136,.988,.177,.019);
    if(k!==2&&k!==6)soft(black,x+.074,y+.223,z+.033,.092,.568,.15,.025)
   }
  });
  first.userData.looseKeys=true;
  for(let j=1;j<4;j++){
   const bank=first.clone();
   bank.name='琴键 '+(j+1);bank.position.x+=1.03*j;
   first.parent.add(bank)
  }
 }

 function grand(part,small){
  const body=small?0xfffbee:black,base=small?0xe9d2a8:ink,ridge=small?0xfffef4:edge;
  // Keep the bass side straight for the lid hinges. The lengths of the
  // treble strings follow the bend in the rim.
  const front=-1.72;
  const curve=small?[[-2.25,front],[-2.25,.64],[-2.18,1.01],[-2.02,1.32],[-1.76,1.54],
   [-1.43,1.68],[-1.04,1.72],[-.65,1.68],[-.32,1.55],[0,1.32],
   [.25,1.06],[.54,.84],[.87,.68],[1.37,.58],[1.82,.42],[2.05,.21],
   [2.21,-.08],[2.25,-.36],[2.25,front]]:
   [[-2.25,front],[-2.25,1.98],[-2.21,2.36],[-2.07,2.68],[-1.81,2.91],
   [-1.5,3.04],[-1.12,3.08],[-.77,3.03],[-.46,2.89],[-.19,2.65],[0,2.34],
   [.13,1.97],[.25,1.49],[.46,1.09],[.73,.84],[1.14,.68],[1.62,.57],[1.92,.44],
   [2.12,.24],[2.22,0],[2.25,-.26],[2.25,front]];
  function tail(x){
   const i=curve.findIndex(p=>p[0]>=x),[a,b]=curve[i-1],[c,d]=curve[i];
   return b+(d-b)*(x-a)/(c-a)
  }
  for(const side of [-1,1]){
   part(side<0?'低音弦列':'高音弦列',({panel,box,rod,soft,cheek})=>{
    const seam=small?9:10;
    const arc=side<0?curve.slice(0,seam+1):curve.slice(seam);
    const outline=side<0?[...arc,[0,front]]:[[0,front],...arc];
    const inset=arc.map(([x,y])=>[x*.925,y*.935]);
    const rim=[...arc,...[...inset].reverse()];
    panel(body,outline,-.54,.58,.027);
    // Inset soundboard and ribs are visible during the tumble.
    const board=outline.map(([x,y])=>[x*.891,y*.925]);
    panel(small?0xc27d41:0x9c522c,board,-.552,.034);
    for(let i=0;i<4;i++){
     const u=(.14+.524*i)*side,t=tail(u/.89)*.92-.079;
     box(small?body:edge,u,(t-1.524)/2,-.594,.106,t+1.524,.094);
     box(gold,u,(t-1.482)/2,-.646,.028,t+1.398,.017)
    }
    panel(bronze,outline,.04,.048);
    panel(0x793317,outline,.088,.025);
    panel(body,rim,.113,.285,.028);
    panel(gold,rim,.398,.026);
    // A gilded bottom rail and a fine highlight on the outer lacquer.
    panel(gold,outline.map(([x,y])=>[x*1.022,y*1.022]),-.485,.039);
    panel(ridge,rim.map(([x,y])=>[x*1.016,y*1.016]),.318,.041);
    if(side<0){
     rod(base,[-2.167,-1.7,.451],[-2.167,small?.75:2.1,.451],.071);
     for(const y of small?[-1.45,-.5,.34]:[-1.49,.07,1.79])
      rod(gold,[-2.167,y,.451],[-2.167,y+.245,.451],.076)
    }
    for(let i=0;i<16;i++){
     const x=side*(.088+i*.121),y=tail(x/.925)*.935-.15;
     box(i%3?gold:bright,x,(y-1.44)/2,.166,.024,y+1.44,.029);
     box(felt,x,y,.152,.12,.105,.048);
     if(i===0||i===7||i===15){
      const px=i===0?.035*side:x;
      box(gold,px,(y-1.5)/2,.22,i===0?.07:.12,y+1.5,.145);
      box(bright,px,(y-1.5)/2,.299,.033,y+1.5,.014)
     }
    }
    soft(gold,side*1.03,-1.43,.2,2.06,.215,.153);
    if(!small){
     const a=side<0?1.72:.465;
     for(const i of [0,1]){
      rod(i?bright:gold,[side*1.83,-1.39,.29+i*.05],[side*.49,a,.27+i*.05],i?.03:.068)
     }
     for(const u of [.55,1.55]){
      const px=u*side;
      rod(gold,[px,-1.085,.178],[px,-1.085,.247],.151,.151,16);
      rod(ink,[px,-1.085,.245],[px,-1.085,.261],.096,.096,16)
     }
    }
    for(let j=0;j<8;j++){
     const x=(.15+.24*j)*side;
     rod(ink,[x,-1.42,.27],[x,-1.42,.304],.046,.046,6)
    }
    // Case cheeks frame the keyboard. Legs attach to each front corner.
    const x=2.186*side;
    cheek(body,x,[[-2.814,-.429],[-2.814,-.054],[-2.763,.009],[-2.67,.044],
     [-2.49,.061],[-2.355,.115],[-2.226,.239],[-2.09,.297],[-1.94,.313],
     [-1.69,.313],[-1.69,-.429]],.235);
    rod(gold,[x,-2.825,-.128],[x,-2.855,-.128],.064,.064,8);
    soft(gold,x,-2.272,-.297,.257,1.166,.043,.042);
    box(small?black:ink,side*1.04,-1.7,-.037,2.08,.155,.727);
    box(bright,side*1.04,-1.704,.34,2.08,.164,.03);
    box(gold,side*1.17,-1.783,.14,1.63,.018,.027);
    rod(gold,[side*.164,-1.766,.147],[side*.164,-1.802,.147],.086,.086,4);
    soft(body,side*1.125,-2.223,-.452,2.25,1.306,.172,.068);
    box(gold,side*1.093,-2.87,-.455,2.186,.022,.027);
    box(base,side*1.113,-2.355,-.553,2.136,.85,.057)
   })
  }
  keys(part,-2.35);
  if(small)ivoryLid(part,curve);
  else raisedLid(part,curve,front);
  for(const [x,y] of [[-1.984,-2.031],[1.984,-2.031],[-1.07,small?1.24:2.575]]){
   part('琴腿',({soft,rod})=>{
    soft(body,x,y,-.657,.496,.496,.27,.089);
    soft(gold,x,y,-.792,.433,.433,.081,.068);
    if(small){
     rod(body,[x,y,-2.067],[x,y,-1.265],.116,.18);
     rod(gold,[x,y,-1.29],[x,y,-1.205],.179,.205);
     rod(body,[x,y,-1.205],[x,y,-.947],.176,.267);
     rod(body,[x,y,-.947],[x,y,-.811],.267,.17)
    }else{
     rod(body,[x,y,-2.067],[x,y,-.813],.135,.248,12);
     rod(ridge,[x,y,-1.081],[x,y,-.936],.222,.252,12);
     rod(bright,[x,y,-1.106],[x,y,-1.064],.228,.229,12)
    }
    rod(gold,[x,y,-2.2],[x,y,-2.009],.149,.139);
    rod(ink,[x-.099,y,-2.286],[x+.099,y,-2.286],.15,.15,10);
    rod(bright,[x-.115,y,-2.286],[x+.115,y,-2.286],.089,.089,10)
   })
  }
  part('踏板',({soft,rod})=>{
   for(const s of [-1,1]){
    const x=s*.25;
    rod(body,[x,-1.702,-2.095],[x,-1.702,-.526],.088,.107);
    rod(gold,[x*.66,-1.702,-2.066],[x*.66,-1.702,-.535],.034);
    for(const z of [-1.954,-.762])rod(gold,[x,-1.702,z],[x,-1.702,z+.067],.108);
    rod(body,[x,-1.661,-1.983],[x,-.818,-.53],.048)
   }
   soft(body,0,-1.68,-2.122,.864,.344,.242);
   soft(gold,0,-1.68,-2.248,.893,.345,.053);
   for(const x of [-.251,0,.251]){
    rod(bronze,[x,-1.799,-2.128],[x,-2.109,-2.128],.052);
    soft(gold,x,-2.174,-2.128,.168,.309,.109,.048)
   }
  })
 }

 function raisedLid(part,curve,front){
  const angle=-.9,hinge=[-2.17,0,.455];
  part('琴盖',({panel,box,rod})=>{
   const contour=k=>curve.map(([x,y])=>[x*.965*k,y*k]);
   panel(black,contour(1),.464,.135,.032);
   panel(gold,contour(1.026),.51,.036);
   panel(gold,contour(.932),.451,.016);
   panel(black,contour(.907),.437,.019);
   // The underside faces the player. A brass sunburst echoes the ivory crest.
   const cx=-.627,cy=-.354;
   for(let i=0;i<12;i++){
    const a=i*Math.PI/6,d=i%2?.49:.651;
    box(gold,cx+d*Math.cos(a),cy+d*Math.sin(a),.424,2*d-.488,.04,.026,a)
   }
   rod(gold,[cx,cy,.409],[cx,cy,.442],.369,.369,20);
   rod(edge,[cx,cy,.394],[cx,cy,.411],.287,.287,20);
   rod(bright,[cx,cy,.373],[cx,cy,.397],.206,.206,4);
   box(glint,0,front+.105,.602,4.237,.053,.011);
   panel(gold,contour(.936),.597,.011);
   panel(black,contour(.914),.606,.006);
   for(const s of [-1,1]){
    const x=-.74+s*.324,y=.15+s*.078;
    rod(gold,[x,y,.608],[x,y,.63],.192,.192,16);
    box(gold,x+.156,y+.405,.619,.111,.813,.024)
   }
   box(gold,-.58,.927,.619,.772,.211,.026,.236)
  },new T.Quaternion().setFromAxisAngle(Y,angle),hinge);
  const a=new T.Vector3(2.155,-.62,.422);
  const pivot=new T.Vector3(...hinge);
  const b=new T.Vector3(1.18,-.62,.448).sub(pivot).applyAxisAngle(Y,angle).add(pivot);
  const length=a.distanceTo(b),dir=b.clone().sub(a).normalize();
  part('撑杆',({rod})=>{
   rod(black,a.toArray(),[a.x,a.y,a.z+length],.069,.047);
   for(const h of [.118,length-.118])
    rod(gold,[a.x,a.y,a.z+h-.116],[a.x,a.y,a.z+h+.116],.077)
  },new T.Quaternion().setFromUnitVectors(Z,dir),a.toArray())
 }

 function ivoryLid(part,curve){
  // A closed, compact lid. Its inlay remains visible from the plane.
  part('星纹琴盖',({panel,rod,box})=>{
   const contour=k=>curve.map(([x,y])=>[x*k,y*k]);
   panel(black,contour(.999),.424,.061);
   panel(ivory,contour(.999),.485,.157,.039);
   panel(gold,contour(1.023),.538,.046);
   panel(gold,contour(.944),.642,.011);
   panel(ivory,contour(.922),.653,.009);
   const cx=-.41,cy=-.065;
   for(const [r,z,c] of [[.65,.662,gold],[.574,.677,0x124357]])
    rod(c,[cx,cy,z],[cx,cy,z+.015],r,r,32);
   const star=[];
   for(let i=0;i<16;i++){
    const a=i*Math.PI/8,r=i%2?.192:i%4?.334:.537;
    star.push([cx+Math.cos(a)*r,cy+Math.sin(a)*r])
   }
   panel(gold,star,.692,.014);
   box(ivory,cx,cy,.716,.174,.174,.022,H/2);
   for(const s of [-1,1]){
    box(gold,cx+s*.977,cy,.677,.754,.052,.024);
    box(gold,cx+s*1.38,cy,.677,.157,.157,.024,H/2)
   }
  });
  // Open-work music desk, tilted backwards on its own hinge.
  const y=-1.352,z=.666;
  part('镂空谱架',({soft,rod,facade})=>{
   soft(0x124357,0,y,z+.032,2.36,.288,.086);
   soft(gold,0,y-.113,z+.075,2.4,.083,.095);
   const arch=[[-1.16,.57],[-.82,.633],[-.43,.758],[0,.824],[.43,.758],[.82,.633],[1.16,.57]];
   const rail=arch.map(([x,u])=>[x,z+u-.13]);
   facade(ivory,[...rail,...arch.slice().reverse().map(([x,u])=>[x,z+u-.035])],y+.068,.136,.03);
   facade(gold,[...rail,...rail.slice().reverse().map(([x,v])=>[x,v+.041])],y-.069,.025);
   for(const s of [-1,1]){
    rod(ivory,[s*.843,y,z+.09],[s*1.034,y,z+.52],.07,.088);
    for(const x of [.374,.723])rod(gold,[s*x*.43,y,z+.063],[s*x,y,z+.739-.218*x],.032,.049)
   }
   rod(gold,[0,y,z+.08],[0,y,z+.724],.054);
   rod(gold,[0,y-.079,z+.422],[0,y+.079,z+.422],.239,.239,16);
   rod(0x124357,[0,y-.093,z+.422],[0,y+.093,z+.422],.179,.179,16);
   rod(bright,[0,y-.11,z+.422],[0,y+.11,z+.422],.113,.113,4)
  },new T.Quaternion().setFromAxisAngle(X,-.265),[0,y,z])
 }

 function upright(part){
  keys(part,-.67);
  part('背架与音板',({box,rod,soft})=>{
   box(walnut,0,.398,-.105,4.3,.812,4.218);
   box(maple,0,.82,-.095,4.32,.06,3.95);
   for(const z of [-2.12,1.92])box(shade,0,.902,z,4.38,.18,.228);
   for(const x of [-1.9,-.95,0,.95,1.9]){
    soft(walnut,x,.915,-.095,.228,.19,3.906);
    for(const z of [-1.848,1.66])rod(gold,[x,1,z],[x,1.024,z],.049)
   }
   for(const s of [-1,1]){
    const x=s*2.212;
    soft(wood,x,.422,-.103,.26,1.178,4.22,.074);
    for(const f of [.35,1.3])
     rod(walnut,[s*f,.889,-1.827],[s*(f+.76),.889,1.722],.066);
    box(walnut,s*2.35,.422,-.105,.035,.935,3.842);
    box(wood,s*2.369,.422,-.105,.035,.804,3.712);
    box(maple,x,-.173,-.096,.145,.052,4.18)
   }
  });
  part('底门与踏板',({box,soft,rod,facade})=>{
   soft(shade,0,.399,-2.262,4.63,1.146,.332,.093);
   soft(maple,0,.399,-2.33,4.66,1.147,.066);
   box(walnut,0,-.047,-1.328,4.176,.158,1.656);
   box(wood,0,-.135,-1.334,3.985,.056,1.34);
   box(maple,0,-.173,-1.343,3.815,.042,1.2);
   box(walnut,0,-.202,-1.343,3.73,.035,1.108);
   // Carved fan and fluting on the lower door.
   for(const s of [-1,1]){
    for(const j of [0,1,2]){
     const a=1.34-.207*j;
     facade(wood,[[s*.39,-1.33],[s*(a+.33),-1.33+.132*j],[s*(a+.41),-1.271+.132*j],[s*.47,-1.274]],-.219,.021)
    }
    rod(gold,[s*.358,-.241,-1.743],[s*.358,-.241,-.962],.023)
   }
   rod(maple,[0,-.219,-1.343],[0,-.25,-1.343],.316,.316,4);
   rod(walnut,[0,-.247,-1.343],[0,-.277,-1.343],.249,.249,4);
   rod(gold,[0,-.273,-1.343],[0,-.304,-1.343],.124,.124,4);
   box(gold,0,-.185,-2.093,4.293,.044,.049);
   box(shade,0,-.247,-2.098,1.24,.124,.298);
   for(const x of [-.288,0,.288]){
    box(bronze,x,-.462,-2.101,.113,.423,.113);
    soft(gold,x,-.735,-2.095,.196,.302,.134,.055)
   }
  });
  for(const s of [-1,1]){
   const x=s*2.178;
   part('前立柱',({box,rod,soft})=>{
    soft(walnut,x,-.674,-2.23,.366,1.198,.292,.093);
    soft(wood,x,-.692,-2.094,.326,1.112,.074);
    box(shade,x,-1.042,-2.401,.302,.372,.07);
    box(gold,x,-1.272,-2.202,.269,.037,.044);
    rod(walnut,[x,-.975,-2.06],[x,-.975,-.54],.119,.138);
    for(const z of [-1.921,-.988]){
     rod(wood,[x,-.975,z-.136],[x,-.975,z+.062],.122,.192);
     rod(maple,[x,-.975,z+.062],[x,-.975,z+.167],.192,.121);
     rod(gold,[x,-.975,z+.156],[x,-.975,z+.207],.148)
    }
    soft(walnut,x,-.922,-.67,.307,.402,.26)
   })
  }
  part('键床',({box,cheek,soft,rod})=>{
   soft(walnut,0,-.667,-.46,4.736,1.206,.212,.079);
   box(maple,0,-1.276,-.424,4.703,.033,.043);
   for(const s of [-1,1]){
    cheek(wood,s*2.214,[[-1.232,-.324],[-1.232,-.085],[-1.197,.006],[-1.108,.064],
     [-.811,.08],[-.631,.143],[-.473,.298],[-.382,.464],[-.17,.52],[-.11,.516],[-.11,-.324]],.302);
    rod(gold,[s*2.214,-1.257,-.134],[s*2.214,-1.287,-.134],.087,.087,4)
   }
  });
  part('上门',({box,rod,facade})=>{
   box(shade,0,-.068,1.012,4.178,.147,2.042);
   box(wood,0,-.174,1.121,4.156,.116,1.66);
   box(maple,0,-.257,1.811,4.176,.079,.082);
   box(gold,0,-.24,.357,4.167,.052,.048);
   for(const s of [-1,1]){
    const x=s*1.617;
    for(const [u,r,c] of [[0,1,walnut],[.038,.89,maple],[.075,.81,shade]]){
     const arch=[[-.36,-.557],[-.36,.258],[-.33,.397],[-.249,.504],[-.12,.582],
      [0,.599],[.12,.582],[.249,.504],[.33,.397],[.36,.258],[.36,-.557]];
     facade(c,arch.map(([a,b])=>[x+a*r,1.061+b*r]),-.232-u,.042,.017)
    }
    for(let j=-2;j<=2;j++){
     const h=.372-.046*Math.abs(j);
     rod(j===0?gold:maple,[x+j*.079,-.355,1.058-h],[x+j*.079,-.355,1.058+h],.021)
    }
    rod(gold,[x,-.368,1.058],[x,-.407,1.058],.175,.175,4);
    rod(walnut,[x,-.404,1.058],[x,-.433,1.058],.095,.095,4)
   }
  });
  part('顶盖',({soft})=>{
   soft(walnut,0,.36,2.022,4.769,1.384,.154,.113);
   soft(gold,0,.36,2.099,4.79,1.406,.037,.12);
   soft(wood,0,.36,2.169,4.882,1.484,.121,.134);
   soft(maple,0,.36,2.232,4.743,1.369,.047,.112);
   soft(walnut,0,.36,2.259,4.627,1.241,.038,.097)
  });
  // An open book with loose graphic marks; its rack falls as one piece.
  part('谱架与曲谱',({box,soft,facade})=>{
   soft(walnut,0,-.342,.388,2.376,.337,.144);
   box(gold,0,-.49,.457,2.368,.058,.091);
   box(shade,0,-.297,.998,2.106,.095,1.127);
   for(const s of [-1,1]){
    const x=.49*s;
    facade(ivory,[[.02,.475],[.398,.525],[.965,.495],[.965,1.524],[.53,1.576],[.362,1.576],
     [.169,1.557],[.02,1.505]].map(([a,b])=>[s*a,b]),-.341,.081,.017);
    for(let i=0;i<4;i++){
     const z=.699+i*.192;
     for(let j=0;j<2;j++)box(glint,x,-.425,z+.05*j,.739,.012,.014);
     for(let j=0;j<4;j++){
      const u=x+(j-1.5)*.192,v=z+.042*((i+j+j*i)%3);
      box(ink,u,-.436,v,.066,.016,.041);
      box(ink,u+.025,-.437,v+.034,.018,.016,.096)
     }
    }
    box(walnut,x,-.429,1.414,.42,.028,.042)
   }
  },new T.Quaternion().setFromAxisAngle(X,-.076),[0,-.349,.465])
 }

 function stage(part){
  const scarlet=0xf1292d,wine=0x85172a,coral=0xff6545,led=0x30edff,silver=0xb0cdde;
  const reach=1.483,rise=.846,z=-1.444,len=2*Math.hypot(reach,rise);
  function tube(rod,x,h,r){
   rod(black,[x,-.833,h],[x,.833,h],.105);
   for(const d of [-1,1]){
    rod(scarlet,[x,d*.58,h],[x,d*.66,h],r-.007);
    rod(ink,[x,d*.66,h],[x,d*.927,h],r);
    rod(glint,[x,d*.927,h],[x,d*.934,h],r*.58)
   }
  }
  keys(part,-.565,0,scarlet);
  part('电钢琴底座',({box,rod,soft})=>{
   soft(black,0,-.051,-.42,4.731,2.085,.133,.112);
   soft(edge,0,-.048,-.496,2.4,1.748,.061,.11);
   for(const side of [-1,1]){
    soft(black,side*.584,-.05,-.537,.956,1.447,.037);
    for(let i=-3;i<=3;i++)box(glint,side*.584,i*.17-.062,-.56,.685,.052,.019)
   }
   box(wine,0,-1.091,-.413,4.691,.024,.083);
   box(wine,0,.454,-.097,4.185,1.033,.542);
   box(scarlet,0,.974,-.094,4.171,.061,.496);
   for(const s of [-1,1]){
    tube(rod,s*reach,z+rise,.114);
    const x=s*1.493;
    box(black,x,1.005,-.092,.882,.051,.297);
    for(let j=-1;j<2;j++){
     const u=x+j*.24;
     rod(silver,[u,1.031,-.092],[u,1.058,-.092],.084);
     rod(ink,[u,1.058,-.092],[u,1.064,-.092],.052)
    }
   }
  });
  for(const s of [-1,1]){
   const x=s*2.263;
   part('红漆侧板',({box,cheek,rod})=>{
    cheek(scarlet,x,[[-1.067,-.321],[-1.067,.033],[-1.02,.115],[-.891,.153],
     [-.385,.185],[-.163,.299],[-.055,.331],[.853,.331],[.94,.274],
     [.975,.174],[.975,-.292],[.898,-.394],[-.955,-.394]],.392);
    box(wine,x+s*.201,-.054,-.197,.027,1.893,.18);
    box(silver,x+s*.21,-.054,-.151,.026,1.888,.038);
    for(const y of [-.889,.785])
     rod(silver,[x+s*.191,y,-.009],[x+s*.219,y,-.009],.051);
    for(const y of [.245,.421,.597])box(wine,x+s*.197,y,.095,.015,.07,.194);
    rod(ink,[x,-1.085,-.095],[x,-1.112,-.095],.079);
    rod(led,[x,-1.112,-.095],[x,-1.125,-.095],.048)
   })
  }
  part('混音面板',({box,rod,soft})=>{
   soft(scarlet,0,.466,.211,4.202,1.072,.161,.076);
   box(coral,0,.934,.298,4.226,.047,.027);
   box(black,0,-.041,.106,4.135,.075,.213);
   for(const s of [-1,1]){
    const x=s*1.672;
    soft(wine,x,.451,.299,.705,.797,.027,.083);
    for(const [r,z,c] of [[.324,.334,ink],[.292,.347,glint],[.263,.358,black],[.128,.378,edge],[.093,.395,ink]])
     rod(c,[x,.454,z-.027],[x,.454,z],r,r,20);
    for(let j=-2;j<=2;j++)box(ink,x,.454+.099*j,.405,.54-.053*Math.abs(j),.029,.024);
    soft(black,s*.87,.451,.298,.791,.79,.031)
   }
   // The LCD, faders and grouped buttons read from above without textures.
   soft(ink,0,.548,.303,.799,.582,.044);
   box(led,0,.548,.334,.67,.462,.029);
   for(let i=0;i<6;i++){
    const h=[.147,.237,.33,.143,.222,.1][i];
    box(black,-.243+i*.097,.374+h*.5,.357,.066,h,.022);
    box(i===1?gold:ivory,-.328+i*.131,.135,.327,.102,.116,.065)
   }
   for(let i=0;i<4;i++){
    const x=-1.139+.176*i;
    box(glint,x,.452,.321,.045,.591,.023);
    const y=[.57,.391,.488,.27][i];
    soft(i===3?scarlet:ivory,x,y,.365,.119,.158,.091,.023);
    box(ink,x,y,.413,.087,.03,.014);
    box(i%2?led:gold,-x,.17,.349,.121,.111,.065)
   }
   for(const x of [.696,1.047]){
    rod(silver,[x,.542,.31],[x,.542,.352],.154,.154,12);
    rod(ink,[x,.542,.35],[x,.542,.482],.125,.115,12);
    box(ivory,x,.607,.483,.03,.085,.019)
   }
  });
  // Keep each diagonal centred along its own collider axis as it tumbles.
  for(const s of [-1,1]){
   const x=s*reach,y=s*.122;
   part('交叉支架',({soft,box})=>{
    soft(black,0,y,z,.218,.215,len,.055);
    box(glint,.056,y-.103,z,.035,.021,len-.065);
    for(const d of [-1,1]){
     soft(scarlet,0,y,z+d*(len*.5-.172),.237,.237,.129,.052);
     soft(silver,0,y,z+d*(len*.5-.277),.226,.226,.045,.052)
    }
   },new T.Quaternion().setFromAxisAngle(Y,s*Math.atan2(reach,rise)),[0,y,z]);
   part('脚管',({rod})=>tube(rod,-x,z-rise,.146))
  }
  part('支架调节轮',({rod})=>{
   rod(black,[0,-.274,z],[0,.274,z],.266,.266,12);
   for(const s of [-1,1]){
    rod(scarlet,[0,s*.274,z],[0,s*.314,z],.213,.213,12);
    rod(silver,[0,s*.314,z],[0,s*.373,z],.133,.133,6);
    rod(ink,[0,s*.372,z],[0,s*.384,z],.078,.078,6)
   }
  })
 }

 function create(id=models[0].id){
  const spec=models.find(m=>m.id===id)||models[0];
  if(!cache.has(spec.id))cache.set(spec.id,build(spec));
  return cache.get(spec.id).clone()
 }
 function breakApart(piano){
  piano.updateWorldMatrix(true,true);
  // The keyboard shatters into the individual keys in pianoFX. Do not
  // leave four complete keyboard banks sitting beside those same keys.
  const parts=piano.children.filter(piece=>!piece.userData.looseKeys);
  for(const piece of parts){
   piece.userData.pianoPart=true;
   piece.matrixWorld.decompose(piece.position,piece.quaternion,piece.scale);
   piano.remove(piece);piece.updateMatrixWorld(true)
  }
  return parts
 }
 return {models,create,breakApart}
})();
