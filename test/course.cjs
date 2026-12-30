'use strict';
const {chromium}=require('playwright'),enterGame=require('./enter-game.js');
const path=require('node:path'),assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(process.env.TEST_HTML||path.join(__dirname,'../又见沈工大.html')).href;
(async()=>{
 const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,args:['--mute-audio']});
 try{
  const p=await browser.newPage({offline:true,viewport:{width:1024,height:600}});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url);await enterGame(p);
  const result=await p.evaluate(()=>{
   renderer.setAnimationLoop(null);
   // Reachable half-metre cells at normal ground level. Keep the flood
   // inside the playing field so it cannot take the distant city bridges.
   const reachable=new Uint8Array(flags.length),queue=new Int32Array(flags.length);
   let head=0,end=1;queue[0]=ix(player.x,player.y);reachable[queue[0]]=1;
   while(head<end){
    const at=queue[head++],x=at%2400,y=(at/2400)|0;
    if(x<160||x>2200||y<165||y>2320)continue;
    for(const offset of [1,-1,2400,-2400]){
     const j=at+offset;
     if(reachable[j]||abs(heights[j]-heights[at])>70||flags[j]===1||flags[j]===2)continue;
     reachable[j]=1;queue[end++]=j
    }
   }
   const rng=seed=>()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
   const bank=p=>-p.y+.0375*(p.x-80)>775;
   const orders=new Set(),places=new Set();
   const byStart={};
   let low=1,high=0,mismatch=0;
   for(const [x,y] of [[655,-454],[501,-1126],[257,-172]]){
    for(const goal of [1600,2000])for(let seed=1;seed<=100;seed++){
     const random=seed*101+x+goal,route=runCourse.generate(x,y,goal,rng(random));
     if(seed===1&&JSON.stringify(route)!==JSON.stringify(runCourse.generate(x,y,goal,rng(random))))throw Error('Not deterministic');
     const names=route.map(p=>p.name);
     if(route.length!==5||new Set(names).size!==5)throw Error('Repeated checkpoint');
     orders.add(names.join('/'));
     let last={x,y},crossings=0,d=0,detour=0;
     for(const p of route){
      if(!reachable[ix(p.x,p.y)]||!walkable(p.x,p.y,height(p.x,p.y))||armor.blocks(p.x,p.y,1)){
       throw Error('Unreachable '+JSON.stringify(p))
      }
      const leg=hypot(p.x-last.x,p.y-last.y);
      if(bank(last)!==bank(p)){
       crossings++;
       let via=Infinity;
       for(let b=1;b<=4;b++){
        const mid=spanPoint(b,.5);
        via=min(via,hypot(mid.x-last.x,mid.y-last.y)+hypot(p.x-mid.x,p.y-mid.y))
       }
       detour=via-leg
      }
      places.add(p.name);d+=leg;last=p
     }
     if(crossings>1)throw Error('Repeated river crossing');
     low=min(low,d/goal);high=max(high,d/goal);
     const bucket=byStart[x+'/'+goal]??={short:0,long:0};
     // A long course must still exceed the mileage even after cutting all
     // five corners at the 6 m radius. Short courses leave room for detours.
     if(d>=.70*goal&&d+detour<=.81*goal)bucket.short++;
     else if(d>=1.04*goal&&d+detour<=1.11*goal)bucket.long++;
     else mismatch++
    }
   }
   // Simulate four unavailable river crossings and verify both banks.
   for(let i=1;i<=4;i++)deckCuts.set(i,[]);
   for(const [x,y] of [[655,-454],[501,-1126]]){
    for(const goal of [1600,2000])for(let seed=1;seed<=20;seed++){
     const route=runCourse.generate(x,y,goal,rng(seed*555));
     if(route.length!==5||route.some(p=>bank(p)!==bank({x,y})))throw Error('Broken bridge required')
    }
   }
   deckCuts.clear();
   return {orders:orders.size,places:Array.from(places),low,high,mismatch,byStart}
  });
  console.log(result);
  assert(result.orders>590&&result.places.length>=38&&result.mismatch<=3);
  for(const {short,long} of Object.values(result.byStart))assert(short>=40&&long>=25);
  for(const name of ['东门','南门','北门','南区跑道','北区跑道'])assert(result.places.includes(name));
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
