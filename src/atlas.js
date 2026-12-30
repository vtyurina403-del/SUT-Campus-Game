'use strict';
const campusMap=(()=>{
 const tour=()=>papers.active?papers:campusRun;
 const nextStop=()=>papers.active?papers.index:campusRun.count;
 const stopLabel=i=>papers.active?(i||'取'):i+1;
 const paths=[
  'M12 2 22 12 12 22 2 12Z M12 7v6m0 3v.3',
  'M2 9 12 3l10 6H2ZM5 12v6m5-6v6m4-6v6m5-6v6M2 21h20',
  'M3 6h18v12H3ZM12 6v12M3 10h3v4H3m18-4h-3v4h3M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  'M2 15Q12 3 22 15M2 10Q12-1 22 10M6 7v6m12-6v6M2 19q2-2 5 0t5 0 5 0 5 0',
  'M2 9q2-3 5 0t5 0 5 0 5 0M2 14q2-3 5 0t5 0 5 0 5 0M2 19q2-3 5 0t5 0 5 0 5 0',
  'M3 10c0-5 18-5 18 0s-18 5-18 0ZM3 10l2 8q7 4 14 0l2-8M12 6V2m0 0h5l-1 2h-4'
 ];
 const stops=[
  ['北门环岛',272,-212],['校部广场',674,-391],['北区操场',164,-374],
  ['湖畔栈桥',524,-501],['滨河步道',518,-711],['南区体育场',312,-1055]
 ];
 const ink='#14273c',paper='#fff7e5',gold='#ffcb31',green='#52ffe0',red='#ff6141';
 const pointers=new Map(),labels=[],view={x:595,y:-630};
 const buildings=[],bySite=new Map(),obstacles=[],controls=[];
 const labelFont='800 13px "Microsoft YaHei UI", sans-serif';
 let root,field,ctx,w,h,fit,scale,openBefore,priorFocus,places,choice,action,openMap=false,keyAim=false;
 const actor=()=>inAir()?jet:armor.active?.pos||player;
 const xy=p=>'X '+round(p.x)+'   Y '+round(p.y);
 const dist=p=>round(hypot(p.x-actor().x,p.y-actor().y));
 const screen=p=>({x:w/2+(p.x-view.x)*scale,y:h/2+(view.y-p.y)*scale});
 const world=(x,y)=>({x:view.x+(x-w/2)/scale,y:view.y-(y-h/2)/scale});
 // Use the footprint already baked into the level. The centroid alone can
 // sit in an open courtyard or on the next building in a curved row.
 function indexBuildings(){
  buildings.length=0;bySite.clear();
  for(const site of cores.sites.values()){
   if(!site.campus||!site.name)continue;
   const rects=[];
   let x=0,y=0,area=0;
   for(const t of site.units)if(t.rects)for(const r of t.rects){
    const w=r.w*.5,h=r.d*.5,u=r.x-.25,v=r.y+.25;
    x+=(u+w/2)*w*h;y+=(v-h/2)*w*h;area+=w*h;
    rects.push({x:u,y:v,w,h})
   }
   if(!area)continue;
   x/=area;y/=area;
   const d=t=>(t.x+t.w/2-x)**2+(t.y-t.h/2-y)**2;
   const a=rects.reduce((best,t)=>d(t)<d(best)?t:best);
   const name=site.name;
   const detail=/连廊|连桥|连楼|楼梯|转角|架空廊|过渡楼|后勤配楼/.test(name);
   const landmark=/图书馆|校部|体育馆|食堂|文科楼/.test(name);
   const level=detail?3:landmark?0:/宿舍|公寓/.test(name)?2:1;
   const s={name,x:a.x+a.w/2,y:a.y-a.h/2,site,rects,area,level};
   buildings.push(s);bySite.set(site,s)
  }
  buildings.sort((a,b)=>a.level-b.level||b.area-a.area)
 }
 function blocked(x,y,rx,ry){
  return obstacles.some(b=>abs(x-b.x)<rx+b.rx+4&&abs(y-b.y)<ry+b.ry+4)
 }
 // A label and its hit area always use the same measured bounds.
 function label(s,selected=false){
  const p=screen(s);
  if(p.x<0||p.y<0||p.x>w||p.y>h)return;
  const building=!!s.site;
  ctx.font=labelFont;
  const text=s.name,rows=[text];
  if(ctx.measureText(text).width>min(142,w*.53)){
   const bracket=text.indexOf('（');
   const k=bracket>=3&&abs(bracket-text.length/2)<=3?bracket:round(text.length/2);
   rows.splice(0,1,text.slice(0,k).trim(),text.slice(k).trim())
  }
  const rx=Math.ceil(max(...rows.map(v=>ctx.measureText(v).width))/2)+8,ry=rows.length===1?12:20;
  const a=rx+10,b=ry+10,me=screen(actor());
  const atPlayer=building&&abs(p.x-me.x)<27&&abs(p.y-me.y)<27;
  // Prefer the upper side for quick stops so waterfront names leave the
  // adjacent paths and water open for a free click in the full-map view.
  const offsets=selected?[[0,b],[a,-16],[-a,-16],[0,-47-ry]]:
   atPlayer?[[0,-ry-29],[0,ry+29],[a+18,0],[-a-18,0]]:
   building?[[0,0],[0,-b],[0,b],[a,0],[-a,0]]:[[0,-b],[a,-7],[-a,-7],[0,b]];
  for(const [dx,dy] of offsets){
   const x=round(p.x+dx),y=round(p.y+dy);
   if(x-rx<5||x+rx>w-5||y-ry<5||y+ry>h-5||blocked(x,y,rx,ry))continue;
   if(!selected&&(dx||dy)){
    if(!atPlayer&&blocked(p.x,p.y,3,3))return;
    line(p,{x,y},ink,[],3);line(p,{x,y},building?green:paper,[],1.5);
    dot(p.x,p.y,building?3.5:5,building?green:paper);
    obstacles.push({x:p.x,y:p.y,rx:4,ry:4});
    labels.push({x:p.x,y:p.y,rx:7,ry:7,s})
   }
   ctx.beginPath();ctx.roundRect(x-rx,y-ry,2*rx,2*ry,6);
   ctx.fillStyle=selected?green:building?'#fff8e8f5':ink;ctx.fill();
   ctx.lineWidth=1.6;ctx.strokeStyle=ink;ctx.stroke();
   ctx.fillStyle=building||selected?ink:paper;
   ctx.textAlign='center';ctx.textBaseline='middle';
   rows.forEach((v,i)=>ctx.fillText(v,x,y+1+(rows.length===2?i*16-8:0)));
   const item={x,y,rx,ry,s};obstacles.push(item);labels.push(item);return
  }
 }
 function path(x,y,shape,fill,outline=ink,width=2.4){
  ctx.save();ctx.translate(x,y);ctx.lineJoin='round';ctx.lineCap='round';
  const p=new Path2D(shape);
  if(outline){ctx.strokeStyle=outline;ctx.lineWidth=width;ctx.stroke(p)}
  if(fill){ctx.fillStyle=fill;ctx.fill(p)}
  ctx.restore()
 }
 function dot(x,y,r,fill,stroke=ink){
  ctx.beginPath();ctx.arc(x,y,r,0,PI*2);ctx.fillStyle=fill;ctx.fill();
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=2;ctx.stroke()}
 }
 function line(a,b,color,dash=[],width=2){
  ctx.beginPath();ctx.setLineDash(dash);ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();ctx.setLineDash([])
 }
 function draw(){
  // Keep the outer roads in frame. Leave a narrow margin for edge pins.
  const mx=min(795,max(0,(w/2-21)/scale)),my=min(830,max(0,(h/2-40)/scale));
  view.x=clamp(view.x,-200+mx,1390-mx);view.y=clamp(view.y,-1460+my,200-my);
  ctx.clearRect(0,0,w,h);labels.length=obstacles.length=0;
  const top=screen({x:-200,y:200}),me=screen(actor());
  ctx.drawImage(atlas,top.x,top.y,1590*scale,1660*scale);
  const unit=[5,10,20,50,100,200,500].find(v=>v*scale>49)||500;
  ui.atlasMeters.textContent=unit+' m';ui.atlasMeters.style.width=round(unit*scale)+'px';
  obstacles.push(...controls,{...me,rx:19,ry:19});
  if(innerHeight>455)obstacles.push({x:12+unit*scale/2,y:h-25,rx:unit*scale/2,ry:13});
  if(keyAim)obstacles.push({x:w/2,y:h/2,rx:10,ry:10});
  if(choice?.site){
   ctx.fillStyle='#40ffdb82';ctx.beginPath();
   for(const t of bySite.get(choice.site).rects){
    const p=screen(t);ctx.rect(p.x,p.y,t.w*scale,t.h*scale)
   }
   ctx.fill()
  }
  for(const mark of marks){
   const p=screen(mark),r=max(3,scale*mark.radius);
   if(p.x+r>0&&p.x-r<w&&p.y+r>0&&p.y-r<h)dot(p.x,p.y,r,'#ff50285c','#ff7348cc')
  }
  ctx.save();ctx.translate(w/2,h/2);drawDeckDamage(ctx,view.x,view.y,scale);ctx.restore();
  for(const c of charges){
   const p=screen(c.mesh.position);
   dot(p.x,p.y,5,green);obstacles.push({...p,rx:6,ry:6})
  }
  const go=choice&&screen(choice),offset=go&&hypot(go.x-me.x,go.y-me.y)<25?23:0;
  if(go){
   line(me,go,green,[7,6],2.6);
   obstacles.push({x:go.x,y:go.y-(offset+34)/2,rx:17,ry:(offset+44)/2})
  }
  // Fan out nearby icons, keeping their exact anchors connected by a leader.
  function badge(p,name,color,dx,dy,isGoal,number){
   const a=screen(p);
   if(a.x<0||a.x>w||a.y<0||a.y>h)return;
   let x=clamp(a.x,17,w-17),y=clamp(a.y,17,h-17);
   if(blocked(x,y,15,15)){
    for(const [u,v] of [[dx,dy],[dx,-dy],[-dx,dy],[-dx,-dy],[0,48],[0,-48],[52,0],[-52,0]]){
     const tx=clamp(a.x+u,17,w-17),ty=clamp(a.y+v,17,h-17);
     if(!blocked(tx,ty,15,15)){x=tx;y=ty;break}
    }
   }
   line(a,{x,y},ink,[],3);line(a,{x,y},color,[],1.4);
   if(number!==undefined){
    const current=number===nextStop(),done=number<nextStop();
    dot(x,y,current?14:11,current?gold:done?green:ink);
    ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=labelFont;
    ctx.fillStyle=current||done?ink:paper;ctx.fillText(done?'✓':stopLabel(number),x,y+1);ctx.restore();
   }else if(isGoal){
    path(x,y,'M0 -15L14 0 0 15 -14 0Z',red,paper,4);
    path(x,y,'M0 -6V1M0 6v.1',null,paper,3)
   }else{
    dot(x,y,12,color);
    const icon=name==='坦克'?'M-5 0h10a2.5 2.5 0 1 1 0 5H-5a2.5 2.5 0 1 1 0-5ZM-4 0v-5h7v5M3-3l5-2':
     'M-6 -1h12v5H-6ZM-4 -1l1-4h6l1 4M-4 4v2m8-2v2';
    path(x,y,icon,null,ink,1.9)
   }
   const item={x,y,rx:15,ry:15,s:places[number]||{x:p.x,y:p.y,name}};
   labels.push(item);obstacles.push(item)
  }
  if(tour().active){
   const chain=tour().route.map(screen);
   for(let i=1;i<chain.length;i++)line(chain[i-1],chain[i],i<=nextStop()?green:paper,[5,6],2);
   tour().route.forEach((p,i)=>badge(p,p.name,paper,29,-24,false,i))
  }
  if(quest.target)badge(quest.target,'主线目标',red,26,-27,true);
  for(const car of armor.list)if(car!==armor.active){
   const tank=car.kind==='tank';
   const rack=car.kind==='salvo';
   badge(car.pos,rack?'喀秋莎':tank?'坦克':'步战车',rack?'#ff815a':tank?'#ffae4d':green,rack?19:-25,tank?-22:19,false)
  }
  if(choice?.site)label(choice,true);
  for(const s of places)if(!s.goal&&s!==choice)label(s);
  // Reveal names progressively, with small connectors left for close views.
  if(scale>fit*1.1){
   const level=scale>=2.15?3:scale>=1.1?2:scale>=.69?1:0;
   for(const s of buildings)if(s.level<=level&&s.site!==choice?.site)label(s)
  }
  ctx.save();ctx.translate(me.x,me.y);ctx.rotate(inAir()?heading:yaw);
  const arrow='M0 -16 11 13 0 8 -11 13Z';
  path(0,0,arrow,gold,ink,7);path(0,0,arrow,gold,paper,2.6);ctx.restore();
  if(go){
   if(offset)line(go,{x:go.x,y:go.y-offset},green,[3,3]);
   dot(go.x,go.y,5,green);
   path(go.x,go.y-offset,'M0 0Q-14 -13 -14 -22A14 14 0 0 1 14 -22Q14 -13 0 0Z',green,ink,5);
   dot(go.x,go.y-offset-22,5,paper);
  }
  if(keyAim)path(w/2,h/2,'M-10 0h6m8 0h6M0 -10v6m0 8v6',null,paper,3)
 }
 function resize(fresh=false){
  if(!openMap)return;
  const ratio=min(2,devicePixelRatio||1);
  w=field.clientWidth;h=field.clientHeight;
  const zoom=fresh?1:scale/fit;
  fit=clamp(1.01*max(w/1590,h/1660),min(w/1160,h/1260),min(w/1080,h/1170));
  scale=clamp(zoom*fit,min(w/1590,h/1660),max(fit*13,5));
  field.width=round(w*ratio);field.height=round(h*ratio);
  ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.imageSmoothingQuality='high';
  const box=field.getBoundingClientRect();
  controls.length=0;
  for(const el of root.querySelectorAll('.atlas-north,.atlas-controls')){
   const r=el.getBoundingClientRect();
   controls.push({x:r.left-box.left+r.width/2,y:r.top-box.top+r.height/2,rx:r.width/2,ry:r.height/2})
  }
  if(fresh&&tour().active){
   const pts=[actor(),...tour().route],xs=pts.map(p=>p.x),ys=pts.map(p=>p.y);
   const dx=max(...xs)-min(...xs),dy=max(...ys)-min(...ys);
   scale=clamp(min((w-100)/max(1,dx),(h-54)/max(1,dy)),min(w/1590,h/1660),max(fit*13,5));
   view.x=(min(...xs)+max(...xs))*.5;view.y=(min(...ys)+max(...ys))*.5
  }else if(fresh){
   view.x=clamp(535,-200+w/(2*scale),max(595,1390-w/(2*scale)));
   if(w>1590*scale)view.x=595;
   view.y=-630;
   const p=screen(actor());
   if(p.x<12||p.x>w-12||p.y<12||p.y>h-12){view.x=actor().x;view.y=actor().y}
  }
  draw()
 }
 function zoomBy(f,x=w/2,y=h/2){
  const p=world(x,y);
  scale=clamp(scale*f,min(w/1590,h/1660),max(fit*13,5));
  view.x=p.x-(x-w/2)/scale;view.y=p.y+(y-h/2)/scale;
  draw()
 }
 function choose(p,move=false){
  if(p&&(p.x< -200||p.y>200||p.x>=1390||p.y<= -1460)){
   choose(null);ui.atlasInfo.textContent='请选择地图范围内的位置';return
  }
  choice=p;
  for(const [i,b] of [...ui.atlasStops.children].entries())b.setAttribute('aria-pressed',!!p&&p===places[i]);
  ui.atlasPlace.textContent=p?p.name||'自选地点':'选择传送地点';
  ui.atlasInfo.textContent=p?xy(p)+'   ·   '+dist(p)+' m':'放大查看楼名，点选地点';
  if(papers.active){
   ui.atlasPlace.textContent=p?.name||'校报 · 已投递 '+papers.count+'/4';
   ui.atlasInfo.textContent=p?dist(p)+' m · 送报中不可传送':'先到校部取报，再按顺序投递'
  }else if(tour().active){
   ui.atlasPlace.textContent=p?p.name||'校园跑':'校园跑 · 已打卡 '+nextStop()+'/5';
   ui.atlasInfo.textContent=p?dist(p)+' m · 跑步中不可传送':'按 1 至 5 顺序打卡，虚线表示顺序'
  }
  ui.atlasGo.firstChild.nodeValue=papers.active?'返回送报':tour().active?'返回跑步':'确认传送';
  ui.atlasGo.disabled=!p&&!tour().active;
  if(p){
   if(move)scale=max(scale,fit*1.52);
   const c=screen(p);
   if(move||c.x<18||c.x>w-60||c.y<44||c.y>h-18){view.x=p.x;view.y=p.y}
  }
  draw()
 }
 function selectAt(x,y){
  const item=labels.find(b=>abs(x-b.x)<=b.rx+2&&abs(y-b.y)<=b.ry+2);
  if(item){choose(item.s);return}
  const p=world(x,y),lot=cores.lots.get(cellAt(p.x,p.y));
  // Keep the exact clicked point for warp's nearest-walkable-floor search.
  if(lot?.rects&&bySite.has(lot.site)&&lot.rects.some(r=>
   p.x>=r.x-.25&&p.x<r.x-.25+r.w*.5&&p.y<=r.y+.25&&p.y>r.y+.25-r.d*.5
  )){p.site=lot.site;p.name=lot.site.name}
  choose(p)
 }
 function open(){
  if(openMap||!root)return;
  priorFocus=document.activeElement;openBefore=paused;
  if(!paused)setPause(true);
  ui.menu.hidden=true;openMap=true;root.hidden=false;keyAim=false;
  ui.atlasXY.textContent=xy(actor());ui.atlasStops.replaceChildren();
  ui.atlasStops.classList.toggle('runList',tour().active);
  root.querySelector('.atlas-fast b').textContent=papers.active?'校报 · 投递路线':tour().active?'校园跑 · 打卡顺序':'快速选点';
  const options=tour().active?tour().route.map(({x,y,name},i)=>[(i<nextStop()?'✓':stopLabel(i))+' '+name,x,y]):stops;
  places=options.map(([name,x,y],i)=>{
   const goal=tour().active||i===0&&!!quest.target;
   if(goal&&!tour().active){name='主线目标';x=quest.target.x;y=quest.target.y}
   const p={name,x,y,goal},b=document.createElement('button');
   if(tour().active)b.dataset.checkpoint=i===nextStop()?'next':i<nextStop()?'done':'later';
   else if(goal)b.dataset.goal='';
   b.innerHTML='<svg viewBox="0 0 24 24"><path d="'+paths[!goal&&!i?1:i]+'"/></svg>'+name+'<small>'+dist(p)+' m</small>';
   if(tour().active)b.querySelector('svg').remove();
   b.onclick=()=>choose(p,true);ui.atlasStops.append(b);return p
  });
  choice=null;resize(true);choose(null);field.focus({preventScroll:true})
 }
 function close(travel=false){
  if(!openMap)return;
  pointers.clear();openMap=false;root.hidden=true;
  if(openBefore&&!travel){
   ui.menu.hidden=false;priorFocus?.focus({preventScroll:true})
  }else resume()
 }
 function confirm(){
  if(tour().active){close(true);return}
  if(!choice)return;
  if(warp(choice.x,choice.y))close(true);
  else ui.atlasInfo.textContent='此处无法传送，请换个位置'
 }
 function onKey(e){
  if(!openMap||e.altKey||e.metaKey||e.ctrlKey)return;
  e.stopImmediatePropagation();
  const k=e.code;
  if(k==='Escape'||k==='KeyM'){
   e.preventDefault();if(!e.repeat)close();return
  }
  if(k==='Tab'){
   e.preventDefault();
   const tabs=[...root.querySelectorAll('canvas,button:not(:disabled)')];
   tabs[(tabs.indexOf(document.activeElement)+(e.shiftKey?-1:1)+tabs.length)%tabs.length].focus();return
  }
  if(k==='Equal'||k==='NumpadAdd')zoomBy(1.45);
  if(k==='Minus'||k==='NumpadSubtract')zoomBy(1/1.45);
  if(document.activeElement!==field)return;
  if(k.startsWith('Arrow')){
   e.preventDefault();keyAim=true;
   const delta=(e.shiftKey?8:32)/scale;
   view.x+=delta*((k==='ArrowRight')-(k==='ArrowLeft'));
   view.y+=delta*((k==='ArrowUp')-(k==='ArrowDown'));draw()
  }else if(k==='Enter'||k==='Space'){
   e.preventDefault();if(!e.repeat){selectAt(w/2,h/2);ui.atlasGo.focus()}
  }
 }
 function local(e){
  const r=field.getBoundingClientRect();
  return {x:e.clientX-r.left,y:e.clientY-r.top}
 }
 function pinch(){
  const [a,b]=pointers.values();
  return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:max(2,hypot(a.x-b.x,a.y-b.y))}
 }
 function init(){
  root=ui.campusMap;field=ui.atlasField;ctx=field.getContext('2d');
  indexBuildings();
  ui.atlasExit.onclick=()=>close();ui.atlasGo.onclick=confirm;
  ui.atlasIn.onclick=()=>zoomBy(1.5);ui.atlasOut.onclick=()=>zoomBy(1/1.5);
  ui.atlasFit.onclick=()=>{view.x=595;view.y=-630;scale=min(w/1590,h/1660);draw()};
  ui.atlasLocate.onclick=()=>{view.x=actor().x;view.y=actor().y;scale=fit*3;draw()};
  ui.atlasZoomTip.textContent=coarse?'双指缩放':'滚轮缩放';
  field.oncontextmenu=e=>e.preventDefault();
  field.addEventListener('wheel',e=>{
   e.preventDefault();const p=local(e);
   zoomBy(exp(-clamp(e.deltaY*(e.deltaMode?20:1),-200,200)*.0028),p.x,p.y)
  },{passive:false});
  field.onpointerdown=e=>{
   if(e.button!==0||pointers.size>=2)return;
   keyAim=false;field.setPointerCapture(e.pointerId);
   if(!pointers.size)action=local(e);else action=null;
   pointers.set(e.pointerId,local(e))
  };
  field.onpointermove=e=>{
   const p=pointers.get(e.pointerId);
   if(!p)return;
   const next=local(e);
   if(action&&hypot(next.x-action.x,next.y-action.y)<5)return;
   action=null;
   const before=pointers.size===2?pinch():p;
   pointers.set(e.pointerId,next);
   const after=pointers.size===2?pinch():next;
   view.x-=(after.x-before.x)/scale;view.y+=(after.y-before.y)/scale;
   if(after.d)zoomBy(after.d/before.d,after.x,after.y);else draw()
  };
  field.onpointercancel=field.onlostpointercapture=field.onpointerup=e=>{
   if(!pointers.delete(e.pointerId))return;
   if(action&&e.type==='pointerup')selectAt(action.x,action.y);
   action=null
  };
  addEventListener('keydown',onKey,true);
  addEventListener('resize',()=>resize());
  // A long building name can wrap and resize the footer on a phone.
  new ResizeObserver(()=>{
   if(openMap&&(w!==field.clientWidth||h!==field.clientHeight))resize()
  }).observe(field)
 }
 return {init,open,get active(){return openMap}}
})();