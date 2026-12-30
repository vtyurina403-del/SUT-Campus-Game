// Three original pilots and their flying toys. Z up, faces +Y.
const Toys=(()=>{
  const T=THREE, {sin,cos,PI}=Math, sides=[-1,1], cache=new Map();
  const orange=0xff8425, red=0xf54724, stripe=0xc44a1a, milk=0xfff2cf, white=0xfffefa,
        ink=0x172535, black=0x0b1420, steel=0x527187, leather=0x71392e, gold=0xffc52e,
        teal=0x00bbaf, sea=0x046376, mint=0x66ffe8, pink=0xff8277;
  const ice=0xe4f2fc, cobalt=0x204d91, navy=0x193456, cyan=0x19e6ff, fire=0xff6331,
        scarlet=0xc6222d, denim=0x315899, hide=0x83422c, bronze=0xcf8646;
  const satin=new T.MeshStandardMaterial({vertexColors:true,roughness:.49,metalness:.025});
  const ceramic=new T.MeshStandardMaterial({vertexColors:true,roughness:.37,metalness:.18});
  const lamp=new T.MeshBasicMaterial({vertexColors:true});
  function group(parent,x=0,y=0,z=0){
    const node=new T.Group();node.position.set(x,y,z);if(parent)parent.add(node);return node;
  }
  // Build once per moving part, including every trim, marking and bevel.
  function part(parent,name,build,material=satin){
    if(!cache.has(name)){
      const xyz=[],normal=[],rgb=[],indices=[],c=new T.Color();
      const v=new T.Vector3(),m=new T.Matrix4(),n=new T.Matrix3(),q=new T.Quaternion();
      function add(geo,color,x,y,z,dx=1,dy=1,dz=1,rx=0,ry=0,rz=0){
        c.setHex(color);
        if(rx.isQuaternion)q.copy(rx);else q.setFromEuler(new T.Euler(rx,ry,rz,'ZXY'));
        m.compose(new T.Vector3(x,y,z),q,new T.Vector3(dx,dy,dz));n.getNormalMatrix(m);
        const start=xyz.length/3,{position:p,normal:a}=geo.attributes;
        for(let i=0;i<p.count;i++){
          v.fromBufferAttribute(p,i).applyMatrix4(m);xyz.push(v.x,v.y,v.z);
          v.fromBufferAttribute(a,i).applyNormalMatrix(n);normal.push(v.x,v.y,v.z);
          rgb.push(c.r,c.g,c.b);
        }
        if(geo.index)for(const i of geo.index.array)indices.push(start+i);
        else for(let i=0;i<p.count;i++)indices.push(start+i);
      }
      function ball(c,x,y,z,dx,dy=dx,dz=dx,rx=0,ry=0,rz=0,count=12){
        add(new T.SphereGeometry(1,count,Math.max(6,count>>1)),c,x,y,z,dx,dy,dz,rx,ry,rz);
      }
      function box(c,x,y,z,w,l,h,r=0,rx=0,ry=0,rz=0){
        if(!r){add(new T.BoxGeometry(w,l,h),c,x,y,z,1,1,1,rx,ry,rz);return}
        const g=new T.BoxGeometry(w,l,h,3,3,3),p=g.attributes.position,a=g.attributes.normal;
        const b=new T.Vector3(w/2,l/2,h/2),inner=b.clone().addScalar(-Math.min(r,w/2,l/2,h/2)),o=new T.Vector3();
        const radius=b.x-inner.x;
        for(let i=0;i<p.count;i++){
          const edge=d=>Math.abs(d)>.6?1:0;
          o.fromBufferAttribute(p,i).divide(b);
          v.set(edge(o.x)*Math.sign(o.x),edge(o.y)*Math.sign(o.y),edge(o.z)*Math.sign(o.z)).normalize();
          a.setXYZ(i,v.x,v.y,v.z);
          o.set(Math.sign(o.x),Math.sign(o.y),Math.sign(o.z)).multiply(inner).addScaledVector(v,radius);
          p.setXYZ(i,o.x,o.y,o.z);
        }
        add(g,c,x,y,z,1,1,1,rx,ry,rz);
      }
      function tube(c,x,y,z,r,len,top=r,rx=0,ry=0,rz=0,count=18){
        add(new T.CylinderGeometry(top,r,len,count),c,x,y,z,1,1,1,rx,ry,rz);
      }
      function rod(c,start,end,r,top=r){
        const a=new T.Vector3(...start),b=new T.Vector3(...end),d=b.clone().sub(a);
        const rot=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.clone().normalize());
        tube(c,...a.lerp(b,.5).toArray(),r,d.length(),top,rot,0,0,10);
      }
      function star(c,x,y,z,r,rx=0,ry=0,rz=0){
        const shape=new T.Shape();
        for(let i=0;i<10;i++){
          const a=i*PI/5,f=i%2?.49:1;
          shape[i?'lineTo':'moveTo'](sin(a)*f,cos(a)*f);
        }
        add(new T.ShapeGeometry(shape),c,x,y,z,r,r,r,rx,ry,rz);
      }
      // Elliptical cross sections perpendicular to Z, with optional centre offsets.
      function loft(c,rows,rx=0,ry=0,rz=0,steps=24){
        const p=[],i=[];
        for(const [z,w,d,x=0,y=0] of rows){
          const start=p.length/3;
          for(let k=0;k<steps;k++){
            const a=2*PI*k/steps;
            p.push(x+w*cos(a),y+d*sin(a),z);
            if(start){const j=start+k,b=start+(k+1)%steps;i.push(j-steps,b-steps,b,b,j,j-steps)}
          }
        }
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(i);g.computeVertexNormals();
        add(g,c,0,0,0,1,1,1,rx,ry,rz);
      }
      build({add,ball,box,tube,rod,star,loft});
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
      g.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
      g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(indices);
      cache.set(name,g);
    }
    const mesh=new T.Mesh(cache.get(name),material);mesh.name=name;mesh.castShadow=mesh.receiveShadow=material!==lamp;
    parent.add(mesh);return mesh;
  }
  function cat(parent){
    return part(parent,'Honey • goggles',({add,ball,loft,tube,rod,box})=>{
      ball(orange,0,0,0,.504,.441,.438,0,0,0,32);
      // Tapered markings wrap around the ellipsoid rather than jutting out like tufts.
      function tabby(point,direction,len,width){
        const centre=new T.Vector3(...point).normalize();
        const across=new T.Vector3(...direction).cross(centre).normalize();
        const along=centre.clone().cross(across),p=[],n=[],idx=[];
        for(let i=0;i<=12;i++){
          const f=i/12,theta=len*(f-.5),w=width*Math.sqrt(sin(PI*f))*(1.22-.56*f);
          for(let j=-1;j<=1;j++){
            const v=centre.clone().multiplyScalar(cos(theta)).addScaledVector(along,sin(theta)).addScaledVector(across,j*w).normalize();
            p.push(v.x,v.y,v.z);n.push(v.x,v.y,v.z);
            if(i&&j<1){const a=p.length/3-1;idx.push(a-3,a-2,a,a,a-2,a+1)}
          }
        }
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute(p,3));
        g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setIndex(idx);
        add(g,stripe,0,0,0,.508,.445,.442);
      }
      tabby([0,-.568,.824],[0,-1,0],1.046,.125);
      for(const s of sides){
        loft(orange,[[.16,.195,.14,.29*s,0],[.29,.184,.131,.318*s,0],
          [.575,.045,.052,.425*s,0],[.595,.024,.034,.426*s,0],[.602,0,0,.426*s,0]],0,0,0,14);
        loft(pink,[[.281,.123,.048,.342*s,.098],[.325,.106,.049,.35*s,.098],
          [.515,.013,.014,.416*s,.067],[.522,0,0,.416*s,.067]],0,0,0,12);
        // Broad cheeks and whiskers, visible below the raised goggles.
        ball(milk,.123*s,.366,-.124,.164,.087,.121);
        ball(black,.184*s,.403,-.009,.049,.035,.073);
        ball(white,.184*s-.011,.433,.014,.015);
        ball(pink,.306*s,.339,-.084,.053,.021,.021,0,0,-s*.57);
        for(const j of [0,1])rod(leather,[s*.29,.33,-.126-.044*j],[s*(.51-.026*j),.352,-.107-.097*j],.012,.004);
        rod(leather,[0,.451,-.135],[s*.054,.452,-.154],.008);
        rod(leather,[s*.054,.452,-.154],[s*.08,.45,-.134],.008);
        // Sunburst tabby markings above and below the leather strap.
        tabby([s*.32,-.53,.785],[s*.066,-1,.04],.852,.112);
        tabby([s*.627,-.765,-.157],[-s,-.37,-.022],.676,.073);
        tabby([s*.669,-.64,-.38],[-s,-.35,-.07],.52,.062);
      }
      ball(leather,0,.456,-.097,.044,.03,.03);
      loft(leather,[[.016,.504,.45],[.032,.512,.453],[.125,.495,.435],[.143,.482,.423]]);
      for(const z of [.042,.115])loft(ink,[[z,.519-.19*z,.465-.19*z],[z+.013,.516-.19*z,.462-.19*z]]);
      box(gold,0,-.45,.075,.208,.05,.145,.021);box(leather,0,-.474,.075,.155,.018,.094,.005);
      box(gold,0,-.486,.075,.025,.014,.103);
      for(const s of sides){
        // Brass aviation headset, raised turquoise glass and reflected streaks.
        const a=-s*PI/2;
        tube(ink,s*.483,0,.027,.149,.074,.149,0,0,a);
        tube(gold,s*.53,0,.027,.123,.042,.118,0,0,a);
        tube(sea,s*.556,0,.027,.08,.024,.075,0,0,a);
        ball(mint,s*.571,0,.027,.01,.034,.034);
        for(const [f,r,c] of [[0,.16,ink],[.042,.146,gold],[.065,.123,sea],[.078,.104,teal]]){
          tube(c,s*(.174+f*.29),.317+f*.78,.195+f*.54,r,.06,r,.608,0,-s*.35,24);
        }
        ball(mint,s*.193,.39,.298,.062,.024,.014,.62,.24,-s*.35);
      }
      box(gold,0,.364,.216,.118,.023,.047,.01);
    });
  }
  function scarf(parent,shade=teal){
    return part(parent,'Air stream '+shade,({loft})=>{
      const data=[[0,.057,.033,0,0],[.18,.075,.03,-.087,.009],[.32,.087,.026,-.174,-.035],
        [.46,.098,.024,-.306,-.039],[.54,.104,.023,-.385,-.008],[.65,.117,.022,-.441,.044],
        [.694,.121,.022,-.465,.065],[.794,.142,.019,-.521,.064],[.808,0,0,-.525,.054]];
      for(let j=0;j<data.length-1;j++)loft(j===5?milk:shade,[data[j],data[j+1]],PI/2,0,0,10);
    });
  }
  function tail(parent){
    return part(parent,'Tabby curl',({add,ball})=>{
      const path=new T.CatmullRomCurve3([[0,0,0],[-.09,-.22,-.088],[-.312,-.39,-.154],
        [-.565,-.402,-.127],[-.736,-.412,.002],[-.839,-.391,.221],[-.925,-.337,.291]].map(a=>new T.Vector3(...a)));
      const geom=new T.TubeGeometry(path,23,.089,10,false);
      const start=[0,4,7,11,14,18,23];
      for(let i=0;i<start.length-1;i++){
        const g=new T.BufferGeometry();
        g.setAttribute('position',geom.attributes.position);g.setAttribute('normal',geom.attributes.normal);
        g.setIndex(new T.BufferAttribute(geom.index.array.slice(start[i]*60,start[i+1]*60),1));
        add(g,[orange,stripe,orange,stripe,orange,milk][i],0,0,0);
      }
      ball(milk,-.925,-.337,.291,.089);
    });
  }
  function launcher(parent){
    return part(parent,'Pop launcher',({tube,box,ball,star})=>{
      tube(ink,0,0,0,.16,1.73);
      tube(steel,0,-.425,0,.178,.4);
      tube(orange,0,-.123,0,.188,.4);
      tube(milk,0,.37,0,.186,.56);
      for(const s of [-.697,-.63,-.562,-.494,-.426,-.358,.06,.507,.617])tube(ink,0,s,0,.193,.037);
      for(const s of [.017,.564])tube(teal,0,s,0,.197,.042);
      tube(ink,0,-.838,0,.246,.265,.183);
      tube(red,0,-.958,0,.254,.129,.231);
      tube(milk,0,-1.032,0,.246,.042);
      tube(black,0,-1.059,0,.202,.028);
      tube(teal,0,-1.075,0,.141,.012);
      tube(ink,0,-1.088,0,.117,.022);
      star(gold,0,-1.101,0,.101,PI/2);
      tube(orange,0,.828,0,.18,.35,.226);
      tube(ink,0,1.035,0,.234,.103);
      tube(gold,0,1.097,0,.238,.04);
      tube(black,0,1.122,0,.19,.023);
      ball(red,0,1.131,0,.133,.118,.133);
      box(ink,0,.24,-.211,.106,.145,.276,.026,-.2);
      box(ink,0,.156,.21,.076,.297,.118,.021);
      tube(ink,0,.134,.29,.073,.421);
      tube(orange,0,-.072,.29,.088,.088);
      tube(mint,0,-.121,.29,.064,.012);
      for(let i=0;i<3;i++)box(red,.185,.205+i*.078,0,.017,.042,.103,0,.35);
    });
  }
  function pilotHead(parent,skin){
    if(skin==='cat')return cat(parent);
    const node=group(parent);
    if(skin==='mech'){
      // Squared optical unit with a floating brow and a single swept-back aerial.
      part(node,'Vector • helmet',({box,tube,rod})=>{
        box(ink,0,-.014,-.022,.69,.56,.56,.123);
        box(ice,0,-.064,.048,.721,.54,.497,.102);
        box(white,0,.012,.226,.678,.53,.148,.06,-.055);
        box(steel,0,.284,.169,.599,.08,.074,.022);
        box(ink,0,.207,-.012,.641,.234,.365,.074);
        box(black,0,.322,.019,.579,.071,.226,.035);
        box(0x134662,0,.357,.067,.489,.008,.062,.004);
        box(ice,0,.262,-.192,.282,.144,.139,.039,.13);
        box(ink,0,.335,-.192,.152,.032,.049,.012,.13);
        box(ink,0,-.313,.004,.553,.098,.217,.038);
        box(black,0,-.36,.02,.458,.022,.098,.012);
        box(steel,0,-.314,-.13,.368,.059,.077,.014);
        box(ink,0,-.067,.286,.151,.48,.055,.017,-.044);
        box(fire,0,-.215,.321,.079,.141,.012,.005,-.044);
        for(const s of sides){
          const a=-s*PI/2;
          box(white,s*.27,.229,-.14,.119,.22,.165,.028,0,s*.32);
          box(steel,s*.346,.011,-.051,.083,.35,.28,.045);
          tube(ink,s*.382,-.01,-.021,.154,.077,.15,0,0,a,8);
          tube(white,s*.424,-.01,-.021,.113,.034,.094,0,0,a,8);
          tube(fire,s*.446,-.01,-.021,.065,.017,.065,0,0,a,8);
          for(let j=0;j<3;j++)box(steel,s*(.092+j*.048),-.333,.144,.019,.014,.061,.004,0,-s*.24);
        }
        rod(ink,[-.37,-.135,.019],[-.392,-.213,.345],.021,.012);
        box(fire,-.395,-.217,.343,.043,.049,.081,.012,.25);
      },ceramic);
      part(node,'Vector • optics',({box})=>{
        box(cyan,0,-.374,.026,.346,.007,.037,.003);
        box(mint,0,-.379,.026,.121,.005,.021);
        for(const s of sides){
          box(cyan,s*.147,.362,.021,.174,.012,.043,.008,0,-s*.131);
          box(white,s*.154,.37,.025,.057,.005,.023,.002,0,-s*.131);
          box(cyan,s*.214,-.374,.026,.033,.008,.037,.003);
        }
      },lamp);
    }else{
      // Racing helmet with an inlaid ivory centre stripe, tinted goggles and a headset.
      part(node,'Comet • helmet',({add,ball,box,rod,tube,loft})=>{
        const skinTone=0xf4b27a;
        ball(skinTone,0,.043,-.039,.291,.283,.306,0,0,0,32);
        ball(stripe,0,.018,-.045,.31,.258,.265);
        ball(skinTone,0,.096,-.087,.275,.243,.254,0,0,0,24);
        ball(0xd4764b,0,.332,-.155,.034,.026,.019);
        rod(hide,[-.067,.314,-.215],[.011,.311,-.23],.009);
        rod(hide,[.011,.311,-.23],[.081,.304,-.198],.01);
        loft(scarlet,[[-.223,.226,.183,0,-.103],[-.166,.323,.262,0,-.079],
          [.011,.354,.323,0,-.041],[.118,.366,.336,0,0],[.239,.328,.309],[.317,.253,.228],[.371,.155,.143],[.398,0,0]],0,0,0,32);
        // Only the top and rear of the helmet are covered by a painted racing stripe.
        function band(w,color,y){
          const pts=[],idx=[];
          for(let j=0;j<=28;j++){
            const a=-.81+j*3.45/28;
            for(const sign of sides)pts.push(w*sign,-cos(a)*(.346+y)-.014,.076+sin(a)*(.324+y));
            if(j){const i=2*j;idx.push(i-2,i-1,i,i-1,i+1,i)}
          }
          const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setIndex(idx);g.computeVertexNormals();add(g,color,0,0,0)
        }
        band(.074,milk,.008);band(.027,navy,.012);
        loft(ink,[[-.069,.357,.33,0,-.035],[-.025,.367,.338,0,-.026],[.045,.368,.339,0,-.023]],0,0,0,32);
        box(bronze,0,-.365,-.004,.176,.041,.125,.018);
        box(ink,0,-.386,-.004,.129,.016,.077,.006);
        box(milk,0,-.396,-.004,.065,.011,.027,.003);
        ball(scarlet,0,.26,.157,.359,.157,.061,-.13,0,0,24);
        box(hide,0,.352,.004,.166,.036,.064,.012);
        for(const s of sides){
          const a=-s*PI/2;
          tube(ink,.324*s,-.01,-.066,.169,.092,.169,0,0,a);
          tube(milk,.381*s,-.01,-.066,.139,.05,.122,0,0,a);
          tube(scarlet,.412*s,-.01,-.066,.089,.021,.089,0,0,a);
          tube(gold,.429*s,-.01,-.066,.038,.01,.038,0,0,a);
          rod(hide,[s*.295,.068,-.147],[s*.192,.11,-.285],.032);
          for(const [r,c,depth] of [[.161,hide,.28],[.147,bronze,.309],[.125,navy,.325],[.097,0x155387,.341]])
            ball(c,s*.157,depth,-.005,r,.054,r*.81,0,0,-.3*s,22);
          ball(0x78e0f2,.16*s,.392,.018,.064,.009,.017,0,-.29,-.3*s);
          ball(white,.16*s+.027,.387,-.017,.023,.01,.012,0,-.29,-.3*s);
        }
        rod(ink,[.373,.026,-.108],[.246,.303,-.194],.016);
        ball(ink,.214,.321,-.194,.058,.044,.031);
      });
    }
    return node;
  }
  function mechSuit(body){
    part(body,'Vector • exosuit',({box,tube,ball})=>{
      box(ink,0,0,.875,.43,.33,.528,.074);
      box(steel,0,0,.72,.49,.346,.181,.043);
      box(ink,0,.167,.727,.22,.067,.134,.028);
      box(fire,0,.201,.73,.151,.026,.057,.007);
      box(ice,0,.013,1.082,.551,.409,.375,.066);
      box(ink,0,.119,1.174,.442,.256,.193,.045,.15);
      tube(black,0,0,1.302,.156,.178,.168,PI/2);
      tube(steel,0,0,1.262,.245,.067,.26,PI/2,0,0,10);
      box(ink,0,-.239,1.014,.418,.207,.478,.043);
      box(steel,0,-.343,1.021,.302,.044,.371,.029);
      box(black,0,-.366,1.032,.228,.02,.302,.022);
      for(const s of sides){
        box(white,s*.17,.176,1.098,.247,.143,.183,.031,.176,s*.28,-s*.13);
        box(steel,s*.218,.158,.889,.104,.104,.173,.021,0,-s*.3);
        box(white,s*.203,-.143,.753,.148,.142,.199,.036,0,-s*.221);
        box(black,s*.26,-.219,1.078,.163,.184,.503,.027,-.081,-s*.181);
        box(ice,s*.266,-.248,1.128,.145,.177,.351,.025,-.081,-s*.181);
        box(fire,s*.245,-.264,.983,.147,.172,.071,.012,-.081,-s*.181);
        tube(steel,s*.228,-.271,.852,.079,.136,.093,PI/2,0,0,10);
        tube(black,s*.228,-.271,.79,.068,.024,.068,PI/2,0,0,10);
        ball(ink,s*.194,0,.708,.083,.165,.117);
      }
    },ceramic);
    part(body,'Vector • energy cells',({box,tube})=>{
      for(const s of sides){
        box(cyan,s*.091,.253,1.156,.188,.015,.042,.005,0,-s*.36);
        tube(cyan,s*.228,-.271,.777,.054,.008,.054,PI/2,0,0,10);
        for(let i=0;i<3;i++)box(i===2?mint:cyan,s*.047,-.381,1.11-.075*i,.099,.016,.034,.006,0,-s*.42);
      }
    },lamp);
  }
  function flightSuit(body){
    part(body,'Comet • bomber jacket',({ball,tube,box,rod,star})=>{
      ball(navy,0,0,.821,.283,.211,.275);
      ball(denim,0,0,1.046,.319,.257,.289,0,0,0,24);
      ball(milk,0,0,1.247,.337,.283,.118,0,0,0,24);
      ball(scarlet,0,0,1.298,.265,.252,.093);
      box(hide,0,0,.758,.52,.403,.089,.031);
      box(gold,0,.214,.758,.114,.034,.084,.012);
      box(leather,0,.233,.758,.067,.011,.055,.003);
      box(gold,0,.239,1.022,.018,.05,.388,.005);
      box(hide,0,-.224,1.016,.443,.211,.466,.067);
      box(0x9e5432,0,-.292,1.087,.458,.106,.219,.037);
      box(leather,0,-.346,1.019,.082,.028,.157,.013);
      box(gold,0,-.362,1.014,.099,.018,.06,.01);
      tube(navy,0,-.352,1.123,.074,.018,.075);
      star(gold,0,-.365,1.123,.062,PI/2);
      for(const s of sides){
        box(hide,s*.198,.175,1.039,.067,.055,.415,.022,0,s*.123,-s*.42);
        box(bronze,s*.193,.209,1.027,.077,.028,.036,.006,0,s*.123,-s*.42);
        box(leather,s*.206,-.174,.787,.107,.118,.174,.021);
        for(let j=0;j<3;j++)rod(milk,[s*.073,-.351,1.142-.026*j],[s*(.169-.023*j),-.351,1.159-.026*j],.012,.006);
      }
    });
  }
  function catSuit(body){
    part(body,'Pilot • jetpack',({ball,box,tube})=>{
      ball(ink,0,0,.67,.305,.268,.329,0,0,0,20);
      ball(sea,0,0,.805,.353,.301,.355,0,0,0,24);
      ball(milk,0,.217,.889,.199,.105,.205);
      box(leather,0,0,.629,.582,.513,.103,.048);
      box(gold,0,.276,.629,.177,.049,.114,.014);
      box(ink,0,-.299,.822,.537,.28,.491,.102);
      box(orange,0,-.398,.828,.446,.143,.388,.058);
      box(red,0,-.414,.947,.428,.131,.134,.045);
      box(milk,0,-.49,.929,.094,.027,.07,.016);
      // Paw-print crest.
      ball(milk,0,-.474,.737,.069,.016,.053);
      for(const s of sides){
        ball(milk,s*.074,-.474,.793,.027,.013,.03);
        ball(milk,s*.027,-.474,.829,.024,.015,.031);
        tube(steel,s*.235,-.323,.712,.077,.31,.077,PI/2);
        tube(ink,s*.235,-.323,.57,.094,.102,.076,PI/2);
        tube(mint,s*.235,-.323,.517,.073,.023,.073,PI/2);
        tube(gold,s*.235,-.323,.784,.086,.051,.086,PI/2);
        ball(leather,s*.229,.205,.86,.045,.068,.216,0,-s*.31);
      }
      ball(teal,0,0,1.082,.373,.345,.121,0,0,0,24);
      ball(teal,-.21,-.222,1.07,.139,.124,.105);
      ball(gold,0,.332,1.027,.072);
    });
  }
  // Keep the feet on the floor when crouching. Each upper and lower limb is a
  // rigid mesh. Only their transforms change while the character moves.
  function hero(skin='mech'){
    const mech=skin==='mech',tabby=skin==='cat';
    const root=group(),body=group(root),head=pilotHead(body,skin);
    const ribbon=mech?null:scarf(body,tabby?teal:scarlet),curl=tabby?tail(body):null;
    const headZ=tabby?1.50:mech?1.635:1.608,hipZ=tabby?.511:.696,shoulderZ=tabby?.95:1.162;
    head.position.set(0,.018,headZ);
    if(ribbon)ribbon.position.set(-.19,-.229,tabby?1.071:1.279);
    if(curl)curl.position.set(0,-.256,.42);
    if(mech)mechSuit(body);else if(tabby)catSuit(body);else flightSuit(body);
    const limbs=[];
    for(const s of sides){
      const thigh=group(root),shin=group(root),boot=group(root),
            upper=group(body),lower=group(body),hand=group(body);
      const metal=mech?ceramic:satin;
      part(thigh,skin+' • thigh',({box,ball})=>{
        ball(tabby?ink:mech?black:navy,0,0,-.13,.111,.112,.208);
        if(mech){
          box(ice,0,.02,-.127,.219,.224,.225,.03,.09);
          box(steel,0,-.089,-.145,.117,.018,.119,.013);
        }
      },metal);
      part(shin,skin+' • shin',({box,ball,tube})=>{
        ball(ink,0,0,-.114,.103,.113,.197);
        if(mech){
          box(white,0,.014,-.143,.217,.216,.222,.032);
          box(ice,0,.102,-.03,.185,.088,.143,.021,.145);
          box(ink,0,-.096,-.147,.134,.028,.143,.014);
          box(cyan,0,-.116,-.143,.075,.014,.029,.004);
        }else{
          tube(tabby?milk:hide,0,0,-.173,.116,.153,.112,PI/2);
          tube(tabby?gold:bronze,0,0,-.132,.119,.033,.118,PI/2);
        }
      },metal);
      part(boot,skin+' • boots',({box})=>{
        const base=tabby?red:mech?ink:hide;
        box(base,0,.042,.118,.239,.353,.186,mech?.028:.068);
        box(tabby?milk:mech?steel:leather,0,.049,.037,.246,.365,.074,.021);
        box(tabby?gold:mech?fire:bronze,0,-.132,.127,.117,.021,.044,.008);
        if(mech)box(ice,0,.174,.136,.244,.148,.112,.017,.14);
      },metal);
      part(upper,skin+' • shoulder',({box,ball,tube})=>{
        ball(mech?black:tabby?sea:denim,0,0,-.126,.101,.111,.212);
        if(mech){
          box(ice,0,0,-.024,.217,.266,.214,.033);
          box(fire,0,0,-.058,.22,.273,.056,.012);
          box(steel,0,0,-.192,.173,.167,.104,.017);
        }else if(!tabby){
          tube(milk,0,0,-.113,.115,.059,.115,PI/2);
          tube(scarlet,0,0,-.151,.113,.032,.114,PI/2);
        }
      },metal);
      part(lower,skin+' • sleeve',({box,ball,tube})=>{
        ball(mech?steel:tabby?sea:cobalt,0,0,-.11,.093,.093,.177);
        if(mech)box(white,0,0,-.143,.199,.194,.194,.029);
        tube(mech?ink:tabby?gold:milk,0,0,-.233,.095,.074,.1,PI/2);
      },metal);
      const closed=part(hand,skin+' • gloves',({ball,box})=>{
        if(mech){
          box(ink,0,0,0,.169,.186,.173,.024);
          box(steel,0,-.078,0,.13,.037,.134,.012)
        }else ball(tabby?milk:leather,0,0,0,.097,.108,.111);
        ball(tabby?milk:mech?ink:hide,.058,.022,.053,.046,.087,.046);
      });
      const glove=mech?ink:tabby?milk:leather,pad=mech?steel:tabby?milk:hide;
      // Both palms stay outside the red side bands. The thumb rests on the
      // top lip and three curled fingers wrap underneath it.
      const cradle=part(hand,skin+' • cradle',({ball,box})=>{
        if(mech)box(glove,0,0,0,.126,.159,.155,.031);
        else ball(glove,0,0,0,.069,.089,.094);
        const tip=mech?.022:.024;
        for(const y of [-.049,0,.049]){
          ball(glove,-.023,y,-.077,.037,.024,.037);
          ball(pad,-.068,y,-.108,.057,.024,tip,0,-.07);
        }
        ball(glove,-.016,.002,.074,.041,.041,.039);
        ball(pad,-.068,.002,.111,.054,.033,.027,0,.04);
      });
      const handset=s<0?null:part(hand,skin+' • handset grip',({ball,box,rod})=>{
        if(mech)box(glove,0,0,0,.147,.134,.146,.029);
        else ball(glove,0,0,0,.082,.072,.087);
        for(const z of [-.052,-.003,.046]){
          ball(pad,-.061,-.044,z,.071,.022,.022);
        }
        rod(glove,[.044,-.01,.025],[.083,-.077,.03],.034,.028);
        rod(pad,[.083,-.077,.03],[.082,-.135,.063],.028,.023);
        ball(pad,.082,-.135,.063,.023);
      });
      const point=s>0?null:part(hand,skin+' • pointer',({ball,box,rod})=>{
        if(mech)box(glove,0,0,0,.138,.137,.128,.027);
        else ball(glove,0,0,0,.075,.076,.074);
        ball(pad,-.027,-.047,.043,.053,.032,.029);
        for(const y of [-.045,-.002])ball(glove,-.038,y,-.037,.042,.025,.036);
        rod(glove,[-.036,.034,-.004],[-.112,.052,-.034],.029,.024);
        ball(glove,-.112,.052,-.034,.025);
        rod(pad,[-.112,.052,-.034],[-.136,.054,-.086],.024,.019);
        ball(pad,-.136,.054,-.086,.019);
      });
      hand.scale.x=s;
      limbs.push({s,thigh,shin,boot,upper,lower,hand,closed,cradle,point,handset,
        from:new T.Vector3(),rot:new T.Quaternion()})
    }
    const gun=launcher(body),device=charge(),phone=group(body);
    const touch=part(device,'Star key',({tube,star})=>{
      tube(gold,0,0,0,.041,.008,.041,PI/2);
      star(milk,0,0,.005,.032);
    },lamp);
    body.add(device);device.scale.setScalar(.61);
    part(phone,'Call',({box,ball})=>{
      box(ink,0,0,0,.243,.062,.428,.024);
      box(teal,0,-.033,0,.216,.014,.365,.005);
      ball(milk,0,-.041,.042,.058,.009,.058);
      ball(sea,0,-.049,.042,.04,.005,.04);
      for(const s of sides)box(s===-1?red:mint,.05*s,-.046,-.108,.072,.022,.041,.01);
      box(steel,0,.032,0,.211,.011,.391,.012);
      ball(black,.06,.043,.139,.026,.01,.026);
    });
    const down=new T.Vector3(0,0,-1),d=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
    function link(m,u,v){
      d.subVectors(v,u);m.position.copy(u);m.scale.z=d.length()/.267;
      m.quaternion.setFromUnitVectors(down,d.normalize());
    }
    const sat=v=>Math.min(1,Math.max(0,v));
    const smooth=v=>{v=sat(v);return v*v*(3-2*v)};
    const hip=new T.Vector3(),pole=new T.Vector3(),aim=new T.Quaternion(),sight=new T.Euler();
    const local=new T.Matrix4(),target=new T.Vector3(),wrist=new T.Quaternion();
    // Place a knee or an elbow between two fixed contacts. The pole gives its
    // natural bend direction, projected perpendicular to the line of reach.
    function bend(first,last,length,px,py,pz){
      d.subVectors(c,a);
      const distance=d.length();d.multiplyScalar(1/(distance||1));
      pole.set(px,py,pz);pole.addScaledVector(d,-pole.dot(d)).normalize();
      const flex=Math.sqrt(Math.max(.0009,length*length-distance*distance*.25));
      b.lerpVectors(a,c,.5).addScaledVector(pole,flex);
      link(first,a,b);link(last,b,c)
    }
    let t=0,phase=0,call=0,crouch=0,weight=0,sprint=0,forward=0,side=0,turn=0;
    let air=0,wasGrounded=true,rise=0,landingTime=1,impact=0;
    let lastMode='',lastProgress=0,retrieve=1,change=1;
    function animate(dt,speed=0,grounded=true,mode='rpg',pitch=0,kick=0,plant=0,ads=0,motion){
      const planting=mode==='plant',calling=mode==='phone',carrying=mode==='c4'||planting;
      const handoff=planting&&motion?.handoff;
      if(lastMode!==mode){
        if(mode==='c4'&&lastMode&&(lastMode!=='plant'||lastProgress>.8))retrieve=0;
        else if(mode!=='c4')retrieve=1;
        change=lastMode&&!(lastMode==='c4'&&planting)?0:1;
        for(const limb of limbs){
          limb.from.copy(limb.hand.position);
          limb.rot.copy(limb.hand.quaternion);
        }
        lastMode=mode;
      }
      lastProgress=plant;
      change=sat(change+dt*5.9);
      retrieve=sat(retrieve+dt*3.45);
      const fade=1-Math.exp(-dt*15),direction=1-Math.exp(-dt*22);
      const pace=Math.abs(speed),strength=sat(pace/3.5);
      const vf=motion?.forward??pace,vs=motion?.side??0,vz=motion?.vz??0;
      weight+=((planting?0:strength)-weight)*fade;
      const effort=mode==='run'?smooth((pace-2.2)/(runWatch.sprint-2.2)):smooth((pace-6.3)/6.7);
      sprint+=(effort-sprint)*fade;
      const denom=Math.max(.1,Math.hypot(vf,vs));
      forward+=(vf/denom-forward)*direction;
      side+=(vs/denom-side)*direction;
      turn+=(Math.max(-1,Math.min(1,(motion?.turn||0)*.23))-turn)*fade;
      // A contact is followed by a brief compression, then the legs extend.
      if(grounded&&!wasGrounded){impact=air;landingTime=0}
      wasGrounded=grounded;
      air+=((grounded?0:1)-air)*(1-Math.exp(-dt*(grounded?31:19)));
      rise+=(Math.max(-1,Math.min(1,vz/6))-rise)*direction;
      landingTime+=dt;
      const u=landingTime/.068,land=impact*u*Math.exp(1-u);
      t+=dt;
      const cadence=(.72+.96*sat(pace/6.7)+.59*sprint)*(tabby?1.075:1);
      const stride=mode==='run'?runWatch.cadence(pace)/120:cadence*sat(pace/.7);
      phase=(phase+dt*stride*(1-.91*air))%1;
      call=calling?Math.min(1,call+dt*3.7):0;
      crouch=planting?smooth(plant*5.1):Math.max(0,crouch-dt*4.1);
      const phoneUp=smooth(call);
      // Lift the fingertip clear between the three key strikes. Slide across
      // only during the lifted part of the stroke.
      const tap=planting?smooth(1-Math.abs(plant-.25)/.062)+smooth(1-Math.abs(plant-.45)/.062)
        +smooth(1-Math.abs(plant-.65)/.062):0;
      const keyX=.115*(smooth((plant-.315)/.07)+smooth((plant-.515)/.07)-1);
      const pointUp=planting?smooth((plant-.024)/.145):0;
      const brace=planting?smooth((plant-.688)/.106):0;
      const lower=planting?smooth((plant-.698)/.102):0;
      const release=planting?smooth((plant-.825)/.131):0;
      const gait=weight*(1-air)*(1-crouch),angle=phase*2*PI;
      const support=gait*cos(angle),drive=-sin(angle)*gait;
      const bob=-cos(2*angle-.26)*gait,breath=sin(t*2.87)*(1-.7*weight);
      const swish=drive*(forward+.25*Math.abs(side)),lean=weight*(.105+.12*sprint)*(1-.66*ads);
      const shrink=(tabby?.19:.286)*crouch+(tabby?.08:.14)*land;
      const hipYaw=.205*swish-.28*weight*side;
      hip.set(.043*support+.006*breath,-.081*crouch-.034*land,hipZ-shrink+
        .009*breath+(.025+.017*sprint)*bob-(.025+.013*sprint)*gait);
      const twist=-(.149+.088*sprint)*swish*(1-.74*ads);
      body.rotation.set(.076*kick-lean*forward-.275*crouch-.031*ads-.093*land-.052*air*rise,
        -.033*support+lean*side+.067*turn-.012*breath,
        twist-.093*ads+.07*turn+.021*breath,'ZXY');
      // Torso bends around the hips. Keep the face and sightline steadier.
      body.position.set(0,0,-hipZ).applyQuaternion(body.quaternion).add(hip);
      head.rotation.set(.27*pitch+.50*lean*forward+.016*cos(2.4*t)-.23*crouch-.047*land+.04*air*rise,
        .12*phoneUp+.06*ads-.46*body.rotation.y+.022*drive,
        .041*sin(t*1.98)-.76*twist-.185*turn-.084*weight*side);
      if(curl){
        curl.rotation.y=.135*sin(t*3.25)+.083*drive+.265*crouch+.24*air;
        curl.rotation.z=.16*sin(t*2.13)-.146*support+.19*turn;
      }
      if(ribbon)ribbon.rotation.set(.005-.21*weight+.094*sin(t*5.1)+.073*drive+.15*air*rise,
        .255+.12*support,-.195+.124*sin(t*3.7)-.41*weight*side+.18*turn);
      gun.visible=mode==='rpg';device.visible=carrying&&!handoff;phone.visible=calling;
      gun.position.set(.70-.029*ads,-.124*kick+.07*ads,1.25+.02*ads-.012*bob);
      sight.set(pitch+.153*kick+.021*bob*(1-ads),.02*drive,.12*twist,'ZXY');
      aim.setFromEuler(sight);gun.quaternion.copy(body.quaternion).invert().multiply(aim);
      const phoneX=tabby?.61:.46;
      phone.position.set(.49+phoneUp*(phoneX-.49),.31-.235*phoneUp,shoulderZ+.044+phoneUp*(headZ-shoulderZ-.096));
      phone.rotation.set(.126-.28*phoneUp+.031*sin(t*3.5),.197*phoneUp,-.46-.68*phoneUp);
      if(handoff){
        // tickPlant takes over the prop in world space. Keep the wrists
        // aligned even when the final surface is tilted or vertical.
        body.updateWorldMatrix(true,false);
        handoff.updateWorldMatrix(true,false);
        local.copy(body.matrixWorld).invert().multiply(handoff.matrixWorld)
          .decompose(device.position,device.quaternion,device.scale);
      }else{
        const draw=smooth(retrieve);
        device.position.set(.214*(1-crouch)+.203*(1-draw),.476+.107*crouch-.18*(1-draw),
          shoulderZ-.18-.073*crouch-.085*lower-.231*(1-draw));
        device.rotation.set(.606-.34*crouch-.087*lower,0,-.14+.14*crouch);
        device.scale.setScalar(.61*Math.max(.001,draw));
      }
      touch.visible=tap>.05;
      touch.position.set(keyX,-.155,.311);
      const dx=tabby?.158:.157;
      for(const {s,boot,thigh,shin,upper,lower:sleeve,hand,closed,point,cradle,handset,from,rot} of limbs){
        // Opposite feet pass through a flat stance, toe-off and heel strike.
        // Quicker travel shortens contact and raises the rear heel.
        const q=(phase+(s<0?.5:0))%1,p=q*2*PI;
        const stance=.19-.078*sprint;
        const swing=sat((q-stance)/(1-stance*2));
        const arc=sin(PI*swing),lift=arc*arc*gait;
        const stroke=-sin(p+(.48+.32*sprint)*sin(p))*gait;
        const travel=stroke*forward*(.284+.092*sprint)*(tabby?.76:1);
        const lateral=gait*Math.abs(side);
        const toe=forward*gait*(.18*smooth((q-.68)*6)*(1-smooth((q-.83)*7))
          -(.49+.32*sprint)*arc*arc*(1-swing)*2)-air*(.23-.12*s+.16*rise);
        const roll=.132*lift*side;
        boot.rotation.set(toe,roll,-s*(.092+.115*lateral)-.32*weight*side,'ZXY');
        // Rotate around the sole's contacting edge instead of pushing it through the floor.
        const edge=Math.abs(sin(toe))*(toe>0?.1335:.2315)+.123*Math.abs(sin(roll));
        const tuck=air*Math.max(.004,.111+.091*s+.053*rise);
        boot.position.set(s*(dx+.022+.049*crouch+.101*lateral+.042*air)+stroke*side*.125,
          travel+.119*crouch*s+air*(.17*s-.08*rise),
          edge+(tabby?.75:1)*((.146+.099*sprint)*lift+tuck));
        a.set(s*dx*cos(hipYaw),s*dx*sin(hipYaw),.012*s*support).add(hip);
        c.set(0,0,.14).applyQuaternion(boot.quaternion).add(boot.position);
        bend(thigh,shin,tabby?.215:.301,s*(.106+.203*crouch)+weight*.24*side,1,0);

        a.set(s*(mech?.352:.301),0,shoulderZ);
        const gripping=s>0?(calling||carrying||gun.visible):planting;
        const swingArm=-s*(swish+.48*drive*Math.abs(side))*(1-.6*ads);
        c.set(s*(.391+.175*air+.058*lateral+.042*land)+turn*.057,
          .076+(.269+.086*sprint)*swingArm+.012*breath-.16*s*air,
          shoulderZ-.489+.133*swingArm*swingArm+.095*sprint+.093*sprint*swingArm+.175*air+.015*breath);
        wrist.setFromEuler(sight.set(gripping?.14:.51*swingArm+.13*sprint,s*(.087+.211*air),s*.09*drive));
        const pointing=s<0&&pointUp>.48&&brace<.34;
        cradle.visible=carrying&&(s>0||brace>.87)&&release<.5;
        if(point)point.visible=pointing;
        if(handset)handset.visible=calling;
        closed.visible=!cradle.visible&&!pointing&&!handset?.visible;
        if(s>0&&gun.visible){
          c.set(.019,.23,-.279).applyQuaternion(gun.quaternion).add(gun.position);
          wrist.copy(gun.quaternion);
        }else if(s>0&&phone.visible){
          c.set(.067,.109,-.109).applyQuaternion(phone.quaternion).add(phone.position);
          wrist.copy(phone.quaternion);
        }else if(gripping&&carrying){
          const scale=device.scale.x;
          cradle.scale.z=Math.max(.6,scale/.61);
          target.set(s*(.4*scale+.066),-.057,.136*scale);
          if(s<0){
            d.set(keyX*scale-.136,-.155*scale-.054,.317*scale+.105+.042*(1-tap));
            target.lerpVectors(d,target,brace);
            // Sweep around the side band, not down through the keypad.
            target.x-=.18*sin(PI*brace)+.078*sin(PI*pointUp);
            target.z=d.z+(.136*scale-d.z)*smooth((brace-.25)/.61)
              +.055*sin(PI*brace)*(1-smooth((brace-.48)/.3));
          }
          target.applyQuaternion(device.quaternion).add(device.position);
          const reach=s>0?1:pointUp;
          c.lerp(target,reach);
          wrist.slerp(device.quaternion,reach);
          if(release){
            // Slide off the two edges before pulling back towards the body.
            const withdraw=smooth((release-.25)/.75);
            d.set(s*.458,.33,shoulderZ-.384);
            c.lerp(d,withdraw);
            d.set(s*.123*smooth(release/.32)*(1-withdraw),0,0).applyQuaternion(wrist);
            c.add(d);
            wrist.slerp(aim.identity(),withdraw);
            d.subVectors(c,a);
            if(d.length()>.72)c.copy(a).addScaledVector(d.normalize(),.72);
          }
        }
        if(change<1){c.lerp(from,1-smooth(change));wrist.slerp(rot,1-smooth(change))}
        hand.position.copy(c);
        hand.quaternion.copy(wrist);
        if(handset?.visible&&change<1){
          phone.quaternion.copy(wrist);
          phone.position.set(-.067,-.109,.109).applyQuaternion(wrist).add(c);
        }
        if(s>0&&mode==='c4'&&change<1){
          const scale=device.scale.x;
          device.quaternion.copy(wrist);
          device.position.set(-.4*scale-.066,.057,-.136*scale).applyQuaternion(wrist).add(c);
        }
        // Meet the cuff behind the palm instead of at its centre, leaving
        // room for the rim of the prop alongside the sleeve.
        if(gripping&&(carrying||calling)){
          const grip=calling?1:(s>0?1:smooth((brace-.53)/.34))*(1-release);
          d.set(s*.044,calling?.034:-.041,0).applyQuaternion(wrist);
          c.addScaledVector(d,grip);
        }
        bend(upper,sleeve,.265,s*(gripping?.98:.32),-1,gripping?-1.1:-.4)
      }
    }
    // Use the same two-bone chains and skin meshes in both locomotion modes.
    // The bicycle supplies contact points in the pilot's local frame.
    function ride(y,z,tilt,feet,grips){
      gun.visible=device.visible=phone.visible=false;
      hip.set(0,y,z+(mech?.073:tabby?.147:.129));
      body.rotation.set(-tilt,0,0,'ZXY');
      body.position.set(0,0,-hipZ).applyQuaternion(body.quaternion).add(hip);
      head.rotation.set(tilt*.82+.012*cos(t*2.4),0,.025*sin(t*1.98));
      if(curl)curl.rotation.y+=.36;
      aim.copy(body.quaternion).invert();
      for(const {s,thigh,shin,boot,upper,lower,hand,closed,cradle,point,handset} of limbs){
        const i=s<0?0:1;
        boot.rotation.set(0,0,0);
        boot.position.copy(feet[i]);
        a.set(s*.159,hip.y,hip.z);
        c.copy(boot.position);c.z+=.14;
        bend(thigh,shin,.302,s*.23,1,0);
        closed.visible=true;cradle.visible=false;
        if(point)point.visible=false;
        if(handset)handset.visible=false;
        a.set(s*(mech?.352:.301),0,shoulderZ);
        c.copy(grips[i]).sub(body.position).applyQuaternion(aim);
        hand.position.copy(c);
        hand.quaternion.copy(aim);
        bend(upper,lower,.281,s*.54,-.63,-1)
      }
    }
    animate(0);return {root,animate,ride,device};
  }
  function charge(){
    const node=group();
    part(node,'Bubble • C4',({box,ball,rod,tube})=>{
      box(ink,0,0,.129,.752,.462,.258,.067);
      for(const s of sides){
        box(red,.315*s,0,.139,.169,.489,.269,.065);
        box(gold,.315*s,0,.182,.171,.069,.218,.018);
      }
      box(steel,0,0,.242,.519,.398,.08,.03);
      box(black,0,.037,.293,.435,.263,.042,.018);
      // Chunky light-up C4 display, readable from the follow camera.
      for(const [x,y,w,h] of [[-.096,.111,.115,.03],[-.147,.037,.029,.16],[-.096,-.04,.115,.03],
        [.035,.063,.029,.116],[.099,.017,.143,.028],[.133,.033,.028,.18]])box(mint,x,y,.319,w,h,.014);
      rod(ink,[-.313,.14,.231],[-.393,.162,.546],.018,.011);
      ball(red,-.394,.162,.55,.041);
      for(let i=0;i<3;i++)tube([red,gold,teal][i],(i-1)*.115,-.155,.289,.035,.036,.035,PI/2);
    });
    return node;
  }
  function rocket(){
    const node=group();
    part(node,'Firefly',({tube,box,ball})=>{
      tube(orange,0,0,0,.139,.751);
      tube(milk,0,.172,0,.146,.1);
      tube(ink,0,-.312,0,.147,.164);
      tube(red,0,.464,0,.148,.228,.062);
      ball(gold,0,.566,0,.066);
      tube(teal,0,-.417,0,.133,.072);
      for(const s of sides){box(ink,.143*s,-.277,0,.165,.196,.043);box(ink,0,-.277,.143*s,.043,.196,.165)}
    });
    return node;
  }
  function bomb(){
    const node=group();
    part(node,'Supernova',({loft,tube,box,star})=>{
      loft(orange,[[-1.12,0,0],[-1.05,.383,.383],[-.76,.62,.62],[-.396,.742,.742],
        [.35,.742,.742],[.626,.697,.697],[.907,.538,.538],[1.083,.313,.313],[1.164,0,0]],-PI/2);
      tube(ink,0,0,0,.751,.73,.751,0,0,0,32);
      for(const s of sides)tube(milk,0,.347*s,0,.768,.069,.768,0,0,0,32);
      for(let i=0;i<4;i++){
        const a=i*PI/2;
        star(gold,.754*sin(a),0,.754*cos(a),.305,0,a);
        box(ink,.46*sin(a),-1.103,.46*cos(a),.086,.781,.667,.032,0,a);
      }
      tube(ink,0,-1.072,0,.301,.689,.421);
      tube(gold,0,-1.448,0,.804,.153);
      tube(ink,0,-1.528,0,.735,.027);
      star(orange,0,-1.547,0,.533,PI/2);
    });
    return node;
  }
  function plane(skin='mech'){
    const root=group(),mech=skin==='mech',tabby=skin==='cat';
    const paint=tabby?orange:mech?ice:scarlet,wing=tabby?0x067477:mech?0x264968:0x224387;
    const trim=mech?fire:tabby?gold:0xff4c27,accent=mech?cyan:tabby?mint:gold;
    // Horizontal sections of the swept wing. The top is level between the
    // two bevels, so markings can sit directly in the skin of the wing.
    part(root,'Albatross • '+skin,({add,loft,tube,box,ball,star,rod})=>{
      loft(paint,[[-4.88,0,0,0,-.36],[-4.76,.21,.17,0,-.35],[-4.04,.46,.36,0,-.28],
        [-2.9,.71,.61,0,-.14],[-1.3,.98,.9],[.66,1.11,.99],[1.94,1.06,.92],
        [2.98,.93,.78],[3.56,.77,.63,0,.045],[3.98,.56,.46,0,.077],[4.34,.22,.22,0,.101],[4.4,0,0,0,.112]],-PI/2);
      loft(ink,[[3.72,.734,.602,0,.066],[4.006,.577,.477,0,.082],[4.32,.3,.305,0,.115],[4.52,0,0,0,.131]],-PI/2);
      loft(trim,[[3.61,.787,.63,0,.059],[3.75,.733,.603,0,.066]],-PI/2);
      // Cockpit tub, high rear headrest and front windscreen rim.
      ball(ink,0,1.207,.767,1.014,1.725,.43,-.052,0,0,28);
      ball(wing,0,1.184,.946,.975,1.598,.331,-.052,0,0,28);
      ball(black,0,1.184,1.042,.901,1.515,.271,-.052,0,0,28);
      box(ink,0,.54,1.219,1.1,.411,.52,.16,-.11);
      box(steel,0,.342,1.296,.678,.146,.184,.077,-.11);
      // Short raised spine with cooling louvers leading into the twin tail.
      loft(wing,[[-3.71,0,0,0,-.56],[-3.34,.237,.094,0,-.64],[-2.3,.372,.144,0,-.745],
        [-.71,.522,.215,0,-.887],[-.24,.511,.211,0,-.915],[.146,.403,0,0,-.938]],-PI/2);
      for(let q=0;q<5;q++)box(ink,0,-.65-.253*q,1.104-.033*q,.655-.035*q,.121,.062,.018,.13);
      for(const s of sides){
        // Inner wing roots are thicker and wider than the painted outer panels.
        const edge=x=>[2.689-.663*x,-1.951-.142*x];
        const panel=(x0,x1,c)=>{
          const p=[],idx=[];
          for(const x of (s>0?[x0,x1]:[x1,x0])){
            const [front,rear]=edge(x),h=.26-.02*x;
            // Seen from +X, winding runs from the leading edge over the top.
            for(const [y,z] of [[front,.19-h],[front-.12,.185],[front-.29,.19],
                [rear+.26,.19],[rear,.105],[rear+.16,.19-1.47*h],[front-.32,.19-2*h],[front-.08,.19-1.66*h]])
              p.push(s*x,y,z)
          }
          for(let i=0;i<8;i++){
            const k=(i+1)%8;idx.push(i,k,k+8,i,k+8,i+8);
            if(i>=2)idx.push(0,i,i-1,8,i+7,i+8)
          }
          const geo=new T.BufferGeometry();
          geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
          geo.setIndex(idx);geo.computeVertexNormals();add(geo,c,0,0,0)
        };
        const bands=[[0,wing],[5.014,milk],[5.202,accent],[5.42,milk],[5.573,trim],[6.393,ink],[6.559]];
        for(let k=1;k<bands.length;k++)panel(bands[k-1][0],bands[k][0],bands[k-1][1]);
        // Leading-edge flash, outer flaps, hinge seam and upturned winglet.
        rod(ice,[s*2.966,.557,.153],[s*4.919,-.735,.153],.046);
        for(const [x1,x2] of [[3.04,4.97],[5.006,6.321]]){
          const y1=edge(x1)[1]+.474,y2=edge(x2)[1]+.474;
          rod(ink,[s*x1,y1,.194],[s*x2,y2,.194],.022);
          rod(ink,[s*x2,y2,.194],[s*x2,y2-.375,.16],.021)
        }
        loft(trim,[[.072,.107,.569,s*6.476,-2.186],[.215,.12,.581,s*6.517,-2.244],
          [.628,.055,.346,s*6.672,-2.597],[.72,.027,.267,s*6.697,-2.69],[.732,0,0,s*6.7,-2.697]],0,0,0,12);
        const x=s*3.941,y=-1.132;
        tube(ink,x,y,.207,.775,.035,.775,PI/2,0,0,32);
        tube(milk,x,y,.232,.714,.022,.714,PI/2,0,0,32);
        if(tabby){
          ball(orange,x,y-.138,.249,.301,.244,.019);
          for(const m of sides){
            ball(orange,x+m*.325,y+.104,.25,.124,.137,.019);
            ball(orange,x+m*.123,y+.319,.25,.105,.123,.019)
          }
        }else if(mech){
          for(const m of sides)for(let j=0;j<2;j++)
            box(j?sea:fire,x+.204*m,y+.21-j*.32,.253,.533,.181,.025,.006,0,0,-m*.516)
        }else{
          tube(navy,x,y,.251,.563,.021,.563,PI/2,0,0,30);
          star(gold,x,y,.268,.497)
        }
        // Engine pods pass through the wing. Intake lips and exhaust nozzles
        // are inset to keep the silhouette crisp at the flight-camera scale.
        const a=2.394*s;
        loft(paint,[[-2.37,.595,.595,a],[-1.781,.677,.677,a],[.787,.721,.721,a],
          [1.492,.685,.685,a],[1.901,.595,.595,a]],-PI/2);
        tube(wing,a,1.548,0,.705,.226,.669);
        tube(milk,a,1.686,0,.681,.087,.67);
        tube(trim,a,1.83,0,.675,.214,.606);
        tube(black,a,1.95,0,.525,.055,.51);
        tube(steel,a,1.986,0,.201,.069,.122);
        for(let k=0;k<8;k++){
          const angle=k*PI/4;
          box(0x2b4658,a+.336*sin(angle),1.986,.336*cos(angle),.067,.028,.275,0,0,angle+.225)
        }
        for(let j=0;j<3;j++)box(ink,a,-.55-j*.235,.708-.01*j,.58,.113,.042,.02,.04);
        tube(wing,a,-1.805,0,.681,.257,.708);
        tube(milk,a,-2,0,.654,.148,.689);
        tube(trim,a,-2.186,0,.636,.256,.669);
        tube(ink,a,-2.421,0,.596,.235,.634);
        tube(steel,a,-2.548,0,.56,.123,.613);
        tube(black,a,-2.663,0,.469,.128,.539);
        // Tailplanes set outboard on each side of the raised rear fuselage.
        const rows=[[0,.142,.869,-.29,-3.656],[1.414,.108,.75,-.324,-4.039],
          [2.053,.095,.538,-.418,-4.253],[2.324,.064,.412,-.475,-4.409],[2.437,0,0,-.49,-4.583]];
        for(let j=1;j<rows.length;j++){
          const span=rows.slice(j-1,j+1).map(([w,...b])=>[s*w,...b]);
          loft([wing,wing,milk,trim][j-1],s>0?span:span.reverse(),0,PI/2,0,16);
        }
        const fin=[[.259,.141,1.037,1.006,-3.676],[.536,.139,.923,1.113,-3.823],
          [1.386,.108,.576,1.391,-4.246],[1.559,.102,.492,1.45,-4.322],
          [1.789,.085,.399,1.526,-4.414],[1.811,0,0,1.531,-4.417]];
        for(let j=1;j<fin.length;j++)loft([wing,wing,milk,trim,trim][j-1],
          fin.slice(j-1,j+1).map(([h,w,d,x,y])=>[h,w,d,x*s,y]),0,0,0,12);
        star(milk,1.641*s,-4.151,.479,.267,.026,-.085*s);
        // A separating strip along the fuselage and recessed pylon fairings.
        rod(wing,[.925*s,2.645,.078],[1.087*s,.57,.076],.078);
        rod(wing,[1.087*s,.57,.076],[.541*s,-3.775,.17],.092,.041);
        box(ink,4.775*s,-1.367,-.205,.177,1.011,.391,.074);
        box(steel,.674*s,-.21,-.867,.12,2.655,.258,.051);
      }
      ball(ink,0,-4.682,.35,.256,.345,.198);
      box(ink,0,-.21,-.809,1.415,2.765,.384,.115)
    },ceramic);
    const pilot=pilotHead(root,skin);
    pilot.scale.setScalar(tabby?1.2:1.51);
    const seat=tabby?1.603:1.631;
    pilot.position.set(0,1.249,seat);
    // The canopy is a transparent shell over the selected crew member. Its
    // painted arches are forward of the goggles and behind the headrest.
    const glass=new T.MeshStandardMaterial({color:0x4aaeff,transparent:true,opacity:.239,
      roughness:.255,metalness:.04,depthWrite:false});
    const dome=new T.Mesh(new T.SphereGeometry(1,32,20),glass);
    dome.position.set(0,1.209,1.039);dome.scale.set(.981,1.59,1.593);root.add(dome);
    part(root,'Albatross • windscreen',({rod,ball})=>{
      for(const d of [-.587,.663]){
        const h=Math.sqrt(1-d*d),y=1.209+1.59*d;
        const edge=a=>[.985*h*cos(a),y,1.021+1.61*h*sin(a)];
        for(let k=0;k<12;k++)rod(ink,edge(k*PI/12),edge((k+1)*PI/12),.033)
      }
      const rim=t=>[.963*cos(t),1.209+1.589*sin(t),1.014-.059*sin(t)];
      for(let i=0;i<32;i++)rod(ink,rim(PI*i/16),rim(PI*(i+1)/16),.042);
      ball(ice,-.433,1.67,2.397,.059,.284,.029,-.357,-.725,-.164);
      ball(ice,-.449,1.28,2.466,.063,.07,.035,0,-.712)
    });
    const plumes=[];
    for(const s of sides){
      const flare=part(root,'Albatross • thrust',({loft,tube})=>{
        tube(0x058db2,0,0,0,.401,.018,.401);
        loft(cyan,[[-.316,.002,.003],[-.126,.279,.279],[0,.325,.325]],-PI/2,0,0,16);
        loft(white,[[-.323,.001,.001],[-.201,.222,.222],[-.124,.263,.263]],-PI/2,0,0,16);
      },lamp);
      flare.position.set(s*2.394,-2.727,0);plumes.push(flare)
    }
    const lamps=part(root,'Albatross • lights',({ball})=>{
      for(const s of sides)ball(s<0?red:mint,6.517*s,-1.658,.217,.084,.122,.075);
      ball(red,0,-4.934,.351,.103)
    },lamp);
    const doors=[],rails=[],ready=[0,0],strips=[];
    for(const s of sides){
      const rail=rocket();rail.scale.setScalar(2.05);
      rail.position.set(4.775*s,-1.373,-.571);root.add(rail);rails.push(rail);
      const door=group(root,s*.661,-.21,-.968);
      part(door,'Albatross • bay',({box})=>box(wing,0,0,0,.638,2.636,.154,.064))
        .position.set(-s*.325,0,-.124);
      doors.push(door)
    }
    for(const [c,id] of [[gold,'bay'],[mint,'rail']]){
      strips.push(part(root,'Albatross • '+id+' indicator',({box})=>{
        for(const s of sides)box(c,2.394*s,.279,.722,.17,1.097,.029,.012)
      },lamp))
    }
    let time=0,side=0,open=0;
    function release(kind){
      if(kind==='missile'){
        const i=side;side=1-side;
        ready[i]=time+.5;rails[i].visible=false;
        return rails[i].getWorldPosition(new T.Vector3())
      }
      open=.61;
      return root.localToWorld(new T.Vector3(0,-.21,-2.16))
    }
    function animate(dt,speed=0,kind='nuke'){
      time+=dt;open=Math.max(0,open-dt);
      const active=kind==='missile';
      strips[0].visible=!active;strips[1].visible=active;
      for(let i=0;i<2;i++){
        plumes[i].scale.y=.99+.019*Math.abs(speed)+.088*sin(39*time+i);
        const progress=Math.min(1,Math.max(0,1+(time-ready[i])/.126));
        rails[i].visible=progress>0;
        rails[i].scale.setScalar(2.05*progress);
        doors[i].rotation.y=-sides[i]*Math.min(1,open/.229,(.61-open)/.096)*1.044
      }
      lamps.visible=time%1.33<1.24;
      pilot.rotation.z=.144*sin(time*1.7);pilot.position.z=seat+.017*sin(4*time)
    }
    return {root,animate,release}
  }
  return {hero,plane,charge,rocket,bomb,part,lamp};
})();
