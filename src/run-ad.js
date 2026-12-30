'use strict';
// All art and copy are local to the running minigame.
const runAd=(()=>{
 let layer,back,done;
 function create(){
  layer=document.createElement('div');
  layer.id='runAd';
  layer.hidden=true;
  layer.setAttribute('role','dialog');
  layer.setAttribute('aria-modal','true');
  layer.setAttribute('aria-labelledby','adTitle');
  layer.setAttribute('aria-describedby','adStatus');
  layer.innerHTML=`<div class="adPoster">
   <svg class="adScene" viewBox="0 0 420 448" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
     <linearGradient id="adSky" x2="0" y2="1">
      <stop stop-color="#4abadd"/><stop offset="1" stop-color="#c6f7da"/>
     </linearGradient>
     <path id="adCloud" d="M0 0q2-17 25-16c5-31 55-36 65 1q23-4 27 15Z"/>
     <path id="adGlint" d="M0-17Q2-2 12 0Q2 2 0 17Q-2 2-12 0Q-2-2 0-17" fill="#fffbca"/>
     <g id="adWall">
      <path d="M0 0h178v100H0" fill="#da7951"/>
      <path d="M0 0h178" stroke="#ffe8b6" stroke-width="8"/>
      <path d="M8 22H175M8 53H175" stroke="#225872" stroke-dasharray="10 5" stroke-width="20"/>
     </g>
     <g id="adLeg" stroke="#072441" stroke-width="4">
      <circle cx="2" cy="55" r="7" fill="#ffc137"/>
      <path d="M-10 0H12L8 50H-6Z" fill="#285073"/>
      <path d="M-5 2L-2 45" stroke="#577da3"/>
      <path d="M-8 46H10M-10 8H12" stroke="#ffc84b" stroke-width="6"/>
     </g>
    </defs>
    <path d="M0 0H420V448H0Z" fill="url(#adSky)"/>
    <circle cx="246" cy="266" r="159" fill="#ffdb74"/>
    <g fill="#fffbe0">
     <use href="#adCloud" transform="translate(-39 183) scale(1.3)"/>
     <use href="#adCloud" transform="translate(308 143)"/>
     <use href="#adCloud" transform="translate(326 319) scale(.9)"/>
    </g>
    <path fill="#489caa" d="M0 344h41v16h63v-19h33v-14h46v50h99v-25h48v-38h34v20h56v114H0"/>
    <use href="#adWall" transform="translate(-14 378)"/>
    <use href="#adWall" transform="translate(267 366)"/>
    <g transform="translate(24 347)">
     <path fill="#a84b3e" d="M-15 2H51V99H-15Z"/>
     <path fill="#ec8b55" d="M0 2H51V97H0Z"/>
     <path d="M-18 0H55M-3 54H55" stroke="#fff5cf" stroke-width="7"/>
     <circle cx="25" cy="27" r="18" fill="#fff6d8" stroke="#234962" stroke-width="4"/>
     <path d="M25 15V27L34 32" stroke="#234962" stroke-width="4" fill="none"/>
     <path d="M13 62V93M25 62V93M37 62V93" stroke="#31596a" stroke-width="6"/>
    </g>
    <path d="M0 440q27-56 57-7q23-47 54-22q17-35 53-13q20-52 51-13q30-25 48 16q35-39 64 4q40-28 59-2q8-27 34-27v72H0" fill="#11796f"/>
    <path d="M0 428q45-20 62 20q19-26 39-11q38-28 67 0q64-29 104-5q34-31 63-6q36-55 85-15v37H0" fill="#11465c"/>
    <!-- Suspension lines, canopy and seams -->
    <g transform="rotate(-8 191 99)" stroke-linejoin="round">
     <path d="M48 105L72 237L119 94L202 294L197 93L322 246L272 102M322 246L348 121" fill="none" stroke="#174259" stroke-width="3"/>
     <path d="M48 105C73 5 277-46 348 121Q308 95 272 109Q240 86 197 100Q158 84 119 98Q77 85 48 105Z" fill="#ff6749" stroke="#0c2b41" stroke-width="5"/>
     <path d="M179 20Q78 44 51 101Q88 83 119 96Q136 42 179 20M190 19Q208 50 197 97Q237 84 272 106Q252 40 190 19" fill="#fff9da"/>
     <path d="M48 105Q78 85 119 98Q158 84 197 100Q240 86 272 109Q308 95 348 121" fill="none" stroke="#0c2b41" stroke-width="5"/>
     <path d="M119 97Q134 40 181 19M197 99Q205 43 188 19M272 109Q254 42 191 19" stroke="#963e36" fill="none" stroke-width="2.5"/>
    </g>
    <!-- Piano with a brass rail, castors and an angled keyboard -->
    <g transform="rotate(7 190 254)" stroke="#0b233c" stroke-linejoin="round" stroke-width="5">
     <use href="#adLeg" transform="translate(98 300)"/>
     <use href="#adLeg" transform="translate(320 247) scale(.92)"/>
     <use href="#adLeg" transform="translate(227 305) scale(1.14)"/>
     <path d="M71 226L350 188V221Q347 237 321 249L241 312L70 298Z" fill="#204463"/>
     <path d="M72 224L186 201C227 193 226 169 278 163C335 156 373 185 338 205L245 266L70 254Z" fill="#35597b"/>
     <path d="M84 226L204 202Q236 173 304 174L241 230Z" fill="#547999" stroke="none"/>
     <path d="M70 231L244 245L338 199Q365 185 337 171Q368 185 338 205L244 262L70 249Z" fill="#0e2d49"/>
     <path d="M73 238L242 252L343 199M239 304L320 243" stroke="#ffc143" stroke-width="4" fill="none"/>
     <path d="M68 241L242 254V312L67 299Z" fill="#0e2a47"/>
     <path d="M70 271L241 284V311L70 299Z" fill="#ffc746"/>
     <path d="M75 266L236 279L230 295L60 283Z" fill="#fffef2" stroke="none"/>
     <g transform="matrix(1 .08 -.45 1 76 265)" stroke="#14273c">
      <path d="M6 8H166" stroke-dasharray="1 7" stroke-width="17"/>
      <path d="M4 4H162" stroke-dasharray="5 3 5 11 5 3 5 3 5 11" stroke-width="10"/>
     </g>
     <path d="M61 281L230 295V306L61 293Z" fill="#244969" stroke-width="4"/>
     <path d="M68 242L78 243V267L65 288V305L54 304V275ZM230 254L242 255V277L230 298V316L218 315V286L230 270Z" fill="#365e80" stroke-width="4"/>
     <path d="M135 259L163 261" stroke="#ffcf58" stroke-width="5"/>
    </g>
    <!-- The flying campus cat -->
    <g transform="translate(184 177) rotate(-6)" stroke="#102741" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">
     <path d="M23 21Q61 21 64 4Q79-11 97-3Q79-1 80 11Q74 29 49 31L83 38Q54 45 26 37Z" fill="#ff6548"/>
     <path d="M-37 32Q-56 28-57-4L-56-56L-20-37Q1-43 21-37L54-54L57-4Q57 19 36 31Q45 45 36 56H-42Z" fill="#ff9b2d"/>
     <path d="M-50-44L-34-32L-48-26ZM48-42L34-32L49-23Z" fill="#fc674b" stroke="none"/>
     <path d="M-54 1L-42 7L-52 10M55 2L42 7L52 10" fill="#d96120" stroke="none"/>
     <ellipse cy="17" rx="31" ry="16" fill="#fff4cb" stroke="none"/>
     <path d="M-27 5L-21 8L-28 10M28 5L21 8L28 10M-10 15Q-5 21 0 15Q6 21 10 15" fill="none"/>
     <path d="M-4 12H4L0 15Z" fill="#102741"/>
     <path d="M-54-11L-77-14M-51 18L-70 23M56 12L74 11M55 18L70 24" stroke-width="2.8"/>
     <path d="M-44 29Q0 44 40 29L38 42Q5 58-43 43Z" fill="#fc5742"/>
     <path d="M-42 47q19 0 15 16q-4 9-21 3q-12-19 6-19M30 48q22 0 15 18q-15 9-24-2q-3-12 9-16" fill="#ffedc3"/>
     <path d="M-42 67l-1-5m8 5-1-5m65 5v-5m7 5v-5" stroke-width="2.4"/>
     <path d="M-64-24H62" stroke-width="14"/>
     <rect x="-47" y="-41" width="95" height="29" rx="13" fill="#18c5b1"/>
     <g fill="#143952" stroke="#0c2a41">
      <circle cx="-24" cy="-24" r="19"/>
      <circle cx="24" cy="-24" r="19"/>
     </g>
     <path d="M-36-26L-28-34M-31-21L-24-28M11-26L19-34M16-21L23-28" stroke="#86f9df" stroke-width="4"/>
    </g>
    <use href="#adGlint" x="34" y="219"/><use href="#adGlint" x="374" y="161"/>
    <use href="#adGlint" x="267" y="328"/><use href="#adGlint" x="134" y="374"/>
    <path d="M362 273V247L384 242V269M27 297V273L37 277" fill="none" stroke="#124e68" stroke-width="5"/>
    <g fill="#124e68">
     <ellipse cx="357" cy="273" rx="8" ry="6"/><ellipse cx="379" cy="269" rx="8" ry="6"/>
     <ellipse cx="22" cy="297" rx="8" ry="6"/>
    </g>
   </svg>
   <div class="adCopy">
    <div class="adFlag">虚构广告</div>
    <div class="adBrand">沈阳钢琴大学</div>
    <h2 id="adTitle">钢琴闪送</h2>
    <p>已送达头顶，请抬头签收。</p>
    <div id="adStatus"><i aria-hidden="true"></i>进度已暂停，请保持手机平稳</div>
    <button type="button" id="runAdResume"><svg viewBox="0 0 18 20" width="16" height="16" aria-hidden="true"><path d="M2 1L17 10L2 19Z" fill="currentColor" stroke="currentColor" stroke-linejoin="round" stroke-width="2"/></svg>返回校园跑</button>
   </div>
   <button type="button" id="runAdClose" aria-label="关闭广告"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 5L19 19M5 19L19 5" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="3"/></svg></button>
  </div>`;
  document.body.appendChild(layer);
  back=layer.querySelector('#runAdResume');
  const close=layer.querySelector('#runAdClose');
  close.onclick=back.onclick=()=>{
   if(layer.hidden)return;
   const callback=done;
   hide();
   callback?.()
  };
  layer.onkeydown=e=>{
   if(e.key==='Tab'){
    e.preventDefault();
    (document.activeElement===back?close:back).focus()
   }
  }
 }
 function hide(){
  done=null;
  if(!layer)return;
  if(layer.contains(document.activeElement))document.activeElement.blur();
  layer.hidden=true
 }
 function show(onClose){
  if(!layer)create();
  done=onClose;
  layer.hidden=false;
  back.focus({preventScroll:true})
 }
 return {show,hide}
})();
