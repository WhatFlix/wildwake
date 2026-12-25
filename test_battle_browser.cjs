// Battles on a world, part 2 (docs/BATTLES.md, "Seeing the battle"): battle.html in Chromium, drawing with WebGL, on a
// phone-sized and a desktop-sized screen. The valley and both armies are drawn, the commander's camera moves by keys,
// buttons, the wheel and a drag, a unit tapped is described in words, the battle pauses, and it ends with a winner.
// Part 3 ("Giving orders"): the Starherd take orders by touch and mouse, by the keyboard and by a controller.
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
 expect(now).toMatchObject({seed:7,paused:false,auto:false,speed:1,ended:false,still:true});
 // Five units a side: 20 + 20 militia, 8 heavy, 12 bulls and the rover; 24 + 24 walkers, 10 + 10 lancers and the tower.
 expect(now.scene).toMatchObject({units:10,banners:10,soldiers:130,byKind:{militia:40,heavy:8,bulls:12,rover:1,walkers:48,lancers:20,tower:1}});
 expect(now.scene.trees).toBeGreaterThan(20);expect(now.scene.calls).toBeLessThan(40);expect(now.scene.triangles).toBeLessThan(60000);
 await expect(page.locator('#battle-clock')).toHaveText(/^(10:00|9:59) left$/);
 await expect(page.locator('#battle-tally')).toHaveText('Starherd: 5 units standing · Hush: 5 units standing');
 await expect(page.locator('#battle-say')).toHaveText(/^You command the Starherd, at the near edge\./);
 await expect(page.locator('#battle-over')).toBeHidden();await expect(page.locator('#battle-unit')).toBeHidden();
 await expect(page.locator('#battle-hint')).toHaveText('Tap one of your units, then where it should go. Drag to move across the field.');
 if(process.env.SHOTS)await page.screenshot({path:`${process.env.SHOTS}/${test.info().project.name}-battle-start.png`});
 // What's said never lies over the buttons at the top, on a phone or a desktop, however the buttons wrap: it has its
 // own line under them (CI's fonts are wider than a developer's, and wrap them onto another row).
 const said=await page.locator('#battle-say').boundingBox();
 for(const id of ['battle-pause','battle-speed','battle-auto']){const b=await page.locator('#'+id).boundingBox();
  expect(said.y>=b.y+b.height||said.x>=b.x+b.width||said.x+said.width<=b.x).toBe(true);}
 const back=await page.locator('.battle-top .battle-link').boundingBox();expect(said.y>=back.y+back.height||said.x>=back.x+back.width||said.x+said.width<=back.x).toBe(true);
 // Even with the buttons' words much wider, as another font or a larger text size would make them.
 await page.addStyleTag({content:'.battle-page button,.battle-link{letter-spacing:.35em}'});
 const wide=await page.locator('#battle-say').boundingBox();
 for(const sel of ['#battle-pause','#battle-speed','#battle-auto','.battle-top .battle-link','#battle-tally','#battle-clock']){const b=await page.locator(sel).boundingBox();
  expect(wide.y>=b.y+b.height-1||wide.x>=b.x+b.width||wide.x+wide.width<=b.x,sel).toBe(true);}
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
 for(const id of ['battle-turn-left','battle-closer','battle-further','battle-turn-right','battle-pause','battle-speed','battle-auto']){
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
 await expect(page.locator('#battle-unit-name')).toHaveText('1. Starherd militia (the Starherd)');
 await expect(page.locator('#battle-unit-state')).toHaveText('20 of 20 left · Morale 70: steady');
 await expect(page.locator('#battle-unit-doing')).toHaveText("It's holding its ground.");
 // One of your own has its orders on the card; Rally shows only for a unit that has broken.
 await expect(page.locator('#battle-hold')).toBeVisible();await expect(page.locator('#battle-retreat')).toBeVisible();await expect(page.locator('#battle-rally')).toBeHidden();
 if(process.env.SHOTS)await page.screenshot({path:`${process.env.SHOTS}/${test.info().project.name}-battle-unit.png`});
 // The card never covers the view's buttons.
 const card=await page.locator('#battle-unit').boundingBox(),pad=await page.locator('.battle-camera').boundingBox();
 expect(card.y+card.height<=pad.y||card.x>=pad.x+pad.width||card.x+card.width<=pad.x).toBe(true);
 await page.locator('#battle-unit-close').click();await page.clock.runFor(100);
 await expect(page.locator('#battle-unit')).toBeHidden();expect((await view(page)).selected).toBe(null);
 // One of the Hush can be looked at too, and has no orders to give; open ground with nothing chosen is no unit.
 const tower=first.units.find(u=>u.kind==='tower');
 await page.evaluate(u=>{const c=window.SebBattleView.camera;c.lookAt(u.x,u.z+20);c.zoom(.5);},tower);await page.clock.runFor(100);
 const far=await page.evaluate(id=>window.SebBattleView.where(id),tower.id);await page.mouse.click(far.x,far.y);await page.clock.runFor(100);
 expect((await view(page)).selected).toBe(tower.id);
 await expect(page.locator('#battle-unit-name')).toHaveText('Refractor tower (the Hush)');await expect(page.locator('#battle-orders')).toBeHidden();
 const bare=await page.evaluate(u=>window.SebBattleView.spot(u.x+22,u.z+28),tower);await page.mouse.click(bare.x,bare.y);await page.clock.runFor(100);
 expect((await view(page)).selected).toBe(null);await expect(page.locator('#battle-unit')).toBeHidden();
 expect(errors).toEqual([]);
});

