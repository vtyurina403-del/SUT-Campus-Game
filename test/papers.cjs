'use strict';
const {chromium}=require('playwright'),path=require('node:path'),fs=require('node:fs');
const assert=require('node:assert/strict'),enterGame=require('./enter-game.js');
const url=require('node:url').pathToFileURL(process.env.TEST_HTML||path.join(__dirname,'../又见沈工大.html')).href;
const out=fs.mkdtempSync(path.join(__dirname,'../checks/papers-'));

// Accelerate the frame clock, but use the actual movement controller and
// terrain. The test can turn the camera while W is held. Never teleport the
// player or credit a delivery directly.
function setup(){
 renderer.setAnimationLoop(null);
 window.framesForPaper=n=>{
  for(let i=0;i<n;i++){
   now+=1/30;
   for(let k=0;k<3;k++)drive(1/90);
   papers.step(1/30);quest.update()
  }
  renderGame(.03);paintUI()
 };
 // One-metre road graph with clearance around the half-metre terrain cells.
 const width=1200,at=(x,y)=>round(x)-round(y)*width;
 const blocked=new Uint8Array(width*1250);
 for(let y=100;y<=1150;y++)for(let x=85;x<=1050;x++){
  const i=ix(x,-y);
  if(flags[i]===1||flags[i]===2||flags[i+1]===1||flags[i+1]===2||
     flags[i+2400]===1||flags[i+2400]===2||flags[i+2401]===1||flags[i+2401]===2||
     signs.blocks(x,-y)||armor.blocks(x,-y,1)){
   for(let k=-1;k<=1;k++){
    const j=(y+k)*width+x;blocked.fill(1,j-1,j+3)
   }
  }
 }
 window.approachPaper=()=>{
  const q=papers.target,first=at(player.x,player.y),end=at(q.x,q.y);
  const prev=new Int32Array(blocked.length),queue=new Int32Array(blocked.length);
  prev[first]=-1;queue[0]=first;
  let head=0,tail=1;
  while(head<tail&&!prev[end]){
   const i=queue[head++],x=i%width,y=(i/width)|0;
   if(x<90||x>1030||y<125||y>1140)continue;
   for(const offset of [1,-1,width,-width]){
    const j=i+offset;
    if(!prev[j]&&!blocked[j]){prev[j]=i;queue[tail++]=j}
   }
  }
  if(!prev[end])throw Error('No route to '+q.name);
  const path=[];
  for(let i=end;i>=0;i=prev[i])path.push([i%width,-Math.floor(i/width)]);
  for(let t=0;t<9000;t++){
   while(path.length>1&&hypot(path.at(-1)[0]-player.x,path.at(-1)[1]-player.y)<1.35)path.pop();
   const [x,y]=path.at(-1);
   yaw=atan2(x-player.x,y-player.y);
   if(hypot(q.x-player.x,q.y-player.y)<9){quest.align();window.framesForPaper(1);return}
   now+=1/30;
   for(let k=0;k<3;k++)drive(1/90);
   papers.step(1/30);quest.update()
  }
  throw Error('Could not walk to '+q.name+' from '+player.toArray())
 }
}
async function test(b,mobile){
 const p=await b.newPage({offline:true,viewport:mobile?{width:640,height:320}:{width:1200,height:650},isMobile:mobile,hasTouch:mobile});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))});
 p.on('requestfailed',r=>errors.push(r.url().slice(0,100)));
 const click=id=>p.locator(id)[mobile?'tap':'click']({timeout:4500});
 const open=()=>mobile?click('#earnNow'):p.keyboard.press('k');
 const state=()=>p.evaluate(()=>[papers.active,papers.index,papers.count,wallet.balance,paused]);
 const shot=name=>p.screenshot({path:path.join(out,(mobile?'phone-':'pc-')+name+'.jpg'),quality:92});
 await p.goto(url);await enterGame(p);
 await p.evaluate(setup);
 const initial=await p.evaluate(()=>wallet.balance);
 await open();await shot('offer');await click('#paperStart');
 assert.deepEqual(await state(),[true,0,0,initial,false]);
 const route=await p.evaluate(()=>papers.route.map(p=>p.name));
 console.log(route.join(' → '));
 assert.equal(new Set(route).size,5);assert.equal(route[0],'校部');
 assert(route.slice(1,3).every(s=>s.endsWith('学院'))&&route.slice(3).every(s=>s.endsWith('宿舍')));
 assert.equal(await p.evaluate(()=>warp(papers.target.x,papers.target.y)),false);
 await p.keyboard.press('3');assert.equal(await p.evaluate(()=>inAir()),false);
 if(mobile)await click('#openMap');else await p.keyboard.press('m');
 await shot('map');
 assert.equal(await p.locator('#atlasStops button').count(),5);await click('#atlasGo');
 await open();await click('#paperGo');
 assert.deepEqual(await p.evaluate(()=>papers.route.map(p=>p.name)),route);
 await p.keyboard.down('w');await p.evaluate(()=>window.framesForPaper(350));await shot('desk');
 await p.evaluate(()=>window.framesForPaper(30));await p.keyboard.up('w');
 assert.deepEqual(await state(),[true,1,0,initial,false]);
 const n=mobile?1:4;
 for(let i=1;i<=n;i++){
  await p.keyboard.down('w');await p.evaluate(()=>window.approachPaper());
  if(i===1)await shot('delivery');
  await p.evaluate(()=>window.framesForPaper(30));await p.keyboard.up('w');
  await p.evaluate(()=>window.framesForPaper(36));
  assert.deepEqual(await state(),[i<4,i<4?i+1:-1,i,initial+i*1000,false])
 }
 await shot('paid');
 if(mobile){await open();await click('#paperEnd')}
 assert(await p.evaluate(()=>!papers.active&&!papers.target&&!papers.route.length&&!scene.getObjectByName('校报站').visible));
 await open();await click('#paperStart');assert.deepEqual(await state(),[true,0,0,initial+n*1000,false]);
 await open();await click('#runStart');
 assert(await p.evaluate(()=>campusRun.active&&!papers.active));
 await p.reload();await enterGame(p);
 assert.deepEqual(await state(),[false,-1,0,initial+n*1000,false]);
 if(!mobile){
  // A destroyed river crossing must never strand a new north-bank order.
  await open();
  const combinations=await p.evaluate(()=>{
   for(let bridge=1;bridge<=4;bridge++)deckCuts.set(bridge,[]);
   const orders=new Set();
   for(let n=0;n<40;n++){
    if(!papers.start()||papers.start())throw Error('Unexpected order state');
    const names=new Set(papers.route.map(p=>p.name));
    if(names.size!==5||papers.route.some(p=>-p.y+.0375*(p.x-80)>775||!walkable(p.x,p.y,height(p.x,p.y))))
     throw Error('Invalid order '+[...names]);
    orders.add([...names].join('/'));papers.stop()
   }
   deckCuts.clear();return orders.size
  });
  assert(combinations>10);assert.equal(await p.evaluate(()=>wallet.balance),initial+n*1000)
 }
 assert.deepEqual(errors,[]);await p.close()
}
(async()=>{
 console.log(out);
 const b=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,args:['--mute-audio']});
 try{await test(b,false);await test(b,true);console.log('Paper route OK')}finally{await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,840));process.exitCode=1});
