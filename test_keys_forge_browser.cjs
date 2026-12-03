// Actual /play template/modules with an offline fictional galaxy; no external service or account.
const {test,expect}=require('@playwright/test'),fs=require('node:fs');
async function open(page){
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>{
  const u=new URL(route.request().url());
  if(u.origin!=='http://seb.test')return route.abort();
  if(u.pathname==='/play')return route.fulfill({contentType:'text/html',body:fs.readFileSync('index.html','utf8').replace(/\{%[\s\S]*?%\}/g,'').replace(/\{\{[\s\S]*?\}\}/g,'')});
  if(u.pathname.startsWith('/static/')){const p='.'+u.pathname;return fs.existsSync(p)?route.fulfill({body:fs.readFileSync(p),contentType:p.endsWith('.js')?'text/javascript':p.endsWith('.css')?'text/css':'application/octet-stream'}):route.fulfill({status:404,body:''});}
  if(u.pathname==='/api/portfolios')return route.fulfill({json:{ok:true,holdings:[]}});
  if(u.pathname==='/api/keys/progress')return route.fulfill({json:{ok:true,saved:null}});
  return route.fulfill({status:503,json:{ok:false}});
 });
 await page.goto('http://seb.test/play?quality=low');await page.waitForFunction(()=>window.SebKeysView);
 return errors;
}
async function workbench(page){
 await page.locator('#keys-intro [data-open-hangar]').click();
 await page.locator('#keys-hangar-tab-sidearm').click();
}
test('with reduced motion the hangar\'s ship preview is drawn once, not every frame',async({page})=>{
 // An unchanging WebGL frame drawn every frame burns a phone's battery and, on a slow machine, starves the page's own
 // buttons. Frames the ship preview asks for are counted while the hangar sits open.
 await page.addInitScript(()=>{window.previewFrames=0;const ask=window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame=cb=>{if(/shipwright\.js/.test(new Error().stack||''))window.previewFrames++;return ask(cb);};});
 const errors=await open(page);
 await page.locator('#keys-intro [data-open-hangar]').click();await expect(page.locator('#keys-hangar-preview')).toBeVisible();
 const at=await page.evaluate(()=>window.previewFrames);await page.waitForTimeout(1000);
 expect(await page.evaluate(()=>window.previewFrames)-at).toBe(0);
 expect(errors).toEqual([]);
});

test('with reduced motion the hangar\'s ship preview is drawn again when its lost WebGL context comes back',async({page})=>{
 // A phone in the background or a GPU reset takes the context away; with no loop running, the preview must draw itself
 // again when it is given back, or the ship stays blank until the player drags it. Draw calls on its canvas are counted.
 await page.addInitScript(()=>{window.previewDraws=0;for(const proto of [WebGL2RenderingContext.prototype,WebGLRenderingContext.prototype])
  for(const name of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced'])if(proto[name]){const was=proto[name];
   proto[name]=function(...a){if(this.canvas&&this.canvas.id==='keys-hangar-preview')window.previewDraws++;return was.apply(this,a);};}});
 const errors=await open(page);
 await page.locator('#keys-intro [data-open-hangar]').click();await expect(page.locator('#keys-hangar-preview')).toBeVisible();
 const lose=await page.evaluateHandle(()=>{const c=document.getElementById('keys-hangar-preview');return (c.getContext('webgl2')||c.getContext('webgl')).getExtension('WEBGL_lose_context');});
 await lose.evaluate(x=>x.loseContext());await page.waitForTimeout(300);
 const at=await page.evaluate(()=>window.previewDraws);
 await lose.evaluate(x=>x.restoreContext());
 await expect.poll(()=>page.evaluate(()=>window.previewDraws),{timeout:3000}).toBeGreaterThan(at);
 expect(errors).toEqual([]);
});