test('with Auto on the battle plays out by itself: units fight, waver and rout, fire is drawn, and it ends with a winner and another battle on offer',async({page})=>{
 allow(120000);
 const {errors}=await open(page,'?seed=7&auto');
 expect((await view(page)).auto).toBe(true);await expect(page.locator('#battle-auto')).toHaveText('Auto: on');
 await expect(page.locator('#battle-say')).toHaveText(/^The Starherd hold the near edge of the valley/);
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

// Part 3 (docs/BATTLES.md, "Giving orders").
test('by touch and mouse: tap one of your units to choose it, the ground to march it there, an enemy to go for it; the card holds, falls back and rallies',async({page})=>{
 allow(120000);
 const {errors}=await open(page);await page.keyboard.press('p');
 const first=await view(page),heavy=first.units.find(u=>u.kind==='heavy'),bulls=first.units.find(u=>u.kind==='bulls');
 // Without Auto the Starherd wait on their orders: nobody has moved off.
 expect(first.units.filter(u=>u.side==='starherd').every(u=>u.order==='hold')).toBe(true);
 const tap=async(x,z)=>{const p=await page.evaluate(([x,z])=>window.SebBattleView.spot(x,z),[x,z]);await page.mouse.click(p.x,p.y);await page.clock.runFor(100);return view(page);};
 await page.evaluate(u=>window.SebBattleView.camera.lookAt(u.x,u.z-30),heavy);await page.clock.runFor(100);
 let now=await tap(heavy.x,heavy.z+1);expect(now.selected).toBe(heavy.id);
 await expect(page.locator('#battle-say')).toHaveText('Heavy weapons team chosen. The ground marches them there; an enemy, they go for it.');
 // The ground ahead: a march there, said back, with a line drawn to where they're bound. The unit stays chosen.
 now=await tap(heavy.x+15,heavy.z-50);
 expect(now.units.find(u=>u.id===heavy.id).order).toBe('move');expect(now.selected).toBe(heavy.id);expect(now.scene).toMatchObject({order:true,chosen:true});
 await expect(page.locator('#battle-say')).toHaveText('Heavy weapons team: march there.');await expect(page.locator('#battle-unit-doing')).toHaveText("It's on the march.");
 if(process.env.SHOTS)await page.screenshot({path:`${process.env.SHOTS}/${test.info().project.name}-battle-order.png`});
 // Another of your own: tapping it chooses it, and is no order to the first.
 now=await tap(bulls.x,bulls.z+1);expect(now.selected).toBe(bulls.id);expect(now.units.find(u=>u.id===heavy.id).order).toBe('move');
 // An enemy: the bulls, who only fight hand to hand, charge; the heavy team, who shoot, attack.
 const walkers=now.units.find(u=>u.kind==='walkers');
 await page.evaluate(u=>{const c=window.SebBattleView.camera;c.lookAt(u.x,u.z+20);c.zoom(.6);},walkers);await page.clock.runFor(100);
 now=await tap(walkers.x,walkers.z-1);
 expect(now.units.find(u=>u.id===bulls.id)).toMatchObject({order:'charge',target:walkers.id});
 await expect(page.locator('#battle-say')).toHaveText('Freed bulls: charge the Shard-walkers.');await expect(page.locator('#battle-unit-doing')).toHaveText("It's charging the Shard-walkers.");
 // The card's buttons: Hold and Fall back; a unit that hasn't broken has no one to rally, and Rally isn't offered.
 await page.locator('#battle-hold').click();expect((await view(page)).units.find(u=>u.id===bulls.id).order).toBe('hold');
 await expect(page.locator('#battle-say')).toHaveText('Freed bulls: hold here.');
 await page.locator('#battle-retreat').click();expect((await view(page)).units.find(u=>u.id===bulls.id).order).toBe('retreat');
 await expect(page.locator('#battle-rally')).toBeHidden();
 // Broken, it takes only a rally, and says why anything else is refused; too near the enemy, it can't rally yet.
 await page.evaluate(id=>{const b=window.SebBattleView.battle,u=b.state.units.find(x=>x.id===id);u.state='routing';u.morale=5;u.order={kind:'retreat'};u.x=0;u.z=250;},bulls.id);
 await page.clock.runFor(100);await expect(page.locator('#battle-rally')).toBeVisible();await expect(page.locator('#battle-hold')).toBeHidden();
 await page.keyboard.press('h');await expect(page.locator('#battle-say')).toHaveText('Freed bulls are running. Only a rally will bring them back.');
 await page.locator('#battle-rally').click();expect((await view(page)).units.find(u=>u.id===bulls.id).order).toBe('rally');
 await expect(page.locator('#battle-say')).toHaveText('Freed bulls: rally.');
 expect(errors).toEqual([]);
});

test('by the keyboard: 1 to 5 choose a unit and bring it into view, [ and ] the one before and the next, Enter orders to the mark, H R hold and fall back, Escape lets go',async({page})=>{
 allow(120000);
 const {errors}=await open(page);await page.keyboard.press('p');await page.locator('#battle-canvas').focus();
 const first=await view(page),mine=first.units.filter(u=>u.side==='starherd');expect(first.mark).toBe(false);expect(first.scene.mark).toBe(false);
 await page.keyboard.press('3');await page.clock.runFor(100);
 let now=await view(page);expect(now.selected).toBe(mine[2].id);expect(now.mark).toBe(true);expect(now.scene.mark).toBe(true);
 await expect(page.locator('#battle-unit-name')).toHaveText('3. Heavy weapons team (the Starherd)');
 // The view has gone to it: it looks at a point just ahead of the unit.
 expect(now.camera.x).toBeCloseTo(mine[2].x,0);expect(now.camera.z).toBeCloseTo(mine[2].z-25,0);
 await page.keyboard.press(']');await page.clock.runFor(50);expect((await view(page)).selected).toBe(mine[3].id);
 await page.keyboard.press('[');await page.keyboard.press('[');await page.clock.runFor(50);expect((await view(page)).selected).toBe(mine[1].id);
 await page.keyboard.press('9');await page.clock.runFor(50);expect((await view(page)).selected).toBe(mine[1].id);
 // Move the view up the field and press Enter: the unit marches to the mark.
 await page.keyboard.down('w');await page.clock.runFor(600);await page.keyboard.up('w');
 const cam=(await view(page)).camera;await page.keyboard.press('Enter');await page.clock.runFor(50);
 now=await view(page);expect(now.units.find(u=>u.id===mine[1].id).order).toBe('move');
 const bound=await page.evaluate(id=>{const u=window.SebBattleView.battle.state.units.find(x=>x.id===id);return {x:u.order.x,z:u.order.z};},mine[1].id);
 expect(bound.x).toBeCloseTo(cam.x,0);expect(bound.z).toBeCloseTo(cam.z,0);
 // The mark over an enemy: Enter is an attack on it.
 const lancers=now.units.find(u=>u.kind==='lancers');
 await page.evaluate(u=>window.SebBattleView.camera.lookAt(u.x,u.z-2),lancers);await page.keyboard.press('Enter');await page.clock.runFor(50);
 expect((await view(page)).units.find(u=>u.id===mine[1].id)).toMatchObject({order:'attack',target:lancers.id});
 await expect(page.locator('#battle-say')).toHaveText('Starherd militia: attack the Hush lancers.');
 await page.keyboard.press('h');expect((await view(page)).units.find(u=>u.id===mine[1].id).order).toBe('hold');
 await page.keyboard.press('r');expect((await view(page)).units.find(u=>u.id===mine[1].id).order).toBe('retreat');
 await page.keyboard.press('y');await expect(page.locator('#battle-say')).toHaveText("Starherd militia haven't broken: there's no one to rally.");
 // With no unit chosen, Enter chooses the one under the mark; Escape lets it go. A tap puts the mark away.
 await page.keyboard.press('Escape');await page.clock.runFor(50);expect((await view(page)).selected).toBe(null);
 await page.evaluate(u=>window.SebBattleView.camera.lookAt(u.x,u.z+1),mine[4]);await page.keyboard.press('Enter');await page.clock.runFor(50);
 expect((await view(page)).selected).toBe(mine[4].id);
 // The order buttons are reached by Tab and work from the keyboard.
 await page.locator('#battle-hold').focus();await page.keyboard.press('Enter');expect((await view(page)).units.find(u=>u.id===mine[4].id).order).toBe('hold');
 expect(errors).toEqual([]);
});

test('by a controller: the sticks move and turn the view, L1 and R1 choose a unit, × orders to the mark, □ ○ △ hold, fall back and rally, Options pauses',async({page})=>{
 allow(120000);
 const {errors}=await open(page);
 await page.evaluate(()=>{window.pad={connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array(18).fill(0)};Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[window.pad]});});
 await page.clock.runFor(100);
 const press=async i=>{await page.evaluate(i=>{window.pad.buttons[i]=1;},i);await page.clock.runFor(60);await page.evaluate(i=>{window.pad.buttons[i]=0;},i);await page.clock.runFor(60);return view(page);};
 // Options (9) pauses; the view still moves while paused.
 let now=await press(9);expect(now.paused).toBe(true);await expect(page.locator('#battle-pause')).toHaveText('Resume');
 const mine=now.units.filter(u=>u.side==='starherd'),start=now.camera;
 // R1 (5) chooses the first unit, and again the next; L1 (4) goes back.
 now=await press(5);expect(now.selected).toBe(mine[0].id);expect(now.mark).toBe(true);
 now=await press(5);expect(now.selected).toBe(mine[1].id);now=await press(4);expect(now.selected).toBe(mine[0].id);
 // The left stick pushed up moves the view up the field; the right stick turns it and brings it closer.
 await page.evaluate(()=>{window.pad.axes[1]=-1;});await page.clock.runFor(500);await page.evaluate(()=>{window.pad.axes[1]=0;});
 now=await view(page);expect(now.camera.z).toBeLessThan(mine[0].z-25-20);
 await page.evaluate(()=>{window.pad.axes[2]=1;});await page.clock.runFor(300);await page.evaluate(()=>{window.pad.axes[2]=0;});
 expect((await view(page)).camera.yaw).toBeGreaterThan(.2);
 const before=(await view(page)).camera.dist;await page.evaluate(()=>{window.pad.axes[3]=-1;});await page.clock.runFor(300);await page.evaluate(()=>{window.pad.axes[3]=0;});
 expect((await view(page)).camera.dist).toBeLessThan(before-10);
 // × (0) orders the chosen unit to the mark; □ (2) holds; ○ (1) falls back; △ (3) rallies (refused: it hasn't broken).
 now=await press(0);expect(now.units.find(u=>u.id===mine[0].id).order).toBe('move');
 await expect(page.locator('#battle-say')).toHaveText('Starherd militia: march there.');
 now=await press(2);expect(now.units.find(u=>u.id===mine[0].id).order).toBe('hold');
 now=await press(1);expect(now.units.find(u=>u.id===mine[0].id).order).toBe('retreat');
 await press(3);await expect(page.locator('#battle-say')).toHaveText("Starherd militia haven't broken: there's no one to rally.");
 now=await press(9);expect(now.paused).toBe(false);
 expect(start).toBeTruthy();expect(errors).toEqual([]);
});

