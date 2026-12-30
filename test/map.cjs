'use strict';
const enterGame=require('./enter-game.js');
// node test/map.cjs [packed HTML] [evidence directory]
// Real inputs only. Read world state to verify the destination and input lock.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const file=path.resolve(process.argv[2]||path.join(__dirname,'../爆米猫·校园大爆破.html'));
const out=path.resolve(process.argv[3]||path.join(__dirname,'../checks/map'));
const report={build:fs.statSync(file).mtime.toISOString(),captures:[],errors:[]};
const center=r=>({x:r.x+r.width/2,y:r.y+r.height/2});
const state=page=>page.evaluate(()=>({
 open:campusMap.active,paused,menu:!ui.menu.hidden,locked:document.pointerLockElement===canvas&&locked,
 fallback:relativeFallback,mode,player:player.toArray(),jet:inAir()?jet.toArray():null,
 walkable:walkable(player.x,player.y,player.z),grounded,fireHeld,aimHeld,
 zoom:ui.atlasMeters.textContent,place:ui.atlasPlace.textContent,selection:ui.atlasInfo.textContent,
 confirm:!ui.atlasGo.disabled
}));
async function shot(page,name){
 const snapshot=await state(page);
 report.captures.push({name,...snapshot});
 console.log(name,snapshot.mode,snapshot.player.map(Math.round),snapshot.open?'map open':snapshot.locked?'locked':'unlocked');
 await page.screenshot({path:path.join(out,name+'.jpg'),quality:93,timeout:15000});
 return snapshot
}
async function load(browser,touch=false){
 const viewport=touch?{width:390,height:844}:{width:1280,height:720};
 const page=await browser.newPage({viewport,offline:true,isMobile:touch,hasTouch:touch});
 page.on('pageerror',e=>report.errors.push(e.stack||e.message));
 page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,600))});
 page.on('requestfailed',r=>report.errors.push(r.url().slice(0,160)));
 page.on('response',r=>{if(r.status()>=400)report.errors.push(r.status()+' '+r.url().slice(0,160))});
 page.setDefaultTimeout(12000);
 await page.goto(pathToFileURL(file).href);
 await enterGame(page,60000);
 assert.deepEqual(await page.evaluate(()=>[atlas.width,atlas.height,coarse]),[3180,3320,touch]);
 return page
}
const waitOpen=page=>page.waitForFunction(()=>paused&&campusMap.active&&!document.pointerLockElement&&!locked);
const waitPlay=(page,touch=false)=>page.waitForFunction(touch=>!paused&&!campusMap.active&&(touch||locked&&document.pointerLockElement===canvas),touch);
async function selectWorld(page,x,y){
 // Full map has a fixed centre, independent of camera, viewport and game mode.
 await page.locator('#atlasFit').click();
 const box=await page.locator('#atlasField').boundingBox(),c=center(box);
 const s=Math.min(box.width/1590,box.height/1660);
 await page.mouse.click(c.x+(x-595)*s,c.y+(-630-y)*s);
 const before=await state(page),chosen=/X (-?\d+)\s+Y (-?\d+)/.exec(before.selection);
 assert(chosen&&before.confirm,'Could not pick '+x+','+y+' on map');
 const px=Number(chosen[1]),py=Number(chosen[2]);
 assert(Math.hypot(px-x,py-y)<5,'Selected coordinates do not match map');
 return [px,py]
}
function landing(s,[x,y],limit=4){
 assert(!s.open&&!s.paused&&s.grounded&&s.walkable&&!s.fireHeld&&!s.aimHeld);
 assert.equal(s.mode,'rpg');
 assert(Math.hypot(s.player[0]-x,s.player[1]-y)<limit,'Unexpected landing at '+s.player)
}
async function desktop(page){
 const key=k=>page.keyboard.press(k),button=id=>page.locator('#'+id).click();
 const before=await state(page);
 await page.mouse.click(630,385);await waitPlay(page);
 await key('m');await waitOpen(page);
 assert.equal((await shot(page,'01-locked-open')).confirm,false);
 await page.locator('#atlasStops button').last().click();await key('Escape');await waitPlay(page);
 assert.deepEqual((await state(page)).player,before.player,'Escape must cancel travel');
 await key('p');await page.waitForSelector('#menu');
 await button('bigMap');await waitOpen(page);
 await button('atlasExit');
 const menu=await state(page);assert(menu.menu&&menu.paused&&!menu.open&&!menu.locked);
 await button('resume');await waitPlay(page);
 await key('m');await waitOpen(page);await key('m');await waitPlay(page);
 assert.deepEqual((await state(page)).player,before.player);
 await key('m');await waitOpen(page);
 const destination=await selectWorld(page,-77,-342);
 await shot(page,'02-west-district');
 await button('atlasGo');await waitPlay(page);
 const outside=await shot(page,'03-outside');landing(outside,destination,38);
 assert(outside.player[0]<0,'Still inside the old atlas');
 await key('3');await page.waitForFunction(()=>inAir()&&jet.z>50);
 await key('m');await waitOpen(page);
 await page.locator('#atlasStops button').last().click();
 const flying=await shot(page,'04-air-selection');
 assert(flying.jet&&flying.place==='南区体育场');
 await button('atlasGo');await waitPlay(page);
 landing(await shot(page,'05-air-landed'),[312,-1055]);
 await key('m');await waitOpen(page);
 const water=await selectWorld(page,414,-762);
 await button('atlasGo');await waitPlay(page);
 const bank=await shot(page,'06-safe-bank');
 landing(bank,water,42);
 assert(Math.hypot(bank.player[0]-water[0],bank.player[1]-water[1])>6,'Expected a safe offset from the water');
 assert(await page.evaluate(()=>!solidAt(player.x,player.y)&&keys.size===0))
}
async function mobile(page){
 const tap=id=>page.locator('#'+id).tap();
 const before=await state(page);
 await tap('map');await waitOpen(page);
 await shot(page,'07-touch-open');
 await tap('atlasFit');
 const cdp=await page.context().newCDPSession(page);
 const {x,y}=center(await page.locator('#atlasField').boundingBox());
 const pinch=(type,d)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:d?[{x:x-d,y,id:1},{x:x+d,y,id:2}]:[]});
 const scale=await page.locator('#atlasMeters').innerText();
 await pinch('touchStart',22);await pinch('touchMove',53);await pinch('touchMove',98);await pinch('touchEnd',0);
 await page.waitForFunction(v=>ui.atlasMeters.textContent!==v,scale);
 const drag=(type,dx)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:dx==null?[]:[{x:x+dx,y,id:3}]});
 await drag('touchStart',-62);await drag('touchMove',4);await drag('touchMove',64);await drag('touchEnd');
 assert.equal((await state(page)).confirm,false,'Drag and pinch must not pick a destination');
 await page.touchscreen.tap(x-76,y+91);
 assert((await shot(page,'08-touch-pin')).confirm);
 await tap('atlasExit');await waitPlay(page,true);
 assert.deepEqual((await state(page)).player,before.player);
 await tap('openMap');await waitOpen(page);
 await page.setViewportSize({width:844,height:390});
 await page.locator('#atlasStops button').nth(2).tap();
 await shot(page,'09-touch-landscape');
 await tap('atlasGo');await waitPlay(page,true);
 const arrive=await shot(page,'10-touch-landed');landing(arrive,[164,-374]);
 assert(!arrive.locked)
}
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,
  args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling','--mute-audio']});
 report.browser=browser.version();
 try{
  for(const [route,touch] of [[desktop,false],[mobile,true]]){
   const page=await load(browser,touch);
   try{await route(page)}
   catch(e){await shot(page,'failed-'+route.name);throw e}
   finally{await page.close()}
  }
  assert.deepEqual(report.errors,[]);
  console.log('Map routes passed.')
 }finally{
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
  await browser.close()
 }
})().catch(e=>{console.error(e);process.exitCode=1});
