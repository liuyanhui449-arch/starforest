const {chromium}=require('playwright');
const {url,launch,screenshot}=require('./browser-test-env.cjs');
function ok(v,m){if(!v)throw Error(m)}
(async()=>{
 const browser=await chromium.launch(launch);
 const page=await browser.newPage({viewport:{width:1280,height:720}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url);await page.waitForFunction(()=>window.__ready);
 await page.locator('#audio').click();
 await page.locator('#play').click();await page.locator('#resume').click();
 if(await page.locator('#tutorialSkip').isVisible())await page.locator('#tutorialSkip').click();
 async function fight(){
  const report=await page.evaluate(()=>{
   const b=window.__game;b.mouse=null;b.autoAim=true;
   for(let frame=0;!b.result&&frame<300*60;frame++){
    b.moveX=Math.sin(b.elapsed*.82);b.moveY=Math.cos(b.elapsed*.82);
    if(frame%240===0&&b.floor.length)b.switchTo();
    if(frame%55===0)b.startDraw();
    if(frame%55===49)b.shoot();
    if(frame%17===0)b.castSkill();
    if(frame%37===0)b.castBurst();
    if(b.living.some(e=>e.state==='charge'&&Math.hypot(e.x-b.p.x,e.y-b.p.y)<190))b.dodge();
    b.update(1/60);
   }
   b.moveX=b.moveY=0;
   return {room:b.room,result:b.result,hp:b.hp,elapsed:b.elapsed,poison:b.poisonBursts};
  });
  console.log(report);ok(report.result==='room'||report.result==='win','combat did not finish');
  await page.waitForFunction(()=>!document.querySelector('#modal').hidden);
 }
 await fight();
 await page.locator('[data-blessing]').first().click();
 await fight();
 await page.waitForSelector('select[data-hero]');
 await page.locator('select[data-hero="0"][data-slot="0"]').selectOption('split');
 await page.locator('select[data-hero="0"][data-slot="1"]').selectOption('seek');
 await page.locator('#resume').click();
 await page.screenshot({path:screenshot('route-final.png')});
 await page.locator('[data-route="hunt"]').click();
 await fight();
 await page.locator('[data-reward="2"]').click();
 await fight();
 await page.locator('[data-blessing]').first().click();
 ok(await page.evaluate(()=>!!JSON.parse(localStorage.getItem('starforest-mvp-v2')).checkpoint),'checkpoint absent');
 await page.reload();await page.waitForFunction(()=>window.__ready);
 await page.locator('#continue').click();
 await page.waitForFunction(()=>window.__game.room===4);
 await page.waitForTimeout(1700);
 await page.screenshot({path:screenshot('boss-final.png')});
 await fight();
 await page.locator('#resume').click();
 await page.locator('[data-reward="0"]').click();
 await page.waitForFunction(()=>document.querySelector('#modalTitle').textContent.includes('请签收'));
 await page.screenshot({path:screenshot('win-final.png')});
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('starforest-mvp-v2')));
 ok(saved.core&&saved.wins===1&&saved.unlocked&&saved.checkpoint===null,'reward not saved');
 ok(saved.weapons[0]===1&&saved.weapons[2]===1,'incorrect permanent reward');
 await page.reload();await page.waitForFunction(()=>window.__ready);
 await page.locator('#play').click();await page.locator('#resume').click();
 ok(await page.evaluate(()=>window.__game.core&&window.__game.gear[0].join(',')==='split,seek,poison'),'reopened save missing gear/core');
 ok(!errors.length,errors.join('\n'));
 console.log('CAMPAIGN UI AND RELOAD PASSED',saved.weapons);
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
