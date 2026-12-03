// Real /play modules with fictional local fixtures only. Missions injected below test the page event boundary.
const {test,expect}=require('@playwright/test'),fs=require('node:fs');
// A test that sets its own time gets it scaled as the config scales the default: three times on CI's slower runners.
const {SLOW}=require('./playwright.config.cjs'),allow=ms=>test.setTimeout(ms*SLOW);
const snapshot={ok:true,available:true,fetched_at:'2026-11-12T12:00:00Z',constellations:[{id:'sector',name:'Fictional sector',supported:true}],coins:[
 {id:'haven',name:'Haven',rank:1,price:1,market_cap:100000,change_24h:1,labels:[],home:'sector'},
 {id:'wild',name:'Wild',rank:2,price:1,market_cap:50000,change_24h:15,labels:[],home:'sector'}]};
async function open(page){
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.clock.install();
 await page.addInitScript(()=>{if(sessionStorage.getItem('npc-seed'))return;sessionStorage.setItem('npc-seed','1');
  localStorage.setItem('seb-keys-home',JSON.stringify({version:1,home:{id:'haven',name:'Haven',chosen_at:'2026-11-12T12:00:00Z'},brought:6}));
  localStorage.setItem('seb-keys-story',JSON.stringify({start:1,landed:1,whale:1,salvage:1,built:1,unlocked:['cold','parts','ground','beacon','whale']}));});
 await page.route('**/*',route=>{
  const u=new URL(route.request().url());if(u.origin!=='http://seb.test')return route.abort();
  if(u.pathname==='/play')return route.fulfill({contentType:'text/html',body:fs.readFileSync('index.html','utf8')});
  if(u.pathname.startsWith('/static/')){const p='.'+u.pathname;return fs.existsSync(p)?route.fulfill({body:fs.readFileSync(p),contentType:p.endsWith('.js')?'text/javascript':p.endsWith('.css')?'text/css':'application/octet-stream'}):route.fulfill({status:404,body:''});}
  if(u.pathname==='/api/market-orbit')return route.fulfill({json:snapshot});
  if(u.pathname==='/api/keys/progress')return route.fulfill({json:{ok:true,saved:null}});
  if(u.pathname==='/api/portfolios')return route.fulfill({json:{ok:true,holdings:[]}});
  return route.fulfill({status:503,json:{ok:false}});
 });
 await page.goto('http://seb.test/play?quality=low');await page.waitForFunction(()=>window.SebKeysView);
 // The test moves the game's time itself (clock.runFor). Left running, the fake clock keeps pace with real time, and on
 // a slow machine it falls behind and then runs every missed game frame at once, freezing the page for many seconds.
 await page.clock.pauseAt(await page.evaluate(()=>Date.now()+50));return errors;
}
async function until(page,expression){for(let i=0;i<100;i++){if(await page.evaluate(expression))return;await page.clock.runFor(50);}throw Error('NPC fixture never reached expected state');}
async function deck(page){
 await page.locator('#keys-start').click();await until(page,()=>SebKeysView.state().started);
 await page.evaluate(()=>{const r=SebKeysView.run.state,d=r.dock.bay,s=r.flight.ship;Object.assign(s,{x:d.x+d.nx*6,y:d.y+d.ny*6,z:d.z+d.nz*6,vx:-d.nx*40,vy:-d.ny*40,vz:-d.nz*40});});
 await until(page,()=>SebKeysView.run.state.docked);await page.clock.runFor(100);
 await page.locator('#keys-hatch').click();await until(page,()=>!!SebKeysView.run.state.deck);await page.clock.runFor(100);
}
async function face(page,id){await page.evaluate(id=>{const r=SebKeysView.run.state,c=r.crew.find(c=>c.id===id),w=r.deck;w.x=c.x;w.z=c.z+(c.screen?-2:2);w.yaw=Math.atan2(c.x-w.x,-(c.z-w.z));w.pitch=0;w.away=true;},id);await page.clock.runFor(100);await expect(page.locator('#keys-talk')).toBeVisible();}
async function event(page,e){await page.evaluate(e=>{const run=SebKeysView.run,step=run.step;run.step=(...a)=>{step(...a);run.state.events.push(e);run.step=step;};},e);await page.clock.runFor(100);}

