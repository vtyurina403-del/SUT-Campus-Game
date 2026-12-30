'use strict';
const enterGame=require('./enter-game.js');
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const file=pathToFileURL(process.env.BURST_HTML||path.join(__dirname,'../爆米猫·校园大爆破.html')).href;
const out=path.join(__dirname,'../checks/props');
const data={errors:[],viewport:{width:1152,height:648}};
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--mute-audio']});
 try{
  const page=await browser.newPage({offline:true,viewport:data.viewport});
  page.on('pageerror',e=>{data.errors.push(e.message.slice(0,450));console.log(e)});
  page.on('console',m=>{if(m.type()==='error'){data.errors.push(m.text().slice(0,450));console.log(m.text().slice(0,300))}});
  await page.goto(file);await enterGame(page,60000);
  await page.evaluate(()=>{
   renderer.setAnimationLoop(null);
   const step=t=>{
    while(t>1e-5){const dt=Math.min(1/30,t);now+=dt;elapsed.value=now;t-=dt;updateDamage(dt)}
   };
   const stone=new V(647.49,-442.35,1.88),front=new V(bx,by,0);
   const panels=new Set();
   for(const m of worldMeshes)for(const n of m.geometry.attributes.lot.array)if(n>=60007&&n<61000)panels.add(n);
   function sample(p){
    const o=p.clone().addScaledVector(front,9),h=pick(o,front.clone().negate(),12);
    return {lot:h?.object.geometry?.attributes.lot?.getX(h.face?.a),name:h?.object.name,
     point:h?.point,solid:solidAt(p.x,p.y),walk:walkable(p.x,p.y,height(p.x,p.y))}
   }
   function aim(p,weapon){
    const s=sample(p);
    if(s.point){blast(s.point,weapon,front);step(2)}
    return sample(p)
   }
   function overhead(at,offset){
    camera.position.copy(at).add(offset);camera.lookAt(at);
    camera.fov=47;camera.updateProjectionMatrix();sky.position.copy(camera.position);
    trackSun(at);cull(at,false);debris.view(at,false);renderer.render(scene,camera);
    return canvas.toDataURL('image/jpeg',.94).split(',')[1]
   }
   window.verifyProps={step,sample,aim,overhead,front,stone,panels};
  });
  const snap=async(name,target='stone')=>{
   const image=await page.evaluate(target=>{
    const {stone,overhead,front,rail}=verifyProps;
    if(target==='stone')return overhead(stone,front.clone().multiplyScalar(9).add(new V(0,-3,2.2)));
    return overhead(rail,new V(10,3,2.7))
   },target);
   fs.writeFileSync(path.join(out,name+'.jpg'),Buffer.from(image,'base64'))
  };
  data.start=await page.evaluate(()=>{
   const {panels,stone,sample}=verifyProps;
   return {num:panels.size,sample:sample(stone)}
  });
  assert.equal(data.start.num,705);
  assert(data.start.sample.lot===60006&&data.start.sample.solid&&!data.start.sample.walk);
  await snap('1-initial');
  data.hit=await page.evaluate(()=>{
   const {aim,stone}=verifyProps;
   const hit=aim(stone,'rpg');
   return {hit,objects:scene.children.filter(c=>c.userData.fracture).length,rigid:rigid.stats()}
  });
  assert(data.hit.hit.name.includes('断石')&&data.hit.hit.solid&&!data.hit.hit.walk);
  assert(data.hit.objects>24&&data.hit.hit.point.x<data.start.sample.point.x-.05);
  await snap('2-struck');
  data.series={};
  for(const name of ['ifv','rpg','tank']){
   data.series[name]=await page.evaluate(type=>{
    const {stone,step,sample,front}=verifyProps;
    clearPlay();
    // Always pick the next visible surface. A shot through an existing
    // opening counts as a miss, never as damage to the rock.
    const scan=[];
    for(const z of [1.88,1.05,2.7,.59,3.4])for(const d of [0,-1,1,-2,2,-3,3]){
     const p=stone.clone().addScaledVector(new V(-by,bx,0),d);
     p.z=z;scan.push(p)
    }
    const hits=[];
    while(hits.length<15){
     let hit;
     for(const p of scan){
      const s=sample(p);
      if(s.lot===60006||s.name?.includes('断石')){hit=s;break}
     }
     if(!hit)break;
     blast(hit.point,type,front);step(.35);
     hits.push(hit.point)
    }
    step(9);
    const top=pick(new V(stone.x,stone.y,5),new V(0,0,-1),8);
    let supported=false;
    for(let x=645;x<650;x+=.3)for(let y=-446;y< -438;y+=.3)if(props.supported(x,y))supported=true;
    return {n:hits.length,z:top?.point.z,supported,sample:sample(stone),rigid:rigid.stats()}
   },name);
   const result=data.series[name];
   const [lo,hi]={ifv:[6,9],rpg:[4,6],tank:[3,4]}[name];
   console.log(name,result.n,'direct hits,',result.rigid.settled,'settled pieces');
   assert(result.n>=lo&&result.n<=hi,'unexpected durability for '+name);
   assert(!result.supported&&!result.sample.solid&&result.sample.walk,'residual footing after '+name);
   assert(result.rigid.settled>=data.hit.objects,'granite did not persist for '+name)
  }
  await snap('3-rubble');
  data.fence=await page.evaluate(()=>{
   clearPlay();
   const {stone,front,sample,step}=verifyProps;
   const reset=sample(stone);
   front.set(1,0,0);
   const rail=verifyProps.rail=new V(89.981,-917.27,-.91);
   step(.3);
   const before=sample(rail);
   blast(rail,'rpg',front);step(3.9);
   return {before,after:sample(rail),reset,fall:scene.children.filter(c=>c.userData.fracture).length,rigid:rigid.stats()}
  });
  assert.deepEqual(data.fence.reset,data.start.sample);
  assert(data.fence.before.lot>=60007&&data.fence.before.solid&&!data.fence.before.walk);
  assert(!data.fence.after.solid&&data.fence.after.walk&&data.fence.fall>0);
  await snap('4-fence','rail');
  data.remaining=await page.evaluate(()=>{
   const {sample,rail,step,front}=verifyProps;
   const p=rail.clone().add(new V(0,-3.6,0)),post=rail.clone().add(new V(0,3.45,0));
   const before=sample(p),beforePost=sample(post);
   blast(p,'rpg',front);step(2);
   const after=sample(p),stillThere=sample(post);
   blast(post,'rpg',front);step(4);return {before,after,beforePost,stillThere,afterPost:sample(post)}
  });
  await snap('5-post','rail');
  assert(data.remaining.before.solid&&data.remaining.before.name.includes('栏杆')&&!data.remaining.after.solid);
  assert(data.remaining.beforePost.solid&&data.remaining.stillThere.solid&&!data.remaining.afterPost.solid);
  data.reset=await page.evaluate(()=>{
   const {sample,rail,step}=verifyProps;clearPlay();step(.3);return sample(rail)
  });
  fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(data,null,1));
  assert.deepEqual(data.reset,data.fence.before);
  assert.deepEqual(data.errors,[]);console.log('Granite and fence OK')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
