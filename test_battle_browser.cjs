// Battles on a world, part 2 (docs/BATTLES.md, "Seeing the battle"): battle.html in Chromium, drawing with WebGL, on a
// phone-sized and a desktop-sized screen. The valley and both armies are drawn, the commander's camera moves by keys,
// buttons, the wheel and a drag, a unit tapped is described in words, the battle pauses, and it ends with a winner.
const {test,expect}=require('@playwright/test');
const fs=require('fs');
const {SLOW}=require('./playwright.config.cjs');
const allow=ms=>test.setTimeout(ms*SLOW);

async function open(page,query='?seed=7'){
 const errors=[],asked=[];page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>{const u=new URL(r.url());if(!u.pathname.startsWith('/static/')&&u.pathname!=='/battle.html')asked.push(u.pathname);});
 await page.clock.install({time:new Date(2026,11,25,12,0)});
 await page.route(url=>url.origin==='http://seb.test'&&url.pathname==='/battle.html',route=>route.fulfill({contentType:'text/html',body:fs.readFileSync('battle.html','utf8')}));
 await page.route('http://seb.test/static/**',route=>{const file='static/'+new URL(route.request().url()).pathname.slice(8);
  return fs.existsSync(file)?route.fulfill({body:fs.readFileSync(file),contentType:file.endsWith('.css')?'text/css':file.endsWith('.js')?'text/javascript':'application/octet-stream'}):route.fulfill({status:404,body:''});});
 await page.goto('http://seb.test/battle.html'+query);
 await page.waitForFunction(()=>window.SebBattleView);await page.clock.runFor(100);
 return {errors,asked};
}
const view=page=>page.evaluate(()=>window.SebBattleView.state());

test('the valley and both armies are drawn: every soldier in ranks under its banner, in a handful of draw calls, and nothing is asked for',async({page})=>{
 allow(60000);
 const {errors,asked}=await open(page);const now=await view(page);
 expect(now).toMatchObject({seed:7,paused:false,speed:1,ended:false,still:true});
 // Five units a side: 20 + 20 militia, 8 heavy, 12 bulls and the rover; 24 + 24 walkers, 10 + 10 lancers and the tower.
 expect(now.scene).toMatchObject({units:10,banners:10,soldiers:130,byKind:{militia:40,heavy:8,bulls:12,rover:1,walkers:48,lancers:20,tower:1}});
 expect(now.scene.trees).toBeGreaterThan(20);expect(now.scene.calls).toBeLessThan(40);expect(now.scene.triangles).toBeLessThan(60000);
 await expect(page.locator('#battle-clock')).toHaveText(/^(10:00|9:59) left$/);
 await expect(page.locator('#battle-tally')).toHaveText('Starherd: 5 units standing · Hush: 5 units standing');
 await expect(page.locator('#battle-say')).toHaveText(/^The Starherd hold the near edge of the valley/);
 await expect(page.locator('#battle-over')).toBeHidden();await expect(page.locator('#battle-unit')).toBeHidden();
 await expect(page.locator('#battle-hint')).toHaveText('Drag to move across the field. Tap a unit to look at it.');
 if(process.env.SHOTS)await page.screenshot({path:`${process.env.SHOTS}/${test.info().project.name}-battle-start.png`});
 // Plain files only, and it's only a game: nothing else is fetched.
 expect(asked).toEqual([]);expect(errors).toEqual([]);
});