test('forge: build, test, save, carry, reload and import a custom blueprint without unlocking presets',async({page})=>{
 const errors=await open(page);await workbench(page);
 await page.locator('[data-forge-new]').click();await page.locator('[data-forge-part=body]').selectOption('arc');
 await page.locator('[data-forge-part=barrel]').selectOption('prism');await page.locator('[data-forge-part=stock]').selectOption('full');
 await page.locator('[data-forge-add]').click();
 const yaw=page.locator('[data-forge-bolt="1"][data-forge-axis=yaw]'),pitch=page.locator('[data-forge-bolt="1"][data-forge-axis=pitch]');
 await yaw.fill('12');await yaw.press('Tab');await pitch.fill('8');await pitch.press('Tab');
 await page.locator('#keys-hangar-kit-name').fill('Night Orchard');await page.locator('[data-forge-fire]').click();
 await expect(page.locator('.keys-forge-range p')).toContainText('Bolt 2');
 await page.locator('[data-forge-save]').click();await page.locator('#keys-hangar-carry').click();
 const code=await page.locator('#keys-hangar-kit-code').inputValue();expect(code).toMatch(/^KIT2-/);
 const saved=await page.evaluate(()=>({kit:SebKeysKit.decode(localStorage.getItem('seb-keys-sidearm')),rack:SebKeysHangar.read(localStorage.getItem('seb-keys-hangar')).sidearms}));
 expect(saved.kit.forge.body).toBe('arc');expect(saved.kit.forge.bolts[1]).toMatchObject({yaw:12,pitch:8});expect(saved.rack).toEqual([code]);
 await page.reload();await page.waitForFunction(()=>window.SebKeysView);await workbench(page);
 await expect(page.locator('#keys-hangar-kit-code')).toHaveValue(code);await expect(page.locator('[data-forge-load]')).toHaveText('Night Orchard');
 await page.locator('[data-kit-frame=scatter]').click();await expect(page.locator('#keys-hangar-carry')).toBeDisabled();
 await page.locator('.keys-hangar-more summary').click();await page.locator('#keys-hangar-paste').fill(code);await page.locator('#keys-hangar-use').click();
 await expect(page.locator('#keys-hangar-kit-code')).toHaveValue(code);
 expect(await page.evaluate(()=>SebKeysView.hangar().kitPreview.drawn)).toBe(code);
 await page.locator('[data-forge-new]').scrollIntoViewIfNeeded();
 expect(await page.evaluate(()=>{const box=document.getElementById('keys-hangar'),r=box.getBoundingClientRect();return [...box.querySelectorAll('input,select')].filter(e=>e.offsetParent!==null).every(e=>{const x=e.getBoundingClientRect();return x.left>=r.left-1&&x.right<=r.right+1;});})).toBe(true);
 expect(errors).toEqual([]);
});
test('forge: keyboard reaches every component and failed writes preserve both rack and carried weapon',async({page})=>{
 const errors=await open(page);await workbench(page);await page.locator('[data-forge-new]').click();
 await page.locator('[data-kit-frame=lance]').focus();await page.keyboard.press('Tab');await expect(page.locator('[data-forge-part=body]')).toBeFocused();
 await page.keyboard.press('Tab');await expect(page.locator('[data-forge-part=barrel]')).toBeFocused();
 await page.keyboard.press('Shift+Tab');await expect(page.locator('[data-forge-part=body]')).toBeFocused();await page.keyboard.press('Tab');
 await page.keyboard.press('Tab');await expect(page.locator('[data-forge-part=stock]')).toBeFocused();
 await page.keyboard.press('Tab');await expect(page.locator('[data-forge-part=optic]')).toBeFocused();
 await page.locator('[data-forge-save]').click();await page.locator('#keys-hangar-carry').click();
 const before=await page.evaluate(()=>({rack:localStorage.getItem('seb-keys-hangar'),kit:localStorage.getItem('seb-keys-sidearm')}));
 await page.evaluate(()=>{const old=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='seb-keys-hangar'||k==='seb-keys-sidearm')throw Error('QuotaExceededError');return old.call(this,k,v);};});
 await page.locator('#keys-hangar-kit-name').fill('Not saved');await page.locator('[data-forge-save]').click();
 await expect(page.locator('#keys-hangar-say')).toContainText("couldn't save");
 await page.locator('#keys-hangar-carry').click();await expect(page.locator('#keys-hangar-say')).toContainText("won't keep");
 expect(await page.evaluate(()=>({rack:localStorage.getItem('seb-keys-hangar'),kit:localStorage.getItem('seb-keys-sidearm')}))).toEqual(before);
 expect(errors).toEqual([]);
});

test('forge: controller Cross changes a component and keeps its preview in sync',async({page})=>{
 const errors=await open(page);await workbench(page);await page.locator('[data-forge-new]').click();
 await page.locator('[data-forge-part=body]').focus();
 await page.evaluate(()=>{const gp={id:'QA controller',index:0,connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:18},()=>({pressed:false,value:0}))};
  window.__forgePad=gp;Object.defineProperty(navigator,'getGamepads',{value:()=>[gp],configurable:true});dispatchEvent(new Event('gamepadconnected'));});
 // First frame establishes the released state; only the following edge selects an option.
 await page.waitForTimeout(50);await page.evaluate(()=>{__forgePad.buttons[0]={pressed:true,value:1};});
 await expect(page.locator('[data-forge-part=body]')).toHaveValue('carbine');
 await page.evaluate(()=>{__forgePad.buttons[0]={pressed:false,value:0};});
 expect(await page.evaluate(()=>SebKeysKit.decode(SebKeysView.hangar().kitPreview.drawn).forge.body)).toBe('carbine');expect(errors).toEqual([]);
});
