const {chromium}=require('playwright');
const {url,launch,screenshot}=require('./browser-test-env.cjs');
function ok(v,m){if(!v)throw Error(m)}
(async()=>{
 const browser=await chromium.launch(launch);
 for(const mobile of [false,true]){
  const context=await browser.newContext(mobile?{viewport:{width:915,height:412},isMobile:true,hasTouch:true}:{viewport:{width:1280,height:720}});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const click=async id=>mobile?page.locator(id).tap():page.locator(id).click();
  await page.goto(url);await page.waitForFunction(()=>window.__ready);
  await click('#play');await click('#resume');
  await page.waitForFunction(()=>window.__game.tutorial==='water');
  await page.screenshot({path:screenshot(mobile?'tutorial-mobile.png':'tutorial-desktop.png')});
  if(mobile){
   const box=await page.locator('#tutorialCard').boundingBox();
   for(const id of ['#stick','#shoot','#skill']){
    const other=await page.locator(id).boundingBox();
    ok(box.x+box.width<=other.x||other.x+other.width<=box.x||box.y+box.height<=other.y||other.y+other.height<=box.y,'tutorial overlaps '+id);
   }
   await click('#shoot');
  }else{
   const p=await page.evaluate(()=>{const b=window.__game,e=b.living[0],r=document.querySelector('#stage').getBoundingClientRect();return {x:r.left+(e.x-b.camera.x+640)*r.width/1280,y:r.top+(e.y-b.camera.y+360)*r.height/720}});
   await page.mouse.click(p.x,p.y);
  }
  await page.waitForFunction(()=>window.__game.tutorial==='recall'&&window.__game.floor.length>0);
  await click('#h1');
  await page.waitForFunction(()=>window.__game.tutorial==='skill');
  await click('#skill');await page.waitForFunction(()=>window.__game.tutorial==='burst');
  await click('#burst');await page.waitForFunction(()=>window.__game.tutorial==='ready');
  await click('#tutorialNext');await page.waitForFunction(()=>window.__game.tutorial==='done');
  ok(await page.evaluate(()=>{const b=window.__game;return b.meter===0&&b.energy.every(v=>v===0)&&b.shots===0&&b.hp.every(v=>v===100)}),'tutorial carry leaked');
  ok(await page.evaluate(()=>JSON.parse(localStorage.getItem('starforest-mvp-v2')).tutorialDone),'completion not saved');
  await page.reload();await page.waitForFunction(()=>window.__ready);await click('#play');await click('#resume');
  ok(await page.evaluate(()=>!window.__game.tutorialActive),'completed tutorial repeated');
  await click('#pause');await click('#homeBtn');await click('#tutorialReplay');
  await page.waitForFunction(()=>window.__game.tutorial==='water');await click('#tutorialRestart');await click('#tutorialSkip');
  ok(await page.locator('#home').isVisible(),'replay did not return to title');
  ok(errors.length===0,errors.join('\n'));console.log(mobile?'MOBILE TUTORIAL PASSED':'DESKTOP TUTORIAL PASSED');
  await context.close();
 }
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