test("the commander's camera: keys move and turn it, the buttons and the wheel bring it closer, a drag moves the field, and it works while paused",async({page})=>{
 allow(90000);
 const {errors}=await open(page);const start=(await view(page)).camera;
 await page.locator('#battle-canvas').focus();
 // W goes up the field (towards the Hush, at smaller z), D to the right.
 await page.keyboard.down('w');await page.clock.runFor(500);await page.keyboard.up('w');
 let cam=(await view(page)).camera;expect(cam.z).toBeLessThan(start.z-20);expect(cam.x).toBeCloseTo(start.x,1);
 // The hint has done its work once the view has moved.
 await expect(page.locator('#battle-hint')).toBeHidden();
 await page.keyboard.down('d');await page.clock.runFor(500);await page.keyboard.up('d');
 expect((await view(page)).camera.x).toBeGreaterThan(start.x+20);
 // E turns it; + brings it closer.
 await page.keyboard.down('e');await page.clock.runFor(300);await page.keyboard.up('e');
 cam=(await view(page)).camera;expect(cam.yaw).toBeGreaterThan(.2);
 await page.keyboard.down('+');await page.clock.runFor(400);await page.keyboard.up('+');
 expect((await view(page)).camera.dist).toBeLessThan(cam.dist-20);
 // Paused, the battle's clock stops, and the view still moves. The buttons are reachable and work from the keyboard.
 await page.keyboard.press('p');await expect(page.locator('#battle-pause')).toHaveText('Resume');
 const held=(await view(page)).time;await page.clock.runFor(1000);expect((await view(page)).time).toBe(held);
 cam=(await view(page)).camera;
 await page.locator('#battle-further').focus();await page.keyboard.press('Enter');
 expect((await view(page)).camera.dist).toBeCloseTo(Math.min(520,cam.dist/.75),0);
 await page.locator('#battle-turn-left').focus();await page.keyboard.press('Enter');
 expect((await view(page)).camera.yaw).toBeCloseTo(cam.yaw-.35,2);
 // Every button is big enough for a thumb.
 for(const id of ['battle-turn-left','battle-closer','battle-further','battle-turn-right','battle-pause','battle-speed']){
  const box=await page.locator('#'+id).boundingBox();expect(box.width).toBeGreaterThanOrEqual(44);expect(box.height).toBeGreaterThanOrEqual(44);}
 // The wheel, and a drag: dragging the field down the screen moves the view up the field.
 const box=await page.locator('#battle-canvas').boundingBox(),mid={x:box.x+box.width/2,y:box.y+box.height*.55};
 await page.mouse.move(mid.x,mid.y);cam=(await view(page)).camera;await page.mouse.wheel(0,-300);
 expect((await view(page)).camera.dist).toBeLessThan(cam.dist);
 await page.evaluate(()=>window.SebBattleView.camera.turn(-window.SebBattleView.camera.state.yaw));cam=(await view(page)).camera;
 await page.mouse.down();await page.mouse.move(mid.x,mid.y+140,{steps:5});await page.mouse.up();
 expect((await view(page)).camera.z).toBeLessThan(cam.z-8);
 await page.keyboard.press('p');await expect(page.locator('#battle-pause')).toHaveText('Pause');
 await page.locator('#battle-speed').click();await expect(page.locator('#battle-speed')).toHaveText('Speed 2×');expect((await view(page)).speed).toBe(2);
 expect(errors).toEqual([]);
});

