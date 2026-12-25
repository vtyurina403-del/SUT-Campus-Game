'use strict';
// Gate lawns, campus wayfinding and shopfronts. Collision, ray picking and
// breakage share a local frame. The existing building behind a shop stays intact.
const signs=(()=>{
 const items=[],art=new Map(),bins=new Map(),pieces=[];
 const shapes=[new T.BoxGeometry(),new T.CylinderGeometry(.5,.5,1,12),new T.SphereGeometry(.5,10,6)];
 const steel=new T.MeshLambertMaterial(),dummy=new T.Object3D(),color=new T.Color();
 const lit=new T.MeshBasicMaterial(),sides=[-1,1];
 const shops=[
  ['早班咖啡','MORNING COFFEE','#0a685d','#e9bb76'],
  ['麦穗烘焙','WHEAT BAKERY','#d15e3e','#ffd891'],
  ['拾光书店','PAPER & INK','#334778','#b6dedd'],
  ['九号便利','NO. 09 MART','#167b99','#fbea79'],
  ['巷口面馆','NOODLE BAR','#b23934','#ffdf92'],
  ['小满花房','FLOWER STUDIO','#51774c','#f5c8ba'],
  ['星河唱片','VINYL RECORDS','#573f6c','#f9b887']
 ];
 function artwork(id,w,h,draw,transparent=false){
  if(!art.has(id)){
   const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
   const g=canvas.getContext('2d');
   function rect(x,y,a,b,c){g.fillStyle=c;g.fillRect(x,y,a,b)}
   function text(str,x,y,size,c,align='left',weight=800){
    g.fillStyle=c;g.textAlign=align;g.textBaseline='middle';
    g.font=weight+' '+size+'px "Microsoft YaHei", "Noto Sans SC", sans-serif';
    g.fillText(str,x,y)
   }
   function poly(c,...p){
    g.fillStyle=c;g.beginPath();g.moveTo(p[0],p[1]);
    for(let j=2;j<p.length;j+=2)g.lineTo(p[j],p[j+1]);g.closePath();g.fill()
   }
   draw(g,rect,text,poly);
   const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
   art.set(id,new T.MeshBasicMaterial({map,transparent,depthWrite:!transparent}))
  }
  return art.get(id)
 }
 const bin=(x,y)=>Math.floor(x/8)+256*Math.floor(y/8);
 function fixture(x,y,angle,kind='road',depth=0){
  const root=new T.Group(),parts=[[],[],[],[]];
  root.position.set(x,y,height(x,y));root.rotation.z=angle*PI/180;
  const c=cos(root.rotation.z),s=sin(root.rotation.z);
  function box(x,y,z,w,d,h,col,rx=0,ry=0,rz=0,t=0){parts[t].push([x,y-depth,z,w,d,h,col,rx,ry,rz])}
  function lamp(x,y,z,w,d,h,col,rx=0){box(x,y,z,w,d,h,col,rx,0,0,3)}
  function drum(x,y,z,r,h,col,rx=PI/2){box(x,y,z,r*2,h,r*2,col,rx,0,0,1)}
  function ball(x,y,z,w,d,h,col){box(x,y,z,w,d,h,col,0,0,0,2)}
  function panel(material,d,z,w,h,reverse=false,u=0,turn=0){
   const face=new T.Mesh(new T.PlaneGeometry(w,h),material);
   face.rotation.set(PI*.5,0,(reverse?PI:0)+turn,'ZXY');
   face.position.set(u,d-depth,z);root.add(face);
   return face
  }
  function finish(artwork,paint){
   for(let t=0;t<parts.length;t++){
    const data=parts[t];if(!data.length)continue;
    const mesh=new T.InstancedMesh(shapes[t%3],t===3?lit:steel,data.length);
    data.forEach(([u,v,z,w,d,h,col,rx,ry,rz],i)=>{
     dummy.position.set(u,v,z);dummy.rotation.set(rx,ry,rz,'ZXY');dummy.scale.set(w,d,h);dummy.updateMatrix();
     mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,color.set(col))
    });
    mesh.castShadow=mesh.receiveShadow=t!==3;root.add(mesh)
   }
   scene.add(root);root.updateMatrixWorld(true);
   const base=root.position.z;
   const item={x,y,kind,root,c,s,depth,base,artwork,paint,broken:false,
    bounds:new T.Box3().setFromObject(root).getBoundingSphere(new T.Sphere())};
   items.push(item);
   if(kind==='board'&&x===letter.x&&y===letter.y)letter.init(item);
   function register(u,v,w,d){
    const xx=x+c*u-s*v,yy=y+s*u+c*v;
    const halfX=abs(c)*w+abs(s)*d,halfY=abs(s)*w+abs(c)*d;
    const shape={item,xx,yy,w,d};
    for(let a=Math.floor((xx-halfX)/8);a<=Math.floor((xx+halfX)/8);a++)
     for(let b=Math.floor((yy-halfY)/8);b<=Math.floor((yy+halfY)/8);b++){
      const key=a+b*256;if(!bins.has(key))bins.set(key,[]);bins.get(key).push(shape)
     }
   }
   if(kind==='board')for(const sign of sides)register(sign*5.3,0,.75,.75);
   else if(kind==='wall')register(0,0,2.19,.186);
   else if(kind==='shop')register(0,-depth*.5-.575,3.79,.575+depth*.5);
   else register(0,0,.19,.19);
   return item
  }
  return {box,lamp,drum,ball,panel,finish}
 }
 function road(x,y,rotation,a,b){
  const {box,panel,finish}=fixture(x,y,rotation);
  box(0,0,.16,.5,.5,.32,0xa8a79b);box(0,0,2,.155,.155,3.9,0x283c48);
  box(0,0,.46,.18,.18,.09,0xffbc3d);box(0,0,4.02,.22,.22,.12,0xffbc3d);
  box(0,0,3.13,3.55,.23,1.63,0xe9e9d8);
  for(let back=0;back<2;back++){
   const mat=artwork(a+b+back,720,320,(g,r,t,p)=>{
    r(0,0,720,320,'#173549');r(0,0,720,156,'#136256');
    for(const [j,line] of [a,b].entries()){
     const cy=80+160*j;
     t(line[0],173,cy-15,70,'#fff5d9');
     t(line[1],176,cy+42,25,'#b7efe6');
     g.save();g.translate(83,cy);g.rotate((line[2]+2*back)*PI*.5);
     p('#fff6dc',0,-57,50,-5,34,11,12,-11,12,52,-12,52,-12,-11,-34,11,-50,-5);g.restore()
    }
    r(0,156,720,5,'#e9e9d8')
   });
   panel(mat,back?.119:-.119,3.13,3.46,1.53,!!back)
  }
  finish(null,0x245c65)
 }
 // Original illustrated tenants of the three gate streets. Each board faces
 // the gate across the junction, with a second printed face for passing traffic.
 function poster(x,y,rotation,k){
  const {box,panel,finish,drum,lamp}=fixture(x,y,rotation,'board');
  const [gate,headline,punch,ground,ink,hot,paper]=[
   ['东门','旺铺招租','接住这泼天的富贵！','#ffcc31','#36262e','#de3623','#fff4d8'],
   ['南门','广告位长期招租','主打一个显眼！','#fa573a','#42192b','#ffc930','#fff2dc'],
   ['北门','商铺长期招商','这也太香了吧！','#068b7f','#103b44','#ffbe28','#fff3d1']
  ][k]||['金鳞','','','#16314c'];
  const ad=artwork(gate,1536,672,(g,r,t,p)=>{
   if(k===3)return letter.face(g,r,t,p);
   const dark='#30232b',white='#fff8e9',blush='#ff9588',leaf='#36a77f';
   function oval(u,v,w,h,c,outline=0,a=0){
    g.fillStyle=c;g.beginPath();g.ellipse(u,v,w,h,a,0,PI*2);g.fill();
    if(outline){g.lineWidth=outline;g.strokeStyle=dark;g.stroke()}
   }
   function rect(u,v,w,h,radius,c){
    g.fillStyle=c;g.beginPath();g.roundRect(u,v,w,h,radius);g.fill()
   }
   function stroke(path,w=11,col=dark){
    g.lineJoin=g.lineCap='round';g.lineWidth=w;g.strokeStyle=col;g.stroke(new Path2D(path))
   }
   function twinkle(u,v,w,c){p(c,u,v-w,u+.22*w,v-.22*w,u+w,v,u+.22*w,v+.22*w,u,v+w,u-.22*w,v+.22*w,u-w,v,u-.22*w,v-.22*w)}
   r(0,0,1536,672,ground);
   g.save();g.translate(1260,448);g.globalAlpha=.13;
   for(let n=0;n<18;n++){g.rotate(PI/9);p(white,0,0,950,0,950,124)}g.restore();
   rect(56,58,353,85,42,ink);t(gate+' · 商业街',232,101,49,paper,'center',900);
   for(let j=0;j<4;j++)p(ink,449+j*47,68,475+j*47,68,444+j*47,134,418+j*47,134);
   g.save();g.translate(48,342);g.rotate(-.044);g.transform(1,0,-.092,1,0,0);
   g.font='1000 '+(k===1?141:k===2?163:231)+'px "Microsoft YaHei","Noto Sans SC",sans-serif';
   g.textAlign='left';g.textBaseline='middle';g.lineJoin='round';
   g.lineWidth=33;g.strokeStyle=ink;g.strokeText(headline,0,14);
   g.lineWidth=23;g.strokeText(headline,0,0);
   g.fillStyle=k===0?hot:paper;g.fillText(headline,0,0);
   g.strokeStyle=k===0?hot:paper;g.lineWidth=4;g.strokeText(headline,0,0);
   g.restore();
   g.save();g.translate(72,497);g.rotate(-.042);
   rect(0,0,849,113,20,k===0?paper:hot);
   p(k===0?paper:hot,835,21,923,-4,836,78);
   t(punch,423,60,72,ink,'center',900);g.restore();
   twinkle(883,105,54,paper);twinkle(944,53,22,ink);
   // A lucky cat with oversized glasses, an enthusiastic chicken and a
   // sleepy capybara with a bun. Strong outlines read at driving distance.
   g.save();g.translate(1261,411);g.rotate(-.088);
   oval(0,148,239,200,paper,13);
   if(k===0){
    for(const s of sides){
     g.save();g.scale(s,1);g.rotate(.2);
     p(dark,22,-155,135,-337,215,-65);p('#ff9730',37,-147,132,-305,199,-78);
     p(blush,77,-138,133,-255,170,-116);g.restore()
    }
    oval(0,-40,211,181,'#ff9730',14);
    oval(0,28,176,108,white);
    for(const u of [-55,0,55])oval(u,-180,14,34,'#d15523');
    for(const s of sides){
     g.save();g.scale(s,1);
     rect(8,-106,181,106,35,dark);p('#829ad3',47,-92,80,-92,144,-17,111,-17);
     p('#c4eef9',97,-92,115,-92,165,-32,147,-32);oval(144,40,35,16,blush);
     stroke('M0 31 Q38 73 68 31',12);g.restore()
    }
    rect(-20,-91,40,18,3,dark);oval(0,15,19,12,dark);
    stroke('M-132 113 Q0 177 132 113',26,hot);
    oval(0,161,48,48,'#ffd52e',10);t('财',1,159,56,dark,'center');
    oval(-191,130,61,73,white,12,-.21);oval(-191,147,27,19,blush);
    for(const u of [-220,-196,-173])oval(u,106,10,12,blush);
    twinkle(169,-113,64,white)
   }else if(k===1){
    for(const [u,v,a] of [[-64,-225,-.66],[6,-249,.04],[80,-213,.74]])oval(u,v,53,69,'#e9362e',12,a);
    oval(0,-25,198,192,white,14);
    for(const s of sides){
     oval(84*s,-53,61,72,white,11);
     oval(65*s,-43,26,36,dark);oval(65*s-9,-59,8,12,white);
     oval(150*s,32,29,14,blush)
    }
    oval(0,75,59,39,'#e93226',10);oval(0,29,97,42,hot,10);
    stroke('M-64 31 Q-15 57 63 32',9);
    oval(-185,114,57,106,white,12,.33);oval(187,143,52,84,white,12,-.41);
    twinkle(-162,-198,42,paper);twinkle(169,-158,33,hot)
   }else{
    for(const s of sides)oval(s*128,-145,53,66,'#9e562e',12,s*.35);
    oval(0,-13,205,202,'#cf8a51',14);
    oval(-2,47,139,99,'#a9633c');
    for(const s of sides){
     stroke('M'+(136*s)+' -48 l'+(-63*s)+' 7',14);oval(139*s,-5,32,15,blush);
     oval(17*s,12,9,16,dark,0,s*.58)
    }
    stroke('M-48 58 Q0 83 46 58',11);
    oval(10,-236,67,61,'#ff9c20',11);oval(36,-298,33,15,leaf,8,-.44);
    oval(0,182,132,73,white,11);
    for(const u of [-48,0,48])stroke('M'+u+' 134 l9 27',9,'#e5ab6f');
    for(const s of sides)oval(s*134,170,54,77,'#bf7a48',12,s*.91);
    twinkle(-188,-213,45,hot);twinkle(183,-191,34,paper)
   }
   g.restore();
   r(0,642,1536,30,ink);
   for(let j=0;j<32;j++)p(hot,48*j,642,48*j+26,642,48*j+4,672,48*j-22,672)
  });
  for(const u of [-5.3,5.3]){
   box(u,0,.2,1.72,1.65,.51,0x9aa9af);box(u,0,.53,1.27,1.24,.24,0x324654);
   drum(u,0,2.932,.47,4.815,0x3a5060);drum(u,0,1.17,.49,.38,0xfeb934);
   drum(u,0,4.53,.54,.37,0x172e3f);
   for(const sign of sides)box(u+sign*1.1,0,4.82,.31,.45,3.01,0x263d4c,0,sign*.86)
  }
  box(0,0,9.88,20.93,.76,9.37,0x173040);box(0,0,5.22,21.12,1.11,.35,0x314855);
  box(0,0,14.59,21.09,.98,.24,0x566b77);
  for(const s of sides){
   panel(ad,s*.401,9.96,20.39,8.92,s>0);
   for(const u of [-8,-4,0,4,8]){
    box(u,s*.77,14.74,.15,1.76,.14,0x1c3443);
    box(u,s*1.51,14.58,1.04,.35,.27,0x152839);
    lamp(u,s*1.51,14.421,.93,.32,.07,0xffeabd)
   }
   lamp(0,s*.489,14.428,20.6,.091,.068,0xffe5a0);
   lamp(0,s*.549,5.23,20.92,.038,.085,0xf9be49)
  }
  finish(ad,ground)
 }
 // Two-sided timber noticeboard beside the crosswalk. Its pinned notes
 // are fixed illustrations. Player messages stay inside the reading UI.
 const wallPoint=Object.freeze({x:637.285,y:-418.174});
 let wall,paintNotes;
 function fillWall(notes){if(paintNotes){paintNotes(notes);wall.artwork.map.needsUpdate=true}}
 function nearWall(p){
  return !!wall&&!wall.broken&&hypot(p.x-wall.x,p.y-wall.y)<3.6
 }
 function messageWall(){
  const {box,drum,panel,lamp,finish}=fixture(wallPoint.x,wallPoint.y,115.25,'wall');
  const paper=artwork('time-wall',1536,800,(g,r,t,p)=>{
   const mint='#113f3f',ink='#40363a',ivory='#fff3cb',gold='#ffcf63',red='#c04b38';
   const circle=(x,y,a,c)=>{g.fillStyle=c;g.beginPath();g.arc(x,y,a,0,2*PI);g.fill()};
   const round=(x,y,w,h,c)=>{g.fillStyle=c;g.beginPath();g.roundRect(x,y,w,h,18);g.fill()};
   function script(txt,x,y,size,c){
    g.font='bold '+size+'px KaiTi,STKaiti,"Microsoft YaHei",serif';
    g.textAlign='center';g.textBaseline='middle';g.fillStyle=c;g.fillText(txt,x,y,size<70?232:800)
   }
   r(0,0,1536,800,'#ab6539');
   for(let i=0;i<38;i++)r(0,i*22,1536,2,'#d58e546b');
   for(let i=0;i<1500;i++)circle((i*613)%1536,(i*i*761)%809,i%4+1,'#582a1e24');
   r(0,0,1536,172,mint);r(0,164,1536,7,gold);
   for(const x of [209,971]){
    r(x,74,119,5,gold);r(x+16,91,87,4,gold)
   }
   p(gold,42,37,153,50,133,138,23,125);
   p('#ffefc2',42,37,153,50,83,99);
   circle(83,93,13,red);
   script('时光留言墙',643,87,115,ivory);
   round(1174,28,318,109,'#ffcf63');round(1187,40,85,85,mint);
   t('F',1229,86,65,ivory,'center');t('留言',1377,84,71,mint,'center');
   const cards=[
    ['毕业快乐！','去看更远的风景'],['记得','常回家看看'],['图书馆','老位置见'],['愿望清单','去听一场演唱会'],['永远','少年气！'],
    ['好好吃饭','也要睡个好觉'],['操场见！','再跑最后一圈'],['写给明天','勇敢一点吧'],['谢谢你','那天借我的伞'],['下次见','还坐同桌']
   ];
   paintNotes=notes=>cards.forEach(([a,b],i)=>{
    const note=notes[i];
    if(note){
     const head=Array.from(note.nick),line=Array.from(note.text.replace(/\s+/g,' '));
     a=head.slice(0,5).join('')+(head.length>5?'…':'');
     b=line.slice(0,6).join('')+(line.length>6?'…':'')
    }
    const k=i%5;
    g.save();g.translate(175+296*k,i<5?332:626);g.rotate([-.08,.077,-.056,.04,-.09,.067,-.056,.081,-.06,.071][i]);
    r(-126,-111,267,249,'#4d230e68');
    r(-133,-121,266,246,['#fff7d2','#96e1d0','#ffcbc2','#fdd66e','#c6dcfc'][(i*2+(i>=5?3:0))%5]);
    p('#fff7dc78',133,70,83,125,133,125);
    for(let j=0;j<3;j++)r(-111,-54+57*j,222,3,'#7d706634');
    script(a,0,-26,a.length>=5?45:52,i%3===0?red:mint);
    script(b,0,36,b.length>5?32:37,ink);
    if(i%2){
     p(red,78,80,89,68,102,74,110,69,120,81,100,105)
    }else{
     p(mint,68,89,116,68,102,106,91,91,109,77,88,86)
    }
    circle(3,-85,15,'#7636155e');circle(0,-92,16,k%2?mint:red);circle(-4,-97,5,ivory);
    g.restore()
   });paintNotes([])
  });
  const oak=0xb56e39,trim=0xe6a961,walnut=0x59352a,metal=0x254748;
  for(const s of sides){
   const x=s*1.83;
   box(x,0,.091,.398,.439,.222,0xada18a);
   box(x,0,.46,.206,.213,.769,oak);
   box(x,0,.254,.245,.242,.194,metal);
   box(x,0,.361,.244,.245,.041,trim);
   box(s*2.117,0,1.774,.153,.285,2.303,walnut);
   box(s*2.108,0,1.774,.071,.312,2.305,trim);
   for(const z of [.708,2.818])drum(s*2.114,0,z,.044,.341,metal,0);
   panel(paper,s*.136,1.777,4.08,2.125,s>0);
   box(0,s*.184,2.965,4.71,.42,.072,metal,-s*.218);
   lamp(0,s*.237,2.843,3.95,.087,.04,0xffdf93)
  }
  box(0,0,1.777,4.24,.24,2.211,walnut);
  box(0,0,.638,4.531,.39,.108,walnut);box(0,0,.703,4.453,.361,.052,trim);
  box(0,0,2.875,4.51,.391,.106,oak);box(0,0,3.013,4.76,.108,.101,0x163633);
  wall=finish(paper,oak)
 }
 function shopfront(x,y,angle,k){
  const depth=angle>90?1:angle<0?.57:.12;
  const [name,en,paint,accent]=shops[k],{box,panel,finish,drum,ball,lamp}=fixture(x,y,angle,'shop',depth);
  const w=7.62,cream='#fff1cd',wood=0x86553d,oak=0xd59962,dark=0x233443;
  function emblem(g,r,t,p){
   const dot=(x,y,w,c)=>{g.fillStyle=c;g.beginPath();g.arc(x,y,w,0,PI*2);g.fill()};
   dot(0,0,54,accent);dot(0,0,48,paint);
   if(k===6){dot(0,0,36,'#111f2c');dot(0,0,21,accent);dot(0,0,8,paint);return}
   if(k===5){
    for(let i=0;i<6;i++)dot(21*cos(PI*i/3),21*sin(PI*i/3),12,accent);
    dot(0,0,12,cream);return
   }
   if(k===2){for(const s of sides)p(cream,3*s,-17,33*s,-26,33*s,16,s*3,25);return}
   if(k===1){
    for(let i=0;i<3;i++)for(const s of sides)p(cream,0,19-i*15,15*s,11-i*15,19*s,-2-i*15,5*s,6-i*15);
    r(-2,-26,4,57,cream);return
   }
   if(k===3){p(cream,-34,-11,34,-11,25,23,-25,23);for(const u of [-13,0,13])r(u-3,-4,6,19,paint);
    p(accent,-24,-14,-10,-32,-5,-28,-15,-14);p(accent,24,-14,10,-32,5,-28,15,-14);return}
   if(!k){dot(21,5,14,cream);dot(21,5,8,paint)}
   p(cream,-29,-5,27,-5,k===4?14:20,22,k===4?-14:-20,22);
   r(-31,24,60,4,accent);for(const j of [-17,-4,9])p(accent,j,-10,j+5,-28,j+10,-28,j+5,-10)
  }
  const fascia=artwork('fascia'+k,1024,144,(g,r,t,p)=>{
   r(0,0,1024,144,paint);
   for(const y of [7,135])r(9,y,1006,3,accent);
   for(const u of [33,738])for(let j=0;j<3;j++)r(u,52+j*17,252,4,accent);
   g.save();g.translate(152,72);g.scale(.94,.94);emblem(g,r,t,p);g.restore();
   t(name,512,55,79,'#fff8e4','center',900);t(en,512,112,26,accent,'center');
  });
  const blade=artwork('blade'+k,192,192,(g,r,t,p)=>{
   r(0,0,192,192,paint);g.translate(96,96);g.scale(1.59,1.59);emblem(g,r,t,p)
  });
  const back=artwork('room'+k,768,256,(g,r,t,p)=>{
   const grad=g.createLinearGradient(0,0,0,256);grad.addColorStop(0,'#ffd691');grad.addColorStop(.54,'#c18b57');grad.addColorStop(1,'#80503a');
   r(0,0,768,256,grad);
   for(let j=0;j<37;j++)r(j*21,0,2,256,'#65322735');
   if(k!==2&&k!==3&&k!==6)for(const x of [70,579]){
    r(x,38,121,93,'#ffefcf');r(x+5,43,111,83,paint);
    t([['手冲','现磨'],['新鲜','出炉'],['本周','新书'],['日用','鲜食'],['招牌','牛肉面'],['鲜花','定制'],['今日','上新']][k][x===70?0:1],x+60,84,30,cream,'center',900)
   }
   r(331,12,147,205,'#393640');r(339,21,132,127,'#526974');
   p('#fbeba37a',339,29,440,29,376,148,339,148)
  });
  const glass=artwork('glass'+k,768,256,(g,r,t,p)=>{
   r(0,0,768,256,'#22618429');
   for(const u of [173,388,689]){
    p('#fffbec28',u,0,u+54,0,u-81,256,u-135,256);
    p('#fffbec2c',u+69,0,u+81,0,u-54,256,u-66,256)
   }
   p('#fff0c3',392,42,433,81,348,81);p(paint,392,47,428,78,353,78);
   r(333,75,117,43,cream);r(336,78,111,37,paint);t('营业中',391,97,23,cream,'center')
  },true);
  // Deep shop window, recessed stock displays and a glazed street door.
  box(0,-.096+depth*.5,1.98,w,.386+depth,4.025,dark);
  panel(back,-.301,1.465,7.54,2.63);
  box(0,-.735,.047,w,1.36,.245,0xc3b8a0);
  box(0,-.76,2.828,w,1.06,.136,wood);
  box(0,-.753,3.457,w,1.17,1.216,paint);box(0,-.737,4.116,w,1.332,.167,dark);
  panel(fascia,-1.354,3.487,7.52,1.058);panel(glass,-1.18,1.444,7.467,2.554);
  for(const u of [-3.74,-.765,1.016,3.742])box(u,-.857,1.434,.126,.824,2.816,dark);
  for(const u of [-2.28,2.392])box(u,-1.191,1.438,.052,.053,2.576,dark);
  box(.783,-1.28,1.203,.058,.166,.654,0xffd280);
  for(const u of [-2.205,2.367]){
   box(u,-.704,.464,2.57,.717,.594,wood);box(u,-.718,.815,2.636,.783,.108,oak);
   lamp(u,-.948,2.736,2.73,.106,.063,0xffe5ae);
   if(k===2||k===3||k===6)for(let n=1;n<=2;n++)box(u,-.641,.822+.562*n,2.53,.627,.078,oak);
   if(k===0||k===1||k===4){
    drum(u,-.714,2.592,.021,.308,dark);drum(u,-.714,2.382,.207,.127,paint);
    lamp(u,-.714,2.303,.25,.21,.042,0xffda71)
   }
   const swatches=[accent,paint,cream,'#cb6746','#9fc8af','#e5a54e'];
   if(k===2||k===3||k===6){
    for(let n=0;n<3;n++)for(let j=0;j<(k===6?5:10);j++){
     const x=u+(j-(k===6?2:4.5))*(k===6?.492:.247),z=.872+.56*n;
     const col=swatches[(j+3*n+(u<0?1:0))%6];
     if(k===2){
      const h=.33+.035*((j*7+n)%5);
      box(x,-.73,z+h/2,.211,.407,h,col);box(x,-.945,z+.09,.176,.027,.029,cream)
     }else if(k===3){
      drum(x,-.781,z+.147,.093,.292,col);drum(x,-.781,z+.323,.049,.072,paint);
      drum(x,-.781,z+.175,.095,.084,cream)
     }else{
      box(x,-.73,z+.23,.462,.073,.46,col);
      drum(x,-.779,z+.23,.185,.044,dark,0);drum(x,-.81,z+.23,.061,.04,accent,0)
     }
    }
   }else for(let j=0;j<5;j++){
    const x=u+(j-2)*.496;
    if(k===0){
     drum(x,-.86,1.055,.131,.365,j%2?cream:paint);drum(x,-.86,1.244,.15,.049,wood);
     drum(x,-.86,1.042,.133,.107,oak);
     if(!j)box(x,-.491,1.175,.413,.197,.613,dark)
    }else if(k===1){
     for(const d of [-.575,-.892])ball(x,d,.999,.431,.31,.273,j%2?0xeaa059:0xffc36c);
     if(j%2)ball(x,-.713,1.195,.428,.295,.248,0xe4994a)
    }else if(k===4){
     drum(x,-.746,.987,.218,.231,j%2?0xeedab8:0xb44933);
     drum(x,-.746,1.101,.215,.057,cream);drum(x,-.746,1.138,.188,.031,0xb85a28);
     ball(x,-.746,1.158,.153,.141,.084,0x86c342)
    }else{
     drum(x,-.761,1.065,.19,.377,0xcca085);
     const bloom=1.608+.127*((j+1)%3);
     drum(x,-.765,1.363,.033,bloom-1.08,0x2d7139);
     for(const sign of sides)ball(x+.092*sign,-.77,bloom-.151,.269,.201,.237,0x438957);
     ball(x,-.803,bloom,.36,.284,.327,[0xffd478,0xeb7251,0xfbc6be][j%3])
    }
   }
  }
  // Repeating street bays get different canopies and individual blade signs.
  const cloth=k===0||k===1||k===5;
  if(cloth)for(let j=0;j<14;j++){
   const u=(j-6.5)*(w/14),shade=j%2?paint:0xffedca;
   box(u,-1.728,2.734,w/14,1.212,.072,shade,.244);
   box(u,-2.314,2.463,w/14,.072,.234,shade);
   drum(u,-2.318,2.357,.21,.081,shade,0)
  }else{
   box(0,-1.708,2.826,w,.976,.109,paint);lamp(0,-2.204,2.831,w-.04,.027,.049,accent);
   if(k===4)for(let j=0;j<6;j++){
    const u=(j-2.5)*1.23;drum(u,-1.781,2.673,.026,.259,dark);
    ball(u,-1.781,2.341,.404,.401,.506,0xe03623);
    drum(u,-1.781,2.093,.116,.068,oak);lamp(u,-1.781,2.016,.073,.07,.144,0xffba40)
   }
  }
  box(3.316,-1.854,3.924,.105,1.55,.088,dark);
  box(3.316,-2.489,3.468,.175,.875,.877,dark);
  for(const s of sides)panel(blade,-2.489,3.468,.805,.806,false,3.316+.097*s,s*PI/2);
  finish(fascia,paint)
 }
 // Rip the printed surface itself into irregular, textured scraps. Each batch
 // shares one mesh. Once settled it only has to move after a new crater.
 function scatter(item){
  const {kind,x,y,depth,c,s,base,artwork}=item,large=kind==='board',notes=kind==='wall';
  const [w,h,offset,z0,n,m]=large?[20.39,8.92,.4,9.96,22,10]:
   notes?[4.08,2.125,.136,1.777,9,4]:[7.52,1.058,1.35,3.49,8,1];
  const dy=depth+offset,verts=[],uv=[],idx=[],bits=[];
  const rand=()=>Math.random()-.5;
  const grid=Array.from({length:m+1},(_,j)=>Array.from({length:n+1},(_,i)=>
   [i===n?1:i===0?0:(i+rand()*.65)/n,j===m?1:j===0?0:(j+rand()*.65)/m]));
  for(let j=0;j<m;j++)for(let i=0;i<n;i++){
   const points=[grid[j][i],grid[j][i+1],grid[j+1][i+1],grid[j+1][i]];
   const u=w*((i+.5)/n-.5),z=base+z0+h*((j+.5)/m-.5);
   const start=verts.length/3;
   idx.push(start,start+1,start+2,start,start+2,start+3);
   const local=points.map(([a,b])=>{
    uv.push(a,b);verts.push(0,0,0);return new V((a-.5)*w-u,(b-(j+.5)/m)*h,0)
   });
   const out=large?rand()*6:1.7+Math.random()*2.2;
   bits.push({local,x:x+c*u+s*dy,y:y+s*u-c*dy,z,dx:s*out+2*rand(),dy:-c*out+2*rand(),dz:3*rand()+1,
    yaw:item.root.rotation.z,spin:rand()*8,tumble:rand()*6,landed:false})
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);
  const faces=artwork.clone();faces.side=T.DoubleSide;
  const mesh=new T.Mesh(g,faces);mesh.frustumCulled=false;scene.add(mesh);
  const batch={mesh,bits,age:0,next:0,x,y};
  pieces.push(batch);move(batch,0,batch)
 }
 function move(batch,dt,focus){
  const {mesh,bits}=batch;batch.age+=dt;
  mesh.visible=(focus.x-batch.x)**2+(focus.y-batch.y)**2<163**2;
  if(batch.age<batch.next)return;
  const p=mesh.geometry.attributes.position;
  let awake=false,k=0;
  for(const b of bits){
   if(!b.landed){
    b.x+=b.dx*dt;b.y+=b.dy*dt;b.z+=b.dz*dt;b.dz-=18*dt;b.yaw+=b.spin*dt;
    b.landed=b.z<=height(b.x,b.y)+.044
   }
   if(!b.landed)awake=true;
   dummy.rotation.set(b.landed?0:PI*.5+batch.age*b.tumble,0,b.yaw,'ZXY');
   for(const v of b.local){
    const u=dummy.position.copy(v).applyQuaternion(dummy.quaternion);
    const x=b.x+u.x,y=b.y+u.y;
    p.setXYZ(k++,x,y,b.landed?height(x,y)+.036+.002*((k>>2)%13):b.z+u.z)
   }
  }
  if(!awake)batch.next=batch.age+.64;
  p.needsUpdate=true
 }
 function row(x,y,angle,count,start){
  const u=cos(angle*PI/180),v=sin(angle*PI/180);
  for(let i=0;i<count;i++){
   const d=(i-(count-1)*.5)*7.62;
   shopfront(x+d*u,y+d*v,angle,(i+start)%shops.length)
  }
 }
 function init(){
  if(items.length)return;
  road(716.47,-384.16,-64.75,['东门','EAST GATE',0],['校部','ADMINISTRATION',3]);
  road(510.1,-1133.1,-177.85,['南门','SOUTH GATE',0],['体育馆','SPORTS CENTRE',1]);
  road(262.5,-174.3,25.25,['北门','NORTH GATE',0],['操场','TRACK & FIELD',3]);
  road(478.8,-543.6,115.25,['图书馆','LIBRARY',0],['翔源湖','XIANGYUAN LAKE',1]);
  road(682.1,-719.4,-177.85,['慧月桥','HUIYUE BRIDGE',0],['图书馆','LIBRARY',1]);
  road(653.6,-446.2,-64.75,['东门','EAST GATE',0],['图书馆','LIBRARY',2]);
  // Menu only for now. No world meshes, interaction zones or collision proxies.
  poster(833,-384,-68,0);poster(525,-1205,211,1);poster(203,-107,42,2);
  row(449.72,-1202.89,182.15,8,0);row(612.70,-1196.95,182.15,8,3);
  row(836.71,-315.25,-64.75,4,3);row(865.71,-376.75,-64.75,4,1);
  row(255.28,-85.66,25.25,5,2);
  update(0)
 }
 function blocks(x,y){
  const near=bins.get(bin(x,y));if(!near)return false;
  for(const {item,xx,yy,w,d} of near){
   const {c,s}=item,dx=x-xx,dy=y-yy;
   if(!item.broken&&abs(c*dx+s*dy)<w&&abs(c*dy-s*dx)<d)return true
  }
  return false
 }
 // Surface distance, in the same local frame as the actual panel and posts.
 function distance(item,p){
  const {x,y,base,c,s,kind,depth}=item;
  const dx=p.x-x,dy=p.y-y,u=abs(dx*c+dy*s),v=dy*c-dx*s+depth,z=p.z-base;
  function gap(a,b,f,w,d,h){return hypot(max(0,abs(u-a)-w),max(0,abs(v-b)-d),max(0,abs(z-f)-h))}
  if(kind==='board')return min(gap(0,0,10,10.55,.52,4.79),gap(5.3,0,2.58,.53,.53,2.74));
  if(kind==='wall')return min(gap(0,0,1.83,2.24,.22,1.2),gap(1.83,0,.34,.16,.16,.36));
  if(kind==='road')return min(gap(0,0,3.13,1.79,.13,.83),gap(0,0,2,.146,.146,2));
  return min(gap(0,-.7,2,3.83,.68,2.21),gap(0,-1.94,2.72,3.83,.56,.57),
   gap(3.31,-2.49,3.5,.13,.48,.49))
 }
 function detach(item){
  if(item.broken)return;
  item.broken=true;item.root.visible=false;
  const {x,y,s,c,base,kind,paint,depth}=item,board=kind==='board',road=kind==='road';
  const n=new V(s,-c,0),tint=new T.Color(paint);
  const notes=kind==='wall';
  const offset=board?.5:(road||notes)?.14:1.38;
  const center=new V(x,y,base+(board?8.1:road?2.86:notes?1.56:2.36)).addScaledVector(n,depth+offset);
  rigid.burst(center,n,tint,board?'salvo':'rpg',board?1.24:.86);
  if(notes)rigid.burst(center,n,new T.Color(0x254748),'ifv',.66);
  else if(!road)rigid.burst(center,n,new T.Color(board?0xc8d3dc:0x92b2b1),board?'rpg':'glass',.87);
  if(item.artwork)scatter(item)
 }
 function blast(p,radius,type){
  const r=Math.max(.75,radius*(type==='nuke'?.57:.41));
  for(const item of items){
   if(item.broken||item.bounds.distanceToPoint(p)>r)continue;
   if(distance(item,p)<=r)detach(item)
  }
 }
 function unsupported(item){
  const {x,y,kind,c,s,base}=item;
  if(kind==='board')return sides.some(i=>base-height(x+i*5.3*c,y+i*5.3*s)>.51);
  if(kind==='wall')return sides.some(i=>base-height(x+i*1.83*c,y+i*1.83*s)>.27);
  if(kind==='road')return base-height(x,y)>.27;
  if(cores.lots.get(cellAt(x,y))?.site.done)return true;
  for(const u of [-2.39,0,2.39]){
   const px=x+u*c-.74*s,py=y+u*s+.74*c,id=cellAt(px,py);
   if(isGone(id,base+1.4)||cores.removed(px,py,base+1.41)||base-height(px,py)>.58)return true
  }
  return false
 }
 function update(dt){
  const focus=inAir()?jet:armor?.active?.pos||player;
  for(const item of items){
   if(item.broken)continue;
   const {x,y,root,kind}=item;
   const limit=kind==='board'?330:kind==='shop'?183:149;
   root.visible=(x-focus.x)**2+(y-focus.y)**2<limit*limit;
   if(root.visible&&unsupported(item))detach(item)
  }
  for(const b of pieces)move(b,dt,focus)
 }
 function reset(){
  for(const {mesh} of pieces){scene.remove(mesh);mesh.geometry.dispose();mesh.material.dispose()}
  pieces.length=0;
  for(const item of items)item.broken=false;
  update(0)
 }
 function pick(ray){
  let best=null;
  for(const {root,broken,bounds} of items){
   if(!root.visible||broken||!ray.ray.intersectsSphere(bounds))continue;
   for(const h of ray.intersectObject(root,true))if(!best||best.distance>h.distance)best=h
  }
  return best
 }
 return {init,update,reset,pick,blocks,blast,nearWall,wallPoint,fillWall}
})();