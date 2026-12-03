// The crew aboard (docs/WILDWAKE.md, "Wildwake, milestone 3: life aboard", "The crew, and talking to them";
// static/keys/crew.js): who's aboard by the story's chapters, where by the rooms built, solid on the deck, and Fire
// talks to one faced in reach, a line at a time by what the pilot has done. Pure, with made-up snapshots only.
const test=require('node:test');const assert=require('node:assert/strict');
const World=require('./static/keys/world.js'),Fight=require('./static/keys/fight.js'),Deck=require('./static/keys/deck.js'),Ground=require('./static/keys/ground.js'),
 Crew=require('./static/keys/crew.js'),Story=require('./static/keys/story.js');
const coin=(id,rank,change,home,extra={})=>({id,name:id,rank,price:1,market_cap:1e12/Math.pow(rank,1.7),change_24h:change,labels:[],home,...extra});
const snapshot=()=>({fetched_at:'2026-11-11T12:00:00Z',constellations:[{id:'glass-verge',name:'Glass Verge',supported:true},{id:'starherd-reach',name:'Starherd Reach',supported:true}],
 coins:[coin('corvane',1,7,null),coin('elthera',2,-3,'glass-verge'),coin('harbren',3,.01,'glass-verge',{labels:['Port']}),coin('sunmere',4,-25,'starherd-reach'),
  coin('brindle',5,null,'starherd-reach'),coin('dellin',6,.5,'glass-verge'),coin('orrin',7,15,'glass-verge')]});
const STEP=1/60,ALL=Deck.ROOMS.map(m=>m.id),CHAPTERS=['cold','ground','parts','beacon'];

test('every crew member and rescued person has real topic choices and a named favour',()=>{
 const Story=require('./static/keys/story.js');
 for(const c of [...Crew.CREW,...Crew.FOLK]){
  const topics=Crew.topics(c.id);assert.ok(topics.length>=2,c.id);assert.equal(new Set(topics.map(t=>t.id)).size,topics.length);
  for(const t of topics){assert.ok(t.label&&t.text,c.id);assert.doesNotMatch(t.text,/undefined|null|https?:/);}
  assert.equal(Story.JOBS.filter(j=>j.owner===c.id).length,1,c.id+' has a favour');
 }
 assert.deepEqual(Crew.topics('constructor'),[]);assert.deepEqual(Crew.topics('missing'),[]);
});
const face=(w,x,z)=>{w.yaw=Math.atan2(x-w.x,-(z-w.z));};
function docked(){
 const galaxy=World.build(snapshot(),5),at=galaxy.systems.findIndex(s=>s.id==='dellin'),run=Fight.createRun({galaxy,seed:77,at,carrier:'dellin'}),r=run.state;
 const d=r.dock.bay,s=r.flight.ship;Object.assign(s,{x:d.x+d.nx*6,y:d.y+d.ny*6,z:d.z+d.nz*6,vx:-d.nx*40,vy:-d.ny*40,vz:-d.nz*40});
 for(let i=0;i<30&&!r.docked;i++)run.step(.016,{fire:true});assert.equal(r.docked,true);return run;
}

test('the cast come aboard with their chapters, each where their work is, the rooms built moving three of them',()=>{
 assert.deepEqual(Crew.aboard([]).map(c=>c.id),[]);
 assert.deepEqual(Crew.aboard(['cold']).map(c=>c.id),['isa','tam']);
 assert.deepEqual(Crew.aboard(CHAPTERS).map(c=>c.id),['isa','tam','pip','marlow','wren']);
 const deck=Crew.aboard(CHAPTERS,[]),rooms=Crew.aboard(CHAPTERS,ALL),at=(l,id)=>l.find(c=>c.id===id);
 // With no rooms, Pip, Marlow and Wren are on the deck; with their rooms, in them.
 for(const id of ['pip','marlow','wren'])assert.equal(Deck.roomAt(at(deck,id).x,at(deck,id).z,ALL),null,id+' on the deck');
 assert.equal(Deck.roomAt(at(rooms,'pip').x,at(rooms,'pip').z,ALL),'garden');
 assert.equal(Deck.roomAt(at(rooms,'marlow').x,at(rooms,'marlow').z,ALL),'workshop');
 assert.equal(Deck.roomAt(at(rooms,'wren').x,at(rooms,'wren').z,ALL),'quarters');
 // Unknown chapters or rooms change nothing, and the list is the same every time.
 assert.deepEqual(Crew.aboard(['cold','nope'],['ballroom']),Crew.aboard(['cold']));assert.deepEqual(Crew.aboard(CHAPTERS,ALL),rooms);
});

