'use strict';
// Keep the save in an offline, disposable profile. Freeze wall-clock rendering
// so a second real keypress or click always arrives inside the cooldown.
const enterGame=require('./enter-game.js');
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..'),viewport={width:1280,height:720};
const url=pathToFileURL(path.resolve(root,process.env.TEST_HTML||'又见沈工大.html')).href;
fs.mkdirSync(path.join(root,'checks'),{recursive:true});
const out=fs.mkdtempSync(path.join(root,'checks','economy-')),report={viewport,errors:[]};
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
 try{
  const p=await browser.newPage({offline:true,viewport});
  p.on('pageerror',e=>report.errors.push(e.message.slice(0,320)));
  p.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(-320))});
  p.on('requestfailed',r=>report.errors.push(r.failure().errorText+' '+r.url().slice(0,96)));
  const press=k=>p.keyboard.press(k),click=()=>p.mouse.click(viewport.width/2,viewport.height/2);
  const captured=()=>p.waitForFunction(()=>locked||relativeFallback,null,{timeout:5500});
  async function enter(){
   await enterGame(p);
   await p.evaluate(()=>renderer.setAnimationLoop(null))
  }
  async function step(frames){
   await p.evaluate(frames=>{
    for(let i=0;i<frames;i++){
     now+=1/30;elapsed.value=now;
     for(let n=0;n<3;n++)drive(1/90);
     tickActions(1/30)
    }
    renderGame(1/30);paintUI()
   },frames)
  }
  async function check(stage,balance,count,snap=false){
   const state=report[stage]=await p.evaluate(()=>{
    paintUI();
    return {balance:wallet.balance,hud:ui.coinBalance.innerText,paused,mode,airMode,
     saved:JSON.parse(localStorage.getItem('sut.wallet.v1'))?.balance,
     toast:ui.sheet.open?ui.sheetHeading.innerText:ui.toast.hidden?'':ui.toast.innerText,ready:now>=nextAir.piano,
     shots:airborne.map(d=>({type:d.type,air:d.air,id:d.mesh.userData.pianoId})),
     fallen:[...cores.sites.values()].filter(s=>s.done).map(s=>s.index).sort((a,b)=>a-b)}
   });
   if(snap){
    await step(0);
    await p.screenshot({path:path.join(out,stage+'.jpg'),quality:92})
   }
   assert.deepEqual(report.errors,[]);
   assert.equal(state.balance,balance,stage+' wallet');
   if(!state.paused){
    assert(await p.isVisible('#coinBalance'),stage+' hidden balance');
    assert.equal(state.hud,balance.toLocaleString('en-US'),stage+' HUD')
   }
   if(!['opening','paused'].includes(stage)||state.saved!==undefined)assert.equal(state.saved,balance,stage+' save');
   assert.equal(state.shots.length,count,stage+' airborne count');
   for(const shot of state.shots){
    assert.equal(shot.type,'piano');
    assert(report.ids.includes(shot.id),stage+' unknown model')
   }
   return state
  }
  console.log(path.basename(out));
  // Use an experienced player's save to isolate spending and building
  // income. First-time badge and chapter payouts are checked by treasure.
  await p.goto(url);
  await p.evaluate(()=>{
   const claims=Array.from({length:8},(_,i)=>'badge'+i);
   localStorage.setItem('sut.wallet.v1',JSON.stringify({version:1,piano:true,balance:30000,claims}));
   localStorage.setItem('burst.time.v1',JSON.stringify({earned:[1,5,4,1,100000,5,3,6]}))
  });
  await p.reload();await enter();
  const spec=report.spec=await p.evaluate(()=>({cost:wallet.cost,reward:wallet.reward,
   models:GrandPiano.models.map(({id,name})=>({id,name}))}));
  assert.equal(spec.cost,6000);assert.equal(spec.reward,2000);
  const ids=report.ids=spec.models.map(m=>m.id);
  assert.equal(ids.length,4);assert.equal(new Set(ids).size,4);
  assert(spec.models.every(m=>m.id!=null&&m.name));assert.equal(new Set(spec.models.map(m=>m.name)).size,4);
  await step(1);await check('opening',30000,0,true);
  await press('p');await press('7');
  assert((await check('paused',30000,0)).paused);
  await press('p');await captured();
  await press('7');
  const first=await check('foot',24000,1);
  assert.equal(first.shots[0].air,false);assert(!first.ready);
  await press('7');
  assert.deepEqual((await check('cooldown',24000,1)).shots,first.shots);
  await press('3');await press('q');await press('q');
  const selected=await check('selected',24000,1);
  assert.equal(selected.mode,'plane');assert.equal(selected.airMode,'piano');
  await click();
  assert.deepEqual((await check('sharedCooldown',24000,1)).shots,first.shots);
  await step(60);assert((await check('ready',24000,0)).ready);
  await click();await step(12);
  const air=await check('air',18000,1,true);
  assert.equal(air.shots[0].air,true);
  await click();assert.deepEqual((await check('doubleClick',18000,1)).shots,air.shots);
  await press('r');await check('noRefund',18000,0);
  for(const expected of [12000,6000]){
   await click();await check('purchase'+expected,expected,1);
   await press('r');await check('repeat'+expected,expected,0)
  }
  await click();await check('lastPurchase',0,1);
  await press('r');assert((await check('empty',0,0)).ready);
  await click();
  assert.match((await check('airDenied',0,0,true)).toast,/金币不足/);
  assert(await p.isVisible('#sheet'));
  assert.equal(await p.innerText('#confirmAction'),'去赚钱');
  await p.click('#cancelAction');
  await press('1');await press('7');
  const denied=await check('footDenied',0,0,true);
  assert(await p.isVisible('#sheet'));
  assert.equal(await p.innerText('#confirmAction'),'去赚钱');
  await p.click('#cancelAction');
  assert.equal(denied.mode,'rpg');assert(denied.ready);assert.match(denied.toast,/金币不足/);
  await p.reload();await enter();await check('reloadedZero',0,0);

  // Apply real cuts to the buildings from support.cjs and building-remnants.cjs.
  // A chipped facade is worth nothing and each actual collapse pays just once.
  const fraction=report.fraction=await p.evaluate(()=>{
   const site=cores.sites.get(3);
   for(const cell of site.units)for(const a of cell.rects||[]){
    for(let i=0;i<a.d;i++)for(let j=0;j<a.w;j++){
     const x=a.x+.5*j,y=a.y-.5*i;
     if(a.clearance?.[i*a.w+j]||!solidAt(x,y)||!cores.obstructed(x,y,10))continue;
     blast(new V(x,y,1.7),'rpg',Z,null,site);
     return site.left/site.full
    }
   }
   throw Error('no solid test column')
  });
  assert(fraction>0&&fraction<1,'partial strike must actually remove material');
  assert.deepEqual((await check('partial',0,0)).fallen,[]);
  for(const [index,balance] of [[3,2000],[35,4000]]){
   await p.evaluate(index=>{
    const site=cores.sites.get(index),cells=site.units.filter(l=>l.rects);
    if(index===35)cells.sort((a,b)=>b.x-a.x);
    for(const cell of cells){
     if(site.done)break;
     const top=index===3?2:cell.top+2;
     for(let z=index===3?1.7:2.5;z<top&&!site.done;z+=5){
      blast(new V(cell.x,cell.y,z),'salvo',Z,null,site);
      now+=.1;elapsed.value=now;tickActions(.1)
     }
    }
   },index);
   const fallen=index===3?[3]:[3,35];
   assert.deepEqual((await check('collapse'+index,balance,0)).fallen,fallen);
   await step(150);
   await p.evaluate(index=>{
    const site=cores.sites.get(index),cell=site.units.find(l=>l.rects);
    blast(new V(cell.x,cell.y,1.7),'rpg',Z,null,site)
   },index);
   assert.deepEqual((await check('rubble'+index,balance,0,true)).fallen,fallen)
  }
  await press('r');assert.deepEqual((await check('restored',4000,0)).fallen,[]);
  await p.reload();await enter();await check('reloadedReward',4000,0);
  await press('7');assert.match((await check('short',4000,0)).toast,/金币不足/);
  await p.click('#cancelAction');

  // A separate, funded run exercises two complete bags, including the seam.
  await p.evaluate(()=>localStorage.setItem('sut.wallet.v1',JSON.stringify({version:1,piano:true,balance:48000,claims:Array.from({length:8},(_,i)=>'badge'+i)})));
  await p.reload();await enter();await click();await captured();
  await p.mouse.move(viewport.width/2+350,viewport.height/2+110);
  await step(3);await check('funded',48000,0);
  const sequence=report.sequence=[];
  for(let i=0;i<8;i++){
   if(i===3){
    await p.reload();await enter();await click();await captured();
    await p.mouse.move(viewport.width/2+350,viewport.height/2+110);await step(3);
    await check('reloadedBag',30000,0)
   }
   await press('7');await step(35);
   const state=await check('drop'+(i+1),42000-i*6000,1,i<4);
   const id=state.shots[0].id;
   assert.notEqual(id,sequence.at(-1),'adjacent identical models');
   assert(await p.isVisible('#receipt'));
   assert.equal(await p.innerText('#pianoName'),spec.models.find(m=>m.id===id).name);
   sequence.push(id);
   await step(25)
  }
  for(const start of [0,4])assert.deepEqual(new Set(sequence.slice(start,start+4)),new Set(ids));
  await check('spent',0,0);
  assert(!await p.isVisible('#receipt'));
  console.log('wallet, shared cooldown, save, collapse rewards and two piano bags passed',sequence)
 }finally{
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
  await browser.close()
 }
})().catch(e=>{console.error(e.stack.slice(0,900));process.exitCode=1});
