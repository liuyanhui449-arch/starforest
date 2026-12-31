const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const {launch}=require('./browser-test-env.cjs');
const root=path.resolve(process.env.GAME_WEB_ROOT||path.join(__dirname,'docs'));
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.webp':'image/webp','.png':'image/png','.json':'application/json'};
(async()=>{
 const server=http.createServer((req,res)=>{
  const requested=decodeURIComponent(req.url.split('?')[0]),file=path.resolve(root,'.'+(requested==='/'?'/index.html':requested));
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return}
  res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch(launch);
 try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('requestfailed',r=>errors.push(r.url()));
  await page.goto('http://127.0.0.1:'+server.address().port+'/');await page.waitForFunction(()=>window.__ready);
  await page.locator('#play').click();await page.locator('#resume').click();
  await page.waitForFunction(()=>window.__game.tutorial==='water');
  if(errors.length)throw Error(errors.join('\n'));
  const data=await page.evaluate(()=>({assets:Object.values(window.DATA),engine:document.querySelector('#world').dataset.engine}));
  if(data.assets.length!==7||!data.assets.every(a=>a.startsWith('./assets/')))throw Error('Assets still embedded or missing');
  console.log('HTTP WEB BUILD PASSED',data.engine,'7 external images loaded');
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve))}
})().catch(e=>{console.error(e);process.exit(1)});