test('Auto hands the Starherd to their standing plan and takes them back, and an order to a unit hand to hand says why it is refused',async({page})=>{
 allow(90000);
 const {errors}=await open(page);
 await expect(page.locator('#battle-auto')).toHaveText('Auto: off');await expect(page.locator('#battle-auto')).toHaveAttribute('aria-pressed','false');
 await page.clock.runFor(1500);let now=await view(page);expect(now.units.filter(u=>u.side==='starherd').every(u=>u.order==='hold')).toBe(true);
 await page.locator('#battle-auto').click();await page.clock.runFor(500);
 now=await view(page);expect(now.auto).toBe(true);await expect(page.locator('#battle-auto')).toHaveAttribute('aria-pressed','true');
 expect(now.units.filter(u=>u.side==='starherd').every(u=>u.order!=='hold')).toBe(true);
 await expect(page.locator('#battle-say')).toHaveText('The Starherd fight on their own plan now.');
 await page.locator('#battle-auto').click();await expect(page.locator('#battle-say')).toHaveText('Auto is off. The Starherd keep the orders they have till you give them new ones.');
 // A unit hand to hand takes only a hold or a fall back.
 await page.keyboard.press('p');
 const ids=await page.evaluate(()=>{const b=window.SebBattleView.battle,u=b.state.units.find(x=>x.kind==='bulls'),e=b.state.units.find(x=>x.kind==='walkers');u.engaged=e.id;e.engaged=u.id;return {u:u.id,e:e.id};});
 await page.locator('#battle-canvas').focus();await page.keyboard.press('4');await page.clock.runFor(50);
 await expect(page.locator('#battle-unit-doing')).toHaveText('Fighting hand to hand with the Shard-walkers.');
 await page.evaluate(()=>window.SebBattleView.camera.lookAt(-100,200));await page.keyboard.press('Enter');
 await expect(page.locator('#battle-say')).toHaveText('Freed bulls are fighting hand to hand: they can only hold or fall back.');
 expect(ids.u).toBeTruthy();expect(errors).toEqual([]);
});

