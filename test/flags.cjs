const enterGame=require('./enter-game.js');
const {chromium}=require('playwright');
const path=require('node:path'),{pathToFileURL}=require('node:url'),fs=require('node:fs'),assert=require('node:assert');
const size=process.argv[3]||'1200x720',touch=process.argv.includes('touch');
const [w,h]=size.split('x').map(Number),task=process.argv[2]||'all';
const out=path.join(__dirname,'../checks');
const file=pathToFileURL(path.resolve(__dirname,'../爆米猫·校园大爆破.html')).href;
(async()=>{
const errors=[],report={viewport:size,touch,task,errors,results:[]};
let browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling']});
try{
 const page=await browser.newPage({offline:true,viewport:{width:w,height:h},hasTouch:touch,isMobile:touch});
 const issue=msg=>{console.log('ERROR:',msg);errors.push(msg)};
 page.on('pageerror',e=>issue(e.stack));page.on('console',msg=>{if(msg.type()==='error')issue(msg.text());else if(msg.type()==='warning')console.log(msg.text().slice(0,250))});
 page.on('requestfailed',r=>issue(r.url().slice(0,96)));
 page.on('request',r=>{if(!r.url().startsWith('data:')&&r.url()!==file)issue(r.url().slice(0,96))});
 const t=Date.now();
 await page.goto(file,{waitUntil:'load'});await enterGame(page,40000);
 // Verify the baked mesh actually loaded by the shipped HTML, independently
 // of the generator. Local coordinates are measured from the pole and top hem.
 const flagsReport=await page.evaluate(()=>{
  const angle=Math.atan2(.438,.899),c=Math.cos(angle),s=Math.sin(angle);
  const centers=[[5,5],[10,2],[12,4],[12,7],[10,9]],hits=centers.map(()=>[0,0]);
  let minU=Infinity,maxU=-Infinity,minV=Infinity,maxV=-Infinity;
  for(const mesh of worldMeshes){
   const {position,kind,color,lot}=mesh.geometry.attributes;
   for(let i=0;i<position.count;i+=3){
    if(kind.array[i]!==45)continue;
    const x=position.getX(i)-688.08716,y=position.getY(i)+340.9735;
    if(Math.hypot(x,y)>2.5||position.getZ(i)<7.4)continue;
    if(lot.array[i]!==0)throw Error('protected geometry assigned to a breakable lot');
    const red=color.getX(i),green=color.getY(i),blue=color.getZ(i);
    if(red<.6||blue>.1)continue;
    const u=(c*x+s*y-.036)/.074;
    const v=(8.986-position.getZ(i)-.041*(u/30)**2)/.074;
    if(green>.42){
     const index=centers.findIndex(([a,b])=>Math.hypot(u-a,v-b)<.025);
     if(index<0)throw Error('star center has moved');
     const wave=u/30*.054*Math.sin(.36*u+v*.063);
     hits[index][+(s*x-c*y> wave)]++
    }else{
     for(let k=i;k<i+3;k++){
      const U=(c*(position.getX(k)-688.08716)+s*(position.getY(k)+340.9735)-.036)/.074;
      const V=(8.986-position.getZ(k)-.041*(U/30)**2)/.074;
      minU=Math.min(minU,U);maxU=Math.max(maxU,U);minV=Math.min(minV,V);maxV=Math.max(maxV,V)
     }
    }
   }
  }
  return {hits,rect:[minU,minV,maxU,maxV].map(Math.round).map(n=>n||0),
   fixed:[protectedLots[cellAt(689,-340.5)],protectedLots[cellAt(570.6,-478)]]}
 });
 assert.deepStrictEqual(flagsReport.rect,[0,0,30,20]);
 assert.deepStrictEqual(flagsReport.hits,Array.from({length:5},()=>[10,10]));
 assert.deepStrictEqual(flagsReport.fixed,[1,1]);console.log(flagsReport);
 await page.keyboard.press('h');
 const views=[
 ['entrance',[689.09,-340.49,5.7],[.438,-.899,-.09],15,39],
 ['flag-front',[689.09,-340.49,8.24],[.438,-.899,0],3.4,37],
 ['flag-back',[689.09,-340.49,8.24],[-.438,.899,0],3.4,37],
 ['plaza',[570.6,-478,15.1],[.58,-.815,0],2.8,55],
 ['plaza-back',[570.6,-478,15.1],[-.58,.815,0],2.8,55]];
 for(const [name,center,dir,dist,fov] of views){
  await page.evaluate(({center,dir,dist,fov})=>{
   renderer.setAnimationLoop(null);
   const target=new V(...center);
   camera.position.copy(target).addScaledVector(new V(...dir),dist);
   camera.lookAt(target);camera.fov=fov;camera.updateProjectionMatrix();
   sky.position.copy(camera.position);sun.target.position.copy(target);
   sun.position.copy(target).add(new V(49,-64,86));cull(target,false);
   renderer.setAnimationLoop(()=>renderer.render(scene,camera));
  },{center,dir,dist,fov});
  await page.waitForTimeout(320);
  await page.screenshot({path:path.join(out,name+'.jpg'),quality:94});
  console.log(name)
 }
 assert.deepStrictEqual(errors,[]);
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})