test('each stands on a floor, clear of the ship, the stations, the furniture and each other, with room to walk round',()=>{
 const pad=Deck.pad();
 for(const rooms of [[],ALL,['garden'],['workshop','quarters']]){
  // With all six people brought home aboard too.
  const list=Crew.aboard(CHAPTERS,rooms,6),floors=Deck.floors(rooms);
  for(const c of list){
   // A figure stands on a floor; Isa's screen hangs on the back wall, within reach of it.
   if(c.screen)assert.ok(Math.abs(c.z-Deck.DECK.length/2)<.1&&Math.abs(c.x)<Deck.BOUNDS.x,c.id+' on the back wall');
   else assert.ok(floors.some(([a,b,z0,z1])=>c.x>=a&&c.x<=b&&c.z>=z0&&c.z<=z1),c.id+' on a floor in '+rooms);
   assert.ok(Ground.gap(pad,c)>c.r+Ground.WALK.r,c.id+' clear of the ship');
   for(const s of Deck.STATIONS.filter(s=>s.solid))assert.ok(Math.hypot(c.x-s.x,c.z-s.z)>c.r+s.r,c.id+' clear of '+s.id);
   for(const m of Deck.ROOMS.filter(m=>rooms.includes(m.id))){
    assert.ok(Math.hypot(c.x-m.station.x,c.z-m.station.z)>c.r+m.station.r+Ground.WALK.r,c.id+' clear of '+m.station.id);
    const t=m.thing;assert.ok(!(Math.abs(c.x-t.x)<t.w/2+c.r&&Math.abs(c.z-t.z)<t.d/2+c.r),c.id+' clear of the '+t.kind);
   }
   for(const o of list)if(o!==c)assert.ok(Math.hypot(c.x-o.x,c.z-o.z)>c.r+o.r+2*Ground.WALK.r,c.id+' and '+o.id);
   // Clear of where the pilot steps down by the hatch.
   const w=Deck.walker();assert.ok(Math.hypot(c.x-w.x,c.z-w.z)>3,c.id+' clear of the hatch');
  }
 }
});

test('on the deck the crew are solid, and Fire faced at one in reach talks to them',()=>{
 const crew=Crew.aboard(['cold']),tam=crew.find(c=>c.id==='tam');
 const w=Deck.walker();w.x=tam.x;w.z=tam.z+4;face(w,tam.x,tam.z);
 for(let i=0;i<300;i++)Deck.walk(w,{thrust:true},STEP,[],crew);
 assert.ok(Math.hypot(w.x-tam.x,w.z-tam.z)>=tam.r+Ground.WALK.r-1e-6,'stopped by Old Tam');
 assert.equal(Deck.facing(w,[],crew)?.id,'tam');assert.equal(Deck.facing(w,[],[]),null);
 // In a run: the event names who's talked to.
 const run=docked(),r=run.state;run.setCrew(crew);assert.equal(run.hatch(),"out");assert.ok(r.deck);
 Object.assign(r.deck,{x:tam.x,z:tam.z+2,away:true});face(r.deck,tam.x,tam.z);assert.equal(run.facing()?.id,'tam');
 run.step(STEP,{});run.step(STEP,{fire:true});assert.deepEqual(r.events.filter(e=>e.kind!=='footstep'),[{kind:'talk',crew:'tam'}]);
 // A broken list is no crew.
 run.setCrew([{id:7},{id:'x',x:NaN,z:0},null]);assert.deepEqual(r.crew,[]);
});

test('each says one line at a time, the first not yet said whose need is met, then the latest again; the pilot named',()=>{
 const p={unlocked:['cold'],rooms:[],landings:0,outposts:0,ruins:0,rescued:0};let said=[];
 const next=id=>{const l=Crew.talk(id,p,said,'Ash');said=[...said,l.key];return l;};
 assert.match(next('isa').text,/Good to have you aboard, Ash\./);
 assert.equal(next('isa').key,'isa1','nothing new yet: the latest again');
 p.landings=1;assert.equal(next('isa').key,'isa2');p.outposts=1;p.rooms=['garden','workshop'];
 assert.equal(next('isa').key,'isa3');assert.equal(next('isa').key,'isa4');assert.equal(next('isa').key,'isa4');
 assert.equal(Crew.talk('isa',{},[],'').text.includes('Pilot'),true,'no name: Pilot');
 assert.equal(Crew.talk('nobody',p,[]),null);
 // Pip's garden line only with the garden; Marlow's workshop line only with the workshop.
 assert.ok(!Crew.LINES.pip.filter(l=>Crew.met(l.need,{rooms:['workshop']})).some(l=>l.key==='pip4'));
 assert.ok(Crew.LINES.pip.filter(l=>Crew.met(l.need,{rooms:['garden']})).some(l=>l.key==='pip4'));
});

