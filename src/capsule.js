'use strict';
// A local wall lives outside the world reset lifecycle. Only the explicitly
// chosen shared wall writes to the host, never to a third-party service.
const capsule=(()=>{
 const key='sut.capsules.v1',hosted=['http:','https:'].includes(location.protocol);
 let publicWall=false,records=[],limit=6,request=0,older=true;
 const display=messages=>{
  const today=iso(new Date());
  signs.fillWall(messages.filter(m=>m.text&&(!m.open||m.open<=today)).slice(0,10))
 };
 const el=id=>document.getElementById(id);
 const local=()=>JSON.parse(localStorage.getItem(key)||'[]');
 const iso=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
 const feedback=s=>el('wallFeedback').textContent=s;
 const make=(tag,label,cl='')=>{
  const node=document.createElement(tag);node.className=cl;node.textContent=label;return node
 };
 function init(){
  try{display(local())}catch{}
  ui.wallPane.innerHTML=`
   <div class="postHead"><h3>写给工大，也写给未来的你</h3><p>一件还记得的小事，一句当年没说出口的话，都可以留在这里。</p></div>
   <div class="scopes"><button id="localNotes">本机留言</button><button id="sharedNotes" hidden>共享留言</button><button id="refreshNotes">刷新</button></div>
   <form id="postcard">
    <textarea rows="3" maxlength="180" aria-label="留言正文" id="words" placeholder="在沈工大，我还记得……" required></textarea>
    <small id="chars">0 / 180</small>
    <div class="address"><input id="byline" aria-label="署名" placeholder="署名（可匿名）" maxlength="16" />
    <label>开启日期 <input id="unseal" type="date" aria-label="开启日期" /></label>
    <button id="sendNote" type="submit">留下留言</button></div>
    <p id="wallPrivacy"></p>
   </form>
   <div id="wallFeedback" role="status"></div>
   <div id="entries"></div><button id="older" hidden>查看更多</button>`;
  el('sharedNotes').hidden=!hosted;
  el('localNotes').onclick=()=>switchWall(false);
  el('sharedNotes').onclick=()=>switchWall(true);
  el('refreshNotes').onclick=show;
  el('words').oninput=()=>el('chars').textContent=el('words').value.length+' / 180';
  el('unseal').onchange=label;
  el('postcard').onsubmit=send;
  el('older').onclick=async()=>{
   if(publicWall&&limit>=records.length&&older){
    const token=++request;
    try{
     const data=await api('?before='+encodeURIComponent(records.at(-1).id));
     if(token!==request)return;
     records=records.concat(data.messages);older=!!data.messages.length
    }catch{feedback('读取较早的留言失败，请刷新重试。');return}
   }
   limit+=6;paint()
  }
 }
 function label(){
  const future=el('unseal').value>iso(new Date());
  el('sendNote').textContent=future?'封存胶囊':publicWall?'发布留言':'保存留言'
 }
 function switchWall(shared){
  if(shared===publicWall)return;
  publicWall=shared;show()
 }
 function paint(){
  const container=el('entries'),today=iso(new Date());
  container.replaceChildren();display(records);
  for(const entry of records.slice(0,limit)){
   const sealed=entry.open>today||!entry.text;
   const card=make('section','','post'+(sealed?' sealed':'')),head=make('div','');
   head.append(make('b',entry.nick),make('time',iso(new Date(entry.created))));
   card.append(head,make('p',sealed?'这枚胶囊将在 '+entry.open+' 开启。':entry.text));
   if(entry.open&&!sealed)card.append(make('small','于 '+entry.open+' 开启'));
   if(!publicWall){
    const del=make('button','删除');
    del.onclick=()=>{
     if(del.dataset.confirm!=='1'){
      del.dataset.confirm='1';del.textContent='确认删除';
      setTimeout(()=>{del.dataset.confirm='';del.textContent='删除'},3000);return
     }
     try{
      records=local().filter(r=>r.id!==entry.id);
      localStorage.setItem(key,JSON.stringify(records));paint();feedback('已删除这条本机留言。')
     }catch{feedback('无法更改本机存储。')}
    };
    card.append(del)
   }
   container.append(card)
  }
  if(!records.length)container.append(make('p','还没有留言。第一张明信片，留给你。','empty'));
  el('older').hidden=!(records.length>limit||publicWall&&older&&records.length>0)
 }
 async function api(query,options){
  const res=await fetch('/api/wall'+query,{cache:'no-store',signal:AbortSignal.timeout(9000),...options});
  const data=await res.json();
  if(!res.ok)throw new Error(data.error||'留言服务暂时不可用');
  return data
 }
 async function show(){
  const token=++request;
  const now=new Date(),last=new Date(now);last.setFullYear(now.getFullYear()+20);
  el('unseal').min=iso(now);el('unseal').max=iso(last);label();
  el('localNotes').setAttribute('aria-pressed',!publicWall);
  el('sharedNotes').setAttribute('aria-pressed',publicWall);
  el('wallPrivacy').textContent=publicWall?
   '发布后，同一服务器的玩家可见。定时留言到期才展示正文。请勿填写联系方式等隐私信息。':
   '仅存本机，复原校园后保留。留空即刻上墙，选择未来日期可封存。本机胶囊未加密。';
  feedback(publicWall?'正在读取共享留言…':'');limit=6;older=true;
  el('entries').replaceChildren();el('older').hidden=true;
  try{
   const list=publicWall?(await api('')).messages:local();
   if(request!==token)return;
   records=list;paint();feedback('')
  }catch{if(request===token)feedback(publicWall?'暂时连不上留言服务器，可以先写到本机。':'无法读取本机留言，请检查存储权限。')}
 }
 async function send(e){
  e.preventDefault();
  const text=el('words').value.trim(),nick=el('byline').value.trim()||'匿名校友';
  if(!text){feedback('写点内容再投递吧。');return}
  const open=el('unseal').value>iso(new Date())?el('unseal').value:'';
  const record={nick,text,open},shared=publicWall;
  const fields=Array.from(el('postcard').elements).concat(el('sharedNotes'),el('localNotes'));
  fields.forEach(f=>f.disabled=true);
  try{
   if(shared)await api('',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(record)});
   else{
    record.created=Date.now();record.id=record.created+'-'+Math.random().toString(36).slice(2);
    const items=local();items.unshift(record);localStorage.setItem(key,JSON.stringify(items))
   }
   el('postcard').reset();el('words').oninput();await show();
   feedback(open?'已封存，'+open+' 再来看看。':shared?'已发布到共享留言墙。':'已留在本机留言墙。')
  }catch(error){feedback(shared?'投递失败。'+error.message:'本机未能保存。请检查存储空间或浏览器权限。')}
  finally{fields.forEach(f=>f.disabled=false)}
 }
 return {init,show}
})();