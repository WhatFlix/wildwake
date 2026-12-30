// Wildwake (index.html, static/keys/) in a real browser, drawing with WebGL: the first card, the galaxy built from its
// stars and their weather, flying, choosing a system and jumping there, a change in the weather that changes storms and
// moves nothing, touch, pausing, fighting the bears round a stormy world, the end of a run, the best score kept on the
// device and the same galaxy flown again, and a page that asks for nothing. Then the missions, a salvage's wreck and a
// raid's mothership among them. Then the screen: its middle kept clear, the details
// behind More, the missions that close, the top row at any size, the radar and the galaxy map, the crosshair and its
// lock, the view from the cockpit, the ship's sway about its path, and the sound and its switch.
const {test,expect}=require('@playwright/test');const fs=require('fs');
// A test that sets its own time gets it scaled as the config scales the default (playwright.config.cjs, SLOW). A helper
// of this file's own, so the shared test object, and every other file a worker loads, keeps Playwright's setTimeout.
const {SLOW}=require('./playwright.config.cjs'),allow=ms=>test.setTimeout(ms*SLOW);

const coin=(id,name,rank,change,home,extra={})=>({id,name,symbol:id.slice(0,4),rank,price:1,market_cap:2e12/Math.pow(rank,1.8),change_24h:change,labels:[],home,...extra});
// A small made-up galaxy's weather, in the shape World.own gives (static/keys/world.js).
function snapshot(changes={}){
 return {ok:true,fetched_at:new Date(2026,9,21,15,52).toISOString(),available:true,
  coins:[coin('corvane','Corvane',1,1.2,null,{founded:'2009-02-11'}),coin('elthera','Elthera',2,-2.5,'glass-verge',{founded:'2015-08-02'}),coin('harbren','Harbren',3,.01,'glass-verge',{labels:['Port'],founded:'2014-05-19'}),
   coin('sunmere','Sunmere',4,-6.4,'starherd-reach',{founded:'2020-01-09'}),coin('dapple','Dapple',5,12,null),coin('tamsin','Tamsin',6,-22,'starherd-reach'),
   coin('brindle','Brindle',7,null,'starherd-reach'),coin('aerowen','Aerowen',8,3,'ember-drift'),coin('dellin','Dellin',9,-1,'ember-drift'),coin('pelham','Pelham',10,30,'glass-verge')]
   .map(c=>({...c,...(changes[c.id]||{})})),
  constellations:[{id:'glass-verge',name:'Glass Verge',supported:true},{id:'starherd-reach',name:'Starherd Reach',supported:true},{id:'ember-drift',name:'Ember Drift',supported:true}]};
}
// What the page asked for, besides itself and its files, is in asked: nothing, as the game is plain files. The page
// reads its space weather from World.own (static/keys/world.js); here each read is given the test's own small galaxy
// instead, the nth read getting reply(n), so a test knows every star and storm it flies. With no reply (null), the page
// flies the game's own galaxy.
async function open(page,reply=()=>snapshot(),query=''){
 const errors=[],asked=[];page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>{const u=new URL(r.url());if(!u.pathname.startsWith('/static/')&&u.pathname!=='/play')asked.push(u.pathname);});
 const replies=reply?Array.from({length:8},(_,n)=>reply(n)):null;
 if(replies)await page.addInitScript(list=>{let n=0,api;Object.defineProperty(window,'SebKeysWorld',{configurable:true,get:()=>api,
  set(v){api=v;v.own=()=>JSON.parse(JSON.stringify(list[Math.min(n++,list.length-1)]));}});},replies);
 await page.clock.install({time:new Date(2026,9,21,16,0)});
 const body=fs.readFileSync('index.html','utf8');
 await page.route(url=>url.origin==='http://seb.test'&&url.pathname==='/play',route=>route.fulfill({contentType:'text/html',body}));
 await page.route('http://seb.test/static/**',route=>{const file='static/'+new URL(route.request().url()).pathname.slice(8);
  return fs.existsSync(file)?route.fulfill({body:fs.readFileSync(file),contentType:file.endsWith('.css')?'text/css':file.endsWith('.js')?'text/javascript':'application/octet-stream'}):route.fulfill({status:404,body:''});});
 await page.goto('http://seb.test/play'+query);
 await page.waitForFunction(()=>window.SebKeysView);
 return {errors,asked};
}
const view=page=>page.evaluate(()=>window.SebKeysView.state());
// A landing's moments, in seconds: the pilot is out this long after going through the beacon, and the ship is back up
// this long after the pilot climbs aboard.
const LAND_OUT=6.6,LAND_UP=6.1;
const skipHome=async page=>{await page.waitForFunction(()=>window.SebKeysView.state().started||!document.getElementById('keys-home').hidden);
 if(await page.locator('#keys-home').isVisible())await page.locator('#keys-home-skip').click();};
// Start, and where the first run asks for a home (static/keys/home_page.js), start at the core as before.
async function begin(page){await page.locator('#keys-start').click();
 await page.waitForFunction(()=>window.SebKeysView.state().started||!document.getElementById('keys-home').hidden);
 if(await page.locator('#keys-home').isVisible())await page.locator('#keys-home-skip').click();
 await page.waitForFunction(()=>window.SebKeysView.state().started);await page.clock.runFor(100);}
// Jump along the lanes to a system: the shortest way there, choosing each hop with T.
async function goTo(page,index){
 const now=await view(page),prev=new Map([[now.system.index,null]]),todo=[now.system.index];
 while(todo.length){const i=todo.shift();for(const [a,b] of now.lanes){const n=a===i?b:b===i?a:null;if(n!==null&&!prev.has(n)){prev.set(n,i);todo.push(n);}}}
 const path=[];for(let i=index;i!==now.system.index;i=prev.get(i))path.unshift(i);
 for(const hop of path){
  for(let k=0;k<20&&(await view(page)).target!==hop;k++)await page.keyboard.press('t');
  // A jump takes about two and a half seconds of the game's own time. After that long it waits on until the ship has
  // arrived, rather than trusting the clock alone, and says so plainly if it never does.
  await page.keyboard.press('j');await page.clock.runFor(2700);
  const at=await until(page,s=>!s.jumping&&s.system.index===hop);
  if(at.jumping||at.system.index!==hop)throw new Error('goTo: the ship never reached system '+hop+' (it is at '+at.system.index+')');
 }
 return view(page);
}

test('Wildwake starts on a card that says it\'s only a game, then builds the galaxy from its stars and their weather',async({page})=>{
 const {errors,asked}=await open(page);
 const card=page.locator('#keys-intro');await expect(card).toBeVisible();
 await expect(card).toContainText("A space game · early preview");await expect(card.locator('h2')).toHaveText('Wildwake');
 await expect(card).toContainText("It's only a game: nothing in it is worth money, and everything it keeps stays on this device.");
 await expect(card).toContainText('Space weather sweeps across them and changes every quarter of an hour: where the wind blows strongest, a system is stormy.');
 await expect(card).toContainText("Older worlds wear their age: a moon for every five years since they were founded, and rings like Saturn's from ten.");
 await expect(page.locator('#keys-motion')).toBeVisible();
 // Nothing covers the Start button: the touch buttons come with the game.
 await expect(page.locator('#keys-pad')).toBeHidden();
 await begin(page);
 await expect(card).toBeHidden();await expect(page.locator('#keys-hud')).toBeVisible();
 const now=await view(page);
 expect(now).toMatchObject({started:true,system:{id:'corvane',name:'Corvane',core:true,storm:'Calm'},galaxy:{systems:10}});
 expect(now.galaxy.sectors).toEqual(['Glass Verge','Starherd Reach','Ember Drift','Deep space']);
 expect(now.storms).toEqual({Calm:2,Breezy:2,Stormy:1,Severe:1,Tempest:2,port:1,uncharted:1});
 // It draws: stars, lanes, the system up close and the ship. Storm halos for every stormy or uncharted system.
 expect(now.scene.calls).toBeGreaterThan(4);expect(now.scene.halos).toBe(7);expect(now.scene.local).toBe(0);
 await expect(page.locator('#keys-system')).toHaveText('Corvane');await expect(page.locator('#keys-sector')).toHaveText('The core · Deep space');
 await expect(page.locator('#keys-storm')).toHaveText('Calm · wind force 1.2');
 // Corvane was founded in February 2009, so on the day its weather was read its world has rings and three moons, and says why.
 await expect(page.locator('#keys-age')).toHaveText('Founded in 2009 · 17 years: rings and 3 moons');
 expect(now.scene).toMatchObject({rings:true,moons:3});
 // When the weather was read is always on screen; the run's code is behind More.
 await expect(page.locator('#keys-source')).toHaveText(/^Space weather, read today at .+\.$/);await expect(page.locator('#keys-source')).toBeVisible();
 await expect(page.locator('#keys-run')).toHaveText('Run '+now.code+'.');
 expect(asked).toEqual([]);
 expect(errors).toEqual([]);
});

// The sky is the Milky Way (static/keys/sky/milky_way.webp, ESA's Gaia map; docs/CREDITS.md): loaded from the game's own
// files, drawn behind the galaxy, and reflected where the look is rich.
test('the sky is the Milky Way, from the game\'s own files, and the rich look reflects it',async({page})=>{
 allow(60000);
 const asked=[];page.on('request',r=>{if(r.url().includes('/sky/'))asked.push(new URL(r.url()).pathname);});
 const {errors}=await open(page,()=>snapshot(),'?quality=high');
 await begin(page);const now=await until(page,s=>s.scene&&s.scene.milkyWay);
 expect(now.scene).toMatchObject({milkyWay:true,sky:true,reflects:true});expect(asked).toEqual(['/static/keys/sky/milky_way.webp']);expect(errors).toEqual([]);
});

test('the low look, for a browser drawing without a graphics card, never asks for the sky\'s picture and has no sky to pay for',async({page})=>{
 allow(60000);
 const asked=[];page.on('request',r=>{if(r.url().includes('/sky/'))asked.push(new URL(r.url()).pathname);});
 const {errors}=await open(page,()=>snapshot(),'?quality=low');
 await begin(page);await page.clock.runFor(1000);
 const now=await view(page);expect(now.scene).toMatchObject({quality:'low',milkyWay:false,sky:false,reflects:false});
 expect(asked).toEqual([]);expect(errors).toEqual([]);
});

test('when the sky\'s picture can\'t be had, the baked nebula sky stands in, and the rich look reflects that',async({page})=>{
 allow(60000);
 // The picture is asked for under a name that isn't among the game's files, so the answer is a 404.
 await page.addInitScript(()=>{const d=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');
  Object.defineProperty(HTMLImageElement.prototype,'src',{configurable:true,get(){return d.get.call(this);},set(v){d.set.call(this,String(v).includes('/sky/')?v+'.missing':v);}});});
 const {errors}=await open(page,()=>snapshot(),'?quality=high');
 await begin(page);const now=await until(page,s=>s.scene&&s.scene.sky);
 expect(now.scene).toMatchObject({milkyWay:false,sky:true,reflects:true});expect(errors).toEqual([]);
});

test('when the sky\'s picture never comes, the nebula stands in after eight seconds, and a picture that turns up later doesn\'t change the sky under the run',async({page})=>{
 allow(120000);
 // The picture's address is kept back, so it neither loads nor fails, till the test lets it through.
 await page.addInitScript(()=>{const d=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');
  Object.defineProperty(HTMLImageElement.prototype,'src',{configurable:true,get(){return d.get.call(this);},
   set(v){if(String(v).includes('/sky/')){window.skyLate=()=>d.set.call(this,v);return;}d.set.call(this,v);}});});
 const {errors}=await open(page,()=>snapshot(),'?quality=high');
 // The wait is counted on the page's clock from the moment the scene is made, and that clock runs on with real time
 // unless paused. Starting a run takes a couple of seconds here and three times that on CI's runners, which used up the
 // eight seconds before the first look. So the clock is paused as soon as the page is up, and only this test moves it.
 await page.clock.pauseAt(await page.evaluate(()=>Date.now()+100));
 await begin(page);await page.clock.fastForward(2000);await page.clock.runFor(100);
 expect((await view(page)).scene).toMatchObject({milkyWay:false,sky:false});
 // Skipped ahead, not drawn frame by frame: only the wait's own timer matters here.
 await page.clock.fastForward(7000);const now=await until(page,s=>s.scene&&s.scene.sky);
 expect(now.scene).toMatchObject({milkyWay:false,sky:true,reflects:true});
 await page.evaluate(()=>window.skyLate());await page.waitForTimeout(1500);await page.clock.runFor(500);
 expect((await view(page)).scene).toMatchObject({milkyWay:false,sky:true,reflects:true});expect(errors).toEqual([]);
});

// Realistic worlds (docs/PLAN.md, "Worlds"): scattering atmosphere, sunlit oceans, night-side city lights, relief and
// cloud shadows on rich looks (stepping texture size down for phones), and a plain surface on the low look.
test('worlds draw with atmosphere, oceans, cities and cloud shadows on rich looks and step down cleanly on phone and low',async({page})=>{
 allow(120000);
 {const {errors}=await open(page,()=>snapshot(),'?quality=high');await begin(page);
  // The world starts on a quick small bake, so arriving never stalls, and its full-size maps come a few rows a frame.
  expect((await view(page)).scene.world).toMatchObject({rich:true,texSize:64});
  const now=await until(page,s=>s.scene.world.texSize===512);
  expect(now.scene.world).toMatchObject({rich:true,atmosphere:true,oceans:true,cities:true,clouds:true,cloudShadows:true,texSize:512});
  expect(now.scene.star).toMatchObject({boiling:true});expect(now.scene.damage).toBe(0);
  expect(now.scene.calls).toBeLessThan(200);expect(now.scene.triangles).toBeLessThan(150000);
  expect(errors).toEqual([]);}
 {const {errors}=await open(page,()=>snapshot(),'?quality=phone');await begin(page);
  const now=await until(page,s=>s.scene.world.texSize===256);
  expect(now.scene.world).toMatchObject({rich:true,atmosphere:true,oceans:true,cities:true,clouds:true,cloudShadows:true,texSize:256});
  expect(now.scene.star).toMatchObject({boiling:true});expect(now.scene.damage).toBe(0);
  expect(now.scene.calls).toBeLessThan(200);expect(now.scene.triangles).toBeLessThan(150000);
  expect(errors).toEqual([]);}
 {const {errors}=await open(page,()=>snapshot(),'?quality=low');await begin(page);
  const now=await view(page);
  expect(now.scene.world).toMatchObject({rich:false,atmosphere:false,oceans:false,cities:false,clouds:false,cloudShadows:false});
  expect(now.scene.star).toMatchObject({boiling:false});expect(now.scene.damage).toBe(0);
  expect(errors).toEqual([]);}
});

// Stars and ships (docs/PLAN.md, Step 5): battle damage sparks and venting show on a damaged hull with motion on,
// and stay quiet at full shields or under reduced motion; facing the star from the cockpit lights a solar glare,
// and all seven hull paint patterns draw cleanly in the hangar preview.
test('a damaged ship vents sparks and vapour with motion on, and stays still at full shields',async({page})=>{
 allow(60000);
 await page.emulateMedia({reducedMotion:'no-preference'});
 const {errors}=await open(page,()=>snapshot(),'?quality=high');await begin(page);
 let now=await view(page);expect(now.scene.damage).toBe(0);
 await page.evaluate(()=>{const r=window.SebKeysView.run.state;r.shields=1;r.safe=r.time+1.5;});
 await page.clock.runFor(400);
 now=await view(page);expect(now.scene.damage).toBeGreaterThan(0);
 expect(now.scene.calls).toBeLessThan(200);expect(now.scene.triangles).toBeLessThan(150000);
 expect(errors).toEqual([]);
});

test('facing the star from the cockpit lights a solar glare across the canopy glass, turning away clears it, and reduced motion suppresses hull sparks',async({page})=>{
 // On CI this takes 1.8 minutes of the 3 it had on a good run, and a slow runner went past them: it has 6 now.
 allow(120000);
 const {errors}=await open(page,()=>snapshot(),'?quality=high');await begin(page);
 // Playwright runs with reduced motion by default: a damaged hull spawns no sparks or vapour.
 await page.evaluate(()=>{const r=window.SebKeysView.run.state;r.shields=1;r.safe=r.time+1.5;});
 await page.clock.runFor(400);
 expect((await view(page)).scene.damage).toBe(0);
 await page.keyboard.press('v');
 await page.evaluate(()=>{
  const r=window.SebKeysView.run.state,sys=r.flight.galaxy.systems[r.flight.system],sh=r.flight.ship;
  sh.x=sys.x;sh.y=sys.y;sh.z=sys.z+25;sh.yaw=0;sh.pitch=0;
 });
 await page.clock.runFor(100);
 expect((await view(page)).scene.cockpit.glare).toBe(true);
 expect((await view(page)).scene.cockpit.glareFade).toBeCloseTo(1,2);
 // Just inside the sunLocal.z = -0.25 edge (~72.5 degrees off the nose), glare fades in from zero instead of popping in.
 await page.evaluate(()=>{window.SebKeysView.run.state.flight.ship.yaw=Math.acos(.30);});
 await page.clock.runFor(400);
 const edge=(await view(page)).scene.cockpit;
 expect(edge.glare).toBe(true);expect(edge.glareFade).toBeGreaterThan(0);expect(edge.glareFade).toBeLessThan(.05);
 await page.evaluate(()=>{window.SebKeysView.run.state.flight.ship.yaw=Math.PI;});
 await page.clock.runFor(100);
 expect((await view(page)).scene.cockpit.glare).toBe(false);
 expect((await view(page)).scene.cockpit.glareFade).toBe(0);
 expect(errors).toEqual([]);
});

test('the hangar paints and draws all seven hull patterns without error: stripe, twin, chevron, split, checker, flame and dots',async({page})=>{
 allow(60000);
 await page.addInitScript(()=>{window.previewDraws=0;for(const proto of [WebGL2RenderingContext.prototype,WebGLRenderingContext.prototype])
  for(const name of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced'])if(proto[name]){const was=proto[name];
   proto[name]=function(...a){if(this.canvas&&this.canvas.id==='keys-hangar-preview')window.previewDraws++;return was.apply(this,a);};}});
 const {errors}=await open(page,()=>snapshot(),'?quality=low');
 await page.locator('#keys-intro [data-open-hangar]').click();
 await expect(page.locator('#keys-hangar-preview')).toBeVisible();
 await page.locator('#keys-hangar-tab-paint').click();
 const patterns=page.getByRole('group',{name:'Patterns'});
 for(const [id,label] of [['stripe','Stripe'],['twin','Twin'],['chevron','Chevron'],['split','Split'],['checker','Checker'],['flame','Flame'],['dots','Dots']]){
  const drawsBefore=await page.evaluate(()=>window.previewDraws);
  const btn=patterns.getByRole('button',{name:new RegExp('^'+label+'\\b','i')});
  await btn.click();
  await expect(btn).toHaveAttribute('aria-pressed','true');
  const chosen=await page.evaluate(()=>window.SebKeysHangar.decode(window.SebKeysView.hangar().draft).paint.pattern);
  expect(chosen).toBe(id);
  const drawsAfter=await page.evaluate(()=>window.previewDraws);
  expect(drawsAfter).toBeGreaterThan(drawsBefore);
 }
 expect(errors).toEqual([]);
});

// Coming back to a system used to bake its world all over again (Seb, 24 December 2026).
test('a world seen before is remembered: back in its system it is sharp at once, with nothing to bake',async({page})=>{
 // Two jumps drawn in the rich look are slow where there's no graphics card, so this has four minutes.
 allow(240000);
 // Drawn in the phone's look, whose maps are 256 across: the high look's two jumps took most of this test's time on
 // CI's software renderer, and starved the tests running beside it.
 const {errors}=await open(page,()=>snapshot(),'?quality=phone');await begin(page);
 // The first sight of the home world: a quick small bake, then the full one a few rows a frame.
 let now=await view(page);const home=now.system.index;
 // (Its quick small bake first is the worlds test's to check: at this size the full one can be done before a first look.)
 expect(now.scene.world).toMatchObject({remembered:false});
 await until(page,s=>s.scene.world.texSize===256);
 // Out along a lane to the next system, whose world is new, and back again.
 const next=now.lanes.map(([a,b])=>a===home?b:b===home?a:null).find(n=>n!==null);
 now=await goTo(page,next);expect(now.scene.world).toMatchObject({remembered:false});
 await until(page,s=>s.scene.world.texSize===256);
 now=await goTo(page,home);
 expect(now.scene.world).toMatchObject({rich:true,texSize:256,remembered:true});
 // A world left before it's sharp is finished afterwards. Put straight into a third system and straight back, its
 // world has had a frame or two; a second of frames at home later, it's remembered.
 const third=now.lanes.flat().find(n=>n!==home&&n!==next);
 const put=async i=>{await page.evaluate(i=>{window.SebKeysView.run.state.flight.system=i;},i);await page.clock.runFor(50);return view(page);};
 now=await put(third);expect(now.scene.world).toMatchObject({texSize:64,remembered:false});
 now=await put(home);expect(now.scene.world).toMatchObject({texSize:256,remembered:true});
 await page.clock.runFor(1500);
 now=await put(third);expect(now.scene.world).toMatchObject({texSize:256,remembered:true});
 expect(errors).toEqual([]);
});

// The Hush in space (docs/PLAN.md, "The aliens: the Hush"): the snapshot's uncharted system, Brindle (index 6), is the
// one quietened. It offers the quiet; taken, glass shards are drawn and the radio goes quiet. A shard struck rings in
// its note's colour and is heard; all three notes heard is first contact made, which the story keeps.
test('the uncharted system is quiet: its shoal of glass rings when struck, and hearing every note is first contact',async({page})=>{
 allow(300000);
 // The phone's look: the flight out to Brindle is three jumps, and drawn in the high look it was this file's slowest
 // test on CI.
 const {errors}=await open(page,()=>snapshot(),'?quality=phone');await begin(page);
 let now=await goTo(page,6);expect(now.system).toMatchObject({index:6,uncharted:true});expect(now.hush).toMatchObject({system:'brindle',note:false});
 await expect(page.locator('#keys-storm')).toHaveText('Uncharted: no one has read its weather. The radio is quiet here.');
 await expect(page.locator('#keys-board')).toContainText('The quiet');await expect(page.locator('#keys-board')).toContainText('ring 3 notes out of it');
 await page.keyboard.press('1');now=await view(page);
 expect(now.fight).toMatchObject({kind:'shoal',first:true,heard:0,notes:3,bears:9});
 await expect(page.locator('#keys-say')).toHaveText(/^The radio has gone quiet\./);
 await page.clock.runFor(100);now=await view(page);expect(now.scene.shards).toMatchObject({shards:9,ringing:0});
 // Three of the nine are prisms, in the scene's glass and in the state, with no lances fired yet.
 expect(now.fight).toMatchObject({prisms:3,lances:0,recombined:0,splitShards:0});expect(now.scene.lances).toMatchObject({charging:0,firing:0,legs:0});
 await expect(page.locator('#keys-fight')).toHaveText(/^The quiet · 0 of 3 notes heard · 9 shards about$/);
 if(process.env.SHOTS)await page.screenshot({path:`${process.env.SHOTS}/${test.info().project.name}-hush-shoal.png`});
 // A prism's light lance: its line, two legs of it, is drawn for the whole charge, then its beam as it fires, each with
 // its sound, and the first says what to do. With reduced motion, as here, the line and the beam each hold one brightness.
 await page.evaluate(()=>{const r=window.SebKeysView.run.state,f=r.fight,s=r.flight.ship,d=window.SebKeysRules.forward(s.yaw,s.pitch);
  Object.assign(s,{vx:0,vy:0,vz:0,speed:0});const p=f.bears.find(b=>b.type==='prism');r.safe=r.frost=0;f.lances.length=0;f.nextLance=r.time;
  for(const b of f.bears){const on=b===p,k=on?60:900+b.id*20;
   Object.assign(b,{x:s.x+d.x*k,y:s.y+d.y*k+(on?0:400),z:s.z+d.z*k,vx:0,vy:0,vz:0,speed:0,t0:r.time});b.fx=b.x;b.fy=b.y;b.fz=b.z;}});
 now=await until(page,s=>s.scene.lances.charging===1);expect(now.fight.lances).toBe(1);expect(now.scene.lances).toEqual({charging:1,firing:0,legs:2,glow:.8});expect(now.sound.played.lance).toBe(1);
 await expect(page.locator('#keys-say')).toHaveText('A prism is charging a light lance. Fly clear of the line before it fires.');
 if(process.env.SHOTS)await page.screenshot({path:`${process.env.SHOTS}/${test.info().project.name}-hush-lance-charging.png`});
 await page.clock.runFor(300);expect((await view(page)).scene.lances).toEqual({charging:1,firing:0,legs:2,glow:.8});
 for(let i=0;i<60&&!now.scene.lances.firing;i++){await page.clock.runFor(50);now=await view(page);}
 expect(now.scene.lances).toEqual({charging:0,firing:1,legs:2,glow:1.4});expect(now.sound.played.lance).toBe(2);
 if(process.env.SHOTS)await page.screenshot({path:`${process.env.SHOTS}/${test.info().project.name}-hush-lance-firing.png`});
 // The ship kept still, so it was caught, at the cost of no shield; the beam gone, nothing of it is drawn.
 now=await until(page,s=>s.scene.lances.legs===0);expect(now.hush.frost).toBeGreaterThan(0);expect(now.shields).toBe(3);expect(now.scene.lances).toMatchObject({charging:0,firing:0});
 await expect(page.locator('#keys-say')).toHaveText('A light lance caught the ship. Crystal is growing over the hull. The ship is slowed till it flakes away.');
 await page.evaluate(()=>{const r=window.SebKeysView.run.state;r.frost=0;});
 // One shard of each note in turn is held dead ahead and struck; the rest are sent far off.
 const strike=note=>page.evaluate(note=>{const r=window.SebKeysView.run.state,f=r.fight,s=r.flight.ship,d=window.SebKeysRules.forward(s.yaw,s.pitch);
  Object.assign(s,{vx:0,vy:0,vz:0,speed:0});
  for(const b of f.bears){const on=b.note===note&&!f.bears.some(o=>o.note===note&&o.id<b.id),k=on?35:900+b.id*20;
   Object.assign(b,{x:s.x+d.x*k,y:s.y+d.y*k+(on?0:400),z:s.z+d.z*k,vx:0,vy:0,vz:0,speed:0,t0:r.time});b.fx=b.x;b.fy=b.y;b.fz=b.z;}},note);
 await strike(0);await page.keyboard.down('Space');await page.clock.runFor(100);await page.keyboard.up('Space');
 now=await until(page,s=>s.fight&&s.fight.heard===1);expect(now.fight).toMatchObject({heard:1,ringing:1});
 expect(now.scene.shards.ringing).toBe(1);
 if(process.env.SHOTS)await page.screenshot({path:`${process.env.SHOTS}/${test.info().project.name}-hush-ringing.png`});
 await strike(1);await page.keyboard.down('Space');await page.clock.runFor(100);await page.keyboard.up('Space');
 now=await until(page,s=>s.fight&&s.fight.heard===2);expect(now.fight.heard).toBe(2);
 await strike(2);await page.keyboard.down('Space');await page.clock.runFor(100);await page.keyboard.up('Space');
 now=await until(page,s=>!s.fight);expect(now.fight).toBe(null);expect(now.hush.note).toBe(true);expect(now.scene.shards.shards).toBe(0);
 await expect(page.locator('#keys-say')).toHaveText("The last note. You have the frequency their glass can't bear. 300 points. The shoal draws off, and the radio comes back.");
 // The story keeps it: the chapter is unlocked, and the system has nothing more to offer this run.
 expect(JSON.parse(await page.evaluate(()=>localStorage.getItem('seb-keys-story'))).unlocked).toContain('quiet');
 await expect(page.locator('#keys-storm')).toHaveText('Uncharted: no one has read its weather.');
 expect(errors).toEqual([]);
});

// The review of PR 12: the quiet system's weather comes back within a quarter-hour, and its shoal used to go with it.
test('the quiet system is named as a run starts and marked on the map, and still offers its shoal when its weather comes back',async({page})=>{
 allow(120000);
 const {errors}=await open(page,n=>n?{...snapshot({brindle:{change_24h:2}}),fetched_at:new Date(2026,9,21,16,7).toISOString()}:snapshot());await begin(page);
 await expect(page.locator('#keys-say')).toHaveText(/ The radio has gone quiet at Brindle: it's marked on the map\.$/);
 const map=async()=>{await page.keyboard.press('m');await expect(page.locator('#keys-map')).toBeVisible();const shown=await page.evaluate(()=>window.SebKeysView.mapShown());
  if(process.env.SHOTS)await page.screenshot({path:`${process.env.SHOTS}/${test.info().project.name}-hush-map.png`});await page.locator('#keys-map-close').click();return shown;};
 // The line a screen reader is given is clipped, so the panel shows the name to everyone, and the map says it in words.
 // On a wide screen it waits for the captain's message to go, as that sits right under the panel.
 // On a phone it waits for the first steer, as the hint to drag sits right under the panel till then.
 const line=page.locator('#keys-quiet'),comms=page.locator('#keys-comms');
 if(page.viewportSize().width<=600){await expect(page.locator('#keys-drag')).toBeVisible();await expect(line).toBeHidden();}
 await page.keyboard.press('ArrowLeft');await expect(page.locator('#keys-drag')).toBeHidden();
 for(let i=0;i<60&&page.viewportSize().width>600&&await comms.isVisible();i++){await expect(line).toBeHidden();await page.clock.runFor(1000);}
 expect(await smallTargets(page)).toEqual([]);await expect(line).toBeVisible();await expect(line).toHaveText('Radio quiet at Brindle: see the map.');
 const box=await line.boundingBox();expect(box.height).toBeGreaterThan(10);expect(box.x+box.width).toBeLessThanOrEqual(page.viewportSize().width);
 if(process.env.SHOTS)await page.screenshot({path:`${process.env.SHOTS}/${test.info().project.name}-hush-start.png`});
 let shown=await map();expect(shown.quiet).toBe(6);await expect(page.locator('#keys-map .keys-map-foot p')).toContainText('where the radio has gone quiet: Brindle.');expect(shown.names.some(n=>n.i===6&&n.clear>0)).toBe(true);
 let now=await goTo(page,6);expect(now.system.uncharted).toBe(true);expect(now.offers).toEqual(['shoal']);await expect(line).toBeHidden();
 // Five minutes on, the weather is read again and Brindle's has come back. The radio is as quiet as it was.
 await page.evaluate(()=>{const r=window.SebKeysView.run.state;r.safe=1e6;});await page.clock.fastForward(6*60*1000);
 now=await until(page,s=>!s.system.uncharted);expect(now.system).toMatchObject({index:6,storm:'Breezy'});expect(now.offers[0]).toBe('shoal');expect(now.offers.length).toBeGreaterThan(1);
 await expect(page.locator('#keys-storm')).toHaveText(/^Breezy · Stampede · wind force 2\.0\. The radio is quiet here\.$/);
 await expect(page.locator('#keys-board')).toContainText('The quiet');expect((await map()).quiet).toBe(6);
 await page.keyboard.press('1');now=await view(page);expect(now.fight).toMatchObject({kind:'shoal',first:true,bears:9});
 expect(errors).toEqual([]);
});

// The second review of PR 14: on the smallest phone, the line made the panel push the compass over the crosshair on foot.
test('the quiet system\'s line makes way for a mission, so on the smallest phone the compass stays clear of the crosshair on foot, and it comes back after',async({page})=>{
 allow(60000);if(page.viewportSize().width<600)await page.setViewportSize({width:320,height:568});
 const {errors}=await open(page);await begin(page);const line=page.locator('#keys-quiet');
 await page.evaluate(()=>{document.getElementById('keys-comms').hidden=true;});await page.keyboard.press('ArrowLeft');await expect(line).toBeVisible();
 await pressLand(page);await page.clock.runFor(100);await expect(line).toBeHidden();
 await landOut(page);await page.clock.runFor(200);await expect(line).toBeHidden();
 const compass=await page.locator('#keys-compass').boundingBox(),aim=await page.locator('#keys-aim').boundingBox();
 expect(compass.y+compass.height).toBeLessThanOrEqual(aim.y);
 // Back aboard and up: the mission is over, so the line is back.
 await page.evaluate(()=>{const r=window.SebKeysView.run.state;r.fight.phase='up';r.fight.since=r.time;});
 await landingAt(page,LAND_UP);await until(page,s=>!s.fight);await expect(line).toBeVisible();
 expect(errors).toEqual([]);
});

// A world won or lost (docs/BATTLES.md): with the quiet system's shoal dealt with, Brindle offers the battle for its
// valley. Taken, the battle (battle.html) opens over the game in its own frame while the run waits. Turned back from,
// nothing changes. Lost, the Hush hold the valley and the battle is offered again. Won, the Starherd hold it, for the
// reward, and the device keeps it.
test('the battle for a valley opens over the game while the run waits; turned back, lost and then won, the world says who holds it and the device keeps it',async({page})=>{
 allow(300000);
 await page.route(url=>url.origin==='http://seb.test'&&url.pathname==='/battle.html',route=>route.fulfill({contentType:'text/html',body:fs.readFileSync('battle.html','utf8')}));
 const {errors}=await open(page,()=>snapshot(),'?quality=phone');await begin(page);
 // The page has no second frame till a battle opens: the rover's glide test fell over when it had one all the time.
 expect(page.frames().length).toBe(1);
 let now=await goTo(page,6);expect(now.system.id).toBe('brindle');expect(now.worlds).toEqual({});
 // The shoal is dealt with (its own test plays it): the Hush are found to have landed.
 await page.evaluate(()=>{const r=window.SebKeysView.run.state;r.note=true;r.done['shoal:brindle']=true;r.offers=['battle'];});await page.clock.runFor(100);
 await expect(page.locator('#keys-board')).toContainText('Battle for the valley');await expect(page.locator('#keys-board')).toContainText('The Hush have landed · command the Starherd on the ground · 800 for the valley');
 const frameOf=async()=>{await expect(page.locator('#keys-battle')).toBeVisible();
  let f=null;for(let i=0;i<100&&!f;i++){f=page.frames().find(x=>/battle\.html/.test(x.url()))||null;if(!f)await page.waitForTimeout(100);}
  await f.waitForFunction(()=>window.SebBattleView);await page.clock.runFor(200);return f;};
 // Ending it: one side is taken off the field and the rules call it, as they would.
 const finish=async(f,loser)=>{await f.evaluate(loser=>{const b=window.SebBattleView.battle;for(const u of b.state.units)if(u.side===loser)u.state='gone';for(let i=0;i<50&&!b.state.ended;i++)b.step(.1);},loser);await page.clock.runFor(300);};
 await page.keyboard.press('1');
 let frame=await frameOf();now=await view(page);
 expect(now.fight.kind).toBe('battle');expect(now.battle.open).toBe(true);expect(now.paused).toBe(true);
 await expect(page.locator('#keys-battle-title')).toHaveText('The battle for Brindle');
 // Inside, it knows where it is, waits on orders, and the ways out are the game's: its own are put away.
 const inside=await frame.evaluate(()=>window.SebBattleView.state());expect(inside).toMatchObject({embed:true,world:'Brindle',auto:false,ended:false});expect(inside.scene.units).toBe(10);
 await expect(frame.locator('#battle-say')).toHaveText(/^The Hush are down on Brindle\. You command the Starherd/);
 await expect(frame.locator('.battle-top .battle-link')).toBeHidden();await expect(frame.locator('#battle-return')).toBeHidden();
 if(process.env.SHOTS)await page.screenshot({path:`${process.env.SHOTS}/${test.info().project.name}-battle-in-game.png`});
 // The run waits behind it: its clock doesn't move, and the game's own controls are out of reach.
 const clock=()=>page.evaluate(()=>window.SebKeysView.run.state.time),held=await clock();expect(held).toBeGreaterThan(0);
 await page.clock.runFor(1000);expect(await clock()).toBe(held);
 // Turned back: nothing is won or lost, and the battle is still on offer.
 await page.locator('#keys-battle-back').click();await page.clock.runFor(100);
 now=await view(page);expect(now.fight).toBe(null);expect(now.battle.open).toBe(false);expect(now.paused).toBe(false);expect(now.worlds).toEqual({});
 expect(page.frames().length).toBe(1);await expect(page.locator('#keys-battle-frame')).toHaveCount(0);
 await expect(page.locator('#keys-battle')).toBeHidden();await expect(page.locator('#keys-say')).toHaveText("You've turned back. The valley is still being fought over, and the battle waits.");
 await expect(page.locator('#keys-board')).toContainText('Battle for the valley');
 // Lost: the Hush hold the valley, it scores nothing, and the world offers the battle again.
 const score=now.score;await page.keyboard.press('1');frame=await frameOf();await finish(frame,'starherd');
 await expect(frame.locator('#battle-over-title')).toHaveText('The Hush hold the valley');await expect(frame.locator('#battle-again')).toBeHidden();
 await frame.locator('#battle-return').click();await page.clock.runFor(200);
 now=await view(page);expect(now.worlds).toEqual({brindle:'lost'});expect(now.score).toBe(score);expect(now.fight).toBe(null);expect(now.battle.open).toBe(false);
 await expect(page.locator('#keys-say')).toHaveText("The Hush hold the valley. Glass will grow on Brindle till it's won back.");
 await expect(page.locator('#keys-storm')).toContainText('The Hush hold its valley.');
 await expect(page.locator('#keys-board')).toContainText('The Hush hold it · win it back on the ground · 800 for the valley');
 expect(JSON.parse(await page.evaluate(()=>localStorage.getItem('seb-keys-worlds')))).toEqual({brindle:'lost'});
 // The story hears it: a valley lost has its chapter.
 expect(JSON.parse(await page.evaluate(()=>localStorage.getItem('seb-keys-story'))).unlocked).toContain('fallen');
 // Won: the Starherd hold it, for the reward, and there's no more battle to offer there.
 await page.keyboard.press('1');frame=await frameOf();await finish(frame,'hush');
 await expect(frame.locator('#battle-over-title')).toHaveText('The Starherd hold the valley');await expect(frame.locator('#battle-return')).toBeFocused();
 // A message from anywhere but the battle's own frame is nothing.
 await page.evaluate(()=>window.postMessage({type:'wildwake-battle',winner:'hush'},location.origin));await page.clock.runFor(100);
 expect((await view(page)).battle.open).toBe(true);
 await frame.locator('#battle-return').click();await page.clock.runFor(200);
 now=await view(page);expect(now.worlds).toEqual({brindle:'held'});expect(now.score).toBe(score+800);
 await expect(page.locator('#keys-say')).toHaveText('The valley is held, and Brindle stays loud. 800 points.');
 await expect(page.locator('#keys-storm')).toContainText('The Starherd hold its valley.');
 await expect(page.locator('#keys-board')).not.toContainText('Battle for the valley');
 expect(JSON.parse(await page.evaluate(()=>localStorage.getItem('seb-keys-worlds')))).toEqual({brindle:'held'});
 // And a valley held is counted, for the chapters that wait on it.
 expect(JSON.parse(await page.evaluate(()=>localStorage.getItem('seb-keys-story')))).toMatchObject({held:1,fallen:1});
 expect(errors).toEqual([]);
});

// What the game does with a battle it opened: the result is kept as the battle ends, whichever way the pilot leaves and
// whatever another tab has kept; Tab goes from the top button into the battle; and nothing of the game is drawn behind it.
test("a battle's result is kept the moment it ends, beside another tab's worlds; Tab reaches the battle, and the game behind isn't drawn",async({page})=>{
 allow(240000);
 await page.route(url=>url.origin==='http://seb.test'&&url.pathname==='/battle.html',route=>route.fulfill({contentType:'text/html',body:fs.readFileSync('battle.html','utf8')}));
 // Every draw the game's own page makes is counted. The battle's frame has a page, and so a count, of its own.
 await page.addInitScript(()=>{window.drawn=0;for(const C of [window.WebGLRenderingContext,window.WebGL2RenderingContext])for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
  const was=C&&C.prototype[k];if(was)C.prototype[k]=function(...a){window.drawn++;return was.apply(this,a);};}});
 const {errors}=await open(page,()=>snapshot(),'?quality=phone');await begin(page);
 await goTo(page,6);
 await page.evaluate(()=>{const r=window.SebKeysView.run.state;r.note=true;r.done['shoal:brindle']=true;r.offers=['battle'];});await page.clock.runFor(100);
 const drawn=()=>page.evaluate(()=>window.drawn),flying=await drawn();await page.clock.runFor(100);expect(await drawn()).toBeGreaterThan(flying);
 await page.keyboard.press('1');await expect(page.locator('#keys-battle')).toBeVisible();
 let f=null;for(let i=0;i<100&&!f;i++){f=page.frames().find(x=>/battle\.html/.test(x.url()))||null;if(!f)await page.waitForTimeout(100);}
 await f.waitForFunction(()=>window.SebBattleView);await page.clock.runFor(100);
 const before=await drawn();await page.clock.runFor(300);expect(await drawn()).toBe(before);
 // From the top button, Tab goes into the battle, and a key there is the battle's.
 const back=page.locator('#keys-battle-back');await expect(back).toHaveText('Turn back for now');await back.focus();await page.keyboard.press('Tab');
 expect(await page.evaluate(()=>document.activeElement.id)).toBe('keys-battle-frame');
 await page.keyboard.press('p');expect(await f.evaluate(()=>window.SebBattleView.state().paused)).toBe(true);
 await page.keyboard.press('p');
 // Another tab loses a world meanwhile. Then the battle ends: what it came to is kept before anyone goes back.
 await page.evaluate(()=>localStorage.setItem('seb-keys-worlds',JSON.stringify({elthera:'lost'})));
 const score=(await view(page)).score,worlds=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('seb-keys-worlds')));
 await f.evaluate(()=>{const b=window.SebBattleView.battle;for(const u of b.state.units)if(u.side==='hush')u.state='gone';for(let i=0;i<50&&!b.state.ended;i++)b.step(.1);});await page.clock.runFor(300);
 await expect(f.locator('#battle-over-title')).toHaveText('The Starherd hold the valley');
 await expect.poll(worlds).toEqual({elthera:'lost',brindle:'held'});expect((await view(page)).battle.open).toBe(true);
 // The top button is a way back like the card's now, and throws nothing away.
 await expect(back).toHaveText('Back to the Taurus');await back.click();await page.clock.runFor(200);
 const now=await view(page);expect(now.battle.open).toBe(false);expect(now.paused).toBe(false);expect(now.worlds.brindle).toBe('held');expect(now.score).toBe(score+800);
 await expect(page.locator('#keys-say')).toHaveText('The valley is held, and Brindle stays loud. 800 points.');expect(await worlds()).toEqual({elthera:'lost',brindle:'held'});
 const after=await drawn();await page.clock.runFor(100);expect(await drawn()).toBeGreaterThan(after);
 expect(errors).toEqual([]);
});

// The campaign (docs/WILDWAKE.md, "The campaign"): the worlds kept on the device as held and lost are marked on the
// galaxy map and named under it, with the valleys being fought over; once the Hush have arrived they come down on one
// more world a run; and a world the Starherd hold mends a shield on arrival.
test('the campaign is on the galaxy map: held worlds, worlds the Hush hold and valleys being fought over, each marked and named; a held world mends a shield',async({page})=>{
 allow(240000);
 await page.addInitScript(()=>{localStorage.setItem('seb-keys-worlds',JSON.stringify({elthera:'held',sunmere:'lost',nonsense:'won'}));
  localStorage.setItem('seb-keys-story',JSON.stringify({start:1,quiet:1,missions:1,unlocked:['cold','quiet'],read:['cold','quiet']}));});
 const {errors}=await open(page,()=>snapshot(),'?quality=phone');await begin(page);
 let now=await view(page);expect(now.worlds).toEqual({elthera:'held',sunmere:'lost'});
 // The Hush have arrived (the pilot knows their note), so they've come down on one more world this run.
 expect(now.hush.note).toBe(true);expect(typeof now.contested).toBe('string');expect(['elthera','sunmere','brindle','corvane','harbren']).not.toContain(now.contested);
 const fought=now.campaign.contested;expect(now.campaign).toMatchObject({held:[1],lost:[3]});expect(fought).toContain(3);expect(fought.length).toBe(2);
 // The map marks each, and names them under it.
 await page.locator('#keys-map-open').click();await page.clock.runFor(100);
 const shown=await page.evaluate(()=>window.SebKeysView.mapShown());
 expect(shown).toMatchObject({held:[1],lost:[3]});expect(shown.contested.sort()).toEqual([...fought].sort());
 for(const i of [1,3,...fought])expect(shown.names.some(n=>n.i===i)).toBe(true);
 const foot=page.locator('#keys-map .keys-map-foot p');
 await expect(foot).toContainText('A teal pennant is a world the Starherd hold: Elthera.');await expect(foot).toContainText('A violet splinter is one the Hush hold: Sunmere.');
 await expect(foot).toContainText(/Crossed strokes are where a valley is being fought over: (Sunmere, \w+|\w+, Sunmere)\./);
 if(process.env.SHOTS)await page.screenshot({path:`${process.env.SHOTS}/${test.info().project.name}-campaign-map.png`});
 await page.locator('#keys-map-close').click();await page.clock.runFor(100);
 // Arriving at the held world with a shield down, its ground crews mend one.
 await page.evaluate(()=>{window.SebKeysView.run.state.shields=1;});
 now=await goTo(page,1);expect(now.shields).toBe(2);
 await expect(page.locator('#keys-say')).toContainText('The Starherd hold Elthera, and its ground crews have mended a shield: 2 of 3.');
 await expect(page.locator('#keys-storm')).toContainText('The Starherd hold its valley.');
 await expect(page.locator('#keys-board')).not.toContainText('Battle for the valley');
 expect(errors).toEqual([]);
});

test('arrow keys turn and W thrusts; T chooses the next system along a lane and J jumps there',async({page})=>{
 allow(60000);
 const {errors}=await open(page);await begin(page);
 await page.keyboard.down('ArrowRight');await page.keyboard.down('w');await page.clock.runFor(600);await page.keyboard.up('ArrowRight');await page.keyboard.up('w');
 let now=await view(page);expect(now.ship.yaw).toBeGreaterThan(.5);expect(now.ship.speed).toBeGreaterThan(10);
 await expect(page.locator('#keys-jump')).toBeDisabled();
 await page.keyboard.press('t');now=await view(page);expect(now.neighbours).toContain(now.target);
 const to=now.target;
 await expect(page.locator('#keys-jump')).toBeEnabled();
 await page.keyboard.press('j');now=await view(page);expect(now.jumping).toBe(true);
 // With reduced motion a jump has no streaks and the view doesn't widen.
 expect(now.scene.streaks).toBe(false);expect(now.scene.fov).toBe(62);
 await page.clock.runFor(3000);now=await view(page);
 expect(now).toMatchObject({jumping:false,target:null,visited:2});expect(now.system.index).toBe(to);
 await expect(page.locator('#keys-system')).toHaveText(now.system.name);
 await expect(page.locator('#keys-say')).toContainText('Arrived at '+now.system.name+'.');
 expect(errors).toEqual([]);
});

test('with motion on, a jump streaks and widens the view',async({page})=>{
 await page.emulateMedia({reducedMotion:'no-preference'});
 const {errors}=await open(page);await expect(page.locator('#keys-motion')).toBeHidden();await begin(page);
 await page.keyboard.press('t');await page.keyboard.press('j');await page.clock.runFor(500);
 const now=await view(page);expect(now.jumping).toBe(true);expect(now.scene.streaks).toBe(true);expect(now.scene.fov).toBeGreaterThan(66);
 expect(errors).toEqual([]);
});

test('storms are written in words: a bear siege, a stampede, a quiet port and an uncharted system, each with its world\'s age where its founding is known',async({page})=>{
 allow(90000);
 const {errors}=await open(page);await begin(page);
 // The snapshot's order is the galaxy's: Sunmere is index 3, Harbren 2, Aerowen 7 and Brindle 6. Sunmere was founded in 2020
 // and Harbren in 2014; Aerowen and Brindle have no founding known, so no age and no rings or moons.
 const say=async(index,text,age,marks)=>{
  const at=await goTo(page,index);expect(at.system.index).toBe(index);await expect(page.locator('#keys-storm')).toHaveText(text);
  if(age)await expect(page.locator('#keys-age')).toHaveText(age);else await expect(page.locator('#keys-age')).toBeHidden();
  expect((await view(page)).scene).toMatchObject(marks);
 };
 await say(3,'Stormy · Bear siege · wind force 6.4','Founded in 2020 · 6 years: 1 moon',{rings:false,moons:1});
 await say(7,'Breezy · Stampede · wind force 3.0',null,{rings:false,moons:0});
 await say(2,'Quiet port: a harbour the space weather never reaches.','Founded in 2014 · 12 years: rings and 2 moons',{rings:true,moons:2});
 await say(6,"Uncharted: no one has read its weather. The radio is quiet here.",null,{rings:false,moons:0});
 expect(errors).toEqual([]);
});

test('the weather is read again as it changes: storms change and nothing moves',async({page})=>{
 const {errors,asked}=await open(page,n=>n?{...snapshot({elthera:{change_24h:-14},corvane:{change_24h:8}}),fetched_at:new Date(2026,9,21,16,0).toISOString()}:snapshot());await begin(page);
 const before=await view(page);expect(before.system.storm).toBe('Calm');
 await page.clock.fastForward(5*60*1000+1000);await page.clock.runFor(200);
 await expect(page.locator('#keys-say')).toHaveText('The space weather changed: 2 systems\' storms grew, and each offers a bonus defence.');
 const after=await view(page);
 // The core's storm grew, so it offers a bonus defence first: one wave as big as a defence's last, for twice its bonus.
 expect(after.offers).toEqual(['bonus','defend','raid','escort','land']);
 await expect(page.locator('#keys-offers .keys-offer-detail')).toHaveText(['1 wave of 7 bears · 1,000 for defending','3 waves · 500 for defending',
  '3 generators · 2 turrets · 600 for the core','3 freighters to see through · 3 raids · 600 for all of them','5 caches to find · 350 for finding them all']);
 expect(after.system.storm).toBe('Stormy');expect(after.code).toBe(before.code);expect(after.galaxy).toEqual(before.galaxy);
 expect(asked).toEqual([]);
 expect(errors).toEqual([]);
});

test('with nothing put in its place, the page flies the game\'s own galaxy: sixty stars in four sectors, weather that changes every quarter of an hour, and nothing asked for',async({page})=>{
 allow(60000);
 const {errors,asked}=await open(page,null);await begin(page);
 const before=await view(page);
 expect(before).toMatchObject({started:true,system:{core:true},galaxy:{systems:60}});
 expect(before.galaxy.sectors).toEqual(['Starherd Reach','Ursine Deep','Glass Verge','Ember Drift','Deep space']);
 await expect(page.locator('#keys-source')).toHaveText(/^Space weather, read today at .+\.$/);
 // A quarter of an hour on the weather has changed, and the same stars are where they were.
 await page.clock.fastForward(15*60*1000+1000);await page.clock.runFor(200);
 await expect(page.locator('#keys-say')).toHaveText(/^The space weather changed/);
 const after=await view(page);expect(after.code).toBe(before.code);expect(after.galaxy).toEqual(before.galaxy);expect(after.at).not.toBe(before.at);
 expect(asked).toEqual([]);expect(errors).toEqual([]);
});

test('the weather line fits beside the panel\'s buttons at its longest, read late yesterday, and an older game\'s kept reading is cleared away',async({page})=>{
 await page.addInitScript(()=>{try{if(!sessionStorage.getItem('old')){sessionStorage.setItem('old','1');localStorage.setItem('seb-keys-snapshot','{"ok":true}');}}catch(_){}});
 // Read at 11:45 PM the day before the test's 4 PM: "Space weather, read yesterday at 11:45 PM."
 const {errors}=await open(page,()=>({...snapshot(),fetched_at:new Date(2026,9,20,23,45).toISOString()}));await begin(page);
 await expect(page.locator('#keys-source')).toHaveText('Space weather, read yesterday at 11:45 PM.');
 expect(await smallTargets(page)).toEqual([]);
 expect(await page.evaluate(()=>localStorage.getItem('seb-keys-snapshot'))).toBe(null);
 expect(errors).toEqual([]);
});

test('touch buttons hold their keys, a tap on a star a lane leads to chooses it, and P pauses',async({page})=>{
 const {errors}=await open(page);await begin(page);
 const pad=page.locator('[data-keys=thrust]');
 await pad.dispatchEvent('pointerdown');expect(await page.evaluate(()=>window.SebKeysView.input.thrust)).toBe(true);
 await pad.dispatchEvent('pointerup');expect(await page.evaluate(()=>window.SebKeysView.input.thrust)).toBe(false);
 // Face the first system a lane leads to, then tap its star where it is drawn.
 await page.evaluate(()=>{const f=window.SebKeysView.flight,g=f.state,i=window.SebKeysView.state().neighbours[0],o=g.galaxy.systems[i],s=g.ship;
  const dx=o.x-s.x,dy=o.y-s.y,dz=o.z-s.z,d=Math.hypot(dx,dy,dz);s.yaw=Math.atan2(dx,-dz);s.pitch=Math.asin(dy/d);});
 await page.clock.runFor(300);
 const spot=await page.evaluate(()=>{const s=window.SebKeysView.state();for(const i of s.neighbours){const p=window.SebKeysView.where(i);if(p&&p.visible)return {i,...p};}return null;});
 expect(spot).not.toBeNull();
 // A tap that jitters a couple of pixels back and forth is still a tap, however many moves the device reports.
 const box=await page.locator('#keys-canvas').boundingBox(),tx=box.x+spot.x,ty=box.y+spot.y;
 await page.mouse.move(tx,ty);await page.mouse.down();
 for(let i=0;i<4;i++){await page.mouse.move(tx+2,ty);await page.mouse.move(tx,ty);}
 await page.mouse.up();
 expect((await view(page)).target).toBe(spot.i);
 await page.keyboard.press('p');await expect(page.locator('#keys-pause')).toHaveText('Carry on');
 const held=(await view(page)).ship;await page.keyboard.down('w');await page.clock.runFor(400);await page.keyboard.up('w');
 expect((await view(page)).ship).toEqual(held);
 // While paused, Space presses the focused button rather than firing.
 await page.locator('#keys-pause').focus();await page.keyboard.press(' ');await expect(page.locator('#keys-pause')).toHaveText('Pause');
 expect((await view(page)).lasers).toBe(0);
 // While flying, Space fires and doesn't press it.
 await page.keyboard.press(' ');await expect(page.locator('#keys-pause')).toHaveText('Pause');
 await page.keyboard.press('p');await expect(page.locator('#keys-pause')).toHaveText('Carry on');
 await page.locator('#keys-pause').click();await expect(page.locator('#keys-pause')).toHaveText('Pause');
 await page.evaluate(()=>window.dispatchEvent(new Event('blur')));await expect(page.locator('#keys-pause')).toHaveText('Carry on');
 // Nothing on the page runs off the side.
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
 expect(errors).toEqual([]);
});

// Where each of the controls along the bottom is, and which of them run into each other.
const dockBoxes=page=>page.evaluate(()=>{
 const box=s=>{const q=document.querySelector(s).getBoundingClientRect();return {x:q.left,y:q.top,width:q.width,height:q.height,right:q.right,bottom:q.bottom};};
 const at={stage:box('#keys'),fire:box('[data-keys=fire]'),boost:box('[data-keys=boost]'),thrust:box('[data-keys=thrust]'),jump:box('#keys-jump'),
  next:box('#keys-choose'),radar:box('#keys-map-open'),target:box('#keys-target'),board:box('#keys-board'),tally:box('.keys-tally'),actions:box('.keys-actions')},clash=[];
 at.fire.round=getComputedStyle(document.querySelector('[data-keys=fire]')).borderTopLeftRadius;
 const names=['fire','boost','thrust','jump','next','radar','target','board'];
 for(let i=0;i<names.length;i++)for(let j=i+1;j<names.length;j++){const a=at[names[i]],b=at[names[j]];
  if(a.width&&b.width&&a.x<b.right-.5&&a.right>b.x+.5&&a.y<b.bottom-.5&&a.bottom>b.y+.5)clash.push(names[i]+' and '+names[j]);}
 return {...at,clash};
});

test('on a touch screen each thumb has its own buttons: Fire a big circle directly above the map on the left, Boost and Thrust on the right with Jump and Next beside them, and the next system clear of them and of the middle, at any size',async({page},info)=>{
 test.skip(info.project.name!=='mobile','The sizes are set here');
 allow(90000);
 const {errors}=await open(page);await begin(page);
 // Turned on its side and back, a phone moves the next system's line each time.
 for(const [width,height] of [[390,844],[320,568],[375,667],[360,740],[844,390],[768,1024],[1280,900],[390,844]]){
  await page.setViewportSize({width,height});await page.clock.runFor(100);
  const at=await dockBoxes(page),size=width+' by '+height;
  // Fire is a big circle on the left, directly above the map and centred on it, and clear of the middle of the screen
  // even on a short phone. It stays inside the stage's left edge and the dock's safe-area gutter.
  expect(at.fire.x,size).toBeLessThan(at.stage.x+40);expect(at.fire.x,size).toBeGreaterThanOrEqual(at.stage.x+12);
  // On a short phone held upright, centred would reach the middle, so it lines up with the map's left edge instead.
  if(height<=680&&height>520)expect(Math.abs(at.fire.x-at.radar.x),size).toBeLessThan(1);
  else expect(Math.abs((at.fire.x+at.fire.width/2)-(at.radar.x+at.radar.width/2)),size).toBeLessThan(1);
  expect(at.fire.round,size).toBe('50%');expect(Math.abs(at.fire.width-at.fire.height),size).toBeLessThan(1);
  expect(at.fire.width,size).toBeGreaterThanOrEqual(80);
  expect(at.fire.bottom,size).toBeLessThanOrEqual(at.radar.y);expect(at.radar.y-at.fire.bottom,size).toBeLessThan(12);
  const l=at.stage.x+at.stage.width*.3,r=at.stage.x+at.stage.width*.7,t=at.stage.y+at.stage.height*.3,b=at.stage.y+at.stage.height*.65;
  expect(at.fire.x<r&&at.fire.right>l&&at.fire.y<b&&at.fire.bottom>t,size).toBe(false);
  expect(at.radar.bottom,size).toBeGreaterThan(at.stage.bottom-40);
  // The next system's line is clear of the middle too. A phone held upright has no room for it at the bottom, so it's
  // at the top right, under the points; anywhere else it's beside the map, at its top.
  expect(at.target.x<r&&at.target.right>l&&at.target.y<b&&at.target.bottom>t,size).toBe(false);
  if(width<=600&&height>520){
   expect(at.target.y,size).toBeGreaterThanOrEqual(at.tally.bottom);expect(at.target.y-at.tally.bottom,size).toBeLessThan(12);
   expect(Math.abs(at.target.right-at.tally.right),size).toBeLessThan(1);expect(at.target.bottom,size).toBeLessThan(t);
   // It wraps within the width of the buttons above it, so the system you're in keeps its room beside them.
   expect(Math.abs(at.target.x-at.actions.x),size).toBeLessThan(1);
  }else{expect(at.target.x,size).toBeGreaterThan(at.radar.right);expect(Math.abs(at.target.y-at.radar.y),size).toBeLessThan(1);}
  // Thrust is in the bottom right corner with Boost above it, and Next and Jump beside them, Jump the higher.
  expect(at.thrust.right,size).toBeGreaterThan(at.stage.right-40);expect(at.thrust.bottom,size).toBeGreaterThan(at.stage.bottom-40);
  expect(at.boost.bottom,size).toBeLessThanOrEqual(at.thrust.y);expect(Math.abs(at.boost.x-at.thrust.x),size).toBeLessThan(1);
  expect(at.next.right,size).toBeLessThanOrEqual(at.thrust.x);expect(Math.abs(at.next.y-at.thrust.y),size).toBeLessThan(1);
  expect(Math.abs(at.jump.y-at.boost.y),size).toBeLessThan(1);
  // Jump is below Fire's row and more than a fingertip to its right, so the thumb on Fire can't jump by accident; and
  // nothing runs into anything.
  expect(at.jump.y,size).toBeGreaterThanOrEqual(at.fire.bottom);expect(at.jump.x-at.fire.right,size).toBeGreaterThan(40);
  expect(at.clash,size).toEqual([]);
  expect(await smallTargets(page),size).toEqual([]);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),size).toBe(true);
 }
 expect(errors).toEqual([]);
});

// The dock that holds Fire and the radar keeps clear of a notch, a rounded corner and the home bar: its left, right and
// bottom edges add the screen's safe-area insets to their gutters (an emulated browser has none, so this reads the rule).
test('the touch controls keep the safe-area gutters on every edge they sit against',async()=>{
 const css=fs.readFileSync('static/keys/play.css','utf8');
 expect(css).toMatch(/\.keys-dock\{position:absolute;left:max\(12px,env\(safe-area-inset-left\)\);bottom:calc\(12px \+ env\(safe-area-inset-bottom\)\)/);
 expect(css).toMatch(/@media\(pointer:coarse\)\{\n \.keys-dock\{[^}]*right:max\(12px,env\(safe-area-inset-right\)\)/);
});

test('both thumbs fly at once: the left holds Fire as the right holds Thrust, and a thumb held on a button and slid steers as a drag does, even off the button',async({page})=>{
 allow(90000);
 const {errors}=await open(page);await begin(page);
 // The device's own touch, two thumbs at once. Each touch is a point; this emulated screen lifts them only all together.
 const cdp=await page.context().newCDPSession(page);
 await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
 const at=await dockBoxes(page),mid=(b,id,dx=0,dy=0)=>({x:b.x+b.width/2+dx,y:b.y+b.height/2+dy,id,radiusX:5,radiusY:5,force:1});
 const touch=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
 const state=()=>page.evaluate(()=>{const v=window.SebKeysView,s=v.state();return {...s.ship,fire:v.input.fire,thrust:v.input.thrust,lasers:s.lasers,mapOpen:s.mapOpen};});
 // A drag turns the ship half way round across the screen's shorter side, and so does a thumb slid on a button.
 const k=Math.PI/Math.min(at.stage.width,at.stage.height),close=(a,b)=>Math.abs(a-b)<1e-9;
 await touch('touchStart',[mid(at.fire,1)]);await touch('touchStart',[mid(at.fire,1),mid(at.thrust,2)]);
 await page.clock.runFor(400);
 let now=await state();
 expect(now).toMatchObject({fire:true,thrust:true});expect(now.lasers).toBeGreaterThan(0);expect(now.speed).toBeGreaterThan(5);
 // A thumb that only jitters on Fire doesn't turn the ship.
 let before=now;
 for(const dx of [4,-4,5,-5,0])await touch('touchMove',[mid(at.fire,1,dx,dx/2),mid(at.thrust,2)]);
 await page.clock.runFor(300);now=await state();
 expect(now.yaw).toBe(before.yaw);expect(now.pitch).toBe(before.pitch);
 // Slid right, the ship turns right as far as the thumb slides, while it fires; held still there, it turns no more.
 before=now;await touch('touchMove',[mid(at.fire,1,30,0),mid(at.thrust,2)]);await page.clock.runFor(300);
 now=await state();expect(close(now.yaw-before.yaw,30*k)).toBe(true);expect(now.fire).toBe(true);expect(close(now.pitch,before.pitch)).toBe(true);
 await expect(page.locator('#keys-drag')).toBeHidden();
 before=now;await page.clock.runFor(300);now=await state();expect(now.yaw).toBe(before.yaw);
 // Slid up, it climbs; and a thumb slid right off Fire, across the map, still fires and steers, and doesn't open the map.
 before=now;await touch('touchMove',[mid(at.fire,1,30,-50),mid(at.thrust,2)]);await page.clock.runFor(300);
 now=await state();expect(close(now.pitch-before.pitch,50*k)).toBe(true);
 before=now;await touch('touchMove',[mid(at.radar,1),mid(at.thrust,2)]);await page.clock.runFor(300);
 now=await state();expect(now).toMatchObject({fire:true,thrust:true,mapOpen:false});expect(now.pitch).toBeLessThan(before.pitch);
 // Lifted, both thumbs let go, the ship stops turning, and a thumb lifted over the map doesn't open it.
 await touch('touchEnd',[]);await page.clock.runFor(50);before=await state();
 expect(before).toMatchObject({fire:false,thrust:false,mapOpen:false});
 await page.clock.runFor(300);now=await state();expect(now.yaw).toBe(before.yaw);expect(now.pitch).toBe(before.pitch);
 // The thumb on Thrust steers too, slid; and a thumb on Fire leaves the other free to drag anywhere and steer.
 before=now;await touch('touchStart',[mid(at.thrust,2)]);await touch('touchMove',[mid(at.thrust,2,-40,0)]);await page.clock.runFor(300);
 now=await state();expect(now.thrust).toBe(true);expect(close(now.yaw-before.yaw,-40*k)).toBe(true);
 await touch('touchEnd',[]);await page.clock.runFor(50);
 const space={x:at.stage.x+at.stage.width*.5,y:at.stage.y+at.stage.height*.45};
 before=await state();await touch('touchStart',[mid(at.fire,1)]);await touch('touchStart',[mid(at.fire,1),{...space,id:3,radiusX:5,radiusY:5,force:1}]);
 await touch('touchMove',[mid(at.fire,1),{x:space.x+40,y:space.y,id:3,radiusX:5,radiusY:5,force:1}]);await page.clock.runFor(300);
 now=await state();expect(now.fire).toBe(true);expect(close(now.yaw-before.yaw,40*k)).toBe(true);
 await touch('touchEnd',[]);await page.clock.runFor(50);expect((await state()).fire).toBe(false);
 // Each thumb lets go on its own. As this screen can't lift one touch of two, the mouse is the left thumb here, and it
 // too steers off the button: slid right past Fire it turns, slid up there it climbs, and let go over the map it stops.
 const fire={x:at.fire.x+at.fire.width/2,y:at.fire.y+at.fire.height/2},off=at.fire.right+20;
 await touch('touchStart',[mid(at.thrust,2)]);
 await page.mouse.move(fire.x,fire.y);await page.mouse.down();await page.clock.runFor(50);before=await state();
 await page.mouse.move(off,fire.y,{steps:5});await page.clock.runFor(300);
 now=await state();expect(now).toMatchObject({fire:true,thrust:true});expect(now.yaw).toBeGreaterThan(before.yaw+.1);
 before=now;await page.mouse.move(off,fire.y-60,{steps:3});await page.clock.runFor(300);
 now=await state();expect(now.pitch).toBeGreaterThan(before.pitch+.1);
 await page.mouse.move(at.radar.x+at.radar.width/2,at.radar.y+at.radar.height/2,{steps:3});
 await page.mouse.up();await page.clock.runFor(50);before=await state();
 expect(before).toMatchObject({fire:false,thrust:true,mapOpen:false});
 await page.clock.runFor(300);now=await state();
 expect(now).toMatchObject({fire:false,thrust:true});expect(now.yaw).toBe(before.yaw);expect(now.pitch).toBe(before.pitch);
 await page.mouse.move(fire.x,fire.y);await page.mouse.down();await page.clock.runFor(50);
 await touch('touchEnd',[]);await page.clock.runFor(50);
 expect(await state()).toMatchObject({fire:true,thrust:false});
 await page.mouse.up();await page.clock.runFor(50);
 // Pausing lets go of whatever a thumb holds, and a thumb still down steers no more when the run carries on.
 await touch('touchStart',[mid(at.fire,1)]);await touch('touchMove',[mid(at.fire,1,50,0)]);await page.clock.runFor(100);
 expect((await state()).fire).toBe(true);
 await page.keyboard.press('p');before=await state();expect(before.fire).toBe(false);
 await page.keyboard.press('p');await page.clock.runFor(300);now=await state();
 expect(now.yaw).toBe(before.yaw);expect(now.fire).toBe(false);
 await touch('touchMove',[mid(at.fire,1,90,0)]);await page.clock.runFor(300);expect((await state()).yaw).toBe(before.yaw);
 await touch('touchEnd',[]);
 expect(errors).toEqual([]);
});

// Put the ship where the next step takes a gate or a pod, and no further. The game runs on in real time while the page is
// checked, so a ship left flying on could reach another pod or the next gate first. It goes through a gate from just short
// of it, too slowly to coast as far as the next gate. For a pod, the loose pods are held where they are (the rare one
// tired, so it doesn't run), the others moved well clear of the one it takes, as two pods spilled from one seam drift
// close together, and the ship waits, still, within reach of it.
const flyInto=(page,where)=>page.evaluate(where=>{
 const r=window.SebKeysView.run.state,f=r.fight,s=r.flight.ship,gate=where==='gate',loose=gate?[]:f.pods.filter(q=>!q.got&&!q.lost&&q.carried===null);
 for(const q of loose){q.vx=q.vy=q.vz=0;q.tired=true;}
 const p=gate?f.gates[f.gate]:loose[0],
  n=gate?{x:p.nx,y:p.ny,z:p.nz}:{x:0,y:0,z:-1},v=gate?30:0;
 for(const q of loose.slice(1)){const dx=q.x-p.x,dy=q.y-p.y,dz=q.z-p.z,d=Math.hypot(dx,dy,dz)||1;q.x=p.x+dx/d*40;q.y=p.y+dy/d*40;q.z=p.z+dz/d*40;}
 f.bears.length=0;s.x=p.x-n.x;s.y=p.y-n.y;s.z=p.z-n.z;s.vx=n.x*v;s.vy=n.y*v;s.vz=n.z*v;
 s.yaw=Math.atan2(n.x,-n.z);s.pitch=Math.asin(Math.max(-1,Math.min(1,n.y)));return gate?null:{item:p.kind,rare:p.rare};},where);
// Hold the ship still off a salvage's seam, out from its face, facing it.
const standOff=(page,id,k)=>page.evaluate(([id,k])=>{
 const r=window.SebKeysView.run.state,seam=r.fight.seams.find(x=>x.id===id),s=r.flight.ship;
 s.x=seam.x+seam.nx*k;s.y=seam.y+seam.ny*k;s.z=seam.z+seam.nz*k;s.vx=s.vy=s.vz=0;s.speed=0;
 const dx=seam.x-s.x,dy=seam.y-s.y,dz=seam.z-s.z;s.yaw=Math.atan2(dx,-dz);s.pitch=Math.asin(dy/Math.hypot(dx,dy,dz));},[id,k]);
// Shoot a seam from off its face till it cracks.
async function crackSeam(page,id,k=30){
 await page.evaluate(()=>{window.SebKeysView.input.fire=true;});
 for(let i=0;i<60;i++){
  await standOff(page,id,k);await page.clock.runFor(50);
  if(await page.evaluate(id=>window.SebKeysView.run.state.fight.seams.find(x=>x.id===id).cracked,id))break;
 }
 await page.evaluate(()=>{window.SebKeysView.input.fire=false;});
}
// A salvage's seam: one that seals in the rare pod, or one that doesn't. The wreck's bears are sent away, and kept
// for a test to bring back.
const seamOf=(page,rare)=>page.evaluate(rare=>{const f=window.SebKeysView.run.state.fight;if(f.bears.length)window.__bear={...f.bears[0]};f.bears.length=0;
 return f.seams.find(x=>x.pods.some(p=>p.rare)===rare).id;},rare);

test('with a thumb held on Thrust, a second finger still takes a mission, chooses the next system and pauses, and a greyed-out Jump does nothing',async({page})=>{
 // A browser makes no click for a tap while another finger is down (Seb, 11 November: guns couldn't be swapped while
 // walking), so these buttons act on the finger itself.
 allow(90000);
 const {errors}=await open(page);await begin(page);
 const cdp=await page.context().newCDPSession(page);
 await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
 const at=await dockBoxes(page),mid=(b,id)=>({x:b.x+b.width/2,y:b.y+b.height/2,id,radiusX:5,radiusY:5,force:1});
 const touch=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
 const held=mid(at.thrust,1);let id=2;
 const tap=async selector=>{const p=mid(await page.locator(selector).first().boundingBox(),id++);
  await touch('touchStart',[held,p]);await touch('touchEnd',[p]);await page.clock.runFor(60);};
 await touch('touchStart',[held]);await page.clock.runFor(200);
 expect(await page.evaluate(()=>window.SebKeysView.input.thrust)).toBe(true);
 // Jump is greyed out with no system chosen: a tap on it does nothing.
 await expect(page.locator('#keys-jump')).toBeDisabled();
 await tap('#keys-jump');let now=await view(page);expect(now.jumping).toBe(false);expect(now.target).toBeNull();
 // Next chooses a system a lane leads to, and Jump lights up.
 await tap('#keys-choose');now=await view(page);expect(now.neighbours).toContain(now.target);
 await expect(page.locator('#keys-jump')).toBeEnabled();
 await expect(page.locator('#keys-offers .keys-offer-name')).toHaveText(['Salvage','Scan the anomalies','Land and explore']);
 // A mission on the board is taken with a tap while Thrust is held (as the finger lifts, so a finger scrolling the
 // board doesn't take one), and Thrust stays held.
 await tap('#keys-offers .keys-offer');now=await view(page);
 expect(now.fight).toMatchObject({kind:'salvage'});expect(now.offers).toEqual([]);
 expect(await page.evaluate(()=>window.SebKeysView.input.thrust)).toBe(true);
 // And Pause pauses, letting Thrust go though the thumb is still on it.
 await tap('#keys-pause');await expect(page.locator('#keys-paused')).toBeVisible();
 expect(await page.evaluate(()=>window.SebKeysView.input.thrust)).toBe(false);
 await touch('touchEnd',[]);await page.clock.runFor(60);
 expect(errors).toEqual([]);
});

test('each system lists its missions: a salvage cracks open a wreck for pods for the hold, and a storm run counts its gates against the clock',async({page})=>{
 allow(90000);
 const {errors,asked}=await open(page);await begin(page);
 // The core is calm, so it offers a salvage, a recon or a landing. A tap or click on a button takes it.
 await expect(page.locator('#keys-say')).toHaveText(/^Arrived at the core: Corvane\. 3 missions here: Salvage, scan the anomalies or land and explore\. (Press 1, 2 or 3 to take one|Tap one below to take it)\. The radio has gone quiet at Brindle: it's marked on the map\.$/);
 await expect(page.locator('#keys-offers .keys-offer-name')).toHaveText(['Salvage','Scan the anomalies','Land and explore']);
 await expect(page.locator('#keys-offers .keys-offer-detail')).toHaveText(['3 seams to crack · 6 pods for the hangar','3 anomalies to scan in 75 seconds · 150 for all of them','3 caches to find · 150 for finding them all']);
 await page.locator('#keys-offers .keys-offer').first().click();
 let now=await view(page);expect(now.fight).toMatchObject({kind:'salvage',got:0,total:6,seams:3,cracked:0,lost:0});expect(now.offers).toEqual([]);
 await expect(page.locator('#keys-board')).toBeHidden();
 await expect(page.locator('#keys-say')).toHaveText("Salvage: shoot the wreck's 3 glowing seams to crack it open, and catch its 6 pods before the bears take them.");
 await expect(page.locator('#keys-fight')).toHaveText('Salvage · 0 of 3 seams cracked · 0 of 6 pods');
 await page.clock.runFor(100);now=await view(page);expect(now.scene).toMatchObject({wreck:true,seams:3,holes:0,pods:0,gates:0});
 // A seam shot open spills its pods, and one is caught.
 await crackSeam(page,await seamOf(page,false));
 await expect(page.locator('#keys-say')).toHaveText('Seam 1 of 3 cracked: 2 pods spilled.');
 await expect(page.locator('#keys-fight')).toHaveText('Salvage · 1 of 3 seams cracked · 0 of 6 pods');
 await page.clock.runFor(100);now=await view(page);expect(now.scene).toMatchObject({seams:2,holes:1,pods:2});
 const {item}=await flyInto(page,'pod');await page.clock.runFor(100);
 await expect(page.locator('#keys-say')).toHaveText('Pod 1 of 6: '+(item==='part'?'a part':'a paint pot')+' for the hangar.');
 await expect(page.locator('#keys-fight')).toHaveText('Salvage · 1 of 3 seams cracked · 1 of 6 pods');
 await expect(page.locator('#keys-hold')).toHaveText(item==='part'?'Hold: 1 part · 0 paint pots':'Hold: 0 parts · 1 paint pot');
 expect((await view(page)).score).toBe(40);
 // Dapple is severe: a defence, a storm run, a raid or an escort. 2 takes the storm run.
 now=await goTo(page,4);expect(now.offers).toEqual(['defend','storm','raid','escort']);
 await expect(page.locator('#keys-offers .keys-offer-name')).toHaveText(['Defend the world','Storm run','Raid the mothership','Escort the convoy']);
 await expect(page.locator('#keys-offers .keys-offer-detail')).toHaveText(['4 waves · 750 for defending','5 gates in 45 seconds','4 generators · 3 turrets · 900 for the core','4 freighters to see through · 4 raids · 750 for all of them']);
 await page.keyboard.press('2');now=await view(page);expect(now.fight).toMatchObject({kind:'storm',gate:0,gates:5});
 await expect(page.locator('#keys-say')).toHaveText('Storm run: fly through 5 gates to the eye in 45 seconds. A rock costs 3 seconds.');
 await expect(page.locator('#keys-fight')).toHaveText('Storm run · gate 1 of 5 · 45 seconds left');
 await page.clock.runFor(100);now=await view(page);expect(now.scene).toMatchObject({gates:5,rocks:16,eye:true,pods:0});
 // The game runs on in real time while the page is checked, so the ship, sent through the first gate at speed, could
 // reach a rock before the clock runs out. The rocks go first, so only the clock can end the run (test_keys_missions.cjs
 // covers what a rock costs).
 await page.evaluate(()=>{window.SebKeysView.run.state.fight.rocks.length=0;});
 await flyInto(page,'gate');await page.clock.runFor(100);
 await expect(page.locator('#keys-say')).toHaveText('Gate 1 of 5.');await expect(page.locator('#keys-fight')).toHaveText(/^Storm run · gate 2 of 5 · 4[45] seconds left$/);
 // The clock running out fails it, and it's on offer again.
 await page.evaluate(()=>{const r=window.SebKeysView.run.state;r.fight.bears.length=0;r.fight.deadline=r.time+.3;});await page.clock.runFor(600);
 await expect(page.locator('#keys-say')).toHaveText('Out of time. The storm run is still on offer here.');
 now=await view(page);expect(now.fight).toBeNull();expect(now.offers).toEqual(['defend','storm','raid','escort']);await expect(page.locator('#keys-board')).toBeVisible();
 expect(now.hold.parts+now.hold.paint).toBe(1);
 expect(asked).toEqual([]);expect(errors).toEqual([]);
});

test('a salvage\'s wreck: a sealed seam locks the sights and cracks to a hole, the radar and a mark show the wreck, a bear grabs a pod and gets away with it, and the rare pod runs',async({page})=>{
 allow(90000);
 const {errors,asked}=await open(page);await begin(page);
 await page.locator('#keys-offers .keys-offer').first().click();await page.clock.runFor(100);
 // Off a seam's face the crosshair turns green and a bracket closes round the seam; the radar shows the wreck.
 // The camera settles behind the ship within half a second of its being moved.
 const seam=await seamOf(page,false);await standOff(page,seam,30);await page.clock.runFor(600);
 let now=await view(page);expect(now.sights).toEqual({shown:true,aim:true,locked:null,seam,target:null,cache:null});
 await expect(page.locator('#keys-lock')).toBeVisible();await expect(page.locator('#keys-aim')).toHaveClass(/is-locked/);
 expect(now.radar.wreck).toBe(true);expect(now.radar.seams).toBeGreaterThan(0);
 // Facing away from it, a mark at the edge of the screen points the way to it.
 await page.evaluate(()=>{window.SebKeysView.run.state.flight.ship.yaw+=Math.PI;});await page.clock.runFor(600);
 expect((await view(page)).marks).toBe(1);
 // Each hit clanks, and the last cracks it open, to a hole.
 await crackSeam(page,seam);await page.clock.runFor(100);now=await view(page);
 expect(now.scene).toMatchObject({seams:2,holes:1,pods:2});expect(unheard(now.sound,['clank','crack'])).toEqual([]);
 expect(now.sights.seam).not.toBe(seam);
 // A bear that reaches a loose pod grabs it, and makes off with it.
 await page.evaluate(()=>{const r=window.SebKeysView.run.state,f=r.fight,p=f.pods.find(q=>!q.rare),s=r.flight.ship,w=f.wreck;
  s.x=w.x+w.up.x*90;s.y=w.y+w.up.y*90;s.z=w.z+w.up.z*90;s.vx=s.vy=s.vz=0;
  f.bears.push({...window.__bear,id:777,x:p.x+4,y:p.y,z:p.z,fx:p.x+4,fy:p.y,fz:p.z,vx:0,vy:0,vz:0,cargo:null});});
 await page.clock.runFor(300);
 await expect(page.locator('#keys-say')).toHaveText('A bear grabbed a pod. Shoot it and it lets go.');
 // Clear away from the world, it's lost.
 await page.evaluate(()=>{const f=window.SebKeysView.run.state.fight,b=f.bears.find(o=>o.id===777),w=f.world,d=Math.hypot(b.x-w.x,b.y-w.y,b.z-w.z),k=149/d;
  b.x=w.x+(b.x-w.x)*k;b.y=w.y+(b.y-w.y)*k;b.z=w.z+(b.z-w.z)*k;b.fx=b.x;b.fy=b.y;b.fz=b.z;b.vx=(b.x-w.x)/149*10;b.vy=(b.y-w.y)/149*10;b.vz=(b.z-w.z)/149*10;});
 await page.clock.runFor(300);
 await expect(page.locator('#keys-say')).toHaveText('A bear got away with a pod.');
 await expect(page.locator('#keys-fight')).toHaveText('Salvage · 1 of 3 seams cracked · 0 of 6 pods · 1 lost');
 expect(unheard((await view(page)).sound,['taken','lost'])).toEqual([]);
 // The seam with the rare pod, cracked from well off; the ship coming near sets it running.
 const rare=await seamOf(page,true);await crackSeam(page,rare,70);
 await expect(page.locator('#keys-say')).toHaveText('Seam 2 of 3 cracked: 2 pods spilled. One is rare, and runs from the ship.');
 await page.clock.runFor(100);expect((await view(page)).scene.rare).toBe(1);
 await page.evaluate(()=>{const r=window.SebKeysView.run.state,p=r.fight.pods.find(q=>q.rare),s=r.flight.ship;s.x=p.x+15;s.y=p.y;s.z=p.z;s.vx=s.vy=s.vz=0;});
 await page.clock.runFor(200);
 await expect(page.locator('#keys-say')).toHaveText('The rare pod is running. Catch it.');
 expect(unheard((await view(page)).sound,['runs'])).toEqual([]);
 expect(errors).toEqual([]);expect(asked).toEqual([]);
});

// A raid's mothership made quiet for a test: its turrets and bay wait and its bears are sent away.
const hush=page=>page.evaluate(()=>{const f=window.SebKeysView.run.state.fight;for(const t of f.targets)if(t.kind==='turret'||t.kind==='bay')t.next=1e9;f.bears.length=0;});
// Hold the ship still off one of a raid's targets, k units out: straight out from one on a flank, or from a slant with
// a clear line to one on the back or the belly, as the ship can't climb or dive past 66 degrees; and face it.
const offTarget=(page,id,k)=>page.evaluate(([id,k])=>{
 const r=window.SebKeysView.run.state,f=r.fight,m=f.mothership,t=f.targets.find(o=>o.id===id),s=r.flight.ship,n={x:t.nx,y:t.ny,z:t.nz};
 const unit=v=>{const d=Math.hypot(v.x,v.y,v.z)||1;return {x:v.x/d,y:v.y/d,z:v.z/d};},along=(p,d,j)=>({x:p.x+d.x*j,y:p.y+d.y*j,z:p.z+d.z*j});
 const blocked=(a,b)=>f.hull.some(h=>{const v={x:b.x-a.x,y:b.y-a.y,z:b.z-a.z},d=Math.hypot(v.x,v.y,v.z),u=unit(v),j=Math.max(0,Math.min(d,(h.x-a.x)*u.x+(h.y-a.y)*u.y+(h.z-a.z)*u.z));
  return Math.hypot(a.x+u.x*j-h.x,a.y+u.y*j-h.y,a.z+u.z*j-h.z)<h.r+.4;});
 const ways=Math.abs(n.x*m.up.x+n.y*m.up.y+n.z*m.up.z)>.8?[m.ax,m.side].flatMap(a=>[1,-1].map(j=>unit({x:n.x+a.x*j,y:n.y+a.y*j,z:n.z+a.z*j}))):[n];
 const spot=ways.map(w=>along(t,w,k)).find(p=>!blocked(p,along(t,unit({x:p.x-t.x,y:p.y-t.y,z:p.z-t.z}),t.r+1)));
 Object.assign(s,spot,{vx:0,vy:0,vz:0,speed:0});const dx=t.x-s.x,dy=t.y-s.y,dz=t.z-s.z;s.yaw=Math.atan2(dx,-dz);s.pitch=Math.asin(dy/Math.hypot(dx,dy,dz));},[id,k]);
// Shoot one of a raid's targets from off it till it's down, or for a while.
async function hitTarget(page,id,k=30,most=60){
 await page.evaluate(()=>{window.SebKeysView.input.fire=true;});
 for(let i=0;i<most;i++){await offTarget(page,id,k);await page.clock.runFor(50);
  if(await page.evaluate(id=>{const f=window.SebKeysView.run.state.fight;return !f||f.targets.find(o=>o.id===id).down;},id))break;}
 await page.evaluate(()=>{window.SebKeysView.input.fire=false;});
}
const targetsOf=(page,kind)=>page.evaluate(kind=>window.SebKeysView.run.state.fight.targets.filter(t=>t.kind===kind).map(t=>t.id),kind);

test('a raid\'s mothership: its generators lock the sights and go down, the core\'s shield holds till the last, a turret\'s bolt costs a shield, the bay shuts, and the mothership blows as the ship gets clear',async({page})=>{
 allow(120000);
 const {errors,asked}=await open(page,()=>snapshot({corvane:{change_24h:7.2}}));await begin(page);
 // The core is stormy: a defence, a raid, an escort or a landing. 2 takes the raid.
 await expect(page.locator('#keys-offers .keys-offer-name')).toHaveText(['Defend the world','Raid the mothership','Escort the convoy','Land and explore']);
 await expect(page.locator('#keys-offers .keys-offer-detail')).toHaveText(['3 waves · 500 for defending','3 generators · 2 turrets · 600 for the core',
  '3 freighters to see through · 3 raids · 600 for all of them','5 caches to find · 350 for finding them all']);
 await page.keyboard.press('2');await page.clock.runFor(100);
 let now=await view(page);expect(now.fight).toMatchObject({kind:'raid',generators:3,down:0,turrets:2,silenced:0,bay:'open',core:{left:8,hits:8,down:false},escape:false});
 await expect(page.locator('#keys-say')).toHaveText("Raid: shoot out the mothership's 3 generators to bring down its core's shield, then hit the core in its spine. Its turrets fire back, so keep moving.");
 await expect(page.locator('#keys-fight')).toHaveText('Raid · 0 of 3 generators down');
 expect(now.scene).toMatchObject({mothership:true,generators:3,turrets:2,shield:true,core:'shielded',doors:false,wreck:false});
 await hush(page);
 // Off a generator the crosshair locks on to it, and the radar shows the mothership with a dot for each generator.
 const gens=await targetsOf(page,'generator');await offTarget(page,gens[0],30);await page.clock.runFor(600);
 now=await view(page);expect(now.sights).toEqual({shown:true,aim:true,locked:null,seam:null,target:gens[0],cache:null});
 await expect(page.locator('#keys-lock')).toBeVisible();expect(now.radar).toMatchObject({mothership:true,generators:3,core:false});
 // Facing away, a mark at the edge points to each generator.
 await page.evaluate(()=>{const s=window.SebKeysView.run.state.flight.ship;s.yaw+=Math.PI;s.pitch=0;});await page.clock.runFor(600);
 expect((await view(page)).marks).toBe(3);
 // Two generators shot out; the core's shield holds while the third stands.
 for(const [i,id] of gens.slice(0,2).entries()){await hitTarget(page,id);await expect(page.locator('#keys-say')).toHaveText('Generator '+(i+1)+' of 3 down.');}
 await expect(page.locator('#keys-fight')).toHaveText('Raid · 2 of 3 generators down');expect((await view(page)).score).toBe(200);
 const [core]=await targetsOf(page,'core');await hitTarget(page,core,26,6);
 await expect(page.locator('#keys-say')).toHaveText("The core's shield holds while 1 generator stands.");
 expect((await view(page)).fight.core.left).toBe(8);
 await hitTarget(page,gens[2]);
 await expect(page.locator('#keys-say')).toHaveText("Generator 3 of 3 down: the core's shield is down. Hit the core from above.");
 await expect(page.locator('#keys-fight')).toHaveText('Raid · the core is open · 0 of 8 hits');
 await page.clock.runFor(100);now=await view(page);expect(now.scene).toMatchObject({generators:0,shield:false,core:'open'});
 expect(now.radar).toMatchObject({generators:0,core:true});expect(unheard(now.sound,['clank','down','shielded'])).toEqual([]);
 // A turret fires at the ship held still in its sight: its bolt shows, and costs a shield.
 const [gun]=await targetsOf(page,'turret');await offTarget(page,gun,60);
 await page.evaluate(id=>{window.SebKeysView.run.state.fight.targets.find(o=>o.id===id).next=.05;},gun);await page.clock.runFor(250);
 now=await view(page);expect(now.fight.bolts).toBe(1);expect(now.scene.bolts).toBe(1);
 await page.clock.runFor(2000);
 await expect(page.locator('#keys-say')).toHaveText('A bolt hit the ship. Shields 2 of 3.');
 now=await view(page);expect(now.shields).toBe(2);expect(unheard(now.sound,['bolt','hit'])).toEqual([]);
 await page.evaluate(id=>{window.SebKeysView.run.state.fight.targets.find(o=>o.id===id).next=1e9;},gun);
 // The bay shot shut: its doors close.
 const [bay]=await targetsOf(page,'bay');await hitTarget(page,bay);
 await expect(page.locator('#keys-say')).toHaveText('The bay is shut for 20 seconds.');
 await expect(page.locator('#keys-fight')).toHaveText('Raid · the core is open · 0 of 8 hits · the bay is shut');
 await page.clock.runFor(100);now=await view(page);expect(now.scene.doors).toBe(true);expect(now.fight.bay).toBe('shut');expect(unheard(now.sound,['shut'])).toEqual([]);
 // The core shot down: it breaks up, and the line counts the seconds left to get clear.
 await hitTarget(page,core,26,80);
 await expect(page.locator('#keys-say')).toHaveText('The core is down and the mothership is breaking up. Get clear: 6 seconds.');
 await expect(page.locator('#keys-fight')).toHaveText(/^Raid · get clear · [56] seconds left$/);
 now=await view(page);expect(now.fight.escape).toBe(true);expect(now.scene).toMatchObject({fires:0,core:'down'});expect(now.marks).toBe(0);
 // Out past its reach, it blows behind the ship: the raid is done, for 600 points and 2 parts.
 const score=now.score;
 await page.evaluate(()=>{const r=window.SebKeysView.run.state,m=r.fight.mothership,s=r.flight.ship;Object.assign(s,{x:m.x+m.up.x*110,y:m.y+m.up.y*110,z:m.z+m.up.z*110,vx:0,vy:0,vz:0});});
 await page.clock.runFor(150);
 await expect(page.locator('#keys-say')).toHaveText('Raid done: the mothership blew up. 600 points. Hold: 2 parts · 0 paint pots.');
 now=await view(page);expect(now.fight).toBeNull();expect(now.score).toBe(score+600);expect(now.hold).toEqual({parts:2,paint:0});expect(now.shields).toBe(2);
 expect(now.scene).toMatchObject({mothership:false,blast:true});expect(now.offers).toEqual(['defend','escort','land']);expect(unheard(now.sound,['rumble','win'])).toEqual([]);
 await page.clock.runFor(1600);expect((await view(page)).scene.blast).toBe(false);
 expect(errors).toEqual([]);expect(asked).toEqual([]);
});

// Run the clock in small slices till the page's state passes a test, or give up.
async function until(page,ok,most=200){for(let i=0;i<most;i++){if(ok(await view(page)))return view(page);await page.clock.runFor(50);}return view(page);}
// Move a landing on to a moment, in seconds from going through the beacon (or from climbing back aboard).
const landingAt=(page,k)=>page.evaluate(k=>{const r=window.SebKeysView.run.state;r.fight.since=r.time-k;},k);

// The rover (static/keys/rover.js; Seb, 13 November): landed, the Rover button by the ship lowers the ramp at its tail
// and the rover rolls down it, the pilot at its wheel; W drives it, faster than a walk; Get out steps out beside it,
// Get in back in; walking back aboard stows it.
// With motion on, changing the view at the rover's wheel glides the camera there over a moment rather than jumping, and
// it gets there (#533).
// The contracts beyond the salvage: a convoy to escort through raids of bears out to its jump ring, and a quiet world's
// anomalies to scan. Each says what it asks on the board and when it's taken, keeps an objective line, marks where to
// go, draws what it's about and pays in points when it's done.
test('an escort: the convoy and its jump ring are drawn and marked, raids come at it, a dent is said, and seeing it through pays its share',async({page})=>{
 const {errors,asked}=await open(page,()=>snapshot({corvane:{change_24h:7.2}}));await begin(page);
 await expect(page.locator('#keys-offers .keys-offer-name')).toHaveText(['Defend the world','Raid the mothership','Escort the convoy','Land and explore']);
 await page.keyboard.press('3');let now=await view(page);
 expect(now.fight).toMatchObject({kind:'escort',ships:3,through:0,lost:0,raid:0,raids:3,hulls:[3,3,3]});
 await expect(page.locator('#keys-say')).toHaveText("Escort the convoy: 3 freighters of the Starherd's are making for their jump ring. 3 raids of bears will come at them from ahead, and a freighter dented three times is lost. Shoot the bears before they reach them.");
 await expect(page.locator('#keys-fight')).toHaveText('Escort · 3 freighters flying · raid 1 of 3 coming');
 await page.clock.runFor(100);now=await view(page);expect(now.scene).toMatchObject({convoy:3,gates:1,anomalies:0});
 // The first raid comes now: three bears ahead of the lead freighter.
 await page.evaluate(()=>{const r=window.SebKeysView.run.state;r.fight.nextRaid=r.time;});await page.clock.runFor(100);
 await expect(page.locator('#keys-say')).toHaveText('Raid 1 of 3: 3 bears coming at the convoy from ahead.');
 await expect(page.locator('#keys-fight')).toHaveText('Escort · 3 freighters flying · 3 bears on them');
 // A bear set on the lead freighter dents it.
 await page.evaluate(()=>{const f=window.SebKeysView.run.state.fight,b=f.bears[0],s=f.ships[0];Object.assign(b,{x:s.x,y:s.y,z:s.z,fx:s.x,fy:s.y,fz:s.z,vx:0,vy:0,vz:0});});
 await page.clock.runFor(100);
 await expect(page.locator('#keys-say')).toHaveText("A bear reached a freighter. 2 more and it's lost.");
 now=await view(page);expect(now.fight.hulls).toEqual([2,3,3]);
 // No more raids; the convoy nearly at its ring, and through it, each freighter in turn.
 await page.evaluate(()=>{const f=window.SebKeysView.run.state.fight;f.bears.length=0;f.raids=f.raid;});await page.clock.runFor(100);
 await expect(page.locator('#keys-fight')).toHaveText('Escort · 3 freighters flying · no more raids');
 await page.evaluate(()=>{const f=window.SebKeysView.run.state.fight;f.gone=f.convoy.length+2*f.ships[1].back-.5;});
 await page.clock.runFor(300);
 await expect(page.locator('#keys-say')).toHaveText(/Escort done: 3 of 3 freighters through, 600 points\.$/);
 now=await view(page);expect(now.fight).toBeNull();expect(now.score).toBe(600);expect(now.offers).toEqual(['defend','raid','land']);
 expect(now.scene).toMatchObject({convoy:0,gates:0});
 expect(errors).toEqual([]);expect(asked).toEqual([]);
});

test('a recon: the anomalies are drawn and marked, holding close fills a scan, and every one scanned in time pays the reward',async({page})=>{
 allow(60000);
 const {errors,asked}=await open(page);await begin(page);
 await page.keyboard.press('2');let now=await view(page);
 expect(now.fight).toMatchObject({kind:'recon',scanned:0,total:3,scans:[0,0,0]});
 await expect(page.locator('#keys-say')).toHaveText('Scan the anomalies: hold the ship close to each of the 3 strange lights round this world till its scan fills, all within 75 seconds.');
 await expect(page.locator('#keys-fight')).toHaveText('Recon · 0 of 3 scanned · 75 seconds left');
 await page.clock.runFor(100);now=await view(page);expect(now.scene).toMatchObject({anomalies:3,gates:0,convoy:0});
 // Out of sight, each anomaly still to scan is marked at the edge of the screen; behind the ship, all three are.
 await page.evaluate(()=>{const r=window.SebKeysView.run.state,s=r.flight.ship;r.fight.bears.length=0;
  const a=r.fight.anomalies;let x=0,y=0,z=0;for(const o of a){x+=o.x;y+=o.y;z+=o.z;}x/=a.length;y/=a.length;z/=a.length;
  Object.assign(s,{x:x,y:y+400,z:z,vx:0,vy:0,vz:0,speed:0,pitch:.5});});
 await page.clock.runFor(100);
 expect(await page.locator('.keys-mark.is-goal:not([hidden])').count()).toBe(3);
 // Held within reach of the first, its scan fills in two seconds and pays.
 const holdAt=i=>page.evaluate(i=>{const r=window.SebKeysView.run.state;if(!r.fight)return;const a=r.fight.anomalies[i];r.fight.bears.length=0;
  Object.assign(r.flight.ship,{x:a.x+3,y:a.y,z:a.z,vx:0,vy:0,vz:0,speed:0});},i);
 for(let k=0;k<10;k++){await holdAt(0);await page.clock.runFor(100);}
 await expect(page.locator('#keys-fight')).toHaveText(/^Recon · 0 of 3 scanned · scanning \d+% · 7\d seconds left$/);
 for(let k=0;k<14;k++){await holdAt(0);await page.clock.runFor(100);}
 await expect(page.locator('#keys-say')).toContainText('Anomaly 1 of 3 scanned: 60 points.');
 for(const i of [1,2])for(let k=0;k<24;k++){await holdAt(i);await page.clock.runFor(100);}
 await expect(page.locator('#keys-say')).toHaveText(/Recon done: every anomaly scanned with 6\d seconds to spare, \d+ points\.$/);
 now=await view(page);expect(now.fight).toBeNull();expect(now.offers).toEqual(['salvage','land']);
 const spare=Number((await page.locator('#keys-say').textContent()).match(/with (\d+) seconds/)[1]);
 expect(now.score).toBe(3*60+150+5*spare);expect(now.scene).toMatchObject({anomalies:0});
 expect(errors).toEqual([]);expect(asked).toEqual([]);
});

test('with motion on, the view at the rover\'s wheel glides from behind it to its seat, and arrives',async({page})=>{
 allow(120000);await page.emulateMedia({reducedMotion:'no-preference'});
 const {errors}=await open(page);await begin(page);
 await pressLand(page);await page.clock.runFor(100);
 await page.evaluate(()=>{const r=window.SebKeysView.run.state,b=r.fight.beacon,s=r.flight.ship;
  Object.assign(s,{x:b.x+b.nx*3,y:b.y+b.ny*3,z:b.z+b.nz*3,vx:-b.nx*80,vy:-b.ny*80,vz:-b.nz*80});
  s.yaw=Math.atan2(-b.nx,b.nz);s.pitch=Math.max(-1.15,Math.min(1.15,Math.asin(-b.ny)));});
 await until(page,s=>s.fight.phase==='down');await landingAt(page,LAND_OUT);await until(page,s=>s.fight.phase==='ground');
 await page.evaluate(()=>{const f=window.SebKeysView.run.state.fight;f.pack.next=Infinity;f.nextStrike=null;});
 await page.locator('#keys-rover').click();let now=await until(page,s=>s.fight.rover.phase==='out'&&!!s.scene.ground.rover);await page.clock.runFor(500);
 // The page's clock runs on with real time unless paused, and on a busy machine the glide would finish while the test
 // clicks and reads; paused, only runFor moves it.
 await page.clock.pauseAt(await page.evaluate(()=>Date.now()+5000));await page.clock.runFor(100);
 now=await view(page);expect(now.scene.ground.rover.shows).toBe('behind');
 const flat=(e,r)=>Math.hypot(e.x-r.x,e.z-r.z);const behind=flat(now.scene.ground.eye,now.fight.rover);expect(behind).toBeGreaterThan(4);
 // A frame after the view changes, the camera is on its way: closer than it was, but not yet in the seat.
 await page.locator('#keys-view').click();await page.clock.runFor(60);now=await view(page);
 expect(now.scene.ground.rover.shows).toBe('seat');const mid=flat(now.scene.ground.eye,now.fight.rover);
 expect(mid).toBeLessThan(behind);expect(mid).toBeGreaterThan(.5);
 // Half a second on, it's there.
 await page.clock.runFor(600);now=await view(page);expect(flat(now.scene.ground.eye,now.fight.rover)).toBeLessThan(.05);
 expect(errors).toEqual([]);
});

// A ship painted in the hangar paints the rover too: its body the new panels, its chassis the new trim.
test('the rover wears the paint of the ship flown from the hangar',async({page})=>{
 allow(120000);
 const {errors}=await open(page);
 await page.locator('#keys-intro [data-open-hangar]').click();await page.locator('#keys-hangar-tab-paint').click();
 await page.locator('.keys-colour',{hasText:'Panels'}).locator('input').fill('#335577');
 await page.locator('.keys-colour',{hasText:'Trim'}).locator('input').fill('#aa2233');
 await page.locator('#keys-hangar-fly').click();await page.locator('#keys-hangar-close').click();
 await begin(page);await pressLand(page);await page.clock.runFor(100);
 await page.evaluate(()=>{const r=window.SebKeysView.run.state,b=r.fight.beacon,s=r.flight.ship;
  Object.assign(s,{x:b.x+b.nx*3,y:b.y+b.ny*3,z:b.z+b.nz*3,vx:-b.nx*80,vy:-b.ny*80,vz:-b.nz*80});
  s.yaw=Math.atan2(-b.nx,b.nz);s.pitch=Math.max(-1.15,Math.min(1.15,Math.asin(-b.ny)));});
 await until(page,s=>s.fight.phase==='down');await landingAt(page,LAND_OUT);await until(page,s=>s.fight.phase==='ground');
 await page.evaluate(()=>{const f=window.SebKeysView.run.state.fight;f.pack.next=Infinity;f.nextStrike=null;});
 // Out, and drawn: the press puts the rover out at once (reduced motion), and the scene draws it in the next frame, so the test waits
 // for both rather than reading the scene between them.
 await page.locator('#keys-rover').click();const now=await until(page,s=>s.fight.rover.phase==='out'&&!!s.scene.ground?.rover);
 expect(now.scene.ground.rover.paint).toEqual({body:'#335577',trim:'#aa2233'});
 expect(errors).toEqual([]);
});

test('landed, Rover lowers the ramp and the rover rolls down it; it drives, the view behind it; Get out and Get in; aboard, it\'s stowed',async({page})=>{
 allow(120000);
 const {errors}=await open(page);await begin(page);
 await pressLand(page);await page.clock.runFor(100);
 await page.evaluate(()=>{const r=window.SebKeysView.run.state,b=r.fight.beacon,s=r.flight.ship;
  Object.assign(s,{x:b.x+b.nx*3,y:b.y+b.ny*3,z:b.z+b.nz*3,vx:-b.nx*80,vy:-b.ny*80,vz:-b.nz*80});
  s.yaw=Math.atan2(-b.nx,b.nz);s.pitch=Math.max(-1.15,Math.min(1.15,Math.asin(-b.ny)));});
 await until(page,s=>s.fight.phase==='down');await landingAt(page,LAND_OUT);let now=await until(page,s=>s.fight.phase==='ground');
 // Each run's seed is drawn fresh, so the buried cache lies somewhere new every time, and now and then within the reach
 // of the rover's scanner at the foot of the ramp: then finding it is said over the ramp coming down. It's put well
 // out of reach here, as this test isn't about the scanner.
 await page.evaluate(()=>{const f=window.SebKeysView.run.state.fight;f.pack.next=Infinity;f.nextStrike=null;f.buried.x=f.walker.x+400;f.buried.z=f.walker.z;});
 // By the ship, the Rover button stands where Next and Jump were; the ramp's folded up and no rover's drawn.
 await expect(page.locator('#keys-rover')).toBeVisible();await expect(page.locator('#keys-rover')).toHaveText('Rover');
 await expect(page.locator('#keys-jump')).toBeHidden();await expect(page.locator('#keys-choose')).toBeHidden();
 expect(now.fight.rover).toMatchObject({phase:'stowed',driving:false});expect(now.scene.ground.rover).toBe(null);
 if(process.env.SHOTS)await page.screenshot({path:`${process.env.SHOTS}/${test.info().project.name}-rover-button.png`});
 await page.locator('#keys-rover').click();
 await expect(page.locator('#keys-say')).toHaveText(/^The ramp comes down at the ship's tail and the rover rolls out, you at the wheel\./);
 await expect(page.locator('#keys-rover')).toHaveText('Get out');
 // Out by the game's clock, and drawn by the scene's next frame, which a slow machine can be a frame behind with.
 now=await until(page,s=>s.fight.rover.phase==='out'&&!!s.scene.ground.rover);expect(now.fight.rover.driving).toBe(true);
 expect(now.scene.ground.rover).toMatchObject({driving:true,view:'behind',shows:'behind'});expect(now.scene.ground.rampDown).toBeGreaterThan(0);
 // It wears the ship's paint: the Taurus's panels on its body, its trim on the chassis (not the rover's own sand and graphite).
 expect(now.scene.ground.rover.paint).toEqual({body:'#a99e86',trim:'#1b1e23'});
 // At the wheel the view is from behind the rover, and the view button changes it to the driver's seat and back.
 await expect(page.locator('#keys-view')).toHaveText("Driver's seat");
 // No jets at the wheel.
 await expect(page.locator('.pad-boost')).toBeHidden();await expect(page.locator('.pad-fire')).toBeHidden();
 // Just down the ramp the view from behind the rover is clear of the ship: beside it, or up over its tail.
 {const g=await page.evaluate(()=>{const f=window.SebKeysView.run.state.fight,e=window.SebKeysView.state().scene.ground.eye;return window.SebKeysGround.gapAt(f.pad,e.x,e.z)>1||e.y>f.pad.y+9;});expect(g).toBe(true);}
 if(process.env.SHOTS)await page.screenshot({path:`${process.env.SHOTS}/${test.info().project.name}-rover-out.png`});
 // Driving with W: the pilot goes with it, faster than a walk; no cutter in hand.
 const from=now.fight.walker;await page.keyboard.down('w');await page.clock.runFor(3000);await page.keyboard.up('w');
 now=await view(page);expect(Math.hypot(now.fight.walker.x-from.x,now.fight.walker.z-from.z)).toBeGreaterThan(18);
 if(process.env.SHOTS)await page.screenshot({path:`${process.env.SHOTS}/${test.info().project.name}-rover-driving.png`});
 expect(now.fight.rover.x).toBeCloseTo(now.fight.walker.x,5);expect(now.scene.ground.tool).toBe(false);expect(now.scene.ground.inHand).toBe(null);
 await page.locator('#keys-view').click();await page.clock.runFor(100);now=await view(page);expect(now.scene.ground.rover.view).toBe('seat');expect(now.scene.ground.rover.shows).toBe('seat');
 await expect(page.locator('#keys-view')).toHaveText('Behind the rover');if(process.env.SHOTS)await page.screenshot({path:`${process.env.SHOTS}/${test.info().project.name}-rover-seat.png`});
 await page.locator('#keys-view').click();await page.clock.runFor(100);expect((await view(page)).scene.ground.rover.view).toBe('behind');
 // R gets out: the rover waits, Get in by it.
 await page.keyboard.press('r');await page.clock.runFor(100);now=await view(page);
 expect(now.fight.rover.driving).toBe(false);await expect(page.locator('#keys-rover')).toHaveText('Get in');
 await expect(page.locator('#keys-say')).toHaveText(/^Out of the rover\. It waits here/);await expect(page.locator('.pad-boost')).toBeVisible();await expect(page.locator('.pad-fire')).toBeVisible();await expect(page.locator('#keys-view')).toHaveText(/^(Behind you|Your eyes)$/);
 // From behind the pilot, turned to the rover.
 if(process.env.SHOTS){await page.evaluate(()=>{const f=window.SebKeysView.run.state.fight,w=f.walker,v=f.rover;w.yaw=Math.atan2(v.x-w.x,-(v.z-w.z));});await page.keyboard.press('v');await page.clock.runFor(100);await page.screenshot({path:`${process.env.SHOTS}/${test.info().project.name}-rover-seen.png`});await page.keyboard.press('v');}if(process.env.SHOTS)await page.screenshot({path:`${process.env.SHOTS}/${test.info().project.name}-rover-parked.png`});expect(now.scene.ground.rover).toMatchObject({driving:false});
 await page.locator('#keys-rover').click();now=await view(page);expect(now.fight.rover.driving).toBe(true);
 await page.keyboard.press('r');await page.clock.runFor(100);
 // Back aboard at the hatch: the rover's stowed and the ramp folds up.
 await page.evaluate(()=>{const f=window.SebKeysView.run.state.fight,w=f.walker,h=f.pad.hatch,o={x:h.x-f.pad.x,z:h.z-f.pad.z},n=Math.hypot(o.x,o.z);
  w.x=h.x+o.x/n*3;w.z=h.z+o.z/n*3;w.y=window.SebKeysGround.groundAt(f.valley,w.x,w.z);w.vx=w.vz=0;w.yaw=Math.atan2(-o.x,o.z);w.away=true;});
 await page.keyboard.down('w');now=await until(page,s=>s.fight.phase!=='ground');await page.keyboard.up('w');
 expect(now.fight.rover).toMatchObject({phase:'stowed',driving:false});
 expect(errors).toEqual([]);
});

test('a landing: through the beacon the Taurus goes down to a valley in its world\'s colours, strewn with stones and crystals, where the pilot walks, cuts a cache open, can\'t jump, and climbs back aboard; then the ship comes back up',async({page})=>{
 allow(120000);
 const {errors,asked}=await open(page);await begin(page);
 // The core is calm: 2 takes the landing.
 await pressLand(page);await page.clock.runFor(100);
 let now=await view(page);expect(now.fight).toMatchObject({kind:'land',phase:'beacon',total:3,found:0,walker:null});
 await expect(page.locator('#keys-say')).toHaveText("Land and explore: fly through the beacon above the world's day side, and the Taurus takes itself down. Find 3 caches, then walk back to the ship.");
 await expect(page.locator('#keys-fight')).toHaveText('Land and explore · fly through the beacon');
 // The beacon is a ring of light in space to fly through, as well as on the radar.
 expect(now.radar.beacon).toBe(true);expect(now.scene.beacon).toBe(true);
 // Through the beacon, the ship goes down, and J can't jump.
 await page.evaluate(()=>{const r=window.SebKeysView.run.state,b=r.fight.beacon,s=r.flight.ship;
  Object.assign(s,{x:b.x+b.nx*3,y:b.y+b.ny*3,z:b.z+b.nz*3,vx:-b.nx*80,vy:-b.ny*80,vz:-b.nz*80});
  s.yaw=Math.atan2(-b.nx,b.nz);s.pitch=Math.max(-1.15,Math.min(1.15,Math.asin(-b.ny)));});
 now=await until(page,s=>s.fight.phase==='down');expect(now.fight.phase).toBe('down');expect(now.scene.beacon).toBe(false);
 await expect(page.locator('#keys-say')).toHaveText('Through the beacon. Going down.');
 await expect(page.locator('#keys-fight')).toHaveText('Land and explore · going down');
 await page.keyboard.press('t');await page.keyboard.press('j');
 await expect(page.locator('#keys-say')).toHaveText('Not while the ship is going down or up.');expect((await view(page)).jumping).toBe(false);
 // Coming down, the valley is drawn instead of the galaxy, seen from the ship; no star is labelled there.
 await landingAt(page,3);await page.clock.runFor(100);
 now=await view(page);expect(now.scene.ground).toMatchObject({phase:'down',mode:'ship',tool:false,hand:false,grip:null,caches:3,lit:3,rocks:84});expect(now.labels).toEqual([]);
 // Stones are strewn over its floor and crystals grow at the foot of its big rocks. With reduced motion no dust drifts.
 expect(now.scene.ground.stones).toBeGreaterThan(0);expect(now.scene.ground.crystals).toBeGreaterThan(0);expect(now.scene.ground.motes).toBe(false);
 await landingAt(page,LAND_OUT);now=await until(page,s=>s.fight.phase==='ground');
 await expect(page.locator('#keys-say')).toHaveText(/Out of the ship\. (W and S walk and A and D step sideways\. Click the view and the mouse looks about, and a click fires; Esc lets the mouse go\. The arrows look about too\. Shift fires the suit's jets, and Space or a click held on a cache cuts it open|The left stick walks any way and the right stick looks about\. Jets fires the suit's jets, and Fire held on a cache cuts it open)\. Anywhere else, Fire shoots your sidearm\. (R or )?Rover calls out the rover, down a ramp at the ship's tail\.$/);
 await expect(page.locator('#keys-fight')).toHaveText(/^Land and explore · 0 of 3 caches · the ship \d+ m away$/);
 // The view is the pilot's own, at eye height, with the cutter at hand and the ship and caches on the radar.
 now=await view(page);const w=now.fight.walker;
 expect(now.scene.ground).toMatchObject({mode:'pilot',tool:true,hand:true,bob:0,veil:0});
 // The cutter is in a gloved hand, its grip at the bottom right of the view.
 expect(now.scene.ground.grip.x).toBeGreaterThan(.55);expect(now.scene.ground.grip.y).toBeGreaterThan(.6);expect(now.scene.ground.grip.y).toBeLessThan(1);
 expect(Math.abs(now.scene.ground.eye.y-(w.y+1.7))).toBeLessThan(.02);
 expect(now.radar).toMatchObject({ground:true,caches:3,craft:true});expect(now.sights).toMatchObject({shown:true,aim:true,cache:null});
 expect(now.scene.calls).toBeLessThan(200);expect(now.scene.triangles).toBeLessThan(150000);
 // While the ship is down, the next system and the jump make way for the valley, and the radar stays; the rover's
 // button stands in their place.
 await expect(page.locator('#keys-target')).toBeHidden();await expect(page.locator('#keys-jump')).toBeHidden();await expect(page.locator('#keys-choose')).toBeHidden();
 await expect(page.locator('#keys-rover')).toBeVisible();
 await expect(page.locator('#keys-map-open')).toBeVisible();
 // W walks, a footstep at a time.
 await page.keyboard.down('w');await page.clock.runFor(1500);await page.keyboard.up('w');
 now=await view(page);expect(Math.hypot(now.fight.walker.x-w.x,now.fight.walker.z-w.z)).toBeGreaterThan(1);expect(now.sound.played.step).toBeGreaterThan(0);
 // Held on a cache in reach, Space cuts it open: a bracket closes round it, and it pays 50 points and goes in the hold.
 await page.evaluate(()=>{const f=window.SebKeysView.run.state.fight,w=f.walker,c=f.caches[0],d=Math.hypot(c.x-w.x,c.z-w.z);
  w.x=c.x-(c.x-w.x)/d*3;w.z=c.z-(c.z-w.z)/d*3;w.y=window.SebKeysGround.groundAt(f.valley,w.x,w.z);w.yaw=Math.atan2(c.x-w.x,-(c.z-w.z));w.vx=w.vz=0;});
 await page.keyboard.down(' ');await page.clock.runFor(200);
 now=await view(page);expect(now.sights.cache).toBe(0);expect(now.fight.walker.cutting).toBe(true);
 now=await until(page,s=>s.fight.found===1);await page.keyboard.up(' ');
 expect(now.fight.found).toBe(1);expect(now.score).toBe(50);expect(now.hold.parts+now.hold.paint).toBe(1);
 await expect(page.locator('#keys-say')).toHaveText(/^Cache 1 of 3: (a part|a paint pot) for the hangar, 50 points\.$/);
 await expect(page.locator('#keys-fight')).toHaveText(/^Land and explore · 1 of 3 caches · the ship \d+ m away$/);
 expect(now.scene.ground).toMatchObject({lit:2});expect(unheard(now.sound,['descent','touchdown','open','cache'])).toEqual([]);
 // J can't jump from the ground either.
 await page.keyboard.press('j');await expect(page.locator('#keys-say')).toHaveText('The ship is down. Walk back to it and climb aboard before you jump.');
 // Walked back to the hatch, the pilot climbs aboard, and the ship takes off back to the beacon. With caches left, the
 // landing is on offer here again, and what was found stays in the hold.
 await page.evaluate(()=>{const f=window.SebKeysView.run.state.fight,w=f.walker,h=f.pad.hatch,o={x:h.x-f.pad.x,z:h.z-f.pad.z},n=Math.hypot(o.x,o.z);
  w.x=h.x+o.x/n*8;w.z=h.z+o.z/n*8;w.y=window.SebKeysGround.groundAt(f.valley,w.x,w.z);w.yaw=Math.atan2(h.x-w.x,-(h.z-w.z));w.away=true;});
 await page.keyboard.down('w');now=await until(page,s=>s.fight.phase==='up');await page.keyboard.up('w');
 await expect(page.locator('#keys-say')).toHaveText('Aboard with 1 of 3 caches. Taking off.');
 await expect(page.locator('#keys-fight')).toHaveText('Land and explore · taking off');
 await landingAt(page,LAND_UP);now=await until(page,s=>!s.fight);
 await expect(page.locator('#keys-say')).toHaveText('Back in orbit with 1 of 3 caches. The landing is on offer here again.');
 expect(now.offers).toEqual(['salvage','recon','land']);expect(now.scene.ground).toBeNull();expect(now.hold.parts+now.hold.paint).toBe(1);expect(now.score).toBe(50);
 await expect(page.locator('#keys-target')).toBeVisible();await expect(page.locator('.keys-next-actions')).toBeVisible();
 expect(asked).toEqual([]);
 expect(errors).toEqual([]);
});

test('with motion on, the Taurus comes down onto its pad on its engines, the pilot\'s view bobs a little as they walk, dust drifts in the air, and the cutter\'s beam shows as it cuts',async({page})=>{
 // It draws the phone's look with motion on, which takes about a minute in the software renderer on its own, and
 // more with another test drawing at the same time.
 allow(150000);
 await page.emulateMedia({reducedMotion:'no-preference'});
 // The phone's look, which is rich enough for dust in the air.
 const {errors}=await open(page,()=>snapshot(),'?quality=phone');await begin(page);
 await pressLand(page);await page.clock.runFor(100);
 await page.evaluate(()=>{const v=window.SebKeysView,r=v.run.state,f=r.fight;f.phase='down';f.since=r.time;});
 // Diving at the world, the view fills with its air; over the valley, the ship comes down on its engines.
 await landingAt(page,1.4);await page.clock.runFor(60);let now=await view(page);expect(now.scene.ground).toBeNull();expect(now.scene.air).toBeGreaterThan(.5);
 await landingAt(page,3);await page.clock.runFor(60);now=await view(page);
 expect(now.scene.ground).toMatchObject({mode:'ship',flames:true});expect(now.scene.ground.eye.y).toBeGreaterThan(20);
 await landingAt(page,LAND_OUT);now=await until(page,s=>s.fight.phase==='ground');
 await page.keyboard.down('w');let bobbed=false;
 for(let i=0;i<30&&!bobbed;i++){await page.clock.runFor(50);bobbed=Math.abs((await view(page)).scene.ground.bob)>.005;}
 await page.keyboard.up('w');expect(bobbed).toBe(true);expect((await view(page)).scene.ground.motes).toBe(true);
 await page.evaluate(()=>{const f=window.SebKeysView.run.state.fight,w=f.walker,c=f.caches[0],d=Math.hypot(c.x-w.x,c.z-w.z);
  w.x=c.x-(c.x-w.x)/d*3;w.z=c.z-(c.z-w.z)/d*3;w.y=window.SebKeysGround.groundAt(f.valley,w.x,w.z);w.yaw=Math.atan2(c.x-w.x,-(c.z-w.z));w.vx=w.vz=0;});
 await page.keyboard.down(' ');await page.clock.runFor(300);now=await view(page);await page.keyboard.up(' ');
 expect(now.scene.ground.cutting).toBe(true);
 expect(errors).toEqual([]);
});

// Go straight down to the valley, and step out of the ship.
// The board's key for Land and explore, whichever number it is with the other missions offered beside it.
async function pressLand(page){
 const offers=(await view(page)).offers;expect(offers).toContain('land');
 await page.keyboard.press(String(offers.indexOf('land')+1));
}
async function landOut(page){
 await page.evaluate(()=>{const r=window.SebKeysView.run.state,f=r.fight;f.phase='down';f.since=r.time;});
 await landingAt(page,LAND_OUT);return until(page,s=>s.fight.phase==='ground');
}
// Re-entry heat glow (static/keys/scene.js): diving to a landing in space, the Taurus wears a glowing bow-shock and the
// air in the view warms; from the cockpit or with reduced motion there is no glow.
test('on a landing dive the ship wears a re-entry glow and warm air, hidden from the cockpit and under reduced motion',async({page})=>{
 allow(180000);
 await page.emulateMedia({reducedMotion:'no-preference'});
 const {errors}=await open(page,()=>snapshot(),'?quality=phone');await begin(page);
 const dive=async()=>{
  await pressLand(page);await page.clock.runFor(100);
  await page.evaluate(()=>{const r=window.SebKeysView.run.state,b=r.fight.beacon,s=r.flight.ship;
   Object.assign(s,{x:b.x+b.nx*3,y:b.y+b.ny*3,z:b.z+b.nz*3,vx:-b.nx*80,vy:-b.ny*80,vz:-b.nz*80});
   s.yaw=Math.atan2(-b.nx,b.nz);s.pitch=Math.max(-1.15,Math.min(1.15,Math.asin(-b.ny)));});
  await until(page,s=>s.fight&&s.fight.phase==='down');
  await page.clock.pauseAt(await page.evaluate(()=>Date.now()+5000));
  await landingAt(page,.75);await page.clock.runFor(16);
 };
 await dive();
 let now=await view(page);
 expect(now.fight.phase).toBe('down');
 expect(now.scene.reentry.shown).toBe(true);expect(now.scene.reentry.heat).toBeGreaterThan(.7);
 // From the cockpit the glow is not drawn on the hull; the heat itself still warms the air.
 await page.locator('#keys-view').click();await page.clock.runFor(16);now=await view(page);
 expect(now.view).toBe('cockpit');expect(now.scene.reentry).toMatchObject({shown:false});expect(now.scene.reentry.heat).toBeGreaterThan(.7);
 // With reduced motion the dive is calm: no glow and no heat in the air.
 await page.emulateMedia({reducedMotion:'reduce'});await page.reload();await page.waitForFunction(()=>window.SebKeysView);await begin(page);
 await dive();now=await view(page);
 expect(now.fight.phase).toBe('down');expect(now.scene.reentry).toEqual({heat:0,shown:false});
 expect(errors).toEqual([]);
});
// Walking out (docs/WILDWAKE.md, "Wildwake, milestone 2", step 3): up a pass and through the city's street into the
// open country, where the world is drawn in tiles round the pilot, inside the valley's frame budget.
test('a pilot walks out up a pass and through the city into the open country, drawn in tiles round them, inside the frame budget',async({page})=>{
 allow(150000);
 const {errors}=await open(page,()=>snapshot({corvane:{change_24h:-3}}));await begin(page);
 const offers=(await view(page)).offers;await page.keyboard.press(String(offers.indexOf('land')+1));await page.clock.runFor(100);
 let now=await landOut(page);
 // In the valley, below the ridges' top, nothing past them shows: no tiles are drawn, and the valley's ground is its own.
 expect(now.scene.ground.tiles).toMatchObject({shown:false,near:0,rings:0,valley:'fine'});
 const where=()=>page.evaluate(()=>{const w=window.SebKeysView.run.state.fight.walker;return {x:w.x,z:w.z,d:Math.hypot(w.x,w.z),y:w.y};});
 // At the top of a pass, in the city's street, facing out, and walking on (the climb up a pass is test_keys_walk_out.cjs's).
 await page.evaluate(()=>{const f=window.SebKeysView.run.state.fight,G=window.SebKeysGround,p=f.valley.passes[0],w=f.walker;
  w.x=Math.cos(p.a)*290;w.z=Math.sin(p.a)*290;w.y=G.groundAt(f.valley,w.x,w.z);w.yaw=p.a+Math.PI/2;w.pitch=0;w.vx=w.vz=w.vy=0;w.away=true;});
 await page.keyboard.down('w');
 for(let i=0;i<60&&(await where()).d<330;i++)await page.clock.runFor(250);
 await page.keyboard.up('w');
 const out=await where();expect(out.d).toBeGreaterThan(330);
 // Past the ridges, the near tiles are drawn round the pilot, one a frame, and the frame stays in budget.
 now=await until(page,s=>s.scene.ground.tiles.near>0&&s.scene.ground.tiles.waiting===0);
 // (This look's valley ground is already the coarse one, so there's no coarser copy to swap in.)
 expect(now.scene.ground.tiles).toMatchObject({shown:true,rings:2,waiting:0,valley:'fine'});expect(now.scene.ground.tiles.near).toBeGreaterThan(0);
 expect(now.scene.calls).toBeLessThan(200);expect(now.scene.triangles).toBeLessThan(150000);
 // The pilot stands on the ground the rules give there.
 const ground=await page.evaluate(()=>{const f=window.SebKeysView.run.state.fight,w=f.walker;return window.SebKeysGround.groundAt(f.valley,w.x,w.z)-w.y;});
 expect(Math.abs(ground)).toBeLessThan(.6);
 await page.screenshot({path:test.info().outputPath('open-country.png')});
 expect(errors).toEqual([]);
});

test('walking past the world\'s edge comes round to the other side, the ground already drawn going round with the pilot',async({page})=>{
 allow(150000);
 const {errors}=await open(page,()=>snapshot({corvane:{change_24h:-3}}));await begin(page);
 const offers=(await view(page)).offers;await page.keyboard.press(String(offers.indexOf('land')+1));await page.clock.runFor(100);
 await landOut(page);
 const H=1200,where=()=>page.evaluate(()=>{const w=window.SebKeysView.run.state.fight.walker;return {x:w.x,z:w.z};});
 await page.evaluate(H=>{const f=window.SebKeysView.run.state.fight,G=window.SebKeysGround,w=f.walker;
  w.x=H-12;w.z=37;w.y=G.groundAt(f.valley,w.x,w.z);w.yaw=Math.PI/2;w.pitch=-.1;w.vx=w.vz=w.vy=0;w.away=true;},H);
 let now=await until(page,s=>s.scene.ground.tiles.shown&&s.scene.ground.tiles.near>0&&s.scene.ground.tiles.waiting===0);
 const built=now.scene.ground.tiles.built;
 await page.keyboard.down('w');
 for(let i=0;i<40&&(await where()).x>0;i++)await page.clock.runFor(250);
 await page.keyboard.up('w');
 const at=await where();expect(at.x).toBeLessThan(-H+20);expect(at.x).toBeGreaterThanOrEqual(-H);
 now=await view(page);
 // Round the edge: the same tiles, moved a world across, so none were built again; and the pilot is on the ground.
 expect(now.scene.ground.tiles).toMatchObject({shown:true,waiting:0});expect(now.scene.ground.tiles.built).toBe(built);
 const off=await page.evaluate(()=>{const f=window.SebKeysView.run.state.fight,w=f.walker;return window.SebKeysGround.groundAt(f.valley,w.x,w.z)-w.y;});
 expect(Math.abs(off)).toBeLessThan(.6);
 expect(errors).toEqual([]);
});

// Places to find (docs/WILDWAKE.md, "Wildwake, milestone 2", step 4): each world's places drawn out in the open
// country, the compass strip on foot pointing the way, a place walked up to found and kept on the device, and the
// waymark seen from within the haze, then on the compass too.
test('out in the open country the compass points the way to the ship and the nearest place, a place walked up to is found and kept, the waymark once seen is on the compass, and the cutter digs a vein and cuts a wreck',async({page})=>{
 allow(150000);
 const {errors}=await open(page,()=>snapshot({corvane:{change_24h:-3}}));await begin(page);
 // In flight, there's no compass: it's for finding the way on foot.
 await expect(page.locator('#keys-compass')).toBeHidden();
 const offers=(await view(page)).offers;await page.keyboard.press(String(offers.indexOf('land')+1));await page.clock.runFor(100);
 await landOut(page);await page.evaluate(()=>{const f=window.SebKeysView.run.state.fight;f.pack.next=Infinity;f.nextStrike=null;f.weather.push=0;});
 const places=await page.evaluate(()=>window.SebKeysView.run.state.fight.places);
 expect(places.map(p=>p.kind)).toContain('waymark');
 // On foot the compass shows the ship and the nearest place not found, each its own shape, with its distance.
 const compass=page.locator('#keys-compass');await expect(compass).toBeVisible();
 const marks=()=>page.locator('#keys-compass .keys-compass-mark:not([hidden])').evaluateAll(n=>n.map(m=>({kind:m.dataset.kind,d:m.textContent,shape:getComputedStyle(m.querySelector('i')).clipPath!=='none'||getComputedStyle(m.querySelector('i')).transform!=='none'||getComputedStyle(m.querySelector('i')).borderRadius!=='0px'||m.dataset.kind==='outpost'})));
 // The waymark is seen from the pad if it's within the haze's reach of it.
 const way=places.find(p=>p.kind==='waymark'),seenAtPad=Math.hypot(way.x,way.z)<=700;
 const kept=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('seb-keys-home')||'{}'));
 let home=await kept();expect(!!(home.places&&home.places.corvane&&home.places.corvane.seen)).toBe(seenAtPad);
 const kinds=async()=>(await marks()).map(m=>m.kind);
 let now=await marks();expect(now.slice(0,2).map(m=>m.kind)).toEqual(['ship','next']);expect(now.every(m=>/^\d[\d.,]* (m|km)$/.test(m.d))).toBe(true);expect(now.every(m=>m.shape)).toBe(true);
 await expect(compass).toHaveAttribute('aria-label',/^Compass: The ship, \d+ metres [a-z ,]+; The nearest place not found, [\d.]+ (metres|kilometres) [a-z ,]+(; The waymark, [\d.]+ (metres|kilometres) [a-z ,]+)?\.$/);
 expect((await compass.boundingBox()).height).toBeLessThanOrEqual(44);
 // Seen from the pad, the waymark doesn't take the landing's line. Walked into sight later, it's said, and kept as seen
 // (the reviewer's finding on #495).
 if(seenAtPad)await expect(page.locator('#keys-say')).not.toContainText("The waymark's in sight");
 {const way0=places.find(p=>p.kind==='waymark'),a0=Math.atan2(way0.x,-way0.z);
  await page.evaluate(([x,z,yaw])=>{const f=window.SebKeysView.run.state.fight,w=f.walker;f.waymarkSeen=false;w.x=x;w.z=z;w.y=window.SebKeysGround.groundAt(f.valley,x,z);w.yaw=yaw;w.pitch=-.1;w.vx=w.vz=w.vy=0;w.away=true;},
   [way0.x-Math.sin(a0)*706,way0.z+Math.cos(a0)*706,a0]);
  await page.keyboard.down('w');for(let i=0;i<20&&!(await page.evaluate(()=>window.SebKeysView.run.state.fight.waymarkSeen));i++)await page.clock.runFor(100);await page.keyboard.up('w');
  await expect(page.locator('#keys-say')).toContainText("The waymark's in sight: a standing ring of the Starherd's. It's on your compass now.");
  expect((await kept()).places.corvane.seen).toBeTruthy();}
 // All the world's places are drawn; from the far side of the world from the waymark, only its ring, above the haze.
 let ground=(await view(page)).scene.ground;expect(ground.places.drawn).toBe(places.length);
 const setAt=(x,z,yaw)=>page.evaluate(([x,z,yaw])=>{const f=window.SebKeysView.run.state.fight,w=f.walker;w.x=x;w.z=z;w.y=window.SebKeysGround.groundAt(f.valley,x,z);w.yaw=yaw;w.pitch=-.1;w.vx=w.vz=w.vy=0;w.away=true;},[x,z,yaw]);
 const wrap=v=>((v+1200)%2400+2400)%2400-1200;
 await setAt(wrap(way.x+1200),wrap(way.z+1200),0);await page.clock.runFor(200);
 ground=(await view(page)).scene.ground;expect(ground.places.waymark).toMatchObject({above:true});expect(ground.places.waymark.distance).toBeGreaterThan(1500);
 expect(ground.places.near).not.toContain('waymark');
 // Set down 25 metres from a place, facing it, and walked to it: it's found, said and kept, and the compass points on.
 const near=places.filter(q=>q.kind!=='waymark')[0],a=Math.atan2(near.x,-near.z);
 await setAt(near.x-Math.sin(a)*25,near.z+Math.cos(a)*25,a);await page.clock.runFor(200);
 now=await view(page);expect(now.scene.ground.places.near).toContain(near.id);expect(now.scene.calls).toBeLessThan(200);
 await page.screenshot({path:test.info().outputPath('a-place.png')});
 // No mark covers another, even two round past the same end of the strip (the reviewer's finding on #491): here the
 // pilot faces away from the ship, which sits at the strip's end.
 const apart=()=>page.locator('#keys-compass .keys-compass-mark:not([hidden])').evaluateAll(n=>{const r=n.map(m=>m.getBoundingClientRect()).sort((a,b)=>a.left-b.left);return r.every((b,i)=>!i||b.left>=r[i-1].right-.5);});
 expect(await apart()).toBe(true);
 await page.evaluate(()=>{const f=window.SebKeysView.run.state.fight,w=f.walker;w.yaw=Math.atan2(w.x-f.pad.x,-(w.z-f.pad.z));});await page.clock.runFor(100);
 expect(await apart()).toBe(true);await expect(compass).toHaveAttribute('aria-label',/The ship, [\d.]+ (metres|kilometres?) behind you/);
 const found=id=>page.evaluate(id=>window.SebKeysView.run.state.fight.placesFound.has(id),id);
 await page.keyboard.down('w');for(let i=0;i<40&&!(await found(near.id));i++)await page.clock.runFor(250);await page.keyboard.up('w');
 await expect(page.locator('#keys-say')).toContainText(/Found\. 1 of \d places found on this world\./);
 home=await kept();expect(Object.keys(home.places.corvane.found)).toEqual([near.id]);
 expect((await kinds()).slice(0,2)).toEqual(['ship','next']);
 // Walked up to, the waymark is found, and seen; it's on the compass from then on, as its own mark, and drawn whole.
 const b=Math.atan2(way.x,-way.z);await setAt(way.x-Math.sin(b)*25,way.z+Math.cos(b)*25,b);
 await page.keyboard.down('w');for(let i=0;i<40&&!(await found('waymark'));i++)await page.clock.runFor(250);await page.keyboard.up('w');
 home=await kept();expect(home.places.corvane.found.waymark).toBeTruthy();expect(home.places.corvane.seen).toBeTruthy();
 expect(await kinds()).toEqual(['ship','next','waymark']);
 ground=(await view(page)).scene.ground;expect(ground.places.waymark).toMatchObject({above:false});expect(ground.places.near).toContain('waymark');
 // The cutter held a second on a vein digs 4 of the world's own resource, kept on the device; on a wreck, it cuts it
 // open for 2 parts in the hold.
 for(const kind of ['vein','wreck']){
  const p=places.find(q=>q.kind===kind),c=Math.atan2(p.x,-p.z);await setAt(p.x-Math.sin(c)*3,p.z+Math.cos(c)*3,c);
  await page.evaluate(()=>{window.SebKeysView.run.state.fight.walker.pitch=-.25;});
  const parts=await page.evaluate(()=>window.SebKeysView.run.state.salvage.parts);
  await page.keyboard.down(' ');await page.clock.runFor(1400);await page.keyboard.up(' ');
  if(kind==='vein'){await expect(page.locator('#keys-say')).toContainText(/^Dug 4 [a-z ]+ from the vein\./);
   home=await kept();expect(home.resources.corvane).toBe(4);expect(home.places.corvane.dug[p.id]).toBeTruthy();}
  else{await expect(page.locator('#keys-say')).toContainText('Cut open: 2 parts for the hangar.');
   expect(await page.evaluate(()=>window.SebKeysView.run.state.salvage.parts)).toBe(parts+2);home=await kept();expect(home.places.corvane.cut[p.id]).toBeTruthy();}
 }
 // The next run knows what was found here.
 const next=await page.evaluate(()=>{window.SebKeysView.again();return window.SebKeysView.run.state.places.corvane;});
 expect(next.found).toEqual(expect.arrayContaining([near.id,'waymark']));expect(next.seen).toBe(true);
 expect(errors).toEqual([]);
});

// The rover's bed (static/keys/rover.js, BED): a vein dug with the rover parked by it loads the bed with as much again,
// shown beside the hold; driven back by the ship, the load is banked on the device.
test('a vein dug beside the parked rover loads its bed, shown by the hold, and driving it back to the ship banks the load',async({page})=>{
 allow(150000);
 const {errors}=await open(page,()=>snapshot({corvane:{change_24h:-3}}));await begin(page);
 const offers=(await view(page)).offers;await page.keyboard.press(String(offers.indexOf('land')+1));await page.clock.runFor(100);
 await landOut(page);await page.evaluate(()=>{const f=window.SebKeysView.run.state.fight;f.pack.next=Infinity;f.nextStrike=null;f.weather.push=0;});
 const kept=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('seb-keys-home')||'{}'));
 await page.locator('#keys-rover').click();await until(page,s=>s.fight.rover.phase==='out');
 await page.locator('#keys-rover').click();await expect(page.locator('#keys-rover')).toHaveText('Get in');
 // The rover parked 8 metres from a vein, the pilot 3 metres from it and facing it, the cutter held a second.
 await page.evaluate(()=>{const f=window.SebKeysView.run.state.fight,G=window.SebKeysGround,p=f.places.find(q=>q.kind==='vein'),v=f.rover,w=f.walker;
  Object.assign(v,{x:p.x+8,z:p.z,speed:0});v.y=G.groundAt(f.valley,v.x,v.z);
  const c=Math.atan2(p.x,-p.z),x=p.x-Math.sin(c)*3,z=p.z+Math.cos(c)*3;Object.assign(w,{x,z,y:G.groundAt(f.valley,x,z),yaw:c,pitch:-.25,vx:0,vy:0,vz:0,away:true});});
 const hereWide=()=>page.evaluate(()=>document.getElementById('keys-here').getBoundingClientRect().width),wide=await hereWide();
 await page.keyboard.down(' ');await page.clock.runFor(1400);await page.keyboard.up(' ');
 await expect(page.locator('#keys-say')).toContainText(/^Dug 4 [a-z ]+ from the vein\..* The rover's bed took 4 more \(4 in it\): drive it back to the ship to bank them\.$/);
 await expect(page.locator('#keys-bed')).toBeVisible();await expect(page.locator('#keys-bed')).toHaveText("Rover's bed: 4 to bank");
 // On its own line in the score card, it doesn't squeeze the system card beside it (on a phone, both share the top).
 expect(await hereWide()).toBeGreaterThanOrEqual(wide-1);
 expect((await kept()).resources.corvane).toBe(4);
 if(process.env.SHOTS)await page.screenshot({path:`${process.env.SHOTS}/${test.info().project.name}-rover-bed.png`});
 // Back at the foot of the ramp, the load is unloaded and banked.
 await page.evaluate(()=>{const f=window.SebKeysView.run.state.fight,foot=window.SebKeysRover.foot(f.valley,f.pad);Object.assign(f.rover,{x:foot.x,z:foot.z,y:foot.y});});
 await page.clock.runFor(200);
 await expect(page.locator('#keys-say')).toContainText(/^The rover's bed is unloaded at the ship: 4 more [a-z ]+ kept on this device\.$/);
 expect((await kept()).resources.corvane).toBe(8);await expect(page.locator('#keys-bed')).toBeHidden();
 expect(errors).toEqual([]);
});

// Calling the ship (docs/WILDWAKE.md, "Wildwake, milestone 2", step 7): on the pause card on foot, far from the
// ship; it comes down near the pilot, the compass says how close, and it's boarded there.
test('far out on foot, Call the ship on the pause card brings the Taurus down near the pilot, and it\'s boarded there',async({page})=>{
 allow(150000);
 const {errors}=await open(page,()=>snapshot({corvane:{change_24h:-3}}));await begin(page);
 const offers=(await view(page)).offers;await page.keyboard.press(String(offers.indexOf('land')+1));await page.clock.runFor(100);
 await landOut(page);await page.evaluate(()=>{const f=window.SebKeysView.run.state.fight;f.pack.next=Infinity;f.nextStrike=null;f.weather.push=0;});
 // Close to the ship it isn't offered.
 await page.keyboard.press('p');await expect(page.locator('#keys-paused')).toBeVisible();await expect(page.locator('#keys-call-ship')).toBeHidden();
 await page.keyboard.press('p');
 await page.evaluate(()=>{const f=window.SebKeysView.run.state.fight,w=f.walker,G=window.SebKeysGround;
  for(const [x,z] of [[0,640],[640,0],[0,-640],[-640,0],[600,600]]){if(G.callSpot(f.valley,{x,z,yaw:0})){w.x=x;w.z=z;break;}}
  w.y=G.groundAt(f.valley,w.x,w.z);w.yaw=0;w.vx=w.vz=w.vy=0;w.away=true;});
 await page.clock.runFor(100);
 await page.keyboard.press('p');const button=page.locator('#keys-call-ship');await expect(button).toBeVisible();
 expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(44);
 // With a bear close by, it says why not where it was asked, on the card, for everyone to read (the reviewer's finding
 // on #499), and the card stays.
 await page.evaluate(()=>{const f=window.SebKeysView.run.state.fight,w=f.walker;f.pack.bears.push({id:999,bear:true,x:w.x+10,y:w.y,z:w.z,vx:0,vz:0,yaw:0,dazed:0,turned:false,bound:0,round:0,side:0});});
 await button.click();await expect(page.locator('#keys-call-said')).toBeVisible();await expect(page.locator('#keys-call-said')).toHaveText(/^Not with a bear this close\./);
 await expect(page.locator('#keys-paused')).toBeVisible();
 await page.evaluate(()=>{window.SebKeysView.run.state.fight.pack.bears=[];});
 await button.click();await expect(page.locator('#keys-paused')).toBeHidden();
 // With reduced motion (as the browser tests run) it's down at once, said in one line with how far and where to board.
 await expect(page.locator('#keys-say')).toHaveText(/^The Taurus is down on level ground \d+ m away\. Climb aboard at its hatch, on its left\.$/);
 await page.clock.runFor(1000);await expect(page.locator('#keys-say')).toContainText(/^The Taurus is down on level ground/);
 const ship=await page.locator('#keys-compass .keys-compass-mark[data-kind="ship"]').textContent();expect(Number(ship.replace(' m',''))).toBeLessThanOrEqual(40);
 // Walked to its hatch, the pilot climbs aboard there.
 await page.evaluate(()=>{const f=window.SebKeysView.run.state.fight,w=f.walker,h=f.pad.hatch;w.x=h.x+.4;w.z=h.z;w.y=window.SebKeysGround.groundAt(f.valley,w.x,w.z);w.vx=w.vz=0;});
 await page.keyboard.down('s');await page.clock.runFor(400);await page.keyboard.up('s');
 expect((await view(page)).fight.phase).toBe('up');
 expect(errors).toEqual([]);
});

// Bears in the open country (docs/WILDWAKE.md, "Wildwake, milestone 2", step 8): drawn ambling where they lie, and
// one that sees the pilot comes for them, said.
test('a bear ambling in the open country is drawn where it lies, and one that sees the pilot comes for them',async({page})=>{
 allow(150000);
 const {errors}=await open(page,()=>snapshot({corvane:{change_24h:-3}}));await begin(page);
 const offers=(await view(page)).offers;await page.keyboard.press(String(offers.indexOf('land')+1));await page.clock.runFor(100);
 await landOut(page);await page.evaluate(()=>{const f=window.SebKeysView.run.state.fight;f.pack.next=Infinity;f.nextStrike=null;f.weather.push=0;});
 const at=d=>page.evaluate(d=>{const f=window.SebKeysView.run.state.fight,b=f.wild[0],w=f.walker,G=window.SebKeysGround;
  w.x=G.wrap(b.x+d);w.z=b.z;w.y=G.groundAt(f.valley,w.x,w.z);w.yaw=-Math.PI/2;w.vx=w.vz=w.vy=0;w.away=true;},d);
 expect(await page.evaluate(()=>window.SebKeysView.run.state.fight.wild.length)).toBeGreaterThan(0);
 await at(150);await page.clock.runFor(200);let ground=(await view(page)).scene.ground;expect(ground.wild).toBeGreaterThan(0);
 await at(30);await page.clock.runFor(200);
 await expect(page.locator('#keys-say')).toContainText('A bear out here has seen you.');
 ground=(await view(page)).scene.ground;expect(ground.bears).toBeGreaterThan(0);expect((await view(page)).scene.calls).toBeLessThan(200);
 expect(errors).toEqual([]);
});

// With motion on (the review of #504): the call says it's coming and how far, then that it's down, and it's boarded then.
test('with motion on, a called ship says it\'s coming down and how far, then that it\'s down',async({page})=>{
 allow(180000);await page.emulateMedia({reducedMotion:'no-preference'});
 const {errors}=await open(page,()=>snapshot({corvane:{change_24h:-3}}));await begin(page);
 const offers=(await view(page)).offers;await page.keyboard.press(String(offers.indexOf('land')+1));await page.clock.runFor(100);
 await landOut(page);await page.evaluate(()=>{const f=window.SebKeysView.run.state.fight;f.pack.next=Infinity;f.nextStrike=null;f.weather.push=0;f.wild=[];});
 await page.evaluate(()=>{const f=window.SebKeysView.run.state.fight,w=f.walker,G=window.SebKeysGround;
  for(const [x,z] of [[0,640],[640,0],[0,-640],[-640,0],[600,600]]){if(G.callSpot(f.valley,{x,z,yaw:0})){w.x=x;w.z=z;break;}}
  w.y=G.groundAt(f.valley,w.x,w.z);w.yaw=0;w.vx=w.vz=w.vy=0;w.away=true;});
 await page.clock.runFor(100);await page.keyboard.press('p');await page.locator('#keys-call-ship').click();
 await expect(page.locator('#keys-say')).toHaveText(/^The Taurus is coming down on level ground \d+ m away\. Climb aboard at its hatch, on its left, once it's down\.$/);
 await page.clock.runFor(6500);await expect(page.locator('#keys-say')).toHaveText('The Taurus is down.');
 expect(errors).toEqual([]);
});

test('on the high look, out past the city the tiles round the pilot and the valley\'s ground drawn coarser stay inside the frame budget',async({page})=>{
 allow(180000);
 const {errors}=await open(page,()=>snapshot({corvane:{change_24h:-3}}),'?quality=high');await begin(page);
 const offers=(await view(page)).offers;await page.keyboard.press(String(offers.indexOf('land')+1));await page.clock.runFor(100);
 await landOut(page);
 // Just past the city, and further out: the valley's ground is drawn coarser, with the near tiles and both rings in view.
 // Also the worst place for it: on a diagonal just inside the valley's square, with eight near tiles round it.
 for(const d of [330,520,'diagonal']){
  await page.evaluate(d=>{const f=window.SebKeysView.run.state.fight,G=window.SebKeysGround,p=f.valley.passes[0],w=f.walker;
   const a=d==='diagonal'?Math.PI/4:p.a,r=d==='diagonal'?320*Math.SQRT2:d;
   w.x=Math.cos(a)*r;w.z=Math.sin(a)*r;
   for(let i=0;i<20&&G.pushOut(f.valley.blocks,w.x,w.z,1);i++){w.x+=3;w.z+=3;}w.y=G.groundAt(f.valley,w.x,w.z);w.yaw=a-Math.PI/2;w.pitch=-.1;w.vx=w.vz=w.vy=0;w.away=true;},d);
  const now=await until(page,s=>s.scene.ground.tiles.shown&&s.scene.ground.tiles.near>0,40);
  expect(now.scene.ground.tiles).toMatchObject({shown:true,rings:2});expect(now.scene.ground.tiles.valley).toBe('coarse');
  expect(now.scene.calls).toBeLessThan(200);expect(now.scene.triangles).toBeLessThan(150000);
 }
 expect(errors).toEqual([]);
});

// Seeing yourself on foot (Seb, 7 November): on a world, the view button, V and L1 change the view on foot between the
// pilot's eyes and behind them, where the pilot is drawn, walking, with the cutter in hand. It's kept on the device apart
// from the ship's view, and the sights still mark what the pilot looks at.
test('on foot the view button changes to behind the pilot, who is drawn walking with the cutter in hand, and back to their eyes; kept apart from the ship\'s view',async({page})=>{
 allow(150000);
 const {errors}=await open(page);await begin(page);
 await expect(page.locator('#keys-view')).toHaveText('Cockpit');
 await pressLand(page);await page.clock.runFor(100);
 let now=await landOut(page);await page.clock.runFor(100);
 const button=page.locator('#keys-view');
 await expect(button).toHaveText('Behind you');await expect(button).toHaveAttribute('aria-label','View from behind the pilot');
 now=await view(page);expect(now.scene.ground).toMatchObject({mode:'pilot',footView:'eye',figure:null,hand:true});
 const w=now.fight.walker;
 await button.click();await page.clock.runFor(100);
 await expect(button).toHaveText('Your eyes');await expect(button).toHaveAttribute('aria-label','View through the pilot\'s eyes');
 now=await view(page);const g=now.scene.ground;
 expect(g).toMatchObject({mode:'pilot',footView:'behind',tool:true});
 // The figure stands where the pilot is; the view is behind them, higher than their eyes would be on level ground, and
 // no closer than 3 metres; the sights still show.
 expect(Math.hypot(g.figure.x-w.x,g.figure.z-w.z)).toBeLessThan(.2);
 expect(Math.hypot(g.eye.x-w.x,g.eye.z-w.z)).toBeGreaterThan(3);expect(now.sights.shown).toBe(true);
 expect(await page.evaluate(()=>localStorage.getItem('seb-keys-footview'))).toBe('behind');
 expect(await page.evaluate(()=>localStorage.getItem('seb-keys-view'))).not.toBe('cockpit');
 // With reduced motion the figure walks without swinging its arms and legs.
 const swings=async()=>{await page.keyboard.down('w');let most=0;for(let i=0;i<8;i++){await page.clock.runFor(120);most=Math.max(most,Math.abs((await view(page)).scene.ground.figure.swing));}
  await page.keyboard.up('w');return most;};
 expect(await swings()).toBe(0);
 // V changes it back.
 await page.keyboard.press('v');await page.clock.runFor(100);
 now=await view(page);expect(now.scene.ground).toMatchObject({footView:'eye',figure:null});expect(Math.abs(now.scene.ground.eye.y-(now.fight.walker.y+1.7))).toBeLessThan(.05);
 await expect(button).toHaveText('Behind you');
 // Kept: next visit, the view on foot is behind again, while the ship's view is as it was. With motion, walking swings
 // the figure's arms and legs.
 await page.evaluate(()=>localStorage.setItem('seb-keys-footview','behind'));
 await page.emulateMedia({reducedMotion:'no-preference'});await page.reload();await page.waitForFunction(()=>window.SebKeysView);await begin(page);
 await expect(button).toHaveText('Cockpit');
 await pressLand(page);await page.clock.runFor(100);await landOut(page);await page.clock.runFor(100);
 expect((await view(page)).scene.ground.footView).toBe('behind');await expect(button).toHaveText('Your eyes');
 expect(await swings()).toBeGreaterThan(.1);
 expect(errors).toEqual([]);
});

// Ruins (docs/WILDWAKE.md, "Wildwake, milestone 2", step 6): the logbook's "Worlds" page has Captain Isa's line about
// each world whose ruin was reached, kept in the home record, the first reached first. What an old save kept for a practice
// galaxy, which the game no longer builds, has no line.
test('the logbook\'s Worlds page has Captain Isa\'s line about each world whose ruin was reached, and says how to find one when none is',async({page})=>{
 allow(90000);
 const {errors}=await open(page);
 const worlds=page.locator('#keys-logbook-worlds');
 await page.locator('[data-open-logbook]').first().click();
 await expect(worlds).toContainText("Reach one and Captain Isa will tell you about that world here.");
 await page.locator('#keys-logbook-close').click();
 await page.evaluate(()=>{localStorage.setItem('seb-keys-home',JSON.stringify({version:1,places:{sunmere:{found:{ruin:'2026-11-11T12:05:00Z'},name:'Sunmere'},
  corvane:{found:{ruin:'2026-11-11T12:00:00Z',vein1:'2026-11-11T11:00:00Z'},name:'Corvane'},elthera:{found:{vein1:'2026-11-11T12:00:00Z'},name:'Elthera'},
  odd:{found:{ruin:'2026-11-11T14:00:00Z'},name:'<img src=x onerror="window.hacked=1">'}},
  practice_places:{'made-up':{found:{ruin:'2026-11-11T13:00:00Z'},name:'Kestrel'}}}));});
 await page.locator('[data-open-logbook]').first().click();
 const lines=worlds.locator('.keys-line');await expect(lines).toHaveCount(3);
 await expect(lines.nth(0)).toContainText(/^Captain Isa FerroCorvane\. /);await expect(lines.nth(1)).toContainText(/^Captain Isa FerroSunmere\. /);
 await expect(worlds).not.toContainText(/practice|Kestrel/i);
 // A name that looks like markup is shown as words, never run (the reviewer's finding on #496).
 await expect(lines.nth(2)).toContainText('<img src=x onerror="window.hacked=1">. ');await expect(worlds.locator('img')).toHaveCount(0);
 expect(await page.evaluate(()=>window.hacked)).toBeUndefined();
 expect(errors).toEqual([]);
});

// The logbook's "Aboard" (docs/WILDWAKE.md, life aboard step 3): what the crew and the people brought home have said on
// the hangar deck, in the order it was said, from the story record; says how to hear some when nothing has been.
test('the logbook\'s Aboard page has what the crew and the people brought home have said, in the order said, with the pilot\'s name in',async({page})=>{
 allow(90000);
 const {errors}=await open(page);
 const aboard=page.locator('#keys-logbook-aboard');
 await page.locator('[data-open-logbook]').first().click();
 await expect(aboard).toHaveText("Walk the hangar deck and talk to whoever's aboard. What they say is kept here.");
 await page.locator('#keys-logbook-close').click();
 await page.evaluate(()=>localStorage.setItem('seb-keys-story',JSON.stringify({start:1,pilot:'Ash',unlocked:['cold'],read:['cold'],talked:['tam1','isa1','nobody9','ade1']})));
 await page.locator('[data-open-logbook]').first().click();
 const lines=aboard.locator('.keys-line');await expect(lines).toHaveCount(3);
 await expect(lines).toHaveText([/^Old Tam, at the window: "Every storm/,/^Captain Isa, on the screen: "Good to have you aboard, Ash\. /,/^Ade: "I keep checking the window\./]);
 // Each with their own face: the people brought home share a plain one, never Captain Isa's.
 expect(await lines.locator('svg.keys-face').evaluateAll(f=>f.map(x=>x.dataset.face))).toEqual(['tam','isa','folk']);
 if(process.env.SHOTS){await aboard.scrollIntoViewIfNeeded();await page.screenshot({path:`${process.env.SHOTS}/${test.info().project.name}-aboard.png`});}
 expect(errors).toEqual([]);
});

// Your pilot's suit (docs/WILDWAKE.md, "Your pilot's suit"): chosen in the logbook beside the pilot's name, free,
// kept on the device, and worn by the figure seen from behind on a world.
test('the logbook chooses the pilot\'s suit, visor, helmet and pack, drawn from behind beside the choices; kept on the device and worn on a world',async({page})=>{
 allow(150000);
 const {errors}=await open(page);
 await page.locator('[data-open-logbook]').first().click();
 const box=page.locator('#keys-suit');await expect(box).toBeVisible();
 await expect(box.locator('legend')).toHaveText(['Suit','Visor','Helmet','Pack']);
 await expect(box.locator('[aria-pressed="true"]')).toHaveCount(4);
 await expect(page.locator('#keys-suit-picture')).toHaveAttribute('aria-label','Your pilot from behind: Starherd pale suit, cyan visor, round helmet, lamps pack.');
 for(const b of await box.locator('button').all()){const r=await b.boundingBox();expect(r.height).toBeGreaterThanOrEqual(44);}
 // Chosen: worn at once, said, and kept.
 for(const [part,id] of [['suit','ember'],['visor','amber'],['helmet','horns'],['pack','tanks']]){
  await box.locator(`[data-part="${part}"][data-choice="${id}"]`).click();
  await expect(box.locator(`[data-part="${part}"][data-choice="${id}"]`)).toHaveAttribute('aria-pressed','true');
 }
 await expect(page.locator('#keys-suit-said')).toHaveText('Ember suit, amber visor, horns helmet, tanks pack.');
 await expect(box.locator('[data-part="pack"][data-choice="tanks"]')).toBeFocused();
 expect(JSON.parse(await page.evaluate(()=>localStorage.getItem('seb-keys-suit')))).toEqual({version:1,suit:'ember',visor:'amber',helmet:'horns',pack:'tanks'});
 // The picture is redrawn in it: the suit's colour, and horns.
 await expect(page.locator('#keys-suit-picture svg rect').first()).toHaveAttribute('fill','#c98a5e');
 // Worn on a world, seen from behind.
 await page.keyboard.press('Escape');await page.evaluate(()=>localStorage.setItem('seb-keys-footview','behind'));
 await page.reload();await page.waitForFunction(()=>window.SebKeysView);await begin(page);
 await pressLand(page);await page.clock.runFor(100);await landOut(page);await page.clock.runFor(100);
 const g=(await view(page)).scene.ground;expect(g.footView).toBe('behind');expect(g.figure).not.toBe(null);
 expect(g.suit).toEqual({suit:'#c98a5e',trim:'#5b3a26',glow:'#ffc58a',helmet:'horns',pack:'tanks'});
 expect(errors).toEqual([]);
});

// Codex on #447: with a suit already kept and the device refusing to keep more, each choice is still worn for the visit,
// and a later choice keeps the earlier ones rather than going back to what the device kept.
test('a device that stops keeping the suit still wears every choice made in the visit, one after another',async({page})=>{
 await page.addInitScript(()=>{localStorage.setItem('seb-keys-suit',JSON.stringify({suit:'starherd',visor:'cyan',helmet:'round',pack:'lamps'}));});
 const {errors}=await open(page);
 await page.evaluate(()=>{const set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='seb-keys-suit')throw new Error('QuotaExceededError');return set.call(this,k,v);};});
 await page.locator('[data-open-logbook]').first().click();
 const box=page.locator('#keys-suit');
 await box.locator('[data-part="suit"][data-choice="ember"]').click();
 await box.locator('[data-part="helmet"][data-choice="horns"]').click();
 await expect(page.locator('#keys-suit-said')).toHaveText("Ember suit, cyan visor, horns helmet, lamps pack, for this visit: this device won't keep it.");
 await expect(box.locator('[data-part="suit"][data-choice="ember"]')).toHaveAttribute('aria-pressed','true');
 expect(await page.evaluate(()=>window.SebKeysView.suit())).toMatchObject({suit:'ember',helmet:'horns'});
 expect(JSON.parse(await page.evaluate(()=>localStorage.getItem('seb-keys-suit'))).suit).toBe('starherd');
 expect(errors).toEqual([]);
});

test('out of the ship on a touch screen, a stick under each thumb: the left walks any way at all, faster the further it\'s pushed, still near its middle and back there when let go; Jets fires the suit\'s jets; A and D step sideways; back aboard, Boost and Thrust return',async({page})=>{
 allow(180000);
 const {errors}=await open(page);await begin(page);
 // In space: Boost and Thrust, no stick, and D turns the ship.
 await expect(page.locator('#keys-stick')).toBeHidden();await expect(page.locator('.pad-thrust')).toBeVisible();await expect(page.locator('.pad-boost')).toHaveText('Boost');
 let yaw=(await view(page)).ship.yaw;await page.keyboard.down('d');await page.clock.runFor(300);await page.keyboard.up('d');
 expect((await view(page)).ship.yaw).not.toBeCloseTo(yaw,3);
 await pressLand(page);await page.clock.runFor(100);
 let now=await landOut(page);
 await expect(page.locator('#keys-say')).toHaveText(/Out of the ship\. The left stick walks any way and the right stick looks about\. Jets fires the suit's jets, and Fire held on a cache cuts it open\. Anywhere else, Fire shoots your sidearm\. Rover calls out the rover, down a ramp at the ship's tail\.$/);
 // Out of the ship, a round stick under each thumb: the walking one at the bottom left, under the map; the looking one
 // at the bottom right, where Boost and Thrust were, with Fire just inside it and Jets above it. All on the screen.
 const stickPad=page.locator('#keys-stick'),lookPad=page.locator('#keys-look');await expect(stickPad).toBeVisible();await expect(lookPad).toBeVisible();
 await expect(page.locator('.pad-thrust')).toBeHidden();await expect(page.locator('.pad-boost')).toHaveText('Jets');
 const s=await stickPad.boundingBox(),l=await lookPad.boundingBox(),fire=await page.locator('.pad-fire').boundingBox(),jets=await page.locator('.pad-boost').boundingBox(),
  radarBox=await page.locator('#keys-map-open').boundingBox(),screen=page.viewportSize();
 for(const b of [s,l]){expect(b.width).toBeGreaterThan(90);expect(Math.abs(b.width-b.height)).toBeLessThan(1);expect(b.x).toBeGreaterThanOrEqual(0);
  expect(b.x+b.width).toBeLessThanOrEqual(screen.width);expect(b.y+b.height).toBeLessThanOrEqual(screen.height);}
 expect(s.x+s.width).toBeLessThan(screen.width/2);expect(l.x).toBeGreaterThan(screen.width/2);
 expect(fire.x+fire.width).toBeLessThanOrEqual(l.x+1);expect(fire.x).toBeGreaterThanOrEqual(s.x+s.width-1);expect(fire.width).toBeGreaterThanOrEqual(64);
 expect(radarBox.y+radarBox.height).toBeLessThanOrEqual(s.y+1);
 expect(jets.y+jets.height).toBeLessThanOrEqual(l.y+1);expect(jets.height).toBeGreaterThanOrEqual(44);
 // The hand holding the cutter keeps clear of them: its grip is over none.
 const grip=now.scene.ground.grip,gx=grip.x*screen.width,gy=grip.y*screen.height,over=b=>gx>=b.x&&gx<=b.x+b.width&&gy>=b.y&&gy<=b.y+b.height;
 expect(over(s)).toBe(false);expect(over(l)).toBe(false);expect(over(jets)).toBe(false);expect(over(fire)).toBe(false);
 const cx=s.x+s.width/2,cy=s.y+s.height/2,r=s.width/2;
 const thumb=(type,dx,dy,id=11)=>page.evaluate(([type,x,y,id])=>document.getElementById('keys-stick').dispatchEvent(new PointerEvent(type,{pointerId:id,pointerType:'touch',isPrimary:true,clientX:x,clientY:y,bubbles:true})),[type,cx+dx,cy+dy,id]);
 const moved=(a,b)=>{const dx=b.x-a.x,dz=b.z-a.z;return {along:dx*Math.sin(a.yaw)-dz*Math.cos(a.yaw),across:dx*Math.cos(a.yaw)+dz*Math.sin(a.yaw)};};
 // Pushed up past its rim, it's a full push forwards, and the pilot walks on where they face.
 const w0=now.fight.walker;await thumb('pointerdown',0,-r*1.6);
 now=await view(page);expect(now.stick).toEqual({shown:true,x:0,y:1,held:true});
 const knob=await page.locator('#keys-stick .pad-stick-knob').boundingBox();expect(knob.y+knob.height/2).toBeLessThan(cy-r*.4);
 await page.clock.runFor(600);now=await view(page);
 let went=moved(w0,now.fight.walker);expect(went.along).toBeGreaterThan(2);expect(Math.abs(went.across)).toBeLessThan(.3);
 // Slid to the right, the pilot steps sideways without turning.
 await thumb('pointermove',r,0);now=await view(page);expect(now.stick.x).toBeGreaterThan(.99);expect(Math.abs(now.stick.y)).toBeLessThan(.01);
 const w1=now.fight.walker;await page.clock.runFor(500);now=await view(page);
 went=moved(w1,now.fight.walker);expect(went.across).toBeGreaterThan(1);expect(now.fight.walker.yaw).toBeCloseTo(w1.yaw,6);
 // Half way out is half a push, and a thumb resting by the middle doesn't creep.
 await thumb('pointermove',0,-r*.55);expect((await view(page)).stick.y).toBeCloseTo(.5,1);
 await thumb('pointermove',r*.06,-r*.05);expect((await view(page)).stick).toEqual({shown:true,x:0,y:0,held:true});
 // Fire is its own thumb: held with the stick, each lets go of its own.
 await thumb('pointermove',0,-r);const fireBtn=page.locator('[data-keys=fire]');
 await fireBtn.dispatchEvent('pointerdown',{pointerId:12,pointerType:'touch'});
 expect(await page.evaluate(()=>window.SebKeysView.input.fire)).toBe(true);expect((await view(page)).stick.held).toBe(true);
 await fireBtn.dispatchEvent('pointerup',{pointerId:12,pointerType:'touch'});
 expect(await page.evaluate(()=>window.SebKeysView.input.fire)).toBe(false);expect((await view(page)).stick).toMatchObject({held:true,y:1});
 // Let go, it's back in the middle, and the pilot comes to a stop.
 await thumb('pointerup',0,-r);now=await view(page);expect(now.stick).toEqual({shown:true,x:0,y:0,held:false});
 const knobAt=await page.locator('#keys-stick .pad-stick-knob').boundingBox();expect(Math.abs(knobAt.x+knobAt.width/2-cx)).toBeLessThan(1);expect(Math.abs(knobAt.y+knobAt.height/2-cy)).toBeLessThan(1);
 await page.clock.runFor(600);const still=(await view(page)).fight.walker;await page.clock.runFor(200);
 const after=(await view(page)).fight.walker;expect(Math.hypot(after.x-still.x,after.z-still.z)).toBeLessThan(.05);
 // On the ground, D steps sideways rather than turning.
 await page.keyboard.down('d');await page.clock.runFor(500);await page.keyboard.up('d');
 now=await view(page);went=moved(after,now.fight.walker);expect(went.across).toBeGreaterThan(1);expect(now.fight.walker.yaw).toBeCloseTo(after.yaw,6);
 // Jets lifts the pilot off the ground.
 const jetsBtn=page.locator('[data-keys=boost]'),lifted=now.fight.walker.y;await jetsBtn.dispatchEvent('pointerdown');await page.clock.runFor(500);
 expect((await view(page)).fight.walker.y).toBeGreaterThan(lifted+.5);await jetsBtn.dispatchEvent('pointerup');
 // Walked to the hatch with the stick, the pilot climbs aboard: the stick goes, and Boost and Thrust are back.
 await page.evaluate(()=>{const f=window.SebKeysView.run.state.fight,w=f.walker,h=f.pad.hatch,o={x:h.x-f.pad.x,z:h.z-f.pad.z},n=Math.hypot(o.x,o.z);
  w.x=h.x+o.x/n*5;w.z=h.z+o.z/n*5;w.y=window.SebKeysGround.groundAt(f.valley,w.x,w.z);w.vx=w.vy=w.vz=0;w.ground=true;w.yaw=Math.atan2(h.x-w.x,-(h.z-w.z));w.away=true;});
 await thumb('pointerdown',0,-r);now=await until(page,v=>v.fight.phase==='up');expect(now.fight.phase).toBe('up');
 await expect(stickPad).toBeHidden();await expect(lookPad).toBeHidden();await expect(page.locator('.pad-thrust')).toBeVisible();await expect(page.locator('.pad-boost')).toHaveText('Boost');
 expect((await view(page)).stick).toEqual({shown:false,x:0,y:0,held:false});expect((await view(page)).look).toEqual({shown:false,x:0,y:0,held:false});
 expect(errors).toEqual([]);
});

// Bring lightning's next strike on to this many seconds from now, so a test needn't wait for it; its ring lights 1.8
// seconds before.
const strikeIn=(page,k)=>page.evaluate(k=>{const r=window.SebKeysView.run.state;r.fight.nextStrike=r.time+k;},k);
// Bring the next bear on foot on to this many seconds from now, or put it off, so a test needn't wait for it or isn't
// interrupted by it.
const bearsIn=(page,k)=>page.evaluate(k=>{const r=window.SebKeysView.run.state;r.fight.pack.next=r.time+k;},k);
// Stand the pilot this far off the buried cache, facing it.
const nearBuried=(page,off)=>page.evaluate(off=>{const f=window.SebKeysView.run.state.fight,w=f.walker,p=f.buried;
 w.x=p.x+off;w.z=p.z;w.y=window.SebKeysGround.groundAt(f.valley,w.x,w.z);w.yaw=Math.atan2(p.x-w.x,-(p.z-w.z));w.vx=w.vz=0;},off);

test('on a stormy stampede world, with motion on and the phone\'s look, a herd of bulls runs along the ridges raising dust, and the gusts blow the dust along; within the frame budget',async({page})=>{
 allow(120000);
 await page.emulateMedia({reducedMotion:'no-preference'});
 const {errors}=await open(page,()=>snapshot({corvane:{change_24h:7}}),'?quality=phone');await begin(page);
 // The core is stormy now: 3 takes the landing, with 5 caches and one buried.
 await pressLand(page);await page.clock.runFor(100);
 let now=await view(page);expect(now.fight).toMatchObject({kind:'land',total:5,weather:2,rings:0,buried:{seen:false,open:false}});
 now=await landOut(page);
 await expect(page.locator('#keys-say')).toHaveText(/ A storm is up: gusts will push you about, and lightning strikes where a ring glows on the ground\.$/);
 // The herd runs round the valley along the top of its ridges, raising dust. There's no lander.
 const g=now.scene.ground;expect(g).toMatchObject({herd:8,lander:false,smoke:false,kicked:true,buried:'hidden'});
 const far=Math.hypot(g.herdAt.x,g.herdAt.z);expect(far).toBeGreaterThan(200);expect(far).toBeLessThan(245);
 const ran=s=>Math.hypot(s.scene.ground.herdAt.x-g.herdAt.x,s.scene.ground.herdAt.z-g.herdAt.z);
 now=await until(page,s=>ran(s)>1);expect(ran(now)).toBeGreaterThan(1);
 // The gusts come every three seconds or so of the game's own time, which runs slower than the test's clock when the
 // machine is busy: so the next gust is set to blow at its strongest half a second from now, and the test sees it however
 // slowly the frames come.
 await page.evaluate(()=>{const r=window.SebKeysView.run.state,w=r.fight.weather,G=window.SebKeysGround;let best=0,most=-1;
  for(let p=0;p<Math.PI*2;p+=.02){const g=G.gustAt({...w,phase:p},r.time+.5),k=Math.hypot(g.x,g.z);if(k>most){most=k;best=p;}}w.phase=best;});
 now=await until(page,s=>s.scene.ground.gust>1);expect(now.scene.ground.gust).toBeGreaterThan(1);
 expect(now.scene.calls).toBeLessThan(200);expect(now.scene.triangles).toBeLessThan(150000);
 // The motes ride the gusts: they drift faster in a gust than between gusts, on the steady wind alone, measured by the
 // game's own time.
 const drift=async phaseAt=>{
  await page.evaluate(at=>{const r=window.SebKeysView.run.state,w=r.fight.weather,G=window.SebKeysGround;let best=0,pick=at==='peak'?-1:Infinity;
   for(let p=0;p<Math.PI*2;p+=.02){const g=G.gustAt({...w,phase:p},r.time+.4),k=Math.hypot(g.x,g.z);if(at==='peak'?k>pick:k<pick){pick=k;best=p;}}w.phase=best;},phaseAt);
  const a=await view(page),t0=await page.evaluate(()=>window.SebKeysView.run.state.time);
  let b=a,t1=t0;for(let i=0;i<40&&t1-t0<.5;i++){await page.clock.runFor(50);b=await view(page);t1=await page.evaluate(()=>window.SebKeysView.run.state.time);}
  return Math.hypot(b.scene.ground.blown.x-a.scene.ground.blown.x,b.scene.ground.blown.z-a.scene.ground.blown.z)/Math.max(1e-6,t1-t0);
 };
 const gusty=await drift('peak'),calm=await drift('trough');
 expect(calm).toBeGreaterThan(0);expect(gusty).toBeGreaterThan(calm*2);
 expect(errors).toEqual([]);
});

test('on a stormy world lightning lights a ring where it will strike, and a pilot who walks out of it is clear when the bolt comes down; the scanner finds a buried cache that rises out of the ground and cuts free for 2 parts and 100 points',async({page})=>{
 allow(120000);
 await page.emulateMedia({reducedMotion:'no-preference'});
 const {errors}=await open(page,()=>snapshot({corvane:{change_24h:7}}));await begin(page);
 await pressLand(page);await page.clock.runFor(100);
 let now=await landOut(page);await bearsIn(page,999);
 // A ring lights on the ground where lightning will strike, on the radar too. Walked out of it, the pilot is clear when
 // the bolt comes down, the sky flashes, and the ground is left scorched. The bolt shows for a quarter of a second, so the
 // clock is paused till it's seen: running on in real time, a slow read could miss it whole.
 await page.clock.pauseAt(await page.evaluate(()=>Date.now()+5000));
 await strikeIn(page,2);now=await until(page,s=>s.fight.rings>0);
 expect(now.fight.rings).toBe(1);expect(now.scene.ground.strikes).toBe(1);expect(now.radar.rings).toBe(1);
 await expect(page.locator('#keys-say')).toHaveText('A ring on the ground: lightning will strike there. Get out of it.');
 await page.evaluate(()=>{const f=window.SebKeysView.run.state.fight,s=f.strikes.find(s=>!s.struck),w=f.walker;
  w.x=s.x+(s.x>0?-10:10);w.z=s.z;w.y=window.SebKeysGround.groundAt(f.valley,w.x,w.z);w.vx=w.vz=0;});
 now=await until(page,s=>s.scene.ground.bolt);expect(now.scene.ground.bolt).toBe(true);expect(now.scene.ground.flash).toBeGreaterThan(0);
 await page.clock.resume();
 now=await until(page,s=>s.fight.rings===0&&!s.scene.ground.bolt);
 expect(now.shields).toBe(3);expect(now.scene.ground.scorches).toBe(1);expect(unheard(now.sound,['crackle','thunder'])).toEqual([]);
 // The next strike is put off, so nothing else is said while the buried cache is found.
 await strikeIn(page,999);
 // Within the scanner's reach, it finds the buried cache, which rises out of the ground, gold, on the radar too.
 await nearBuried(page,12);now=await until(page,s=>s.fight.buried.seen);
 // (In this valley the waymark can come into sight at the same moment, and its line follows the scanner's.)
 await expect(page.locator('#keys-say')).toHaveText(/^The scanner has found something buried close by\. Cut it free\.( The waymark's in sight: .+)?$/);
 expect(now.scene.ground.buried).toBe('rising');expect(now.radar.buried).toBe(true);
 now=await until(page,s=>s.scene.ground.buried==='shut');expect(now.scene.ground.buried).toBe('shut');
 // Cut free, it pays 2 parts and 100 points, and isn't one of the landing's caches.
 await nearBuried(page,3);const score=now.score;
 await page.keyboard.down(' ');now=await until(page,s=>s.fight.buried.open);await page.keyboard.up(' ');
 await expect(page.locator('#keys-say')).toHaveText('A buried cache: 2 parts for the hangar, 100 points.');
 expect(now.score).toBe(score+100);expect(now.hold.parts).toBe(2);expect(now.fight.found).toBe(0);
 expect(now.scene.ground.buried).toBe('open');expect(now.radar.buried).toBe(false);expect(unheard(now.sound,['ping','dug'])).toEqual([]);
 expect(errors).toEqual([]);
});

// Put the bear about on foot this far in front of the pilot.
const bearOnFoot=(page,d)=>page.evaluate(d=>{const f=window.SebKeysView.run.state.fight,w=f.walker,b=f.pack.bears[0];
 b.x=w.x+Math.sin(w.yaw)*d;b.z=w.z-Math.cos(w.yaw)*d;b.y=window.SebKeysGround.height(f.valley,b.x,b.z);},d);

test('on the ground bears come at the pilot: the first is told, shows on the radar and is drawn in its helmet and suit; the cutter\'s beam held on one turns it into a bull for 50 points, and one that reaches the pilot swipes a shield',async({page})=>{
 allow(120000);
 const {errors}=await open(page);await begin(page);
 // The core is calm: 2 takes the landing, and 3 bears come, the first on its own and an ordinary one next.
 await pressLand(page);await page.clock.runFor(100);
 let now=await landOut(page);expect(now.fight.pack).toEqual({come:0,bears:[],bulls:0});
 await bearsIn(page,.1);now=await until(page,s=>s.fight.pack.come===1);
 await expect(page.locator('#keys-say')).toHaveText(/^A bear is coming for you\. Face it and hold (Fire|Space): the cutter's beam turns it into a bull\.$/);
 now=await view(page);expect(now.fight.pack.bears.length).toBe(1);expect(now.radar.bears).toBe(1);
 expect(now.scene.ground).toMatchObject({bears:1,bulls:0,beamOn:null});expect(now.scene.calls).toBeLessThan(200);
 const b=now.fight.pack.bears[0],at=now.scene.ground.bearAt;expect(Math.hypot(at.x-b.x,at.z-b.z)).toBeLessThan(1);
 // Ten metres in front of the pilot, a bracket closes round it; held on it, the beam turns it into a bull that runs off.
 await bearOnFoot(page,10);await page.clock.runFor(100);now=await view(page);expect(now.sights.cache).toBe('bear1');
 await page.keyboard.down(' ');await page.clock.runFor(300);now=await view(page);expect(now.scene.ground.beamOn).toBe('bear');
 now=await until(page,s=>s.score===50);await page.keyboard.up(' ');
 expect(now.fight.pack.bears).toEqual([]);expect(now.fight.pack.bulls).toBe(1);expect(now.radar.bears).toBe(0);
 now=await view(page);expect(now.scene.ground.bulls).toBe(1);expect(unheard(now.sound,['wave','bull'])).toEqual([]);
 // The second, brought right up to the pilot, swipes: a shield gone, and it's thrown back, dazed.
 await bearsIn(page,.1);now=await until(page,s=>s.fight.pack.come===2);
 await bearOnFoot(page,2);now=await until(page,s=>s.shields===2);expect(now.shields).toBe(2);
 await expect(page.locator('#keys-say')).toHaveText('A bear caught you. Shields 2 of 3.');
 expect(now.fight.pack.bears[0].dazed).toBe(true);expect(unheard(now.sound,['hit'])).toEqual([]);
 expect(errors).toEqual([]);
});

// The bears on foot of each type (static/keys/foes.js). The next to come is one of this type, on open ground with
// nothing else about, this far off and this far round from where the pilot faces.
const foeComes=async(page,type,d,round=0)=>{
 await page.evaluate(type=>{const r=window.SebKeysView.run.state,f=r.fight,w=f.walker,G=window.SebKeysGround,p=f.pack;f.nextStrike=null;f.weather.push=0;f.wild=[];f.valley.rocks=[];
  for(const c of f.caches)c.open=true;for(const c of f.cells)c.taken=true;f.crate=null;p.bears=[];
  Object.assign(w,{x:60,z:60,yaw:0,pitch:0,vx:0,vy:0,vz:0,ground:true});w.y=G.height(f.valley,w.x,w.z);p.plan[p.group]=[type];p.squads[p.group]={size:1,left:1};p.next=r.time+.05;},type);
 await until(page,s=>s.fight.foes.types.includes(type));
 await page.evaluate(([d,round])=>{const f=window.SebKeysView.run.state.fight,w=f.walker,b=f.pack.bears[0],G=window.SebKeysGround,a=w.yaw+round;f.pack.next=Infinity;
  b.x=w.x+Math.sin(a)*d;b.z=w.z-Math.cos(a)*d;b.y=G.height(f.valley,b.x,b.z);b.yaw=Math.atan2(w.x-b.x,-(w.z-b.z));b.weave=0;w.pitch=Math.atan2(b.y+1.1-(w.y+G.WALK.eye),d);},[d,round]);
};

test('a Panda on foot is told and its tip shown the first time it\'s met; bolts glance off its shield with a mark and a sound of their own, and the cutter\'s beam still turns it from the front',async({page})=>{
 allow(120000);
 const {errors}=await open(page);await begin(page);await pressLand(page);await page.clock.runFor(100);await landOut(page);
 await foeComes(page,'panda',20);
 await expect(page.locator('#keys-say')).toHaveText(/A Panda\. Its shield stops bolts from the front\./);
 await expect(page.locator('#keys-fight')).toHaveText(/^Panda · its shield stops bolts · /);
 // Past the beam's reach, the sidearm is what fires: its bolts are stopped. The mark is brief, so it's watched for from
 // inside the page.
 const glanced=page.evaluate(()=>new Promise(resolve=>{const step=()=>{const h=window.SebKeysView.state().hitmark;if(h.shown&&h.block)resolve({turn:h.turn});else requestAnimationFrame(step);};requestAnimationFrame(step);}));
 // It's held where it stands meanwhile, so it can't walk into the beam's reach however slowly the test goes.
 await page.evaluate(()=>{window.SebKeysView.run.state.fight.pack.bears[0].flinch=1e9;});
 await page.keyboard.down(' ');await until(page,s=>s.sound.played.glance>0);expect(await glanced).toEqual({turn:false});await page.keyboard.up(' ');
 let now=await view(page);expect(now.fight.pack.bears.length).toBe(1);expect(now.fight.pack.bears[0].hits).toBe(0);expect(now.score).toBe(0);expect(unheard(now.sound,['glance'])).toEqual([]);
 // Close by, the beam from the front.
 await page.evaluate(()=>{window.SebKeysView.run.state.fight.pack.bears[0].flinch=0;});
 await bearOnFoot(page,9);await page.keyboard.down(' ');now=await until(page,s=>s.score===50);await page.keyboard.up(' ');
 expect(now.score).toBe(50);expect(now.shields).toBe(3);expect(now.fight.pack.bears).toEqual([]);
 expect(errors).toEqual([]);
});

test('a Grizzly rearing up behind the pilot is marked at the screen\'s edge, heard and said, with its line on the ground; a pilot out of that line is missed, and it\'s dazed',async({page})=>{
 allow(120000);
 const {errors}=await open(page);await begin(page);await pressLand(page);await page.clock.runFor(100);await landOut(page);
 await foeComes(page,'grizzly',15,Math.PI);
 // The pilot steps well aside as soon as its line is fixed, from inside the page, as it's only fixed for a moment.
 await page.evaluate(()=>{const step=()=>{const f=window.SebKeysView.run.state.fight,b=f&&f.pack.bears[0],w=f&&f.walker;
  if(b&&b.locked){w.x+=-b.uz*6;w.z+=b.ux*6;w.y=window.SebKeysGround.height(f.valley,w.x,w.z);}else requestAnimationFrame(step);};requestAnimationFrame(step);});
 let now=await until(page,s=>s.scene.ground.foes.lane>0&&s.fight.foes.marks>0&&/^Grizzly rearing/.test(s.fight.foes.warned));
 expect(now.fight.foes.warned).toMatch(/^Grizzly rearing up behind you/);expect(unheard(now.sound,['roar'])).toEqual([]);
 await expect(page.locator('#keys-warn')).toHaveText(/Step aside\.$/);
 now=await until(page,s=>s.fight.pack.bears.length===1&&s.fight.pack.bears[0].dazed);
 expect(now.shields).toBe(3);expect(now.fight.pack.bears[0].dazed).toBe(true);expect(unheard(now.sound,['gallop','dizzy'])).toEqual([]);
 expect(errors).toEqual([]);
});

test('a Polar\'s ice is seen in the air with a ring where it will land, and walking out of the ring is enough; with every type about, the phone\'s look stays inside the frame budget',async({page})=>{
 allow(120000);
 const {errors}=await open(page,()=>snapshot(),'?quality=phone');await begin(page);await pressLand(page);await page.clock.runFor(100);await landOut(page);
 await foeComes(page,'polar',22);
 await expect(page.locator('#keys-say')).toHaveText(/A Polar\. It keeps away and lobs ice at a ring on the ground\./);
 // Out of the ring as soon as it's there, again from inside the page.
 await page.evaluate(()=>{const step=()=>{const f=window.SebKeysView.run.state.fight,l=f&&f.pack.lobs[0],w=f&&f.walker;
  if(l){w.x=l.x+l.r+3;w.y=window.SebKeysGround.height(f.valley,w.x,w.z);}else requestAnimationFrame(step);};requestAnimationFrame(step);});
 let seen=null;await until(page,s=>{if(s.scene.ground.foes.rings===1&&s.scene.ground.foes.lumps>0)seen=s;return !!seen;});expect(seen).not.toBeNull();
 let now=await until(page,s=>s.sound.played.icefall>0);expect(now.shields).toBe(3);expect(unheard(now.sound,['chill','lob','icefall'])).toEqual([]);
 // The most that can be about at once, of every type.
 await page.evaluate(()=>{const f=window.SebKeysView.run.state.fight,b=f.pack.bears[0],w=f.walker,G=window.SebKeysGround;
  f.pack.bears=['bear','grizzly','panda','polar'].map((t,i)=>{const x=w.x+(i-1.5)*4,z=w.z-14;return {...b,id:'all'+i,type:t==='bear'?undefined:t,x,z,y:G.height(f.valley,x,z),phase:'come',rest:0,slot:false};});});
 await page.clock.runFor(100);now=await view(page);expect(now.scene.ground.bears).toBe(4);
 expect(now.scene.calls).toBeLessThan(200);expect(now.scene.triangles).toBeLessThan(150000);
 expect(errors).toEqual([]);
});

// Stand the pilot this far short of a cell, facing it, from whichever way round it has no rock in the way, so the walk
// always reaches it.
const nearCell=(page,kind,off)=>page.evaluate(([kind,off])=>{const f=window.SebKeysView.run.state.fight,w=f.walker,c=f.cells.find(o=>o.kind===kind);
 const clear=a=>{const x=c.x+Math.cos(a)*off,z=c.z+Math.sin(a)*off;
  return f.valley.rocks.every(r=>{const dx=c.x-x,dz=c.z-z,t=Math.max(0,Math.min(1,((r.x-x)*dx+(r.z-z)*dz)/(dx*dx+dz*dz)));
   return Math.hypot(r.x-(x+dx*t),r.z-(z+dz*t))>r.r+1.5;});};
 // Of the ways in clear of rocks, the gentlest walk to the cell: a cell can lie on a slope the pilot can't walk straight
 // up, and walking at it from there slides them past it.
 const G=window.SebKeysGround,steepest=a=>{let most=0,px=c.x+Math.cos(a)*off,pz=c.z+Math.sin(a)*off,ph=G.groundAt(f.valley,px,pz);
  for(let k=1;k<=8;k++){const x=c.x+Math.cos(a)*off*(1-k/8),z=c.z+Math.sin(a)*off*(1-k/8),h=G.groundAt(f.valley,x,z);
   most=Math.max(most,Math.abs(h-ph)/(off/8));px=x;pz=z;ph=h;}return most;};
 const ways=[...Array(16).keys()].map(i=>i/16*Math.PI*2).filter(clear);
 const a=ways.length?ways.reduce((best,a)=>steepest(a)<steepest(best)?a:best):0;
 w.x=c.x+Math.cos(a)*off;w.z=c.z+Math.sin(a)*off;w.y=window.SebKeysGround.groundAt(f.valley,w.x,w.z);w.yaw=Math.atan2(c.x-w.x,-(c.z-w.z));w.vx=w.vz=0;w.pitch=0;},[kind,off]);

test('on the ground cells lie about the valley, drawn and on the radar; walking into one picks it up, says what it does and shows on the mission line, and it\'s gone from the valley',async({page})=>{
 allow(120000);
 const {errors}=await open(page);await begin(page);
 // The core is calm: 3 cells lie about its valley.
 await pressLand(page);await page.clock.runFor(100);
 let now=await landOut(page);await bearsIn(page,1e6);
 expect(now.fight.cells.length).toBe(3);expect(now.fight.cells.every(c=>!c.taken)).toBe(true);
 expect(now.scene.ground.cells).toBe(3);expect(now.radar.cells).toBe(3);expect(now.fight.perks).toMatchObject({wide:false,long:false,pulse:0,guard:false});
 // Walked into, the first is picked up: it's told, and it's gone from the valley and the radar.
 const kind=now.fight.cells[0].kind;await nearCell(page,kind,4);
 await page.keyboard.down('w');now=await until(page,s=>s.fight.cells[0].taken);await page.keyboard.up('w');expect(now.fight.cells[0].taken).toBe(true);
 const says={wide:/^A wide beam for 20 seconds/,long:/^A long beam for 20 seconds/,pulse:/^A pulse: hold (Fire|Space) with bears close by/,
  jets:/^A jet cell: the suit's jets hold their biggest tank, and refill faster/,guard:/^A guard: it takes the next swipe or strike\.$/,scan:/^A scanner: the buried cache is on the radar\.$/};
 await expect(page.locator('#keys-say')).toHaveText(says[kind]);
 now=await view(page);expect(now.scene.ground.cells).toBe(2);expect(now.radar.cells).toBe(2);expect(unheard(now.sound,['pod'])).toEqual([]);
 // The perk's part of the line; what the level site needs follows it when the cell lies near the site.
 const line={wide:/ · wide beam \d+ s( · |$)/,long:/ · long beam \d+ s( · |$)/,pulse:/ · pulse ready( · |$)/,guard:/ · guard up( · |$)/};
 if(line[kind])await expect(page.locator('#keys-fight')).toHaveText(line[kind]);
 expect(errors).toEqual([]);
});

test('with reduced motion a stampede\'s herd stands still on the ridges and raises no dust, and the sky doesn\'t flash when lightning strikes',async({page})=>{
 allow(120000);
 const {errors}=await open(page,()=>snapshot({corvane:{change_24h:7}}));await begin(page);
 await pressLand(page);await page.clock.runFor(100);
 let now=await landOut(page);
 const g=now.scene.ground;expect(g).toMatchObject({herd:8,kicked:false});
 await strikeIn(page,2);now=await until(page,s=>s.fight.rings>0);
 now=await until(page,s=>s.scene.ground.bolt);expect(now.scene.ground.bolt).toBe(true);expect(now.scene.ground.flash).toBe(0);
 expect(now.scene.ground.herdAt).toEqual(g.herdAt);
 expect(errors).toEqual([]);
});

test('on a breezy world under a bear siege the wind gusts and no lightning comes, and a bears\' lander lies crashed on the ridges\' crest; with reduced motion no smoke rises from it',async({page})=>{
 allow(120000);
 const {errors}=await open(page,()=>snapshot({corvane:{change_24h:-3}}),'?quality=phone');await begin(page);
 // The core is breezy: take the landing from whatever's offered.
 const offers=(await view(page)).offers;await page.keyboard.press(String(offers.indexOf('land')+1));await page.clock.runFor(100);
 let now=await view(page);expect(now.fight).toMatchObject({kind:'land',total:4,weather:1});
 now=await landOut(page);
 await expect(page.locator('#keys-say')).toHaveText(/ The wind is up: gusts will push you about\.$/);
 const g=now.scene.ground;expect(g).toMatchObject({lander:true,smoke:false,herd:0,kicked:false});
 const far=Math.hypot(g.landerAt.x,g.landerAt.z);expect(far).toBeGreaterThan(200);expect(far).toBeLessThan(240);
 // A gust comes, and no ring lights: lightning is for stormy worlds. The gusts come every three seconds or so of the
 // game's own time; rather than wait on one, the next gust is set to blow at its strongest half a second from now, so the
 // test sees it whatever the timing.
 await page.evaluate(()=>{const r=window.SebKeysView.run.state,w=r.fight.weather,G=window.SebKeysGround;let best=0,most=-1;
  for(let p=0;p<Math.PI*2;p+=.02){const g=G.gustAt({...w,phase:p},r.time+.5),k=Math.hypot(g.x,g.z);if(k>most){most=k;best=p;}}w.phase=best;});
 now=await until(page,s=>s.scene.ground.gust>1);expect(now.scene.ground.gust).toBeGreaterThan(1);
 expect(now.fight.rings).toBe(0);expect(now.scene.ground.strikes).toBe(0);
 expect(errors).toEqual([]);
});

// Put a bear, held still, where the ship points (or behind it), and hold the wave so nothing else comes in.
const bearAhead=(page,ahead=25)=>page.evaluate(ahead=>{
 const r=window.SebKeysView.run.state,s=r.flight.ship,f=r.fight,fw={x:Math.sin(s.yaw)*Math.cos(s.pitch),y:Math.sin(s.pitch),z:-Math.cos(s.yaw)*Math.cos(s.pitch)};
 f.bears.length=0;f.waiting=0;f.next=0;f.wave=Math.max(1,f.wave);
 f.bears.push({id:999,x:s.x+fw.x*ahead,y:s.y+fw.y*ahead,z:s.z+fw.z*ahead,vx:0,vy:0,vz:0,r:2,speed:0,axis:{x:0,y:1,z:0},wobble:0});},ahead);

test('a stormy world has bears; Space fires a green laser that turns one into a bull, for points that rise where it was hit',async({page})=>{
 allow(60000);
 const {errors,asked}=await open(page);await begin(page);
 // The core is calm: no bears, and nothing about a fight.
 expect((await view(page)).fight).toBeNull();await expect(page.locator('#keys-fight')).toBeHidden();
 await expect(page.locator('#keys-points')).toHaveText('0 points');await expect(page.locator('#keys-shields')).toHaveText('Shields 3 of 3');
 let now=await goTo(page,3);
 // Sunmere offers a defence, a raid, an escort or a landing, and nothing starts until one is taken.
 await expect(page.locator('#keys-say')).toHaveText(/^Arrived at Sunmere\. Stormy · Bear siege · wind force 6\.4\. 4 missions here: Defend the world, raid the mothership, escort the convoy or land and explore\. (Press 1, 2, 3 or 4 to take one|Tap one below to take it)\.$/);
 expect(now.fight).toBeNull();expect(now.offers).toEqual(['defend','raid','escort','land']);
 await expect(page.locator('#keys-offers .keys-offer')).toHaveText(['1Defend the world3 waves · 500 for defending','2Raid the mothership3 generators · 2 turrets · 600 for the core',
  '3Escort the convoy3 freighters to see through · 3 raids · 600 for all of them','4Land and explore5 caches to find · 350 for finding them all']);
 await page.keyboard.press('1');now=await view(page);
 expect(now.fight).toMatchObject({kind:'defend',id:'sunmere',level:2,waves:3,wave:0,shield:5,flavour:'siege'});
 await expect(page.locator('#keys-board')).toBeHidden();
 await expect(page.locator('#keys-say')).toHaveText('Bears are gathering round this world: 3 waves.');
 await expect(page.locator('#keys-fight')).toHaveText('Bear siege · bears are coming · world shield 5 of 5');
 await page.clock.runFor(3300);
 await expect(page.locator('#keys-say')).toHaveText('Here they come: wave 1 of 3.');
 await expect(page.locator('#keys-fight')).toHaveText(/^Bear siege · wave 1 of 3 · 5 bears left · world shield 5 of 5$/);
 now=await view(page);expect(now.fight.bears).toBeGreaterThan(0);expect(now.scene.bears).toBe(now.fight.bears);expect(now.scene.worldShield).toBe(true);
 expect(now.scene.dust).toBe(true);expect(now.scene.herd).toBe(0);
 await bearAhead(page);
 await page.keyboard.down(' ');await page.clock.runFor(120);
 now=await view(page);expect(now.lasers+now.score>0).toBe(true);
 await page.clock.runFor(200);await page.keyboard.up(' ');
 now=await view(page);expect(now).toMatchObject({score:100,turned:1});
 await expect(page.locator('#keys-points')).toHaveText('100 points');
 expect(now.pops).toEqual(['+100']);expect(now.scene.bulls).toBeGreaterThan(0);
 // With reduced motion, the points fade where they are rather than rising.
 const top=()=>page.locator('.keys-pop').first().evaluate(n=>n.style.top);const was=await top();await page.clock.runFor(200);expect(await top()).toBe(was);
 expect(now.scene.calls).toBeLessThan(200);
 expect(asked).toEqual([]);expect(errors).toEqual([]);
});

test('bears out of sight are marked at the edge of the screen, and jumping away leaves them behind',async({page})=>{
 allow(60000);
 const {errors}=await open(page);await begin(page);await goTo(page,3);await page.keyboard.press('1');
 await bearAhead(page,-30);await page.clock.runFor(100);
 expect((await view(page)).marks).toBe(1);
 const mark=await page.locator('.keys-mark:not([hidden])').boundingBox(),stage=await page.locator('#keys').boundingBox();
 expect(mark.y+mark.height/2>stage.y+stage.height/2).toBe(true);
 await page.keyboard.press('t');await page.keyboard.press('j');
 await expect(page.locator('#keys-say')).toHaveText(/^Jumping to .+\. The bears stay behind\.$/);
 await page.clock.runFor(100);const now=await view(page);expect(now.fight).toBeNull();expect(now.marks).toBe(0);
 expect(errors).toEqual([]);
});

test('clearing the last wave defends the world, with a bonus and a shield back; a quiet port repairs the shields',async({page})=>{
 allow(90000);
 const {errors}=await open(page);await begin(page);await goTo(page,3);await page.keyboard.press('1');
 await page.evaluate(()=>{const r=window.SebKeysView.run.state,f=r.fight;r.shields=1;f.wave=f.waves;f.waiting=0;f.next=0;f.bears.length=0;});
 await page.clock.runFor(100);
 await expect(page.locator('#keys-say')).toHaveText('World defended: 500 points, and a shield back.');
 // The defence isn't offered again, but the bears' mothership is still here, so the raid is.
 await expect(page.locator('#keys-fight')).toHaveText("World defended. The bears' mothership is still here.");
 await expect(page.locator('#keys-points')).toHaveText('500 points');await expect(page.locator('#keys-shields')).toHaveText('Shields 2 of 3');
 expect((await view(page)).decided).toEqual({sunmere:'defended'});
 await expect(page.locator('#keys-board .keys-offer-name')).toHaveText(['Raid the mothership','Escort the convoy','Land and explore']);
 // Harbren is a quiet port.
 await goTo(page,2);
 await expect(page.locator('#keys-say')).toHaveText('Arrived at Harbren. Quiet port: a harbour the space weather never reaches. The quiet port repaired your shields: 3 of 3.');
 await expect(page.locator('#keys-shields')).toHaveText('Shields 3 of 3');await expect(page.locator('#keys-fight')).toBeHidden();
 expect(errors).toEqual([]);
});

test('the touch Fire button fires, and the last shield ends the run: the card says the score and the best, and Fly a new galaxy starts a new run',async({page})=>{
 allow(60000);
 const {errors,asked}=await open(page);await begin(page);
 const fire=page.locator('[data-keys=fire]');
 await fire.dispatchEvent('pointerdown');expect(await page.evaluate(()=>window.SebKeysView.input.fire)).toBe(true);
 await fire.dispatchEvent('pointerup');expect(await page.evaluate(()=>window.SebKeysView.input.fire)).toBe(false);
 const first=await goTo(page,3);await page.keyboard.press('1');
 await page.evaluate(()=>{const r=window.SebKeysView.run.state;r.shields=1;r.score=1250;r.turned=1;});
 await bearAhead(page,0);await page.clock.runFor(100);
 const card=page.locator('#keys-over');await expect(card).toBeVisible();
 await expect(page.locator('#keys-over-text')).toHaveText('You scored 1,250 points and turned 1 bear into a bull. Missions done: 0. Worlds defended: 0.');
 // The first run with points sets the best on this device.
 await expect(page.locator('#keys-over-best')).toHaveText('Your best on this device: 1,250 points.');
 expect(await page.evaluate(()=>localStorage.getItem('seb-keys-best'))).toBe('1250');
 await expect(card).toContainText('Only your best score is kept, and only on this device. The hold stays in this run, and nothing in it is worth money.');
 await expect(page.locator('#keys-again')).toHaveText('Fly a new galaxy');await expect(page.locator('#keys-replay')).toHaveText('Fly this galaxy again');
 await expect(page.locator('#keys-again')).toBeFocused();await expect(page.locator('#keys-pad')).toBeHidden();await expect(page.locator('#keys-next')).toBeHidden();
 // The next system goes with them, wherever it is on the screen.
 await expect(page.locator('#keys-target')).toBeHidden();
 // Nothing moves after the end, and keys do nothing.
 const held=(await view(page)).ship;await page.keyboard.down('w');await page.clock.runFor(300);await page.keyboard.up('w');expect((await view(page)).ship).toEqual(held);
 await page.locator('#keys-again').click();
 await expect(card).toBeHidden();await expect(page.locator('#keys-next')).toBeVisible();await expect(page.locator('#keys-target')).toBeVisible();
 const again=await view(page);
 expect(again).toMatchObject({over:false,score:0,shields:3,system:{id:'corvane'}});expect(again.code).not.toBe(first.code);
 await expect(page.locator('#keys-points')).toHaveText('0 points');
 // Another run on the same stars and weather.
 expect(asked).toEqual([]);expect(errors).toEqual([]);
});

// End the run where it is: take the first mission on offer, drop to one shield and put a bear on the ship.
async function endRun(page){
 await page.keyboard.press('1');await page.evaluate(()=>{window.SebKeysView.run.state.shields=1;});
 await bearAhead(page,0);await page.clock.runFor(100);await expect(page.locator('#keys-over')).toBeVisible();
}

test('the best score is kept on this device the moment a run passes it, both cards say it, and Fly this galaxy again flies the same galaxy from the same seed',async({page})=>{
 allow(90000);
 // A best from an earlier visit.
 await page.addInitScript(()=>{try{localStorage.setItem('seb-keys-best','900');}catch(_){}});
 const {errors,asked}=await open(page);
 await expect(page.locator('#keys-best')).toHaveText('Your best on this device: 900 points.');
 expect((await view(page)).best).toBe(900);
 await begin(page);
 const first=await view(page);expect(first.bestBefore).toBe(900);
 // Passing the best keeps it at once, before the run is over, so leaving now would keep it too.
 await page.evaluate(()=>{window.SebKeysView.run.state.score=1250;});await page.clock.runFor(100);
 expect(await page.evaluate(()=>localStorage.getItem('seb-keys-best'))).toBe('1250');
 await endRun(page);
 await expect(page.locator('#keys-over-best')).toHaveText('A new best on this device, up from 900 points.');
 await expect(page.locator('#keys-say')).toContainText('A new best on this device, up from 900 points.');
 // Fly this galaxy again: the galaxy just flown, from the same seed, so the same run code and the same missions at the
 // core, in a fresh run.
 await page.evaluate(()=>{window.__flown=window.SebKeysView.run.state.flight.galaxy;});
 await page.locator('#keys-replay').click();await page.clock.runFor(100);
 await expect(page.locator('#keys-over')).toBeHidden();
 let now=await view(page);
 expect(now).toMatchObject({over:false,score:0,shields:3,code:first.code,system:{index:0},offers:first.offers,bestBefore:1250});
 expect(await page.evaluate(()=>window.SebKeysView.run.state.flight.galaxy===window.__flown)).toBe(true);
 // A run that doesn't pass the best leaves it, and the card says what it is.
 await page.evaluate(()=>{window.SebKeysView.run.state.score=400;});await page.clock.runFor(100);
 await endRun(page);
 await expect(page.locator('#keys-over-best')).toHaveText('Your best on this device: 1,250 points.');
 expect(await page.evaluate(()=>localStorage.getItem('seb-keys-best'))).toBe('1250');
 // Fly a new galaxy lays one out from a new seed.
 await page.locator('#keys-again').click();await page.clock.runFor(100);
 now=await view(page);expect(now.code).not.toBe(first.code);expect(now.over).toBe(false);
 // Another tab keeps a higher best meanwhile: this run passes the best it started with, but not that one, so it
 // doesn't replace it, and the card says the higher one.
 await page.evaluate(()=>localStorage.setItem('seb-keys-best','5000'));
 await page.evaluate(()=>{window.SebKeysView.run.state.score=2000;});await page.clock.runFor(100);
 expect(await page.evaluate(()=>localStorage.getItem('seb-keys-best'))).toBe('5000');
 await endRun(page);
 await expect(page.locator('#keys-over-best')).toHaveText('Your best on this device: 5,000 points.');
 // The other tab can pass a best this run has just kept: this run passes 5,000 and keeps 6,000, the other tab keeps
 // 9,000, and this run ends on 6,000. It's not a new best any more, and the card says so.
 await page.locator('#keys-again').click();await page.clock.runFor(100);expect((await view(page)).bestBefore).toBe(5000);
 await page.evaluate(()=>{window.SebKeysView.run.state.score=6000;});await page.clock.runFor(100);
 expect(await page.evaluate(()=>localStorage.getItem('seb-keys-best'))).toBe('6000');
 await page.evaluate(()=>localStorage.setItem('seb-keys-best','9000'));
 await endRun(page);
 await expect(page.locator('#keys-over-best')).toHaveText('Your best on this device: 9,000 points.');
 // And a run that never passes the best still shows the other tab's higher one at its end.
 await page.locator('#keys-again').click();await page.clock.runFor(100);expect((await view(page)).bestBefore).toBe(9000);
 await page.evaluate(()=>localStorage.setItem('seb-keys-best','12000'));
 await page.evaluate(()=>{window.SebKeysView.run.state.score=400;});await page.clock.runFor(100);
 await endRun(page);
 await expect(page.locator('#keys-over-best')).toHaveText('Your best on this device: 12,000 points.');
 // The next visit's first card says the best.
 const next=await page.context().newPage();const second=await open(next);
 await expect(next.locator('#keys-best')).toHaveText('Your best on this device: 12,000 points.');
 // Something kept by hand that isn't a whole number of points counts as no best.
 await next.evaluate(()=>localStorage.setItem('seb-keys-best','lots'));
 const later=await page.context().newPage();const third=await open(later);
 await expect(later.locator('#keys-best')).toBeHidden();expect((await view(later)).best).toBe(0);
 expect(asked).toEqual([]);
 expect(errors).toEqual([]);expect(second.errors).toEqual([]);expect(third.errors).toEqual([]);
});

test('dragging anywhere steers, with the mouse or a finger: right turns right, up climbs, and a drag doesn\'t choose a star',async({page})=>{
 const {errors}=await open(page);await begin(page);
 // The touch buttons are fire, boost and thrust: no arrows to steer with.
 expect(await page.locator('#keys-pad [data-keys]').evaluateAll(b=>b.map(x=>x.dataset.keys))).toEqual(['fire','boost','thrust']);
 await expect(page.locator('#keys-drag')).toHaveText('Drag anywhere to steer');
 const box=await page.locator('#keys-canvas').boundingBox(),k=Math.PI/Math.min(box.width,box.height),cx=box.x+box.width/2,cy=box.y+box.height*.4;
 const before=(await view(page)).ship;
 await page.mouse.move(cx,cy);await page.mouse.down();
 for(let i=1;i<=6;i++)await page.mouse.move(cx+i*20,cy-i*10);
 await page.mouse.up();await page.clock.runFor(100);
 let now=await view(page);
 expect(now.ship.yaw-before.yaw).toBeCloseTo(120*k,2);expect(now.ship.pitch-before.pitch).toBeCloseTo(60*k,2);
 await expect(page.locator('#keys-drag')).toBeHidden();
 expect(now.target).toBeNull();
 // A finger does the same.
 await page.evaluate(([x,y])=>{const c=document.getElementById('keys-canvas'),ev=(type,dx)=>c.dispatchEvent(new PointerEvent(type,{pointerId:7,pointerType:'touch',isPrimary:true,clientX:x+dx,clientY:y,bubbles:true}));
  ev('pointerdown',0);for(let i=1;i<=5;i++)ev('pointermove',-i*20);ev('pointerup',-100);},[cx,cy]);
 await page.clock.runFor(100);
 const after=await view(page);expect(after.ship.yaw-now.ship.yaw).toBeCloseTo(-100*k,2);
 // A drag while paused doesn't steer.
 await page.keyboard.press('p');const held=(await view(page)).ship.yaw;
 await page.mouse.move(cx,cy);await page.mouse.down();await page.mouse.move(cx+150,cy);await page.mouse.up();
 await page.keyboard.press('p');await page.clock.runFor(100);expect((await view(page)).ship.yaw).toBe(held);
 expect(errors).toEqual([]);
});

test('B switches the headlights, a quick second B flashes them, and they go out for a jump and come on again',async({page})=>{
 allow(90000);
 const {errors}=await open(page);await begin(page);
 const lights=async()=>(await view(page)).scene.headlights;
 await page.clock.runFor(600);
 expect(await lights()).toMatchObject({on:true,shown:true});                 // on from the start
 await page.keyboard.press('b');await page.clock.runFor(600);
 expect(await lights()).toMatchObject({on:false,shown:false,toggles:1});     // off
 // A quick second B: two presses in the same moment.
 await page.evaluate(()=>{for(let i=0;i<2;i++)document.dispatchEvent(new KeyboardEvent('keydown',{key:'b',bubbles:true}));});await page.clock.runFor(600);
 expect(await lights()).toMatchObject({on:true,shown:true,flashes:1});       // on, then a flash
 // A jump puts them out; arriving, they come on again.
 await page.keyboard.press('t');await page.keyboard.press('j');await page.clock.runFor(400);
 expect((await lights()).level).toBeLessThan(.5);
 await page.clock.runFor(8000);
 expect(await lights()).toMatchObject({on:true,shown:true});
 expect(errors).toEqual([]);
});

test('the galaxy is drawn richly where the device can: a nebula sky, bloom and tone mapping; a software renderer gets the plain look',async({page})=>{
 allow(120000);
 // This test browser draws without a graphics card, so it chooses the plain look by itself: no rays on the stars, and
 // even with motion on, no streaking dust under boost.
 await page.emulateMedia({reducedMotion:'no-preference'});
 const plain=await open(page);await begin(page);
 expect((await view(page)).scene).toMatchObject({quality:'low',bloom:false,sky:false,spikes:0});
 await page.keyboard.down('Shift');await page.clock.runFor(500);await page.keyboard.up('Shift');
 expect((await view(page)).scene.motes).toBe(0);expect(plain.errors).toEqual([]);
 // Asked for the rich look, it draws it: the sky baked once, bloom over the frame, and every call counted, bloom included.
 // A shader that fails to compile is only reported on the console, so the console is listened to as well.
 const rich=await page.context().newPage(),said=[];rich.on('console',m=>{if(m.type()==='error'||/THREE\./.test(m.text()))said.push(m.text());});
 const {errors}=await open(rich,()=>snapshot(),'?quality=high');await begin(rich);
 const now=(await view(rich)).scene;
 expect(now).toMatchObject({quality:'high',bloom:true,sky:true});expect(now.calls).toBeGreaterThan(20);expect(now.calls).toBeLessThan(200);
 // The core is Corvane's, so its world is drawn with lit rings that shadow it, and cratered moons.
 expect(now).toMatchObject({rings:true,moons:3});
 // Taking a mission and firing still draws without an error.
 await rich.keyboard.press('1');await rich.keyboard.down(' ');await rich.clock.runFor(150);await rich.keyboard.up(' ');
 expect((await view(rich)).lasers).toBeGreaterThan(0);
 expect(errors).toEqual([]);expect(said).toEqual([]);
});

test('with motion on, the rich look shows speed and hits: engine trails, streaking dust, a wider view under boost, and a gold ring for a new bull',async({page})=>{
 allow(240000);
 await page.emulateMedia({reducedMotion:'no-preference'});
 const said=[];page.on('console',m=>{if(m.type()==='error'||/THREE\./.test(m.text()))said.push(m.text());});
 const {errors}=await open(page,()=>snapshot(),'?quality=high');await begin(page);
 let now=(await view(page)).scene;expect(now).toMatchObject({quality:'high',motes:0,bursts:0});expect(now.spikes).toBeGreaterThan(0);
 // Boosting lays down a trail from each engine, streaks the dust past, and widens the view a little.
 await page.keyboard.down('Shift');await page.clock.runFor(500);
 now=(await view(page)).scene;expect(now.trail).toBeGreaterThan(10);expect(now.motes).toBeGreaterThan(0);expect(now.fov).toBeGreaterThan(62);
 await page.keyboard.up('Shift');
 // A bear turned into a bull sends out a ring of gold, gone again within half a second.
 await page.evaluate(()=>{const run=window.SebKeysView.run,W=window.SebKeysWorld,g=run.state.flight.galaxy;
  const to=3,prev=new Map([[run.state.flight.system,null]]),todo=[run.state.flight.system];
  while(todo.length){const i=todo.shift();for(const n of W.neighbours(g,i))if(!prev.has(n)){prev.set(n,i);todo.push(n);}}
  const path=[];for(let i=to;i!==run.state.flight.system;i=prev.get(i))path.unshift(i);
  for(const h of path){run.target(h);run.jump();for(let k=0;k<400&&run.state.flight.jump;k++)run.step(.016,{});}});
 await page.keyboard.press('1');await bearAhead(page);
 await page.keyboard.down(' ');await page.clock.runFor(200);await page.keyboard.up(' ');
 now=await view(page);expect(now.turned).toBe(1);expect(now.scene.bursts).toBe(1);
 await page.clock.runFor(600);expect((await view(page)).scene.bursts).toBe(0);
 expect(now.scene.calls).toBeLessThan(200);
 expect(errors).toEqual([]);expect(said).toEqual([]);
});

test('a browser that can\'t draw 3D is told so',async({page})=>{
 await page.addInitScript(()=>{const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(kind,...rest){return /webgl/.test(kind)?null:get.call(this,kind,...rest);};});
 const {errors}=await open(page);
 await expect(page.locator('#keys-fallback')).toBeVisible();await expect(page.locator('#keys-intro')).toBeHidden();
 await expect(page.locator('#keys-fallback')).toContainText("This device or browser can't draw the 3D galaxy.");
 expect(errors).toEqual([]);
});

// What on the screen covers its middle, where the ship flies: the panels, the board, the radar and the touch buttons.
const inTheMiddle=page=>page.evaluate(()=>{
 const st=document.getElementById('keys').getBoundingClientRect(),l=st.left+st.width*.3,r=st.left+st.width*.7,t=st.top+st.height*.3,b=st.top+st.height*.65;
 return [...document.querySelectorAll('.keys-here,.keys-side,#keys-fight,#keys-board,#keys-missions,#keys-dock button,#keys-target')]
  .filter(n=>{const q=n.getBoundingClientRect();return q.width>0&&q.height>0&&q.left<r&&q.right>l&&q.top<b&&q.bottom>t;}).map(n=>n.id||n.className);
});

// The controls on the screen whose touch reaches less than 22 pixels from their middle in any direction: a touch there
// lands on something else. A mission in a list that scrolls is measured once it's scrolled into view.
const smallTargets=page=>page.evaluate(()=>[...document.querySelectorAll('#keys button,#keys a')].filter(n=>{
 if(n.closest('.keys-offers'))n.scrollIntoView({block:'nearest'});
 const q=n.getBoundingClientRect();if(!q.width||!q.height||getComputedStyle(n).visibility==='hidden')return false;
 const x=q.left+q.width/2,y=q.top+q.height/2;
 return [[21.5,0],[-21.5,0],[0,21.5],[0,-21.5]].some(([dx,dy])=>{const hit=document.elementFromPoint(x+dx,y+dy);return !hit||!(hit===n||n.contains(hit));});
}).map(n=>n.id||n.dataset.keys||n.textContent));

test('the screen keeps its middle clear: the bar steps aside, the system\'s details wait behind More, the missions stop short of it and scroll, and close to a button at the side, and Leave is at the top right, after Pause',async({page})=>{
 allow(60000);
 const {errors}=await open(page);
 await expect(page.locator('.page-bar')).toBeVisible();
 await begin(page);await expect(page.locator('.page-bar')).toBeHidden();
 // At the top right: the view, Pause and Leave, in one row at the screen's edge. Leave goes back to the game's first card.
 await expect(page.locator('.keys-actions>*')).toHaveText(['Cockpit','Pause','Leave']);
 await expect(page.locator('.keys-actions .keys-leave')).toHaveAttribute('href','./');
 const row=await page.locator('.keys-actions>*').evaluateAll(n=>n.map(e=>{const q=e.getBoundingClientRect();return {top:Math.round(q.top),right:q.right,edge:innerWidth};}));
 expect(new Set(row.map(q=>q.top)).size).toBe(1);expect(row[2].right).toBeGreaterThan(row[2].edge-20);
 // The system you're in: its name, its storm and when the weather was read. Where it is, its world's age and the run's
 // code open with More, and stay open or closed on this device.
 const more=page.locator('#keys-more'),details=page.locator('#keys-details');
 await expect(more).toHaveText('More');await expect(more).toHaveAttribute('aria-expanded','false');await expect(details).toBeHidden();
 await expect(page.locator('#keys-source')).toBeVisible();await expect(page.locator('#keys-source')).toHaveText(/^Space weather, read today at .+\.$/);
 await more.click();
 await expect(details).toBeVisible();await expect(more).toHaveText('Less');await expect(more).toHaveAttribute('aria-expanded','true');
 await expect(page.locator('#keys-sector')).toHaveText('The core · Deep space');await expect(page.locator('#keys-run')).toBeVisible();
 // On a narrow screen the first-time hint under the top row makes way for the details while they're open.
 const narrow=await page.evaluate(()=>innerWidth<=600);
 if(narrow)await expect(page.locator('#keys-drag')).toBeHidden();else await expect(page.locator('#keys-drag')).toBeVisible();
 expect(await page.evaluate(()=>localStorage.getItem('seb-keys-details'))).toBe('open');
 await more.click();await expect(details).toBeHidden();expect(await page.evaluate(()=>localStorage.getItem('seb-keys-details'))).toBe('closed');
 await expect(page.locator('#keys-source')).toBeVisible();await expect(page.locator('#keys-drag')).toBeVisible();
 expect(await inTheMiddle(page)).toEqual([]);
 // Every control takes a touch at least 44 pixels across and down, however compact it looks.
 expect(await smallTargets(page)).toEqual([]);
 // On a narrow touch screen the missions stop short of the middle, and the ones that don't fit scroll.
 const offers=page.locator('#keys-offers');
 expect(await offers.evaluate(n=>n.scrollHeight>n.clientHeight)).toBe(narrow);
 // The missions close to a button at the side, which opens them again at the top of their list; a new system opens
 // them by itself.
 await expect(page.locator('#keys-board')).toBeVisible();await expect(page.locator('#keys-missions')).toBeHidden();
 await offers.evaluate(n=>{n.scrollTop=n.scrollHeight;});
 await page.locator('#keys-board-close').click();
 await expect(page.locator('#keys-board')).toBeHidden();await expect(page.locator('#keys-missions')).toHaveText('3 missions');
 await page.locator('#keys-missions').click();
 await expect(page.locator('#keys-board')).toBeVisible();await expect(page.locator('#keys-missions')).toBeHidden();
 await expect(offers.locator('.keys-offer').first()).toBeFocused();await expect(offers.locator('.keys-offer').first()).toBeInViewport({ratio:1});
 await page.locator('#keys-board-close').click();await expect(page.locator('#keys-missions')).toBeVisible();
 expect(await smallTargets(page)).toEqual([]);
 await goTo(page,3);
 await expect(page.locator('#keys-board')).toBeVisible();await expect(page.locator('#keys-missions')).toBeHidden();
 await expect(page.locator('#keys-offers .keys-offer-name')).toHaveText(['Defend the world','Raid the mothership','Escort the convoy','Land and explore']);
 expect(await inTheMiddle(page)).toEqual([]);
 // A mission under way is written at the top, clear of the middle too, and keeps each part of it whole.
 await page.keyboard.press('1');await page.clock.runFor(100);
 await expect(page.locator('#keys-fight')).toHaveText('Bear siege · bears are coming · world shield 5 of 5');
 expect(await page.locator('#keys-fight .keys-part').evaluateAll(parts=>parts.map(p=>p.textContent+':'+getComputedStyle(p).whiteSpace)))
  .toEqual(['Bear siege:nowrap','bears are coming:nowrap','world shield 5 of 5:nowrap']);
 expect(await inTheMiddle(page)).toEqual([]);
 // On a narrow screen the first-time hint makes way for the mission line too. On a wide one it's at the bottom, clear
 // of it.
 if(narrow)await expect(page.locator('#keys-drag')).toBeHidden();else await expect(page.locator('#keys-drag')).toBeVisible();
 expect(await page.evaluate(()=>document.getElementById('keys-drag').hidden)).toBe(false);
 // Paused, the card says so and Carry on goes back to the run. Leave stays at the top, not on the card.
 await page.locator('#keys-pause').click();
 const card=page.locator('#keys-paused');await expect(card).toBeVisible();await expect(card).toContainText('Paused');
 // No link to leave by on the card: Leave is at the top right.
 await expect(card.locator('a:visible')).toHaveCount(0);await expect(page.locator('.keys-actions .keys-leave')).toBeVisible();
 await page.locator('#keys-resume').click();await expect(card).toBeHidden();await expect(page.locator('#keys-pause')).toHaveText('Pause');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
 expect(errors).toEqual([]);
});

// What on the top of the screen runs into what: the system's panel, the points, the three buttons and the mission under
// way. Each is listed by what it hits, so an empty list means nothing does.
const topClashes=page=>page.evaluate(()=>{
 const box=n=>n.getBoundingClientRect(),hits=(a,b)=>a.left<b.right-.5&&a.right>b.left+.5&&a.top<b.bottom-.5&&a.bottom>b.top+.5;
 const here=box(document.querySelector('.keys-here')),tally=box(document.querySelector('.keys-tally')),fight=document.getElementById('keys-fight');
 const buttons=[...document.querySelectorAll('.keys-actions>*')].map(box),out=[];
 // Wider than a phone, it's one row: the points beside the system's panel, not under it.
 if(innerWidth>600&&Math.abs(tally.top-here.top)>1)out.push('the points dropped under the panel');
 if(hits(here,tally))out.push('panel and points');
 for(const b of buttons){if(hits(b,here))out.push('a button and the panel');if(hits(b,tally))out.push('a button and the points');}
 if(new Set(buttons.map(b=>Math.round(b.top))).size!==1)out.push('the buttons are on two rows');
 if(!fight.hidden){const f=box(fight);if(hits(f,here))out.push('mission and panel');if(hits(f,tally))out.push('mission and points');
  if(buttons.some(b=>hits(f,b)))out.push('mission and a button');}
 for(const n of document.querySelectorAll('#keys-hud *')){const q=box(n);if(q.width&&(q.left<-.5||q.right>innerWidth+.5)){out.push('off the screen');break;}}
 if(document.documentElement.scrollWidth>innerWidth)out.push('the page scrolls sideways');
 return out;
});

test('the top row keeps to one line at any size, and the mission under way keeps clear of it, even with a big score, a combo and a full hold',async({page},info)=>{
 test.skip(info.project.name!=='mobile','The sizes are set here');
 allow(60000);
 const {errors}=await open(page);await begin(page);
 await goTo(page,3);await page.keyboard.press('1');await page.clock.runFor(300);
 await expect(page.locator('#keys-fight')).toBeVisible();
 // The top right at its widest: a seven-figure score, a combo and a full hold beside the three buttons.
 await page.evaluate(()=>{const r=window.SebKeysView.run.state;r.score=1234560;r.salvage.parts=13;r.salvage.paint=12;});
 for(const [width,height] of [[360,740],[390,844],[640,360],[844,390],[1100,800],[1180,820],[1280,900]]){
  await page.setViewportSize({width,height});
  await page.evaluate(()=>{const r=window.SebKeysView.run.state;r.combo=5;r.lastHit=r.time;});
  await page.keyboard.press('t');await page.clock.runFor(60);
  await expect(page.locator('#keys-combo')).toBeVisible();await expect(page.locator('#keys-hold')).toBeVisible();
  expect({width,clashes:await topClashes(page)}).toEqual({width,clashes:[]});
 }
 // On a phone the three buttons sit over the points, the system's panel keeps the rest of the row, and the mission under
 // way keeps clear of the crosshair (the next test has it at every size).
 await page.setViewportSize({width:390,height:844});await page.keyboard.press('t');await page.clock.runFor(60);
 const phone=await page.evaluate(()=>{const box=s=>document.querySelector(s).getBoundingClientRect(),f=box('#keys-fight'),a=box('#keys-aim');
  return {buttons:box('.keys-actions').bottom<=box('.keys-tally').top,beside:box('.keys-here').right<=box('.keys-side').left,
   aim:f.bottom<=a.top||f.top>=a.bottom};});
 expect(phone).toEqual({buttons:true,beside:true,aim:true});
 expect(await smallTargets(page)).toEqual([]);
 expect(errors).toEqual([]);
});

// Where the mission line is, against the crosshair, the middle of the screen (as inTheMiddle has it) and the controls at
// the bottom, and whether it's gone low.
const placed=page=>page.evaluate(()=>{const box=s=>document.querySelector(s).getBoundingClientRect(),f=box('#keys-fight'),a=box('#keys-aim'),st=box('#keys');
 const hits=(p,q)=>p.left<q.right&&p.right>q.left&&p.top<q.bottom&&p.bottom>q.top;
 const middle={left:st.left+st.width*.3,right:st.left+st.width*.7,top:st.top+st.height*.3,bottom:st.top+st.height*.65};
 // The first-time hint isn't a control, but the line mustn't sit on it either.
 const controls=[...document.querySelectorAll('#keys-dock button,#keys-dock .keys-target,#keys-board,#keys-missions,#keys-drag')].map(n=>n.getBoundingClientRect()).filter(q=>q.width&&q.height);
 // How far it reaches into the middle, from above or below, in pixels.
 const reach=f.left<middle.right&&f.right>middle.left?Math.max(0,Math.min(f.bottom,middle.bottom)-Math.max(f.top,middle.top)):0;
 return {clear:f.bottom+4<=a.top||f.top>=a.bottom+4,middle:hits(f,middle),reach:Math.round(reach),controls:controls.some(q=>hits(f,q)),
  inside:f.left>=0&&f.right<=innerWidth&&f.top>=0&&f.bottom<=innerHeight,below:f.top>=a.bottom,low:document.getElementById('keys-hud').classList.contains('is-low'),
  under:document.getElementById('keys-hud').classList.contains('is-under-sights'),tall:Math.round(f.height)};});

test('the mission under way keeps clear of the crosshair and the middle: under the top row where there is room, low over the controls where there is not',async({page},info)=>{
 test.skip(info.project.name!=='mobile','The sizes are set here');
 allow(90000);
 const {errors}=await open(page);await begin(page);
 await goTo(page,3);await page.keyboard.press('1');await page.clock.runFor(300);
 await expect(page.locator('#keys-fight')).toBeVisible();
 // The top at its tallest, and a wave under way, whose line takes two lines on a phone held upright. The world's shield
 // is kept topped up while the screen is measured, so the bears can't take it and end the fight before its end below.
 await page.evaluate(()=>{const r=window.SebKeysView.run.state;r.score=1234560;r.salvage.parts=13;r.salvage.paint=12;
  window.__holding=setInterval(()=>{const f=window.SebKeysView.run.state.fight;if(f&&f.world&&f.shield>0)f.shield=5;},20);});
 const where=async()=>{const p=await placed(page);return {clear:p.clear,middle:p.middle,low:p.low};};
 // On a tall, narrow screen the line fits above the crosshair while it's one line; once the wave's longer line takes
 // two, it would cover the crosshair, so it goes low. 390 wide, so the first line stays one line with room to spare
 // where a browser draws its letters a little wider (GitHub's runner does, by about 3 per cent); at 360 it was a hair's
 // breadth from two.
 await page.setViewportSize({width:390,height:900});await page.keyboard.press('t');await page.clock.runFor(120);
 await expect(page.locator('#keys-fight')).toContainText('bears are coming');
 expect(await where()).toEqual({clear:true,middle:false,low:false});
 await page.clock.runFor(2500);
 await expect(page.locator('#keys-fight')).toContainText('wave 1 of 3');
 expect(await where()).toEqual({clear:true,middle:false,low:true});
 // A window narrower than any phone, phones held upright from the smallest to the tallest, and two on their side. On
 // most, its place under the top row would cover the crosshair or reach into the middle, so it's low. Either way, as the
 // ship sways, it keeps 4 pixels or more from the crosshair, out of the middle, off the controls and on the screen, and
 // low it takes four lines at most. Upright straight to landscape is in there too, as the next system's line moves from
 // the top right to the bottom. On the smallest phone, 320 by 568, there's less room over the controls than the three
 // lines take, so low it reaches a few pixels into the middle's lower edge, where its place under the top row would
 // reach some 50 into it. In the window 300 pixels wide, the room over the controls is narrower still, and it takes
 // three lines there rather than reach into the middle.
 const sizes={'300x640':true,'320x568':true,'360x740':true,'375x667':true,'412x915':false,'430x932':false,'390x844':true,'844x390':true,'640x360':true};
 for(const [size,low] of Object.entries(sizes)){
  const [width,height]=size.split('x').map(Number);
  await page.setViewportSize({width,height});await page.keyboard.press('t');await page.clock.runFor(120);
  for(let frame=0;frame<6;frame++){
   await page.clock.runFor(60);
   const seen=await placed(page);
   const smallest=size==='320x568';
   expect({size,frame,clear:seen.clear,middle:smallest?seen.reach<=12:seen.middle,controls:seen.controls,inside:seen.inside})
    .toEqual({size,frame,clear:true,middle:smallest,controls:false,inside:true});
   expect({size,low:seen.low}).toEqual({size,low});
   if(seen.low)expect({size,below:seen.below,stacked:seen.tall>90}).toEqual({size,below:true,stacked:false});
  }
  expect({size,clashes:await topClashes(page)}).toEqual({size,clashes:[]});
 }
 // Where the controls leave it no room low clear of the crosshair (a stand-in for them here fills the screen from just
 // under the crosshair down), it sits just under the crosshair instead, never over it; and low again once there's room.
 await page.setViewportSize({width:390,height:844});await page.clock.runFor(200);
 expect(await where()).toEqual({clear:true,middle:false,low:true});
 // The stand-in is fixed to the screen, so it doesn't change the controls' size as real ones do; a pixel's change in the
 // screen's has the line's places measured again instead.
 await page.evaluate(()=>{const b=document.createElement('button');b.id='keys-filler';b.type='button';b.tabIndex=-1;
  b.style.cssText='position:fixed;left:0;right:0;bottom:0;height:70vh;opacity:0;pointer-events:none';document.getElementById('keys-dock').append(b);});
 await page.setViewportSize({width:390,height:843});await page.clock.runFor(200);
 const squeezed=await placed(page);
 expect({clear:squeezed.clear,under:squeezed.under,low:squeezed.low,below:squeezed.below}).toEqual({clear:true,under:true,low:false,below:true});
 await page.evaluate(()=>document.getElementById('keys-filler').remove());
 await page.setViewportSize({width:390,height:844});await page.clock.runFor(200);
 expect(await where()).toEqual({clear:true,middle:false,low:true});
 // A control growing has the line's places measured again. Here, on a phone on its side, the next system's line takes
 // four lines, as a long coin's name can, and reaches down beside the line; the line moves clear of it, and stays low.
 // (Its words are written every frame, so a stand-in height is set.)
 await page.setViewportSize({width:844,height:390});await page.clock.runFor(300);
 expect(await where()).toEqual({clear:true,middle:false,low:true});
 await page.evaluate(()=>{document.getElementById('keys-target').style.minHeight='4lh';});await page.clock.runFor(300);
 const grown=await placed(page);
 expect({clear:grown.clear,middle:grown.middle,controls:grown.controls,low:grown.low}).toEqual({clear:true,middle:false,controls:false,low:true});
 await page.evaluate(()=>{document.getElementById('keys-target').style.minHeight='';});await page.clock.runFor(300);
 expect(await where()).toEqual({clear:true,middle:false,low:true});
 // More opened makes the top taller: where the line had room above the crosshair, it goes low, and back once More is
 // closed.
 await page.setViewportSize({width:412,height:915});await page.clock.runFor(300);
 expect(await where()).toEqual({clear:true,middle:false,low:false});
 await page.locator('#keys-more').click();await page.clock.runFor(300);
 await expect(page.locator('#keys-details')).toBeVisible();
 expect(await where()).toEqual({clear:true,middle:false,low:true});
 await page.locator('#keys-more').click();await page.clock.runFor(300);
 expect(await where()).toEqual({clear:true,middle:false,low:false});
 // From the cockpit the crosshair is in the middle of the screen, so the line goes back to its place under the top row;
 // from outside again, it goes low.
 await page.setViewportSize({width:390,height:844});await page.clock.runFor(300);
 expect(await where()).toEqual({clear:true,middle:false,low:true});
 await page.locator('#keys-view').click();await page.clock.runFor(600);
 await expect(page.locator('#keys-view')).toHaveText('Outside');
 expect(await where()).toEqual({clear:true,middle:false,low:false});
 await page.locator('#keys-view').click();await page.clock.runFor(1200);
 expect(await where()).toEqual({clear:true,middle:false,low:true});
 // A boost widens the view, which brings the crosshair down the screen: the line stays clear of it and of the middle,
 // frame by frame, and after.
 await page.keyboard.down('Shift');
 for(let frame=0;frame<30;frame++){await page.clock.runFor(32);const p=await placed(page);expect({frame,clear:p.clear,middle:p.middle}).toEqual({frame,clear:true,middle:false});}
 await page.keyboard.up('Shift');
 for(let frame=0;frame<30;frame++){await page.clock.runFor(32);const p=await placed(page);expect({frame,clear:p.clear,middle:p.middle}).toEqual({frame,clear:true,middle:false});}
 if(process.env.SIGHTS_SHOTS)for(const size of ['320x568','375x667','390x844','844x390']){const [width,height]=size.split('x').map(Number);
  await page.setViewportSize({width,height});await page.clock.runFor(200);await page.screenshot({path:info.outputPath('sights-'+size+'.png')});}
 // Once the fight is over, the missions on offer open at the side again. Moved, low or under the crosshair, the line
 // never goes over them; where that leaves it no room low, it stays in its place or sits just under the crosshair, and
 // never goes over the crosshair either. (In its place on the smallest phone it touches them, as it did before.)
 await page.evaluate(()=>{clearInterval(window.__holding);const f=window.SebKeysView.run.state.fight;if(!f||!f.world)return;const w=f.world;f.shield=1;
  f.bears.push({id:999,x:w.x,y:w.y,z:w.z,fx:w.x,fy:w.y,fz:w.z,vx:0,vy:0,vz:0,r:2,speed:0,axis:{x:0,y:1,z:0},wobble:0});});
 await page.clock.runFor(200);
 await expect(page.locator('#keys-board')).toBeVisible();
 for(const size of ['320x568','360x740','375x667','390x844','844x390']){
  const [width,height]=size.split('x').map(Number);
  await page.setViewportSize({width,height});await page.clock.runFor(240);
  const seen=await placed(page);
  // Low, it's never squeezed into a gap that would stack it a word or two at a time: four lines at most.
  const moved=seen.low||seen.under;
  expect({size,clear:seen.clear,controls:moved?seen.controls:false,inside:seen.inside,stacked:seen.low&&seen.tall>90})
   .toEqual({size,clear:true,controls:false,inside:true,stacked:false});
  if(process.env.SIGHTS_SHOTS)await page.screenshot({path:info.outputPath('sights-over-'+size+'.png')});
 }
 // The smallest phone with the system's details open as well leaves no room for it anywhere: the panel reaches a third
 // of the way down. It still never goes over the crosshair.
 await page.setViewportSize({width:320,height:568});await page.clock.runFor(240);
 await page.locator('#keys-more').click();await page.clock.runFor(300);
 expect((await placed(page)).clear).toBe(true);
 expect(errors).toEqual([]);
});

test('a mission line of one sentence wraps inside its pill, even on the smallest phones, and the top row stays on the screen',async({page},info)=>{
 test.skip(info.project.name!=='mobile','The sizes are set here');
 allow(60000);
 const {errors}=await open(page);await begin(page);
 await goTo(page,3);await page.keyboard.press('1');await page.clock.runFor(300);
 // A bear lands on the world with the last of its shield up, and the bears hold it for the rest of the run.
 await page.evaluate(()=>{const f=window.SebKeysView.run.state.fight,w=f.world;f.shield=1;
  f.bears.push({id:999,x:w.x,y:w.y,z:w.z,fx:w.x,fy:w.y,fz:w.z,vx:0,vy:0,vz:0,r:2,speed:0,axis:{x:0,y:1,z:0},wobble:0});});
 await page.clock.runFor(100);
 await expect(page.locator('#keys-fight')).toHaveText('The bears hold this world for the rest of this run.');
 expect((await view(page)).decided).toEqual({sunmere:'overrun'});
 for(const [width,height] of [[280,653],[320,568],[360,740],[390,844]]){
  await page.setViewportSize({width,height});await page.keyboard.press('t');await page.clock.runFor(60);
  // The sentence wraps inside its pill, and it doesn't widen the top row: Leave stays on the screen with the rest.
  const inside=await page.evaluate(()=>{const pill=document.getElementById('keys-fight').getBoundingClientRect(),text=document.querySelector('#keys-fight .keys-part').getBoundingClientRect();
   return text.left>=pill.left&&text.right<=pill.right;});
  expect({width,inside,clashes:await topClashes(page)}).toEqual({width,inside:true,clashes:[]});
 }
 expect(errors).toEqual([]);
});

test('on the smallest phones the system\'s name stays whole beside More',async({page},info)=>{
 test.skip(info.project.name!=='mobile','The sizes are set here');
 const {errors}=await open(page);await begin(page);
 await page.setViewportSize({width:340,height:700});await page.clock.runFor(60);
 // Each coin's name in the snapshot, where the system's name goes: one line each, with More beside it. And again with its
 // letters .02em further apart than the theme sets (-.03em, important), about 3 per cent wider, as some browsers draw
 // them (GitHub's runner does), so the name has room to spare rather than fitting by a pixel or two.
 const lines=await page.evaluate(names=>{const h=document.getElementById('keys-system'),was=h.textContent,out={};
  for(const wide of [false,true]){if(wide)h.style.setProperty('letter-spacing','-.01em','important');
   for(const n of names){h.textContent=n;out[n+(wide?' (wider)':'')]=Math.round(h.getBoundingClientRect().height/parseFloat(getComputedStyle(h).lineHeight));}}
  h.style.removeProperty('letter-spacing');h.textContent=was;return out;},snapshot().coins.map(c=>c.name));
 expect(Object.entries(lines).filter(([,n])=>n>1)).toEqual([]);
 expect(await smallTargets(page)).toEqual([]);
 expect(errors).toEqual([]);
});

test('the radar at the bottom left shows the lanes out and the chosen system, and opens the galaxy map, where the run waits and a tap on a star chooses it',async({page})=>{
 allow(90000);
 const {errors}=await open(page);await begin(page);await page.clock.runFor(100);
 const radar=await page.locator('#keys-map-open').boundingBox(),stage=await page.locator('#keys').boundingBox();
 expect(radar.x).toBeLessThan(stage.x+40);expect(radar.y+radar.height).toBeGreaterThan(stage.y+stage.height-60);
 await expect(page.locator('#keys-map-open')).toHaveAttribute('aria-label','The galaxy map');
 let now=await view(page);expect(now.radar).toMatchObject({systems:now.neighbours.length,target:false,bears:0});
 expect(now.neighbours.length).toBeGreaterThan(1);
 await page.keyboard.press('t');await page.clock.runFor(100);expect((await view(page)).radar.target).toBe(true);
 // A tap on the radar opens the map, and the run waits while it's open: keys don't fly the ship.
 await page.locator('#keys-map-open').click();
 await expect(page.locator('#keys-map')).toBeVisible();await expect(page.locator('#keys-map-close')).toBeFocused();
 await expect(page.locator('#keys-say')).toHaveText(/^The galaxy map\. (Tap|Click) a star a lane leads to, to choose it\.$/);
 now=await view(page);expect(now.mapOpen).toBe(true);
 const time=await page.evaluate(()=>window.SebKeysView.run.state.time),ship=now.ship;
 await page.keyboard.down('w');await page.clock.runFor(400);await page.keyboard.up('w');
 expect(await page.evaluate(()=>window.SebKeysView.run.state.time)).toBe(time);expect((await view(page)).ship).toEqual(ship);
 // A tap on another star a lane leads to chooses it, and the map's Jump names it.
 const other=now.neighbours.find(i=>i!==now.target),name=await page.evaluate(i=>window.SebKeysView.run.state.flight.galaxy.systems[i].coin.name,other);
 const spot=await page.evaluate(i=>window.SebKeysView.mapWhere(i),other);
 await page.mouse.click(spot.x,spot.y);
 expect((await view(page)).target).toBe(other);
 await expect(page.locator('#keys-map-jump')).toHaveText('Jump to '+name);await expect(page.locator('#keys-target')).toContainText('Next: '+name);
 // Tab stays inside it: Close and the map's Jump.
 await page.keyboard.press('Tab');await expect(page.locator('#keys-map-close')).toBeFocused();
 await page.keyboard.press('Tab');await expect(page.locator('#keys-map-jump')).toBeFocused();
 await page.keyboard.press('Tab');await expect(page.locator('#keys-map-close')).toBeFocused();
 await page.keyboard.press('Shift+Tab');await expect(page.locator('#keys-map-jump')).toBeFocused();
 // Escape closes it, and M opens it again.
 await page.keyboard.press('Escape');await expect(page.locator('#keys-map')).toBeHidden();expect((await view(page)).mapOpen).toBe(false);
 await page.keyboard.press('m');await expect(page.locator('#keys-map')).toBeVisible();
 // Its Jump goes, and closes it. Mid-jump, the radar shows only where the ship is going.
 await page.locator('#keys-map-jump').click();await expect(page.locator('#keys-map')).toBeHidden();
 now=await view(page);expect(now.jumping).toBe(true);
 await page.clock.runFor(100);expect((await view(page)).radar).toMatchObject({systems:1,target:true});
 await page.clock.runFor(3000);now=await view(page);expect(now.system.index).toBe(other);expect(now.jumping).toBe(false);
 // With the map open, a drag on the galaxy behind it doesn't steer.
 await page.keyboard.press('m');const yaw=(await view(page)).ship.yaw;
 await page.evaluate(()=>{const c=document.getElementById('keys-canvas'),ev=(type,x)=>c.dispatchEvent(new PointerEvent(type,{pointerId:9,pointerType:'touch',isPrimary:true,clientX:x,clientY:200,bubbles:true}));
  ev('pointerdown',100);for(let i=1;i<=5;i++)ev('pointermove',100+i*30);ev('pointerup',250);});
 await page.keyboard.press('m');await page.clock.runFor(100);expect((await view(page)).ship.yaw).toBeCloseTo(yaw,6);
 expect(errors).toEqual([]);
});

test('a crosshair shows where the nose points, and turns green with a bracket round the bear a shot would lock on to',async({page})=>{
 allow(60000);
 const {errors}=await open(page);await begin(page);await page.clock.runFor(100);
 let now=await view(page);expect(now.sights).toEqual({shown:true,aim:true,locked:null,seam:null,target:null,cache:null});
 await expect(page.locator('#keys-aim')).toBeVisible();await expect(page.locator('#keys-lock')).toBeHidden();
 await goTo(page,3);await page.keyboard.press('1');await bearAhead(page,30);await page.clock.runFor(100);
 now=await view(page);expect(now.sights.locked).toBe(999);expect(now.radar.bears).toBe(1);
 await expect(page.locator('#keys-lock')).toBeVisible();await expect(page.locator('#keys-aim')).toHaveClass(/is-locked/);
 // The bracket is round the bear, and bigger than it looks.
 const bracket=await page.locator('#keys-lock').boundingBox(),box=await page.locator('#keys-canvas').boundingBox();
 const at=await page.evaluate(()=>window.SebKeysView.onScreen(window.SebKeysView.run.state.fight.bears.find(b=>b.id===999)));
 expect(Math.abs(bracket.x+bracket.width/2-(box.x+at.x))).toBeLessThan(3);expect(Math.abs(bracket.y+bracket.height/2-(box.y+at.y))).toBeLessThan(3);
 expect(bracket.width).toBeGreaterThanOrEqual(32);expect(Math.abs(bracket.width-bracket.height)).toBeLessThan(.5);
 // Space turns it into a bull, and nothing is locked on to after.
 await page.keyboard.down(' ');await page.clock.runFor(300);await page.keyboard.up(' ');
 now=await view(page);expect(now.turned).toBe(1);expect(now.sights.locked).toBeNull();
 await expect(page.locator('#keys-lock')).toBeHidden();await expect(page.locator('#keys-aim')).not.toHaveClass(/is-locked/);
 // A bear behind the ship isn't locked on to, and mid-jump the sights go.
 await bearAhead(page,-30);await page.clock.runFor(100);expect((await view(page)).sights.locked).toBeNull();
 await page.keyboard.press('t');await page.keyboard.press('j');await page.clock.runFor(100);
 expect((await view(page)).sights.shown).toBe(false);await expect(page.locator('#keys-sights')).toBeHidden();
 expect(errors).toEqual([]);
});

test('V changes the view to the cockpit and back: from inside, the camera looks down the nose, a hit rims the screen, and the view is remembered',async({page})=>{
 allow(90000);
 const {errors}=await open(page);await begin(page);await page.clock.runFor(100);
 let now=await view(page);expect(now.view).toBe('chase');expect(now.scene).toMatchObject({view:'chase',ship:true,cockpit:null});
 const button=page.locator('#keys-view');
 await expect(button).toHaveText('Cockpit');await expect(button).toHaveAttribute('aria-label','View from the cockpit');
 // From outside the crosshair sits above the middle of the screen, ahead of the ship; from the cockpit, in the middle,
 // a few pixels low because the pilot sits a little above the line the lasers fly along.
 const aim=async()=>{const a=await page.locator('#keys-aim').boundingBox(),c=await page.locator('#keys-canvas').boundingBox();
  return {dx:a.x+a.width/2-(c.x+c.width/2),dy:a.y+a.height/2-(c.y+c.height/2)};};
 expect((await aim()).dy).toBeLessThan(-20);
 await page.keyboard.press('v');await page.clock.runFor(200);
 now=await view(page);expect(now.view).toBe('cockpit');expect(now.scene).toMatchObject({view:'cockpit',ship:false});expect(now.scene.cockpit.parts).toBeGreaterThan(4);
 await expect(button).toHaveText('Outside');await expect(button).toHaveAttribute('aria-label','View from outside the ship');
 const inside=await aim();expect(Math.abs(inside.dx)).toBeLessThan(3);expect(inside.dy).toBeGreaterThan(0);expect(inside.dy).toBeLessThan(10);
 expect(await page.evaluate(()=>localStorage.getItem('seb-keys-view'))).toBe('cockpit');
 // A hit on the ship rims the screen with light, rather than drawing the ship's shield round the camera.
 await goTo(page,3);await page.keyboard.press('1');
 await page.evaluate(()=>{window.SebKeysView.run.state.safe=1.5;});await page.clock.runFor(100);
 expect(Number(await page.locator('#keys-glass').evaluate(n=>n.style.opacity))).toBeGreaterThan(0);
 expect((await view(page)).scene.shipShield).toBe(false);
 // The laser still locks on to a bear ahead, and the bracket closes round it in the middle of the screen.
 await bearAhead(page,30);await page.clock.runFor(100);expect((await view(page)).sights.locked).toBe(999);
 // Another visit on this device starts in the cockpit; the button goes back outside.
 const again=await page.context().newPage(),second=await open(again);await begin(again);await again.clock.runFor(100);
 expect((await view(again))).toMatchObject({view:'cockpit',scene:{view:'cockpit',ship:false}});
 await again.locator('#keys-view').click();await again.clock.runFor(100);
 expect((await view(again))).toMatchObject({view:'chase',scene:{view:'chase',ship:true,cockpit:null}});
 expect(await again.evaluate(()=>localStorage.getItem('seb-keys-view'))).toBe('chase');
 expect(errors).toEqual([]);expect(second.errors).toEqual([]);
});

// Which share of a grid over the screen the cockpit's solid parts cover, row by row from the top.
const cockpitMask=async page=>(await view(page)).scene.cockpit.mask;
// Into the cockpit, or out of it: the device remembers the view, so a second page may already be there.
const viewFrom=async(page,want)=>{if((await view(page)).view!==want){await page.keyboard.press('v');await page.clock.runFor(100);}};
const covered=(mask,x0,x1,y0,y1)=>{let n=0,all=0;const rows=mask.length,cols=mask[0].length;
 for(let j=Math.floor(y0*rows);j<Math.ceil(y1*rows);j++)for(let i=Math.floor(x0*cols);i<Math.ceil(x1*cols);i++){all++;n+=mask[j][i]==='1'?1:0;}return n/all;};

test('the cockpit is built in 3D and laid out for the screen: its frame and dash ring the edges at any size and never reach the middle',async({page},info)=>{
 test.skip(info.project.name!=='mobile','The sizes are set here');
 allow(120000);
 // With motion on, so the view widens under boost.
 await page.emulateMedia({reducedMotion:'no-preference'});
 const {errors}=await open(page);await begin(page);await page.keyboard.press('v');await page.clock.runFor(100);
 for(const [width,height] of [[390,844],[320,568],[844,390],[768,1024],[1280,900],[1920,1080]]){
  await page.setViewportSize({width,height});await page.clock.runFor(100);
  const mask=await cockpitMask(page),size=width+' by '+height;
  // Nothing solid in the middle, where the flying is.
  expect(covered(mask,.3,.7,.3,.65),size).toBe(0);
  // The canopy's beams run up both sides and arch across the top, and the dash fills the bottom.
  expect(covered(mask,0,.025,.2,.6),size).toBeGreaterThan(.9);expect(covered(mask,.975,1,.2,.6),size).toBeGreaterThan(.9);
  expect(covered(mask,.4,.6,0,.025),size).toBeGreaterThan(.9);expect(covered(mask,0,1,.85,1),size).toBe(1);
  // The dash's top is lowest in the middle, three quarters of the way down, and rises to the sides.
  const col=mask.map(row=>row[Math.floor(row.length/2)]),top=col.findIndex((c,j)=>j>mask.length*.2&&c==='1')/mask.length;
  expect(top,size).toBeGreaterThan(.68);expect(top,size).toBeLessThan(.8);
  expect(covered(mask,0,.05,.66,.7),size).toBeGreaterThan(.5);
  // The star's shadows are fitted round the cockpit itself, in its own place by the pilot, however often the screen
  // changes after the cockpit has been drawn, as when a phone turns on its side.
  const fit=(await view(page)).scene.cockpit;
  expect(Math.hypot(fit.shadowAt.x,fit.shadowAt.y,fit.shadowAt.z),size).toBeLessThan(2);expect(fit.reach,size).toBeLessThan(4);
  // Under boost the view widens, and the cockpit is stretched to hold its place.
  await page.keyboard.down('Shift');await page.clock.runFor(400);const wider=await view(page);await page.keyboard.up('Shift');
  expect(wider.scene.fov,size).toBeGreaterThan(68);
  const moved=wider.scene.cockpit.mask.reduce((n,row,j)=>n+[...row].filter((c,i)=>c!==mask[j][i]).length,0);
  expect(moved,size).toBeLessThanOrEqual(mask.length*2);
  await page.clock.runFor(600);
  // A screen that's wide enough has an instrument either side of the main one.
  expect((await view(page)).scene.cockpit.screens,size).toEqual(width>=900||width/height>1.6?['main','attitude','mission']:['main']);
 }
 expect(errors).toEqual([]);
});

// The cockpit's light (static/keys/cockpit.js): polished bezels on both looks; on the rich look, soft contact shade
// where parts meet, the instruments' glow mirrored in the foot of the glass, and the star's light bounced back off the
// glare shield, strongest with the star ahead. The plain look keeps its few draw calls: one more, for the bezels.
test('the cockpit is grounded and lit: polished bezels, contact shade and a bounce from the star on the rich look, and the plain look stays cheap',async({page})=>{
 allow(300000);
 const said=[];page.on('console',m=>{if(m.type()==='error'||/THREE\./.test(m.text()))said.push(m.text());});
 const {errors}=await open(page,()=>snapshot(),'?quality=high');await begin(page);
 await page.keyboard.press('v');await page.clock.runFor(200);
 let now=(await view(page)).scene;
 expect(now.view).toBe('cockpit');
 expect(now.cockpit).toMatchObject({glass:true,shade:1,bezel:.2});
 // The system's star is ahead at the start, so its light comes back off the glare shield.
 expect(now.cockpit.light.z).toBeLessThan(0);expect(now.cockpit.bounce).toBeGreaterThan(.1);
 expect(now.calls).toBeLessThan(200);
 expect(errors).toEqual([]);expect(said).toEqual([]);
 // The plain look: no shade and no glass, the bezels a touch less polished, and only the bezels' one call more than the
 // cockpit had before.
 const plain=await page.context().newPage();const p=await open(plain);await begin(plain);
 await viewFrom(plain,'cockpit');await plain.clock.runFor(200);
 now=(await view(plain)).scene;
 expect(now.cockpit).toMatchObject({glass:false,shade:0,bezel:.3});expect(now.cockpit.parts).toBe(7);
 expect(p.errors).toEqual([]);
});

test('the cockpit\'s screens read the run, the star\'s light comes from the star, and only with motion on does a shot flash',async({page})=>{
 allow(120000);
 const {errors}=await open(page);await begin(page);await page.keyboard.press('v');await page.clock.runFor(200);
 const cockpit=async()=>(await view(page)).scene.cockpit;
 expect((await cockpit()).reads).toEqual({speed:0,boost:false,shields:3,points:0,combo:1,jump:null,mission:'',pitch:0,bank:0});
 // Under thrust the speed rises, and it reads what the flight says, as of its last tenth of a second; under boost it
 // says so.
 await page.keyboard.down('w');await page.clock.runFor(600);
 let now=await view(page);expect(now.scene.cockpit.reads.speed).toBeGreaterThan(5);expect(Math.abs(now.scene.cockpit.reads.speed-now.ship.speed)).toBeLessThanOrEqual(8);
 await page.keyboard.down('Shift');await page.clock.runFor(300);expect((await cockpit()).reads.boost).toBe(true);
 await page.keyboard.up('Shift');await page.keyboard.up('w');
 // The shields, the points and the combo are the run's own.
 await page.evaluate(()=>{const r=window.SebKeysView.run.state;r.shields=2;r.score=12400;r.combo=3;r.lastHit=r.time;});await page.clock.runFor(200);
 expect((await cockpit()).reads).toMatchObject({shields:2,points:12400,combo:3});
 // A defence shows its wave and how many bears are left; a jump shows how far through it is.
 await goTo(page,3);await page.keyboard.press('1');await page.clock.runFor(200);
 expect((await cockpit()).reads.mission).toMatch(/^Wave 1 of 3 · \d+ bears?$/);
 // Facing the star, its light comes from straight ahead; facing away, from straight behind; and climbing, the
 // attitude screen shows the climb.
 const face=away=>page.evaluate(away=>{const r=window.SebKeysView.run.state.flight,s=r.ship,c=r.galaxy.systems[r.system];
  const dx=c.x-s.x,dy=c.y-s.y,dz=c.z-s.z,d=Math.hypot(dx,dy,dz);s.yaw=Math.atan2(dx,-dz)+(away?Math.PI:0);s.pitch=(away?-1:1)*Math.asin(dy/d);s.vx=s.vy=s.vz=s.speed=0;},away);
 await face(false);await page.clock.runFor(200);now=await cockpit();expect(now.light.z).toBeLessThan(-.97);
 await face(true);await page.clock.runFor(200);now=await cockpit();expect(now.light.z).toBeGreaterThan(.97);
 // With reduced motion, firing doesn't flash the cockpit.
 await page.keyboard.down(' ');await page.clock.runFor(120);
 expect((await view(page)).lasers).toBeGreaterThan(0);expect((await cockpit()).flash).toBe(0);await page.keyboard.up(' ');
 // With motion on, each shot lights the dash green for a moment.
 const lively=await page.context().newPage();await lively.emulateMedia({reducedMotion:'no-preference'});
 const second=await open(lively);await begin(lively);await viewFrom(lively,'cockpit');
 await lively.keyboard.down(' ');let brightest=0;
 for(let i=0;i<12;i++){await lively.clock.runFor(17);brightest=Math.max(brightest,(await view(lively)).scene.cockpit.flash);}
 expect(brightest).toBeGreaterThan(.5);await lively.keyboard.up(' ');
 await lively.clock.runFor(900);expect((await view(lively)).scene.cockpit.flash).toBeLessThan(.01);
 expect(errors).toEqual([]);expect(second.errors).toEqual([]);
});

test('the rich look gives the cockpit the star\'s shadows, the glass, the metal\'s detail and reflections; the plain look keeps it cheap',async({page})=>{
 // It opens the game three times, twice with the rich look, which takes two to three minutes in the software renderer.
 allow(300000);
 const plain=await open(page);await begin(page);await page.keyboard.press('v');await page.clock.runFor(100);
 let now=(await view(page)).scene;
 expect(now.cockpit).toMatchObject({shadow:0,glass:false,detail:false});const plainCalls=now.calls;
 // Asked for the rich look, and on a phone, it draws them: a shader that fails to compile is only reported on the
 // console, so the console is listened to as well.
 for(const [quality,shadow] of [['high',1024],['phone',512]]){
  const rich=await page.context().newPage(),said=[];rich.on('console',m=>{if(m.type()==='error'||/THREE\./.test(m.text()))said.push(m.text());});
  const {errors}=await open(rich,()=>snapshot(),'?quality='+quality);await begin(rich);
  await viewFrom(rich,'chase');const outside=(await view(rich)).scene.calls;await viewFrom(rich,'cockpit');await rich.clock.runFor(50);
  now=(await view(rich)).scene;
  expect(now.cockpit,quality).toMatchObject({shadow,glass:true,detail:true});
  // The whole cockpit, with its shadows, costs fewer than 20 draw calls more than the view from outside.
  expect(now.calls-outside,quality).toBeLessThan(20);expect(now.calls,quality).toBeLessThan(200);
  await rich.keyboard.press('1');await rich.keyboard.down(' ');await rich.clock.runFor(150);await rich.keyboard.up(' ');
  expect(errors,quality).toEqual([]);expect(said,quality).toEqual([]);await rich.close();
 }
 expect(plainCalls).toBeLessThan(60);
 expect(plain.errors).toEqual([]);
});

test('with motion on the Taurus floats, banks into turns and leans the cockpit a little, while the flight keeps exactly to its path; with reduced motion it sits on its path',async({page})=>{
 allow(150000);
 const steady=await page.context().newPage();await page.emulateMedia({reducedMotion:'no-preference'});
 const moving=await open(page,()=>snapshot(),'?run=sway'),held=await open(steady,()=>snapshot(),'?run=sway');
 await begin(page);await begin(steady);
 // Every step the run takes on the page with motion on is noted, to fly again by the rules alone below.
 await page.evaluate(()=>{const run=window.SebKeysView.run,step=run.step;window.__steps=[];
  run.step=(dt,input)=>{window.__steps.push([dt,{...input}]);return step(dt,input);};});
 const both=async f=>{await f(page);await f(steady);},sway=async p=>(await view(p)).scene.sway;
 // At rest the ship's body floats about its place, a little; with reduced motion it sits exactly there, its engines
 // steady.
 const first=await sway(page);await page.clock.runFor(700);const later=await sway(page);
 expect(Math.hypot(later.x-first.x,later.y-first.y,later.roll-first.roll)).toBeGreaterThan(.01);
 for(const at of [first,later]){expect(Math.abs(at.y)).toBeLessThan(.21);expect(Math.abs(at.roll)).toBeLessThan(.07);}
 expect(await sway(steady)).toEqual({x:0,y:0,z:0,roll:0,pitch:0,yaw:0,glow:.85,flame:1});
 // Turning right under thrust banks it right, and the engines burn brighter.
 await both(p=>p.keyboard.down('ArrowRight'));await both(p=>p.keyboard.down('w'));await page.clock.runFor(700);
 const turning=await sway(page);expect(turning.roll).toBeLessThan(-.25);expect(turning.glow).toBeGreaterThan(.9);
 expect(await sway(steady)).toEqual({x:0,y:0,z:0,roll:0,pitch:0,yaw:0,glow:1.15,flame:1});
 await both(p=>p.keyboard.up('ArrowRight'));await both(p=>p.keyboard.up('w'));await page.clock.runFor(500);
 // The ship flies exactly as the rules fly it from the same steps with nothing drawn: the sway only moves what's drawn.
 // (The steps before the noting began were at rest, so they're left out.)
 const same=await page.evaluate(()=>{
  const run=window.SebKeysView.run,again=window.SebKeysFight.createRun({galaxy:run.state.flight.galaxy,seed:run.state.seed});
  for(const [dt,input] of window.__steps)again.step(dt,input);
  const flown=f=>JSON.stringify({ship:f.ship,system:f.system,target:f.target,visited:f.visited,jump:f.jump});
  return {steps:window.__steps.length,speed:run.state.flight.ship.speed,drawn:flown(run.state.flight),ruled:flown(again.state.flight)};});
 expect(same.steps).toBeGreaterThan(100);expect(same.speed).toBeGreaterThan(5);expect(same.drawn).toBe(same.ruled);
 // From the cockpit the view leans into a left turn, less than the ship banks outside, and the crosshair stays in the
 // middle; with reduced motion it doesn't lean at all.
 await both(p=>p.keyboard.press('v'));await page.clock.runFor(200);
 await both(p=>p.keyboard.down('ArrowLeft'));await page.clock.runFor(600);
 const tilt=(await view(page)).scene.tilt;expect(tilt).toBeGreaterThan(.08);expect(tilt).toBeLessThan(.25);
 expect((await view(steady)).scene.tilt).toBe(0);
 const a=await page.locator('#keys-aim').boundingBox(),c=await page.locator('#keys-canvas').boundingBox();
 expect(Math.abs(a.x+a.width/2-(c.x+c.width/2))).toBeLessThan(3);expect(a.y+a.height/2-(c.y+c.height/2)).toBeGreaterThan(0);
 expect(a.y+a.height/2-(c.y+c.height/2)).toBeLessThan(10);
 await both(p=>p.keyboard.up('ArrowLeft'));
 // Paused, the ship holds exactly as it was.
 await page.keyboard.press('v');await page.clock.runFor(200);await page.keyboard.press('p');await page.clock.runFor(100);
 const paused=await sway(page);await page.clock.runFor(600);expect(await sway(page)).toEqual(paused);
 expect(moving.errors).toEqual([]);expect(held.errors).toEqual([]);
});

// Count the audio contexts the page makes, so a test can tell sound began only when it should.
const countAudio=page=>page.addInitScript(()=>{
 const Base=window.AudioContext;window.__audio=0;
 if(Base)window.AudioContext=class extends Base{constructor(...a){super(...a);window.__audio++;}};
});
// The sounds a run has played that aren't among those expected to have played.
const unheard=(sound,names)=>names.filter(n=>!(sound.played[n]>0));

test('sound starts only with the first tap, plays what happens, and follows a switch the device remembers',async({page})=>{
 allow(90000);
 await countAudio(page);
 const {errors,asked}=await open(page);
 const sw=page.locator('#keys-sound');
 await expect(sw).toHaveText('Sound on');await expect(sw).toHaveAttribute('aria-pressed','true');
 // Its name stays "Sound" whether it's on or off: pressed or not says which.
 await expect(sw).toHaveAccessibleName('Sound');
 // Nothing is made before the first tap: Start is it.
 expect(await page.evaluate(()=>window.__audio)).toBe(0);
 await begin(page);
 expect(await page.evaluate(()=>window.__audio)).toBe(1);
 let now=await view(page);expect(now.sound).toMatchObject({on:true,started:true});expect(now.sound.played.arrive).toBe(1);
 // J with no system chosen can't jump, and a low buzz says so.
 expect(now.target).toBeNull();await page.keyboard.press('j');expect((await view(page)).sound.played.refused).toBe(1);
 // The engine hums louder as the ship gathers speed.
 const idle=now.sound.engine;expect(idle).toBeGreaterThan(0);
 await page.keyboard.down('w');await page.clock.runFor(1500);
 expect((await view(page)).sound.engine).toBeGreaterThan(idle);await page.keyboard.up('w');
 // Choosing, jumping, arriving, taking a mission, a wave, a shot and a bull each have their sound.
 await goTo(page,3);await page.keyboard.press('1');await page.clock.runFor(3500);
 await bearAhead(page,30);await page.clock.runFor(100);
 await page.keyboard.down(' ');await page.clock.runFor(300);await page.keyboard.up(' ');
 now=await view(page);expect(now.turned).toBeGreaterThan(0);
 expect(unheard(now.sound,['target','jump','arrive','mission','wave','fire','bull'])).toEqual([]);
 // Paused, the engine goes quiet; the pause card's switch turns sound off, and both switches say so.
 await page.locator('#keys-pause').click();await page.clock.runFor(100);
 expect((await view(page)).sound.engine).toBe(0);
 const pausedSwitch=page.locator('#keys-sound-paused');await expect(pausedSwitch).toHaveText('Sound on');
 await pausedSwitch.click();
 await expect(pausedSwitch).toHaveText('Sound off');await expect(pausedSwitch).toHaveAttribute('aria-pressed','false');
 await expect(pausedSwitch).toHaveAccessibleName('Sound');
 await expect(sw).toHaveAttribute('aria-pressed','false');
 expect(await page.evaluate(()=>localStorage.getItem('seb-keys-sound'))).toBe('off');
 // Off, nothing plays: a shot is silent, and so is the engine.
 const shots=(await view(page)).sound.played.fire;
 await page.locator('#keys-resume').click();await bearAhead(page,30);
 await page.keyboard.down(' ');await page.clock.runFor(300);await page.keyboard.up(' ');
 now=await view(page);expect(now.sound.played.fire).toBe(shots);expect(now.sound.engine).toBe(0);expect(now.sound.on).toBe(false);
 // The device remembers: a new visit starts with sound off, and makes no audio at all.
 const again=await page.context().newPage();await countAudio(again);
 const second=await open(again);
 await expect(again.locator('#keys-sound')).toHaveText('Sound off');await expect(again.locator('#keys-sound')).toHaveAttribute('aria-pressed','false');
 await begin(again);expect(await again.evaluate(()=>window.__audio)).toBe(0);
 expect((await view(again)).sound).toMatchObject({on:false,started:true,context:null});
 // Turned on again, sound starts at once, as the switch is a tap.
 await again.keyboard.press('p');await again.locator('#keys-sound-paused').click();
 expect(await again.evaluate(()=>window.__audio)).toBe(1);expect((await view(again)).sound.on).toBe(true);
 expect(errors).toEqual([]);expect(second.errors).toEqual([]);
 expect(asked).toEqual([]);
});

// Slow time (static/keys/page.js): a shatter, a boss down or a raid win slows the run for a moment while it is moving
// and no battle is open; the slow value fades back to zero.
test('slow time after a shatter',async({page})=>{
 allow(300000);await page.emulateMedia({reducedMotion:'no-preference'});
 const {errors}=await open(page,()=>snapshot(),'?quality=phone');await begin(page);
 // Fly to Brindle, the quietened system, and take its shoal. First contact is needed so a shard struck while ringing
 // shatters instead of just ringing.
 await goTo(page,6);await page.keyboard.press('1');await page.clock.runFor(100);
 let now=await view(page);expect(now.fight.kind).toBe('shoal');expect(now.slow).toBe(0);
 // Learn the note by fiat, then strike one shard of note 0 dead ahead: it rings.
 await page.evaluate(()=>{const r=window.SebKeysView.run.state;r.note=true;});
 const strike=note=>page.evaluate(note=>{const r=window.SebKeysView.run.state,f=r.fight,s=r.flight.ship,d=window.SebKeysRules.forward(s.yaw,s.pitch);
  Object.assign(s,{vx:0,vy:0,vz:0,speed:0});
  for(const b of f.bears){const on=b.note===note&&!f.bears.some(o=>b.note===note&&o.id<b.id),k=on?35:900+b.id*20;
   Object.assign(b,{x:s.x+d.x*k,y:s.y+d.y*k+(on?0:400),z:s.z+d.z*k,vx:0,vy:0,vz:0,speed:0,t0:r.time});b.fx=b.x;b.fy=b.y;b.fz=b.z;}},note);
 await strike(0);await page.keyboard.down('Space');await page.clock.runFor(100);await page.keyboard.up('Space');
 now=await until(page,s=>s.fight&&s.fight.ringing===1);expect(now.slow).toBe(0);
 // Strike it again while it rings: it shatters, and time slows.
 await strike(0);await page.keyboard.down('Space');await page.clock.runFor(100);await page.keyboard.up('Space');
 // The second laser leaves under the first one's cooldown and has the shard's flight to fly, so the shatter lands
 // when it lands: wait for the slow rather than for a fixed moment.
 now=await until(page,s=>s.slow>0);expect(now.slow).toBeGreaterThan(0);
 // The slow fades back to zero on its own.
 await page.clock.runFor(400);now=await view(page);expect(now.slow).toBe(0);
 expect(errors).toEqual([]);
});

// The adaptive soundtrack (static/keys/sound.js, page.js): the mood follows what the run is doing, and pausing or
// switching sound off never forgets it.
test('the soundtrack follows the run from calm to combat to hush, and remembers its mood through a pause',async({page})=>{
 allow(300000);
 const {errors}=await open(page,()=>snapshot(),'?quality=phone');
 await begin(page);
 let now=await view(page);expect(now.sound).toMatchObject({on:true,started:true,mood:'calm'});
 // A storm world's defence is combat.
 await goTo(page,3);await page.keyboard.press('1');await page.clock.runFor(100);now=await view(page);
 expect(now.fight.kind).toBe('defend');expect(now.sound.mood).toBe('combat');
 // Jumping away lets the fight go; the quietened system's shoal is the Hush's own mood.
 await goTo(page,6);now=await view(page);expect(now.fight).toBe(null);expect(now.sound.mood).toBe('calm');
 await page.keyboard.press('1');await page.clock.runFor(100);now=await view(page);
 expect(now.fight).toMatchObject({kind:'shoal'});expect(now.sound.mood).toBe('hush');
 await page.locator('#keys-pause').click();await page.clock.runFor(100);
 expect((await view(page)).sound.mood).toBe('hush');
 await page.locator('#keys-sound-paused').click();expect((await view(page)).sound).toMatchObject({on:false,mood:'hush'});
 await page.locator('#keys-sound-paused').click();await page.clock.runFor(100);
 expect((await view(page)).sound).toMatchObject({on:true,started:true,mood:'hush'});
 expect(errors).toEqual([]);
});

// The hangar (static/keys/hangar_page.js, hangar.js, shipwright.js): design a ship, fly it, keep it on the device.
const hangarView=page=>page.evaluate(()=>window.SebKeysView.hangar());
test('the hangar designs a ship slot by slot, flies it, saves it on this device and keeps it after a reload',async({page})=>{
 allow(120000);
 const {errors}=await open(page);
 // From the first card, before a run: the Taurus, with nothing banked.
 await page.locator('#keys-intro [data-open-hangar]').click();
 const box=page.locator('#keys-hangar');await expect(box).toBeVisible();await expect(page.locator('#keys-hangar-close')).toBeFocused();
 let h=await hangarView(page);expect(h).toMatchObject({open:true,tab:'hull',parts:0,paint:0,designs:0,preview:true,locked:[]});
 expect(h.draft).toBe(h.flying);await expect(page.locator('#keys-hangar-bank')).toHaveText('In the hangar: 0 parts · 0 paint pots');
 await expect(page.locator('#keys-hangar-flying')).toHaveText("You're flying this ship.");await expect(page.locator('#keys-hangar-fly')).toBeDisabled();
 // The tabs go with the arrow keys, and each holds its slot's shapes and sliders.
 await page.locator('#keys-hangar-tab-hull').focus();await page.keyboard.press('ArrowRight');
 await expect(page.locator('#keys-hangar-tab-wings')).toBeFocused();await expect(page.locator('#keys-hangar-tab-wings')).toHaveAttribute('aria-selected','true');
 // A free shape, a slider and a colour: the design changes, and it can be flown.
 await page.locator('.keys-choice',{hasText:'Delta'}).click();
 await expect(page.locator('.keys-choice',{hasText:'Delta'})).toHaveAttribute('aria-pressed','true');
 const span=page.locator('.keys-slider',{hasText:'Span'}).locator('input');await span.fill('255');
 await page.locator('#keys-hangar-tab-engines').click();await page.locator('.keys-slider',{hasText:'How many'}).locator('input').fill('4');
 await page.locator('#keys-hangar-tab-paint').click();await page.locator('.keys-colour',{hasText:'Hull'}).locator('input').fill('#7a2030');
 await page.locator('#keys-hangar-name').fill('Red Comet');
 h=await hangarView(page);expect(h.draft).not.toBe(h.flying);await expect(page.locator('#keys-hangar-fly')).toBeEnabled();
 await page.locator('#keys-hangar-fly').click();
 h=await hangarView(page);expect(h.flying).toBe(h.draft);await expect(page.locator('#keys-hangar-say')).toHaveText("You're flying Red Comet.");
 // The game's ship is that design, with its four engines.
 let now=await view(page);expect(now.scene.design).toBe(h.flying);expect(now.scene.engines).toBe(4);
 // Saved on this device, and shared as a code.
 await page.locator('#keys-hangar-save').click();await page.locator('.keys-hangar-more summary').click();
 await expect(page.locator('#keys-hangar-designs li')).toHaveCount(1);await expect(page.locator('#keys-hangar-designs li span')).toHaveText('Red Comet');
 await expect(page.locator('#keys-hangar-code')).toHaveValue(h.flying);
 // Done gives the first card back, with focus on the button that opened it.
 await page.locator('#keys-hangar-close').click();await expect(box).toBeHidden();await expect(page.locator('#keys-intro [data-open-hangar]')).toBeFocused();
 // After a reload, the hangar flies the same ship and keeps the saved design.
 await page.reload();await page.waitForFunction(()=>window.SebKeysView);
 now=await view(page);expect(now.scene.design).toBe(h.flying);
 const after=await hangarView(page);expect(after).toMatchObject({flying:h.flying,designs:1});
 expect(errors).toEqual([]);
});

test('a locked shape can be looked at but not flown; the parts a run brings home are banked and unlock it',async({page})=>{
 allow(120000);
 const {errors}=await open(page);await begin(page);
 // A look at the ring before it's unlocked: shown, but it can't be flown yet, and the unlock needs more than the hangar has.
 await page.keyboard.press('p');await page.locator('#keys-paused [data-open-hangar]').click();
 await page.locator('#keys-hangar-tab-wings').click();await page.locator('.keys-choice',{hasText:'Ring'}).click();
 await expect(page.locator('.keys-choice',{hasText:'Ring'})).toContainText('Locked · 6 parts');
 await expect(page.locator('#keys-hangar-fly')).toBeDisabled();await expect(page.locator('#keys-hangar-flying')).toHaveText('Unlock the ring wing to fly it.');
 await page.locator('.keys-unlock').click();await expect(page.locator('#keys-hangar-say')).toHaveText('Not enough in the hangar yet: bring home more from a run.');
 await page.locator('#keys-hangar-close').click();
 // The run brings 9 parts home; opened again, the hangar has banked them, and once only.
 // Done gives the pause card back: the run still waits.
 await expect(page.locator('#keys-paused')).toBeVisible();await expect(page.locator('#keys-paused [data-open-hangar]')).toBeFocused();
 await page.evaluate(()=>{window.SebKeysView.run.state.salvage.parts=9;});
 await page.locator('#keys-paused [data-open-hangar]').click();
 await expect(page.locator('#keys-hangar-bank')).toHaveText('In the hangar: 9 parts · 0 paint pots');
 await page.locator('#keys-hangar-close').click();await page.locator('#keys-paused [data-open-hangar]').click();
 await expect(page.locator('#keys-hangar-bank')).toHaveText('In the hangar: 9 parts · 0 paint pots');
 // Unlocked for 6 parts, and flown.
 await page.locator('#keys-hangar-tab-wings').click();await page.locator('.keys-choice',{hasText:'Ring'}).click();
 await page.locator('.keys-unlock').click();await expect(page.locator('#keys-hangar-say')).toHaveText('Unlocked: the ring.');
 await expect(page.locator('#keys-hangar-bank')).toHaveText('In the hangar: 3 parts · 0 paint pots');
 await expect(page.locator('.keys-choice',{hasText:'Ring'})).not.toContainText('Locked');
 await page.locator('#keys-hangar-fly').click();const h=await hangarView(page);expect(h.unlocked).toEqual(['wings:ring']);
 expect((await view(page)).scene.design).toBe(h.flying);
 // The run waited while the hangar was open, and its keys were the hangar's: M didn't open the map.
 await page.keyboard.press('m');await expect(page.locator('#keys-map')).toBeHidden();
 expect((await view(page)).paused).toBe(true);
 expect(errors).toEqual([]);
});

test('a ship\'s code opens it in anyone\'s hangar; a code that isn\'t one says so; with reduced motion the preview holds still',async({page})=>{
 allow(60000);
 const {errors}=await open(page);
 const code=await page.evaluate(()=>{const H=window.SebKeysHangar;return H.encode({...H.TAURUS,name:'Gift',paint:{...H.TAURUS.paint,primary:'#335577',glow:'#ff66cc'}});});
 await page.locator('#keys-intro [data-open-hangar]').click();await page.locator('.keys-hangar-more summary').click();
 await page.locator('#keys-hangar-paste').fill('KEYS1-NOTASHIP');await page.locator('#keys-hangar-use').click();
 await expect(page.locator('#keys-hangar-say')).toHaveText("That isn't a ship's, a weapon's or a sidearm's code. A code starts KEYS1-, ARMS1-, ARMS2-, KIT1- or KIT2-.");
 await page.locator('#keys-hangar-paste').fill(code.toLowerCase());await page.locator('#keys-hangar-use').click();
 await expect(page.locator('#keys-hangar-say')).toHaveText('Opened Gift from its code.');await expect(page.locator('#keys-hangar-name')).toHaveValue('Gift');
 expect((await hangarView(page)).draft).toBe(code);
 // Surprise me makes a ship from what's unlocked, so it can always be flown.
 await page.locator('#keys-hangar-surprise').click();expect((await hangarView(page)).locked).toEqual([]);await expect(page.locator('#keys-hangar-fly')).toBeEnabled();
 // Reduced motion: the preview doesn't turn by itself.
 const yaw=(await hangarView(page)).turning;await page.clock.runFor(2000);expect((await hangarView(page)).turning).toBe(yaw);
 // Escape closes it.
 await page.keyboard.press('Escape');await expect(page.locator('#keys-hangar')).toBeHidden();
 expect(errors).toEqual([]);
});

test('an open hangar holds the run: what\'s behind it can\'t be used, and nothing resumes the run until it closes',async({page})=>{
 const {errors}=await open(page);await begin(page);
 await page.locator('#keys-pause').click();await page.locator('#keys-paused [data-open-hangar]').click();
 await expect(page.locator('#keys-hangar')).toBeVisible();
 expect(await page.evaluate(()=>document.getElementById('keys-hud').closest('[inert]')!==null)).toBe(true);
 // Even a click that reaches the HUD's Pause button, or a call to resume, leaves the run held.
 await page.evaluate(()=>{document.getElementById('keys-pause').click();window.SebKeysView.pause(false);});
 await page.clock.runFor(300);expect((await view(page)).paused).toBe(true);
 await page.locator('#keys-hangar-close').click();
 expect(await page.evaluate(()=>document.getElementById('keys-hud').closest('[inert]')===null)).toBe(true);
 await page.locator('#keys-resume').click();expect((await view(page)).paused).toBe(false);
 expect(errors).toEqual([]);
});

test('two tabs share one hangar: what one banks or unlocks isn\'t lost when the other, opened earlier, banks or closes',async({page})=>{
 const {errors}=await open(page);
 const other=await page.context().newPage();const second=await open(other);
 // The first tab banks 9 parts and unlocks a wing (as a run there would); the second, opened before, knows nothing of it.
 await page.evaluate(()=>{const H=window.SebKeysHangar,h=H.read(localStorage.getItem('seb-keys-hangar')||'');
  localStorage.setItem('seb-keys-hangar',H.write({...h,parts:9,paint:2,unlocked:['wings:box']}));});
 // The second tab opens its hangar and keeps a design: the first tab's parts and unlock stay.
 await other.locator('#keys-intro [data-open-hangar]').click();await other.locator('#keys-hangar-save').click();
 let kept=await other.evaluate(()=>JSON.parse(localStorage.getItem('seb-keys-hangar')));
 expect(kept).toMatchObject({parts:9,paint:2,unlocked:['wings:box']});expect(kept.designs.length).toBe(1);
 await expect(other.locator('#keys-hangar-bank')).toHaveText('In the hangar: 9 parts · 2 paint pots');
 // And it closes, banking nothing: still all there.
 await other.close({runBeforeUnload:true});
 kept=await page.evaluate(()=>JSON.parse(localStorage.getItem('seb-keys-hangar')));
 expect(kept).toMatchObject({parts:9,paint:2,unlocked:['wings:box']});expect(kept.designs.length).toBe(1);
 expect(errors).toEqual([]);expect(second.errors).toEqual([]);
});

// Codex's finding on #85 (6 November): a write that fails moved the bank's checkpoint anyway, so once the device could
// keep things again, what the run had brought home was counted as banked and lost.
test('parts banked while the device couldn\'t keep them are banked once it can, and once only',async({page})=>{
 allow(90000);
 await page.addInitScript(()=>{try{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');localStorage.setItem('seb-keys-hangar',JSON.stringify({parts:0,paint:0}));}}catch(_){}
  // A full device: the hangar can be read, but writing it fails while the test says so.
  const set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(window.__full&&k==='seb-keys-hangar')throw new Error('full');return set.call(this,k,v);};});
 const {errors}=await open(page);await begin(page);
 await page.keyboard.press('p');
 await page.evaluate(()=>{window.SebKeysView.run.state.salvage.parts=4;window.__full=true;});
 await page.locator('#keys-paused [data-open-hangar]').click();
 await expect(page.locator('#keys-hangar-bank')).toHaveText('In the hangar: 4 parts · 0 paint pots');
 expect(JSON.parse(await page.evaluate(()=>localStorage.getItem('seb-keys-hangar'))).parts).toBe(0);
 await page.locator('#keys-hangar-close').click();
 // The device can keep things again: the same hold banks its 4 parts, and opening again adds nothing more.
 await page.evaluate(()=>{window.__full=false;});
 await page.locator('#keys-paused [data-open-hangar]').click();
 await expect(page.locator('#keys-hangar-bank')).toHaveText('In the hangar: 4 parts · 0 paint pots');
 expect(JSON.parse(await page.evaluate(()=>localStorage.getItem('seb-keys-hangar'))).parts).toBe(4);
 await page.locator('#keys-hangar-close').click();await page.locator('#keys-paused [data-open-hangar]').click();
 await expect(page.locator('#keys-hangar-bank')).toHaveText('In the hangar: 4 parts · 0 paint pots');
 expect(JSON.parse(await page.evaluate(()=>localStorage.getItem('seb-keys-hangar'))).parts).toBe(4);
 expect(errors).toEqual([]);
});

// Sidearms, step 3 (docs/WILDWAKE.md, "Sidearms"): the hangar's Sidearm tab chooses the sidearm carried down, from
// the frames found on the ground, tuned, coloured and named; a code opens one but never makes it the pilot's; and the run
// carries it down. Kept on the device only once the device keeps it.
test('the Sidearm tab carries a found frame down, tuned and named; one not found can be looked at but not carried, even from a code',async({page})=>{
 allow(120000);
 await page.addInitScript(()=>{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');
  localStorage.setItem('seb-keys-home',JSON.stringify({version:1,sidearms:['scatter']}));}});
 const {errors}=await open(page);
 await page.locator('#keys-intro [data-open-hangar]').click();
 await page.locator('#keys-hangar-tab-sidearm').click();
 await expect(page.locator('#keys-hangar-tab-sidearm')).toHaveAttribute('aria-selected','true');
 const frames=page.locator('[data-kit-frame]');
 await expect(frames.locator('span')).toHaveText(['Pistol','Scatter','Repeater','Lance']);
 await expect(page.locator('[data-kit-frame="pistol"]')).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('[data-kit-frame="repeater"] small')).toHaveText('Found on a world');
 await expect(page.locator('[data-kit-frame="scatter"] small')).toHaveCount(0);
 await expect(page.locator('#keys-hangar-kit-stats')).toContainText('Every sidearm fires 3.3 bolts a second, reaching 80 metres');
 // Not found yet: a look only, never carried.
 await page.locator('[data-kit-frame="repeater"]').click();
 await expect(page.locator('#keys-hangar-carry')).toBeDisabled();
 await expect(page.locator('#keys-hangar-carried')).toHaveText('Find the repeater on a world to carry it.');
 await expect(page.locator('[data-kit-slider="gap"]')).toHaveCount(1);await expect(page.locator('[data-kit-slider="spread"]')).toHaveCount(0);
 // Found: tuned, named and carried.
 await page.locator('[data-kit-frame="scatter"]').click();
 await expect(page.locator('[data-kit-slider="spread"]')).toHaveCount(1);
 await page.locator('[data-kit-slider="spread"]').fill('0.8');
 await page.locator('#keys-hangar-kit-colour').evaluate(e=>{e.value='#ffaa33';e.dispatchEvent(new Event('input',{bubbles:true}));});
 await page.locator('#keys-hangar-kit-name').fill('Thistle');
 await page.locator('#keys-hangar-carry').click();
 await expect(page.locator('#keys-hangar-say')).toHaveText('Carrying Thistle. It goes down with you from your next run.');
 await expect(page.locator('#keys-hangar-carried')).toHaveText('You carry this sidearm down.');await expect(page.locator('#keys-hangar-carry')).toBeDisabled();
 const kept=await page.evaluate(()=>window.SebKeysKit.decode(localStorage.getItem('seb-keys-sidearm')));
 expect(kept).toMatchObject({frame:'scatter',spread:.8,colour:'#ffaa33',name:'Thistle'});
 // A lance's code opens it to look at, and says it isn't the pilot's to carry.
 const lance=await page.evaluate(()=>window.SebKeysKit.encode({frame:'lance',name:'Long'}));
 await page.locator('.keys-hangar-more summary').click();await page.locator('#keys-hangar-paste').fill(lance);await page.locator('#keys-hangar-use').click();
 await expect(page.locator('#keys-hangar-say')).toHaveText('Opened Long from its code. Find the lance on a world to carry it.');
 await expect(page.locator('[data-kit-frame="lance"]')).toHaveAttribute('aria-pressed','true');await expect(page.locator('#keys-hangar-carry')).toBeDisabled();
 expect(await page.evaluate(()=>window.SebKeysKit.decode(localStorage.getItem('seb-keys-sidearm')).frame)).toBe('scatter');
 // The run carries the scatter down.
 await page.locator('#keys-hangar-close').click();await begin(page);
 expect((await view(page)).kit).toMatchObject({carried:'scatter',found:['scatter']});
 expect(await page.evaluate(()=>window.SebKeysView.run.state.kit.carried)).toMatchObject({frame:'scatter',name:'Thistle',colour:'#ffaa33'});
 expect(errors).toEqual([]);
});
test('a sidearm the device won\'t keep isn\'t carried: the one carried before stays, and the tab says so',async({page})=>{
 await page.addInitScript(()=>{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');
  localStorage.setItem('seb-keys-home',JSON.stringify({version:1,sidearms:['scatter','lance']}));}});
 const {errors}=await open(page);
 const before=await page.evaluate(()=>{const c=window.SebKeysKit.encode({frame:'lance',name:'Old'});localStorage.setItem('seb-keys-sidearm',c);return c;});
 await page.evaluate(()=>{const set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='seb-keys-sidearm')throw new Error('QuotaExceededError');return set.call(this,k,v);};});
 await page.locator('#keys-intro [data-open-hangar]').click();
 await page.locator('#keys-hangar-tab-sidearm').click();
 await expect(page.locator('[data-kit-frame="lance"]')).toHaveAttribute('aria-pressed','true');
 await page.locator('[data-kit-frame="scatter"]').click();await page.locator('#keys-hangar-carry').click();
 await expect(page.locator('#keys-hangar-say')).toHaveText("This device won't keep it, so you carry the sidearm you had.");
 expect(await page.evaluate(()=>localStorage.getItem('seb-keys-sidearm'))).toBe(before);
 await page.locator('#keys-hangar-close').click();await begin(page);
 expect(await page.evaluate(()=>window.SebKeysView.run.state.kit.carried.frame)).toBe('lance');
 expect(errors).toEqual([]);
});

// Sidearms (docs/SIDEARM_MODELS.md, "Preview contract"): the Sidearm tab shows the sidearm being tuned, turning, in place
// of the ship: redrawn as it changes, turned by drag or the arrows, still with reduced motion and turning by itself
// without; the ship comes back on any other tab. A device that can't draw it keeps the tab working without it.
test('the Sidearm tab shows the sidearm turning in place of the ship, redrawn as it\'s tuned, turned by the arrows, and still with reduced motion',async({page})=>{
 allow(90000);
 await page.addInitScript(()=>{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');
  localStorage.setItem('seb-keys-home',JSON.stringify({version:1,sidearms:['scatter']}));}});
 const {errors}=await open(page);
 await page.locator('#keys-intro [data-open-hangar]').click();
 await expect(page.locator('#keys-hangar-preview')).toBeVisible();await expect(page.locator('#keys-hangar-kit-preview')).toBeHidden();
 expect((await hangarView(page)).kitPreview).toBeNull();
 await page.locator('#keys-hangar-tab-sidearm').click();
 await expect(page.locator('#keys-hangar-kit-preview')).toBeVisible();await expect(page.locator('#keys-hangar-preview')).toBeHidden();
 await expect(page.locator('#keys-hangar-kit-preview')).toHaveAttribute('aria-label',/the pistol, turning/);
 let k=(await hangarView(page)).kitPreview;expect(k.shown).toBe(true);expect(k.drawn).toBe((await hangarView(page)).kit);
 // A frame looked at, and a slider moved: each drawn.
 await page.locator('[data-kit-frame="scatter"]').click();
 await expect(page.locator('#keys-hangar-kit-preview')).toHaveAttribute('aria-label',/the scatter, turning/);
 // A blueprint of its own is named as it's called (#514 dropped the "the" from a frame's: "Your sidearm, pistol, turning").
 await page.locator('[data-forge-new]').click();
 await expect(page.locator('#keys-hangar-kit-preview')).toHaveAttribute('aria-label',/^Your sidearm, “My sidearm”, turning\./);
 await page.locator('[data-kit-frame="scatter"]').click();
 await expect(page.locator('#keys-hangar-kit-preview')).toHaveAttribute('aria-label',/^Your sidearm, the scatter, turning\./);
 await page.locator('[data-kit-slider="spread"]').fill('0.8');
 k=(await hangarView(page)).kitPreview;expect(k.drawn).toBe((await hangarView(page)).kit);
 expect(await page.evaluate(()=>window.SebKeysKit.decode(window.SebKeysView.hangar().kitPreview.drawn).spread)).toBe(.8);
 // Reduced motion: it holds still by itself, and the arrows turn it.
 const yaw=k.turning;await page.clock.runFor(2000);expect((await hangarView(page)).kitPreview.turning).toBe(yaw);
 await page.locator('#keys-hangar-kit-preview').focus();await page.keyboard.press('ArrowRight');
 expect((await hangarView(page)).kitPreview.turning).toBeCloseTo(yaw+.15,3);
 await page.keyboard.press('Home');expect((await hangarView(page)).kitPreview.turning).toBeCloseTo(.35,3);
 // Any other tab shows the ship again.
 await page.locator('#keys-hangar-tab-hull').click();
 await expect(page.locator('#keys-hangar-preview')).toBeVisible();await expect(page.locator('#keys-hangar-kit-preview')).toBeHidden();
 expect((await hangarView(page)).kitPreview.shown).toBe(false);
 await page.keyboard.press('Escape');await expect(page.locator('#keys-hangar')).toBeHidden();
 // Without reduced motion, it turns by itself while the tab is open.
 await page.emulateMedia({reducedMotion:'no-preference'});await page.reload();await page.waitForFunction(()=>window.SebKeysView);
 await page.locator('#keys-intro [data-open-hangar]').click();await page.locator('#keys-hangar-tab-sidearm').click();
 await expect(page.locator('#keys-hangar-kit-preview')).toBeVisible();
 const from=(await hangarView(page)).kitPreview.turning;
 await expect.poll(async()=>(await hangarView(page)).kitPreview.turning,{timeout:15000}).toBeGreaterThan(from+.02);
 expect(errors).toEqual([]);
});
test('where the device can\'t draw the sidearm, the Sidearm tab works without its preview, and the ship\'s preview is untouched',async({page})=>{
 await page.addInitScript(()=>{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');
  localStorage.setItem('seb-keys-home',JSON.stringify({version:1,sidearms:['scatter']}));}
  const get=HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext=function(...a){return this.id==='keys-hangar-kit-preview'?null:get.apply(this,a);};});
 const {errors}=await open(page);
 await page.locator('#keys-intro [data-open-hangar]').click();await page.locator('#keys-hangar-tab-sidearm').click();
 await expect(page.locator('#keys-hangar-kit-preview')).toBeHidden();
 expect((await hangarView(page)).kitPreview).toBeNull();
 await page.locator('[data-kit-frame="scatter"]').click();await page.locator('#keys-hangar-carry').click();
 await expect(page.locator('#keys-hangar-say')).toHaveText(/^Carrying /);
 await page.locator('#keys-hangar-tab-hull').click();await expect(page.locator('#keys-hangar-preview')).toBeVisible();
 expect((await hangarView(page)).preview).toBe(true);
 expect(errors).toEqual([]);
});

test('where the device keeps nothing at all, the hangar still banks a run\'s parts through the visit, once only',async({page})=>{
 allow(90000);
 await page.addInitScript(()=>{const no=()=>{throw new Error('blocked');};Storage.prototype.getItem=no;Storage.prototype.setItem=no;});
 const {errors}=await open(page);await begin(page);
 await page.keyboard.press('p');
 await page.evaluate(()=>{window.SebKeysView.run.state.salvage.parts=4;});
 await page.locator('#keys-paused [data-open-hangar]').click();
 await expect(page.locator('#keys-hangar-bank')).toHaveText('In the hangar: 4 parts · 0 paint pots');
 await page.locator('#keys-hangar-close').click();await page.locator('#keys-paused [data-open-hangar]').click();
 await expect(page.locator('#keys-hangar-bank')).toHaveText('In the hangar: 4 parts · 0 paint pots');
 await page.locator('#keys-hangar-close').click();
 await page.evaluate(()=>{window.SebKeysView.run.state.salvage.parts=6;});
 await page.locator('#keys-paused [data-open-hangar]').click();
 await expect(page.locator('#keys-hangar-bank')).toHaveText('In the hangar: 6 parts · 0 paint pots');
 expect(errors).toEqual([]);
});

test('the armoury: the Weapon tab fits a twin, tuned and coloured, that fires two bolts at a time in the next run; a locked frame unlocks with parts; a weapon\'s code opens there',async({page})=>{
 allow(90000);
 await page.addInitScript(()=>{try{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');localStorage.setItem('seb-keys-hangar',JSON.stringify({parts:12,paint:0}));}}catch(_){}});
 const {errors}=await open(page);
 await page.locator('#keys-intro [data-open-hangar]').click();
 await page.locator('#keys-hangar-tab-weapon').click();
 await expect(page.locator('#keys-hangar-tab-weapon')).toHaveAttribute('aria-selected','true');
 let h=await hangarView(page);expect(h.arm).toBe(h.weapon);
 await expect(page.locator('#keys-hangar-fitted')).toHaveText('This weapon is fitted.');await expect(page.locator('#keys-hangar-fit')).toBeDisabled();
 await expect(page.locator('#keys-hangar-stats')).toHaveText(/^Every weapon fires 5\.9 bolts a second, reaching 156 units, so every score is fair\. This one fires 1 bolt a volley at 260 a second/);
 // The frames: single and twin free, the rest locked with their cost.
 await expect(page.locator('#keys-hangar .keys-choice span')).toHaveText(['Single','Twin','Fan','Burst','Quad']);
 await expect(page.locator('.keys-choice',{hasText:'Burst'}).locator('small')).toHaveText('Locked · 6 parts');
 // A twin, spread wide, in orange, named.
 await page.locator('.keys-choice',{hasText:'Twin'}).click();
 await page.locator('.keys-slider',{hasText:'Spread'}).locator('input').fill('1');
 await page.locator('.keys-colour',{hasText:'Bolt colour'}).locator('input').fill('#ff8800');
 await page.locator('#keys-hangar-weapon-name').fill('Twin Stars');
 await expect(page.locator('#keys-hangar-volley line')).toHaveCount(2);
 await expect(page.locator('#keys-hangar-stats')).toHaveText(/This one fires 2 bolts a volley/);
 await page.locator('#keys-hangar-fit').click();
 await expect(page.locator('#keys-hangar-say')).toHaveText('Fitted: Twin Stars. It fires from your next run.');
 h=await hangarView(page);expect(h.weapon).toBe(h.arm);
 // A locked frame: looked at, not fitted, till it's unlocked with parts.
 await page.locator('.keys-choice',{hasText:'Burst'}).click();
 await expect(page.locator('#keys-hangar-fit')).toBeDisabled();await expect(page.locator('#keys-hangar-fitted')).toHaveText('Unlock the burst frame to fit it.');
 await page.locator('.keys-unlock').click();await expect(page.locator('#keys-hangar-say')).toHaveText('Unlocked: the burst frame.');
 h=await hangarView(page);expect(h).toMatchObject({parts:6});expect(h.unlocked).toContain('frame:burst');await expect(page.locator('#keys-hangar-fit')).toBeEnabled();
 // Back to the twin, by its code pasted from the Paint tab.
 const twin=await page.evaluate(()=>window.SebKeysArmoury.encode({frame:'twin',spread:1,colour:'#ff8800',name:'Twin Stars'}));
 await page.locator('#keys-hangar-tab-paint').click();await page.locator('.keys-hangar-more summary').click();
 await page.locator('#keys-hangar-paste').fill(twin);await page.locator('#keys-hangar-use').click();
 await expect(page.locator('#keys-hangar-tab-weapon')).toHaveAttribute('aria-selected','true');
 await expect(page.locator('#keys-hangar-say')).toHaveText('Opened Twin Stars from its code.');await expect(page.locator('#keys-hangar-fitted')).toHaveText('This weapon is fitted.');
 await page.locator('#keys-hangar-close').click();
 // The next run fires two bolts at a time, side by side, in orange.
 await begin(page);await page.keyboard.down(' ');await page.clock.runFor(60);await page.keyboard.up(' ');
 const bolts=await page.evaluate(()=>window.SebKeysView.run.state.lasers.length);expect(bolts).toBe(2);
 expect(await page.evaluate(()=>window.SebKeysView.run.state.weapon)).toMatchObject({frame:'twin',colour:'#ff8800',name:'Twin Stars'});
 expect(errors).toEqual([]);
});
// The fabricator's frames (docs/WILDWAKE.md, "Building, at the fabricator", step 6 part one): a weapon code with
// one opens in the Weapon tab, drawn from behind, and fits; until the frame is built it fires as the Single frame.
test('a pasted Ring weapon code opens drawn from behind, says it fires as the single frame while its frame isn\'t built, fits, and does',async({page})=>{
 allow(60000);
 const {errors}=await open(page);
 const ring=await page.evaluate(()=>window.SebKeysArmoury.encode({frame:'ring',spread:.5,colour:'#ff8800',name:'Halo'}));expect(ring).toMatch(/^ARMS2-/);
 await page.locator('#keys-intro [data-open-hangar]').click();await page.locator('.keys-hangar-more summary').click();
 await page.locator('#keys-hangar-paste').fill(ring);await page.locator('#keys-hangar-use').click();
 await expect(page.locator('#keys-hangar-tab-weapon')).toHaveAttribute('aria-selected','true');await expect(page.locator('#keys-hangar-say')).toHaveText('Opened Halo from its code.');
 await expect(page.locator('#keys-hangar-fitted')).toHaveText("The ring frame isn't built yet, so this weapon fires as the single frame for now.");
 await expect(page.locator('#keys-hangar-volley svg')).toHaveAttribute('aria-label','6 bolts a volley, round the nose, leaving together. Seen from behind.');
 await expect(page.locator('#keys-hangar-volley svg circle')).toHaveCount(6);
 await expect(page.locator('#keys-hangar-fit')).toBeEnabled();await page.locator('#keys-hangar-fit').click();
 await expect(page.locator('#keys-hangar-fitted')).toHaveText("This weapon is fitted. The ring frame isn't built yet, so this weapon fires as the single frame for now.");
 await page.locator('#keys-hangar-close').click();
 // Not built, so the next run fires one bolt at a time, in its colour.
 await begin(page);await page.keyboard.down(' ');await page.clock.runFor(60);await page.keyboard.up(' ');
 expect(await page.evaluate(()=>window.SebKeysView.run.state.lasers.length)).toBe(1);
 expect(await page.evaluate(()=>window.SebKeysView.run.state.weapon)).toMatchObject({frame:'ring',colour:'#ff8800',name:'Halo'});
 expect(errors).toEqual([]);
});
// Step 6 part two: the Weapon tab builds the fabricator's frames from what's dug; built, one is a choice, and fitted it
// flies, every bolt of it.
test('the Weapon tab builds the ring frame from what\'s dug; built, it\'s a choice there, and fitted the next run fires all six bolts',async({page})=>{
 allow(90000);
 await page.addInitScript(()=>{try{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');
  localStorage.setItem('seb-keys-home',JSON.stringify({version:1,home:{id:'corvane',name:'Corvane',chosen_at:'2026-11-07T10:00:00Z'},resources:{corvane:40}}));}}catch(_){}});
 const {errors}=await open(page);
 await page.locator('#keys-intro [data-open-hangar]').click();await page.locator('#keys-hangar-tab-weapon').click();
 // Not built: no choice yet, and what building it takes.
 await expect(page.locator('[data-frame="ring"]')).toHaveCount(0);
 await expect(page.locator('#keys-hangar-make-frame-ring-says')).toHaveText('Ring: 6 bolts a volley, in a ring round the nose. Built at the fabricator from 32 of what your mines and veins have dug, from any worlds. You have 40.');
 await page.locator('[data-make-frame="ring"]').click();
 await expect(page.locator('#keys-hangar-say')).toHaveText("Built the ring frame from 32 of what your mines and veins dug. It's chosen here: fit the weapon to fly it from your next run.");
 await expect(page.locator('[data-frame="ring"]')).toHaveAttribute('aria-pressed','true');await expect(page.locator('[data-frame="ring"]')).toBeFocused();
 await expect(page.locator('[data-make-frame="ring"]')).toHaveCount(0);
 // 8 left: too few for the column's 24.
 await expect(page.locator('[data-make-frame="column"]')).toBeDisabled();
 expect((await page.locator('[data-frame="ring"]').boundingBox()).height).toBeGreaterThanOrEqual(44);
 await expect(page.locator('#keys-hangar-fitted')).toHaveText('');
 await page.locator('#keys-hangar-fit').click();await expect(page.locator('#keys-hangar-fitted')).toHaveText('This weapon is fitted.');
 await page.locator('#keys-hangar-close').click();
 await begin(page);await page.keyboard.down(' ');await page.clock.runFor(60);await page.keyboard.up(' ');
 expect(await page.evaluate(()=>window.SebKeysView.run.state.lasers.length)).toBe(6);
 // Kept: a new visit still has it built.
 await page.reload();await page.waitForFunction(()=>window.SebKeysView);
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('seb-keys-home')).components)).toContain('frame_ring');
 expect(errors).toEqual([]);
});
// Life aboard, step 7: the attachments fitted are drawn on the Taurus, from the run's start, and drawn afresh when the
// fitting changes in the hangar.
test('the attachments fitted are drawn on the Taurus: chosen with no run under way at once, and during a run from the next launch, as they fly',async({page})=>{
 allow(120000);
 await page.addInitScript(()=>{try{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');
  localStorage.setItem('seb-keys-home',JSON.stringify({version:1,home:{id:'corvane',name:'Corvane',chosen_at:'2026-11-07T10:00:00Z'},components:['air_brakes','tractor_beam','afterburner'],fitted:['tractor_beam']}));}}catch(_){}});
 const {errors}=await open(page);
 // No run under way: what's chosen is drawn at once.
 await page.locator('#keys-intro [data-open-hangar]').click();await page.locator('#keys-hangar-tab-fitting').click();
 await page.locator('[data-fitting="afterburner"]').click();expect((await view(page)).scene.fitted).toEqual(['afterburner']);
 await page.locator('#keys-hangar-close').click();
 await begin(page);expect((await view(page)).scene.fitted).toEqual(['afterburner']);
 if(process.env.SHOTS){await page.clock.runFor(600);await page.screenshot({path:`${process.env.SHOTS}/${test.info().project.name}-afterburner.png`});}
 // During a run, a new choice flies from the next launch, and is drawn from then too.
 await page.keyboard.press('p');await page.locator('#keys-paused [data-open-hangar]').click();await page.locator('#keys-hangar-tab-fitting').click();
 await page.locator('[data-fitting="tractor_beam"]').click();expect((await view(page)).scene.fitted).toEqual(['afterburner']);
 expect(await page.evaluate(()=>window.SebKeysView.run.state.fitted)).toEqual(['afterburner']);
 expect(errors).toEqual([]);
});
test('the story: a fresh logbook has every chapter still to come; the first run\'s start has Captain Isa say the first chapter in a corner without pausing the run, and the logbook marks it new until it\'s read',async({page})=>{
 const {errors,asked}=await open(page);
 const book=page.locator('#keys-logbook'),button=page.locator('#keys-intro [data-open-logbook], .keys-over-actions [data-open-logbook]').first();
 await expect(button.locator('.keys-new')).toBeHidden();
 await button.click();await expect(book).toBeVisible();await expect(page.locator('#keys-logbook-close')).toBeFocused();
 await expect(page.locator('#keys-logbook-chapters button')).toHaveText(Array(19).fill('Still to come'));
 // The chapters sit under their acts, each with how far through it the pilot is.
 await expect(page.locator('#keys-logbook-chapters .keys-act')).toHaveText(['Act 1: Finding the convoy 0 of 10','Act 2: The Hush arrive 0 of 5','Act 3: The choice about URSA 0 of 4']);
 await expect(page.locator('#keys-logbook-page')).toHaveText('The story starts with your first run.');
 await expect(page.locator('#keys-logbook-cast li')).toHaveCount(8);await expect(page.locator('#keys-logbook-cast strong')).toHaveText(Array(8).fill('Not met yet'));
 await page.keyboard.press('Escape');await expect(book).toBeHidden();await expect(button).toBeFocused();
 // Start: Isa says the first line of the first chapter, the Long Haul's signal; the run goes on. On a phone held upright there's no corner to
 // spare while the ship flies, so she waits until the run pauses.
 await begin(page);
 const comms=page.locator('#keys-comms'),narrow=page.viewportSize().width<=600;
 if(narrow){
  await page.clock.runFor(200);await expect(comms).toBeHidden();
  expect(await page.evaluate(()=>window.SebKeysView.story())).toMatchObject({said:[],held:['cold']});
  await page.locator('#keys-pause').click();await page.clock.runFor(100);
 }
 await expect(comms).toBeVisible();
 await expect(comms.locator('.keys-comms-name')).toHaveText('Captain Isa Ferro · The last transmission');
 // With no home chosen there's no Long Haul to fly, so Isa asks for nothing that isn't there (Codex on #428).
 await expect(comms.locator('.keys-comms-text')).toHaveText(/^Taurus, this is Isa, Starherd control\. (We've a signal from the Long Haul|Your convoy's identification is out there somewhere, too faint to follow yet)/);
 let now=await view(page);expect(now.started).toBe(true);expect(!!now.paused).toBe(narrow);
 expect(await page.evaluate(()=>window.SebKeysView.story())).toMatchObject({said:['cold'],held:[],unlocked:['cold'],unread:['cold'],open:false});
 // On a phone it's at the foot of the screen, clear of the pause card.
 if(narrow){const a=await comms.boundingBox(),b=await page.locator('#keys-paused').boundingBox();expect(a.y).toBeGreaterThanOrEqual(b.y+b.height);}
 // A tap puts it away.
 await comms.click();await expect(comms).toBeHidden();
 // The next visit's first card says 1 new; the logbook opens on it, and then it's read.
 const again=await page.context().newPage();const second=await open(again);
 const tag=again.locator('[data-open-logbook] .keys-new').first();await expect(tag).toHaveText('1 new');
 await again.locator('[data-open-logbook]').first().click();
 await expect(again.locator('#keys-logbook-page h3')).toHaveText('The last transmission');
 await expect(again.locator('#keys-logbook-page .keys-line')).toHaveCount(5);
 await expect(again.locator('#keys-logbook-page .keys-line strong').first()).toHaveText('Captain Isa Ferro');
 await expect(again.locator('#keys-logbook-chapters button').first()).toHaveText('The last transmission');
 await expect(again.locator('#keys-logbook-chapters button').nth(1)).toBeDisabled();
 await expect(again.locator('#keys-logbook-cast strong')).toHaveText(['Your convoy','Captain Isa Ferro','Not met yet','Old Tam','Not met yet','Not met yet','Not met yet','Not met yet']);
 await expect(tag).toBeHidden();
 expect(await again.evaluate(()=>window.SebKeysView.story())).toMatchObject({read:['cold'],unread:[]});
 await again.locator('#keys-logbook-close').click();await expect(again.locator('#keys-logbook')).toBeHidden();
 expect(errors).toEqual([]);expect(second.errors).toEqual([]);
 expect(asked).toEqual([]);
});

test('the cast names The Hush, with its face, once first contact (The quiet) unlocks',async({page})=>{
 await page.addInitScript(()=>{try{localStorage.setItem('seb-keys-story',JSON.stringify({quiet:1,unlocked:['quiet'],read:['quiet']}));}catch(_){}});
 const {errors}=await open(page);
 await page.locator('[data-open-logbook]').first().click();
 await expect(page.locator('#keys-logbook-cast li')).toHaveCount(8);
 await expect(page.locator('#keys-logbook-cast strong')).toHaveText(['Your convoy','Captain Isa Ferro','Not met yet','Old Tam','Not met yet','Not met yet','Not met yet','The Hush']);
 await expect(page.locator('#keys-logbook-cast li').last().locator('svg[data-face="hush"]')).toHaveCount(1);
 expect(errors).toEqual([]);
});

test('the story counts what the pilot has done: chapters due are said one after another, in the story\'s order, by whoever tells each, and a broken story on the device starts afresh',async({page})=>{
 allow(60000);
 await page.addInitScript(()=>{try{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');
  localStorage.setItem('seb-keys-story',JSON.stringify({start:3,salvage:1,landed:1,missions:2,unlocked:['cold'],read:['cold']}));}}catch(_){}});
 const {errors}=await open(page);
 await begin(page);
 if(page.viewportSize().width<=600){await page.locator('#keys-pause').click();await page.clock.runFor(100);}
 await page.clock.runFor(2600);
 expect(await page.evaluate(()=>window.SebKeysView.story())).toMatchObject({said:['parts','ground'],held:[],unlocked:['cold','parts','ground'],unread:['parts','ground']});
 await expect(page.locator('#keys-comms .keys-comms-name')).toHaveText('Pip · Ground truth');
 // A broken story starts afresh, with no error.
 const other=await page.context().newPage();
 await other.addInitScript(()=>{localStorage.setItem('seb-keys-story','{not json');});
 const second=await open(other);
 expect(await other.evaluate(()=>window.SebKeysView.story())).toMatchObject({unlocked:[],read:[]});
 expect(errors).toEqual([]);expect(second.errors).toEqual([]);
});

test('a raid finished by jumping clear of the breaking mothership counts for the story, once',async({page})=>{
 const {errors}=await open(page,()=>snapshot({corvane:{change_24h:7.2}}));await begin(page);
 await page.keyboard.press('2');await page.clock.runFor(100);expect((await view(page)).fight.kind).toBe('raid');
 // The core down and the mothership breaking up; a jump gets the ship clear, and the raid is done.
 await page.evaluate(()=>{const r=window.SebKeysView.run.state;r.fight.escape={at:r.time,until:r.time+60};});
 await page.keyboard.press('t');await page.keyboard.press('j');
 await page.clock.runFor(500);
 const s=await page.evaluate(()=>window.SebKeysView.story());
 expect(s.counts).toMatchObject({raid:1,missions:1});expect(s.unlocked).toContain('mother');
 expect(errors).toEqual([]);
});

test('choosing a chapter in the logbook from the keyboard keeps focus in the logbook, so Escape still closes it',async({page})=>{
 await page.addInitScript(()=>{localStorage.setItem('seb-keys-story',JSON.stringify({start:1,salvage:1,unlocked:['cold','parts'],read:['cold','parts']}));});
 const {errors}=await open(page);
 await page.locator('[data-open-logbook]').first().click();
 await page.locator('#keys-logbook-chapters button',{hasText:'The last transmission'}).focus();await page.keyboard.press('Enter');
 await expect(page.locator('#keys-logbook-page h3')).toHaveText('The last transmission');
 expect(await page.evaluate(()=>document.getElementById('keys-logbook').contains(document.activeElement))).toBe(true);
 await page.keyboard.press('Escape');await expect(page.locator('#keys-logbook')).toBeHidden();
 expect(errors).toEqual([]);
});

test('the ending: under the argument the logbook offers three choices for URSA, asks once more before keeping one, and then opens the last chapter, told the way the pilot chose',async({page})=>{
 await page.addInitScript(()=>{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');localStorage.setItem('seb-keys-story',JSON.stringify({start:4,whale:3,missions:12,pilot:'Ash',unlocked:['cold','dream','worth','argument'],read:['cold','dream','worth']}));}});
 const {errors}=await open(page);
 await page.locator('[data-open-logbook]').first().click();
 await expect(page.locator('#keys-logbook-page h3')).toHaveText('The argument');
 await expect(page.locator('#keys-logbook-page')).toContainText('Choose in the logbook');
 const ending=page.locator('#keys-logbook-page .keys-ending');
 await expect(ending.locator('button span')).toHaveText(['Shut URSA down','Repair URSA','Take URSA over']);
 for(const b of await ending.locator('button').all()){const box=await b.boundingBox();expect(box.height).toBeGreaterThanOrEqual(44);}
 // A first tap only asks; "Not yet" puts the three back, and nothing is kept.
 await ending.locator('[data-ending="repair"]').click();
 await expect(page.locator('[data-ending="yes"]')).toHaveText('Yes, repair URSA');await expect(page.locator('[data-ending="yes"]')).toBeFocused();
 await page.locator('[data-ending="no"]').click();await expect(ending.locator('button')).toHaveCount(3);
 expect(await page.evaluate(()=>window.SebKeysView.story().choice)).toBe('');
 // Chosen: kept, and the last chapter opens, told the way the pilot chose, with the choice gone from the argument.
 await ending.locator('[data-ending="take"]').click();await page.locator('[data-ending="yes"]').click();
 await expect(page.locator('#keys-logbook-page h3')).toHaveText('Beyond the core');await expect(page.locator('#keys-logbook-page h3')).toBeFocused();
 await expect(page.locator('#keys-logbook-page')).toContainText('The helm\'s yours');await expect(page.locator('#keys-logbook-page')).not.toContainText('bringing people home');
 await expect(page.locator('#keys-logbook-page')).toContainText('Ash');
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('seb-keys-story')).choice)).toBe('take');
 await page.locator('#keys-logbook-chapters button',{hasText:'The argument'}).click();
 await expect(page.locator('#keys-logbook-page .keys-ending')).toHaveCount(0);await expect(page.locator('#keys-logbook-page')).toContainText('You\'ve made your call');
 // Kept across a visit.
 await page.reload();await page.locator('[data-open-logbook]').first().click();
 await expect(page.locator('#keys-logbook-chapters button',{hasText:'Beyond the core'})).toBeEnabled();
 expect(await page.evaluate(()=>window.SebKeysView.story().choice)).toBe('take');
 expect(errors).toEqual([]);
});

test('a jump just after a raid is done by getting clear doesn\'t claim the raid again, or say it blew up behind the ship',async({page})=>{
 const {errors}=await open(page,()=>snapshot({corvane:{change_24h:7.2}}));await begin(page);
 await page.keyboard.press('2');await page.clock.runFor(100);
 // In one go, with no frame between: the ship out past the breaking mothership's reach, a step that finishes the
 // raid there, then a jump. The step's own events are still on the run when the jump comes.
 const said=await page.evaluate(()=>{
  const v=window.SebKeysView,r=v.run.state,m=r.fight.mothership,s=r.flight.ship;
  r.fight.escape={at:r.time,until:r.time+60};
  Object.assign(s,{x:m.x+m.up.x*110,y:m.y+m.up.y*110,z:m.z+m.up.z*110,vx:0,vy:0,vz:0});
  v.run.step(.016,{});const done=r.events.some(e=>e.kind==='done'&&e.mission==='raid');
  v.choose();v.jump();return {done,say:document.getElementById('keys-say').textContent,story:v.story().counts.raid};
 });
 expect(said.done).toBe(true);expect(said.say).toMatch(/^Jumping to /);expect(said.say).not.toMatch(/blew up behind you/);
 expect(said.story).toBe(0);
 expect(errors).toEqual([]);
});

test('on a phone held upright, a chapter said while paused goes away when the run carries on, so it never covers the controls',async({page})=>{
 test.skip(page.viewportSize().width>600,'only a narrow screen holds chapters till a pause');
 const {errors}=await open(page);await begin(page);
 const comms=page.locator('#keys-comms');
 await page.locator('#keys-pause').click();await page.clock.runFor(100);await expect(comms).toBeVisible();
 await page.locator('#keys-resume').click();await page.clock.runFor(100);
 await expect(comms).toBeHidden();
 // It's still new in the logbook.
 expect(await page.evaluate(()=>window.SebKeysView.story())).toMatchObject({unread:['cold']});
 expect(errors).toEqual([]);
});

test('two tabs share one story: chapters another tab unlocked aren\'t lost when an older tab starts a run or reads one',async({page})=>{
 const {errors}=await open(page);
 const other=await page.context().newPage();const second=await open(other);
 // The first tab's runs unlock three chapters; the second, opened before, knows nothing of them.
 await page.evaluate(()=>{localStorage.setItem('seb-keys-story',JSON.stringify({start:2,defended:1,salvage:1,missions:2,unlocked:['cold','warm','parts'],read:['cold']}));});
 // The second tab starts a run: the run is counted on top of what's kept, and nothing is lost.
 await begin(other);
 let kept=await other.evaluate(()=>JSON.parse(localStorage.getItem('seb-keys-story')));
 expect(kept).toMatchObject({start:3,defended:1,salvage:1,missions:2});expect(kept.unlocked).toEqual(['cold','warm','parts']);
 // And the first tab, reading a chapter, keeps the second tab's run.
 await page.locator('[data-open-logbook]').first().click();
 kept=await page.evaluate(()=>JSON.parse(localStorage.getItem('seb-keys-story')));
 expect(kept).toMatchObject({start:3});expect(kept.unlocked).toEqual(['cold','warm','parts']);expect(kept.read).toContain('warm');
 expect(errors).toEqual([]);expect(second.errors).toEqual([]);
});

test('with the browser\'s storage blocked, the story still builds through the visit: a chapter unlocked stays unlocked',async({page})=>{
 await page.addInitScript(()=>{const no=()=>{throw new Error('blocked');};Storage.prototype.getItem=no;Storage.prototype.setItem=no;});
 const {errors}=await open(page);await begin(page);
 expect(await page.evaluate(()=>window.SebKeysView.story())).toMatchObject({unlocked:['cold']});
 await page.keyboard.press('p');await page.clock.runFor(100);await page.locator('#keys-paused').waitFor();
 await page.evaluate(()=>{for(const b of document.querySelectorAll('[data-open-logbook]'))if(b.offsetParent){b.click();return;}document.querySelector('[data-open-logbook]').click();});
 const s=await page.evaluate(()=>window.SebKeysView.story());
 expect(s.unlocked).toEqual(['cold']);expect(s.counts.start).toBe(1);
 expect(errors).toEqual([]);
});

test('when another tab updates the story while the logbook is open, focus stays in the logbook, so Escape still closes it',async({page})=>{
 await page.addInitScript(()=>{try{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');
  localStorage.setItem('seb-keys-story',JSON.stringify({start:1,salvage:1,unlocked:['cold','parts'],read:['cold','parts']}));}}catch(_){}});
 const {errors}=await open(page);
 await page.locator('[data-open-logbook]').first().click();
 await page.locator('#keys-logbook-chapters button',{hasText:'Spare parts'}).focus();await page.keyboard.press('Enter');
 // Another tab's run unlocks a chapter.
 const other=await page.context().newPage();await open(other);
 await other.evaluate(()=>{localStorage.setItem('seb-keys-story',JSON.stringify({start:2,salvage:1,storm:1,missions:2,unlocked:['cold','parts','weather'],read:['cold','parts']}));});
 await expect(page.locator('#keys-logbook-chapters button',{hasText:'Weather'})).toHaveCount(1);
 expect(await page.evaluate(()=>document.getElementById('keys-logbook').contains(document.activeElement))).toBe(true);
 await page.keyboard.press('Escape');await expect(page.locator('#keys-logbook')).toBeHidden();
 expect(errors).toEqual([]);
});

test('while the logbook is open, nothing behind it can be used: Start can\'t begin a run behind it, and closing it gives the card back',async({page})=>{
 const {errors}=await open(page);
 await page.locator('[data-open-logbook]').first().click();await expect(page.locator('#keys-logbook')).toBeVisible();
 expect(await page.evaluate(()=>document.getElementById('keys-start').closest('[inert]')!==null)).toBe(true);
 await page.locator('#keys-logbook-close').click();
 expect(await page.evaluate(()=>document.getElementById('keys-start').closest('[inert]')===null)).toBe(true);
 await begin(page);expect((await view(page)).started).toBe(true);
 expect(errors).toEqual([]);
});

test('with the browser\'s storage blocked, the hangar still works through the visit: designs saved stay saved',async({page})=>{
 await page.addInitScript(()=>{const no=()=>{throw new Error('blocked');};Storage.prototype.getItem=no;Storage.prototype.setItem=no;});
 const {errors}=await open(page);
 await page.locator('#keys-intro [data-open-hangar]').click();
 await page.locator('#keys-hangar-save').click();
 await page.locator('#keys-hangar-surprise').click();await page.locator('#keys-hangar-save').click();
 expect((await hangarView(page)).designs).toBe(2);
 expect(errors).toEqual([]);
});

// A landing at a system: the coin first in rank, its move calm, so it's the galaxy's core and offers a landing.
async function landAt(page,id,motion=false){
 if(motion)await page.emulateMedia({reducedMotion:'no-preference'});
 // The world keeps its place in the galaxy, which its city goes by: it's made calm, so it offers a landing, and it's
 // the pilot's home, so the run starts there.
 const calm=s=>{for(const c of s.coins)if(c.id===id)c.change_24h=1.1;return s;};
 await page.addInitScript(id=>{try{if(!sessionStorage.getItem('home-set')){sessionStorage.setItem('home-set','1');localStorage.setItem('seb-keys-home',JSON.stringify({version:1,home:{id,name:id,chosen_at:'2026-10-21T10:00:00Z'}}));}}catch(_){}},id);
 const out=await open(page,()=>calm(snapshot()));await begin(page);
 expect((await view(page)).system.id).toBe(id);
 await page.evaluate(()=>window.SebKeysView.take('land'));await page.clock.runFor(100);await landOut(page);return out;
}
test('each world has its city on the ridges: the core\'s vault and its monolith, the second star\'s lattice, and a smaller rail in Starherd Reach; never inside the valley',async({page})=>{
 allow(240000);
 // Every tower its plan has: 72 for a grand city and 40 for a town, less those left out of the streets at the passes.
 const City=require('./static/keys/city.js'),towers=(id,rank,home=null)=>City.cityOf({id,coin:{rank,home}}).towers.length;
 const {errors}=await landAt(page,'corvane');
 let now=await view(page);
 expect(now.scene.ground.city).toEqual({style:'vault',grand:true,towers:towers('corvane',1),landmark:'monolith',pod:null,textures:1});
 expect(towers('corvane',1)).toBeGreaterThan(54);
 // The valley is as it was: its rocks, caches and stones.
 expect(now.scene.ground).toMatchObject({rocks:84,caches:3});
 expect(errors).toEqual([]);
 for(const [id,city] of [['elthera',{style:'lattice',grand:true,towers:towers('elthera',2,'glass-verge'),landmark:'platforms'}],['tamsin',{style:'rail',grand:false,towers:towers('tamsin',6,'starherd-reach'),landmark:'loop'}]]){
  const other=await page.context().newPage();const o=await landAt(other,id);
  expect((await view(other)).scene.ground.city).toMatchObject(city);expect(o.errors).toEqual([]);await other.close();
 }
});

test('with motion on, the rail\'s pod runs round its loop; with reduced motion it waits at its station',async({page})=>{
 allow(240000);
 const {errors}=await landAt(page,'sunmere',true);
 const a=(await view(page)).scene.ground.city.pod;await page.clock.runFor(1500);const b=(await view(page)).scene.ground.city.pod;
 expect(a).not.toBeNull();expect(b).not.toBe(a);
 const still=await page.context().newPage();await still.emulateMedia({reducedMotion:'reduce'});
 const s=await landAt(still,'sunmere');const c=(await view(still)).scene.ground.city.pod;await still.clock.runFor(1500);
 expect((await view(still)).scene.ground.city.pod).toBe(c);
 expect(errors).toEqual([]);expect(s.errors).toEqual([]);
});

test('a city built afresh lets the last one\'s window texture go, so landings don\'t pile textures up',async({page})=>{
 allow(90000);
 const {errors}=await landAt(page,'corvane');
 expect((await view(page)).scene.ground.city.textures).toBe(1);
 // The valley built again, as for a landing on another world: the old city goes, and its texture with it.
 for(let i=0;i<3;i++){await page.evaluate(()=>{window.SebKeysView.run.state.fight.valley.seed^=0x1f;});await page.clock.runFor(200);}
 expect((await view(page)).scene.ground.city.textures).toBe(1);
 expect(errors).toEqual([]);
});

// Wildwake's home sector, step 2 (docs/WILDWAKE.md, "Wildwake, milestone 1: the home sector"): the first run asks
// for a home, a calm world among the largest; every run starts there; it's kept on this device by the coin's id.
test('the first run asks for a home among the calm worlds, every run then starts there, and it\'s kept on this device',async({page})=>{
 allow(90000);
 const {errors,asked}=await open(page);
 await page.locator('#keys-start').click();
 const card=page.locator('#keys-home');await expect(card).toBeVisible();await expect(page.locator('#keys-home-title')).toHaveText('Choose your home');
 // The calm worlds among the galaxy's greatest stars, the core marked.
 await expect(page.locator('.keys-home-pick')).toHaveText(['Corvane · the core','Harbren · quiet port','Dellin']);
 await expect(page.locator('.keys-home-pick').first()).toBeFocused();
 await expect(card).not.toContainText('$');
 await page.locator('.keys-home-pick',{hasText:'Harbren'}).click();
 await page.waitForFunction(()=>window.SebKeysView.state().started);await page.clock.runFor(100);
 await expect(card).toBeHidden();
 expect((await view(page)).system.id).toBe('harbren');
 await expect(page.locator('#keys-say')).toHaveText(/^Home: Harbren\./);
 expect(JSON.parse(await page.evaluate(()=>localStorage.getItem('seb-keys-home'))).home).toMatchObject({id:'harbren',name:'Harbren'});
 // A new galaxy starts at home too, whatever its seed, without asking.
 await page.evaluate(()=>window.SebKeysView.again());await page.clock.runFor(100);
 await expect(card).toBeHidden();expect((await view(page)).system.id).toBe('harbren');
 // A new visit starts there as well.
 await page.reload();await page.waitForFunction(()=>window.SebKeysView);
 await page.locator('#keys-start').click();await page.waitForFunction(()=>window.SebKeysView.state().started);await page.clock.runFor(100);
 await expect(page.locator('#keys-home')).toBeHidden();expect((await view(page)).system.id).toBe('harbren');
 // Paused, Home changes it for the next run.
 await page.keyboard.press('p');await page.locator('#keys-paused [data-open-home]').click();
 await expect(page.locator('#keys-home-title')).toHaveText('Change your home');
 await expect(page.locator('.keys-home-pick[aria-current]')).toHaveText('Harbren · quiet port · home now');
 await page.locator('.keys-home-pick',{hasText:'Corvane'}).click();await expect(page.locator('#keys-home')).toBeHidden();
 expect((await view(page)).system.id).toBe('harbren');
 await page.evaluate(()=>window.SebKeysView.again());await page.clock.runFor(100);
 expect((await view(page)).system.id).toBe('corvane');
 expect(asked).toEqual([]);
 expect(errors).toEqual([]);
});

test('a home that has left the galaxy starts the run at the core and says so, and a run started at the core asks again next visit',async({page})=>{
 const {errors}=await open(page);
 await page.evaluate(()=>localStorage.setItem('seb-keys-home',JSON.stringify({home:{id:'gonecoin',name:'Gone Coin'}})));
 await page.reload();await page.waitForFunction(()=>window.SebKeysView);
 await page.locator('#keys-start').click();await page.waitForFunction(()=>window.SebKeysView.state().started);await page.clock.runFor(100);
 await expect(page.locator('#keys-home')).toBeHidden();
 expect((await view(page)).system.index).toBe(0);
 await expect(page.locator('#keys-say')).toHaveText(/^Your home, Gone Coin, isn't in this galaxy, so you start at the core: Corvane\./);
 // Nothing kept is lost.
 expect(JSON.parse(await page.evaluate(()=>localStorage.getItem('seb-keys-home'))).home.id).toBe('gonecoin');
 // No home yet, and the first run started at the core: the next visit asks again.
 await page.evaluate(()=>localStorage.removeItem('seb-keys-home'));await page.reload();await page.waitForFunction(()=>window.SebKeysView);
 await page.locator('#keys-start').click();await expect(page.locator('#keys-home')).toBeVisible();
 await page.locator('#keys-home-skip').click();await page.waitForFunction(()=>window.SebKeysView.state().started);
 expect((await view(page)).system.index).toBe(0);
 expect(await page.evaluate(()=>localStorage.getItem('seb-keys-home'))).toBe(null);
 await page.reload();await page.waitForFunction(()=>window.SebKeysView);
 await page.locator('#keys-start').click();await expect(page.locator('#keys-home')).toBeVisible();
 expect(errors).toEqual([]);
});

// Codex on #415: Home opened from the pause card holds the run, as the hangar does, and keeps Tab inside it.
test('Home opened from the pause card holds the run: P and Carry on can\'t resume it behind the card, and Tab stays inside',async({page})=>{
 const {errors}=await open(page);await begin(page);
 await page.keyboard.press('p');await page.locator('#keys-paused [data-open-home]').click();
 await expect(page.locator('#keys-home')).toBeVisible();
 await page.keyboard.press('p');expect((await view(page)).paused).toBe(true);
 const t=(await view(page)).ship;await page.clock.runFor(500);expect((await view(page)).ship).toEqual(t);
 for(let i=0;i<8;i++){await page.keyboard.press('Tab');expect(await page.evaluate(()=>!!document.activeElement.closest('#keys-home'))).toBe(true);}
 await page.locator('#keys-home-skip').click();await expect(page.locator('#keys-home')).toBeHidden();
 await page.keyboard.press('p');expect((await view(page)).paused).toBe(false);
 expect(errors).toEqual([]);
});

// Seb (6 November): "when on a planet the look around controls feel too clunky … Can we have another joystick for
// looking around?" The right stick turns the view while it's pushed, faster the further, and stops when let go.
test('out of the ship on a touch screen, the right stick looks about: the view keeps turning while it\'s pushed, gently for a small push, and stops when it\'s let go',async({page})=>{
 allow(120000);
 const {errors}=await open(page);await begin(page);
 await pressLand(page);await page.clock.runFor(100);
 await landOut(page);await bearsIn(page,999);
 const pad=page.locator('#keys-look');await expect(pad).toBeVisible();await expect(pad).toHaveAttribute('data-label','Look');
 const b=await pad.boundingBox(),cx=b.x+b.width/2,cy=b.y+b.height/2,r=b.width/2;
 const thumb=(type,dx,dy)=>page.evaluate(([type,x,y])=>document.getElementById('keys-look').dispatchEvent(new PointerEvent(type,{pointerId:21,pointerType:'touch',isPrimary:true,clientX:x,clientY:y,bubbles:true})),[type,cx+dx,cy+dy]);
 const yaw=async()=>(await view(page)).fight.walker.yaw,pitch=async()=>(await view(page)).fight.walker.pitch;
 // Pushed to the right rim: the view keeps turning right, about 2.4 radians a second, and the pilot doesn't walk.
 const at=(await view(page)).fight.walker;
 await thumb('pointerdown',r,0);expect((await view(page)).look).toEqual({shown:true,x:1,y:0,held:true});
 await page.clock.runFor(500);const y1=await yaw();expect(y1-at.yaw).toBeGreaterThan(.8);expect(y1-at.yaw).toBeLessThan(1.6);
 await page.clock.runFor(500);const y2=await yaw();expect(y2-y1).toBeGreaterThan(.8);
 const here=(await view(page)).fight.walker;expect(Math.hypot(here.x-at.x,here.z-at.z)).toBeLessThan(.05);
 // A small push turns it gently: well under a quarter as fast at a third of the way out.
 await thumb('pointermove',r*.4,0);const y3=await yaw();await page.clock.runFor(500);expect((await yaw())-y3).toBeLessThan((y2-y1)/4);expect((await yaw())-y3).toBeGreaterThan(0);
 // Up looks up.
 const p0=await pitch();await thumb('pointermove',0,-r);await page.clock.runFor(400);expect(await pitch()).toBeGreaterThan(p0+.3);
 // Let go, it stops at once and the knob is back in the middle.
 await thumb('pointerup',0,-r);expect((await view(page)).look).toEqual({shown:true,x:0,y:0,held:false});
 const y4=await yaw(),p4=await pitch();await page.clock.runFor(500);expect(await yaw()).toBeCloseTo(y4,6);expect(await pitch()).toBeCloseTo(p4,6);
 const knob=await page.locator('#keys-look .pad-stick-knob').boundingBox();expect(Math.abs(knob.x+knob.width/2-cx)).toBeLessThan(1);
 // Both thumbs at once: one walks while the other looks.
 const w=page.locator('#keys-stick'),wb=await w.boundingBox(),from=(await view(page)).fight.walker;
 await page.evaluate(([x,y])=>document.getElementById('keys-stick').dispatchEvent(new PointerEvent('pointerdown',{pointerId:22,pointerType:'touch',clientX:x,clientY:y,bubbles:true})),[wb.x+wb.width/2,wb.y]);
 await thumb('pointerdown',r,0);await page.clock.runFor(500);
 const both=await view(page);expect(both.stick.held&&both.look.held).toBe(true);
 expect(Math.hypot(both.fight.walker.x-from.x,both.fight.walker.z-from.z)).toBeGreaterThan(1.5);expect(both.fight.walker.yaw-from.yaw).toBeGreaterThan(.8);
 expect(errors).toEqual([]);
});

// Seb: "there needs to be cross boxes for things that clutter the screen and a way to pull them back up (tabs maybe)".
test('panels that clutter the screen close with their own ×, leave a tab that brings each back, all go and come back with H, and stay as left on this device',async({page})=>{
 allow(120000);
 const {errors}=await open(page);await begin(page);
 await pressLand(page);await page.clock.runFor(100);await landOut(page);await bearsIn(page,999);
 const here=page.locator('#keys-here'),tabs=page.locator('#keys-tabs');
 await expect(here).toBeVisible();await expect(tabs).toBeHidden();
 // The system's panel: its × puts it away and leaves a "+ System" tab under the top row.
 const close=page.getByRole('button',{name:"Hide the system's panel"});await expect(close).toBeVisible();
 const box=await close.boundingBox();expect(box.width).toBeGreaterThanOrEqual(24);
 await close.click();await expect(here).toBeHidden();await expect(tabs.getByRole('button',{name:"Show the system's panel"})).toHaveText('+ System');
 expect((await view(page)).tucked).toEqual(['keys-here']);
 // The mission line keeps its words with its close box beside them.
 await expect(page.locator('#keys-fight')).toHaveText(/^Land and explore · 0 of 3 caches/);
 // The tab brings it back, and goes.
 await tabs.getByRole('button',{name:"Show the system's panel"}).click();await expect(here).toBeVisible();await expect(tabs).toBeHidden();
 // H puts every panel away, but never Pause, Leave, the map or the sticks.
 await page.keyboard.press('h');
 for(const id of ['keys-here','keys-tally','keys-fight'])await expect(page.locator('#'+id)).toBeHidden();
 await expect(tabs.locator('button')).toHaveText(['+ System','+ Score','+ Mission','+ Story']);
 for(const sel of ['#keys-pause','.keys-actions .keys-leave','#keys-map-open'])await expect(page.locator(sel)).toBeVisible();
 // The tabs sit under the top row, clear of the crosshair.
 const t=await tabs.boundingBox(),aim=await page.locator('#keys-aim').boundingBox();expect(t.y+t.height).toBeLessThan(aim.y);
 // Kept on this device: a new page starts with them away.
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('keys-tucked')))).toEqual(['keys-here','keys-tally','keys-fight','keys-comms']);
 await page.reload();await page.waitForFunction(()=>window.SebKeysView);await begin(page);
 await expect(page.locator('#keys-here')).toBeHidden();await expect(page.locator('#keys-tabs button')).toHaveCount(4);
 // H again brings them all back.
 await page.keyboard.press('h');await expect(page.locator('#keys-here')).toBeVisible();await expect(page.locator('#keys-tally')).toBeVisible();await expect(page.locator('#keys-tabs')).toBeHidden();
 // The story's message: its × puts it away without opening the logbook.
 await page.evaluate(()=>{const c=document.getElementById('keys-comms');c.hidden=false;});
 await page.getByRole('button',{name:"Hide the story's messages"}).click();
 // Out of sight (a screen reader still hears it), and the logbook stays shut.
 await expect(page.locator('#keys-comms')).toHaveClass(/is-tucked/);expect((await page.locator('#keys-comms').boundingBox()).width).toBeLessThanOrEqual(1);await expect(page.locator('#keys-logbook')).toBeHidden();
 await expect(page.locator('#keys-tabs button')).toHaveText(['+ Story']);
 expect(errors).toEqual([]);
});

// On a computer: a click on the view lends it the mouse (pointer lock), which then looks about with no button held, and
// a click fires; Esc, pausing or climbing back aboard lets it go.
test.describe('on a computer',()=>{
 test.use({hasTouch:false});
 test('out of the ship, a click on the view lends it the mouse: it looks about with no button held, a click fires, and pausing lets it go',async({page})=>{
  allow(120000);
  // The browser's pointer lock, stood in for: headless browsers can't lend the mouse.
  await page.addInitScript(()=>{
   let held=null;Object.defineProperty(Document.prototype,'pointerLockElement',{configurable:true,get(){return held;}});
   window.__lockAsks=0;
   HTMLCanvasElement.prototype.requestPointerLock=function(){window.__lockAsks++;held=this;document.dispatchEvent(new Event('pointerlockchange'));return Promise.resolve();};
   Document.prototype.exitPointerLock=function(){held=null;document.dispatchEvent(new Event('pointerlockchange'));};
  });
  const {errors}=await open(page);await begin(page);
  expect((await view(page)).mouse).toEqual({lends:true,locked:false});
  // In space a click doesn't take the mouse.
  const c=await page.locator('#keys-canvas').boundingBox();
  await page.mouse.click(c.x+c.width/2,c.y+c.height/2);expect(await page.evaluate(()=>window.__lockAsks)).toBe(0);
  await pressLand(page);await page.clock.runFor(100);await landOut(page);await bearsIn(page,999);
  await expect(page.locator('#keys-keep')).toHaveText('Click the view to look about with the mouse · Esc lets it go');
  await expect(page.locator('#keys-stick')).toBeHidden();
  await page.mouse.click(c.x+c.width/2,c.y+c.height/2);
  expect((await view(page)).mouse.locked).toBe(true);await expect(page.locator('#keys-keep')).toBeHidden();
  expect(await page.evaluate(()=>window.SebKeysView.input.fire)).toBe(false);
  // The mouse moving looks about, with no button held.
  const yaw=(await view(page)).fight.walker.yaw;
  await page.evaluate(()=>document.getElementById('keys-canvas').dispatchEvent(new PointerEvent('pointermove',{pointerId:1,pointerType:'mouse',movementX:120,movementY:0,bubbles:true})));
  await page.clock.runFor(100);expect((await view(page)).fight.walker.yaw).toBeGreaterThan(yaw+.2);
  // A click fires while it's held.
  await page.mouse.down();expect(await page.evaluate(()=>window.SebKeysView.input.fire)).toBe(true);
  await page.mouse.up();expect(await page.evaluate(()=>window.SebKeysView.input.fire)).toBe(false);
  // Pausing lets the mouse go.
  await page.keyboard.press('p');expect((await view(page)).mouse.locked).toBe(false);
  expect(errors).toEqual([]);
 });
});

// Codex on #413: with the browser refusing even to hand over its storage, the panels still close and come back.
test('with the browser refusing its storage, panels still close, come back and answer H',async({page})=>{
 await page.addInitScript(()=>{Object.defineProperty(window,'localStorage',{configurable:true,get(){throw new DOMException('blocked','SecurityError');}});});
 const {errors}=await open(page);await begin(page);
 await page.getByRole('button',{name:"Hide the system's panel"}).click();
 await expect(page.locator('#keys-here')).toBeHidden();await expect(page.locator('#keys-tabs button')).toHaveText(['+ System']);
 await page.keyboard.press('h');await expect(page.locator('#keys-tally')).toBeHidden();
 await page.keyboard.press('h');await expect(page.locator('#keys-here')).toBeVisible();
 expect(errors).toEqual([]);
});

// Codex on #413: the story's messages put away are out of sight only; a screen reader still hears each one.
test('the story\'s messages put away still reach a screen reader',async({page})=>{
 const {errors}=await open(page);await begin(page);
 await page.evaluate(()=>{document.getElementById('keys-comms').hidden=false;});
 await page.getByRole('button',{name:"Hide the story's messages"}).click();
 const comms=page.locator('#keys-comms');
 await page.evaluate(()=>{const c=document.getElementById('keys-comms');c.querySelector('.keys-comms-text').textContent='A new chapter.';c.hidden=false;});
 // Out of sight, yet in the page's accessibility tree, where its live region is read.
 const box=await comms.boundingBox();expect(box===null||box.width<=1&&box.height<=1).toBe(true);
 expect(await comms.evaluate(n=>getComputedStyle(n).display)).not.toBe('none');
 await expect(page.getByRole('status').filter({hasText:'A new chapter.'})).toHaveCount(1);
 expect(errors).toEqual([]);
});

// Wildwake's home sector, step 4 (docs/WILDWAKE.md, "The Long Haul"): home's freighter, a salvage that stays
// cracked. Each seam opened is kept on the device as it opens, and the last frees the heat shield.
// Once a seam is open Whales come, and on a run where the Whale's world is home its evacuation is offered first, so a later
// visit picks the Long Haul by name.
const haulOffer=page=>page.locator('#keys-offers .keys-offer',{has:page.locator('.keys-offer-name',{hasText:'The Long Haul'})});
test('home offers the Long Haul: a seam cracked stays open on this device, the next visit starts with it open, and the last seam frees a heat shield',async({page})=>{
 allow(150000);
 const {errors,asked}=await open(page);
 await page.locator('#keys-start').click();await page.locator('.keys-home-pick',{hasText:'Dellin'}).click();
 await page.waitForFunction(()=>window.SebKeysView.state().started);await page.clock.runFor(100);
 await expect(page.locator('#keys-say')).toHaveText(/^Home: Dellin\. 4 missions here: The Long Haul, salvage, scan the anomalies or land and explore\./);
 await expect(page.locator('#keys-offers .keys-offer-name')).toHaveText(['The Long Haul','Salvage','Scan the anomalies','Land and explore']);
 await expect(page.locator('#keys-offers .keys-offer-detail').first()).toHaveText('6 seams to crack · each one stays open');
 await page.locator('#keys-offers .keys-offer').first().click();
 await expect(page.locator('#keys-say')).toHaveText("The Long Haul, your home's freighter: shoot its 6 glowing seams to crack them open, and catch the 6 pods behind them. Every seam you open stays open, and the last one frees a heat shield.");
 await expect(page.locator('#keys-fight')).toHaveText('Long Haul · 0 of 6 seams cracked · 0 of 6 pods');
 await page.clock.runFor(100);expect((await view(page)).scene).toMatchObject({wreck:true,seams:6,holes:0});
 // A seam shot open is kept the moment it opens.
 const first=await seamOf(page,false);await crackSeam(page,first);
 await expect(page.locator('#keys-say')).toHaveText('Seam 1 of 6 cracked: 1 pod spilled.');
 await expect(page.locator('#keys-fight')).toHaveText('Long Haul · 1 of 6 seams cracked · 0 of 6 pods');
 const kept=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('seb-keys-home')));
 expect((await kept()).freighter).toEqual({seams_open:[first],done:false});
 // The next visit, a new run: the seam is still open, with nothing behind it.
 await page.reload();await page.waitForFunction(()=>window.SebKeysView);
 await page.locator('#keys-start').click();await page.waitForFunction(()=>window.SebKeysView.state().started);await page.clock.runFor(100);
 await expect(haulOffer(page).locator('.keys-offer-detail')).toHaveText('5 of 6 seams still sealed · each one stays open');
 await haulOffer(page).click();
 await expect(page.locator('#keys-say')).toHaveText("The Long Haul, your home's freighter: 1 of 6 seams are open already. Shoot the 5 sealed seams left to crack them open, and catch the 5 pods behind them. Every seam you open stays open, and the last one frees a heat shield.");
 await expect(page.locator('#keys-fight')).toHaveText('Long Haul · 1 of 6 seams cracked · 0 of 5 pods');
 await page.clock.runFor(100);expect((await view(page)).scene).toMatchObject({seams:5,holes:1});
 expect(await page.evaluate(id=>window.SebKeysView.run.state.fight.seams.find(s=>s.id===id).cracked,first)).toBe(true);
 // Four more open, kept as before; then the last frees the heat shield.
 await page.evaluate(()=>{const r=JSON.parse(localStorage.getItem('seb-keys-home'));r.freighter.seams_open=[0,1,2,3,4,5].filter(i=>i!==5);localStorage.setItem('seb-keys-home',JSON.stringify(r));});
 await page.reload();await page.waitForFunction(()=>window.SebKeysView);
 await page.locator('#keys-start').click();await page.waitForFunction(()=>window.SebKeysView.state().started);await page.clock.runFor(100);
 await haulOffer(page).click();
 await page.evaluate(()=>{window.SebKeysView.run.state.fight.bears.length=0;});
 await crackSeam(page,5);
 await expect(page.locator('#keys-say')).toHaveText("Seam 6 of 6 cracked: 1 pod spilled. Every seam on the Long Haul is open: you've freed a heat shield. It's kept in your home sector.");
 const done=await kept();expect(done.freighter).toEqual({seams_open:[0,1,2,3,4,5],done:true});expect(done.components).toEqual(['heat_shield']);
 expect((await page.evaluate(()=>window.SebKeysView.home())).components).toEqual(['heat_shield']);
 // A new run at home: the freighter is empty, so it isn't on offer (a Whale may be, on a run where its world is home).
 await page.evaluate(()=>window.SebKeysView.again());await page.clock.runFor(100);
 await expect(page.locator('#keys-offers .keys-offer-name').filter({hasNotText:'The Whale'})).toHaveText(['Salvage','Scan the anomalies','Land and explore']);
 await expect(haulOffer(page)).toHaveCount(0);
 // Nothing on the freighter is worth anything outside the game: no amount, no ticker.
 expect(JSON.stringify(done)).not.toMatch(/\$|usd|price/i);
 expect(asked).toEqual([]);
 expect(errors).toEqual([]);
});

// Codex on #417: with the Long Haul first, home can offer five missions (breezy or stormy, with a bonus defence), and
// each has its number key.
test('with five missions on offer, each has its number key, the fifth too',async({page})=>{
 const {errors}=await open(page);await begin(page);
 // Five on offer at the core: as a breezy home with a bonus defence would offer, the Long Haul first.
 await page.evaluate(()=>{const r=window.SebKeysView.run.state;r.offers=['haul','bonus','defend','salvage','land'];});
 await page.keyboard.press('5');await page.clock.runFor(100);
 expect((await view(page)).fight).toMatchObject({kind:'land'});
 expect(errors).toEqual([]);
});

// Seb (6 November): "can you make it so it can work with my ps4 controller? also needs a full screen mode". A made-up PS4
// controller, as the browser reports one with the standard layout, held by the test: its sticks and its buttons.
const withPad=page=>page.addInitScript(()=>{
 const names=['cross','circle','square','triangle','l1','r1','l2','r2','share','options','l3','r3','up','down','left','right','ps','touch'];
 const gp={id:'Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)',index:0,mapping:'standard',connected:true,axes:[0,0,0,0],
  buttons:names.map(()=>({pressed:false,value:0}))};
 window.__pad={set(name,v){const i=names.indexOf(name),n=v===true?1:v===false?0:v;gp.buttons[i]={pressed:n>.5,value:n};},axes(a){gp.axes=a;}};
 Object.defineProperty(navigator,'getGamepads',{value:()=>[gp],configurable:true});
});
const padSet=(page,name,v)=>page.evaluate(([n,v])=>window.__pad.set(n,v),[name,v]);
const padAxes=(page,a)=>page.evaluate(a=>window.__pad.axes(a),a);
async function padPress(page,name){await padSet(page,name,true);await page.clock.runFor(60);await padSet(page,name,false);await page.clock.runFor(60);}
const focused=page=>page.evaluate(()=>document.activeElement&&(document.activeElement.id||document.activeElement.textContent.trim()));

test('a PS4 controller: × and ○ work the cards, R2 thrusts, the left stick steers, × fires, the D-pad picks a mission and □ takes it, and Options pauses',async({page})=>{
 allow(120000);
 await withPad(page);const {errors}=await open(page);await page.clock.runFor(100);
 // On the first card: × finds its first button, then presses it; the first run asks for a home, and ○ starts at the core.
 await padPress(page,'cross');expect(await focused(page)).toBe('keys-start');
 await padPress(page,'down');expect(await focused(page)).toBe('Hangar');await padPress(page,'up');expect(await focused(page)).toBe('keys-start');
 await padPress(page,'cross');await expect(page.locator('#keys-home')).toBeVisible();
 await padPress(page,'circle');await page.waitForFunction(()=>window.SebKeysView.state().started);await page.clock.runFor(100);
 expect((await view(page)).system.index).toBe(0);
 // R2 thrusts, and the left stick steers.
 await padSet(page,'r2',1);await page.clock.runFor(800);expect((await view(page)).ship.speed).toBeGreaterThan(5);await padSet(page,'r2',0);
 const yaw=(await view(page)).ship.yaw;await padAxes(page,[1,0,0,0]);await page.clock.runFor(500);await padAxes(page,[0,0,0,0]);
 expect((await view(page)).ship.yaw).toBeGreaterThan(yaw+.5);
 // × fires.
 await padSet(page,'cross',true);await page.clock.runFor(200);
 expect(await page.evaluate(()=>window.SebKeysView.run.state.lasers.length)).toBeGreaterThan(0);await padSet(page,'cross',false);await page.clock.runFor(100);
 // The D-pad picks a mission on the board, shown as picked, and □ takes it.
 await expect(page.locator('#keys-offers .keys-offer.is-picked .keys-offer-name')).toHaveText('Salvage');
 // Codex on #420: climbing or diving with the left stick, held a while, picks no mission; only the D-pad does.
 await padAxes(page,[0,-1,0,0]);await page.clock.runFor(150);await padAxes(page,[0,0,0,0]);await page.clock.runFor(100);
 await padAxes(page,[0,1,0,0]);await page.clock.runFor(150);await padAxes(page,[0,0,0,0]);await page.clock.runFor(100);
 await padAxes(page,[0,1,0,0]);await page.clock.runFor(150);await padAxes(page,[0,0,0,0]);
 await page.clock.runFor(100);await expect(page.locator('#keys-offers .keys-offer.is-picked .keys-offer-name')).toHaveText('Salvage');
 await padPress(page,'down');await expect(page.locator('#keys-offers .keys-offer.is-picked .keys-offer-name')).toHaveText('Scan the anomalies');
 await padPress(page,'down');await expect(page.locator('#keys-offers .keys-offer.is-picked .keys-offer-name')).toHaveText('Land and explore');
 await padPress(page,'square');expect((await view(page)).fight).toMatchObject({kind:'land'});
 // Options pauses: the pause card says what the controller does, the D-pad moves between its buttons and ○ carries on.
 await padPress(page,'options');expect((await view(page)).paused).toBe(true);
 await expect(page.locator('#keys-pad-help')).toContainText('R2 thrusts');
 await padPress(page,'down');expect(await focused(page)).toBe('keys-resume');
 await padPress(page,'circle');expect((await view(page)).paused).toBe(false);
 expect(errors).toEqual([]);
});

test('a PS4 controller on foot: the left stick walks, the right stick looks about and R2 works the cutter',async({page})=>{
 allow(120000);
 await withPad(page);const {errors}=await open(page);await begin(page);
 await pressLand(page);await page.clock.runFor(100);
 await landOut(page);await bearsIn(page,999);
 const at=()=>page.evaluate(()=>{const w=window.SebKeysView.run.state.fight.walker;return {x:w.x,z:w.z,yaw:w.yaw};});
 const a=await at();await padAxes(page,[0,-1,0,0]);await page.clock.runFor(600);await padAxes(page,[0,0,0,0]);
 const b=await at();expect(Math.hypot(b.x-a.x,b.z-a.z)).toBeGreaterThan(2);
 await padAxes(page,[0,0,1,0]);await page.clock.runFor(500);await padAxes(page,[0,0,0,0]);
 expect((await at()).yaw).toBeGreaterThan(b.yaw+.5);
 // R2 held on a cache cuts it open.
 await page.evaluate(()=>{const f=window.SebKeysView.run.state.fight,w=f.walker,c=f.caches[0],d=Math.hypot(c.x-w.x,c.z-w.z);
  w.x=c.x-(c.x-w.x)/d*3;w.z=c.z-(c.z-w.z)/d*3;w.y=window.SebKeysGround.groundAt(f.valley,w.x,w.z);w.yaw=Math.atan2(c.x-w.x,-(c.z-w.z));w.vx=w.vz=0;});
 await padSet(page,'r2',1);await page.clock.runFor(1300);await padSet(page,'r2',0);
 expect((await view(page)).fight.found).toBe(1);
 expect(errors).toEqual([]);
});

// The browser's full screen stood in for, as a headless browser can't show it: whether it can, and what's full screen.
const withFull=(page,can=true)=>page.addInitScript(can=>{
 let on=null;window.__full=0;
 Object.defineProperty(document,'fullscreenEnabled',{get:()=>can,configurable:true});
 Object.defineProperty(document,'fullscreenElement',{get:()=>on,configurable:true});
 Element.prototype.requestFullscreen=function(){on=this;window.__full++;document.dispatchEvent(new Event('fullscreenchange'));return Promise.resolve();};
 document.exitFullscreen=function(){on=null;document.dispatchEvent(new Event('fullscreenchange'));return Promise.resolve();};
},can);

test('full screen: a button on the first card and the pause card, and F, go full screen and back; where the browser can\'t, there\'s no button',async({page})=>{
 await withFull(page);const {errors}=await open(page);
 const first=page.locator('#keys-intro [data-full-screen]');
 await expect(first).toHaveText('Full screen');await first.click();
 expect(await page.evaluate(()=>window.__full)).toBe(1);await expect(first).toHaveText('Leave full screen');await expect(first).toHaveAttribute('aria-pressed','true');
 await first.click();await expect(first).toHaveText('Full screen');
 await begin(page);
 await page.keyboard.press('f');expect(await page.evaluate(()=>window.__full)).toBe(2);
 expect(await page.evaluate(()=>document.fullscreenElement===document.documentElement)).toBe(true);
 await page.keyboard.press('p');await expect(page.locator('#keys-paused [data-full-screen]')).toHaveText('Leave full screen');
 await page.locator('#keys-paused [data-full-screen]').click();expect(await page.evaluate(()=>document.fullscreenElement)).toBe(null);
 expect(errors).toEqual([]);
});

test('where the browser can\'t go full screen, as on an iPhone, there\'s no full-screen button and F does nothing',async({page})=>{
 await withFull(page,false);const {errors}=await open(page);
 await expect(page.locator('#keys-intro [data-full-screen]')).toBeHidden();
 await begin(page);await page.keyboard.press('f');expect(await page.evaluate(()=>window.__full)).toBe(0);
 await page.keyboard.press('p');await expect(page.locator('#keys-paused [data-full-screen]')).toBeHidden();
 expect(errors).toEqual([]);
});

// Take the landing from whatever the world here offers.
const takeLanding=async page=>{const offers=(await view(page)).offers;await page.keyboard.press(String(offers.indexOf('land')+1));await page.clock.runFor(100);};
// Wildwake's first mine (docs/WILDWAKE.md, "The first mine"): back in an outpost's ring, 8 parts build its mine and 6
// its shield dome, each drawn by the pad and kept on the device. The mine digs its world's resource while the pilot is
// away, and climbing out there collects it, said and kept; the home card says what the mines have brought home.
test('an outpost\'s mine and dome: built in its ring from the hold, drawn, kept, and what the mine digs while you\'re away collected when you land',async({page})=>{
 allow(150000);
 await page.addInitScript(()=>{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');const at=new Date(Date.now()-36e5).toISOString();
  localStorage.setItem('seb-keys-home',JSON.stringify({version:1,home:{id:'corvane',name:'Corvane',chosen_at:at},outposts:{corvane:{tiers:{pad:at,beacon:at}}}}));}});
 const {errors}=await open(page);await begin(page);
 await takeLanding(page);
 let now=await landOut(page);await bearsIn(page,999);
 expect(now.scene.ground).toMatchObject({site:'outpost',mine:null,dome:false});
 const toSite=()=>page.evaluate(()=>{const f=window.SebKeysView.run.state.fight,w=f.walker;
  w.x=f.site.x+.5;w.z=f.site.z;w.y=window.SebKeysGround.groundAt(f.valley,w.x,w.z);w.vx=w.vz=0;});
 const fireUntil=async ok=>{await page.evaluate(()=>{window.SebKeysView.input.fire=true;});
  for(let i=0;i<30&&!(await page.evaluate(ok));i++){await toSite();await page.clock.runFor(100);}
  await page.evaluate(()=>{window.SebKeysView.input.fire=false;});};
 await toSite();await page.clock.runFor(100);
 await expect(page.locator('#keys-fight')).toHaveText(/ · your outpost: a mine takes 8 parts, 0 so far$/);
 // 8 parts build the mine.
 await page.evaluate(()=>{window.SebKeysView.run.state.salvage.parts=9;});await toSite();await page.clock.runFor(100);
 await expect(page.locator('#keys-fight')).toHaveText(/ · your outpost: hold (Fire|Space) to build its mine, for 8 parts$/);
 await fireUntil(()=>window.SebKeysView.run.state.fight.tiers.mine);
 await expect(page.locator('#keys-say')).toHaveText("Mine built on Corvane, for 8 parts. It digs vault bronze while you're away, about 1 an hour up to 24, and you collect it when you land here. Hold: 1 part · 0 paint pots.");
 await expect(page.locator('#keys-fight')).toHaveText(/ · your outpost: a shield dome takes 6 parts, 1 so far$/);
 await page.clock.runFor(100);now=await view(page);expect(now.scene.ground.mine).not.toBeNull();expect(now.scene.ground.dome).toBe(false);expect(now.score).toBe(0);
 // With reduced motion the drill head holds still.
 const turn=now.scene.ground.mine.turn;await page.clock.runFor(1000);expect((await view(page)).scene.ground.mine.turn).toBe(turn);
 let kept=JSON.parse(await page.evaluate(()=>localStorage.getItem('seb-keys-home')));
 expect(Object.keys(kept.outposts.corvane.tiers).sort()).toEqual(['beacon','mine','pad']);expect(kept.mines.corvane.store).toBe(0);
 // 6 more build its shield dome, and then there's nothing more to build there.
 await page.evaluate(()=>{window.SebKeysView.run.state.salvage.parts=6;});await toSite();
 await fireUntil(()=>window.SebKeysView.run.state.fight.tiers.dome);
 await expect(page.locator('#keys-say')).toHaveText("Shield dome built on Corvane, for 6 parts. It keeps bears off the mine while you're away. Hold: 0 parts · 0 paint pots.");
 await expect(page.locator('#keys-fight')).toHaveText(/ · your outpost: a deeper drill takes 12 vault bronze, 0 so far$/);
 await page.clock.runFor(100);expect((await view(page)).scene.ground.dome).toBe(true);
 kept=JSON.parse(await page.evaluate(()=>localStorage.getItem('seb-keys-home')));expect(kept.outposts.corvane.tiers.dome).toBeTruthy();
 // Five hours on, a new run lands there again: the mine and dome stand, and what the mine dug is collected and kept.
 await page.clock.setSystemTime(await page.evaluate(()=>Date.now()+5*36e5+6e4));
 await page.evaluate(()=>window.SebKeysView.again());await page.clock.runFor(100);
 await takeLanding(page);
 now=await landOut(page);expect(now.scene.ground).toMatchObject({site:'outpost',dome:true});expect(now.scene.ground.mine).not.toBeNull();
 await expect(page.locator('#keys-say')).toContainText('Your mine here has dug 5 vault bronze since you were last here. It\'s kept on this device.');
 kept=JSON.parse(await page.evaluate(()=>localStorage.getItem('seb-keys-home')));expect(kept.resources).toEqual({corvane:5});
 // The home card says what the mines have brought home.
 await page.keyboard.press('p');await page.locator('#keys-paused [data-open-home]').click();
 await expect(page.locator('#keys-home-mined')).toHaveText("Your mines have brought home 5 vault bronze from Corvane. It's kept on this device, and it's worth nothing outside the game.");
 expect(errors).toEqual([]);
});

// What resources build, part 2 (docs/WILDWAKE.md, "What resources build"): landing at an outpost with its mine and
// dome collects what the mine dug, and with 12 of that world's own resource banked its ring fits the deeper drill, drawn
// taller, kept, and digging deeper from then on.
test('a deeper drill is fitted in an outpost\'s ring from 12 of the world\'s own resource, just collected, and kept',async({page})=>{
 allow(150000);
 await page.addInitScript(()=>{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');const at=new Date(2026,9,21,6,0).toISOString();
  localStorage.setItem('seb-keys-home',JSON.stringify({version:1,home:{id:'corvane',name:'Corvane',chosen_at:at},outposts:{corvane:{tiers:{pad:at,beacon:at,mine:at,dome:at}}},
   mines:{corvane:{store:0,checked_at:at}},resources:{corvane:3}}));}});
 const {errors}=await open(page);await begin(page);await takeLanding(page);
 let now=await landOut(page);await bearsIn(page,999);
 await expect(page.locator('#keys-say')).toContainText('Your mine here has dug 10 vault bronze since you were last here.');
 expect(now.scene.ground.mine).toMatchObject({deep:false});
 const toSite=()=>page.evaluate(()=>{const f=window.SebKeysView.run.state.fight,w=f.walker;
  w.x=f.site.x+.5;w.z=f.site.z;w.y=window.SebKeysGround.groundAt(f.valley,w.x,w.z);w.vx=w.vz=0;});
 await toSite();await page.clock.runFor(100);
 await expect(page.locator('#keys-fight')).toHaveText(/ · your outpost: hold (Fire|Space) to fit its deeper drill, for 12 vault bronze$/);
 await page.evaluate(()=>{window.SebKeysView.input.fire=true;});
 for(let i=0;i<30&&!(await page.evaluate(()=>window.SebKeysView.run.state.fight.tiers.drill));i++){await toSite();await page.clock.runFor(100);}
 await page.evaluate(()=>{window.SebKeysView.input.fire=false;});
 await expect(page.locator('#keys-say')).toHaveText('Deeper drill fitted on Corvane, for 12 vault bronze. The mine now digs about 1.5 an hour, up to 48.');
 await expect(page.locator('#keys-fight')).toHaveText(/ · your outpost: a repair bay takes 10 vault bronze, 1 so far$/);
 await page.clock.runFor(100);now=await view(page);expect(now.scene.ground.mine).toMatchObject({deep:true});expect(now.score).toBe(0);
 const kept=JSON.parse(await page.evaluate(()=>localStorage.getItem('seb-keys-home')));
 expect(kept.outposts.corvane.tiers.drill).toBeTruthy();expect(kept.resources).toEqual({corvane:1});
 expect(errors).toEqual([]);
});

// What resources build, part 3 (docs/WILDWAKE.md, "What resources build"): an outpost's repair bay, built last in its
// ring from 10 of the world's own resource, drawn and kept; landing there again with a shield down mends one.
test('a repair bay is built in an outpost\'s ring from 10 of the world\'s resource, and landing there again mends a shield',async({page})=>{
 allow(150000);
 await page.addInitScript(()=>{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');const at=new Date(2026,9,21,15,0).toISOString();
  localStorage.setItem('seb-keys-home',JSON.stringify({version:1,home:{id:'corvane',name:'Corvane',chosen_at:at},outposts:{corvane:{tiers:{pad:at,beacon:at,mine:at,dome:at,drill:at}}},
   mines:{corvane:{store:0,checked_at:at}},resources:{corvane:9}}));}});
 const {errors}=await open(page);await begin(page);await takeLanding(page);
 let now=await landOut(page);await bearsIn(page,999);expect(now.scene.ground.bay).toBe(false);
 const toSite=()=>page.evaluate(()=>{const f=window.SebKeysView.run.state.fight,w=f.walker;
  w.x=f.site.x+.5;w.z=f.site.z;w.y=window.SebKeysGround.groundAt(f.valley,w.x,w.z);w.vx=w.vz=0;});
 // An hour's digging brought 1 more: 10 in all.
 await expect(page.locator('#keys-say')).toContainText('Your mine here has dug 1 vault bronze since you were last here.');
 await toSite();await page.clock.runFor(100);
 await expect(page.locator('#keys-fight')).toHaveText(/ · your outpost: hold (Fire|Space) to build its repair bay, for 10 vault bronze$/);
 await page.evaluate(()=>{window.SebKeysView.input.fire=true;});
 for(let i=0;i<30&&!(await page.evaluate(()=>window.SebKeysView.run.state.fight.tiers.bay));i++){await toSite();await page.clock.runFor(100);}
 await page.evaluate(()=>{window.SebKeysView.input.fire=false;});
 await expect(page.locator('#keys-say')).toHaveText('Repair bay built on Corvane, for 10 vault bronze. Each time you land here, it mends one of your shields.');
 await expect(page.locator('#keys-fight')).toHaveText(/ · your outpost, with its mine, dome, drill and repair bay$/);
 await page.clock.runFor(100);expect((await view(page)).scene.ground.bay).toBe(true);
 const kept=JSON.parse(await page.evaluate(()=>localStorage.getItem('seb-keys-home')));
 expect(kept.outposts.corvane.tiers.bay).toBeTruthy();expect(kept.resources||{}).toEqual({});
 // A new run, a shield down: landing there mends it.
 await page.evaluate(()=>window.SebKeysView.again());await page.clock.runFor(100);await takeLanding(page);
 await page.evaluate(()=>{window.SebKeysView.run.state.shields=1;});
 now=await landOut(page);expect(now.scene.ground.bay).toBe(true);
 await expect(page.locator('#keys-say')).toContainText("Your outpost's repair bay mended a shield: 2 of 3.");
 expect(await page.evaluate(()=>window.SebKeysView.run.state.shields)).toBe(2);
 expect(errors).toEqual([]);
});

// Showing a friend (docs/WILDWAKE.md, "Showing a friend"): the home card gives each outpost's code, with the pilot's
// name; a friend's code opened there shows their outpost at its world from the next run, theirs alone to change.
test('the home card gives an outpost\'s code to share, with the pilot\'s name and what is built there',async({page})=>{
 await page.addInitScript(()=>{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');const at=new Date(2026,9,21,6,0).toISOString();
  localStorage.setItem('seb-keys-home',JSON.stringify({version:1,home:{id:'corvane',name:'Corvane',chosen_at:at},outposts:{corvane:{tiers:{pad:at,beacon:at,mine:at}}},mines:{corvane:{store:0,checked_at:at}}}));
  localStorage.setItem('seb-keys-story',JSON.stringify({pilot:'Ash'}));}});
 const {errors}=await open(page);await begin(page);
 await page.keyboard.press('p');await page.locator('#keys-paused [data-open-home]').click();
 await page.locator('.keys-home-friends summary').click();
 const field=page.locator('[data-share="corvane"]');await expect(field).toHaveValue(/^POST1-/);
 expect(await page.evaluate(code=>window.SebKeysPostcode.decode(code),await field.inputValue()))
  .toEqual({world:'corvane',tiers:{mine:true,dome:false,drill:false,bay:false},pilot:'Ash'});
 await expect(page.locator('#keys-home-share-none')).toBeHidden();
 expect(errors).toEqual([]);
});
test('a friend\'s outpost code opened on the home card shows their outpost at its world from the next run, theirs to change, and can be forgotten',async({page})=>{
 allow(150000);
 const {errors}=await open(page);await begin(page);
 await page.keyboard.press('p');await page.locator('#keys-paused [data-open-home]').click();
 await page.locator('.keys-home-friends summary').click();
 await expect(page.locator('#keys-home-share-none')).toBeVisible();
 await page.locator('#keys-home-code').fill('POST1-NOTACODE');await page.locator('#keys-home-visit').click();
 await expect(page.locator('#keys-home-said')).toHaveText("That isn't an outpost's code. A code starts POST1-.");
 const code=await page.evaluate(()=>window.SebKeysPostcode.encode({world:'corvane',tiers:{mine:true,dome:true},pilot:'Ash'}));
 await page.locator('#keys-home-code').fill(code.toLowerCase());await page.locator('#keys-home-visit').click();
 await expect(page.locator('#keys-home-said')).toHaveText("Opened Ash's outpost on Corvane. Land there from your next run to see it. It's theirs: your visit can't change it.");
 await expect(page.locator('#keys-home-visits li span')).toHaveText(["Ash's outpost on Corvane"]);
 expect(JSON.parse(await page.evaluate(()=>localStorage.getItem('seb-keys-home'))).visits.corvane).toMatchObject({pilot:'Ash',tiers:{mine:true,dome:true,drill:false,bay:false}});
 await page.locator('#keys-home-skip').click();
 // The next run lands at the core: Ash's outpost stands there, built as their code says.
 await page.evaluate(()=>window.SebKeysView.again());await page.clock.runFor(100);await takeLanding(page);
 let now=await landOut(page);await bearsIn(page,999);
 expect(now.scene.ground).toMatchObject({site:'visit',dome:true});expect(now.scene.ground.mine).not.toBeNull();
 await expect(page.locator('#keys-say')).toContainText("This is Ash's outpost, from their code. It's theirs: your visit can't change it.");
 await expect(page.locator('#keys-fight')).toHaveText(/ · Ash's outpost: you're visiting$/);
 // Holding Fire in its ring builds nothing, and nothing of theirs is kept as yours.
 await page.evaluate(()=>{window.SebKeysView.run.state.salvage.parts=30;window.SebKeysView.input.fire=true;});
 for(let i=0;i<20;i++){await page.evaluate(()=>{const f=window.SebKeysView.run.state.fight,w=f.walker;w.x=f.site.x+.5;w.z=f.site.z;w.y=window.SebKeysGround.groundAt(f.valley,w.x,w.z);w.vx=w.vz=0;});await page.clock.runFor(100);}
 await page.evaluate(()=>{window.SebKeysView.input.fire=false;});
 expect(await page.evaluate(()=>window.SebKeysView.run.state.salvage.parts)).toBe(30);
 expect(JSON.parse(await page.evaluate(()=>localStorage.getItem('seb-keys-home'))).outposts||{}).toEqual({});
 // Forgotten on the home card.
 await page.keyboard.press('p');await page.locator('#keys-paused [data-open-home]').click();
 await page.locator('.keys-home-friends').evaluate(d=>{d.open=true;});await page.locator('[data-forget="corvane"]').click();
 await expect(page.locator('#keys-home-said')).toHaveText("Forgotten: Ash's outpost on Corvane.");
 expect(JSON.parse(await page.evaluate(()=>localStorage.getItem('seb-keys-home'))).visits).toEqual({});
 expect(errors).toEqual([]);
});

// Step 7, part 2: at a friend's outpost the bears head for it. Let through, they do no harm but are counted; turned,
// the outpost holds. It's in this run only.
test('at a friend\'s outpost the bears head for it: one that gets through does no harm but is counted, and once all have come it\'s said whether it held',async({page})=>{
 allow(150000);
 await page.addInitScript(()=>{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');
  localStorage.setItem('seb-keys-home',JSON.stringify({version:1,visits:{corvane:{tiers:{mine:true},pilot:'Ash',at:new Date(2026,9,21,6,0).toISOString()}}}));}});
 const {errors}=await open(page);await begin(page);await takeLanding(page);
 await landOut(page);await bearsIn(page,999);
 await expect(page.locator('#keys-fight')).toHaveText(/ · Ash's outpost: you're visiting$/);
 // The first bear comes in round the outpost and heads for it, not for the pilot standing by the ship.
 await bearsIn(page,0);await page.clock.runFor(100);
 await expect(page.locator('#keys-say')).toContainText("A bear is heading for Ash's outpost. Turn it before it gets there");
 const gap=()=>page.evaluate(()=>{const f=window.SebKeysView.run.state.fight,b=f.pack.bears[0];return Math.hypot(b.x-f.site.x,b.z-f.site.z);});
 const was=await gap();await page.clock.runFor(1500);expect(await gap()).toBeLessThan(was-2);
 // It gets through: no shield is lost. With no more to come, the defence is said.
 const shields=await page.evaluate(()=>window.SebKeysView.run.state.shields);
 await page.evaluate(()=>{const f=window.SebKeysView.run.state.fight,b=f.pack.bears[0],G=window.SebKeysGround;
  f.pack.come=G.PROWL.all[G.tier(f.level)];b.x=f.site.x+1;b.z=f.site.z;b.dazed=0;});
 await page.clock.runFor(200);
 await expect(page.locator('#keys-say')).toContainText("Ash's outpost held: 0 bears turned, 1 got through.");
 await expect(page.locator('#keys-fight')).toHaveText(/ · Ash's outpost: you're visiting · 1 through · held$/);
 expect(await page.evaluate(()=>window.SebKeysView.run.state.shields)).toBe(shields);
 expect(JSON.parse(await page.evaluate(()=>localStorage.getItem('seb-keys-home'))).visits.corvane).toMatchObject({pilot:'Ash',tiers:{mine:true}});
 expect(errors).toEqual([]);
});

// Wildwake's home sector, step 5 (docs/WILDWAKE.md, "Outposts"): a landing's valley has a level site, a ring of
// light, where 4 parts from the hold build an outpost's pad and beacon. It's kept on this device by the world's exact
// id, and it's there the next time the pilot lands.
test('a landing\'s level site: the ring says what an outpost takes, 4 parts in the hold build its pad and beacon there, and it\'s still there on the next landing',async({page})=>{
 allow(150000);
 const {errors,asked}=await open(page);await begin(page);
 await pressLand(page);await page.clock.runFor(100);
 let now=await landOut(page);await bearsIn(page,999);
 expect(now.scene.ground.site).toBe('ring');
 // Standing in the ring with nothing in the hold: what it takes.
 const toSite=()=>page.evaluate(()=>{const f=window.SebKeysView.run.state.fight,w=f.walker;
  w.x=f.site.x+.5;w.z=f.site.z;w.y=window.SebKeysGround.groundAt(f.valley,w.x,w.z);w.vx=w.vz=0;});
 await toSite();await page.clock.runFor(100);
 await expect(page.locator('#keys-fight')).toHaveText(/ · a pad and beacon here take 4 parts from the hold: 0 parts so far$/);
 // With 4 parts in the hold, holding Fire there builds it.
 await page.evaluate(()=>{window.SebKeysView.run.state.salvage.parts=4;});await toSite();await page.clock.runFor(100);
 await expect(page.locator('#keys-fight')).toHaveText(/ · hold (Fire|Space) in the ring to build a pad and beacon, for 4 parts$/);
 await page.evaluate(()=>{window.SebKeysView.input.fire=true;});
 for(let i=0;i<30&&!(await page.evaluate(()=>window.SebKeysView.run.state.fight.outpost));i++){await toSite();await page.clock.runFor(100);}
 await page.evaluate(()=>{window.SebKeysView.input.fire=false;});
 await expect(page.locator('#keys-say')).toHaveText("Outpost built: a pad and beacon on Corvane, for 4 parts. It's kept on this device, and it'll be here when you land again. Hold: 0 parts · 0 paint pots.");
 await expect(page.locator('#keys-fight')).toHaveText(/ · your outpost: a mine takes 8 parts, 0 so far$/);
 await page.clock.runFor(100);now=await view(page);expect(now.scene.ground.site).toBe('outpost');expect(now.score).toBe(0);
 const kept=JSON.parse(await page.evaluate(()=>localStorage.getItem('seb-keys-home')));
 expect(Object.keys(kept.outposts)).toEqual(['corvane']);expect(Object.keys(kept.outposts.corvane.tiers).sort()).toEqual(['beacon','pad']);
 // A new run, landing there again: the outpost stands from the start.
 await page.evaluate(()=>window.SebKeysView.again());await page.clock.runFor(100);
 await pressLand(page);await page.clock.runFor(100);
 now=await landOut(page);expect(now.scene.ground.site).toBe('outpost');
 expect(await page.evaluate(()=>window.SebKeysView.run.state.fight.outpost)).toBe(true);
 expect(asked).toEqual([]);
 expect(errors).toEqual([]);
});

// Codex on #420: a browser that blocks sound until someone clicks, taps or presses a key won't let a controller's
// button start it. Started from the controller alone, the game says so, and the first click, tap or key starts it.
test('started from a controller alone, sound that the browser keeps waiting says so, and the first key starts it',async({page})=>{
 allow(90000);
 // The browser's sound, held back as an autoplay block holds it: it starts only after someone clicks, taps or presses.
 // (A headless browser counts every page as already used, so the gesture is tracked here: a real key, click or tap.)
 await page.addInitScript(()=>{const Real=window.AudioContext;if(!Real)return;let used=false;
  for(const t of ['keydown','pointerdown','touchend'])addEventListener(t,e=>{if(e.isTrusted)used=true;},true);
  window.AudioContext=class extends Real{constructor(){super();super.suspend();}resume(){return used?super.resume():Promise.resolve();}};});
 await withPad(page);const {errors}=await open(page);await page.clock.runFor(100);
 await padPress(page,'cross');await padPress(page,'cross');await expect(page.locator('#keys-home')).toBeVisible();
 await padPress(page,'circle');await page.waitForFunction(()=>window.SebKeysView.state().started);
 await page.clock.runFor(1000);
 expect((await view(page)).sound).toMatchObject({on:true,started:true,context:'suspended'});
 await expect(page.locator('#keys-say')).toContainText('Sound is waiting for a click, a tap or a key.');
 // A key starts it.
 await page.keyboard.press('Shift');await page.clock.runFor(300);
 await expect.poll(async()=>(await view(page)).sound.context).toBe('running');
 expect(errors).toEqual([]);
});

// Sidearms, step 4 (docs/WILDWAKE.md, "Sidearms"): the sidearm drawn in the hand in place of the cutter while it's the
// one in use, the cutter back for a cache in reach; the one carried down from the hangar; from behind too.
test('on foot the sidearm carried down is drawn in the hand, the cutter comes up for a cache in reach, and with reduced motion it fires without a kick',async({page})=>{
 allow(120000);
 await page.addInitScript(()=>{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');
  localStorage.setItem('seb-keys-home',JSON.stringify({version:1,sidearms:['scatter']}));}});
 const {errors}=await open(page);
 await page.evaluate(()=>localStorage.setItem('seb-keys-sidearm',window.SebKeysKit.encode({frame:'scatter',colour:'#ffaa33',name:'Thistle'})));
 await begin(page);await pressLand(page);await page.clock.runFor(100);
 let now=await landOut(page);await bearsIn(page,999);await page.clock.runFor(100);
 now=await view(page);expect(now.scene.ground).toMatchObject({inHand:'sidearm',sidearm:'scatter',tool:true,hand:true,kick:0});
 // Fired: the volley's moment reaches the model; with reduced motion it doesn't kick.
 await page.keyboard.down(' ');await page.clock.runFor(120);await page.keyboard.up(' ');
 now=await view(page);expect(now.fight.shots).toBeGreaterThan(0);expect(now.scene.ground.kick).toBe(0);
 expect(await page.evaluate(()=>Number.isFinite(window.SebKeysView.run.state.fight.gun.shotAt))).toBe(true);
 // A cache in reach: the cutter comes up.
 await page.evaluate(()=>{const f=window.SebKeysView.run.state.fight,w=f.walker,c=f.caches.find(c=>!c.open),d=Math.hypot(c.x-w.x,c.z-w.z);
  w.x=c.x-(c.x-w.x)/d*3;w.z=c.z-(c.z-w.z)/d*3;w.y=window.SebKeysGround.groundAt(f.valley,w.x,w.z);w.yaw=Math.atan2(c.x-w.x,-(c.z-w.z));w.pitch=-.3;w.vx=w.vz=0;});
 now=await until(page,s=>s.scene.ground.inHand==='cutter');expect(now.scene.ground).toMatchObject({inHand:'cutter',sidearm:null,hand:true});
 // From behind, the figure holds it too.
 await page.evaluate(()=>{const f=window.SebKeysView.run.state.fight,w=f.walker;w.yaw+=Math.PI;});
 // Turned away from the cache, the sidearm comes back at once: so it waits on the view having changed too.
 await page.keyboard.press('v');now=await until(page,s=>s.scene.ground.inHand==='sidearm'&&s.scene.ground.footView==='behind');
 expect(now.scene.ground).toMatchObject({footView:'behind',inHand:'sidearm',sidearm:'scatter'});
 expect(errors).toEqual([]);
});

// Sidearms, PR 2 (docs/WILDWAKE.md, "Sidearms: weapons on foot"): Fire with nothing for the cutter shoots the
// sidearm, its bolts drawn in flight; a crate in the valley arms the pilot, kept on the device; Q, Swap or △ swaps back.
test('on foot, Fire shoots the sidearm at a bear out of the beam\'s reach; a crate arms the pilot with a frame kept on the device, and Q or Swap swaps back',async({page})=>{
 allow(120000);
 const {errors}=await open(page);await begin(page);
 await pressLand(page);await page.clock.runFor(100);
 let now=await landOut(page);expect(now.fight.arms).toEqual({using:'carried',frame:'pistol',found:null});
 await expect(page.locator('#keys-swap')).toBeHidden();
 // A bear 20 metres in front, beyond the beam: Space shoots it, two bolts, a bull for 50 points.
 await bearsIn(page,.1);now=await until(page,s=>s.fight.pack.come===1);
 await page.evaluate(()=>{const f=window.SebKeysView.run.state.fight,w=f.walker,b=f.pack.bears[0],G=window.SebKeysGround;f.pack.next=Infinity;
  b.x=w.x+Math.sin(w.yaw)*20;b.z=w.z-Math.cos(w.yaw)*20;b.y=G.height(f.valley,b.x,b.z);b.dazed=1e9;
  w.pitch=Math.atan2(b.y+G.SHOT.body-(w.y+G.WALK.eye),20);for(const c of f.caches)c.open=true;});
 const before=(await view(page)).score;
 // Each bolt that finds the bear flashes a cross on the crosshair for a moment: white for a hit, amber for the hit
 // that turns it. The windows are brief, so they're watched a frame at a time from inside the page, white then amber.
 const crossed=page.evaluate(()=>new Promise(resolve=>{const seen=[];const step=()=>{
  const h=window.SebKeysView.state().hitmark;
  if(h.shown&&seen[seen.length-1]!==h.turn)seen.push(h.turn);
  if(seen.length>=2)resolve(seen);else requestAnimationFrame(step);};requestAnimationFrame(step);}));
 await page.keyboard.down(' ');await page.clock.runFor(120);now=await view(page);
 expect(now.fight.shots).toBeGreaterThan(0);expect(now.scene.ground.shots).toBe(now.fight.shots);
 now=await until(page,s=>s.score===before+50);await page.keyboard.up(' ');
 expect(await crossed).toEqual([false,true]);
 expect(now.score).toBe(before+50);expect(now.fight.pack.bears).toEqual([]);
 await expect(page.locator('#keys-say')).toHaveText('Two hits from the sidearm turn a bear into a bull.');
 expect(unheard(now.sound,['fire','hitmark','bull'])).toEqual([]);
 // Once the moment is past, the cross has faded from the crosshair.
 await page.clock.runFor(500);now=await view(page);expect(now.hitmark.shown).toBe(false);
 // One bear turned and another only hit in the same step: the cross is amber, never hidden by the white one.
 const both=page.evaluate(()=>new Promise(resolve=>{const run=window.SebKeysView.run,step=run.step;
  run.step=(...a)=>{const out=step(...a);run.step=step;
   run.state.events.push({kind:'tagged',bear:'a',hits:2,need:2},{kind:'tagged',bear:'b',hits:1,need:2});return out;};
  const look=()=>{const h=window.SebKeysView.state().hitmark;if(h.shown)resolve(h.turn);else requestAnimationFrame(look);};requestAnimationFrame(look);}));
 await page.clock.runFor(200);expect(await both).toBe(true);
 // A crate, set down just ahead and walked into: a found frame in hand, kept on the device.
 await page.evaluate(()=>{const f=window.SebKeysView.run.state.fight,w=f.walker,G=window.SebKeysGround;
  const x=w.x+Math.sin(w.yaw)*2,z=w.z-Math.cos(w.yaw)*2;f.crate={id:'crate',frame:'scatter',x,y:G.groundAt(f.valley,x,z),z,r:G.CRATE.r,turn:0,taken:false};});
 await page.clock.runFor(100);expect((await view(page)).scene.ground.crate).toBe(true);
 await page.keyboard.down('w');now=await until(page,s=>s.fight.crate&&s.fight.crate.taken);await page.keyboard.up('w');
 expect(now.fight.arms).toEqual({using:'found',frame:'scatter',found:'scatter'});expect(now.kit.found).toEqual(['scatter']);
 expect(now.scene.ground.crate).toBe(false);
 await expect(page.locator('#keys-say')).toHaveText(/^A sidearm crate: a Scatter, yours to carry down from now on\. It's in your hand\. (Q|Swap) swaps back to the one you carried down\.$/);
 // On a touch screen, Swap shows beside Jets.
 if(await page.evaluate(()=>matchMedia('(pointer: coarse)').matches)){await expect(page.locator('#keys-swap')).toBeVisible();expect((await page.locator('#keys-swap').boundingBox()).height).toBeGreaterThanOrEqual(44);
  await page.locator('#keys-swap').tap();await page.clock.runFor(60);expect((await view(page)).fight.arms.frame).toBe('pistol');
  await page.locator('#keys-swap').tap();await page.clock.runFor(60);
  // With a finger held on the walk stick, a second finger on Swap still swaps, and again (Seb, 11 November: a browser
  // makes no click for a tap while another finger is down).
  const touch=await page.context().newCDPSession(page),stick=await page.locator('.pad-stick').first().boundingBox(),sw=await page.locator('#keys-swap').boundingBox();
  const held={x:stick.x+stick.width/2,y:stick.y+stick.height*.3,id:1};
  await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[held]});
  for(const [i,frame] of ['pistol','scatter'].entries()){
   const tap={x:sw.x+sw.width/2,y:sw.y+sw.height/2,id:2+i};
   await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[held,tap]});
   await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[tap]});
   await page.clock.runFor(60);expect((await view(page)).fight.arms.frame).toBe(frame);
  }
  await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.clock.runFor(60);}
 expect(JSON.parse(await page.evaluate(()=>localStorage.getItem('seb-keys-home'))).sidearms).toEqual(['scatter']);
 // Q swaps back, and again.
 await page.keyboard.press('q');await page.clock.runFor(60);expect((await view(page)).fight.arms.frame).toBe('pistol');
 await expect(page.locator('#keys-say')).toHaveText('Your Pistol.');
 await page.keyboard.press('q');await page.clock.runFor(60);expect((await view(page)).fight.arms.frame).toBe('scatter');
 // The next run carries the scatter's frame as found.
 await page.evaluate(()=>window.SebKeysView.again());await page.clock.runFor(200);
 expect((await view(page)).kit.found).toEqual(['scatter']);
 expect(errors).toEqual([]);
});

test('with a controller in hand on foot, △ swaps sidearms once one is found, and says so with △',async({page})=>{
 allow(90000);
 await withPad(page);const {errors}=await open(page);await begin(page);
 await pressLand(page);await page.clock.runFor(100);await landOut(page);
 // △ with nothing found swaps nothing.
 await padPress(page,'triangle');expect((await view(page)).fight.arms.frame).toBe('pistol');
 await page.evaluate(()=>{const f=window.SebKeysView.run.state.fight,w=f.walker,G=window.SebKeysGround;
  const x=w.x+Math.sin(w.yaw)*2,z=w.z-Math.cos(w.yaw)*2;f.crate={id:'crate',frame:'lance',x,y:G.groundAt(f.valley,x,z),z,r:G.CRATE.r,turn:0,taken:false};});
 await padAxes(page,[0,-1,0,0]);await until(page,s=>s.fight.crate&&s.fight.crate.taken);await padAxes(page,[0,0,0,0]);
 await expect(page.locator('#keys-say')).toHaveText(/△ swaps back to the one you carried down\.$/);
 await padPress(page,'triangle');expect((await view(page)).fight.arms.frame).toBe('pistol');
 await padPress(page,'triangle');expect((await view(page)).fight.arms.frame).toBe('lance');
 expect(errors).toEqual([]);
});

// Story PR 1 (docs/WILDWAKE.md, "The story"): the first card tells the premise, and the pilot's name, saved in the
// logbook, is said in the lines from then on, with their home world's name.
test('the first card tells why you fly; a name saved in the logbook is kept, and the chapters say it and the home world',async({page})=>{
 allow(60000);
 const {errors}=await open(page);
 await expect(page.locator('#keys-intro .keys-premise')).toContainText('URSA');await expect(page.locator('#keys-intro .keys-premise')).toContainText('Starherd');
 await begin(page);await page.locator('#keys-pause').click();await page.clock.runFor(100);
 await page.locator('#keys-paused [data-open-logbook], #keys-intro [data-open-logbook], [data-open-logbook]').first().evaluate(b=>b.click());
 const name=page.locator('#keys-pilot-name');await expect(name).toBeVisible();expect((await name.boundingBox()).height).toBeGreaterThanOrEqual(44);
 await name.fill('  Ash <b>Vane</b> ');await page.locator('#keys-pilot button[type=submit]').click();
 await expect(name).toHaveValue('Ash bVaneb');await expect(page.locator('#keys-pilot-said')).toHaveText("Saved. You're Ash bVaneb.");
 await name.fill('Ash Vane');await name.press('Enter');await expect(page.locator('#keys-pilot-said')).toHaveText("Saved. You're Ash Vane.");
 // The first chapter now names the pilot, and the home world (or home, with none chosen).
 await page.locator('#keys-logbook-chapters button',{hasText:'The last transmission'}).click();
 await expect(page.locator('#keys-logbook-page')).toContainText('Your navigation core is cracked, Ash Vane,');
 const home=(await page.evaluate(()=>window.SebKeysView.home()))?.home?.name||'home';
 await expect(page.locator('#keys-logbook-page')).toContainText("You'll work out of "+home+' for now.');
 expect(JSON.parse(await page.evaluate(()=>localStorage.getItem('seb-keys-story'))).pilot).toBe('Ash Vane');
 expect((await page.evaluate(()=>window.SebKeysView.story())).pilot).toBe('Ash Vane');
 expect(errors).toEqual([]);
});

// Codex on #428: a story kept from before the convoy thread is caught up from the home record, as a freighter already
// freed is never offered again; and an opening with no Long Haul to fly asks for nothing that isn't there.
test('an old story is caught up from the home record: the convoy chapters are new in the logbook, kept, and not said over a run; with no home, the opening asks for no Long Haul',async({page})=>{
 allow(60000);
 await page.addInitScript(()=>{try{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');
  localStorage.setItem('seb-keys-story',JSON.stringify({start:2,missions:3,unlocked:['cold'],read:['cold']}));
  localStorage.setItem('seb-keys-home',JSON.stringify({version:1,freighter:{seams_open:[0,1,2,3,4,5],done:true},outposts:{dellin:{tiers:{pad:'2026-11-06T22:00:00Z',beacon:'2026-11-06T22:00:00Z'}}}}));}}catch(_){}});
 const {errors}=await open(page);
 const s=await page.evaluate(()=>window.SebKeysView.story());
 expect(s.unlocked).toEqual(['cold','survivor','convoy','beacon']);expect(s.unread).toEqual(['survivor','convoy','beacon']);expect(s.said).toEqual([]);
 expect(s.counts).toMatchObject({haul:6,convoy:1,built:1});
 await expect(page.locator('[data-open-logbook] .keys-new').first()).toHaveText('3 new');
 expect(JSON.parse(await page.evaluate(()=>localStorage.getItem('seb-keys-story'))).unlocked).toEqual(['cold','survivor','convoy','beacon']);
 // The convoy chapter knows a beacon is lit, so it doesn't ask for one.
 await page.locator('[data-open-logbook]').first().click();
 await page.locator('#keys-logbook-chapters button',{hasText:'The convoy'}).click();
 await expect(page.locator('#keys-logbook-page')).toContainText("Wren's already keeping your beacon lit.");
 await expect(page.locator('#keys-logbook-page')).not.toContainText('build one');
 // With no home chosen, the opening has no Long Haul to send the pilot to.
 await page.locator('#keys-logbook-chapters button',{hasText:'The last transmission'}).click();
 await expect(page.locator('#keys-logbook-page')).toContainText('too faint to follow yet');
 await expect(page.locator('#keys-logbook-page')).not.toContainText('Crack her seams');
 expect(errors).toEqual([]);
});

// Wildwake step 5b (docs/WILDWAKE.md, "Storm landings"): the hangar's Fitting tab, the fitting kept for the next
// launch, the run flying with it, and a severe world's landing open only to it.
test('the hangar fits the heat shield once it\'s freed; the next run flies slower with it and can land on a severe world',async({page})=>{
 allow(120000);
 await page.addInitScript(()=>{try{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');
  localStorage.setItem('seb-keys-home',JSON.stringify({version:1,freighter:{seams_open:[0,1,2,3,4,5],done:true},components:['heat_shield']}));}}catch(_){}});
 const {errors}=await open(page);
 await page.locator('#keys-intro [data-open-hangar]').click();await page.locator('#keys-hangar-tab-fitting').click();
 const std=page.locator('[data-fitting="standard"]'),hot=page.locator('[data-fitting="heat_shield"]'),vanes=page.locator('[data-fitting="trim_vanes"]');
 await expect(std).toHaveAttribute('aria-pressed','true');await expect(hot).toBeEnabled();await expect(vanes).toBeDisabled();await expect(vanes).toContainText('Made from 16 of what your mines and veins dig.');
 expect((await hot.boundingBox()).height).toBeGreaterThanOrEqual(44);
 await expect(hot).toContainText('Land on severe and tempest worlds');await expect(hot).toContainText('Turn 15% slower');
 await hot.click();await expect(hot).toHaveAttribute('aria-pressed','true');await expect(std).toHaveAttribute('aria-pressed','false');
 await expect(page.locator('#keys-hangar-say')).toHaveText('Fitted: Heat shield. It applies from your next launch.');
 expect(JSON.parse(await page.evaluate(()=>localStorage.getItem('seb-keys-home'))).fitted).toEqual(['heat_shield']);
 await page.locator('#keys-hangar-close').click();
 // The run flies with it: slower turning, and a severe world offers a landing.
 await begin(page);
 const fly=await page.evaluate(()=>{const r=window.SebKeysView.run.state;return {turn:r.flight.fly.turn,standard:window.SebKeysRules.FLY.turn,storm:r.stormLanding};});
 expect(fly.storm).toBe(true);expect(fly.turn).toBeCloseTo(fly.standard*.85,6);
 const severe=await page.evaluate(()=>{const g=window.SebKeysView.run.state.flight.galaxy;const s=g.systems.find(s=>s.storm&&s.storm.level>=3&&!s.port&&!s.uncharted);return s?s.index:null;});
 expect(severe).not.toBeNull();
 const now=await goTo(page,severe);expect(now.offers).toContain('land');
 // Back to the standard Taurus: the next run can't land there.
 await page.keyboard.press('p');await page.locator('#keys-paused [data-open-hangar]').click();await page.locator('#keys-hangar-tab-fitting').click();
 await std.click();await expect(page.locator('#keys-hangar-say')).toHaveText('No fitting: the standard Taurus. It applies from your next launch.');
 expect((await page.evaluate(()=>window.SebKeysView.run.state.stormLanding))).toBe(true);
 expect(errors).toEqual([]);
});

// What resources build (docs/WILDWAKE.md, "What resources build"): trim vanes are made in the Fitting tab from 16 of
// what the mines have dug, from any worlds, the largest piles first; then fitted, and the next run flies with them. Short
// of 16 the button waits and says what to do; a device that won't keep it spends nothing.
test('trim vanes are made in the Fitting tab from 16 of what the mines dug, then fitted, and the next run turns faster with them',async({page})=>{
 allow(120000);
 await page.addInitScript(()=>{try{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');
  localStorage.setItem('seb-keys-home',JSON.stringify({version:1,resources:{corvane:10,elthera:4}}));}}catch(_){}});
 const {errors}=await open(page);
 await page.locator('#keys-intro [data-open-hangar]').click();await page.locator('#keys-hangar-tab-fitting').click();
 const vanes=page.locator('[data-fitting="trim_vanes"]'),make=page.locator('[data-make="trim_vanes"]');
 // 14 dug: not enough yet.
 await expect(vanes).toBeDisabled();await expect(make).toBeDisabled();
 await expect(page.locator('#keys-hangar-make-trim_vanes-says')).toHaveText('Trim vanes take 16 of what your mines and veins have dug, from any worlds. You have 14: dig a vein with the cutter, or build a mine at an outpost and collect what it digs.');
 // Two more dug, from another world: made, from the largest piles first.
 await page.locator('#keys-hangar-close').click();
 await page.evaluate(()=>{const h=JSON.parse(localStorage.getItem('seb-keys-home'));h.resources.sunmere=3;localStorage.setItem('seb-keys-home',JSON.stringify(h));});
 await page.locator('#keys-intro [data-open-hangar]').click();await page.locator('#keys-hangar-tab-fitting').click();
 await expect(page.locator('#keys-hangar-make-trim_vanes-says')).toHaveText('Trim vanes take 16 of what your mines and veins have dug, from any worlds. You have 17.');
 expect((await make.boundingBox()).height).toBeGreaterThanOrEqual(44);
 await make.click();
 await expect(page.locator('#keys-hangar-say')).toHaveText('Made trim vanes from 16 of what your mines and veins dug. Fit them here: they apply from your next launch.');
 await expect(make).toHaveCount(0);await expect(vanes).toBeEnabled();await expect(vanes).toBeFocused();
 let kept=JSON.parse(await page.evaluate(()=>localStorage.getItem('seb-keys-home')));
 expect(kept.components).toEqual(['trim_vanes']);expect(kept.resources).toEqual({sunmere:1});
 // Fitted, the next run turns faster with them.
 await vanes.click();await expect(vanes).toHaveAttribute('aria-pressed','true');
 await page.locator('#keys-hangar-close').click();await begin(page);
 const fly=await page.evaluate(()=>({turn:window.SebKeysView.run.state.flight.fly.turn,standard:window.SebKeysRules.FLY.turn}));
 expect(fly.turn).toBeCloseTo(fly.standard*1.15,6);
 expect(errors).toEqual([]);
});
// The rover's fittings (static/keys/rover.js, KIT): made in the Fitting tab under "For the rover", from what the mines
// and veins dug, each once, taking no fitting place; the next landing's rover has them.
test('the rover\'s fittings are made in the Fitting tab, each once, and the next landing\'s rover has them',async({page})=>{
 allow(120000);
 await page.addInitScript(()=>{try{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');
  localStorage.setItem('seb-keys-home',JSON.stringify({version:1,resources:{corvane:30,elthera:20}}));}}catch(_){}});
 const {errors}=await open(page);
 await page.locator('#keys-intro [data-open-hangar]').click();await page.locator('#keys-hangar-tab-fitting').click();
 await expect(page.locator('#keys-hangar-panel h3')).toHaveText('For the rover');
 const tyres=page.locator('[data-make="rover_tyres"]');
 await expect(page.locator('#keys-hangar-make-rover_tyres-says')).toHaveText('Wide tyres: The rover drives a quarter faster and climbs steeper ground. Made from 24 of what your mines and veins have dug, from any worlds. You have 50.');
 expect((await tyres.boundingBox()).height).toBeGreaterThanOrEqual(44);
 await tyres.click();
 await expect(page.locator('#keys-hangar-say')).toHaveText("Made the wide tyres from 24 of what your mines and veins dug. It's on the rover from your next landing.");
 await expect(tyres).toHaveCount(0);await expect(page.locator('#keys-hangar-make-rover_tyres-says')).toHaveText('Wide tyres: built. The rover drives a quarter faster and climbs steeper ground.');
 await expect(page.locator('#keys-hangar-make-rover_tyres-says')).toBeFocused();
 // 26 left: the long-range scanner (20) can be made, the bigger bed too (20), but not both.
 await page.locator('[data-make="rover_scanner"]').click();await expect(page.locator('[data-make="rover_bed"]')).toBeDisabled();
 if(process.env.SHOTS){await page.locator('#keys-hangar-panel h3').scrollIntoViewIfNeeded();await page.screenshot({path:`${process.env.SHOTS}/${test.info().project.name}-rover-kit.png`});}
 const kept=JSON.parse(await page.evaluate(()=>localStorage.getItem('seb-keys-home')));
 expect(kept.components).toEqual(['rover_tyres','rover_scanner']);expect(kept.fitted||[]).toEqual([]);
 // Landed, the rover has them.
 await page.locator('#keys-hangar-close').click();await begin(page);
 await pressLand(page);await page.clock.runFor(100);
 await page.evaluate(()=>{const r=window.SebKeysView.run.state,b=r.fight.beacon,s=r.flight.ship;
  Object.assign(s,{x:b.x+b.nx*3,y:b.y+b.ny*3,z:b.z+b.nz*3,vx:-b.nx*80,vy:-b.ny*80,vz:-b.nz*80});
  s.yaw=Math.atan2(-b.nx,b.nz);s.pitch=Math.max(-1.15,Math.min(1.15,Math.asin(-b.ny)));});
 await until(page,s=>s.fight.phase==='down');await landingAt(page,LAND_OUT);await until(page,s=>s.fight.phase==='ground');
 expect(await page.evaluate(()=>window.SebKeysView.run.state.fight.rover.kit)).toEqual({built:['rover_scanner','rover_tyres'],most:12,speed:23,climb:1.6,reach:80});
 expect(errors).toEqual([]);
});
// From the review of #539: a fitting made mid-run, at the hangar opened from the pause card, is on the rover from the
// next landing, as the hangar says.
test('a rover fitting made mid-run from the pause card is on the rover at the next landing',async({page})=>{
 allow(120000);
 await page.addInitScript(()=>{try{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');
  localStorage.setItem('seb-keys-home',JSON.stringify({version:1,resources:{corvane:30}}));}}catch(_){}});
 const {errors}=await open(page);await begin(page);
 await page.keyboard.press('p');await page.locator('#keys-paused [data-open-hangar]').click();await page.locator('#keys-hangar-tab-fitting').click();
 await page.locator('[data-make="rover_scanner"]').click();
 await expect(page.locator('#keys-hangar-say')).toHaveText("Made the long-range scanner from 20 of what your mines and veins dug. It's on the rover from your next landing.");
 await page.locator('#keys-hangar-close').click();await page.locator('#keys-resume').click();
 await pressLand(page);await page.clock.runFor(100);
 await page.evaluate(()=>{const r=window.SebKeysView.run.state,b=r.fight.beacon,s=r.flight.ship;
  Object.assign(s,{x:b.x+b.nx*3,y:b.y+b.ny*3,z:b.z+b.nz*3,vx:-b.nx*80,vy:-b.ny*80,vz:-b.nz*80});
  s.yaw=Math.atan2(-b.nx,b.nz);s.pitch=Math.max(-1.15,Math.min(1.15,Math.asin(-b.ny)));});
 await until(page,s=>s.fight.phase==='down');await landingAt(page,LAND_OUT);await until(page,s=>s.fight.phase==='ground');
 expect(await page.evaluate(()=>window.SebKeysView.run.state.fight.rover.kit.reach)).toBe(80);
 expect(errors).toEqual([]);
});
test('trim vanes the device won\'t keep are not made, and nothing is spent',async({page})=>{
 await page.addInitScript(()=>{try{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');
  localStorage.setItem('seb-keys-home',JSON.stringify({version:1,resources:{corvane:20}}));}}catch(_){}
  const real=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='seb-keys-home')throw new Error('QuotaExceededError');return real.call(this,k,v);};});
 const {errors}=await open(page);
 await page.locator('#keys-intro [data-open-hangar]').click();await page.locator('#keys-hangar-tab-fitting').click();
 await page.locator('[data-make="trim_vanes"]').click();
 await expect(page.locator('#keys-hangar-say')).toHaveText("This device couldn't keep it, so nothing was spent.");
 await expect(page.locator('[data-fitting="trim_vanes"]')).toBeDisabled();
 await expect(page.locator('#keys-hangar-make-trim_vanes-says')).toHaveText('Trim vanes take 16 of what your mines and veins have dug, from any worlds. You have 20.');
 expect(JSON.parse(await page.evaluate(()=>localStorage.getItem('seb-keys-home'))).resources).toEqual({corvane:20});
 expect(errors).toEqual([]);
});

// Codex on #429: a fitting the device refuses to keep holds for the visit, is said so and is tried again; and choosing
// one from the keyboard keeps focus on it.
test('a fitting the device won\'t keep still flies this visit, says so, and is kept once the device allows it; the keyboard keeps its place',async({page})=>{
 allow(90000);
 await page.addInitScript(()=>{try{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');
  localStorage.setItem('seb-keys-home',JSON.stringify({version:1,freighter:{seams_open:[0,1,2,3,4,5],done:true},components:['heat_shield']}));}}catch(_){}
  const real=Storage.prototype.setItem;window.__blockHome=true;
  Storage.prototype.setItem=function(k,v){if(window.__blockHome&&k==='seb-keys-home')throw new Error('QuotaExceededError');return real.call(this,k,v);};});
 const {errors}=await open(page);
 await page.locator('#keys-intro [data-open-hangar]').click();await page.locator('#keys-hangar-tab-fitting').click();
 const hot=page.locator('[data-fitting="heat_shield"]');
 await hot.focus();await page.keyboard.press('Enter');
 await expect(hot).toHaveAttribute('aria-pressed','true');await expect(hot).toBeFocused();
 await expect(page.locator('#keys-hangar-say')).toHaveText("Fitted: Heat shield. This device couldn't keep it, so it holds for this visit and will be kept when the device allows.");
 expect(JSON.parse(await page.evaluate(()=>localStorage.getItem('seb-keys-home'))).fitted||[]).toEqual([]);
 // Re-rendered, it's still fitted; the next launch flies with it.
 await page.locator('#keys-hangar-tab-hull').click();await page.locator('#keys-hangar-tab-fitting').click();await expect(hot).toHaveAttribute('aria-pressed','true');
 await page.locator('#keys-hangar-close').click();await begin(page);
 expect(await page.evaluate(()=>window.SebKeysView.run.state.stormLanding)).toBe(true);
 // Once the device allows it, it's kept.
 await page.evaluate(()=>{window.__blockHome=false;});expect(await page.evaluate(()=>window.SebKeysView.home().fitted)).toEqual(['heat_shield']);
 expect(JSON.parse(await page.evaluate(()=>localStorage.getItem('seb-keys-home'))).fitted).toEqual(['heat_shield']);
 expect(errors).toEqual([]);
});

// Your carrier, part 1 (docs/WILDWAKE.md, "Your carrier"): at home, the carrier is drawn with its bay lit; flying
// through the bay docks (shields repaired, the hold unloaded, Jump becomes Launch); Launch flies out again.
test('your carrier waits at home: fly through its bay to dock, shields repaired and the hold unloaded, and Launch flies out again',async({page})=>{
 allow(90000);
 await page.addInitScript(()=>{try{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');
  localStorage.setItem('seb-keys-home',JSON.stringify({version:1,home:{id:'corvane',name:'Corvane',chosen_at:'2026-11-07T10:00:00Z'}}));}}catch(_){}});
 const {errors}=await open(page);await begin(page);
 let now=await view(page);expect(now.carrier).toBe(true);expect(now.scene.carrier).toBe(true);expect(now.scene.bay).toBe(true);
 // Shields down to 1 and something in the hold; then through the bay.
 await page.evaluate(()=>{const r=window.SebKeysView.run.state,d=r.dock.bay,s=r.flight.ship;r.shields=1;r.salvage.parts=2;
  Object.assign(s,{x:d.x+d.nx*6,y:d.y+d.ny*6,z:d.z+d.nz*6,vx:-d.nx*40,vy:-d.ny*40,vz:-d.nz*40});});
 now=await until(page,s=>s.docked);expect(now.docked).toBe(true);expect(now.shields).toBe(3);expect(now.scene.bay).toBe(false);
 await expect(page.locator('#keys-say')).toHaveText(/^Docked with your carrier\. Shields repaired, and the hold is unloaded into the hangar\. (Tap Climb out to step onto the hangar deck, or Launch|Press E or Climb out to step onto the hangar deck, or J or L) to fly out again\.$/);
 // Docked, the hatch's button takes Next's place.
 await expect(page.locator('#keys-hatch')).toBeVisible();await expect(page.locator('#keys-hatch')).toHaveText('Climb out');await expect(page.locator('#keys-choose')).toBeHidden();
 await expect(page.locator('#keys-jump')).toHaveText('Launch');await expect(page.locator('#keys-jump')).toBeEnabled();
 expect((await page.evaluate(()=>window.SebKeysView.hangar())).parts).toBeGreaterThanOrEqual(2);
 expect(unheard(now.sound,['repaired'])).toEqual([]);
 // L launches.
 await page.keyboard.press('l');await page.clock.runFor(100);now=await view(page);
 expect(now.docked).toBe(false);await expect(page.locator('#keys-say')).toHaveText('Launched from your carrier.');
 await expect(page.locator('#keys-jump')).not.toHaveText('Launch');
 expect(errors).toEqual([]);
});

// Seb, from a phone: docked, the view was the galaxy's camera inside the carrier's hull, a blank wall and a floor, with
// the ship's engines lit. Docked, it's the carrier's hangar bay now, the Taurus parked on its berth with its engines cold,
// and no star's label over it; launching goes back to space.
test('docked, the view is the carrier\'s hangar bay with the Taurus parked on its berth, not the inside of the carrier\'s hull; launching goes back to space',async({page})=>{
 allow(150000);
 await page.addInitScript(()=>{try{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');
  localStorage.setItem('seb-keys-home',JSON.stringify({version:1,home:{id:'corvane',name:'Corvane',chosen_at:'2026-11-07T10:00:00Z'}}));}}catch(_){}});
 const {errors}=await open(page);await begin(page);
 let now=await view(page);expect(now.scene.berth).toBe(false);
 await page.evaluate(()=>{const r=window.SebKeysView.run.state,d=r.dock.bay,s=r.flight.ship;
  Object.assign(s,{x:d.x+d.nx*6,y:d.y+d.ny*6,z:d.z+d.nz*6,vx:-d.nx*40,vy:-d.ny*40,vz:-d.nz*40});});
 now=await until(page,s=>s.docked);await page.clock.runFor(200);now=await view(page);
 expect(now.scene.berth).toBe(true);expect(now.scene.deck).toBe(null);
 // No star's label shows over the bay: no star has a place on screen.
 const anywhere=()=>page.evaluate(()=>{let n=0;for(let i=0;i<64;i++)if(window.SebKeysView.where(i))n++;return n;});
 expect(await anywhere()).toBe(0);
 await expect(page.locator('#keys-labels .keys-label:visible')).toHaveCount(0);
 // Launch: back to space, where the stars have places on screen again for their labels (whether a neighbour is in
 // front of the camera depends on which way the ship faces, so this doesn't wait for one to be).
 await page.keyboard.press('l');await page.clock.runFor(200);now=await view(page);
 expect(now.docked).toBe(false);expect(now.scene.berth).toBe(false);
 expect(await anywhere()).toBeGreaterThan(0);
 expect(errors).toEqual([]);
});

// Docked, E climbs out onto the deck (Seb, 13 November: its own key and button, never Fire).
async function climbOut(page){
 await page.keyboard.press('e');return until(page,s=>!!s.deck);
}
// The crew aboard (docs/WILDWAKE.md, "Wildwake, milestone 3: life aboard"): from the first run, Old Tam at the bay
// window and Captain Isa on her screen. Faced, Fire talks: a line at a time, kept in the story on the device.
test('on the hangar deck Old Tam and Captain Isa are aboard, drawn where they stand, and Fire faced at Tam has him talk, the line kept',async({page})=>{
 allow(150000);
 await page.addInitScript(()=>{try{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');
  localStorage.setItem('seb-keys-home',JSON.stringify({version:1,home:{id:'corvane',name:'Corvane',chosen_at:'2026-11-07T10:00:00Z'}}));}}catch(_){}});
 const {errors}=await open(page);await begin(page);
 await page.evaluate(()=>{const r=window.SebKeysView.run.state,d=r.dock.bay,s=r.flight.ship;
  Object.assign(s,{x:d.x+d.nx*6,y:d.y+d.ny*6,z:d.z+d.nz*6,vx:-d.nx*40,vy:-d.ny*40,vz:-d.nz*40});});
 await until(page,s=>s.docked);await climbOut(page);
 const now=await until(page,s=>!!s.deck&&!!s.scene.deck&&s.scene.deck.crew.length>0);
 expect(now.scene.deck.crew).toEqual(['isa','tam']);
 const tam=await page.evaluate(()=>window.SebKeysCrew.aboard(['cold']).find(c=>c.id==='tam'));
 await page.evaluate(t=>{const w=window.SebKeysView.run.state.deck;w.x=t.x;w.z=t.z+2;w.yaw=Math.atan2(t.x-w.x,-(t.z-w.z));w.pitch=0;w.away=true;},tam);
 await until(page,s=>s.deck.facing==='tam');
 if(process.env.SHOTS)await page.screenshot({path:`${process.env.SHOTS}/${test.info().project.name}-tam.png`});
 await page.keyboard.down(' ');for(let i=0;i<20;i++){await page.clock.runFor(50);if(await page.locator('#keys-conversation').isVisible())break;}await page.keyboard.up(' ');
 await expect(page.locator('#keys-conversation-answer')).toHaveText(/^Old Tam, at the window: "Every storm out there has a shape/);
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('seb-keys-story')).talked)).toEqual(['tam1']);
 expect(errors).toEqual([]);
});

// The people brought home (life aboard, step 3 part two): with three brought out of the Whales, three of them are about
// the deck, drawn as the crew are, and Fire faced at Ade has her say a word, the line kept.
test('on the hangar deck the people brought home are aboard, as many as were brought, and one faced says a word, kept',async({page})=>{
 allow(150000);
 await page.addInitScript(()=>{try{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');
  localStorage.setItem('seb-keys-home',JSON.stringify({version:1,home:{id:'corvane',name:'Corvane',chosen_at:'2026-11-07T10:00:00Z'},brought:3}));}}catch(_){}});
 const {errors}=await open(page);await begin(page);
 await page.evaluate(()=>{const r=window.SebKeysView.run.state,d=r.dock.bay,s=r.flight.ship;
  Object.assign(s,{x:d.x+d.nx*6,y:d.y+d.ny*6,z:d.z+d.nz*6,vx:-d.nx*40,vy:-d.ny*40,vz:-d.nz*40});});
 await until(page,s=>s.docked);await climbOut(page);
 const now=await until(page,s=>!!s.deck&&!!s.scene.deck&&s.scene.deck.crew.length>0);
 expect(now.scene.deck.crew).toEqual(['isa','tam','ade','bryn','cass']);
 const ade=await page.evaluate(()=>window.SebKeysCrew.aboard(['cold'],[],3).find(c=>c.id==='ade'));
 await page.evaluate(t=>{const w=window.SebKeysView.run.state.deck;w.x=t.x;w.z=t.z+2;w.yaw=Math.atan2(t.x-w.x,-(t.z-w.z));w.pitch=0;w.away=true;},ade);
 await until(page,s=>s.deck.facing==='ade');
 if(process.env.SHOTS)await page.screenshot({path:`${process.env.SHOTS}/${test.info().project.name}-ade.png`});
 await page.keyboard.down(' ');for(let i=0;i<20;i++){await page.clock.runFor(50);if(await page.locator('#keys-conversation').isVisible())break;}await page.keyboard.up(' ');
 await expect(page.locator('#keys-conversation-answer')).toHaveText(/^Ade: "I keep checking the window\./);
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('seb-keys-story')).talked)).toEqual(['ade1']);
 expect(errors).toEqual([]);
});

// Your carrier, part 2 (docs/WILDWAKE.md, "Your carrier"): docked, Space climbs out onto the hangar deck, drawn
// instead of the galaxy; the stick and the mouse walk and look; the workbench opens the hangar; Launch waits till the pilot
// is back aboard by the hatch.
test('docked, the pilot climbs out onto the carrier\'s hangar deck, uses the workbench, and climbs back aboard to launch',async({page})=>{
 // The longest test there is: on CI's runners it has taken from 3.8 to 5.7 minutes with the page unchanged, and once ran
 // past 7.5, so it has ten.
 allow(200000);
 await page.addInitScript(()=>{try{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');
  localStorage.setItem('seb-keys-home',JSON.stringify({version:1,home:{id:'corvane',name:'Corvane',chosen_at:'2026-11-07T10:00:00Z'}}));}}catch(_){}});
 const {errors}=await open(page);await begin(page);
 await page.evaluate(()=>{const r=window.SebKeysView.run.state,d=r.dock.bay,s=r.flight.ship;
  Object.assign(s,{x:d.x+d.nx*6,y:d.y+d.ny*6,z:d.z+d.nz*6,vx:-d.nx*40,vy:-d.ny*40,vz:-d.nz*40});});
 let now=await until(page,s=>s.docked);expect(now.deck).toBe(null);
 // Space (Fire) never climbs out; the Climb out button does.
 for(let i=0;i<3;i++){await page.clock.runFor(100);await page.keyboard.down(' ');await page.clock.runFor(150);await page.keyboard.up(' ');}
 now=await view(page);expect(now.deck).toBe(null);
 await page.locator('#keys-hatch').click();now=await until(page,s=>!!s.deck);
 // Out by the hatch, Board is strong; walked away from it, it's quiet.
 await expect(page.locator('#keys-hatch')).toHaveText('Board');await expect(page.locator('#keys-hatch')).not.toHaveClass(/quiet/);
 now=await until(page,s=>!!s.deck&&!!s.scene.deck);expect(now.scene.deck).toMatchObject({stations:3,ship:true,flames:false,field:true,world:true,rooms:[]});
 await expect(page.locator('#keys-say')).toHaveText(/^Out on your carrier's hangar deck\./);
 await expect(page.locator('#keys-target')).toHaveText("On your carrier's hangar deck.");
 // W walks.
 const from={x:now.deck.x,z:now.deck.z};await page.keyboard.down('w');await page.clock.runFor(600);await page.keyboard.up('w');
 now=await view(page);expect(Math.hypot(now.deck.x-from.x,now.deck.z-from.z)).toBeGreaterThan(1);
 await expect(page.locator('#keys-hatch')).toHaveClass(/quiet/);
 // Launch waits till the pilot is aboard.
 await page.keyboard.press('l');await page.clock.runFor(100);now=await view(page);expect(now.docked).toBe(true);
 await expect(page.locator('#keys-say')).toHaveText(/^Climb back aboard first: walk to the ship's hatch, by the ladder on its left, and (press E or Board|tap Board)\.$/);
 // Board away from the hatch says where to go, and the pilot stays out.
 await page.locator('#keys-hatch').click();await page.clock.runFor(100);now=await view(page);expect(now.deck).not.toBe(null);
 await expect(page.locator('#keys-say')).toHaveText(/^Walk to the ship's hatch, by the ladder on its left, then (press E or Board|tap Board) to climb aboard\.$/);
 // Facing the workbench: the bracket closes round it, and Space opens the hangar.
 await page.evaluate(()=>{const r=window.SebKeysView.run.state,w=r.deck,b=window.SebKeysDeck.STATIONS.find(s=>s.id==='workbench');
  w.x=b.x-(b.r+1.5);w.z=b.z;w.yaw=Math.PI/2;w.pitch=-.15;});
 now=await until(page,s=>s.deck.facing==='workbench'&&s.sights.cache==='workbench');expect(now.sights.cache).toBe('workbench');
 await page.keyboard.down(' ');for(let i=0;i<40&&await page.locator('#keys-hangar').isHidden();i++)await page.clock.runFor(50);await page.keyboard.up(' ');
 await expect(page.locator('#keys-hangar')).toBeVisible();
 // Closing it carries straight on: the run isn't left paused.
 await page.locator('#keys-hangar-close').click();await page.clock.runFor(100);now=await view(page);expect(now.paused).toBe(false);
 await expect(page.locator('#keys-hangar')).toBeHidden();
 // The logbook's terminal holds the run as the hangar does, with nothing held, so the mouse is let go and its controls
 // can be clicked (Codex on #439); closing it carries straight on.
 await page.evaluate(()=>{const r=window.SebKeysView.run.state,w=r.deck,b=window.SebKeysDeck.STATIONS.find(s=>s.id==='logbook');
  w.x=b.x+(b.r+1.5);w.z=b.z;w.yaw=-Math.PI/2;w.pitch=-.15;});
 now=await until(page,s=>s.deck.facing==='logbook');
 await page.keyboard.down(' ');for(let i=0;i<40&&await page.locator('#keys-logbook').isHidden();i++)await page.clock.runFor(50);await page.keyboard.up(' ');
 await expect(page.locator('#keys-logbook')).toBeVisible();now=await view(page);expect(now.paused).toBe(true);
 expect(await page.evaluate(()=>Object.values(window.SebKeysView.input).some(Boolean))).toBe(false);
 await page.locator('#keys-logbook-close').click();await page.clock.runFor(100);now=await view(page);expect(now.paused).toBe(false);
 await expect(page.locator('#keys-logbook')).toBeHidden();
 // Walked to the hatch, the pilot stays out and Board turns strong; E climbs aboard, and Launch flies out.
 await page.evaluate(()=>{const r=window.SebKeysView.run.state,w=r.deck,h=window.SebKeysDeck.pad().hatch;w.x=h.x-4;w.z=h.z;w.yaw=Math.PI/2;w.pitch=0;w.away=true;});
 await page.keyboard.down('w');await page.clock.runFor(900);await page.keyboard.up('w');now=await view(page);expect(now.deck).not.toBe(null);
 await expect(page.locator('#keys-hatch')).not.toHaveClass(/quiet/);
 await page.keyboard.press('e');now=await until(page,s=>!s.deck);
 await expect(page.locator('#keys-say')).toHaveText(/^Back aboard\./);await expect(page.locator('#keys-hatch')).toHaveText('Climb out');now=await until(page,s=>s.scene.deck===null);expect(now.scene.deck).toBe(null);
 await page.keyboard.press('l');await page.clock.runFor(100);now=await view(page);expect(now.docked).toBe(false);
 expect(unheard(now.sound,['open','aboard'])).toEqual([]);
 expect(errors).toEqual([]);
});

// Story PR 2 (docs/WILDWAKE.md, "The Whale"): the run's Whale world offers the evacuation first; the Whale is drawn
// vast and dark; the mission line counts down to when it moves on; and when it does, it says what it took.
// The flight to URSA's heart (docs/WILDWAKE.md, "The story", "Beyond the core"): once the argument is heard and no
// choice is made, the core offers it. A line of lights leads out to the heart; there the run waits for the choice.
async function toHeart(page){
 await page.addInitScript(()=>{try{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');
  localStorage.setItem('seb-keys-story',JSON.stringify({start:4,whale:3,missions:12,pilot:'Ash',unlocked:['cold','dream','worth','argument'],read:['cold','dream','worth','argument']}));}}catch(_){}});
 const opened=await open(page);await begin(page);
 const core=await page.evaluate(()=>window.SebKeysView.run.state.flight.galaxy.systems.find(s=>s.core).index);
 const now=await goTo(page,core);return {...opened,now};
}
async function arriveAtHeart(page){
 await page.evaluate(()=>{const r=window.SebKeysView.run.state,f=r.fight,h=f.heart,s=r.flight.ship;f.bears.length=0;f.gate=f.gates.length;
  Object.assign(s,{x:h.x,y:h.y+h.r+3,z:h.z,vx:0,vy:-40,vz:0,speed:40,pitch:-1.2});});
 for(let i=0;i<40&&await page.locator('#keys-heart').isHidden();i++)await page.clock.runFor(50);
}
test('beyond the core: the core offers the flight to URSA\'s heart, its lights lead there, and there the run waits for the choice, made once and kept',async({page})=>{
 allow(150000);
 const {errors,now}=await toHeart(page);expect(now.offers[0]).toBe('heart');
 await page.keyboard.press('1');await page.clock.runFor(100);
 await expect(page.locator('#keys-say')).toHaveText("Beyond the core: follow the 4 lights out past the core to URSA's heart. Its drones will come after you, and the Starherd is with you.");
 await expect(page.locator('#keys-fight')).toHaveText('Beyond the core · light 1 of 4');
 let v=await view(page);expect(v.scene.heart).toBe(true);expect(v.fight.kind).toBe('heart');
 await arriveAtHeart(page);
 const card=page.locator('#keys-heart');await expect(card).toBeVisible();
 await expect(page.locator('#keys-heart-back')).toBeFocused();await expect(page.locator('#keys-paused')).toBeHidden();
 expect((await view(page)).paused).toBe(true);
 await expect(card.locator('.keys-line strong')).toHaveText(['URSA','URSA','Captain Isa Ferro']);
 await expect(card.locator('.keys-line').first()).toContainText('Ash. You came all the way out here.');
 // The same choice as the logbook's: a first tap asks once more.
 await card.locator('[data-ending="repair"]').click();await card.locator('[data-ending="yes"]').click();
 await expect(card).toBeHidden();
 await expect(page.locator('#keys-say')).toHaveText("URSA heard you: 800 points. That's the story told.");
 v=await view(page);expect(v.paused).toBe(false);expect(v.fight).toBe(null);expect(v.offers).not.toContain('heart');
 expect(JSON.parse(await page.evaluate(()=>localStorage.getItem('seb-keys-story'))).choice).toBe('repair');
 expect(await page.evaluate(()=>window.SebKeysView.story().unlocked)).toContain('beyond');
 expect(errors).toEqual([]);
});
test('at URSA\'s heart the pilot can turn back for now: nothing is chosen, the run carries on and the core offers the flight again',async({page})=>{
 allow(150000);
 const {errors}=await toHeart(page);
 await page.keyboard.press('1');await page.clock.runFor(100);await arriveAtHeart(page);
 await expect(page.locator('#keys-heart')).toBeVisible();
 await page.keyboard.press('Escape');await expect(page.locator('#keys-heart')).toBeHidden();
 await expect(page.locator('#keys-say')).toHaveText("You turned back. URSA's heart will wait, and the core still offers the flight.");
 const v=await view(page);expect(v.paused).toBe(false);expect(v.offers).toContain('heart');
 expect(await page.evaluate(()=>window.SebKeysView.story().choice)).toBe('');
 expect(errors).toEqual([]);
});

// Codex on #449: with the heart card open, M doesn't open the map behind it and Tab stays inside the card; and the offer
// follows the story mid-run, here as another tab changes it.
test('at URSA\'s heart the card keeps the keys: M doesn\'t open the map behind it, and Tab stays inside it',async({page})=>{
 allow(150000);
 const {errors}=await toHeart(page);
 await page.keyboard.press('1');await page.clock.runFor(100);await arriveAtHeart(page);
 const card=page.locator('#keys-heart');await expect(card).toBeVisible();
 await page.keyboard.press('m');await page.clock.runFor(100);
 await expect(page.locator('#keys-map')).toBeHidden();expect((await view(page)).mapOpen).toBe(false);
 for(let i=0;i<6;i++){await page.keyboard.press('Tab');expect(await page.evaluate(()=>document.getElementById('keys-heart').contains(document.activeElement))).toBe(true);}
 expect(errors).toEqual([]);
});
test('mid-run, the core\'s offer of the flight to URSA\'s heart follows the story as another tab changes it',async({page,context})=>{
 allow(150000);
 const {errors}=await open(page);await begin(page);
 const core=await page.evaluate(()=>window.SebKeysView.run.state.flight.galaxy.systems.find(s=>s.core).index);
 let now=await goTo(page,core);expect(now.offers).not.toContain('heart');
 const other=await context.newPage();await open(other);
 await other.evaluate(()=>localStorage.setItem('seb-keys-story',JSON.stringify({start:4,whale:3,missions:12,unlocked:['cold','dream','worth','argument'],read:[]})));
 now=await until(page,s=>s.offers.includes('heart'));expect(now.offers).toContain('heart');
 await other.evaluate(()=>{const s=JSON.parse(localStorage.getItem('seb-keys-story'));s.choice='take';localStorage.setItem('seb-keys-story',JSON.stringify(s));});
 now=await until(page,s=>!s.offers.includes('heart'));expect(now.offers).not.toContain('heart');
 expect(errors).toEqual([]);
});

test('the Whale: its world offers the evacuation, it\'s drawn vast and dark, the line counts down, and when it moves on it says what it took',async({page})=>{
 allow(120000);
 // Whales come once Wren's recording has warned of one: the Long Haul's first seam is open.
 await page.addInitScript(()=>{try{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');
  localStorage.setItem('seb-keys-home',JSON.stringify({version:1,freighter:{seams_open:[0],done:false}}));}}catch(_){}});
 const {errors}=await open(page);await begin(page);
 const at=await page.evaluate(()=>{const r=window.SebKeysView.run.state,g=r.flight.galaxy;return g.systems.find(s=>s.id===r.whale).index;});
 let now=await goTo(page,at);expect(now.offers[0]).toBe('whale');
 await page.keyboard.press('1');await page.clock.runFor(100);
 await expect(page.locator('#keys-say')).toHaveText(/^A Whale is over this world, one of URSA's harvesters\. Shoot its 5 glowing harvesters open/);
 await expect(page.locator('#keys-fight')).toHaveText(/^The Whale · 0 of 5 harvesters open · 0 of 10 people out · \d+ seconds before it moves on$/);
 now=await view(page);expect(now.scene.wreck).toBe(true);expect(now.scene.seams).toBe(5);
 // The dark falls while it's there (with reduced motion, at once).
 expect(now.scene.whaleDark).toBe(1);
 // It moves on: everyone left goes with it, and with no one brought out it's on offer again.
 await page.evaluate(()=>{const r=window.SebKeysView.run.state;r.fight.bears.length=0;r.fight.deadline=r.time+.05;});
 await page.clock.runFor(300);
 await expect(page.locator('#keys-say')).toContainText('The Whale is moving on. No one brought out, 10 taken with it.');
 now=await view(page);expect(now.offers).toContain('whale');expect(unheard(now.sound,['lose'])).toEqual([]);
 // Gone, the light comes back.
 expect(now.scene.whaleDark).toBe(0);
 expect(errors).toEqual([]);
});

test('with no warning of a Whale yet, no world has one',async({page})=>{
 const {errors}=await open(page);await begin(page);
 expect(await page.evaluate(()=>window.SebKeysView.run.state.whale)).toBeNull();
 expect(errors).toEqual([]);
});

// Seb, 7 November: flying inverted, and the sticks swapped (the right stick steers). Both are switches on the pause card,
// kept on the device; Swap sticks shows once a controller is connected.
test('the pause card inverts flying and swaps the sticks, kept on the device',async({page})=>{
 await withPad(page);const {errors}=await open(page);await begin(page);await page.clock.runFor(200);
 const pitch=()=>page.evaluate(()=>window.SebKeysView.run.flight.state.ship.pitch);
 const climb=async()=>{const a=await pitch();await page.keyboard.down('ArrowUp');await page.clock.runFor(300);await page.keyboard.up('ArrowUp');return (await pitch())-a;};
 expect(await climb()).toBeGreaterThan(0);
 await page.locator('#keys-pause').click();
 await expect(page.locator('#keys-invert')).toHaveAttribute('aria-pressed','false');await expect(page.locator('#keys-swap-sticks')).toBeVisible();
 await page.locator('#keys-invert').click();await expect(page.locator('#keys-invert')).toHaveAttribute('aria-pressed','true');
 await page.locator('#keys-swap-sticks').click();await expect(page.locator('#keys-swap-sticks')).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('#keys-pad-help')).toContainText('Right stick steers');
 await page.locator('#keys-resume').click();
 // Inverted: up points the nose down.
 expect(await climb()).toBeLessThan(0);
 // Swapped: the right stick steers, and the left stick doesn't.
 const yaw=()=>page.evaluate(()=>window.SebKeysView.run.flight.state.ship.yaw);
 let a=await yaw();await padAxes(page,[1,0,0,0]);await page.clock.runFor(300);await padAxes(page,[0,0,0,0]);expect(Math.abs((await yaw())-a)).toBeLessThan(1e-6);
 a=await yaw();await padAxes(page,[0,0,1,0]);await page.clock.runFor(300);await padAxes(page,[0,0,0,0]);expect(Math.abs((await yaw())-a)).toBeGreaterThan(.05);
 // Kept: a new visit starts with both.
 expect(await page.evaluate(()=>[localStorage.getItem('seb-keys-invert'),localStorage.getItem('seb-keys-sticks')])).toEqual(['on','swapped']);
 expect(errors).toEqual([]);
});

// Calling a mission off (Seb, 7 November): the pause card offers it only while a mission is under way; it drops the
// mission, carries straight on, says so, and the mission is on offer again.
test('the pause card calls off the mission under way, and it\'s on offer again',async({page})=>{
 const {errors}=await open(page);await begin(page);
 await page.locator('#keys-pause').click();await expect(page.locator('#keys-paused')).toBeVisible();
 await expect(page.locator('#keys-call-off')).toBeHidden();
 await page.locator('#keys-resume').click();
 const first=page.locator('#keys-offers .keys-offer').first(),name=await first.locator('.keys-offer-name').textContent();
 await first.click();await page.clock.runFor(100);expect((await view(page)).fight).not.toBe(null);
 await page.locator('#keys-pause').click();await expect(page.locator('#keys-call-off')).toBeVisible();
 await page.locator('#keys-call-off').click();await page.clock.runFor(100);
 const now=await view(page);expect(now.fight).toBe(null);expect(now.paused).toBe(false);
 await expect(page.locator('#keys-paused')).toBeHidden();
 await expect(page.locator('#keys-say')).toHaveText('Mission called off: '+name+". It's still on offer here.");
 await expect(page.locator('#keys-offers .keys-offer-name').first()).toHaveText(name);
 expect(errors).toEqual([]);
});

// Free look in flight (Seb, 7 November): the stick that doesn't steer looks about, round the ship or from the cockpit,
// without turning the ship; let go, the view is behind the ship again. Swapped, the left stick looks.
test('in flight the other stick looks about without turning the ship, and lets go back behind it',async({page})=>{
 await withPad(page);const {errors}=await open(page);await begin(page);await page.clock.runFor(200);
 const ship=()=>page.evaluate(()=>{const s=window.SebKeysView.run.flight.state.ship;return {yaw:s.yaw,pitch:s.pitch};});
 const before=await ship();
 // Pushed up, the view looks up (the browser reports up as negative); pushed right, it swings round to the right.
 await padAxes(page,[0,0,0,-1]);await page.clock.runFor(300);
 let now=await view(page);expect(now.scene.look.pitch).toBeCloseTo(.95,2);expect(now.scene.look.yaw).toBeCloseTo(0,2);
 await padAxes(page,[0,0,1,0]);await page.clock.runFor(300);
 now=await view(page);expect(now.scene.look.yaw).toBeCloseTo(2.6,2);expect(now.scene.look.pitch).toBeCloseTo(0,2);
 const after=await ship();expect(Math.abs(after.yaw-before.yaw)).toBeLessThan(1e-6);expect(Math.abs(after.pitch-before.pitch)).toBeLessThan(1e-6);
 // From the cockpit too.
 await page.getByRole('button',{name:'View from the cockpit'}).click();await page.clock.runFor(200);
 now=await view(page);expect(now.view).toBe('cockpit');expect(now.scene.look.yaw).toBeCloseTo(2.6,2);
 await padAxes(page,[0,0,0,0]);await page.clock.runFor(300);now=await view(page);expect(now.scene.look).toEqual({yaw:0,pitch:0});
 // Swapped, the left stick looks and the right steers.
 await page.evaluate(()=>localStorage.setItem('seb-keys-sticks','swapped'));await page.locator('#keys-pause').click();
 await page.locator('#keys-swap-sticks').click();await page.locator('#keys-resume').click();
 await padAxes(page,[-1,0,0,0]);await page.clock.runFor(300);now=await view(page);expect(now.scene.look.yaw).toBeCloseTo(-2.6,2);
 await padAxes(page,[0,0,0,0]);
 expect(errors).toEqual([]);
});

// Your carrier, part 3 (docs/WILDWAKE.md, "Your carrier"): from the console at the back of the deck, the carrier is
// named, painted and built on with what the hangar has banked, all kept on the device. Its paint shows in space and on
// the deck, and a room built has a lit doorway off the deck that can be used.
test('the carrier\'s console names it, paints it and builds a room, paid from the hangar and kept; the deck shows them',async({page})=>{
 allow(150000);
 await page.addInitScript(()=>{try{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');
  localStorage.setItem('seb-keys-home',JSON.stringify({version:1,home:{id:'corvane',name:'Corvane',chosen_at:'2026-11-07T10:00:00Z'}}));}}catch(_){}});
 const {errors}=await open(page);await begin(page);
 await page.evaluate(()=>{const H=window.SebKeysHangar;localStorage.setItem('seb-keys-hangar',H.write({...H.fresh(),parts:10,paint:5}));
  const r=window.SebKeysView.run.state,d=r.dock.bay,s=r.flight.ship;Object.assign(s,{x:d.x+d.nx*6,y:d.y+d.ny*6,z:d.z+d.nz*6,vx:-d.nx*40,vy:-d.ny*40,vz:-d.nz*40});});
 await until(page,s=>s.docked);
 await climbOut(page);
 await page.evaluate(()=>{const w=window.SebKeysView.run.state.deck,c=window.SebKeysDeck.STATIONS.find(s=>s.id==='console');w.x=c.x;w.z=c.z-(c.r+1.5);w.yaw=Math.PI;w.pitch=-.15;w.away=true;});
 await until(page,s=>s.deck.facing==='console');
 await page.keyboard.down(' ');for(let i=0;i<40&&await page.locator('#keys-carrier').isHidden();i++)await page.clock.runFor(50);await page.keyboard.up(' ');
 await expect(page.locator('#keys-carrier')).toBeVisible();expect((await view(page)).paused).toBe(true);
 await expect(page.locator('#keys-carrier-bank')).toHaveText('In the hangar: 10 parts · 5 paint pots');
 // Named.
 await page.locator('#keys-carrier-name').fill('The <Wren>');await page.locator('#keys-carrier-naming button').click();
 await expect(page.locator('#keys-carrier-title')).toHaveText('The Wren');
 // Painted Ember, for 2 paint pots; and the garden built, for 3 parts and 3 paint pots.
 await page.locator('#keys-carrier-paints button',{hasText:'Ember'}).click();
 await expect(page.locator('#keys-carrier-say')).toHaveText('Painted Ember, for 2 paint pots.');
 await page.locator('#keys-carrier-rooms button',{hasText:'Hydroponic garden'}).click();
 await expect(page.locator('#keys-carrier-say')).toHaveText('Hydroponic garden built, off the hangar deck.');
 await expect(page.locator('#keys-carrier-bank')).toHaveText('In the hangar: 7 parts · 0 paint pots');
 // Not enough left for the workshop: it says what's still needed, and nothing is spent.
 await page.locator('#keys-carrier-rooms button',{hasText:'Workshop'}).click();
 await expect(page.locator('#keys-carrier-say')).toHaveText('You need 1 paint pot more in the hangar.');
 expect(await page.evaluate(()=>window.SebKeysView.carrier())).toEqual({version:1,name:'The Wren',paint:'ember',paints:['starherd','ember'],rooms:['garden']});
 expect(await page.evaluate(()=>{const h=window.SebKeysHangar.read(localStorage.getItem('seb-keys-hangar'));return [h.parts,h.paint];})).toEqual([7,0]);
 // Done carries straight on; the deck has the garden's doorway, and the carrier is Ember in space.
 await page.locator('#keys-carrier-close').click();await page.clock.runFor(200);
 let now=await view(page);expect(now.paused).toBe(false);expect(now.scene.deck.rooms).toEqual(['garden']);expect(now.scene.carrierPaint).toBe('ember');
 // The garden's doorway, faced, says what's there.
 await page.evaluate(()=>{const w=window.SebKeysView.run.state.deck,d=window.SebKeysDeck.DOORS.find(x=>x.id==='garden');w.x=d.x-2;w.z=d.z;w.yaw=Math.PI/2;w.pitch=0;});
 await until(page,s=>s.deck.facing==='garden');
 await page.keyboard.down(' ');for(let i=0;i<20;i++){await page.clock.runFor(50);if(/^The garden/.test(await page.locator('#keys-say').textContent()))break;}await page.keyboard.up(' ');
 await expect(page.locator('#keys-say')).toHaveText(/^The garden: green under lamps/);
 // Through the doorway (life aboard, step 2): its door rolls up, the pilot walks into the garden, and its galley is there.
 await page.keyboard.down('w');for(let i=0;i<40&&(await page.evaluate(()=>window.SebKeysView.run.state.deck.room))!=='garden';i++)await page.clock.runFor(100);await page.keyboard.up('w');
 expect(await page.evaluate(()=>window.SebKeysView.run.state.deck.room)).toBe('garden');
 now=await view(page);expect(now.scene.deck.open).toEqual(['garden']);
 await page.evaluate(()=>{const w=window.SebKeysView.run.state.deck,m=window.SebKeysDeck.ROOMS.find(x=>x.id==='garden');w.x=m.station.x-m.side*2.5;w.z=m.station.z;w.yaw=Math.PI/2*m.side;w.pitch=-.1;});
 await until(page,s=>s.deck.facing==='galley');
 if(process.env.SHOTS)await page.screenshot({path:`${process.env.SHOTS}/${test.info().project.name}-garden.png`});
 await page.keyboard.down(' ');for(let i=0;i<20;i++){await page.clock.runFor(50);if(/^A meal at the galley/.test(await page.locator('#keys-say').textContent()))break;}await page.keyboard.up(' ');
 // A meal (life aboard, step 4): well fed for the rest of the run, once.
 await expect(page.locator('#keys-say')).toHaveText(/^A meal at the galley, grown in the garden\. Well fed: /);
 expect(await page.evaluate(()=>window.SebKeysView.run.state.fed)).toBe(true);
 // Let go, and let a frame see it let go, so the next press is a press (under load the two could land in one frame).
 await page.clock.runFor(100);
 await page.keyboard.down(' ');for(let i=0;i<20;i++){await page.clock.runFor(50);if(/^You've eaten this run/.test(await page.locator('#keys-say').textContent()))break;}await page.keyboard.up(' ');
 await expect(page.locator('#keys-say')).toHaveText(/^You've eaten this run\./);
 // Kept: a new visit has the same carrier.
 await page.reload();await page.waitForFunction(()=>window.SebKeysView);
 expect(await page.evaluate(()=>window.SebKeysView.carrier().name)).toBe('The Wren');
 expect(errors).toEqual([]);
});

// The fabricator (docs/WILDWAKE.md, "Wildwake, milestone 3: life aboard", step 5): in the workshop, Fire opens the
// hangar's Fitting tab, with a second fitting place now the workshop's built; attachments are made there from what's dug,
// and two fit at once.
test('in the workshop the fabricator opens the Fitting tab with two places, makes attachments from what\'s dug, and fits two',async({page})=>{
 allow(150000);
 await page.addInitScript(()=>{try{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');
  localStorage.setItem('seb-keys-home',JSON.stringify({version:1,home:{id:'corvane',name:'Corvane',chosen_at:'2026-11-07T10:00:00Z'},resources:{corvane:64}}));
  localStorage.setItem('seb-keys-carrier',JSON.stringify({version:1,name:'',paint:'starherd',paints:['starherd'],rooms:['workshop']}));}}catch(_){}});
 const {errors}=await open(page);await begin(page);
 await page.evaluate(()=>{const r=window.SebKeysView.run.state,d=r.dock.bay,s=r.flight.ship;Object.assign(s,{x:d.x+d.nx*6,y:d.y+d.ny*6,z:d.z+d.nz*6,vx:-d.nx*40,vy:-d.ny*40,vz:-d.nz*40});});
 await until(page,s=>s.docked);await climbOut(page);
 await page.evaluate(()=>{const w=window.SebKeysView.run.state.deck,m=window.SebKeysDeck.ROOMS.find(x=>x.id==='workshop');w.x=m.station.x-m.side*2.4;w.z=m.station.z;w.yaw=Math.PI/2*m.side;w.pitch=-.1;w.away=true;w.room='workshop';});
 await until(page,s=>s.deck.facing==='fabricator');
 await page.keyboard.down(' ');for(let i=0;i<20&&await page.locator('#keys-hangar').isHidden();i++)await page.clock.runFor(50);await page.keyboard.up(' ');
 await expect(page.locator('#keys-hangar')).toBeVisible();await expect(page.locator('[data-hangar-tab="fitting"]')).toHaveAttribute('aria-selected','true');
 await expect(page.locator('#keys-hangar-panel')).toContainText('Two fitting places');
 await page.locator('[data-make="air_brakes"]').click();await page.locator('[data-make="tractor_beam"]').click();
 await page.locator('[data-fitting="air_brakes"]').click();await page.locator('[data-fitting="tractor_beam"]').click();
 expect(await page.evaluate(()=>window.SebKeysView.home().fitted)).toEqual(['air_brakes','tractor_beam']);
 await expect(page.locator('[data-fitting="air_brakes"]')).toHaveAttribute('aria-pressed','true');await expect(page.locator('[data-fitting="tractor_beam"]')).toHaveAttribute('aria-pressed','true');
 // Chosen again, one comes off.
 await page.locator('[data-fitting="air_brakes"]').click();expect(await page.evaluate(()=>window.SebKeysView.home().fitted)).toEqual(['tractor_beam']);
 // Both places full, a third takes the earlier one's place, and says so.
 await page.locator('[data-fitting="air_brakes"]').click();await page.locator('[data-make="afterburner"]').click();await page.locator('[data-fitting="afterburner"]').click();
 expect(await page.evaluate(()=>window.SebKeysView.home().fitted)).toEqual(['air_brakes','afterburner']);
 await expect(page.locator('#keys-hangar-say')).toHaveText('Fitted: Afterburner, in place of tractor beam. It applies from your next launch.');
 expect(errors).toEqual([]);
});

// The Ursa Major (docs/WILDWAKE.md, "Bears"): after a tempest's last wave it comes, says what it is, counts its hits
// on the mission line and is drawn in URSA's blue; turned, it says so and the world is defended.
test('after a tempest\'s last wave the Ursa Major comes, its hits counted on the mission line; turned, the world is defended',async({page})=>{
 allow(120000);
 const {errors}=await open(page);await begin(page);await goTo(page,3);await page.keyboard.press('1');await page.clock.runFor(200);
 // The last wave turned, on a world at tempest: the next frame brings the Ursa Major.
 await page.evaluate(()=>{const f=window.SebKeysView.run.state.fight;Object.assign(f,{level:4,wave:f.waves,waiting:0,next:0});f.bears.length=0;});
 await page.clock.runFor(200);
 await expect(page.locator('#keys-say')).toContainText("The Ursa Major: one of URSA's great drones, come for this world. It takes 14 hits to turn");
 await expect(page.locator('#keys-fight')).toContainText('the Ursa Major · 14 hits left');
 // Held in front of the ship, and nothing more called.
 await page.evaluate(()=>{const r=window.SebKeysView.run.state,f=r.fight,s=r.flight.ship,u=f.bears.find(b=>b.type==='ursa');f.boss.next=Infinity;
  const ahead={x:Math.sin(s.yaw)*Math.cos(s.pitch),y:Math.sin(s.pitch),z:-Math.cos(s.yaw)*Math.cos(s.pitch)};
  Object.assign(u,{x:s.x+ahead.x*45,y:s.y+ahead.y*45,z:s.z+ahead.z*45,vx:0,vy:0,vz:0,speed:0});});
 await page.clock.runFor(100);
 let now=await view(page);expect(now.scene.bearKinds.ursa).toBe(1);
 if(process.env.SHOTS)await page.screenshot({path:`${process.env.SHOTS}/${test.info().project.name}-ursa.png`});
 // One hit left: a shot turns it.
 await page.evaluate(()=>{window.SebKeysView.run.state.fight.bears.find(b=>b.type==='ursa').hp=1;});
 await page.keyboard.down(' ');await page.clock.runFor(400);await page.keyboard.up(' ');
 await expect(page.locator('#keys-say')).toContainText('The Ursa Major is a great bull now, free of URSA. +1,500 points.');
 now=await view(page);expect(now.fight).toBe(null);
 expect(errors).toEqual([]);
});


// The pause card's help starts with the controls in hand: on a touch screen, the map, Next and Jump; with a mouse and
// keyboard, the keys. Both projects here have touch, so the keyboard's words are checked with touch off.
const PAUSE_TOUCH='Tap the map to open it. Next chooses the next system and Jump jumps there. With a keyboard, M opens the map, T chooses the next system, J jumps and V changes the view.';
const PAUSE_KEYS='M opens the map, V changes the view, T chooses the next system and J jumps. F is full screen. On a touch screen, tap the map to open it.';
test('on a touch screen, the pause card\'s help starts with the touch controls',async({page})=>{
 const {errors}=await open(page);await begin(page);
 expect(await page.evaluate(()=>matchMedia('(pointer: coarse)').matches)).toBe(true);
 await page.keyboard.press('p');await expect(page.locator('#keys-paused')).toBeVisible();
 await expect(page.locator('#keys-paused-help')).toHaveText(PAUSE_TOUCH);
 expect(errors).toEqual([]);
});
test.describe('with a mouse and keyboard',()=>{
 test.use({hasTouch:false});
 test('the pause card\'s help starts with the keys',async({page})=>{
  const {errors}=await open(page);await begin(page);
  expect(await page.evaluate(()=>matchMedia('(pointer: coarse)').matches)).toBe(false);
  await page.keyboard.press('p');await expect(page.locator('#keys-paused')).toBeVisible();
  await expect(page.locator('#keys-paused-help')).toHaveText(PAUSE_KEYS);
  expect(errors).toEqual([]);
 });
});

// The pause card's help follows where the pilot is: docked, on the hangar deck, down in a valley and on foot, each with
// the controls that work there.
const dockAtHome=async page=>{
 await page.addInitScript(()=>{try{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');
  localStorage.setItem('seb-keys-home',JSON.stringify({version:1,home:{id:'corvane',name:'Corvane',chosen_at:'2026-11-07T10:00:00Z'}}));}}catch(_){}});
};
const flyIn=async page=>{await page.evaluate(()=>{const r=window.SebKeysView.run.state,d=r.dock.bay,s=r.flight.ship;
 Object.assign(s,{x:d.x+d.nx*6,y:d.y+d.ny*6,z:d.z+d.nz*6,vx:-d.nx*40,vy:-d.ny*40,vz:-d.nz*40});});
 await until(page,s=>s.docked);await page.clock.runFor(200);};
const pausedHelp=async page=>{await page.keyboard.press('p');await expect(page.locator('#keys-paused')).toBeVisible();
 const text=await page.locator('#keys-paused-help').textContent();await page.keyboard.press('p');await expect(page.locator('#keys-paused')).toBeHidden();return text;};
test('on a touch screen, the pause card\'s help fits where the pilot is: docked, on the hangar deck, down in a valley and on foot',async({page})=>{
 allow(150000);
 await dockAtHome(page);const {errors}=await open(page);await begin(page);
 await flyIn(page);
 expect(await pausedHelp(page)).toBe('Docked with your carrier. Climb out steps onto the hangar deck, and Launch flies out again.');
 await climbOut(page);await page.clock.runFor(200);
 expect(await pausedHelp(page)).toBe("On your carrier's hangar deck. The left stick walks any way and the right stick looks about. Tap Fire facing the workbench, the logbook or the console to use it. To climb aboard, walk back to the ship's hatch, by the ladder, and tap Board.");
 expect(errors).toEqual([]);
});
test('on a touch screen, down in a valley the pause card says Next and Jump wait, and on foot it names the sticks, Jets and Fire',async({page})=>{
 allow(150000);
 const {errors}=await open(page);await begin(page);
 await pressLand(page);await page.clock.runFor(100);
 // Through the beacon, as landOut does: the ship is on its way down, and the pilot not out yet.
 await page.evaluate(()=>{const r=window.SebKeysView.run.state,f=r.fight;f.phase='down';f.since=r.time;});
 expect(await pausedHelp(page)).toBe("The ship is in the valley, so Next and Jump wait until it's back up. Tap the map to open it.");
 await landOut(page);await bearsIn(page,999);
 expect(await pausedHelp(page)).toBe("On foot. The left stick walks any way and the right stick looks about. Jets fires the suit's jets, and Fire held on a cache cuts it open. Anywhere else, Fire shoots your sidearm.");
 expect(errors).toEqual([]);
});
test.describe('with a mouse and keyboard, where the pilot is',()=>{
 test.use({hasTouch:false});
 test('the pause card\'s help names the keys docked and on the hangar deck',async({page})=>{
  allow(150000);
  await dockAtHome(page);const {errors}=await open(page);await begin(page);
  await flyIn(page);
  expect(await pausedHelp(page)).toBe('Docked with your carrier. E or Climb out steps onto the hangar deck, and J or L flies out again.');
  await climbOut(page);await page.clock.runFor(200);
  expect(await pausedHelp(page)).toBe("On your carrier's hangar deck. W and S walk and A and D step sideways. Click the view and the mouse looks about; Esc lets it go. Press Space or click facing the workbench, the logbook or the console to use it. To climb aboard, walk back to the ship's hatch, by the ladder, and press E or Board.");
  expect(errors).toEqual([]);
 });
 test('the pause card\'s help names the keys down in a valley and on foot',async({page})=>{
  allow(150000);
  const {errors}=await open(page);await begin(page);
  await pressLand(page);await page.clock.runFor(100);
  await page.evaluate(()=>{const r=window.SebKeysView.run.state,f=r.fight;f.phase='down';f.since=r.time;});
  expect(await pausedHelp(page)).toBe("The ship is in the valley, so T and J wait until it's back up. M opens the map.");
  await landOut(page);await bearsIn(page,999);
  expect(await pausedHelp(page)).toBe("On foot. W and S walk and A and D step sideways. Click the view and the mouse looks about; Esc lets it go. Shift fires the suit's jets, and Space or a click held on a cache cuts it open. Anywhere else, they shoot your sidearm.");
  expect(errors).toEqual([]);
 });
});
