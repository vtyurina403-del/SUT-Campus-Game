'use strict';
const front=(()=>{
 const android=location.href==='file:///android_asset/game.html';
 const native=android||desktop&&!!window.chrome?.webview;
 const key='sut.preferences.v1';
 let photo=0,started=false,stored=true,steady=false,afterCancel;
 const views=()=>ui.memoryPhoto.querySelectorAll('img');
 function picture(delta){
  const album=views();
  photo=(photo+delta+album.length)%album.length;
  ui.scenery.src=album[photo].src;
  ui.campusPlace.textContent=album[photo].alt;
  ui.frameNo.textContent='0'+(photo+1)+'   /   0'+album.length;
  if(delta&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
   ui.scenery.animate([{opacity:.64},{opacity:1}],{duration:260})
 }
 function open(){
  paused=true;rideMotion.pause(true);last=0;releaseInput();sound.stop();
  ui.hud.hidden=ui.menu.hidden=true;
  ui.welcome.hidden=false;
  ui.enterGame.lastElementChild.textContent=started?'继续游戏':'走进校园';
  ui.enterGame.focus({preventScroll:true})
 }
 function enter(){
  started=true;ui.welcome.hidden=true;setPause(false);paintUI()
 }
 function close(){
  ui.sheet.close();ui.unlockCard.hidden=true;afterCancel=null
 }
 function retryRun(result,restart,timeout=false){
  setPause(true);ui.menu.hidden=true;
  afterCancel=()=>{resume();paintUI()};
  const reason=timeout?'本次奖励 0 金币。':'平均配速快于 2′50″/km，本次不记成绩，奖励 0 金币。放慢一点，再试一次吧。';
  ask((timeout?'校园跑超时':'配速过快')+' · 本次成绩无效',result+'。'+reason,'重新开跑',()=>{
   ui.menu.hidden=false;quest.page('earn');restart()
  });
  ui.runSummary.hidden=true
 }
 function lowFunds(piano){
  if(paused||ui.sheet.open)return;
  const price=piano?wallet.cost:wallet.atomCost,have=wallet.balance;
  setPause(true);ui.menu.hidden=true;
  afterCancel=()=>{resume();paintUI()};
  ui.unlockCard.hidden=false;
  ui.unlockCard.classList.toggle('pianoPrice',piano);
  ui.unlockPrice.textContent=formatScore(price);
  ui.unlockBalance.textContent='余额 '+formatScore(have);
  ask('金币不足 · '+(piano?'天降钢琴':'原子弹'), '还差 '+formatScore(price-have)+' 枚金币。校园跑达标得 6,000，送一份校报得 1,000，点球每球可得 300 至 600，集齐六枚邮票得 3,000。','去赚钱',()=>{
   ui.menu.hidden=false;quest.page('earn');$('#runStart')?.focus({preventScroll:true})
  });
  ui.runSummary.hidden=true
 }
 function needLibrary(){
  if(paused||ui.sheet.open)return;
  setPause(true);ui.menu.hidden=true;
  afterCancel=()=>{resume();paintUI()};
  const blocked=papers.active||campusRun.active||treasure.active;
  ask('天降钢琴 · 尚未解锁','摧毁图书馆整栋楼即可永久解锁。之后每架花费 '+formatScore(wallet.cost)+' 金币，合拍返还 2,000。'+(blocked?'请先结束当前活动再传送。':''),blocked?'继续活动':'传送到图书馆旁',()=>{
   if(!blocked)visitLibrary();
   resume();paintUI()
  });
  ui.runSummary.hidden=true
 }
 function visitLibrary(){
  if(!warp(476,-535)){announce('落脚点受损，请用地图前往图书馆');return}
  yaw=atan2(409-player.x,-553-player.y);pitch=.12;
  announce('图书馆 · 整栋倒塌后解锁钢琴',3)
 }
 function atomAccess(){
  if(busy()||campusRun.active||papers.active||treasure.active)return;
  wallet.refresh();
  if(paused)setPause(false);
  if(!wallet.atom){offerAtom();return}
  selectAtom();capture()
 }
 function selectAtom(){
  choose('plane');
  if(inAir())switchPayload('atom')
 }
 function offerAtom(){
  if(paused||ui.sheet.open||wallet.atom)return;
  const price=wallet.atomCost,have=wallet.balance;
  if(have<price)return lowFunds(false);
  ui.unlockCard.classList.remove('pianoPrice');
  setPause(true);ui.menu.hidden=true;
  const backToFlight=()=>{resume();paintUI()};
  afterCancel=backToFlight;
  ui.unlockCard.hidden=false;
  ui.unlockPrice.textContent=formatScore(price);
  ui.unlockBalance.textContent='余额 '+formatScore(have);
  const explain=
   '确认后切换至轰炸机，剩余 '+formatScore(have-price)+' 枚金币。解锁后每次投放免费，装填 2 秒。复原校园后仍可使用。';
  ask('原子弹 · 永久解锁',explain,'确认解锁',()=>{
   const ok=wallet.unlockAtom();
   backToFlight();
   if(ok)selectAtom();
   announce(!ok?'余额已变化，暂未解锁':!wallet.stored?'已解锁，但进度仅在本窗口有效':coarse?'已解锁，点投放使用':'已解锁，按左键投放',2.4)
  });
  ui.runSummary.hidden=true
 }
 function cancel(){
  const returnToGame=afterCancel;
  close();returnToGame?.()
 }
 function show(area,title){
  ui.sheetHeading.textContent=title;
  for(const el of [ui.soundVision,ui.quickGuide,ui.decision])el.hidden=el!==area;
  ui.sheet.showModal();ui.sheet.scrollTop=0
 }
 function ask(title,detail,action,ok,canReturn=false){
  ui.runSummary.hidden=!started;
  ui.runScore.textContent=formatScore(score);
  ui.runStars.textContent=completed.size+' / 6';
  ui.runPieces.textContent=formatScore(totalBroken)+' 块';
  ui.runCoins.textContent=formatScore(wallet.balance);
  ui.explain.textContent=detail;ui.confirmAction.textContent=action;
  ui.toTitle.hidden=!canReturn;
  ui.cancelAction.hidden=!ok;
  ui.confirmAction.onclick=()=>{close();ok?.()};
  show(ui.decision,title);
  (ok?ui.cancelAction:ui.confirmAction).focus({preventScroll:true})
 }
 function saved(){
  if(!stored||!wallet.stored||!quest.stored)return false;
  // Scores and the older settings are stored separately from preferences.
  try{
   return Number(localStorage.getItem('burst.best.v1'))>=best&&
    (localStorage.getItem('burst.music')!=='off')===sound.music&&
    (localStorage.getItem('sut.graphics')==='smooth')===smoothGraphics&&
    Number(localStorage.getItem('sut.look')||100)===ui.sensitivity.valueAsNumber
  }catch{return false}
 }
 function quit(){
  const ok=saved(),retained=wallet.developer?'开发者模式将在关闭游戏时退出，测试进度不会保存。':'主线进度、成就、金币、最高分和设置会保留。',warning='部分进度、金币或设置未能保存，退出后可能丢失。';
  if(native){
   ask('退出游戏？',ok?retained+'下次进入时，位置和校园场景会重置。':warning,'确认退出',()=>{
    sound.stop();
    if(android)location.href='sutgame://exit';
    else window.chrome.webview.postMessage('sut:exit')
   },ui.welcome.hidden);
  }else if(ui.welcome.hidden){
   ask('返回主界面？','返回后可继续本局。'+(ok?'关闭浏览器标签页后，本局位置和场景变化会重置。':warning),'返回主界面',open)
  }else{
   ask('已暂停游戏',ok?'现在可以关闭此标签页。'+retained:warning,'返回主界面',null)
  }
 }
 function restore(){
  if(!paused){
   setPause(true);ui.menu.hidden=true;
   afterCancel=()=>setPause(false)
  }
  ask('复原校园？','将修复场景，重置本局得分和主线任务。角色尽量留在原地，金币余额、成就和最高分会保留。','确认复原',()=>{clearPlay();capture()})
 }
 function save(){
  try{
   localStorage.setItem(key,JSON.stringify({fx:ui.sfxLevel.valueAsNumber,music:ui.songLevel.valueAsNumber,steady,muted:sound.muted}))
   stored=true
  }catch{stored=false}
 }
 function refresh(){
  ui.fullView.checked=!!document.fullscreenElement;
  ui.aimSpeed.value=ui.sensitivity.value;
  ui.qualityChoice.value=smoothGraphics?'smooth':'auto';
  ui.calmView.checked=steady;ui.silence.checked=sound.muted;
  for(const el of [ui.aimSpeed,ui.sfxLevel,ui.songLevel])el.nextElementSibling.value=el.value+'%';
  if(!sound.music)ui.songLevel.nextElementSibling.value='关闭';
  sound.levels(ui.sfxLevel.valueAsNumber/100,ui.songLevel.valueAsNumber/100)
 }
 let taps=0,firstTap=0;
 function settings(){
  taps=0;refresh();
  ui.developerExit.hidden=!wallet.developer;
  show(ui.soundVision,wallet.developer?'游戏设置 · 开发者模式':'游戏设置')
 }
 function developerPrompt(){
  if(!ui.sheet.open||ui.soundVision.hidden)return;
  taps=0;afterCancel=settings;
  if(wallet.developer){
   ask('退出开发者模式？','游戏会重新载入普通存档。本次测试中的场景变化、得分和任务进度不会保留。','退出并重载',()=>location.reload())
  }else{
   ask('进入开发者模式？','本次游戏可使用无限金币，免费投放钢琴和原子弹。测试进度不写入普通存档。在游戏设置中退出，或重新打开游戏即可恢复。','进入测试',()=>{
    wallet.enableDeveloper();
    receiptUntil=0;guideContent();
    ui.edition.textContent+=' · 开发者模式';
    if(!ui.menu.hidden&&ui.earnTab.getAttribute('aria-selected')==='true')quest.page('earn');
    settings()
   })
  }
  ui.runSummary.hidden=true
 }
 function tapHeading(){
  if(!ui.sheet.open||ui.soundVision.hidden)return;
  const stamp=performance.now();
  if(!taps||stamp-firstTap>4000){firstTap=stamp;taps=0}
  if(++taps===7)developerPrompt()
 }
 function setupPreferences(){
  let cfg;
  try{cfg=JSON.parse(localStorage.getItem(key))}catch{stored=false}
  steady=cfg?.steady===true;
  ui.sfxLevel.value=cfg?.fx??100;
  ui.songLevel.value=cfg?.music??100;
  if(cfg?.muted===true)sound.toggle();
  audioIcon();refresh();save();
  ui.fullscreenPref.hidden=android||coarse||!document.fullscreenEnabled;
  document.addEventListener('fullscreenchange',()=>{ui.fullView.checked=!!document.fullscreenElement});
  ui.fullView.onchange=async()=>{
   try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else await document.documentElement.requestFullscreen()
   }catch{ui.fullView.checked=!!document.fullscreenElement}
  };
  ui.qualityChoice.onchange=()=>{
   if((ui.qualityChoice.value==='smooth')!==smoothGraphics)ui.graphics.click();
   refresh()
  };
  ui.aimSpeed.oninput=()=>{ui.sensitivity.value=ui.aimSpeed.value;ui.sensitivity.oninput();refresh()};
  ui.silence.onchange=()=>{toggleAudio();refresh()};
  ui.calmView.onchange=()=>{steady=ui.calmView.checked;save()};
  ui.sfxLevel.oninput=ui.songLevel.oninput=e=>{
   if(e.target===ui.songLevel&&!sound.music)ui.music.click();
   refresh();save()
  };
  ui.defaults.onclick=()=>{
   if(smoothGraphics)ui.graphics.click();
   if(sound.muted)toggleAudio();
   if(!sound.music)ui.music.click();
   steady=false;ui.sensitivity.value=ui.sfxLevel.value=ui.songLevel.value=100;
   ui.sensitivity.oninput();refresh();save()
  }
 }
 function handlesKey(e){
  if(!ui.welcome||!ui.boot.hidden||ui.sheet.open)return true;
  if(ui.welcome.hidden)return false;
  if(e.key==='Escape'&&!e.repeat){e.preventDefault();quit()}
  if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
   e.preventDefault();picture(e.code==='ArrowLeft'?-1:1)
  }
  return true
 }
 function back(){
  if(penalty.active){penalty.back();return true}
  if(campusRun.adVisible){campusRun.closeAd();return true}
  if(ui.sheet.open)cancel();
  else if(campusMap.active)ui.atlasExit.click();
  else if(!ui.welcome.hidden||paused)quit();
  else setPause(true);
  return true
 }
 function init(){
  picture(0);setupPreferences();
  ui.prevView.onclick=()=>picture(-1);ui.nextView.onclick=()=>picture(1);
  ui.enterGame.onclick=enter;
  ui.options.onclick=ui.homeSettings.onclick=settings;
  ui.sheetHeading.onclick=tapHeading;
  ui.developerExit.onclick=developerPrompt;
  ui.quit.onclick=ui.homeQuit.onclick=quit;
  ui.sheet.oncancel=e=>{e.preventDefault();cancel()};
  ui.dismiss.onclick=ui.cancelAction.onclick=cancel;
  ui.donePrefs.onclick=ui.doneGuide.onclick=close;
  ui.toTitle.onclick=()=>{close();open()};
  window.sutBack=back;
  ui.howTo.onclick=()=>show(ui.quickGuide,'玩法指南');
  guideContent()
 }
 function guideContent(){
  ui.guideSteps.replaceChildren();
  const testing={
   '天降钢琴':coarse?'免费投放。点「天降钢琴」或切换轰炸机载荷，指针进入金色区时点「合拍」。':'免费投放。按 7 投琴，或在飞行时按 Q 切换到钢琴，再按左键投放。指针进入金色区时再按一次投放键。',
   '原子弹':coarse?'免费投放。在赚金币页点原子弹，或起飞后切换载荷。':'免费投放。按 8 或在赚金币页选原子弹，飞行时可用 Q 切换。',
   '赚金币':'开发者模式下金币无限。测试中的奖励和解锁不会写入普通存档。'
  };
  for(const [name,pc,touch] of [
   ['看校园','点击画面接管鼠标，WASD 移动，空格跳跃。按 X 切换视角。','左侧摇杆移动，右手滑动转向。点相机切换视角。'],
   ['找目标','J 打开任务，G 面向目标，M 打开地图传送。靠近小动物按 F 互动。','点左上角任务卡查看主线，点地图传送。靠近小动物后点互动。'],
   ['试载具','1 和 2 切换装备。3 起飞，4 到 6 驾驶车辆，F 落地或下车。','点底栏切换装备或载具。用方向键驾驶，点落地或下车回到步行。'],
   ['空中投放','按 Q 切换载荷。对地导弹和重磅航弹点按左键单发，按住连发。原子弹每次装填 2 秒。','点顶部载荷切换。对地导弹和重磅航弹轻点单发，长按连发。原子弹每次装填 2 秒。'],
   ['过桥','C4、对地导弹、原子弹和钢琴能击断桥面。坦克、步战车和重磅航弹等只留痕迹。'],
   ['操场点球','按 K 选「开踢」。用鼠标或方向键瞄准，按住左键或空格，力度进入绿区时松开。每局五球，进球得 300，命中移动星靶再加 300。','在赚金币页点「开踢」。按住屏幕拖动瞄准，绿区松手。每局五球，进球得 300，命中移动星靶再加 300。'],
   ['送校报','按 K 接单，去校部取报。按 G 指路，依次送至四处学院或宿舍，每份 1,000 金币。','在赚金币页接单，到校部取报。按地图顺序投递四份，每份 1,000 金币。'],
   ['天降钢琴','摧毁图书馆后永久解锁。按 7 投琴，飞行时按 Q 切到随机钢琴后用左键。每架 6,000 金币，三次冲击。指针进入金色区再按一次原键，命中节拍返 2,000。','摧毁图书馆后永久解锁。点「天降钢琴」，或起飞切到随机钢琴后点投放。每架 6,000 金币，三次冲击。指针进入金色区再点「合拍」，成功返 2,000。'],
   ['校园跑','按 K 赚金币。WASD 跑步，按住 Shift 冲刺。20 分钟内依次过五个点，跑足里程得 6,000。静止也计时。完赛平均配速快于 2′50″/km 不计成绩、不发金币。骑行或驾车时按提示敲空格。','推摇杆跑步，长按「冲刺」加速。20 分钟内按序过五点并跑足里程得 6,000。静止也计时。完赛平均配速快于 2′50″/km 不计成绩、不发金币。骑车时按提示轻摇或点校正，平时晃手机会弹出校园梗广告。'],
   ['赚金币','主线每站 2,000，终点 5,000。首次达成一项成就得 1,000。每栋楼倒塌得 2,000。任务页还能反复挑战「拾光邮路」，每趟 3,000。'],
   ['原子弹','按 8 或在赚金币页选原子弹，飞行时可用 Q 切换。首次使用需确认支付 '+formatScore(wallet.atomCost)+' 金币永久解锁，之后免费。','在赚金币页点原子弹，或起飞后切换载荷，点解锁。首次需 '+formatScore(wallet.atomCost)+' 金币，之后免费。'],
   ['暂停与退出','按 Tab 打开菜单，可以换角色、调整设置、复原校园或退出游戏。','点暂停键打开菜单，可以换角色、调整设置、复原校园或退出游戏。']
  ]){
   const dt=document.createElement('dt'),dd=document.createElement('dd');
   dt.textContent=name;dd.textContent=wallet.developer&&testing[name]?testing[name]:coarse&&touch?touch:pc;ui.guideSteps.append(dt,dd)
  }
 }
 return {init,open,guide(){show(ui.quickGuide,'玩法指南')},restore,retryRun,needLibrary,atomAccess,offerAtom,lowFunds,handlesKey,save,get steady(){return steady}}
})();
