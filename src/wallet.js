'use strict';
// Local progression spans campus resets. Save the shuffle with the balance
// so leaving after the first three drops won't lose the fourth instrument.
const wallet=(()=>{
 const key='sut.wallet.v1',initial=30000,cost=6000,reward=2000,atomCost=24000;
 const ids=GrandPiano.models.map(m=>m.id);
 let balance=initial,bag=[],last=null,stored=true,onChange,atom=false,piano=false;
 let claims=new Set(),pending=0,developer=false;
 // Session-only sandbox. On exit the page reloads the untouched real save,
 // discarding the temporary shuffle, claims and any outstanding effects.
 function enableDeveloper(){
  developer=true;onChange?.(0)
 }
 function refresh(){
  // A failed write leaves the newest balance in this window only.
  if(developer||!stored)return;
  let data;
  try{data=JSON.parse(localStorage.getItem(key))}catch{return}
  if(data?.version!==1||!Number.isSafeInteger(data.balance)||data.balance<0)return;
  const previous=balance,unlocked=atom,hadPiano=piano;
  piano=data.piano===true;
  atom=data.atom===true;
  claims=new Set(Array.isArray(data.claims)?data.claims.filter(s=>typeof s==='string'&&/^(badge|stage)\d+$/.test(s)):[]);
  balance=data.balance;last=ids.includes(data.last)?data.last:null;
  bag=Array.isArray(data.bag)&&data.bag.length<ids.length&&
   data.bag.every(id=>ids.includes(id)&&id!==last)&&new Set(data.bag).size===data.bag.length?data.bag:[];
  if(previous!==balance||unlocked!==atom||hadPiano!==piano)onChange?.(0)
 }
 refresh();
 addEventListener('storage',e=>{if(e.key===key)refresh()});
 function commit(delta,model,source){
  if(developer)return;
  balance+=delta;
  try{
   localStorage.setItem(key,JSON.stringify({version:1,balance,bag,last,atom,piano,claims:[...claims]}));
   stored=true
  }catch{stored=false}
  if(!onChange&&delta>0)pending+=delta;
  onChange?.(delta,model,source)
 }
 function buyPiano(spawn){
  // The other window may have saved before its storage event reaches us.
  refresh();
  if(!developer&&(!piano||balance<cost))return false;
  const pool=bag.length?bag:ids.slice();
  // A new round begins with a uniform choice excluding the previous piano.
  const choices=pool.length>1?pool.filter(id=>id!==last):pool;
  const id=choices[Math.floor(Math.random()*choices.length)];
  const model=GrandPiano.models.find(m=>m.id===id);
  const shot=spawn(model);
  if(!shot)return false;
  last=id;
  bag=pool.filter(id=>id!==last);
  commit(-cost,model);
  return shot
 }
 function earn(amount,source,claim,repeat=false){
  refresh();
  if(!Number.isSafeInteger(amount)||amount<=0||!Number.isSafeInteger(balance+amount))return 0;
  if(claim){
   if(!repeat&&claims.has(claim))return 0;
   claims.add(claim)
  }
  commit(amount,null,source);
  return amount
 }
 function unlockAtom(){
  refresh();
  if(developer||atom)return true;
  if(balance<atomCost)return false;
  atom=true;commit(-atomCost,null,'永久解锁');
  return true
 }
 function collapse(site){
  refresh();
  const unlock=!developer&&site?.campus&&site.name==='图书馆'&&!piano;
  if(unlock)piano=true;
  const paid=Number.isSafeInteger(balance+reward)?reward:0;
  // Persist the unlock together with the collapse reward.
  commit(paid,null,'建筑倒塌');
  if(unlock)quest.pianoUnlocked();
  return paid
 }
 function listen(fn){onChange=fn;fn(pending,null,'进度补领');pending=0}
 return {initial,cost,reward,atomCost,enableDeveloper,get developer(){return developer},
  get balance(){return developer?Infinity:balance},get stored(){return stored},
  get atom(){return developer||atom},get piano(){return developer||piano},unlockAtom,refresh,earn,buyPiano,collapse,listen}
})();
