'use strict';
// Make the two short effects once, before play.js preloads its normal voice pool.
// No separate audio context, timers, or work on the first hit.
(()=>{
 const rate=24000,fall=new Float32Array(rate*1.05),crash=new Float32Array(rate*1.45);
 let seed=47203;
 function rand(){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  return seed/4294967296
 }
 // Damped resonator, with the initial kick softened to avoid a digital click.
 function ring(out,start,hz,amp,decay){
  const angle=2*Math.PI*hz/rate,r=Math.exp(-1/(rate*decay));
  const a=2*r*Math.cos(angle),b=r*r,i=Math.round(start*rate);
  const end=Math.min(out.length,i+Math.ceil(rate*decay*6));
  let p=0,q=-amp*Math.sin(angle);
  for(let k=i;k<end;k++){
   const x=a*p-b*q;q=p;p=x;
   out[k]+=x*Math.min(1,(k-i)/28)
  }
 }
 // Latch, loose pedal and an accelerating wash of air around the lid.
 ring(fall,0,285,.43,.037);ring(fall,.008,1675,.18,.044);
 ring(fall,.063,174,.32,.05);ring(fall,.071,932,.13,.073);
 let phase=0,wind=0;
 for(let i=0;i<fall.length;i++){
  const u=i/fall.length;
  phase+=2*Math.PI*(824-603*u*u+19*Math.sin(27*u))/rate;
  wind+=.18*(rand()*2-1-wind);
  const w=Math.min(1,u*5,(1-u)*11)*(.36+.64*u);
  fall[i]+=w*(.42*wind+.115*Math.sin(phase)+.028*Math.sin(phase*2.054))
 }
 // Cracked case and soundboard thud, followed by a simultaneous tangle
 // of detuned string pairs. Higher partials die away before the bass.
 ring(crash,0,68,1.52,.115);ring(crash,.004,119,1.02,.076);
 ring(crash,.011,244,.82,.047);ring(crash,.041,88,.54,.092);
 for(let i=0;i<18;i++){
  const f=(i<8?89+rand()*66:194+rand()*253),t=.004+rand()*.031;
  const amp=.11+.12*rand(),tail=.27+.19*rand();
  ring(crash,t,f,amp,tail);
  ring(crash,t,f*(1.001+.009*rand()),amp*.75,tail*.78);
  for(let n=2;n<=9;n++)ring(crash,t,f*n*(1+.0009*n*n),amp/Math.sqrt(n),tail/(1+n*.42))
 }
 // Loose keys hit, bounce and settle in irregular little groups.
 for(let k=0;k<28;k++){
  const t=k===0?0:.055+.93*Math.pow(rand(),1.65);
  const v=k===0?1.4:(1-t)*(.14+.23*rand()),f=420+rand()*920;
  ring(crash,t,f,v,.009);ring(crash,t,f*2.67,v*.55,.008);
  ring(crash,t+.056+rand()*.084,f,v*.41,.009);
  const start=Math.round(t*rate),len=k?532:2140;
  for(let j=0;j<len;j++)crash[start+j]+=(2*rand()-1)*v*1.1*(1-j/len)**3
 }
 function wave(samples,volume){
  const bytes=new Uint8Array(44+samples.length*2),data=new DataView(bytes.buffer);
  const text=(offset,s)=>{for(let i=0;i<s.length;i++)bytes[offset+i]=s.charCodeAt(i)};
  text(0,'RIFF');data.setUint32(4,bytes.length-8,true);text(8,'WAVEfmt ');
  data.setUint32(16,16,true);data.setUint16(20,1,true);data.setUint16(22,1,true);
  data.setUint32(24,rate,true);data.setUint32(28,2*rate,true);
  data.setUint16(32,2,true);data.setUint16(34,16,true);
  text(36,'data');data.setUint32(40,samples.length*2,true);
  for(let i=0;i<samples.length;i++){
   const x=samples[i]*volume*Math.min(1,(samples.length-1-i)/1200);
   data.setInt16(44+i*2,Math.round(32767*x/(1+Math.abs(x))),true)
  }
  let raw='';
  for(let i=0;i<bytes.length;i+=4096)raw+=String.fromCharCode(...bytes.subarray(i,i+4096));
  return 'data:audio/wav;base64,'+btoa(raw)
 }
 audioFiles.pianoFall=wave(fall,1.27);
 audioFiles.pianoCrash=wave(crash,.41)
})();
