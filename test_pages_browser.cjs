// GitHub Pages serves Wildwake as a project site at /wildwake/, not at the host's root. This test serves the
// repository under that subpath and opens the game and the battle page in Chromium, so a path that only works
// at the root fails here.
const {test,expect}=require('@playwright/test');
const http=require('http'),fs=require('fs'),path=require('path'),{URL}=require('url');
const {SLOW}=require('./playwright.config.cjs');
const allow=ms=>test.setTimeout(ms*SLOW);

const ROOT=__dirname,PREFIX='/wildwake';
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
 '.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8',
 '.md':'text/markdown; charset=utf-8','.json':'application/json'};

function serve(){
 return new Promise((resolve,reject)=>{
  const server=http.createServer((req,res)=>{
   const pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
   if(pathname===PREFIX){res.writeHead(302,{Location:PREFIX+'/'});res.end();return;}
   if(!pathname.startsWith(PREFIX+'/')){res.writeHead(404);res.end('not found');return;}
   let rel=path.normalize(pathname.slice(PREFIX.length+1)).replace(/^(\.\.(\/|\\|$))+/,'');
   if(!rel||rel==='.')rel='index.html';
   const file=path.join(ROOT,rel);
   if(!file.startsWith(ROOT)||!fs.existsSync(file)||fs.statSync(file).isDirectory()){res.writeHead(404);res.end('not found');return;}
   res.writeHead(200,{'Content-Type':TYPES[path.extname(file)]||'application/octet-stream'});
   fs.createReadStream(file).pipe(res);
  });
  server.listen(0,'127.0.0.1',()=>resolve(server));
  server.on('error',reject);
 });
}

test('the game and a battle run when served from a /wildwake/ subpath',async({page})=>{
 allow(120000);
 const server=await serve();
 const {port}=server.address();
 const base=`http://127.0.0.1:${port}${PREFIX}/`;
 const failed=[],outside=[];
 page.on('pageerror',e=>failed.push(e.message));
 page.on('requestfailed',r=>failed.push(r.url()+' '+(r.failure()&&r.failure().errorText||'')));
 page.on('response',r=>{
  const u=new URL(r.url());
  if(u.hostname!=='127.0.0.1')return;
  if(!u.pathname.startsWith(PREFIX+'/'))outside.push(r.status()+' '+u.pathname);
  if(r.status()>=400)failed.push(r.status()+' '+u.pathname);
 });
 try{
  await page.goto(base+'?quality=high');
  await expect(page.locator('#keys-intro')).toBeVisible();
  await expect(page.locator('#keys-start')).toBeVisible();
  await page.locator('#keys-start').click();
  if(await page.locator('#keys-home').isVisible())await page.locator('#keys-home-skip').click();
  await page.waitForFunction(()=>window.SebKeysView&&window.SebKeysView.state().started);
  await page.waitForFunction(()=>window.SebKeysView.state().scene&&window.SebKeysView.state().scene.milkyWay);
  const started=await page.evaluate(()=>({started:window.SebKeysView.state().started,sky:window.SebKeysView.state().scene.milkyWay,
   quality:window.SebKeysView.state().scene.quality}));
  expect(started).toEqual({started:true,sky:true,quality:'high'});

  await page.goto(base+'battle.html?seed=7');
  await page.waitForFunction(()=>window.SebBattleView);
  const battle=await page.evaluate(()=>({hasView:!!window.SebBattleView,failed:!document.getElementById('battle-failed').hidden}));
  expect(battle).toEqual({hasView:true,failed:false});
  expect(outside).toEqual([]);
  expect(failed).toEqual([]);
 }finally{
  await new Promise(resolve=>server.close(resolve));
 }
});
