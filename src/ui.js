'use strict';
const ui={},slots=['rpg','c4','plane','tank','ifv','salvo'];
// Resolve the locale while loading so the first hit doesn't pay its setup cost.
const formatScore=new Intl.NumberFormat('en-US').format;
let toastUntil=0,awardUntil=0,receiptUntil=0;
function announce(text,seconds=1.6){
 ui.toast.classList.remove('runFinish');
 ui.toast.textContent=text;toastUntil=now+seconds
}
function popScore(gain,chain,won){
 ui.gain.textContent='+'+formatScore(gain);
 if(won)toastUntil=0;
 ui.streak.textContent=won?'全能挑战完成':chain>1?chain+' 连击！':'命中！';
 awardUntil=now+(won?2:1.25);
 ui.award.animate([{scale:'.6',opacity:.25},{scale:'1.15',opacity:1,offset:.5},{scale:'1'}],{duration:290})
}
function resetUI(){awardUntil=toastUntil=receiptUntil=0;lastMap=-1}
function initWallet(){
 const price=formatScore(wallet.cost);
 ui.debit.textContent='−'+price;
 for(const el of document.querySelectorAll('#hud .price'))el.textContent=price;
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 let coins=0;
 wallet.listen((delta,model,source)=>{
  const amount=wallet.balance,full=formatScore(amount);
  ui.pianoDrop.title=wallet.developer?'天降钢琴 · 免费 (7)':wallet.piano?'天降钢琴 · 每架 '+price+' 金币 (7)':'天降钢琴 · 摧毁图书馆后永久解锁 (7)';
  ui.pianoDrop.setAttribute('aria-label',ui.pianoDrop.title);
  ui.pianoDrop.classList.toggle('pianoLocked',!wallet.piano);
  ui.pianoDrop.querySelector('.price').textContent=wallet.developer?'免费':wallet.piano?price:'未解锁';
  ui.coinBalance.classList.toggle('unlimited',wallet.developer);
  ui.coinBalance.textContent=wallet.developer?'∞':amount<1000000?full:amount<1e8?Math.floor(amount/10000)+'万':Math.floor(amount/1e8)+'亿';
  ui.coinBalance.setAttribute('aria-label',wallet.developer?'开发者模式 · 无限金币':'金币余额 '+full);
  ui.hud.classList.toggle('shortCoins',amount<wallet.cost);
  if(delta){
   const stack=delta>0&&coins>0&&now<receiptUntil;
   coins=stack?coins+delta:delta;
   const label=model?.name||source||'金币';
   ui.pianoName.textContent=stack&&ui.pianoName.textContent!==label?'奖励合计':label;
   ui.debit.textContent=(coins>0?'＋':'−')+formatScore(abs(coins));
   ui.receipt.classList.toggle('profit',coins>0);
   receiptUntil=now+(coins>0?2.2:1.5)
  }
  if(delta&&!motion.matches&&!front.steady)
   ui.coinBalance.animate([{transform:'scale(1.13)',color:delta>0?'#52ffe0':'#ff9c76'},{transform:'scale(1)'}],{duration:430})
 })
}
let locked=false,relativeFallback=false,lookSpeed=1;
function releaseInput(){
 keys.clear();thumbs.reset();fireHeld=aimHeld=false;
 cancelPlant()
}
function capture(){
 if(coarse||paused||locked)return;
 canvas.focus({preventScroll:true});
 const fallback=()=>{if(!paused&&!locked)relativeFallback=true};
 try{canvas.requestPointerLock()?.catch(fallback)}catch{fallback()}
}
function setPause(on){
 paused=on;rideMotion.pause(on);releaseInput();ui.menu.hidden=!paused;last=0;
 ui.hud.hidden=clean||paused;
 if(on){
  quest.page("crew");
  ui.logbook.hidden=!cores.history.length;ui.logbook.open=false;
  ui.logTitle.textContent='本局炸毁记录 · '+cores.history.length;
  ui.logNames.textContent=cores.history.join('　/　');
  relativeFallback=false;
  if(document.pointerLockElement)document.exitPointerLock();
  sound.stop();ui.record.innerHTML='最高分 <strong>'+formatScore(best)+'</strong>　本局已拆 <strong>'+totalBroken+'</strong> 块';
  flash=0
 }else {canvas.focus({preventScroll:true});sound.sync()}
}
function resume(){setPause(false);capture()}
function switchTime(){
 night=1-night;lighting(night);ui.day.textContent=night?'切到白天':'切到夜晚';
 if(paused)renderGame(0)
}
function audioIcon(){
 ui.waves.setAttribute('d',sound.muted?'M17 9l6 6m0-6-6 6':'M17 9q3 3 0 6M20 5q6 7 0 14');
}
function toggleAudio(){
 sound.toggle();audioIcon();front.save();
 announce(sound.muted?'已静音':'已开启音效',1)
}
function lookAround(dx,dy,speed){
 if(paused||busy()||plant||phone)return;
 if(onWheels()||campusRun.ride)lookUntil=now+1.2;
 const factor=speed*lookSpeed*(1-zoom*.53);
 if(inAir()){
  heading+=dx*factor*.68;planeLook=clamp(planeLook-dy*factor*.65,-.19,.25)
 }else{
  yaw+=dx*factor;
  pitch=clamp(pitch-dy*factor*.84,onWheels()?-.48:-.83,onWheels()?.48:.84)
 }
}
function fireStart(){if(!campusRun.active&&!paused&&!busy()){fireHeld=true;action()}}
function fireEnd(){fireHeld=false;cancelPlant()}
function scopeStart(){if(campusRun.active)return;if(phone){phone=false;return}if(!plant&&!busy())aimHeld=true}
function bindControls(){
 for(const name of ['pointerdown','keydown'])addEventListener(name,()=>{if(!paused)sound.sync()},{capture:true});
 // Ask for confirmation only during the browser's reserved close shortcut.
 if(!desktop)window.addEventListener('beforeunload',e=>{
  if(inAir()&&!paused&&(held('ControlLeft')||held('ControlRight'))){
   e.preventDefault();e.returnValue=true
  }
 });
 window.addEventListener('blur',()=>{if(!paused&&ui.menu)setPause(true)});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&!paused&&ui.menu)setPause(true)});
 document.addEventListener('pointerlockchange',()=>{
  const was=locked;
  locked=document.pointerLockElement===canvas;
  if(locked){relativeFallback=false;if(paused)document.exitPointerLock()}
  else if(was&&!paused)setPause(true)
 });
 document.addEventListener('pointerlockerror',()=>{if(!paused&&!locked)relativeFallback=true});
 window.addEventListener('keydown',e=>{
  if(penalty.active){penalty.key(e);return}
  if(campusRun.adVisible){
   if(e.code==='Escape'){e.preventDefault();if(!e.repeat)campusRun.closeAd()}
   return
  }
  if(front.handlesKey(e))return;
  if(paused&&e.target.closest?.('input,textarea,select,[contenteditable]')){
   if(e.key==='Escape'&&!e.isComposing)e.target.blur();
   return
  }
  if(campusMap.active||e.metaKey||e.altKey||e.isComposing)return;
  const k=e.code;
  if(k==='Tab'||k==='Space'||k.startsWith('Arrow')||k.startsWith('Control')||(inAir()&&e.ctrlKey))e.preventDefault();
  if(e.repeat)return;
  if(k==='KeyM'&&!e.ctrlKey){e.preventDefault();campusMap.open();return}
  if(k==='KeyK'&&!e.ctrlKey){
   if(paused&&ui.earnTab.getAttribute('aria-selected')==='true')resume();
   else campusRun.open();
   return
  }
  if(k==='KeyJ'){
   if(!paused){setPause(true);quest.page('story')}
   else if(ui.pilotPane.hidden)resume();else quest.page('story');
   return
  }
  if(k==='Escape'||k==='KeyP'||k==='Tab'){
   if(!paused)setPause(true);else if(k!=='Escape')resume();
   return
  }
  if(paused||e.ctrlKey&&!inAir())return;
  keys.add(k);
  if(k.startsWith('Control')&&inAir()&&!desktop)announce('浏览器中请用 C 下降，避免 Ctrl + W 关闭页面',2.8);
  if(k==='KeyX')togglePerspective();
  if(k==='KeyB')toggleAudio();
  if(k==='KeyG')quest.align();
  if(k==='KeyV')rescuePlayer();
  if(k==='KeyH'){clean=!clean;ui.hud.hidden=clean}
  if(k==='KeyT')switchTime();
  if(k==='KeyR')clearPlay();
  if(campusRun.active&&k==='Space'&&campusRun.mounted){campusRun.shake();return}
  if(k==='KeyE'&&!campusRun.active)handset();
  if(k==='KeyQ')switchPayload();
  if(k==='Digit8'||k==='Numpad8'){
   if(inAir())switchPayload('atom');
   else if(campusRun.active||papers.active||treasure.active)announce('请先结束当前活动再起飞');
   else front.atomAccess()
  }
  if(k==='Digit7'||k==='Numpad7')pianos.call();
  if(k==='KeyF')interact();
  if(k==='Space')jump();
  for(let j=1;j<=slots.length;j++)if(k==='Digit'+j||k==='Numpad'+j)choose(slots[j-1])
 });
 window.addEventListener('keyup',e=>keys.delete(e.code));
 canvas.oncontextmenu=e=>e.preventDefault();
 canvas.onmousedown=e=>{
  if(paused||e.sourceCapabilities?.firesTouchEvents)return;
  e.preventDefault();
  if(!locked&&!relativeFallback&&!coarse){capture();return}
  if(e.button===0)fireStart();
  if(e.button===2)scopeStart()
 };
 document.addEventListener('mouseup',e=>{
  if(e.sourceCapabilities?.firesTouchEvents)return;
  if(e.button===0)fireEnd();
  if(e.button===2)aimHeld=false
 });
 document.addEventListener('pointercancel',e=>{
  if(e.pointerType==='mouse'){fireEnd();aimHeld=false}
 });
 document.addEventListener('mousemove',e=>{
  if(locked||relativeFallback&&e.target===canvas)lookAround(e.movementX,e.movementY,.00285)
 });
 canvas.addEventListener('wheel',e=>{
  e.preventDefault();if(onFoot()&&!paused)arm=clamp(arm+e.deltaY*.003,3.6,9)
 },{passive:false})
}
function portraits(){
 const studio=new T.Scene(),lens=new T.PerspectiveCamera(34,.9,.1,15);
 const sun=new T.DirectionalLight(0xffefd9,2.55),rim=new T.DirectionalLight(0xa7efff,2);
 sun.position.set(-1,3,4);rim.position.set(0,-3,1);
 const ambient=new T.HemisphereLight(0xe0faff,0xffdbad,1.9);ambient.position.set(0,0,1);
 studio.add(sun,rim,ambient);lens.up.copy(Z);lens.position.set(1.8,3.8,1.65);lens.lookAt(0,0,1.04);
 const render=new T.WebGLRenderer({alpha:true,antialias:true});render.setSize(270,300);
 const cards=[...ui.crew.children];
 function select(id){
  for(const item of ui.quickCrew.children)item.setAttribute("aria-pressed",item.dataset.pilot===id);
  cards.forEach(el=>{
   const selected=el.dataset.pilot===id;
   el.setAttribute('aria-pressed',selected);
   if(selected)ui.portrait.src=el.firstChild.src
  })
 }
 for(const el of cards){
  const id=el.dataset.pilot,model=Toys.hero(id);
  studio.add(model.root);model.animate(0,0,true,'idle',0,0);
  render.render(studio,lens);el.firstChild.src=render.domElement.toDataURL();
  studio.remove(model.root);
  const pick=()=>{setPilot(id);select(id);sound.play('click',.6);ui.quickCrew.hidden=true;renderGame(0)};
  el.onclick=pick;
  if(coarse){
   const button=document.createElement('button');
   button.dataset.pilot=id;button.onclick=pick;
   const label=document.createElement('span');label.textContent=pilots[id];
   button.append(el.firstChild.cloneNode(),label);ui.quickCrew.append(button)
  }
 }
 select(skin);render.dispose()
}
function preferences(){
 const sensitivity=()=>{
  lookSpeed=ui.sensitivity.valueAsNumber/100;
  ui.lookSpeed.value=ui.sensitivity.value+'%'
 };
 function qualityMode(smooth){
  smoothGraphics=smooth;
  ui.graphics.textContent=smooth?'画质　流畅':'画质　自动';
  ui.graphics.setAttribute('aria-pressed',smooth);
  const scale=smooth?.86:fullQuality;
  if(quality!==scale){quality=scale;resize()}
  fastWindows=frames=sampleTime=0
 }
 try{
  ui.sensitivity.value=localStorage.getItem('sut.look')||'100';
  qualityMode(localStorage.getItem('sut.graphics')==='smooth')
 }catch{}
 sensitivity();
 ui.sensitivity.oninput=()=>{
  sensitivity();try{localStorage.setItem('sut.look',ui.sensitivity.value)}catch{}
 };
 ui.graphics.onclick=()=>{
  qualityMode(!smoothGraphics);
  try{localStorage.setItem('sut.graphics',smoothGraphics?'smooth':'auto')}catch{}
 }
}
function initUI(){
 document.querySelectorAll('[id]').forEach(node=>ui[node.id]=node);
 penalty.bind();preferences();portraits();quest.bind();campusMap.init();initWallet();campusRun.bind();
 ui.payload.onclick=switchPayload;
 ui.pianoDrop.onclick=pianos.call;
 ui.journalClose.onclick=resume;
 const photos=ui.memoryPhoto.querySelectorAll('img');
 let currentPhoto=0;
 function turnPhoto(dir){
  currentPhoto=(currentPhoto+dir+photos.length)%photos.length;
  photos.forEach((img,i)=>{
   img.hidden=i!==currentPhoto;
   ui.photoDots.children[i].classList.toggle('here',i===currentPhoto)
  });
  ui.placeName.textContent=photos[currentPhoto].alt;
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
   ui.memoryPhoto.animate([{transform:'rotate(-2deg) translateX('+dir*5+'px)',opacity:.74},{transform:'rotate(-2deg)',opacity:1}],{duration:180,easing:'ease-out'})
 }
 ui.prevPhoto.onclick=()=>turnPhoto(-1);
 ui.memoryPhoto.onclick=ui.nextPhoto.onclick=()=>turnPhoto(1);
 capsule.init();
 function copyButton(button,source){
 const label=button.textContent;
 button.onclick=async()=>{
  const text=source.textContent;
  let copied=false;
  try{await navigator.clipboard.writeText(text);copied=true}catch{
   const sel=getSelection(),rng=document.createRange();
   rng.selectNodeContents(source);sel.removeAllRanges();sel.addRange(rng);
   try{copied=document.execCommand('copy')}catch{}
  }
  button.textContent=copied?'已复制':'长按号码复制';
  setTimeout(()=>button.textContent=label,2200)
 }}
 copyButton(ui.copyMail,ui.mailId);copyButton(ui.copyContact,ui.contactId);
 ui.bigMap.onclick=ui.radar.onclick=ui.openMap.onclick=()=>campusMap.open();
 const musicLabel=()=>ui.music.textContent='背景音乐　'+(sound.music?'开':'关');
 ui.music.onclick=()=>{sound.toggleMusic();musicLabel()};musicLabel();ui.downKey.textContent=desktop?"Ctrl / C":"C";
 for(const id of slots)ui[id].onclick=()=>choose(id);
 ui.pause.onclick=()=>setPause(true);ui.resume.onclick=resume;
 ui.avatar.onclick=()=>{
  if(!coarse){setPause(true);return}
  ui.quickCrew.hidden=!ui.quickCrew.hidden
 };
 document.addEventListener('pointerdown',e=>{
  if(!ui.quickCrew.hidden&&!e.target.closest('#quickCrew,#avatar'))ui.quickCrew.hidden=true
 },true);
 ui.reset.onclick=ui.restart.onclick=front.restore;ui.day.onclick=switchTime;
 ui.dial.onclick=()=>phone?phone=false:handset();ui.connect.onclick=dial;
 ui.jump.onclick=jump;ui.audio.onclick=toggleAudio;ui.interact.onclick=interact;
 ui.perspective.onclick=togglePerspective;
 thumbs.bind();front.init();
 for(let i=0;i<MAX_PINS;i++){
  const el=document.createElement('div');el.className='pin';ui.pins.append(el)
 }
 addEventListener('resize',()=>{if(penalty.active)penalty.draw();else if(paused)renderGame(0)})
}
function mapDraw(){
 const ctx=ui.map.getContext('2d'),anchor=inAir()?jet:(armor.active?.pos||player);
 const ratio=inAir()?.53:2.15,x=anchor.x,y=anchor.y;
 ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#243c46';ctx.fillRect(0,0,340,340);
 outskirts.draw(ctx,atlas,x,y,ratio);
 ctx.translate(170,170);
 function dot(pt,r,col){
  ctx.beginPath();ctx.arc((pt.x-x)*ratio,(y-pt.y)*ratio,r,0,2*PI);ctx.fillStyle=col;ctx.fill()
 }
 for(const p of marks)if(abs(p.x-x)<p.radius+170/ratio&&abs(p.y-y)<p.radius+170/ratio)dot(p,p.radius*ratio,'#ed54244f');
 drawDeckDamage(ctx,x,y,ratio);
 for(const car of armor.list)if(car!==armor.active){
  dot(car.pos,11,'#0b2234');dot(car.pos,8,car.kind==='salvo'?'#ff815a':car.kind==='tank'?'#ffae4d':'#52ffe0')
 }
 for(const a of charges)dot(a.mesh.position,8,'#2dffe0');
 if(inAir())dot(dropPoint,10,'#ff873e');
 quest.radar(ctx,x,y,ratio);
 ctx.rotate(inAir()?heading:yaw);
 ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,97,-2.08,-1.06);ctx.lineTo(0,0);ctx.fillStyle='#fefad23e';ctx.fill();
 ctx.beginPath();ctx.moveTo(0,-23);ctx.lineTo(15,18);ctx.lineTo(0,12);ctx.lineTo(-15,18);ctx.closePath();
 ctx.strokeStyle='#122335';ctx.lineWidth=9;ctx.stroke();ctx.fillStyle='#ffce2e';ctx.fill();ctx.lineWidth=3;ctx.strokeStyle='#fff';ctx.stroke()
}
function pin(node,position,offset=0){
 const v=position.clone().project(camera);
 node.hidden=abs(v.x)>1||abs(v.y)>1||abs(v.z)>1;
 node.style.left=(1+v.x)*50+'%';node.style.top=((1-v.y)*innerHeight*.5-offset)+'px'
}
let hintKey='',lastMap=-1,mapMode='',lastPerspective;
function writeText(node,value){
 const str=String(value);
 if(node.textContent!==str)node.textContent=str
}
function paintUI(){
 thumbs.update();
 if(clean)return;
 if(lastPerspective!==firstPerson){
  lastPerspective=firstPerson;
  ui.perspective.setAttribute('aria-pressed',firstPerson);
  ui.perspective.setAttribute('aria-label',firstPerson?'切换至第三人称':'切换至第一人称');
  ui.perspective.title=(firstPerson?'切换至第三人称':'切换至第一人称')+' (X)'
 }
 quest.paint();campusRun.paint();cores.meter();
 const armed=mode==='salvo';
 const wait=max(0,armor.launcher.loaded-now);
 const reload=(Math.ceil(wait*10)/10).toFixed(1)+' s';
 const air=inAir(),car=onWheels(),n=charges.length;
 const recover=onFoot()&&charges.some(c=>c.mesh.position.distanceTo(player)<2.45);
 const near=onFoot()&&!(mode==='c4'&&recover)?armor.nearby(player):null,free=!locked&&!relativeFallback&&!coarse;
 ui.hud.classList.toggle('film',busy());ui.hud.classList.toggle('ads',zoom>.6&&!busy());
 ui.toast.hidden=now>=toastUntil;ui.award.hidden=now>=awardUntil;
 ui.receipt.hidden=now>=receiptUntil;
 ui.award.style.opacity=clamp((awardUntil-now)*4,0,1);
 writeText(ui.score,String(score).padStart(6,'0'));
 const stars=ui.mission.querySelectorAll('svg');
 ['rpg','c4','nuke','tank','ifv','salvo'].forEach((id,i)=>stars[i].classList.toggle('lit',completed.has(id)));
 writeText(ui.mission.firstElementChild,completed.size===6?'挑战达成':'全能挑战');
 writeText(ui.count,n);
 ui.c4.title='已安装 '+n+' 枚 · 不限数量';
 for(const id of slots){
  const btn=ui[id];
  btn.classList.toggle('active',mode===id);
  const left=id==='salvo'?wait:id==='plane'?(air&&rapidAir()?0:airReady-now):id===mode?readyAt-now:0;
  btn.lastElementChild.style.transform='scaleX('+clamp(left/(id==='salvo'?salvoDelay:id==='plane'?loadTime[airMode]:reloadTime()),0,1)+')'
 }
 const rapid=air&&rapidAir();
 const loading=air&&!rapid&&!airLoaded();
 const countdown=loading?(Math.ceil((airReady-now)*10-1e-8)/10).toFixed(1):'';
 const lockedAtom=air&&airMode==='atom'&&!wallet.atom;
 const lockedPiano=air&&airMode==='piano'&&!wallet.piano;
 const beat=pianos.beat(),progress=beat?(now-beat.start)/beat.duration:0;
 const ready=!!beat&&!beat.inTime&&progress>=.5&&progress<1;
 ui.beatGuide.hidden=!beat;
 ui.pianoDrop.classList.toggle('beatReady',ready&&!air);
 ui.fire.classList.toggle('beatReady',ready&&air);
 if(beat){
  ui.beatGuide.classList.toggle('ready',ready);
  ui.beatGuide.classList.toggle('hit',!!beat.inTime);
  ui.beatNeedle.style.left=clamp(progress*100,0,100)+'%';
  const key=coarse?'合拍':air?'左键':'7';
  writeText(ui.beatWords,beat.inTime?'♪　合拍成功':ready?'再按 '+key+'　返 2,000':'进入金色区再按 '+key)
 }
 const airAction=lockedPiano||lockedAtom?'解锁':ready?'合拍':loading?countdown+'s':airMode==='piano'||airMode==='atom'?'投放':airMode==='nuke'?'投弹':'发射';
 writeText(ui.fire.lastElementChild,armed?(wait?reload:battery.repeating?'连发':'发射'):air?airAction:phone?'拨号':mode==='c4'?'安装':'发射');
 ui.pianoDrop.hidden=!onFoot()||busy()||!!plant||phone;
 if(!ui.pianoDrop.hidden){
  const remaining=max(0,nextAir.piano-now);
  ui.pianoDrop.disabled=remaining>0&&!ready;
  writeText(ui.pianoDrop.querySelector('span'),ready?'合拍':remaining?remaining.toFixed(1)+' s':'天降钢琴');
  ui.pianoDrop.lastElementChild.style.transform='scaleX('+(1-remaining/loadTime.piano)+')'
 }
 // Keep pointer capture while reloading so release and cancel always arrive.
 ui.fire.disabled=busy()||loading&&!ready;
 ui.jump.hidden=!onFoot()||phone;ui.dial.hidden=!onFoot()||!n||!!plant;
 writeText(ui.dial.lastElementChild,phone?'收起':'手机');
 ui.scope.hidden=air||phone||mode==='c4';
 const byBoard=onFoot()&&!recover&&!near;
 const readWall=byBoard&&signs.nearWall(player),readLetter=byBoard&&letter.near(player);
 const pet=onFoot()&&!recover&&!near&&life.near(player);
 ui.interact.hidden=phone||!!plant||onFoot()&&!near&&!recover&&!pet&&!readLetter&&!readWall;
 writeText(ui.interact,readWall?'留言':readLetter?'读信':air?'落地':car?'下车':near?'上车':pet?'互动':'回收');
 ui.lower.hidden=ui.rise.hidden=!air;
 ui.install.hidden=!plant;
 if(plant){
  ui.percent.textContent=Math.floor(plant.progress*100)+'%';
  ui.fill.style.transform='scaleX('+plant.progress+')';
  ui.phase.textContent=['展开装置','确认图标','正在同步','正在放置'][plant.stage]
 }
 ui.phonePanel.hidden=!phone&&(!calling||now-calling.start>1.63);
 if(!ui.phonePanel.hidden){
  const connected=calling&&now-calling.start>1.15;
  ui.line.textContent=connected?'通话中':calling?'正在呼叫':'等待拨号';
  ui.callState.textContent=calling?(connected?'已接通':'正在连接…'):'已配对 '+n+' 枚';
  ui.connect.disabled=!!calling
 }
 ui.airInfo.hidden=!(air||car)||busy();
 if(air||car)writeText(ui.airInfo,air?round(throttle*3.6)+' km/h　↑ '+round(jet.z)+' m':
  (armed?'喀秋莎':mode==='tank'?'坦克':'步战车')+'　'+round(abs(armor.active.speed)*3.6)+' km/h');
 ui.salvoInfo.hidden=!armed;
 if(armed){
  ui.salvoInfo.classList.toggle('cooling',!!wait);
  writeText(ui.rounds,wait?'装填 '+reload:(battery.repeating?'连发':'点射')+'　'+battery.remaining+' / 100');
  ui.roundFill.style.transform='scaleX('+(wait?1-wait/salvoDelay:battery.remaining/100)+')'
 }
 ui.payload.hidden=!air;
 if(air){
  const title=airMode==='atom'?'原子弹':airMode==='piano'?'随机钢琴':airMode==='nuke'?'重磅航弹':'对地导弹';
  ui.payload.classList.toggle('pianoLocked',lockedPiano);
  ui.payload.classList.toggle('ivory',airMode==='piano'||lockedAtom);
  writeText(ui.payload.querySelector('.price'),wallet.developer?'免费':lockedPiano?'未解锁':formatScore(lockedAtom?wallet.atomCost:wallet.cost));
  writeText(ui.payload.querySelector('span'),title);
  ui.payload.classList.toggle('heavy',airMode==='nuke'||airMode==='atom');
  ui.payload.lastElementChild.style.transform='scaleX('+(loading?clamp(1-(airReady-now)/loadTime[airMode],0,1):1)+')';
  writeText(ui.landing.firstElementChild,lockedAtom?'永久解锁':loading&&airMode==='atom'?'装填 '+countdown+' s':title+'落点')
 }
 ui.reticle.hidden=air||busy()||phone||!!plant;
 ui.landing.hidden=true;
 if(air){
  const dropping=airMode==='piano'&&airborne.some(d=>d.type==='piano');
  if(!dropping)pin(ui.landing,dropPoint);
 }
 ui.pins.hidden=air||!!(calling&&now-calling.start>.85);
 for(let i=0;i<MAX_PINS;i++){
  const el=ui.pins.children[i];el.hidden=true;
  const idx=max(0,n-MAX_PINS)+i;
  if(idx<n&&!air){pin(el,charges[idx].mesh.position,38);el.textContent='C4 · '+(idx+1)}
 }
 const key=mode+airMode+lockedAtom+lockedPiano+readWall+readLetter+pet+!!n+free+near+phone+!!plant+recover;
 ui.hint.hidden=busy()||!!plant||coarse&&mode!=='c4'&&!phone;
 if(hintKey!==key){
  hintKey=key;
  let msg;
  if(armed)msg=coarse?'滑动瞄准　轻点单发　按住连发':free?'<b>点击画面</b> 接管鼠标　<b>F</b> 下车':'<b>WASD</b> 驾驶　<b>右键</b> 瞄准　<b>左键</b> 轻点单发 / 按住连发　<b>F</b> 下车';
  else if(readWall&&!plant&&!phone)msg=coarse?'点留言，打开时光留言墙':'<b>F</b> 打开时光留言墙';
  else if(readLetter&&!plant&&!phone)msg=coarse?'点读信，看看金鳞的来信':'<b>F</b> 阅读金鳞的来信';
  else if(coarse)msg=phone?'点绿色听筒拨号':air?'方向键驾驶　点载荷切换':car?'方向键驾驶　滑动瞄准':
   mode==='c4'?'长按安装　点手机拨号':'摇杆移动　滑动转向　按住发射';
  else if(free)msg='<b>点击画面</b> 接管鼠标　<b>Tab</b> 选角色';
  else if(phone)msg='<b>左键 / E</b> 拨号　<b>右键</b> 收起';
  else if(air)msg='<b>空格</b> 上升　<b>'+(desktop?'Ctrl':'C')+'</b> 下降　<b>Q</b> 切换载荷　<b>左键</b> '+(lockedPiano||lockedAtom?'解锁':rapid?'点按单发 / 按住连发':'投放')+'　<b>F</b> 落地';
  else if(car)msg='<b>WASD</b> 驾驶　<b>右键</b> 瞄准　<b>左键</b> 开火　<b>F</b> 下车　<b>V</b> 脱困';
  else if(near)msg='<b>F</b> 驾驶'+(near==='salvo'?'喀秋莎':near==='tank'?'坦克':'步战车');
  else if(pet)msg='<b>F</b> '+pet;
  else if(mode==='c4')msg='<b>按住左键</b> 安装　'+(n?'<b>E</b> 拿手机'+(recover?'　<b>F</b> 回收':''):'松开取消');
  else msg='<b>WASD</b> 移动　<b>右键</b> 瞄准　<b>左键</b> 发射　<b>Tab</b> 菜单';
  ui.hint.innerHTML=msg
 }
 // Radar is a small 2D overlay. Keep aiming and movement at full render rate.
 if(!busy()&&(mapMode!==mode||now<lastMap||now-lastMap>=1/(air?24:18))){
  mapDraw();lastMap=now;mapMode=mode
 }
}
init().catch(fatal);
