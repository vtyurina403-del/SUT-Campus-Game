'use strict';
const campusRun=(()=>{
 const reward=6000,here=()=>armor.active?.pos||player;
 const names={foot:'自己跑',bike:'自行车',ebike:'电动车',tank:'坦克',ifv:'步战车',salvo:'喀秋莎'};
 const pins=[],prev=new V();
 let route=[],index=0,meters=0,goal=2000,selection='foot',riding=false;
 let heading=0,speed=0,seconds=0,skipFrame=false,ring;
 let wait=0,check=false,nextReminder=0,since=0,savedLook=0;
 const active=()=>route.length>0;
 const mounted=()=>active()&&(riding||onWheels());
 const next=()=>route[index];
 const pace=()=>onWheels()?mode:riding?selection:'foot';
 const watch=runWatch.create();
 let quietUntil=0,adVisible=false,lastResult='';
 function create(){
  if(ring)return;
  for(let i=1;i<=5;i++){
   const c=document.createElement('canvas');c.width=c.height=160;
   const g=c.getContext('2d');
   g.fillStyle='#122d41';g.beginPath();g.arc(80,72,69,0,2*PI);g.fill();
   g.moveTo(53,125);g.lineTo(80,159);g.lineTo(107,125);g.fill();
   g.strokeStyle='#ffca3f';g.lineWidth=8;g.beginPath();g.arc(80,72,59,0,2*PI);g.stroke();
   g.font='900 85px Arial';g.fillStyle='#fff4cd';g.textAlign='center';g.fillText(i,80,102);
   const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;
   const pin=new T.Sprite(new T.SpriteMaterial({map:t,depthWrite:false}));
   pins.push(pin);scene.add(pin)
  }
  ring=new T.Mesh(new T.RingGeometry(5.55,6,56),new T.MeshBasicMaterial({color:0x29f2b4,transparent:true,opacity:.88,side:T.DoubleSide,depthWrite:false}));
  scene.add(ring)
 }
 function draw(){
  ring.visible=!!next();
  for(let i=0;i<5;i++){
   const p=route[i],pin=pins[i],current=i===index;
   pin.visible=current;
   if(!pin.visible)continue;
   p.z=height(p.x,p.y)+3.1;
   pin.position.copy(p);
   if(!front.steady)pin.position.z+=sin(now*3)*.17;
   const v=here();
   pin.scale.setScalar(clamp(hypot(p.x-v.x,p.y-v.y)*.17,1.5,5));
   ring.position.set(p.x,p.y,p.z-2.98)
  }
 }
 function align(){
  const p=next(),v=here();
  if(!p){announce('五站已集齐，继续跑满里程');return}
  yaw=atan2(p.x-v.x,p.y-v.y);pitch=-.125;
  if(riding)heading=yaw;
  if(onWheels())lookUntil=now+2
 }
 function resetPulse(){
  sound.correct(false);wait=8+Math.random()*3;check=false;since=0
 }
 function shake(){
  if(!check||paused||!mounted())return;
  resetPulse();quietUntil=max(quietUntil,now+3);
  sound.play('click',.62,1.28);announce('校正成功 · 继续计程',1.1)
 }
 function phoneMotion(){
  if(!active()||paused||adVisible||document.hidden)return;
  // Always honour a requested correction, including when already late.
  if(check&&mounted()){shake();return}
  if(!coarse||now<quietUntil||watch.speed<.5)return;
  // Let an early shake just ahead of the prompt count too.
  if(mounted()&&wait<1.25){check=true;shake();return}
  adVisible=true;
  setPause(true);ui.menu.hidden=true;
  runAd.show(closeAd)
 }
 function closeAd(){
  if(!adVisible)return;
  adVisible=false;runAd.hide();quietUntil=now+25;
  resume();paintUI()
 }
 function changed(){
  if(!active())return;
  if(onWheels())riding=false;
  keys.delete('RunSprint');
  skipFrame=true;speed=0;velocity.x=velocity.y=0;
  watch.clear();quietUntil=max(quietUntil,now+1);
  if(!mounted()&&check){check=false;wait=2;sound.correct(false)}
  rideMotion.start(phoneMotion);
  thumbs.update()
 }
 function swap(){
  if(!active()||paused)return;
  if(onWheels()){choose('rpg');return}
  if(selection==='foot'){
   const car=armor.nearby(player);
   if(car)choose(car,true);
   else open();
   return
  }
  riding=!riding;heading=yaw;
  changed();announce(riding?'已骑上'+names[selection]:'已改为跑步',1.1)
 }
 function start(){
  if(active()||busy())return;
  const from=inAir()?jet:here();
  const p=safeFloor(from.x,from.y)||safeFloor(HOME.x,HOME.y);
  if(!p){$('#routeTip').textContent='找不到安全起点，请先复原校园。';return}
  const course=runCourse.generate(p.x,p.y,goal);
  if(course.length!==5){$('#routeTip').textContent='安全点不足，请先复原校园。';return}
  papers.stop();treasure.stop();relocate(p);
  route=course.map(({x,y,name})=>Object.assign(new V(x,y,0),{name}));
  index=meters=seconds=0;quietUntil=0;prev.copy(player);
  riding=selection!=='foot';resetPulse();changed();
  savedLook=arm;arm=6.2;
  create();draw();align();quest.sideQuest();
  resume();renderGame(0);paintUI();
  announce('校园跑 · 先去 1 号点 '+next().name,2)
 }
 function stop(){
  if(!active())return;
  keys.delete('RunSprint');
  route=[];riding=false;speed=0;watch.clear();
  if(adVisible){adVisible=false;runAd.hide()}
  arm=savedLook;check=false;sound.correct(false);rideMotion.stop();
  for(const pin of pins)pin.visible=false;
  ring.visible=false;
  cycles.update(0,null);ui.runPanel.hidden=true;ui.hud.classList.remove('running');
  velocity.x=velocity.y=0;
  quest.sideQuest();thumbs.update()
 }
 // Accumulate only ordinary horizontal displacement from drive(), never a
 // relocation, a parked vehicle swap or a frame rendered in a paused menu.
 function step(dt,elapsed=dt){
  if(!active()||paused)return;
  // Count active time even when physics is capped, the rider is parked or
  // cadence correction blocks mileage. Allow a finish on the last tick.
  const left=runWatch.duration-seconds;
  const fraction=elapsed>left+1e-7?left/elapsed:1;
  seconds=elapsed>=left-1e-7?runWatch.duration:seconds+elapsed;
  advance(dt*fraction,fraction<1?prev.clone().lerp(here(),fraction):here());
  if(active()&&seconds>=runWatch.duration){
   const missing=[];
   if(index<5)missing.push('还有 '+(5-index)+' 个点未打卡');
   if(meters<goal)missing.push('还差 '+Math.ceil(goal-meters)+' 米');
   stop();front.retryRun('20 分钟已到，'+missing.join('，'),start,true)
  }
 }
 function advance(dt,p){
  const delta=hypot(p.x-prev.x,p.y-prev.y);
  const valid=!skipFrame&&dt>0&&delta<=dt*42+.15;
  prev.copy(p);skipFrame=false;
  draw();
  if(!valid){watch.clear();return}
  const inRide=mounted();
  watch.sample(dt,delta,!inRide&&grounded);
  if(inRide){
   // A faster ride uses up the interval sooner. Stationary time never
   // schedules another prompt, and the grace window is measured in game time.
   if(!check&&delta>dt*.25){
    wait-=dt*clamp(delta/dt/12,1,1.6);
    if(wait<=0){check=true;since=now;nextReminder=3;sound.correct()}
   }
   if(check){
    const elapsed=now-since;
    // Measure from the original prompt, including while parked or the meter is frozen.
    if(elapsed>=nextReminder){sound.correct();nextReminder+=2}
    if(elapsed>=5)return
   }
  }
  const wasShort=meters<goal;
  meters+=delta;
  const q=next();
  if(q&&hypot(q.x-p.x,q.y-p.y)<=6&&abs(q.z-3.1-p.z)<3){
   index++;sound.play('click',.8,1+.11*index);
   if(index<5)announce('打卡 '+index+'/5　下一站 '+next().name,1.7);
   else if(meters<goal)announce('五站打卡完成 · 再跑 '+Math.ceil(goal-meters)+' m',2.8);
   draw()
  }
  if(index<5){
   if(wasShort&&meters>=goal)announce('里程达标 · 还差 '+(5-index)+' 个点，继续计程',2.6);
   return
  }
  if(meters<goal)return;
  const result=Math.floor(meters)+' m · '+runWatch.clock(seconds)+' · 平均配速 '+runWatch.average(meters,seconds)+'/km';
  stop();
  if(runWatch.fast(meters,seconds)){
   front.retryRun(result,start);
   return
  }
  const paid=wallet.earn(reward,'校园跑');
  lastResult=result;
  announce('完赛 '+Math.floor(meters)+' m · '+runWatch.clock(seconds)+(paid?'　+'+formatScore(paid)+' 金币':''),5);
  ui.toast.classList.add('runFinish')
 }
 function steer(dt,side,gas,look){
  const electric=selection==='ebike',maxSpeed=electric?22:15;
  const v=velocity.x*sin(heading)+velocity.y*cos(heading);
  const target=gas<0?3*gas:maxSpeed*gas;
  const accel=gas===0?10:v*target<0?22:electric?12:8;
  if(abs(v)<.01&&abs(speed)>1.5)speed=0;
  speed+=clamp(target-speed,-dt*accel,dt*accel);
  const steer=side*dt*(v<-.4?-1:1)*(2.1-.48*abs(v)/maxSpeed);
  heading+=steer;
  if(look)lookUntil=now+1;
  if(now>=lookUntil){
   yaw+=steer;
   if(gas>0)yaw+=angle(heading-yaw)*(1-exp(-dt*3))
  }
  return speed
 }
 function paint(){
  ui.hud.classList.toggle('running',active());
  ui.runPanel.hidden=!active();
  if(!active())return;
  const p=next(),inRide=mounted();
  const m=Math.floor(meters);
  writeText(ui.runMeters,m+' / '+goal+' m');
  const used=Math.floor(seconds+1e-8),left=runWatch.duration-used;
  writeText(ui.runTime,runWatch.clock(used));
  writeText(ui.runLeft,'剩余 '+runWatch.clock(left));
  ui.runLeft.classList.toggle('urgent',left<=60);
  const late=inRide&&check&&now-since>=5;
  if(watch.updated()){
   const fast=runWatch.fast(meters,seconds);
   writeText(ui.runAverage,meters?'平均 '+runWatch.average(meters,seconds)+'/km　'+(fast?'快于 2′50″':'达标 ≥ 2′50″'):'平均配速须 ≥ 2′50″/km');
   ui.runAverage.classList.toggle('warn',fast);
   ui.runRisk.hidden=!fast;
   if(fast){
    const waitTime=runWatch.recovery(meters,seconds);
    const rest=waitTime<60?waitTime+' 秒':runWatch.clock(waitTime);
    writeText(ui.runRisk,watch.speed>=.25?'按此配速完赛，成绩无效、无金币':
     runWatch.fast(meters,runWatch.duration)?'剩余时间不足，配速无法达标':'静止再等 '+rest+'，平均配速可达标')
   }
   writeText(ui.runPace,runWatch.pace(watch.speed));
   writeText(ui.runCadence,watch.steps);
   const band=runWatch.band(watch.speed);
   writeText(ui.runBand,band);
   ui.runBand.classList.toggle('warn',band==='过慢'||band==='过快');
   writeText(ui.runMode,inRide?names[pace()]:watch.speed>runWatch.jog+.25?'冲刺':'跑步')
  }
  ui.runMeter.classList.toggle('met',meters>=goal);
  ui.runBar.firstElementChild.style.transform='scaleX('+min(1,m/goal)+')';
  ui.runSprint.hidden=inRide;
  ui.runSprint.classList.toggle('pressed',!inRide&&!!(held('ShiftLeft')||held('ShiftRight')||held('RunSprint')));
  ui.runAim.hidden=!p;
  writeText(ui.runAim,coarse?'指路':'指路 G');
  const label=inRide?'下车':selection!=='foot'?'上车':armor.nearby(player)?'驾驶':'换方式';
  writeText(ui.runSwap,coarse?label:label+' F');
  ui.rhythm.hidden=!inRide||!check;
  if(check&&inRide){
   const left=Math.ceil(5-(now-since));
   ui.rhythm.classList.toggle('late',late);
   writeText(ui.rhythm,(late?'计程暂停':left+' s')+'　'+(coarse?'步频校正 · 轻摇或点这里':'按空格校正步频'))
  }
 }
 function open(){
  if(busy())return;
  if(!paused)setPause(true);
  quest.page('earn')
 }
 function bind(){
  ui.earnNow.onclick=ui.runMeter.onclick=open;
  writeText(ui.runSprint,coarse?'冲刺':'按住 Shift 冲刺');
  ui.runSprint.title=coarse?'移动时长按冲刺':'移动时按住 Shift 冲刺';
  ui.runAim.onclick=align;ui.runSwap.onclick=swap;
  ui.rhythm.onclick=shake
 }
 function menu(){
  let pick=pace();
  if(!active())pick=selection;
  const live=active(),types=['foot','bike','ebike'];
  const progress=(meters>=goal?'里程达标 · ':'')+(next()?'下一站 '+(index+1)+' 号点 · '+next().name:'五站已齐 · 再跑 '+Math.ceil(goal-meters)+' m');
  const controls=types.map(id=>'<button data-cycle="'+id+'" aria-pressed="'+(id===pick)+'"><img alt="" src="'+runThumbs[id]+'"><span>'+names[id]+'</span></button>').join('');
  wallet.refresh();
  ui.book.innerHTML='<div class="earnGrid"><section class="campCard">'+
   '<div class="runTitle"><strong>校园跑</strong><b class="coin">+6,000</b><span>余额 '+formatScore(wallet.balance)+'</span></div>'+
   (live?'<div class="runChoices"><strong>'+Math.floor(meters)+' / '+goal+' m</strong><span>已打卡 '+index+'/5</span></div>':
    '<div class="runChoices"><button data-km="2000" aria-pressed="'+(goal===2000)+'">男生 2 km</button><button data-km="1600" aria-pressed="'+(goal===1600)+'">女生 1.6 km</button></div>')+
   '<div class="rideChoices">'+controls+'</div>'+
   '<p id="routeTip">'+(live?progress:lastResult?'上次 '+lastResult:'按 1 → 5 打卡并跑满里程。静止时继续计时。')+'</p>'+
   '<div class="paceRule"><span>限时 20 分钟</span><span>平均配速快于 2′50″/km，成绩无效，无金币。</span></div>'+
   '<div class="runBottom">'+(live?'<button id="endRun">结束本次</button>':'')+
    '<button id="runStart">'+(live?'继续校园跑':papers.active?'结束送报并开跑':treasure.active?'结束集邮并开跑':'开始校园跑')+'</button></div></section>'+
   '<div class="earnList">'+activities.paperCard()+penalty.card()+(!live&&!papers.active?treasure.card():'<button id="runMap">查看路线地图　→</button>')+
   '<button id="earnStory"><strong>主线任务</strong><b>+2,000 / 站</b><span>终点 +5,000，可重玩</span></button>'+
   '<button id="earnBadge"><strong>校园勋章</strong><b>+1,000 / 枚</b><span>首次解锁成就时领取</span></button>'+
   '<div><strong>建筑倒塌</strong><b>+2,000 / 栋</b><span>整栋倒塌后自动到账</span></div></div></div>'+activities.equipment();
  activities.bind();
  const each=(key,fn)=>ui.book.querySelectorAll('['+key+']').forEach(fn);
  const tip=$('#routeTip'),note=tip.textContent;
  function explain(){
   const hint=pick==='foot'?(coarse?'推摇杆跑步，长按「冲刺」加速。晃手机会弹出校园梗广告。':'WASD 跑步，按住 Shift 冲刺。'):(coarse?'按提示轻摇或点校正，平时晃动会弹广告。':'骑得越快，越要留意空格校正提示。');
   tip.textContent=note+' '+hint
  }
  explain();
  each('data-km',b=>b.onclick=()=>{
   goal=Number(b.dataset.km);each('data-km',v=>v.setAttribute('aria-pressed',b===v))
  });
  each('data-cycle',b=>b.onclick=()=>{
   pick=b.dataset.cycle;each('data-cycle',v=>v.setAttribute('aria-pressed',b===v));explain()
  });
  $('#runStart').onclick=()=>{
   if(!live){selection=pick;start();return}
   if(pick!==pace()){
    if(onWheels()){
     if(!armor.leave(player)){tip.textContent='请先把车开到空地再切换。';return}
     mode='rpg';grounded=true;velocity.set(0,0,0);camLift=player.z
    }
    selection=pick;riding=pick!=='foot';heading=yaw;changed()
   }
   resume();renderGame(0);paintUI()
  };
  if(live){
   $('#endRun').onclick=()=>{stop();resume();renderGame(0);paintUI();announce('校园跑已结束')};
  }
  if(live||papers.active)$('#runMap').onclick=()=>campusMap.open();
  else $('#postRunToggle').onclick=()=>{quest.page('story');$('#postRunToggle').click()};
  $('#earnStory').onclick=()=>quest.page('story');
  $('#earnBadge').onclick=()=>quest.page('honor')
 }
 return {step,align,open,menu,bind,paint,swap,stop,changed,shake,steer,closeAd,get adVisible(){return adVisible},skip(){skipFrame=true},
  get active(){return active()},get ride(){return riding?selection:null},get mounted(){return mounted()},
  get heading(){return heading},get target(){return next()},get count(){return index},get route(){return route},
  get meters(){return meters},get goal(){return goal},get due(){return check&&mounted()}}
})();
