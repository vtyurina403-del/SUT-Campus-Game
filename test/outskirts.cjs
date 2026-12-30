'use strict';
const enterGame=require('./enter-game.js');
// node test/outskirts.cjs after packing the game. The only fixture is the player start pose.
const {chromium}=require('playwright');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const fs=require('node:fs'),assert=require('node:assert/strict');
const file=pathToFileURL(path.resolve(__dirname,'../爆米猫·校园大爆破.html')).href;
const out=path.resolve(__dirname,'../checks/outskirts');
const report={results:[],errors:[]};
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,
  args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling']});
 try{
  const page=await browser.newPage({offline:true,viewport:{width:1100,height:660}});
  const error=message=>report.errors.push(message);
  page.on('pageerror',e=>error(e.stack||e.message));
  page.on('console',m=>{if(m.type()==='error')error(m.text())});
  page.on('requestfailed',r=>error(r.url().slice(0,100)));
  page.on('response',r=>{if(r.status()>=400)error(r.status()+' '+r.url().slice(0,100))});
  await page.clock.install();
  await page.goto(file);
  await enterGame(page,60000);
  await page.mouse.click(550,330);
  await page.waitForFunction(()=>locked||relativeFallback);
  await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now()+2500)));
  const frame=ms=>page.clock.fastForward(ms);
  const key=k=>page.keyboard.press(k),down=k=>page.keyboard.down(k),up=k=>page.keyboard.up(k);
  const place=(x,y,angle,tilt=0)=>page.evaluate(([x,y,angle,tilt])=>{
   player.set(x,y,height(x,y));yaw=angle;pitch=tilt;camLift=player.z;
   velocity.set(0,0,0);grounded=true
  },[x,y,angle,tilt]);
  const read=()=>page.evaluate(()=>{
   const p=armor.active?.pos||player,{x,y,z}=p;
   return {mode,x,y,z,clear:!solidAt(x,y),floor:height(x,y),land:outskirts.kind(x,y)}
  });
  async function shot(label){
   const state=await read(),map=await page.evaluate(()=>{
    const m=ui.map,ctx=m.getContext('2d'),data=ctx.getImageData(0,0,m.width,m.height).data;
    let blank=0,n=0,colors=new Set();
    for(let i=0;i<data.length;i+=4*7){
     const rgb=(data[i]<<16)|(data[i+1]<<8)|data[i+2];
     if(!data[i+3]||rgb===0x101f25||rgb===0x243c46)blank++;
     colors.add(rgb);n++
    }
    return {blank:blank/n,colors:colors.size}
   });
   console.log(label,state.mode,[state.x,state.y,state.z].map(v=>v.toFixed(2)),map);
   report.results.push({label,...state,map});
   await page.screenshot({path:path.join(out,label+'.jpg'),quality:92});
   assert(map.blank<.22&&map.colors>20,label+' radar is blank')
  }
  assert.deepEqual(await page.evaluate(()=>[atlas.width,atlas.height]),[3180,3320]);
  assert(await page.evaluate(()=>outskirts.kind(450,-1211)===4&&solidAt(450,-1211)&&!solidAt(450,-1188)),
   'shop row does not match the walking surface');
  // Reset preserves the current vehicle and position. Dismount first so
  // placing the player also places the next scenario's starting point.
  async function restartOnFoot(){
   await key('1');await frame(40);await key('r');await frame(40);
   assert.equal((await read()).mode,'rpg','scenario did not start on foot')
  }
  // Start 20 m on the campus side of a clear lane. The south approach
  // points slightly left of centre to stay clear of a streetlight.
  for(const [label,modeName,button,x,y,d,lane,correct,end] of [
   ['east','rpg',null,747.95,-394.7,25.25,12,0,102],
   ['south','ifv','5',495,-1156,-87.852,-7.12,-.044,135],
   ['north','tank','4',246,-161,115.25,-3.6,0,182]
  ]){
   await restartOnFoot();
   const a=d*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
   await place(x-20*c-s*lane,y-20*s+c*lane,Math.PI/2-a+correct,-.09);
   if(button)await key(button);
   await frame(40);
   const start=await read();assert.equal(start.mode,modeName);
   const along=p=>(p.x-x)*c+(p.y-y)*s;
   assert(Math.abs(along(start)+20)<1,label+' starting lane obstructed');
   if(button){await down('ArrowDown');await frame(100);await up('ArrowDown')}
   else await down('Shift');
   await down('w');
   let last=start,gated=false;
   for(let i=0;i<170&&along(last)<end;i++){
    await frame(100);
    last=await read();
    assert(last.clear&&Math.abs(last.floor-last.z)<.08,label+' blocked or floating');
    if(!gated&&along(last)>-6){await shot(label+'-gate');gated=true}
   }
   await up('w');if(!button)await up('Shift');
   await shot(label+'-street');
   assert(gated&&along(last)>=end,label+' failed to enter the district');
   if(label!=='east')assert(last.y>0||last.y< -1250,label+' old map edge not crossed')
  }
  await restartOnFoot();
  for(const [label,x,y,angle,tilt=.042] of [
   ['south-mall',450,-1188,Math.PI],['east-shops',821,-323,1.13],
   ['campus-sign',707,-388.5,1.13]
  ]){
   await place(x,y,angle,tilt);await frame(100);await frame(100);await shot(label)
  }
  // These signs are independent props. The road between the pillars has
  // to remain open even while the printed face intercepts projectiles.
  for(const [gate,x,y,degrees] of [
   ['east',833,-384,-68],['south',525,-1205,211],['north',203,-107,42]
  ]){
   const a=degrees*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
   await place(x+22*s,y-22*c,-a,.31);await frame(100);await frame(100);
   const poster=()=>page.evaluate(([x,y,c,s])=>{
    const at=new V(x,y,height(x,y)+9.96);
    const hit=signs.pick(new T.Raycaster(camera.position,at.clone().sub(camera.position).normalize(),0,35));
    const posts=[-5.3,0,5.3].map(d=>solidAt(x+c*d,y+s*d));
    return [!!hit&&hit.point.distanceTo(at)<1,...posts]
   },[x,y,c,s]);
   const intact=[true,true,false,true];
   await shot('ad-'+gate);
   assert.deepEqual(await poster(),intact,gate+' billboard face or supports missing');
   await page.mouse.down();await frame(70);await page.mouse.up();
   // Look down as the printed scraps hit the pavement.
   await down('ArrowDown');
   for(let i=0;i<5;i++)await frame(100);
   await up('ArrowDown');
   for(let i=0;i<12;i++)await frame(100);
   await shot('ad-'+gate+'-after');
   assert.deepEqual(await poster(),[false,false,false,false],gate+' billboard survived blast');
   await key('r');await frame(100);
   assert.deepEqual(await poster(),intact,gate+' billboard not restored on reset')
  }
  assert.deepEqual(report.errors,[]);
  console.log('District OK',report.results.length)
 }catch(e){
  const page=browser.contexts()[0]?.pages()[0];
  if(page&&!page.isClosed())await page.screenshot({path:path.join(out,'failure.jpg')});
  throw e
 }finally{
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
  await browser.close()
 }
})().catch(e=>{console.error(e,report.errors);process.exitCode=1});
