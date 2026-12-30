'use strict';
require('node:fs').mkdirSync(require('node:path').join(__dirname,'../checks'),{recursive:true});
// New builds stop at the welcome screen. Older offline bundles go straight
// to the HUD. Use real input on each visit, without taking pointer lock.
module.exports=async function enterGame(page,timeout=60000){
 await page.waitForSelector('#enterGame:visible, #hud:visible',{timeout});
 const start=page.locator('#enterGame');
 if(await start.isVisible()){
  if(await page.evaluate(()=>navigator.maxTouchPoints>0))await start.tap({timeout});
  else await start.click({timeout});
  await page.locator('#welcome').waitFor({state:'hidden',timeout});
 }
 await page.locator('#hud').waitFor({state:'visible',timeout});
};