test("with motion on, a unit on the march is marching in every frame drawn, not one in six",async({browser})=>{
 allow(60000);
 const page=await browser.newPage({reducedMotion:'no-preference',viewport:{width:640,height:400}});
 // With Auto on, so the Starherd march without waiting on orders.
 const {errors}=await open(page,'?seed=7&auto');await page.clock.runFor(1000);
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
  const over=await page.evaluate(()=>{const boxes=[...document.querySelectorAll('#battle-say,#battle-unit,.battle-camera,#battle-clock,#battle-tally,#battle-pause,#battle-speed,#battle-auto,.battle-top .battle-link')].filter(e=>getComputedStyle(e).opacity!=='0').map(e=>[e.id||e.className,e.getBoundingClientRect()]),out=[];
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
// What the review of part 3's first half found (25 December 2026).
const press=(page,key)=>page.keyboard.press(key);
const setUnit=(page,kind,change)=>page.evaluate(([kind,change])=>{const s=window.SebBattleView.battle.state.units,u=s.find(x=>x.kind===kind);Object.assign(u,change);
 if(change.engaged){const e=s.find(x=>x.kind==='walkers');u.engaged=e.id;e.engaged=u.id;}},[kind,change]);

// The sizes with a short side of about 300 are a phone held sideways with the game's own bar above the battle.
test("on a small phone held upright the card says what an order did to Auto, and one unit's refusal is never on another's card",async({page})=>{
 allow(60000);await page.setViewportSize({width:375,height:667});const {errors}=await open(page,'?seed=7&auto');await press(page,'p');
 const note=page.locator('#battle-unit-note');await press(page,'3');await press(page,'r');await page.clock.runFor(50);
 await expect(note).toBeVisible();await expect(note).toHaveText('Heavy weapons team: fall back. Auto is off now, and the rest keep the orders they have.');
 await page.locator('#battle-auto').click();await page.clock.runFor(50);await expect(note).toHaveText('The Starherd fight on their own plan now.');
 // Refused, then let go, and a unit of the Hush looked at while the refusal would still be showing.
 await press(page,'y');await page.clock.runFor(50);await expect(note).toHaveText(/haven't broken/);await press(page,'Escape');
 await page.evaluate(()=>{const v=window.SebBattleView,u=v.battle.state.units.find(x=>x.kind==='tower');v.camera.lookAt(u.x,u.z);});await page.locator('#battle-canvas').focus();await press(page,'Enter');await page.clock.runFor(50);
 await expect(page.locator('#battle-unit-name')).toHaveText('Refractor tower (the Hush)');await expect(note).toBeHidden();await expect(page.locator('#battle-unit-doing')).toBeVisible();
 expect(errors).toEqual([]);
});

for(const [held,sizes] of [['upright',[[320,507],[320,568],[360,579],[375,667],[390,720],[390,844]]],['sideways',[[601,340],[640,299],[640,360],[667,314],[667,375],[844,329],[844,390],[932,369]]]])
test(`on every phone held ${held}, each of the chosen unit's orders can be pressed all over, and a refused one says why where it can be read`,async({page})=>{
 // Only the buttons and words are looked at, so the field isn't drawn: drawing it at every size takes minutes.
 await page.addInitScript(()=>{HTMLCanvasElement.prototype.getContext=()=>null;});
 allow(60000);await open(page);await page.evaluate(()=>document.getElementById('battle-failed').remove());await press(page,'p');const wrong=[];
 for(const [width,height] of sizes){
  await page.setViewportSize({width,height});
  for(const [key,kind,change] of [['3','heavy',{state:'formed',engaged:null}],['3','heavy',{state:'routing',engaged:null}],['3','heavy',{state:'formed',engaged:true}],['5','rover',{state:'formed',engaged:true}]]){
   await setUnit(page,kind,change);await press(page,'Escape');await press(page,key);await page.clock.runFor(50);
   const look=()=>page.evaluate(()=>{
    const out=[],shown=e=>e.getClientRects().length&&getComputedStyle(e).opacity!=='0';
    for(const e of document.querySelectorAll('.battle-page button,.battle-page a')){if(!shown(e))continue;const r=e.getBoundingClientRect();let miss=0;
     for(let x=r.left+4;x<=r.right-4;x+=8)for(let y=r.top+4;y<=r.bottom-4;y+=8)if(document.elementFromPoint(x,y)!==e)miss++;if(miss)out.push(e.id+' covered');}
    const boxes=[...document.querySelectorAll('#battle-say,#battle-unit,.battle-camera,#battle-clock,#battle-tally,.battle-actions button,.battle-actions a')].filter(shown).map(e=>[e.id||e.className,e.getBoundingClientRect()]);
    boxes.forEach(([a,p],i)=>{if(p.left<0||p.top<0||p.right>innerWidth||p.bottom>innerHeight)out.push(a+' off the screen');
     for(const [b,q] of boxes.slice(i+1))if(Math.min(p.right,q.right)-Math.max(p.left,q.left)>1&&Math.min(p.bottom,q.bottom)-Math.max(p.top,q.top)>1)out.push(a+' and '+b);});
    const read=[...document.querySelectorAll('#battle-say,#battle-unit-note')].filter(shown).map(e=>e.textContent);
    return {out,read};});
   const where=`${width} by ${height}, ${kind} ${JSON.stringify(change)}`;
   const first=(await look()).out;if(first.length)wrong.push(where+': '+first);
   // A rally is refused to a unit that hasn't broken, and a hold to one that has.
   await press(page,change.state==='routing'?'h':'y');await page.clock.runFor(50);
   const now=await look();if(now.out.length)wrong.push(where+', refused: '+now.out);
   expect(now.read.join(' '),where).toMatch(change.state==='routing'?/running\. Only a rally/:/hand to hand: (they|it) can only|haven't broken/);
   await setUnit(page,kind,{state:'formed',engaged:null});
  }
 }
 expect(wrong).toEqual([]);
});

test("an order given with Auto on is kept: it turns Auto off and says so, and a refused one leaves Auto on",async({page})=>{
 allow(60000);const {errors}=await open(page,'?seed=7&auto');await page.clock.runFor(500);
 await page.locator('#battle-canvas').focus();await press(page,'1');await press(page,'y');expect((await view(page)).auto).toBe(true);
 const id=(await view(page)).selected,rest=now=>now.units.filter(u=>u.side==='starherd'&&u.id!==id).map(u=>u.order),before=rest(await view(page));
 await press(page,'r');await expect(page.locator('#battle-say')).toHaveText('Starherd militia: fall back. Auto is off now, and the rest keep the orders they have.');
 await expect(page.locator('#battle-auto')).toHaveText('Auto: off');await page.clock.runFor(1000);
 const now=await view(page);expect(now.auto).toBe(false);expect(now.units.find(u=>u.id===id).order).toBe('retreat');expect(rest(now)).toEqual(before);expect(errors).toEqual([]);
});

test('only the main mouse button gives orders: a right or middle click neither chooses a unit nor sends it anywhere',async({page})=>{
 const {errors}=await open(page);await press(page,'p');await press(page,'3');await page.clock.runFor(50);
 const spot=await page.evaluate(()=>{const c=window.SebBattleView.camera.state;return window.SebBattleView.spot(c.x+10,c.z-10);});
 const order=async()=>{const now=await view(page);return now.units.find(u=>u.id===now.selected).order;};
 for(const button of ['right','middle']){await page.mouse.click(spot.x,spot.y,{button});await page.clock.runFor(50);expect(await order(),button).toBe('hold');}
 await page.mouse.click(spot.x,spot.y);await page.clock.runFor(50);expect(await order()).toBe('move');expect(errors).toEqual([]);
});

test('[ and ] choose units where they are typed with AltGr or Option, and a unit keeps its number when another is lost',async({page})=>{
 const {errors}=await open(page);await press(page,'p');await press(page,'1');
 const mine=(await view(page)).units.filter(u=>u.side==='starherd').map(u=>u.id);
 const key=(key,mods)=>page.evaluate(([key,mods])=>{dispatchEvent(new KeyboardEvent('keydown',{key,...mods,bubbles:true,cancelable:true}));return window.SebBattleView.state().selected;},[key,mods]);
 expect(await key(']',{ctrlKey:true,altKey:true})).toBe(mine[1]);expect(await key('[',{ctrlKey:true,altKey:true})).toBe(mine[0]);expect(await key(']',{altKey:true})).toBe(mine[1]);
 // Ctrl or Cmd alone is the browser's (Cmd and [ goes back a page).
 for(const mods of [{ctrlKey:true},{metaKey:true},{metaKey:true,altKey:true}])expect(await key(']',mods)).toBe(mine[1]);
 await page.evaluate(id=>{window.SebBattleView.battle.state.units.find(u=>u.id===id).state='gone';},mine[1]);await page.clock.runFor(50);
 await press(page,'3');await page.clock.runFor(50);expect((await view(page)).selected).toBe(mine[2]);await expect(page.locator('#battle-unit-name')).toHaveText('3. Heavy weapons team (the Starherd)');
 await press(page,'2');await page.clock.runFor(50);expect((await view(page)).selected).toBe(mine[2]);await expect(page.locator('#battle-say')).toHaveText('Unit 2 is no longer on the field.');
 expect(errors).toEqual([]);
});

test('a single machine "is", a body of soldiers "are"',async({page})=>{
 const {errors}=await open(page);await press(page,'p');await press(page,'5');
 const name=(await page.locator('#battle-unit-name').textContent()).replace(/^5\. | \(the Starherd\)$/g,''),say=page.locator('#battle-say');
 await expect(say).toHaveText(name+' chosen. The ground marches it there; an enemy, it goes for it.');
 await press(page,'y');await expect(say).toHaveText(name+" hasn't broken: there's no one to rally.");
 await setUnit(page,'rover',{engaged:true});await press(page,'y');await expect(say).toHaveText(name+' is fighting hand to hand: it can only hold or fall back.');
 await setUnit(page,'rover',{engaged:null,state:'routing'});await press(page,'h');await expect(say).toHaveText(name+' is running. Only a rally will bring it back.');
 expect(errors).toEqual([]);
});
