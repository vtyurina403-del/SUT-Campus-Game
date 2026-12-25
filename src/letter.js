'use strict';
// Across the south carriageway of East Gate, in the stretch of grass
// between the two lamps and the red edging. Leave the central lawn open.
// The two readable faces share the same texture, frame and debris as the gate boards.
const letter=(()=>{
 const x=735.025,y=-429.923,angle=25.25;
 let board;
 function init(item){board=item}
 function near(p){return !!board&&!board.broken&&hypot(p.x-x,p.y-y)<14}
 function face(g,r,t,poly){
  const dark='#10243d',warm='#fff5dc',gold='#ffcd43',mint='#61eaca';
  r(0,0,1536,672,dark);
  g.save();g.beginPath();g.moveTo(0,0);g.lineTo(592,0);g.lineTo(480,672);g.lineTo(0,672);g.closePath();g.clip();
  const avatar=$('#authorPic');
  g.drawImage(avatar,-66,0,683,672);
  const wash=g.createLinearGradient(0,440,0,660);wash.addColorStop(0,'#0d223300');wash.addColorStop(1,'#0d2233ca');
  r(0,440,590,240,wash);g.restore();
  poly(mint,584,0,602,0,490,672,472,672);
  poly(gold,565,0,575,0,463,672,453,672);
  for(let i=0;i<7;i++)poly('#173450',1320+48*i,0,1360+48*i,0,1160+48*i,430,1120+48*i,430);
  r(644,63,226,71,gold);t('游戏作者',757,99,47,dark,'center');
  t('又见沈工大',906,100,43,mint);
  t('金鳞',630,253,176,warm,'left',900);
  t('写给工大的同学们',1037,279,42,warm);
  r(645,383,807,4,'#47617a');
  t('微信',642,462,56,mint);t('Zsir8311251',795,456,85,warm);
  t('问题反馈 / 玩法建议',645,585,47,gold);
  t('靠近读信',1240,585,44,warm);
  // postmark
  g.save();g.translate(1388,110);g.rotate(-.24);g.lineWidth=6;g.strokeStyle=mint;
  for(const radius of [75,61]){g.beginPath();g.arc(0,0,radius,0,2*PI);g.stroke()}
  poly(mint,-35,-20,44,-16,-12,29,-7,1,25,-10,-16,-4);g.restore()
 }
 return {x,y,angle,face,init,near}
})();
