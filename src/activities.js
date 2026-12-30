'use strict';
// The journal owns transitions between errands. The map and HUD read the
// same active route so stopping a job immediately releases all its markers.
const activities=(()=>{
 function paperCard(){
  const detail=papers.active?(papers.index?'已送 '+papers.count+'/4 · '+papers.target.name:'先到校部取报'):
   '校部取报 · 学院与宿舍共 4 站';
  return '<section class="delivery"><div><strong>送校报</strong><b>+'+formatScore(papers.reward)+' / 份</b>'+
   '<small>'+detail+'</small></div>'+
   (papers.active?'<button id="paperEnd">结束</button><button id="paperGo">继续</button>':
   '<button id="paperStart" '+(busy()?'disabled':'')+'>'+(campusRun.active?'结束跑步并接单':treasure.active?'结束集邮并接单':'接单')+'</button>')+'</section>'
 }
 function equipment(){
  const short=wallet.atomCost-wallet.balance;
  const locked=campusRun.active||papers.active||treasure.active||busy();
  const action=wallet.atom?'起飞使用':short>0?'还差 '+formatScore(short):'解锁并起飞';
  return '<div class="equipment">'+
   '<button id="atomAccess" '+(locked?'disabled':'')+'><svg viewBox="0 0 88 76" aria-hidden="true"><use href="#atomBadge"/></svg>'+
   '<span><strong>原子弹</strong><small>轰炸机 · '+(wallet.atom?'已解锁，免费投放':formatScore(wallet.atomCost)+' 永久解锁')+'</small></span>'+
   '<b>'+(locked?'活动结束可用':action)+'</b></button>'+
   '<button id="libraryAccess" '+(locked?'disabled':'')+'><svg viewBox="0 0 64 44" aria-hidden="true"><use href="#runPiano"/></svg>'+
   '<span><strong>天降钢琴</strong><small>'+(wallet.developer?'已解锁，免费投放':wallet.piano?'已解锁 · '+formatScore(wallet.cost)+' / 架':'摧毁图书馆后永久解锁')+'</small></span>'+
   '<b>'+(locked?'活动结束可用':wallet.piano?'查看操作':'前往图书馆')+'</b></button></div>'
 }
 function bind(){
  $('#penaltyStart').onclick=penalty.start;
  $('#atomAccess').onclick=front.atomAccess;
  $('#libraryAccess').onclick=()=>{
   if(wallet.piano){front.guide();return}
   setPause(false);front.needLibrary()
  };
  if(papers.active){
   $('#paperGo').onclick=()=>{quest.align();resume()};
   $('#paperEnd').onclick=()=>{papers.stop();resume();paintUI();announce('本趟已结束 · 已送报酬保留')};
   return
  }
  $('#paperStart').onclick=()=>{
   if(busy())return;
   const from=inAir()?jet:armor.active?.pos||player;
   const floor=safeFloor(from.x,from.y);
   if(!floor){$('#routeTip').textContent='请先到空地再接单。';return}
   campusRun.stop();treasure.stop();relocate(floor);
   if(!papers.start()){campusRun.menu();$('#routeTip').textContent='没有可用的投递路线，请先复原校园。';return}
   quest.align();resume();thumbs.update();renderGame(0);paintUI()
  }
 }
 return {paperCard,equipment,bind}
})();
