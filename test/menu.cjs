'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..');
const url=pathToFileURL(path.resolve(root,process.env.TEST_HTML||'又见沈工大.html')).href;
fs.mkdirSync(path.join(root,'checks'),{recursive:true});
const out=fs.mkdtempSync(path.join(root,'checks','menu-'));
async function run(browser,touch,native=false){
 const viewport=touch?{width:844,height:390}:{width:1440,height:810};
 const page=await browser.newPage({offline:true,isMobile:touch,hasTouch:touch,viewport});
 const type=native?'webview':touch?'mobile':'desktop',errors=[];
 page.on('pageerror',e=>errors.push(e.message.slice(0,240)));
 const press=id=>touch?page.tap('#'+id):page.click('#'+id);
 const shown=id=>page.waitForSelector('#'+id,{state:'visible'});
 const snap=part=>page.screenshot({path:path.join(out,type+'-'+part+'.jpg'),quality:93});
 try{
  if(native)await page.addInitScript(()=>{window.chrome.webview={postMessage:msg=>window.lastNative=msg}});
  await page.goto(url+(native?'?desktop=1':''));
  await page.waitForSelector('#enterGame',{timeout:60000});
  page.setDefaultTimeout(5000);
  await page.evaluate(()=>document.fonts.ready);
  assert.equal(await page.evaluate(()=>paused&&ui.hud.hidden&&ui.menu.hidden),true);
  await snap('welcome');
  if(!native){
   await page.keyboard.press('7');await page.keyboard.press('m');
   assert.equal(await page.evaluate(()=>!campusMap.active&&!airborne.length),true);
   await press('nextView');assert.match(await page.innerText('#campusPlace'),/钟楼/);
   await press('prevView');await press('howTo');await shown('quickGuide');await snap('guide');await press('doneGuide');
   await press('homeSettings');await shown('soundVision');
   if(!touch&&await page.isVisible('#fullView')){
    await press('fullView');await page.waitForFunction(()=>!!document.fullscreenElement);
    await press('fullView');await page.waitForFunction(()=>!document.fullscreenElement)
   }
   await page.selectOption('#qualityChoice','smooth');
   for(const [name,value] of [['sfxLevel',55],['songLevel',60],['aimSpeed',125]]){
    await page.locator('#'+name).evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input'))},value)
   }
   await press('calmView');await press('silence');await snap('settings');await press('donePrefs');
   if(touch){
    await page.setViewportSize({width:640,height:320});
    await press('homeSettings');await snap('compact-settings');
    assert(await page.evaluate(()=>ui.donePrefs.getBoundingClientRect().bottom<ui.sheet.getBoundingClientRect().bottom-4));
    await press('donePrefs');await page.setViewportSize(viewport)
   }
   await page.reload();await page.waitForSelector('#enterGame',{timeout:60000});
   assert.deepEqual(await page.evaluate(()=>[smoothGraphics,lookSpeed,sound.muted,front.steady,ui.sfxLevel.value,ui.songLevel.value]),[true,1.25,true,true,'55','60']);
   await press('homeSettings');await press('defaults');await press('donePrefs');
   assert.deepEqual(await page.evaluate(()=>[smoothGraphics,lookSpeed,sound.muted,front.steady]),[false,1,false,false]);
   await press('homeQuit');await shown('decision');await press('confirmAction');await shown('welcome');
  }
  await press('enterGame');await shown('hud');
  await press('restart');await shown('decision');await press('cancelAction');await shown('hud');
  if(touch)await page.evaluate(()=>window.sutBack());else await page.keyboard.press('Tab');
  await shown('menu');await snap('pause');await press('options');await shown('soundVision');
  if(touch)await page.evaluate(()=>window.sutBack());else await page.keyboard.press('Escape');
  await press('quit');await shown('runSummary');await snap('quit');await press('cancelAction');await shown('menu');
  await press('quit');await press(native?'toTitle':'confirmAction');await shown('welcome');
  assert.match(await page.innerText('#enterGame'),/继续/);
  await press('enterGame');await shown('hud');await press('pause');await shown('menu');
  if(native){
   await press('quit');await press('confirmAction');
   assert.equal(await page.evaluate(()=>window.lastNative),'sut:exit')
  }else{
   await press('reset');await shown('decision');await press('confirmAction');await shown('hud')
  }
  assert.deepEqual(errors,[]);console.log(type,'passed')
 }finally{await page.close()}
}
(async()=>{
 console.log(path.basename(out));const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
 try{await run(browser,false);await run(browser,true);await run(browser,false,true)}finally{await browser.close()}
})().catch(e=>{console.error(e.stack.slice(0,900));process.exitCode=1});