test('the lines are short, British and never advice: no buy, sell or hold, no prices, no tickers',()=>{
 for(const [id,lines] of Object.entries(Crew.LINES)){
  assert.ok(Crew.byId(id),id);const keys=new Set();
  for(const l of lines){
   assert.ok(!keys.has(l.key));keys.add(l.key);assert.match(l.key,/^[a-z]{2,12}[0-9]{1,2}$/);
   assert.ok(l.text.length<=170,l.key+' is long');
   assert.ok(!/\b(buy|sell|hold|price|invest|profit|coin|token|\$)\b/i.test(l.text),l.key);
   assert.ok(!/\b(color|center|favorite|realize)\b/i.test(l.text),l.key+' spelling');
  }
 }
});

test('the story keeps what the crew have said, each once, and a broken record keeps only line keys',()=>{
 let s=Story.fresh();assert.deepEqual(s.talked,[]);
 s=Story.talked(s,'tam1');s=Story.talked(s,'tam1');s=Story.talked(s,'<b>');assert.deepEqual(s.talked,['tam1']);
 const back=Story.read(JSON.stringify({...s,talked:['tam1','isa2',7,'DROP TABLE','pip1','pip1']}));assert.deepEqual(back.talked,['tam1','isa2','pip1']);
 assert.deepEqual(Story.read('{}').talked,[]);
});

// The reviewer's findings on #497.
test('the crew talk only on the pilot\'s own floor, never through a wall; Isa is a screen on the wall, not a post in the way',()=>{
 const crew=Crew.aboard(['cold','ground'],['garden']),pip=crew.find(c=>c.id==='pip'),w=Deck.walker();
 // On the deck, by the garden's wall, facing Pip beyond it: nothing.
 w.x=Deck.BOUNDS.x;w.z=pip.z;face(w,pip.x,pip.z);assert.equal(Deck.roomAt(w.x,w.z,["garden"]),null);assert.ok(Math.hypot(pip.x-w.x,pip.z-w.z)<Deck.USE.reach+pip.r);
 assert.notEqual(Deck.facing(w,['garden'],crew)?.id,'pip');
 // In the garden with her: she talks.
 const m=Deck.ROOMS.find(x=>x.id==='garden');w.x=pip.x-m.side*2;w.z=pip.z;face(w,pip.x,pip.z);assert.equal(Deck.facing(w,['garden'],crew)?.id,'pip');
 // Walking the length of the back wall, nothing stops the pilot at Isa's screen, and facing it she talks.
 const isa=crew.find(c=>c.id==='isa');assert.equal(isa.solid,false);
 const v=Deck.walker();v.x=-9;v.z=Deck.BOUNDS.back;v.yaw=Math.PI/2;
 for(let i=0;i<180;i++)Deck.walk(v,{thrust:true},STEP,[],crew);assert.ok(v.x>isa.x+1,'walked past at '+v.x);
 v.x=isa.x;v.z=Deck.BOUNDS.back-1;face(v,isa.x,isa.z);assert.equal(Deck.facing(v,[],crew)?.id,'isa');
});
test('what the pilot has done, for the crew\'s lines, counts every landing, and ruins kept for good',()=>{
 assert.deepEqual(Crew.progressOf(),{unlocked:[],rooms:[],landings:0,outposts:0,ruins:0,rescued:0});
 // Landings come from the story's count, so a landing with nothing found still counts.
 const p=Crew.progressOf({unlocked:['cold'],counts:{landed:3,whale:2},rooms:['garden'],
  home:{outposts:{corvane:{},sunmere:{}},places:{corvane:{found:{ruin:'2026-11-11T12:00:00Z'}},dellin:{found:{vein1:'2026-11-11T12:00:00Z'}}},ruins:{corvane:{at:'x'},elthera:{at:'y'}}}});
 assert.deepEqual(p,{unlocked:['cold'],rooms:['garden'],landings:3,outposts:2,ruins:2,rescued:2});
 assert.equal(Crew.talk('tam',{...p,unlocked:['cold']},['tam1','tam2']).key,'tam3');
 assert.deepEqual(Crew.progressOf({counts:{landed:-4,whale:'x'},home:{places:null}}),Crew.progressOf());
});

