'use strict';
const enterGame=require('./enter-game.js');
// Offline Playwright test of both sports grounds. TRACK_FILE overrides the
// distribution for a private build, TRACK_OUT selects a comparison directory.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const file=pathToFileURL(path.resolve(process.env.TRACK_FILE||path.join(__dirname,'../爆米猫·校园大爆破.html'))).href;
const out=path.resolve(__dirname,'../checks',process.env.TRACK_OUT||'track');
const report={errors:[],fields:{}};
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,
  args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling','--mute-audio']});
 try{
  const page=await browser.newPage({offline:true,viewport:{width:1280,height:720}});
  page.on('pageerror',e=>report.errors.push(e.message.slice(0,600)));
  page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,800))});
  await page.goto(file,{waitUntil:'load'});
  await enterGame(page,60000);
  await page.evaluate(()=>{
   renderer.setAnimationLoop(null);
   function field(north){
    clearPlay();
    const x=north?165:312,y=north?-374:-1055,theta=(north?-12:2)*PI/180;
    const right=new V(cos(theta),sin(theta),0),up=new V(-sin(theta),cos(theta),0);
    function point(u,v){
     const p=new V(x,y,0).addScaledVector(right,u).addScaledVector(up,v);
     p.z=baseHeight(p.x,p.y);return p
    }
    const radius=north?40:37.738,run=north?42:38.482;
    const targets={
     overview:point(0,0),lane:point(radius,11),turn:point(.6*radius,run+.8*radius),
     field:point(11,0),goal:point(7,north?35:32.832)
    };
    const down=new V(0,0,-1);
    function sample(p){
     const hit=pick(p.clone().addScaledVector(Z,5),down,15);
     return {z:+p.z.toFixed(4),hit:hit?+hit.point.z.toFixed(4):null,
      depth:+(p.z-height(p.x,p.y)).toFixed(3),pit:!!hit?.object.userData.pit,
      tag:hit?.object.geometry.attributes.kind?.array[hit.face.a]}
    }
    function impact(){
     for(const name of ['lane','field'])blast(targets[name].clone(),'tank');
     for(let i=0;i<140;i++){now+=.05;elapsed.value=now;tickActions(.05)}
    }
    // Check a strip of bare rubber along the first south lane. A discontinuity
    // between the wide inner stripe and the next lane can leave a dotted seam.
    function seam(gl){
     const toPixel=v=>{
      const p=point(33.288+1.1126*.5,v);p.z=-.953;p.project(camera);
      return [(p.x+1)*canvas.width*.5,(p.y+1)*canvas.height*.5]
     };
     const [x0,y0]=toPixel(12),[x1,y1]=toPixel(16);
     const x=Math.max(0,Math.ceil(Math.min(x0,x1))),y=Math.max(0,Math.floor(Math.min(y0,y1))-5);
     const w=Math.min(canvas.width,Math.floor(Math.max(x0,x1)))-x;
     const h=Math.min(canvas.height,Math.ceil(Math.max(y0,y1))+5)-y;
     const pixels=new Uint8Array(4*w*h),greens=[];
     gl.readPixels(x,y,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
     for(let j=0;j<w;j++){
      const row=Math.floor(y0+(j+x+.5-x0)*(y1-y0)/(x1-x0))-y;
      for(let i=row-3;i<=row+3;i++)greens.push(pixels[(w*i+j)*4+1]);
     }
     return Math.max(...greens)-Math.min(...greens)
    }
    function render(name,offset,night){
     const target=targets[name];
     lighting(Number(night));
     camera.position.copy(target).addScaledVector(right,offset[0]).addScaledVector(up,offset[1]);
     camera.position.z+=offset[2];camera.lookAt(target);camera.fov=57;camera.updateProjectionMatrix();
     sky.position.copy(camera.position);trackSun(target);cull(target,false);debris.view(target,false);
     renderer.render(scene,camera);
     const gl=renderer.getContext(),buf=new Uint8Array(5*5*4);
     gl.readPixels(round(canvas.width/2)-2,round(canvas.height/2)-2,5,5,gl.RGBA,gl.UNSIGNED_BYTE,buf);
     let white=0;
     for(let i=0;i<buf.length;i+=4)if(min(buf[i],buf[i+1],buf[i+2])>162)white++;
     const spread=!north&&name==='lane'&&offset[2]===6&&height(target.x,target.y)===target.z?seam(gl):null;
     return {image:canvas.toDataURL('image/jpeg',.94).split(',')[1],white,spread}
    }
    return {impact,render,read:()=>Object.fromEntries(Object.entries(targets).map(([key,p])=>[key,sample(p)]))}
   }
   window.openGround=field
  });
  for(const label of ['north','south']){
   const field=report.fields[label]={};
   field.start=await page.evaluate(north=>{window.groundQA=openGround(north);return groundQA.read()},label==='north');
   async function shot(name,offset,suffix='day'){
    const {image,white,spread}=await page.evaluate(args=>groundQA.render(...args),[name,offset,suffix.endsWith('night')]);
    if(spread!==null)field.firstLaneSpread=spread;
    fs.writeFileSync(path.join(out,[label,name,suffix].join('-')+'.jpg'),Buffer.from(image,'base64'));
    return white
   }
   await shot('overview',[-107,-36,136]);
   await shot('overview',[-107,-36,136],'night');
   await shot('lane',[-4,-7,1.2],'low');
   await shot('lane',[-4,-7,1.2],'night');
   await shot('goal',[6,-13,2.5]);
   await shot('field',[1,-15,3.4],'night');
   const lane=[-5,-2,6],pitch=[2,-6,6];
   field.pixels={lane:await shot('lane',lane),turn:await shot('turn',[0,-7,6]),field:await shot('field',pitch)};
   field.after=await page.evaluate(()=>{groundQA.impact();return groundQA.read()});
   field.cut={lane:await shot('lane',lane,'cut'),field:await shot('field',pitch,'cut')};
   await shot('lane',[-5,-7,1.7],'cut-low');
   await shot('field',[2,-8,2],'cut-night');
  }
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify(report));
  assert.deepEqual(report.errors,[]);
  assert(report.fields.south.firstLaneSpread<16,'stipple on the first lane');
  for(const [label,f] of Object.entries(report.fields)){
   for(const key of ['lane','turn','field','goal']){
    const q=f.start[key],isTrack=key==='lane'||key==='turn';
    assert.equal(q.tag,isTrack?43:44,label+' '+key+' must hit the playing surface');
    assert(Math.abs(q.z-q.hit)<.009,label+' '+key+' paint must not raise the ground');
    if(key!=='goal')assert(f.pixels[key]>=20,label+' '+key+' painted stripe missing');
   }
   for(const key of ['lane','field']){
    assert(f.after[key].pit&&f.after[key].depth>.45,label+' '+key+' did not carve the ground');
    assert(f.cut[key]<4,label+' '+key+' paint remained over the cut');
   }
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
