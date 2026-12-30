'use strict';
const enterGame=require('./enter-game.js');
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert/strict');
const {spawn}=require('child_process'),os=require('os');
const base=path.resolve(__dirname,'..'),out=path.join(base,'checks','journal');
fs.mkdirSync(out,{recursive:true});
const errors=[];
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--mute-audio']});
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'sut-wall-'));
 let host;
 async function open(link){
  const p=await b.newPage({viewport:{width:1366,height:768}});
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('404'))errors.push(m.text().slice(-250))});
  await p.goto(link);
  await enterGame(p,45000);
  await p.evaluate(()=>{
   renderer.setAnimationLoop(null);
   window.step=t=>{while(t>1e-6){let dt=Math.min(t,1/30);now+=dt;elapsed.value=now;drive(dt);tickActions(dt);t-=dt}
    toastUntil=0;renderGame(0);paintUI()};
  });
  return p
 }
 try{
  const game=path.join(base,fs.existsSync(path.join(base,'又见沈工大.html'))?'又见沈工大.html':'爆米猫·校园大爆破.html');
  const file=require('url').pathToFileURL(game).href;
  const p=await open(file);
  const snap=async n=>{await p.waitForTimeout(220);await p.screenshot({path:path.join(out,n+'.jpg'),quality:92})};
  const key=k=>p.keyboard.press(k);
  await p.evaluate(()=>{warp(646.69,-416.46);yaw=-114.1*PI/180;pitch=-.18;step(.2)});
  await snap('crossing');
  await p.evaluate(()=>{warp(640.54,-419.36);yaw=-115.25*PI/180;pitch=-.065;step(.1)});
  await snap('clear-path');
  assert(await p.evaluate(()=>!signs.blocks(signs.wallPoint.x,signs.wallPoint.y)&&!signs.nearWall(player)));
  await key('f');assert(!await p.isVisible('#wallPane'));
  await key('Tab');await p.click('#wallTab');await p.waitForSelector('#wallPane',{timeout:2500});
  assert(!await p.isVisible('#sharedNotes'));
  await p.fill('#words','下了晚课，沿着翔源湖多走了一圈。');await p.fill('#byline','内测记录');
  await p.click('#sendNote');await p.waitForSelector('.post');
  await p.fill('#words','给明天的自己');await p.focus('#words');await p.keyboard.type(' M J R 4');
  assert(await p.isVisible('#wallPane'));
  await p.fill('#unseal',await p.evaluate(()=>document.querySelector('#unseal').max));
  await p.click('#sendNote');await p.waitForSelector('.post.sealed');
  assert(!(await p.textContent('#entries')).includes('明天的自己'));
  await snap('capsules');
  await p.click('#resume');
  await p.evaluate(()=>step(.15));
  await key('Tab');await p.click('#wallTab');
  assert.equal(await p.locator('.post').count(),2);
  await p.click('#reset');
  if(await p.isVisible('#confirmAction'))await p.click('#confirmAction');
  await p.evaluate(()=>step(.01));assert(!await p.evaluate(()=>signs.nearWall(player)));
  await key('Tab');
  await p.click('#wallTab');assert.equal(await p.locator('.post').count(),2);
  assert(await p.evaluate(()=>[...document.querySelectorAll('#memoryPhoto img')].every(i=>i.naturalWidth>0)));
  await p.click('#nextPhoto');assert.equal(await p.textContent('#placeName'),'教学楼 · 钟楼');
  await snap('clock');await p.click('#prevPhoto');
  await p.click('#memoryPhoto');await p.click('#prevPhoto');
  assert.equal(await p.textContent('#placeName'),'翔源湖 · 图书馆');
  for(const tab of ['crew','honor','story','author','wall']){
   await p.click('#'+tab+'Tab');await snap(tab);
   const v=await p.evaluate(()=>{const a=document.querySelector('#menu article');return [a.scrollWidth-a.clientWidth,a.scrollHeight-a.clientHeight]});
   console.log(tab,v);assert(v[0]<=1);
  }
  await p.click('#authorTab');await p.evaluate(()=>document.querySelector('#menu article').scrollTop=10000);await snap('credits');
  await p.click('#copyMail');
  await p.waitForFunction(()=>document.getElementById('copyMail').textContent==='已复制',null,{timeout:3000});
  await p.setViewportSize({width:960,height:540});await p.click('#crewTab');await snap('small');
  await p.close();
  const srv=`import server, pathlib, sys
with server.Server(port=0,db=pathlib.Path(sys.argv[1])) as s:
 print(s.server_address[1],flush=True)
 s.serve_forever()`;
  host=spawn('python',['-B','-X','utf8','-c',srv,path.join(tmp,'wall.db')],{cwd:path.join(base,'wall'),windowsHide:true,stdio:['ignore','pipe','inherit']});
  const port=await new Promise((res,rej)=>{host.stdout.once('data',d=>res(Number(d)));host.on('exit',()=>rej(Error('Server stopped')))});
  const url='http://127.0.0.1:'+port+'/';
  for(let j=0;j<2;j++){
   const c=await open(url);await c.keyboard.press('Tab');await c.click('#wallTab');
   assert.equal(await c.locator('.post').count(),0);
   await c.click('#sharedNotes');
   if(!j){
    await c.fill('#words','同学你好。<i>原样显示</i>');await c.fill('#byline','内测 A');
    await c.click('#sendNote');await c.waitForSelector('.post',{timeout:4500});
    await c.fill('#words','尚未开启！');await c.fill('#unseal',await c.getAttribute('#unseal','max'));await c.click('#sendNote')
   }
   await c.waitForSelector('.sealed',{timeout:4500});
   assert.equal(await c.locator('.post').count(),2);
   assert.equal(await c.locator('.post i').count(),0);
   const msg=await c.textContent('#entries');
   assert(msg.includes('同学你好。<i>原样显示</i>')&&!msg.includes('尚未开启！'));
   console.log('Shared client '+j+' verified');await c.close()
  }
  assert.deepEqual(errors,[]);console.log('Journal checks passed')
 }finally{if(host){host.kill();if(host.exitCode===null)await new Promise(r=>host.once('exit',r))}
 await b.close();for(const n of fs.readdirSync(tmp))fs.unlinkSync(path.join(tmp,n));fs.rmdirSync(tmp)}
})().catch(e=>{console.error(e,errors);process.exitCode=1})