// The people brought home (docs/WILDWAKE.md, "The people brought home"): out of the Whales, aboard by the count kept,
// up to six, each with a first name of the game's own and a word or two.
test('the people brought home come aboard one by one as the count grows, up to six, each with their own name and words',()=>{
 const Home=require('./static/keys/home.js');
 const folk=n=>Crew.aboard(['cold'],[],n).filter(c=>c.folk).map(c=>c.id);
 assert.deepEqual(folk(0),[]);assert.deepEqual(folk(1),['ade']);assert.deepEqual(folk(3),['ade','bryn','cass']);
 assert.deepEqual(folk(6),Crew.FOLK.map(p=>p.id));assert.deepEqual(folk(40),folk(6),'never more than six');
 for(const bad of [-1,1.5,'3',null,NaN])assert.deepEqual(folk(bad),[],String(bad));
 assert.ok(Crew.FOLK.every(p=>p.name&&!Crew.CREW.some(c=>c.name.includes(p.name))),'none shares a cast name');
 for(const p of Crew.aboard(['cold'],[],6).filter(c=>c.folk)){assert.equal(p.solid,true);assert.equal(p.crew,true);
  // A word or two each: the first, then the second, then the second again, with everyone aboard and every room built.
  const all={unlocked:Crew.CREW.map(c=>c.from),rooms:['garden','workshop','quarters']};
  const one=Crew.talk(p.id,all),two=Crew.talk(p.id,all,[one.key]),again=Crew.talk(p.id,all,[one.key,two.key]);
  assert.match(one.text,new RegExp('^'+p.name+': '));assert.notEqual(one.key,two.key);assert.equal(again.key,two.key);
  // A Whale can come first: just after the first chapter, with no rooms, nobody brought home names one of the cast who
  // isn't aboard yet, or the bunks: Bryn, Dov, Effie and Fen say their first line again till then.
  const early={unlocked:['cold'],rooms:[]},away=Crew.CREW.filter(c=>c.from!=='cold').map(c=>c.name);
  const said=[Crew.talk(p.id,early),Crew.talk(p.id,early,[one.key])];
  assert.equal(said[1].key,['bryn','dov','effie','fen'].includes(p.id)?one.key:two.key,p.id);
  for(const l of said){for(const name of away)assert.ok(!l.text.includes(name),l.key+' names '+name);assert.ok(!/bunk/i.test(l.text),l.key);}}
 // The home record keeps the count: one more each time, through a write and a read, and never below nothing.
 let r=Home.fresh();assert.equal(r.brought,0);r=Home.bringHome(Home.bringHome(r));assert.equal(Home.read(Home.write(r)).brought,2);
 for(const bad of [-3,2.5,'7',null])assert.equal(Home.read(JSON.stringify({brought:bad})).brought,0,String(bad));
 assert.equal(Home.read(JSON.stringify({brought:1e9})).brought,Home.MOST_BROUGHT);
});

// The logbook's "Aboard" (docs/WILDWAKE.md, life aboard step 3): a line already said, looked up by its key, with who
// said it and the pilot's name in; a key no one has is nothing.
test('a line already said is found by its key for the logbook, with who said it and the pilot\'s name in',()=>{
 assert.deepEqual(Crew.said('isa1','Ash'),{key:'isa1',who:'isa',name:'Captain Isa Ferro',folk:false,
  text:'Captain Isa, on the screen: "Good to have you aboard, Ash. Keep the Taurus in one piece and we\'ll call it a good day."'});
 assert.match(Crew.said('isa1').text,/aboard, Pilot\./);assert.match(Crew.said('isa1','  ').text,/aboard, Pilot\./);
 const ade=Crew.said('ade2');assert.equal(ade.who,'ade');assert.equal(ade.name,'Ade');assert.equal(ade.folk,true);assert.match(ade.text,/^Ade: /);
 for(const bad of ['isa9','nobody1','',null,undefined,'__proto__','constructor'])assert.equal(Crew.said(bad),null,String(bad));
 // Every line anyone can say can be found again, by the one who says it.
 for(const [who,lines] of Object.entries(Crew.LINES))for(const l of lines){const s=Crew.said(l.key);assert.equal(s.who,who);assert.equal(s.key,l.key);}
});
