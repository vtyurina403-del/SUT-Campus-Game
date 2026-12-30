'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const script=fs.readFileSync(path.join(__dirname,'../src/run-motion.js'),'utf8');
function device(android=false){
 const window=new EventTarget(),document=new EventTarget(),commands=[];
 const location={get href(){return android?'file:///android_asset/game.html':'https://example.test/game.html'},
  set href(value){commands.push(value)}};
 const context={document,window,location,paused:false};
 const ride=vm.runInNewContext(script+'\nrideMotion',context);
 function sample(timeStamp,x,z=0,gravity=false,y=0){
  const e=new Event('devicemotion');
  Object.defineProperty(e,'timeStamp',{value:timeStamp});
  e[gravity?'accelerationIncludingGravity':'acceleration']={x,y,z};
  window.dispatchEvent(e)
 }
 function hide(hidden){document.hidden=hidden;document.dispatchEvent(new Event('visibilitychange'))}
 function pause(on){context.paused=on;ride.pause(on)}
 return {window,ride,commands,sample,pause,hide}
}
// Replay the same raw accelerometer traces through both detectors. The Java
// check is optional on web-only machines without the Android build JDK.
function traceTests(){
 const traces=[];
 for(const dt of [16,20,40,66]){
  const short=[[0,0,0,9.8],[dt,2.6,0,9.8],[dt*2,1,0,9.8],[dt*4,-2,0,9.8]];
  traces.push([short,[dt*4]]);
  traces.push([short.map(([ms,x,y,z])=>[ms,z,x,y]),[dt*4]]);
  traces.push([Array.from({length:50},(_,i)=>[i*dt,1.4*Math.sin(i),.8*Math.cos(i),9.8]),[]]);
 }
 traces.push([[[0,0,0,9.8],[40,5,0,9.8],[60,-5,0,9.8],[80,0,0,9.8]],[]]); // contact bounce
 traces.push([[[0,0,0,9.8],[75,16,0,9.8],[150,0,0,9.8],[240,0,0,9.8]],[]]); // no reversal
 traces.push([[[0,0,0,9.8],[40,4,0,9.8],[480,-4,0,9.8]],[]]); // sampling gap
 traces.push([[[0,0,0,9.8],[40,3,0,9.8],[120,-3,0,9.8],[200,3,0,9.8],[300,-3,0,9.8],
  [600,0,0,9.8],[860,0,0,9.8],[920,3,0,9.8],[985,-3,0,9.8]],[120,985]]);
 const jdk=process.env.JAVA_HOME;
 const shell=jdk&&path.join(jdk,'bin',process.platform==='win32'?'jshell.exe':'jshell');
 const commands=[];
 for(const [data,expected] of traces){
  const {ride,sample}=device();
  let current;
  const hits=[];
  ride.start(()=>hits.push(current));
  commands.push('s.reset();');
  for(const [ms,x,y,z] of data){
   current=ms;
   sample(ms,x,z,true,y);
   commands.push('if(s.sample('+ms+','+[x,y,z].map(n=>n+'f').join(',')+')) out.append(" '+ms+'");')
  }
  assert.deepEqual(hits,expected,'web gesture at '+JSON.stringify(data.slice(0,4)));
  commands.push('out.append("|");')
 }
 if(shell&&fs.existsSync(shell)){
  const activity=fs.readFileSync(path.join(__dirname,'../android/GameActivity.java'),'utf8');
  const detector=activity.match(/static final class RideShake \{[\s\S]*?\n    \}/)[0];
  const input='class Replay {\n'+detector+'\nstatic String run(){ RideShake s=new RideShake(); StringBuilder out=new StringBuilder();\n'+commands.join('\n')+'\nreturn out.toString();}}\nSystem.out.print(Replay.run());\n';
  const result=require('node:child_process').spawnSync(shell,['-s','-'],{input,encoding:'utf8',timeout:30000});
  assert.equal(result.status,0,result.error?.message||result.stderr);
  assert.equal(result.stdout.trim(),traces.map(([,hits])=>hits.map(ms=>' '+ms).join('')+'|').join('').trim());
  console.log(traces.length+' gesture traces matched packaged Java detector')
 }
}
async function test(){
 traceTests();
 const {ride,sample,pause,hide}=device();
 let steps=0;
 const shake=()=>steps++;
 pause(true);ride.start(shake);assert.equal(ride.active,false);
 pause(false);ride.start(shake);assert(ride.active);
 sample(0,NaN);sample(40,0,1);sample(90,0,-1);sample(120,5);sample(160,6);
 assert.equal(steps,0);
 sample(260,-5);sample(330,6);sample(400,-6);
 assert.equal(steps,1);
 sample(1300,6);pause(true);assert(!ride.active);sample(1360,-6);
 pause(false);sample(1440,-6);assert.equal(steps,1);
 hide(true);assert(!ride.active);hide(false);assert(ride.active);
 for(let i=0;i<=20;i++)sample(2000+i*40,i*.2,9.8-i*.1,true);
 assert.equal(steps,1);
 sample(2850,-3,7.8,true);sample(2950,10,7.8,true);assert.equal(steps,2);
 ride.stop();sample(4000,6);sample(4100,-6);assert.equal(steps,2);

 const web=device();
 let requests=0,allow;
 web.window.DeviceMotionEvent={requestPermission(){requests++;return new Promise(done=>{allow=done})}};
 web.ride.start(shake);web.ride.start(shake);assert.equal(requests,1);
 web.ride.stop();allow('granted');await Promise.resolve();assert(!web.ride.active);
 web.ride.start(shake);assert(web.ride.active);web.ride.stop();
 const blocked=device();
 blocked.window.DeviceMotionEvent={requestPermission(){requests++;return Promise.resolve('denied')}};
 blocked.ride.start(shake);await Promise.resolve();assert(!blocked.ride.active);
 blocked.ride.stop();blocked.ride.start(shake);assert.equal(requests,2);blocked.ride.stop();

 const apk=device(true);
 apk.ride.start(shake);apk.ride.start(shake);apk.sample(200,6);apk.sample(300,-6);
 assert.equal(steps,2);
 apk.window.dispatchEvent(new Event('sutrideshake'));assert.equal(steps,3);
 apk.pause(true);apk.window.dispatchEvent(new Event('sutrideshake'));assert.equal(steps,3);
 apk.pause(false);apk.ride.stop();apk.ride.stop();
 assert.deepEqual(apk.commands,['on','off','on','off'].map(x=>'sutgame://motion/'+x));
 console.log('Ride gesture, noise, cooldown, pause, permission and packaged navigation passed')
}
test().catch(error=>{console.error(error);process.exitCode=1});
