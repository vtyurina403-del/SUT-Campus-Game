'use strict';
const quest=(()=>{
 const stages=[
  ['湿脚印','靠近小动物，按 F 摸摸它','毕业展还没开门，地上多了一串湿脚印。跟着它，你看见一只小家伙守着半张明信片。'],
  ['明日邮戳','用 RPG 击破红色封蜡','邮戳上的日期是明天。信上只剩一句「别再等我了」，署名被一枚红蜡印封住了。'],
  ['末班邮车','驾车在 16 秒内连过三道门','蜡印里夹着一张旧车票。毕业那晚，你错过了开往湖边的末班车。现在，站牌又亮了。'],
  ['邮戳长了翅膀','连击飞行邮戳，打灭三格灯','没到站就听见了扑翅声。邮戳每落下一次，信上就少一个字。赶在字迹消失前把它拦下来！'],
  ['半张明信片','在蓝箱旁安装 C4 并拨号','邮戳背面刻着你的学号。你想起那晚在草坪边藏过一只蓝箱子，里面有信的另一半。'],
  ['湖畔之约','点亮三盏湖灯，放一场烟花','拼好的信上写着「别再等我了，烟花你来放。」原来写信的人是当年的你。向湖灯发射，或用飞机在湖心投弹。']
 ];
 const ending='三盏灯照亮了湖水，明信片上慢慢浮现出一行新字。「那晚没赶上，这次我到了。」';
 const badges=[
  ['初次亮相','单次拆除至少 1 块模型',1],
  ['一气呵成','连续命中 5 次',5],
  ['一呼百应','一次拨号引爆 4 枚装置',4],
  ['河面回响','首次击破一段桥面',1],
  ['十万火力','单局达到 100,000 分',100000],
  ['全能驾驶员','单局用任意 5 种装备得分',5],
  ['拨动分针','通过主线第 3 站',3],
  ['准时开幕','完成全部 6 站主线',6]
 ];
 const key='burst.time.v1';
 const stageReward=i=>i===stages.length-1?5000:2000,badgeReward=1000;
 let level=0,free=false,hits=0,lit=0,earned=Array(badges.length).fill(0),stored=true;
 try{
  const data=JSON.parse(localStorage.getItem(key)||'{}');
  if(Number.isInteger(data.level))level=clamp(data.level,0,stages.length);
  if(Array.isArray(data.earned))earned=earned.map((_,i)=>clamp(data.earned[i]|0,0,badges[i][2]));
  free=data.free===true;hits=level===3?clamp(data.hits|0,0,2):0;
  if(level===5){lit=clamp(data.lit|0,0,6);hits=(lit&1)+((lit>>1)&1)+((lit>>2)&1)}
 }catch{stored=false}
 function save(){
  if(wallet.developer)return;
  try{localStorage.setItem(key,JSON.stringify({level,free,hits,earned,lit}));stored=true}catch{stored=false}
 }

 const target=new V(),messages=[],bands=[],seals=new T.Group(),stamp=new T.Group(),box=new T.Group();
 const gates=[],lamps=[],rocketsFX=[];
 const gold=0xffc732,teal=0x10eacc,red=0xff453e,navy=0x112337,ivory=0xfff1cb;
 // Keep the run clear of the sign and stone next to the first junction.
 const lane=.12,runway=[19,50,81].map(d=>[655+lane*d,-454+d]);
 const centers=[[472,-465,8],[487,-471,10],[503,-475,8]].map(p=>new V(...p));
 const colors=[0xff6047,0xffcb31,0x00e2d9];
 const num=i=>String(i+1).padStart(2,'0');
 const touring=()=>campusRun.active||papers.active;
 const active=()=>!touring()&&!treasure.active&&!free&&level<stages.length;
 const live=()=>active()&&now>=activeAt;
 const actor=()=>inAir()?jet:armor.active?.pos||player;
 const boatDist=(o,p)=>hypot(o.x-p.x,o.y-p.y);
 let activeAt=0,prizeEnd=0,blink=0,gate=0,deadline=0,vehicle=null,previous=new V(),reverse=false;
 let sparks,nightUntil=0;
 // The same few materials are used on the seal, the timing arches and lanterns.
 const materials=new Map();
 function part(group,g,color,x=0,y=0,z=0,glow=false){
  const k=color+(glow?0x1000000:0);
  if(!materials.has(k))materials.set(k,glow?new T.MeshBasicMaterial({color}):
   new T.MeshStandardMaterial({color,roughness:.46,metalness:.11,emissive:color,emissiveIntensity:.17}));
  const m=new T.Mesh(g,materials.get(k));m.position.set(x,y,z);group.add(m);return m
 }
 const block=(o,c,x,y,z,w,h,d,glow=false)=>part(o,new T.BoxGeometry(w,h,d),c,x,y,z,glow);
 function disc(o,c,r,h,z){
  const m=part(o,new T.CylinderGeometry(r,r,h,32),c,0,0,z);m.rotation.x=PI/2;return m
 }
 function seal(o,winged){
  disc(o,navy,1.29,.47,0);disc(o,red,1.24,.41,.2);disc(o,gold,1.09,.08,.42);disc(o,red,1.01,.09,.48);
  // A tiny cream envelope with a folded flap, raised stamp and two tails.
  block(o,ivory,0,0,.56,1.36,.89,.11,true);
  for(const s of [-1,1]){
   block(o,red,s*.31,.19,.63,.81,.092,.06,true).rotation.z=s*.64;
   block(o,winged?teal:red,s*.47,-1.32,-.12,.54,.82,.15).rotation.z=s*.28;
   if(winged)for(let i=0;i<3;i++)
    block(o,i===1?ivory:gold,s*(1.71-i*.1),.6-i*.35,0,1.46-i*.28,.28,.22,true).rotation.z=s*.25
  }
  if(winged)for(let i=-1;i<=1;i++)bands.push(block(o,teal,i*.68,-1.94,.3,.56,.18,.16,true))
 }
 function arch(x,y,index){
  const o=new T.Group();scene.add(o);o.position.set(x,y,0);
  o.rotation.z=-Math.atan(lane);
  for(const s of [-1,1]){
   block(o,navy,s*5.6,0,2.75,.44,.44,5.5);
   block(o,teal,s*5.6,0,3,.52,.53,3.1,true);
   for(let j=0;j<2;j++)block(o,gold,s*5.6,0,.42+j*.59,.61,.58,.3,true);
   block(o,teal,s*4.92,0,5.83,2.06,.53,.44,true).rotation.y=s*.61
  }
  block(o,navy,0,0,6.48,8.62,.45,.63);
  block(o,gold,0,0,6.48,8.71,.51,.22,true);
  block(o,navy,0,0,6.48,2.52,.58,1.31);
  const lights=[];
  for(let i=0;i<3;i++)lights.push(block(o,teal,(i-1)*.62,0,6.48,.39,.64,.68,true));
  gates.push({root:o,lights,index})
 }
 function lamp(p,i){
  const o=new T.Group();scene.add(o);
  const body=part(o,new T.SphereGeometry(2.65,12,10),colors[i],0,0,0,true);body.scale.z=1.14;
  for(const s of [-1,1]){
   part(o,new T.CylinderGeometry(1.38,1.38,.46,14),navy,0,0,2.77*s).rotation.x=PI/2;
   part(o,new T.TorusGeometry(2.29,.12,6,24),ivory,0,0,1.54*s,true)
  }
  for(let j=-1;j<=1;j++)block(o,gold,j*.48,0,-3.68,.2,.2,j?1.35:2.16,true);
  o.position.copy(p);lamps.push(o)
 }
 function init(){
  // Earlier saves recorded progress without paying for it. The wallet
  // stores each claim alongside the balance, including genuine replays.
  for(let i=0;i<level;i++)wallet.earn(stageReward(i),stages[i][0],'stage'+i);
  badges.forEach(([name,,limit],i)=>{
   if(earned[i]===limit)wallet.earn(badgeReward,name,'badge'+i)
  });
  seal(seals,false);seal(stamp,true);
  block(box,navy,0,0,0,2.9,1.9,2.03);
  block(box,0x199ab7,0,0,.13,3.04,2.03,1.51);block(box,navy,0,0,.93,3.2,2.17,.31);
  for(const s of [-1,1])block(box,gold,s*.89,0,.18,.26,2.22,1.85);
  block(box,ivory,0,0,.98,3.29,.28,.19,true);
  for(const s of [-1,1])block(box,teal,0,s*1.05,.25,1.07,.09,.19,true);
  scene.add(seals,stamp,box);runway.forEach(([x,y],i)=>arch(x,y,i));centers.forEach(lamp);
  sparks=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({fog:false}),2400);
  sparks.name='湖畔烟花';sparks.count=0;sparks.frustumCulled=false;scene.add(sparks);
  place()
 }
 function place(){
  seals.visible=stamp.visible=box.visible=false;
  for(const {root} of gates)root.visible=false;
  for(const m of lamps)m.visible=false;
  if(!active())return;
  if(level===0){
   const a=life.nearestPet?.(actor());
   if(a)target.set(a.x,a.y,a.z+(a.lift||0)+.8);
   else target.set(652.2,-454.7,height(652.2,-454.7)+1)
  }else if(level===1){
   target.set(643.8,-473,4.3);
   seals.visible=live();seals.position.copy(target)
  }else if(level===2){
   for(const {root,lights,index} of gates){
    const pos=root.position;pos.z=height(pos.x,pos.y);
    const k=reverse?2-index:index;
    root.visible=live()&&k>=gate;
    lights.forEach((m,i)=>m.visible=i<=k);
    if(k===gate)target.set(pos.x,pos.y,pos.z+3.1)
   }
  }else if(level===3){
   const sweep=5.3*sin(now*1.26);
   target.set(638+sweep,-374-sweep*.5,5.8+1.22*cos(now*1.96));
   stamp.visible=live();stamp.position.copy(target);
   bands.forEach((m,i)=>m.visible=i<3-hits)
  }else if(level===4){
   target.set(674,-372,height(674,-372)+1.21);
   box.visible=live();box.position.copy(target);box.position.z+=.12*sin(now*2.5);box.rotation.z=.6*now
  }else{
   for(let i=0;i<3;i++){
    lamps[i].visible=live()&&!(lit&(1<<i));
    lamps[i].position.z=centers[i].z+.63*sin(now*2+i)
   }
   const n=!(lit&2)?1:!(lit&1)?0:2;
   target.copy(lamps[n].position)
  }
 }
 function face(mesh){
  mesh.quaternion.copy(camera.quaternion);
  mesh.rotateZ(.085*sin(now*2.65)+(blink>now?.19*sin(78*now):0));
  mesh.scale.setScalar(blink>now?.87:1)
 }
 // Firework shells rise from the water and burst in a gold, coral or jade
 // sphere. A short ballistic trail is rendered in one shared instanced draw.
 const pen=new T.Object3D(),tone=new T.Color();
 function shell(i,delay,big=false){
  const p=centers[i];
  rocketsFX.push({x:p.x+(big?35*(i-1):0),y:p.y-(big?10*(i-1):0),t:now+delay,
   c:colors[i],s:big?(i===1?4.5:3.2):1});
  nightUntil=max(nightUntil,now+delay+3.5)
 }
 function fireworks(){
  if(!nightUntil)return;
  lighting(mix(night,1,ease((nightUntil-now)/1.4)));
  let n=0;
  function spark(x,y,z,r,c){
   pen.position.set(x,y,z);pen.scale.setScalar(r);pen.updateMatrix();
   sparks.setMatrixAt(n,pen.matrix);sparks.setColorAt(n++,tone.setHex(c))
  }
  for(let j=rocketsFX.length-1;j>=0;j--){
   const {x,y,t,c,s}=rocketsFX[j],age=now-t;
   if(age>2.45){rocketsFX.splice(j,1);continue}
   if(age<0)continue;
   if(age<.68){
    for(let k=0;k<10;k++)spark(x,y,(age/.68*25-k*.61)*s,.32*s*(1-k*.09),gold);
    continue
   }
   for(let i=0;i<56;i++){
    const a=i*2.39996,h=(i+.5)/28-1,b=Math.sqrt(1-h*h),speed=10+3.9*sin(81*i);
    for(let k=0;k<4;k++){
     const u=age-.68-k*.039;if(u<0)continue;
     const r=s*speed*u/(1+.33*u);
     spark(x+cos(a)*r*b,y+sin(a)*r*b,s*(25-5*u*u)+h*r,
      s*(.46-k*.083)*(1-ease((u-.38)/1.39)),i%5===0||!k?ivory:c)
    }
   }
  }
  sparks.count=n;
  if(n)sparks.instanceMatrix.needsUpdate=sparks.instanceColor.needsUpdate=true;
  if(now>=nightUntil)nightUntil=0
 }
 function cancelRace(note){
  gate=deadline=0;vehicle=null;
  if(note)announce(note,2.3)
 }
 function race(){
  const car=armor.active,p=actor();
  // A map jump or dismount cancels a timed run. Losing a race never
  // requires resetting the story. Start again from the nearer end.
  if(gate&&(now>deadline||car!==vehicle||previous.distanceTo(p)>10))
   cancelRace(now>deadline?'超时了，从最近的门再跑一次':'接力中断，重新穿过起点门');
  if(!gate)reverse=boatDist(p,gates[2].root.position)<boatDist(p,gates[0].root.position);
  place();
  if(!car||!live()||paused)return;
  previous.copy(car.pos);
  // A narrow band across the arch, wide enough for a full-speed 100 ms step.
  const dx=p.x-target.x,dy=p.y-target.y;
  if(abs(car.speed)<.5||abs(dx-lane*dy)>5.56||abs(dy+lane*dx)>1.94)return;
  if(!gate){vehicle=car;deadline=now+16}
  if(++gate===3){cancelRace();finish(true);return}
  announce('通过 '+gate+'/3　还剩 '+Math.ceil(deadline-now)+' 秒',.83);place()
 }
 function update(){
  fireworks();
  if(papers.active){target.copy(papers.target);return}
  if(campusRun.active){if(campusRun.target)target.copy(campusRun.target);return}
  if(treasure.active){
   treasure.update();
   if(treasure.active){target.copy(treasure.target);return}
  }
  if(!active())return;
  if(level===2)race();else place();
  if(level===1)face(seals);
  if(level===3)face(stamp)
 }
 const ray=new T.Ray(),sphere=new T.Sphere();
 function pickGoal(o,d,len,near=.05){
  let best=pick(o,d,len,near);
  if(!live())return best;
  ray.set(o,d);
  function test(center,r){
   sphere.center.copy(center);sphere.radius=r;
   const p=ray.intersectSphere(sphere,new V());
   if(!p)return;
   const distance=p.distanceTo(o);
   if(distance>=near&&distance<=min(len,best?.distance??Infinity))best={point:p,distance}
  }
  if(level===1||level===3)test(target,level===1?1.48:1.92);
  if(level===5)for(const m of lamps)if(m.visible)test(m.position,2.83);
  return best
 }
 function order(){
  if(level===0)return coarse?'靠近动物，点摸摸':'靠近动物按 F 抚摸';
  if(level===1)return 'RPG 击破红蜡印';
  if(level===2)return gate?'已过 '+gate+'/3 门 · '+Math.ceil(max(0,deadline-now))+' 秒':
   onWheels()?'穿过首门开始计时':coarse?'开车穿过三道门':'按 4、5 或 6 驾车过门';
  if(level===3)return '击中飞行邮戳 '+hits+'/3';
  if(level===4)return charges.length?(coarse?'点手机拨号':'按两次 E 拨号'):'蓝箱旁长按安装 C4';
  if(inAir()){
   if(airMode!=='nuke')return coarse?'点载荷切换重磅航弹':'Q 重磅航弹 · 瞄准湖心';
   const close=boatDist(dropPoint,target)<10;
   return close?'现在投弹！':'对准湖灯投弹'
  }
  return '击亮湖灯 '+hits+'/3 · RPG 或飞机'
 }
 function finish(bonus=false){
  const title=stages[level][0],last=level===5;
  const paid=wallet.earn(stageReward(level),title,'stage'+level,true);
  level++;hits=lit=0;activeAt=now+.72;place();save();
  prizeEnd=0;
  for(let i=messages.length-1;i>=0;i--)if(messages[i][3])messages.splice(i,1);
  messages.unshift([title+'　✓'+(paid?'　+'+formatScore(paid)+' 金币':''),last?ending:stages[level][2],last?7:5,true]);
  if(bonus){
   score+=1500;
   recordBest()
   after('',0,0)
  }
  return last?6000:1500
 }
 function pet(){
  if(!live()||level!==0)return false;
  finish(true);return true
 }
 function hit(p,r,type){
  if(!live()||level===0||level===2)return 0;
  if(level===5){
   const air=type==='nuke';let earnedNow=0;
   for(let i=0;i<lamps.length;i++){
    if(lit&(1<<i))continue;
    const q=lamps[i].position;
    if((air?boatDist(q,p):p.distanceTo(q))>r+2.8)continue;
    lit|=1<<i;hits++;earnedNow++;shell(i,.14+earnedNow*.23,air)
   }
   if(!earnedNow)return 0;
   if(hits===3){
    for(let i=0;i<6;i++)shell(i%3,1.64+i*.47,air);
    return finish()
   }
   save();place();announce('湖灯点亮 '+hits+'/3',1.28);return 500*earnedNow
  }
  if(p.distanceTo(target)>r+1.55)return 0;
  if(level===1&&type!=='rpg'||level===4&&type!=='c4'){
   if(!busy())announce('主线 · '+order(),1.65);
   return 0
  }
  if(level===3){
   hits+=type==='tank'?2:1;
   if(hits<3){blink=now+.19;place();save();return 250}
  }
  return finish()
 }
 function after(type,spans,count){
  let dirty=false;
  const progress=[count,combo,type==='c4'&&calling?calling.initial-charges.length:0,spans,score,completed.size,level,level];
  badges.forEach(([name,,maxVal],i)=>{
   const v=min(maxVal,progress[i]);
   if(earned[i]>=v)return;
   dirty=true;earned[i]=v;
   if(v===maxVal){
    const paid=wallet.earn(badgeReward,name,'badge'+i);
    messages.push(['★ '+name+(paid?'　+'+formatScore(paid)+' 金币':''),badges[i][1],2.25])
   }
  });
  if(dirty)save()
 }

 function reset(){
  campusRun.stop();papers.stop();treasure.stop();
  cancelRace();reverse=false;
  level=hits=lit=prizeEnd=activeAt=blink=messages.length=0;
  rocketsFX.length=sparks.count=nightUntil=0;lighting(night);
  ui.prize.hidden=true;place();save()
 }
 function align(){
  if(campusRun.active){campusRun.align();return}
  if(!(active()||treasure.active||papers.active)||busy()||plant||phone)return;
  place();
  if(treasure.active)target.copy(treasure.target);
  if(papers.active)target.copy(papers.target);
  const p=actor(),distance=boatDist(target,p);
  const a=atan2(target.x-p.x,target.y-p.y);
  if(inAir()){heading=a;bank=0;planeLook=0}
  else{
   const aim=!treasure.active&&!papers.active&&(level===1||level===3||level===5);
   const offset=aim&&!onWheels()&&!firstPerson?mix(arm,4.5,zoom)*clamp(camera.aspect*.237,.104,.411)*(camera.aspect<.87?1.44:1):0;
   yaw=a-Math.asin(clamp(offset/max(.01,distance),0,.65));
   pitch=firstPerson?clamp(atan2(target.z-p.z-eyeHeight(),distance),-.48,.48):
                     clamp(atan2(target.z-p.z-(onWheels()?4.29:1.86),distance+(onWheels()?9.8:0)),-.45,.45)
  }
 }
 function radar(ctx,x,y,r){
  if(campusRun.active){if(!campusRun.target)return;target.copy(campusRun.target)}
  else if(papers.active)target.copy(papers.target);
  else if(!active()&&!treasure.active)return;
  let dx=(target.x-x)*r,dy=(y-target.y)*r;
  const k=min(1,143/max(.01,hypot(dx,dy)));
  ctx.save();ctx.translate(dx*k,dy*k);ctx.rotate(PI*.25);
  ctx.fillStyle='#14243a';ctx.fillRect(-16,-16,32,32);
  ctx.fillStyle='#fff2c9';ctx.fillRect(-12,-12,24,24);
  ctx.fillStyle='#ff4036';ctx.fillRect(-8,-8,16,16);ctx.restore()
 }
 function paint(){
  if(campusRun.target)target.copy(campusRun.target);
  if(papers.active)target.copy(papers.target);
  const a=active(),p=inAir()?jet:armor.active?.pos||player;
  const d=round(hypot(target.x-p.x,target.y-p.y));
  function label(el,v){if(el.textContent!==v)el.textContent=v}
  const collecting=treasure.active;
  if(touring()!==ui.objective.classList.contains('runTrack')||papers.active!==ui.objective.classList.contains('delivering')){
   ui.objective.classList.toggle('runTrack',touring());
   ui.objective.classList.toggle('delivering',papers.active);
   ui.objective.setAttribute('aria-label',papers.active?'校报投递进度':campusRun.active?'校园跑进度':'主线与成就');
   label(ui.objective.querySelector('kbd'),touring()?'K':'J')
  }
  if(papers.active){
   label(ui.chap,'送报 '+papers.count+'/4');label(ui.site,papers.target.name);
   label(ui.order,(papers.index?'靠近投递 +1,000':'到校部取报')+' · '+d+' m')
  }else if(campusRun.active){
   label(ui.chap,'校园跑 '+campusRun.count+'/5');label(ui.site,campusRun.target?.name||'打卡完成');
   label(ui.order,campusRun.target?'下一站 '+(campusRun.count+1)+' 号点 · '+d+' m':'还差 '+Math.ceil(campusRun.goal-campusRun.meters)+' m · 自由跑')
  }else{
  label(ui.chap,collecting?'集邮 '+treasure.collected+'/6':free?'自由':a?'主线 '+(level+1)+'/6':'已通关');
  label(ui.site,collecting?'拾光邮路':free?'校园漫游':a?stages[level][0]:'如约而至');
  ui.prize.classList.toggle('skyPrize',inAir());
  label(ui.order,collecting?treasure.order()+' · '+d+' m':free?'集邮赚金币 · 继续主线':a?order()+' · '+d+' m':'集邮赚金币 · 重玩主线');
  }
  ui.beacon.hidden=!(live()||collecting||campusRun.target||papers.active)||busy()||phone||!!plant;
  if(!ui.beacon.hidden){
   const v=target.clone().project(camera),w=innerWidth,h=innerHeight;
   let x=(1+v.x)*w*.5,y=(1-v.y)*h*.5;
   const side=angle(atan2(target.x-p.x,target.y-p.y)-(inAir()?heading:yaw));
   const out=v.z>1||v.z<0||x<40||x>w-40||y<60||y>h*.84;
   const icon=ui.beacon.firstElementChild;
   if(out){
    x=side>0?w-42:42;y=.47*h;
    icon.style.transform='rotate('+(side>0?'-90':'90')+'deg)'
   }else{
    y=max(49,y-16-min(.21*h,h*1.95/(max(1,camera.position.distanceTo(target))*2*Math.tan(camera.fov*PI/360))));
    icon.style.transform=''
   }
   // When the objective is under the flight reticle the HUD already
   // gives its distance. Keep the projected landing marker readable.
   if(inAir()&&!out){
    const aim=dropPoint.clone().project(camera);
    if(abs(x-(1+aim.x)*w*.5)<100&&abs(y-(1-aim.y)*h*.5)<84)ui.beacon.hidden=true
   }
   // In a low viewport the distance is already shown in the objective.
   // Keep the floating copy off the watch and its finish warning.
   const nearWatch=campusRun.active&&!out&&abs(x-w*(coarse?.46:.5))<max(166,w*.17);
   ui.beacon.classList.toggle('nearWatch',nearWatch&&y<(coarse?201:241));
   ui.beacon.style.left=x+'px';ui.beacon.style.top=y+'px';
   label(ui.beacon.lastElementChild,(out&&!coarse?'G  ·  ':'')+d+' m')
  }
  if(ui.demolished.hidden&&!busy()&&!plant&&!phone&&now>=prizeEnd&&messages.length&&now>=toastUntil){
   const [title,note,duration]=messages.shift();
   ui.prize.innerHTML='<b>'+title+'</b><span>'+note+'</span>';prizeEnd=now+duration
  }
  ui.prize.hidden=!ui.demolished.hidden||now>=prizeEnd||busy()||!!plant||phone
 }
 function bind(){
  ui.objective.onclick=()=>{setPause(true);page(touring()?'earn':'story')};
  for(const id of ['crew','earn','story','honor','wall','author'])ui[id+'Tab'].onclick=()=>page(id)
 }
 function page(id){
  for(const name of ['crew','earn','story','honor','wall','author'])ui[name+'Tab'].setAttribute('aria-selected',id===name);
  ui.honorTab.querySelector('span').textContent='成就 '+earned.filter((v,i)=>v>=badges[i][2]).length+'/'+badges.length;
  ui.menu.querySelector('header b').textContent=id==='earn'?'赚金币':id==='crew'?'角色与操作':id==='wall'?'时光留言墙':id==='story'?'主线任务':id==='author'?'作者来信':'个人成就';
  ui.pilotPane.hidden=id!=='crew';ui.book.hidden=id==='crew'||id==='author'||id==='wall';ui.wallPane.hidden=id!=='wall';ui.authorPane.hidden=id!=='author';
  ui.menu.querySelector('article').scrollTop=0;
  if(id==='wall')capsule.show();
  if(ui.book.hidden){ui.book.replaceChildren();return}
  if(id==='earn'){campusRun.menu();return}
  const done=level===6,story=id==='story';
  let html='<div class="intro"><b>'+(story?'明天寄来的明信片':'校园勋章册')+'</b><p>'+
   (story?(done?ending:stages[level][2]):
   ('每枚勋章首次解锁奖励 '+formatScore(badgeReward)+' 金币。'+(stored?'复原校园后保留成就。':'当前窗口无法保存，成就仅在本次游戏中有效。')))+'</p></div>';
  if(story){
   html=(touring()?'<button id="manageRun">'+(papers.active?'送校报':'校园跑')+'进行中 · 查看进度</button>':treasure.card())+html+
    '<div class="questBtns"><button id="roam">'+(free?'继续主线':'自由漫游')+'</button><button id="follow">'+(done?'重玩主线':'朝向目标并继续')+'</button></div>';
   html+='<ol class="chapters">'+stages.map(([name,instruction],i)=>
    '<li class="'+(i<level?'passed':i===level?'current':'')+'"><i>'+(level>i?'✓':num(i))+'</i><b>'+name+'</b><span>'+(i===level?order():coarse&&i===0?'靠近小动物，点摸摸':instruction)+'</span><em class="bounty">'+(level>i?'已领 ':'+')+formatScore(stageReward(i))+'</em></li>').join('')+'</ol>'+
    '<p class="stagePay">每站完成自动发放金币，重玩仍有奖励。</p>'
  }else{
   html+='<div class="medals">'+badges.map(([name,note,n],i)=>
    '<div class="'+(earned[i]>=n?'won':'')+'"><svg viewBox="0 0 46 54"><path d="M10 28v25l13-8 13 8V28" fill="#288f94"/><circle cx="23" cy="21" r="19"/><use href="#star" width="29" height="29" x="8.5" y="6.5"/></svg><div><b>'+name+'</b><small>'+note+'</small><progress value="'+earned[i]+'" max="'+n+'"></progress></div></div>').join('')+'</div>'
  }
  ui.book.innerHTML=html;
  if(story){
   if(touring())$('#manageRun').onclick=()=>page('earn');
   else $('#postRunToggle').onclick=()=>{
    if(treasure.active)treasure.stop('已结束集邮');
    else if(!treasure.start())return;
    cancelRace();place();
    if(treasure.active)target.copy(treasure.target);
    resume()
   };
   $('#roam').onclick=()=>{campusRun.stop();papers.stop();treasure.stop();free=!free;cancelRace();place();save();resume()};
   $('#follow').onclick=()=>{campusRun.stop();papers.stop();treasure.stop();free=false;if(done)reset();place();save();align();resume()}
  }
 }
 function pianoUnlocked(){
  messages.unshift(['图书馆倒塌 · 天降钢琴已解锁',
   (coarse?'点天降钢琴':'按 7')+' 或切换轰炸机载荷，每架 '+formatScore(wallet.cost)+' 金币。'+(wallet.stored?'复原后仍可使用。':'本次解锁仅当前窗口有效。'),4])
 }
 return {init,bind,update,paint,align,radar,reset,page,pianoUnlocked,sideQuest(){cancelRace();place()},pick:pickGoal,hit,after,pet,
  get stored(){return stored},get stage(){return level},get target(){return active()?target:null}}
})();