test('a unit tapped is described in words: what it is, how many are left, how steady it is and what it is doing; Close puts the card away',async({page})=>{
 allow(60000);
 const {errors}=await open(page);await page.keyboard.press('p');
 // The opening view takes in the Starherd's whole line on a wide screen: every one of its units is on the screen.
 const first=await view(page),wide=page.viewportSize().width>page.viewportSize().height;
 if(wide)for(const u of first.units.filter(u=>u.side==='starherd')){const p=await page.evaluate(id=>window.SebBattleView.where(id),u.id);
  expect(p.x).toBeGreaterThan(0);expect(p.x).toBeLessThan(page.viewportSize().width);expect(p.y).toBeLessThan(page.viewportSize().height);}
 // On a tall phone the line is wider than the screen, so the view is moved to the militia first.
 const militia=first.units.find(u=>u.kind==='militia');
 await page.evaluate(u=>window.SebBattleView.camera.lookAt(u.x,u.z-20),militia);await page.clock.runFor(100);
 const at=await page.evaluate(id=>window.SebBattleView.where(id),militia.id);
 await page.mouse.click(at.x,at.y);await page.clock.runFor(100);
 expect((await view(page)).selected).toBe(militia.id);
 await expect(page.locator('#battle-unit')).toBeVisible();await expect(page.locator('#battle-hint')).toBeHidden();
 await expect(page.locator('#battle-unit-name')).toHaveText('Starherd militia (the Starherd)');
 await expect(page.locator('#battle-unit-state')).toHaveText('20 of 20 left · Morale 70: steady');
 await expect(page.locator('#battle-unit-doing')).toHaveText(/^It's (attacking|on the march|holding its ground|waiting)\.$/);
 if(process.env.SHOTS)await page.screenshot({path:`${process.env.SHOTS}/${test.info().project.name}-battle-unit.png`});
 // The card never covers the view's buttons.
 const card=await page.locator('#battle-unit').boundingBox(),pad=await page.locator('.battle-camera').boundingBox();
 expect(card.y+card.height<=pad.y||card.x>=pad.x+pad.width||card.x+card.width<=pad.x).toBe(true);
 await page.locator('#battle-unit-close').click();await page.clock.runFor(100);
 await expect(page.locator('#battle-unit')).toBeHidden();expect((await view(page)).selected).toBe(null);
 // Open ground is no unit.
 const box=await page.locator('#battle-canvas').boundingBox();await page.mouse.click(box.x+6,box.y+box.height*.6);await page.clock.runFor(100);
 expect((await view(page)).selected).toBe(null);
 expect(errors).toEqual([]);
});

test('the battle plays out: units fight, waver and rout, fire is drawn, and it ends with a winner and another battle on offer',async({page})=>{
 allow(120000);
 const {errors}=await open(page);
 await page.clock.runFor(3000);const early=await view(page);expect(early.time).toBeGreaterThan(2);
 // The Starherd have been ordered forward by the standing plan: their line has moved up the field.
 const z0=300-60,front=Math.min(...early.units.filter(u=>u.side==='starherd').map(u=>u.z));expect(front).toBeLessThan(z0-5);
 // Played on by the rules till fire is exchanged (the page draws whatever the rules have reached).
 const shots=await page.evaluate(()=>{const v=window.SebBattleView,b=v.battle;let seen=0;
  for(let i=0;i<1500&&!seen;i++){window.SebKeysBattleView.standingPlan(b);b.step(.1);
   seen=b.state.units.some(u=>u.side==='starherd'&&window.SebKeysBattle.KINDS[u.kind].range>0&&!u.engaged&&b.state.units.some(e=>e.side==='hush'&&e.state!=='gone'&&Math.hypot(e.x-u.x,e.z-u.z)<=window.SebKeysBattle.KINDS[u.kind].range))?1:0;}
  return seen;});
 expect(shots).toBe(1);await page.keyboard.press('p');await page.clock.runFor(100);
 expect((await view(page)).scene.shots).toBeGreaterThan(0);
 if(process.env.SHOTS)await page.screenshot({path:`${process.env.SHOTS}/${test.info().project.name}-battle-fire.png`});
 // And on to the end.
 await page.evaluate(()=>{const b=window.SebBattleView.battle;for(let i=0;i<7000&&!b.state.ended;i++){window.SebKeysBattleView.standingPlan(b);b.step(.1);}});
 await page.keyboard.press('p');await page.clock.runFor(200);
 const end=await view(page);expect(end.ended).toBe(true);expect(['starherd','hush']).toContain(end.winner);
 await expect(page.locator('#battle-over')).toBeVisible();
 await expect(page.locator('#battle-over-title')).toHaveText(end.winner==='starherd'?'The Starherd hold the valley':'The Hush hold the valley');
 await expect(page.locator('#battle-again')).toBeFocused();
 // Another battle is a new one, from its start.
 await page.locator('#battle-again').click();await page.clock.runFor(100);
 const next=await view(page);expect(next.ended).toBe(false);expect(next.seed).not.toBe(7);
 // ...and so is the one after it, though the address asks for battle 7 (it used to go back and forth between 7 and 8).
 await page.evaluate(()=>document.getElementById('battle-again').click());const third=(await view(page)).seed;expect([7,next.seed]).not.toContain(third);await page.clock.runFor(100);
 expect(next.time).toBeLessThan(10);
 await expect(page.locator('#battle-over')).toBeHidden();expect(next.scene.units).toBe(10);
 expect(errors).toEqual([]);
});

test("with motion on, a unit on the march is marching in every frame drawn, not one in six",async({browser})=>{
 allow(60000);
 const page=await browser.newPage({reducedMotion:'no-preference',viewport:{width:640,height:400}});
 const {errors}=await open(page);await page.clock.runFor(1000);
 // Every unit of the Starherd is on its way to the Hush, so in each of these frames all five are.
 const militia=(await view(page)).units.find(u=>u.kind==='militia').id,seen=[],drawn=[];for(let i=0;i<8;i++){await page.clock.runFor(17);const now=await view(page);seen.push(now.scene.marching);drawn.push(now.scene.at.find(u=>u.id===militia));expect(now.still).toBe(false);}
 expect(Math.min(...seen)).toBeGreaterThanOrEqual(5);
 // And it's drawn a little further on in each of them.
 for(let i=1;i<drawn.length;i++)expect(Math.hypot(drawn[i].x-drawn[i-1].x,drawn[i].z-drawn[i-1].z)).toBeGreaterThan(0);
 expect(errors).toEqual([]);await page.close();
});

test('on phones either way up and on tablets, what is happening never covers a button, the clock or the unit looked at',async({page})=>{
 allow(120000);
 for(const [width,height] of [[320,568],[390,844],[844,390],[667,375],[640,480],[700,500],[601,900],[768,1024],[820,1180],[960,540]]){
  await page.setViewportSize({width,height});await open(page);await page.keyboard.press('p');
  // With no unit looked at, what's happening is there to read, and every button can be pressed.
  await expect(page.locator('#battle-say')).toHaveCSS('opacity','1');
  for(const id of ['battle-pause','battle-speed'])expect(await page.evaluate(id=>{const r=document.getElementById(id).getBoundingClientRect();return document.elementFromPoint(r.left+r.width/2,r.top+r.height/2).id;},id)).toBe(id);
  await page.evaluate(()=>{const v=window.SebBattleView,u=v.battle.state.units.find(u=>u.kind==='militia');v.camera.lookAt(u.x,u.z);});await page.clock.runFor(100);
  const at=await page.evaluate(()=>window.SebBattleView.where(window.SebBattleView.battle.state.units.find(u=>u.kind==='militia').id));
  await page.evaluate(at=>{const c=document.getElementById('battle-canvas');for(const type of ['pointerdown','pointerup'])c.dispatchEvent(new PointerEvent(type,{pointerId:1,clientX:at.x,clientY:at.y,bubbles:true}));},at);
  await page.clock.runFor(100);await expect(page.locator('#battle-unit')).toBeVisible();
  const over=await page.evaluate(()=>{const boxes=[...document.querySelectorAll('#battle-say,#battle-unit,.battle-camera,#battle-clock,#battle-tally,#battle-pause,#battle-speed,.battle-top .battle-link')].filter(e=>getComputedStyle(e).opacity!=='0').map(e=>[e.id||e.className,e.getBoundingClientRect()]),out=[];
   boxes.forEach(([a,p],i)=>{for(const [b,q] of boxes.slice(i+1))if(Math.min(p.right,q.right)-Math.max(p.left,q.left)>1&&Math.min(p.bottom,q.bottom)-Math.max(p.top,q.top)>1)out.push(a+' and '+b);});return out;});
  expect(over,width+' by '+height).toEqual([]);
 }
});

test("the browser's own shortcuts are left alone: Ctrl, Cmd or Alt with a key neither moves the view nor is blocked",async({page})=>{
 const {errors}=await open(page);const before=(await view(page)).camera;
 const blocked=await page.evaluate(()=>{const out=[];for(const mod of ['ctrlKey','metaKey','altKey'])for(const key of ['+','-','=','s','d','p','ArrowLeft']){const e=new KeyboardEvent('keydown',{key,[mod]:true,bubbles:true,cancelable:true});dispatchEvent(e);if(e.defaultPrevented)out.push(mod+' '+key);}return out;});
 expect(blocked).toEqual([]);await page.clock.runFor(300);const now=await view(page);expect(now.camera).toEqual(before);expect(now.paused).toBe(false);expect(errors).toEqual([]);
});

test("the start card's way to the battle is big enough for a thumb",async({page})=>{
 await page.route('http://seb.test/',route=>route.fulfill({contentType:'text/html',body:`<!doctype html><link rel="stylesheet" href="static/tokens.css"><link rel="stylesheet" href="static/keys/play.css">${fs.readFileSync('index.html','utf8').match(/<p class="keys-battle-link">.*?<\/p>/)[0]}`}));
 await page.route('http://seb.test/static/**',route=>{const file='static/'+new URL(route.request().url()).pathname.slice(8);return fs.existsSync(file)?route.fulfill({body:fs.readFileSync(file),contentType:'text/css'}):route.fulfill({status:404,body:''});});
 await page.goto('http://seb.test/');const box=await page.locator('.keys-battle-link a').boundingBox();
 expect(box.height).toBeGreaterThanOrEqual(44);expect(box.width).toBeGreaterThanOrEqual(44);
});