test('crew conversation pauses, offers choices, saves a favour and only turns it in after a successful new mission',async({page})=>{
 allow(60000);const errors=await open(page);await deck(page);await face(page,'tam');
 await page.keyboard.press('e');await expect(page.locator('#keys-conversation')).toBeVisible();
 expect(await page.evaluate(()=>SebKeysView.state().paused)).toBe(true);
 await page.keyboard.press('Tab');await expect(page.locator('[data-conversation=weather]')).toBeFocused();
 await page.keyboard.press('Enter');await expect(page.locator('#keys-conversation-answer')).toContainText('one gate at a time');
 await page.locator('[data-conversation=accept]').click();await expect(page.locator('#keys-conversation-status')).toContainText('Accepted');
 await page.keyboard.press('Escape');await expect(page.locator('#keys-conversation')).toBeHidden();
 expect(await page.evaluate(()=>SebKeysView.state().paused)).toBe(false);
 await event(page,{kind:'failed',mission:'storm'});await event(page,{kind:'done',mission:'salvage'});
 expect(await page.evaluate(()=>SebKeysStory.job(SebKeysStory.read(localStorage.getItem('seb-keys-story')),'tam-weather').state)).toBe('active');
 await event(page,{kind:'done',mission:'storm'});await face(page,'tam');await page.locator('#keys-talk').click();
 await expect(page.locator('[data-conversation=turn-in]')).toBeVisible();await page.locator('[data-conversation=turn-in]').click();
 await expect(page.locator('.keys-favour-complete')).toBeVisible();await expect(page.locator('[data-conversation=turn-in]')).toHaveCount(0);
 await page.locator('#keys-conversation-close').click();await page.reload();await page.waitForFunction(()=>window.SebKeysView);
 expect(await page.evaluate(()=>SebKeysView.story().counts.jobs)).toEqual([{id:'tam-weather',start:0,state:'done'}]);
 await page.locator('#keys-intro [data-open-logbook]').click();await expect(page.locator('#keys-logbook-jobs')).toContainText('Complete');
 expect(errors).toEqual([]);
});

test('every person aboard is talkable; gamepad navigation works and a blocked save never accepts a favour',async({page})=>{
 // Eleven conversations on the deck, each drawn at the window's size: about 45 seconds on a phone and 85 on a desktop
 // window on a fast machine, and longer on GitHub's runner.
 allow(180000);const errors=await open(page);await deck(page);
 for(const id of ['isa','tam','pip','marlow','wren','ade','bryn','cass','dov','effie','fen']){
  await face(page,id);await page.locator('#keys-talk').click();expect(await page.evaluate(()=>SebKeysView.conversation().person)).toBe(id);
  await expect(page.locator('#keys-conversation-choices button')).toHaveCount(2);await expect(page.locator('[data-conversation=accept]')).toBeVisible();
  await page.locator('#keys-conversation-choices button').first().click();await page.locator('#keys-conversation-close').click();
 }
 await face(page,'ade');
 await page.evaluate(()=>{window.npcPad={connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array(18).fill(0)};Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[npcPad]});dispatchEvent(new Event('gamepadconnected'));});
 await page.clock.runFor(100);await page.evaluate(()=>{npcPad.buttons[0]=1;});await page.clock.runFor(100);await page.evaluate(()=>{npcPad.buttons[0]=0;});await page.clock.runFor(100);
 await expect(page.locator('#keys-conversation')).toBeVisible();
 await page.evaluate(()=>{npcPad.buttons[13]=1;});await page.clock.runFor(50);await page.evaluate(()=>{npcPad.buttons[13]=0;});await page.clock.runFor(50);
 await expect(page.locator('[data-conversation=window]')).toBeFocused();
 await page.evaluate(()=>{npcPad.buttons[0]=1;});await page.clock.runFor(50);await page.evaluate(()=>{npcPad.buttons[0]=0;});await page.clock.runFor(50);
 await expect(page.locator('#keys-conversation-answer')).toContainText('quiet sky');
 const before=await page.evaluate(()=>localStorage.getItem('seb-keys-story'));
 await page.evaluate(()=>{const old=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='seb-keys-story')throw Error('full');return old.call(this,k,v);};});
 await page.locator('[data-conversation=accept]').click();await expect(page.locator('#keys-conversation-status')).toContainText("couldn't save");
 expect(await page.evaluate(()=>localStorage.getItem('seb-keys-story'))).toBe(before);
 await page.evaluate(()=>{npcPad.buttons[1]=1;});await page.clock.runFor(100);await page.evaluate(()=>{npcPad.buttons[1]=0;});await page.clock.runFor(100);
 await expect(page.locator('#keys-conversation')).toBeHidden();expect(await page.evaluate(()=>SebKeysView.state().paused)).toBe(false);
 expect(await page.evaluate(()=>document.querySelectorAll('[inert]').length)).toBe(0);expect(errors).toEqual([]);
});
