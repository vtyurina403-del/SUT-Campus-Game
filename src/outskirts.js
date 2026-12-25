'use strict';
// The existing world includes street and residential meshes beyond the
// original campus atlas. All three layers share the same 0.5 m pixel centres.
const outskirts=(()=>{
 const W=3180,H=3320,X=-200,Y=200;
 let grid;
 function init(buffer){
  grid=new Int16Array(buffer);
  if(grid.length!==W*H)throw Error('街区地形数据不完整');
  for(let row=0;row<2500;row++){
   let j=row*2400,k=(row+400)*W+400;
   for(let col=0;col<2400;col++,j++,k++){
    const value=grid[k];
    if(value===32767)grid[k]=(heights[j]<<3)|flags[j];
    else{
     heights[j]=value>>3;
     flags[j]=(value&7)===4?1:value&7
    }
   }
  }
 }
 function contains(x,y,margin=0){
  return x>=X+margin&&x<X+W*.5-margin&&y<=Y-margin&&y>Y-H*.5+margin
 }
 const outside=(x,y)=>x<0||x>=1199.5||y>0||y<=-1249.5;
 function kind(x,y){
  if(!contains(x,y,.5))return 2;
  return grid[Math.round((Y-y)*2)*W+Math.round((x-X)*2)]&7
 }
 function solid(x,y){
  const flag=kind(x,y);
  return flag===2||(flag===1||flag===4)&&!isGone(cellAt(x,y))
 }
 function height(x,y){
  const u=Math.max(0,Math.min(W-1.01,(x-X)*2)),v=Math.max(0,Math.min(H-1.01,(Y-y)*2));
  const a=Math.floor(u),b=Math.floor(v),k=b*W+a,s=u-a,t=v-b;
  const p=grid[k]>>3,q=grid[k+1]>>3,r=grid[k+W]>>3,h=grid[k+W+1]>>3;
  if(Math.max(p,q,r,h)-Math.min(p,q,r,h)>160)return .01*(grid[Math.round(v)*W+Math.round(u)]>>3);
  return .01*((1-t)*(p+(q-p)*s)+t*(r+(h-r)*s))
 }
 function draw(ctx,atlas,x,y,ratio){
  const width=ctx.canvas.width,span=width/ratio;
  ctx.drawImage(atlas,(x-X)*2-span,(Y-y)*2-span,span*2,span*2,0,0,width,width)
 }
 return {init,contains,outside,kind,solid,height,draw}
})();
