'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const file=require('node:url').pathToFileURL(require('node:path').resolve(process.env.TEST_HTML||'又见沈工大.html')).href;
async function check(browser,touch){
 const page=await browser.newPage({offline:true,hasTouch:touch,isMobile:touch,viewport:touch?{width:844,height:390}:{width:1366,height:768}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 // Monitor actual Web Audio samples and legacy MP3 clicks, without sound on the host.
 await page.addInitScript(()=>{
  window.sfx=[];
  const proto=AudioBufferSourceNode.prototype,connect=proto.connect,start=proto.start,stop=proto.stop,play=HTMLMediaElement.prototype.play;
  proto.connect=function(node){this.output=node;return connect.apply(this,arguments)};
  proto.start=function(){
   const data=this.buffer.getChannelData(0),hz=this.buffer.sampleRate;
   const energy=(a,b)=>Math.sqrt(data.slice(a*hz,b*hz).reduce((n,v)=>n+v*v,0)/((b-a)*hz));
   const warning=this.buffer.duration>.2;
   if(warning)window.activeWarning=this;
   sfx.push({kind:warning?'warning':'tap',at:now,volume:this.output.gain.value,
    level:energy(0,.08),gap:energy(.145,.165),second:energy(.17,.25),rate:this.playbackRate.value});
   window.lastSample=this;
   return start.apply(this,arguments)
  };
  proto.stop=function(){
   if(this===window.activeWarning)window.activeWarning=null;
   return stop.apply(this,arguments)
  };
  HTMLMediaElement.prototype.play=function(){
   if(this.src===audioFiles.click)sfx.push({kind:'click',volume:this.volume,rate:this.playbackRate});
   return play.apply(this,arguments)
  }
 });
 await page.goto(file);
 await page.waitForSelector('#enterGame',{timeout:60000});
 page.setDefaultTimeout(6000);
 const drain=()=>page.evaluate(()=>sfx.splice(0));
 async function tap(selector,volume=1){
  await page.locator(selector)[touch?'tap':'click']();
  const sounds=await drain();
  assert.equal(sounds.length,volume?1:0,selector+' '+JSON.stringify(sounds));
  if(!volume)return;
  const [s]=sounds;assert.equal(s.kind,'tap',selector);assert.ok(Math.abs(s.volume-volume)<.001,selector);
  assert.ok(s.level>=.06&&s.level<=.14,selector+' RMS '+s.level);
  return s
 }
 const click=await tap('#nextView');
 await page.waitForFunction(()=>lastSample.context.state==='running');
 await tap('#howTo');await tap('#doneGuide');
 await tap('#homeSettings');await tap('#calmView');await tap('#silence',0);
 await tap('#calmView',0);await tap('#silence');
 const setFx=level=>page.evaluate(v=>{
  ui.sfxLevel.value=v;ui.sfxLevel.dispatchEvent(new Event('input'))
 },level);
 await setFx(0);await tap('#calmView',0);
 await setFx(35);await tap('#donePrefs',.35);await tap('#enterGame',.35);
 await tap('#pause',.35);
 assert(await page.evaluate(()=>paused));
 await tap('#crew [data-pilot="ace"]',.35);
 for(const id of ['story','honor','author','earn'])await tap('#'+id+'Tab',.35);
 await tap('[data-cycle="bike"]',.35);
 await page.evaluate(()=>renderer.setAnimationLoop(null));
 await tap('#runStart',.35);
 // Stop moving on the first prompt, independent of the random ride interval.
 const advance=(seconds,ride=false)=>page.evaluate(([seconds,ride])=>{
  for(let i=0;i<seconds*32;i++){
   if(ride&&campusRun.due)break;
   now+=1/32;
   if(ride)player.x+=i%2?.375:-.375;
   campusRun.step(1/32)
  }
  paintUI();return now
 },[seconds,ride]);
 const dueAt=await advance(15,true);
 assert(await page.evaluate(()=>campusRun.due));
 await advance(9.25);
 assert.match(await page.locator('#rhythm').innerText(),/计程暂停/);
 const alerts=await drain();
 const times=[0,3,5,7,9];
 assert.deepEqual(alerts.map(s=>s.kind),times.map(()=>'warning'));
 for(const [i,a] of alerts.entries()){
  assert.ok(Math.abs(a.at-dueAt-times[i])<.04,'warning at '+(a.at-dueAt));
  assert.ok(Math.abs(a.volume-.35)<.001);
  assert(a.level>click.level*2&&a.second>click.level*2&&a.gap===0)
 }
 assert(await page.evaluate(()=>!!window.activeWarning));
 if(touch)assert(Math.abs((await tap('#rhythm',.35)).rate-1.28)<.01);
 else{
  await page.keyboard.press('Space');
  const sounds=await drain();
  assert.equal(sounds.length,1);
  assert.equal(sounds[0].kind,'tap');
  assert(Math.abs(sounds[0].rate-1.28)<.01)
 }
 async function assertQuiet(){
  assert(await page.evaluate(()=>!campusRun.due&&!window.activeWarning));
  await advance(6);
  assert.deepEqual(await drain(),[])
 }
 await assertQuiet();
 // Both dismounting and ending an activity must cut off the current tone.
 async function lateAgain(){
  await advance(15,true);await advance(5.125);
  assert(await page.evaluate(()=>campusRun.due&&!!window.activeWarning));
  assert.deepEqual((await drain()).map(s=>s.kind),['warning','warning','warning'])
 }
 const swap=()=>touch?tap('#runSwap',.35):page.keyboard.press('f');
 await lateAgain();await swap();
 assert(await page.evaluate(()=>!campusRun.mounted));
 await assertQuiet();await swap();
 await page.evaluate(()=>{sound.toggle();sound.correct()});
 assert.deepEqual(await drain(),[]);
 await page.evaluate(()=>sound.toggle());
 if(touch){
  const cdp=await page.context().newCDPSession(page);
  const {x,y,width,height}=await page.locator('#driveForward').boundingBox();
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x+width/2,y:y+height/2}]});
  assert.deepEqual((await drain()).map(s=>s.kind),['tap']);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  assert.deepEqual(await drain(),[])
 }
 await lateAgain();
 await page.evaluate(()=>campusRun.stop());
 assert(await page.evaluate(()=>!campusRun.active));
 await assertQuiet();
 if(touch)await tap('#pause',.35);
 else await page.keyboard.press('Tab');
 assert(await page.evaluate(()=>paused));
 await page.evaluate(()=>sound.correct());
 assert.deepEqual(await drain(),[]);
 assert.deepEqual(errors,[]);
 console.log(touch?'touch':'desktop','UI and alerts OK, RMS',click.level,alerts[0].level,alerts[0].second);
 await page.close()
}
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
 try{await check(browser,false);await check(browser,true)}finally{await browser.close()}
})().catch(e=>{console.error(e.stack.slice(0,1100));process.exitCode=1});
