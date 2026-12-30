// Wildwake's story (static/keys/story.js), without a browser: each chapter unlocked once, in order, by the first time
// the pilot does each kind of mission; URSA's waits on the first six and ten missions; the ending waits on the pilot's choice; what's kept on the device
// read safely; and nothing in the story reads a coin's move as good or bad, or is worth money.
const test=require('node:test');const assert=require('node:assert/strict');
const S=require('./static/keys/story.js');

test('crew favours start when accepted, need the right mission, and are handed back to their owner once',()=>{
 let s=S.advance(S.fresh(),[{kind:'started'},{kind:'defended',mission:'defend'}]).story;
 const first=S.acceptJob(s,'isa-watch','isa');assert.notEqual(first,s);assert.equal(s.jobs.length,0);
 s=first;assert.equal(S.job(s,'isa-watch').progress,0,'old missions do not complete a new favour');
 assert.equal(S.turnInJob(s,'isa-watch','isa'),s);assert.equal(S.acceptJob(s,'isa-watch','isa'),s);
 s=S.advance(s,[{kind:'done',mission:'salvage'}]).story;assert.equal(S.job(s,'isa-watch').state,'active');
 s=S.advance(s,[{kind:'defended',mission:'bonus'}]).story;assert.equal(S.job(s,'isa-watch').state,'ready');
 assert.equal(S.turnInJob(s,'isa-watch','tam'),s,'return to the person who asked');
 s=S.turnInJob(s,'isa-watch','isa');assert.equal(S.job(s,'isa-watch').state,'done');assert.equal(s.tracked,'');
 assert.equal(S.turnInJob(s,'isa-watch','isa'),s);assert.equal(S.acceptJob(s,'isa-watch','isa'),s);
 assert.deepEqual(S.read(S.write(s)),s,'old story fields and new jobs survive together');
});

test('crew favours reject unknown, unavailable and corrupt records without inventing progress',()=>{
 const cold=S.advance(S.fresh(),[{kind:'started'}]).story;
 for(const id of ['missing','__proto__','pip-rocks'])assert.equal(S.acceptJob(cold,id,'pip'),cold);
 assert.equal(S.acceptJob(cold,'isa-watch','tam'),cold);
 const s=S.read(JSON.stringify({...cold,jobs:[null,{id:'missing',start:0},{id:'isa-watch',start:-1},{id:'tam-weather',start:9},{id:'isa-watch',start:0,state:'done'}],tracked:'isa-watch'}));
 assert.equal(s.jobs.length,1);assert.equal(S.job(s,'isa-watch').state,'active');assert.equal(s.tracked,'isa-watch');
 const accepted=S.acceptJob(cold,'tam-weather','tam');assert.equal(S.trackJob(accepted,'missing'),accepted);
 assert.equal(S.job(S.read(S.write(accepted)),'tam-weather').state,'active');
 assert.equal(S.job(cold,'missing'),null);
 assert.equal(S.job(S.acceptJob(cold,'ade-watch','ade'),'ade-watch').state,'active','a rescued person in an older home save can still offer their favour');
});

test('a fresh story has nothing unlocked, and the first run started unlocks the first chapter, once',()=>{
 let s=S.fresh();assert.deepEqual([s.unlocked,s.read],[[],[]]);
 let out=S.advance(s,[{kind:'started'}]);assert.deepEqual(out.unlocked,['cold']);s=out.story;
 out=S.advance(s,[{kind:'started'}]);assert.deepEqual(out.unlocked,[],'never twice');assert.equal(out.story.start,2);
});

test('each kind of mission done for the first time unlocks its chapter',()=>{
 const after=(events)=>S.advance(S.advance(S.fresh(),[{kind:'started'}]).story,events).unlocked;
 assert.deepEqual(after([{kind:'defended',mission:'defend'}]),['warm']);
 assert.deepEqual(after([{kind:'defended',mission:'bonus'}]),['warm']);
 assert.deepEqual(after([{kind:'done',mission:'salvage'}]),['parts']);
 assert.deepEqual(after([{kind:'done',mission:'storm'}]),['weather']);
 assert.deepEqual(after([{kind:'done',mission:'land'}]),['ground']);
 assert.deepEqual(after([{kind:'done',mission:'raid'}]),['mother']);
 // The first seam cracked on the convoy's freighter finds a survivor; freeing it, and the first outpost built.
 assert.deepEqual(after([{kind:'haul',seam:0,open:[0]}]),['survivor']);
 assert.deepEqual(after([{kind:'freed',part:'heat_shield'}]),['convoy']);
 // An outpost alone waits for Wren's call (Codex on #428): see the test below.
 assert.deepEqual(after([{kind:'built',world:'dellin',parts:4}]),[]);
 assert.deepEqual(after([{kind:'haul',seam:0,open:[0]},{kind:'built',world:'dellin',parts:4}]),['survivor','beacon']);
 // Anything else counts for nothing.
 assert.deepEqual(after([{kind:'done',mission:'made-up'},{kind:'defended',mission:'salvage'},null,'x',{kind:'hit'}]),[]);
});

test('URSA\'s chapter waits on the first six chapters and ten missions, and unlocks in the same step as the last of them',()=>{
 let s=S.advance(S.fresh(),[{kind:'started'}]).story;
 const one=m=>m==='defend'?{kind:'defended',mission:'defend'}:{kind:'done',mission:m};
 for(let i=0;i<10;i++)s=S.advance(s,[one('defend')]).story;
 assert.ok(!s.unlocked.includes('dream'),'ten missions alone are not enough');
 for(const m of ['salvage','storm','land'])s=S.advance(s,[one(m)]).story;
 assert.ok(!s.unlocked.includes('dream'));
 const out=S.advance(s,[one('raid')]);
 assert.deepEqual(out.unlocked,['mother','dream']);
 // And with every chapter but not ten missions, it waits.
 let t=S.advance(S.fresh(),['started','defend','salvage','storm','land','raid'].map(m=>m==='started'?{kind:m}:one(m))).story;
 assert.equal(t.missions,5);assert.ok(!t.unlocked.includes('dream'));
});

test('chapters are kept in the story\'s order, and read and unread are tracked',()=>{
 let s=S.advance(S.fresh(),[{kind:'done',mission:'raid'},{kind:'started'},{kind:'done',mission:'salvage'}]).story;
 assert.deepEqual(s.unlocked,['cold','parts','mother']);
 assert.deepEqual(S.unread(s),['cold','parts','mother']);
 s=S.markRead(s,'parts');assert.deepEqual(S.unread(s),['cold','mother']);
 assert.equal(S.markRead(s,'parts'),s,'reading twice changes nothing');assert.equal(S.markRead(s,'nope'),s);
});

test('the story kept on the device is read safely: anything unreadable is left out, and a broken one starts afresh',()=>{
 const good=S.advance(S.fresh(),[{kind:'started'},{kind:'done',mission:'land'}]).story;
 assert.deepEqual(S.read(S.write(S.markRead(good,'cold'))),S.markRead(good,'cold'));
 for(const junk of ['','{','null','[]','"x"',undefined])assert.deepEqual(S.read(junk),S.fresh(),String(junk));
 const odd=S.read(JSON.stringify({start:-1,missions:1e300,storm:2.5,raid:3,unlocked:['dream','made-up','cold','cold'],read:['cold','warm'],pilot:'<b>Ash</b>\u0000 Vane!!'}));
 assert.deepEqual(odd,{...S.fresh(),raid:3,unlocked:['cold','dream'],read:['cold'],pilot:'bAshb Vane'});
});

test('every line is said by someone in the cast, and every chapter has a title and lines',()=>{
 for(const c of S.CHAPTERS){assert.ok(c.title&&c.lines.length>=3,c.id);
  for(const l of S.lines(c.id)){assert.ok(S.CAST[l.who],c.id+' '+l.who);assert.ok(l.text.length>0&&l.text.length<=220,c.id);}}
 assert.deepEqual(S.lines('nope'),[]);assert.equal(S.chapter('nope'),null);
});

test('the story keeps the game\'s rules: no money, no prices, no tickers, and no coin\'s move read as good or bad',()=>{
 const text=S.CHAPTERS.flatMap(c=>c.lines.map(l=>l[1])).concat(Object.values(S.CAST).flatMap(c=>[c.name,c.role,c.about])).join(' ');
 assert.ok(!/\b(usd|dollars?|price|prices|buy|sell|hold|profit|loss|gains?|wallet|token|reward|prize|pump|dump|moon|bullish|bearish|btc|eth|sol)\b/i.test(text),'no money or market words');
 assert.ok(!/\$/.test(text));
});

// Story PR 1 (docs/WILDWAKE.md, "The story"): a hero with a name and a home, and a reason to fly.
test('the pilot is named in the lines, and their home world too; with neither, the lines still read well',()=>{
 const t=S.lines('cold',{pilot:'Ash Vane',home:'Dellin'}).map(l=>l.text).join(' ');
 assert.match(t,/Ash Vane/);assert.match(t,/Dellin/);assert.doesNotMatch(t,/[{}]/);
 for(const c of S.CHAPTERS){const plain=S.lines(c.id).map(l=>l.text).join(' ');assert.doesNotMatch(plain,/[{}]|undefined|null/,c.id);}
 assert.match(S.lines('cold').map(l=>l.text).join(' '),/Pilot/);
});
test('a name is kept made safe: up to 20 letters, digits, spaces and a little punctuation, and an empty one is no name',()=>{
 let s=S.name(S.fresh(),'  Ash   Vane  ');assert.equal(s.pilot,'Ash Vane');
 assert.equal(S.name(s,'<script>x</script>').pilot,'scriptxscript');
 assert.equal(S.name(s,'A'.repeat(40)).pilot,'A'.repeat(20));
 assert.equal(S.name(s,'').pilot,'');assert.equal(S.name(s,null).pilot,'');
 assert.equal(S.read(S.write(s)).pilot,'Ash Vane');
});
test('the premise: URSA gave up the small worlds, its Whales collect them, and the Starherd is the refuge; the pilot looks for their convoy',()=>{
 assert.equal(S.CAST.ursa.name,'URSA');assert.ok(S.CAST.signal);
 const all=S.CHAPTERS.flatMap(c=>S.lines(c.id).map(l=>l.text)).join(' ');
 for(const w of ['URSA','Whale','Starherd','convoy','navigation'])assert.match(all,new RegExp(w),w);
 // The story never calls a world worth less for being small: the sums are URSA's, and the Starherd says otherwise.
 assert.match(all,/worth keeping|We don't/);
 // The first chapter opens on Isa with one thing to do, which the board offers at home: the Long Haul's signal. The
 // convoy's own transmission follows.
 const haul={flags:{haul:true}};
 assert.equal(S.lines('cold',haul)[0].who,'isa');assert.match(S.lines('cold',haul)[0].text,/Long Haul/);assert.equal(S.lines('cold',haul)[1].who,'signal');
 // The home world is the pilot's base now, which can change, never the convoy's lost birthplace.
 assert.doesNotMatch(all,/from \{home\}|convoy from/);
});

// Codex's playable thread: a survivor aboard the Long Haul, a Whale coming, the heat shield, and the first outpost
// where she works from then on. Every chapter has a face, and a consequence.
test('the convoy thread: Wren is found aboard the Long Haul, warns of a Whale, and works at the first outpost',()=>{
 assert.ok(S.CAST.wren);
 const order=S.CHAPTERS.map(c=>c.id);assert.ok(order.indexOf('survivor')<order.indexOf('convoy')&&order.indexOf('convoy')<order.indexOf('beacon'));
 const said=id=>S.lines(id).map(l=>l.who+': '+l.text).join(' ');
 // Wren is a recorded transmission until a beacon is built: the story claims nothing the game doesn't keep.
 assert.match(said('survivor'),/^wren: This is Wren/);assert.match(said('survivor'),/Whale/);assert.doesNotMatch(said('survivor'),/aboard|asleep|sleep pod/);
 assert.match(said('convoy'),/heat shield/);assert.match(said('convoy'),/beacon/);assert.match(said('beacon'),/^wren: /);
 // Nothing sends the pilot somewhere the game can't take them yet: storm landings wait for the fitted shield.
 assert.doesNotMatch(said('convoy'),/go down where|land (under|in) the storm/i);
 assert.match(said('beacon'),/still standing because you showed up/);
});

// Codex on #428: the thread in the order the pilot plays it, old saves caught up, and an opening a pilot with no home can play.
test('an outpost built before Wren is heard waits for her: her answer comes when her recording does, and the convoy chapter knows a beacon is lit',()=>{
 let s=S.advance(S.fresh(),[{kind:'started'},{kind:'built',world:'dellin',parts:4}]).story;
 assert.ok(!s.unlocked.includes('beacon'),'no answer to a call not yet made');
 const out=S.advance(s,[{kind:'haul',seam:0,open:[0]}]);assert.deepEqual(out.unlocked,['survivor','beacon']);
 const told=flags=>S.lines('convoy',{flags}).map(l=>l.text).join(' ');
 assert.match(told({}),/build one/);assert.doesNotMatch(told({built:true}),/build one/);assert.match(told({built:true}),/beacon/);
});
test('an old save is caught up from the home record: seams opened, the freighter freed and outposts built unlock their chapters, once, keeping what was read',()=>{
 const old=S.read(JSON.stringify({start:4,missions:6,unlocked:['cold','parts'],read:['cold','parts']}));
 const now=S.reconcile(old,{seams:6,freed:true,outposts:2});
 assert.deepEqual(now.unlocked,['cold','parts','survivor','convoy','beacon']);assert.deepEqual(now.read,['cold','parts']);
 assert.deepEqual([now.haul,now.convoy,now.built],[6,1,2]);
 assert.deepEqual(S.reconcile(now,{seams:6,freed:true,outposts:2}),now,'again changes nothing');
 // It never takes anything back, and anything odd counts as nothing.
 assert.deepEqual(S.reconcile(now,{seams:0,freed:false,outposts:0}),now);
 assert.deepEqual(S.reconcile(S.fresh(),{seams:-3,freed:'yes',outposts:NaN}),S.fresh());
 assert.deepEqual(S.reconcile(S.fresh(),null),S.fresh());
});
test('with no Long Haul to fly (no home chosen), the opening asks for nothing that isn\'t there',()=>{
 const t=S.lines('cold',{flags:{haul:false}}).map(l=>l.text).join(' ');
 assert.doesNotMatch(t,/Crack her seams/);assert.match(t,/convoy/);assert.match(S.lines('cold').map(l=>l.text).join(' '),/too faint/);
});

// Story PR 3 (docs/WILDWAKE.md, "The story", "The ending"): beyond the core. Three Whale runs after URSA first speaks,
// it notices the worlds it wrote off are still standing; the Starherd argues over what to do; the pilot chooses in the
// logbook, once, and the last chapter's lines follow the choice.
const toURSA=()=>{let s=S.advance(S.fresh(),[{kind:'started'}]).story;
 for(const m of ['salvage','storm','land','raid'])s=S.advance(s,[{kind:'done',mission:m}]).story;
 for(let i=0;i<6;i++)s=S.advance(s,[{kind:'defended',mission:'defend'}]).story;return s;};
test('the ending: three Whale runs after URSA speaks, it finds the worlds it wrote off still standing, and the Starherd argues over what to do with it',()=>{
 let s=toURSA();assert.ok(s.unlocked.includes('dream'));
 for(let i=0;i<2;i++)s=S.advance(s,[{kind:'done',mission:'whale'}]).story;
 assert.ok(!s.unlocked.includes('worth'),'two Whale runs are not enough');
 const out=S.advance(s,[{kind:'done',mission:'whale'}]);
 assert.deepEqual(out.unlocked,['worth','argument']);
 // Three Whale runs before URSA has spoken wait for it.
 let early=S.advance(S.fresh(),[{kind:'started'},...Array(3).fill({kind:'done',mission:'whale'})]).story;
 assert.ok(!early.unlocked.includes('worth'));
 assert.deepEqual(S.CHOICES.map(c=>c.id),['destroy','repair','take']);
 assert.deepEqual(S.CHOICES.map(c=>c.label),['Shut URSA down','Repair URSA','Take URSA over']);
 // Till the pilot chooses, the argument ends by asking them to; nothing beyond the core is said yet.
 const ask=S.lines('argument',{choice:''}).map(l=>l.text).join(' ');assert.match(ask,/logbook/);
 assert.equal(S.chapter('beyond').title,'Beyond the core');
});
test('the choice is made once, only once the argument is heard, and the last chapter follows it; anything else changes nothing',()=>{
 let s=toURSA();
 assert.deepEqual(S.choose(s,'repair'),{story:s,unlocked:[]},'not before the argument');
 s=S.advance(s,Array(3).fill({kind:'done',mission:'whale'})).story;
 for(const bad of ['', 'nope',null,'__proto__'])assert.deepEqual(S.choose(s,bad),{story:s,unlocked:[]},String(bad));
 const said={};
 for(const c of S.CHOICES){
  const out=S.choose(s,c.id);assert.equal(out.story.choice,c.id);assert.deepEqual(out.unlocked,['beyond']);
  assert.deepEqual(S.choose(out.story,'destroy'===c.id?'repair':'destroy'),{story:out.story,unlocked:[]},'once');
  said[c.id]=S.lines('beyond',{pilot:'Ash',choice:c.id}).map(l=>l.text).join(' ');
  assert.match(said[c.id],/Ash/);assert.doesNotMatch(said[c.id],/[{}]/);
  // The argument no longer asks once it's answered.
  assert.doesNotMatch(S.lines('argument',{choice:c.id}).map(l=>l.text).join(' '),/logbook/);
 }
 assert.equal(new Set(Object.values(said)).size,3,'each choice ends the story its own way');
 // No one is hurt whichever way it ends, and the small worlds were worth keeping every time.
 for(const t of Object.values(said)){assert.doesNotMatch(t,/\b(kill|killed|dead|die|died)\b/i);assert.match(t,/worth keeping/);}
 // Kept on the device, and read back safely: a choice only stands once the argument is unlocked.
 const kept=S.choose(s,'take').story,back=S.read(S.write(kept));
 assert.equal(back.choice,'take');assert.deepEqual([...back.unlocked].sort(),[...kept.unlocked].sort());
 assert.equal(S.read(JSON.stringify({...kept,choice:'gold'})).choice,'');
 assert.equal(S.read(JSON.stringify({choice:'repair',unlocked:['cold']})).choice,'');
 assert.equal(S.fresh().choice,'');
});

// The Hush (docs/PLAN.md, "The aliens: the Hush"): first contact, then the first shoal broken, where the story turns.
test('the Hush: hearing every note unlocks The quiet, and the first shoal broken after it unlocks Glass gardens, each once',()=>{
 let s=S.fresh(),out=S.advance(s,[{kind:'shoaldone'}]);
 // A shoal broken before first contact is counted, but its chapter waits for the quiet.
 assert.deepEqual(out.unlocked,[]);assert.equal(out.story.shoal,1);assert.equal(out.story.missions,1);
 out=S.advance(out.story,[{kind:'note'}]);assert.deepEqual(out.unlocked,['quiet','glass']);assert.equal(out.story.quiet,1);
 out=S.advance(out.story,[{kind:'note'},{kind:'shoaldone'}]);assert.deepEqual(out.unlocked,[]);
 const text=id=>S.CHAPTERS.find(c=>c.id===id).lines.map(l=>l[1]).join(' ');
 // The quiet gives the pilot the note; Glass gardens is the turn: URSA saw them coming, and the bears were its own.
 assert.match(text('quiet'),/Strike a shard while it's still ringing/);assert.match(text('glass'),/URSA saw them coming/);
 assert.match(text('glass'),/the bears were never an enemy's army/);
 // Kept on the device like the rest.
 const kept=S.read(JSON.stringify(out.story));assert.equal(kept.quiet,2);assert.equal(kept.shoal,2);assert.ok(kept.unlocked.includes('glass'));
});

// The Hush cast (the old branch's cast): the Hush is a cast member even though main's chapters carry its turn.
test('the cast names The Hush, as in the old branch',()=>{
 assert.equal(S.CAST.hush.name,'The Hush');
 assert.ok(S.CAST.hush.role&&S.CAST.hush.about);
});

// The campaign's acts (docs/PLAN.md, step 10; docs/WILDWAKE.md, "The campaign"): the war on the ground has its chapters,
// and every chapter belongs to one act, in the story's order.
test('the war on the ground: the first valley held, a valley lost and three held each unlock a chapter, once, and a valley held is a mission done',()=>{
 let out=S.advance(S.fresh(),[{kind:'battled',winner:'starherd'}]);
 // Held before first contact is counted, but its chapter waits for The quiet.
 assert.deepEqual(out.unlocked,[]);assert.equal(out.story.held,1);assert.equal(out.story.missions,1);
 out=S.advance(out.story,[{kind:'note'}]);assert.deepEqual(out.unlocked,['quiet','valley']);
 out=S.advance(out.story,[{kind:'battled',winner:'hush'}]);assert.deepEqual(out.unlocked,['fallen']);assert.equal(out.story.fallen,1);
 assert.equal(out.story.missions,2,'a valley lost is no mission done');
 out=S.advance(out.story,[{kind:'battled',winner:'hush'},{kind:'battled',winner:'starherd'}]);assert.deepEqual(out.unlocked,[]);
 out=S.advance(out.story,[{kind:'battled',winner:'starherd'}]);assert.deepEqual(out.unlocked,['line']);assert.equal(out.story.held,3);
 out=S.advance(out.story,[{kind:'battled',winner:'starherd'},{kind:'battled',winner:'nobody'},{kind:'battled'}]);assert.deepEqual(out.unlocked,[]);assert.equal(out.story.held,4);
 // Kept on the device like the rest.
 const kept=S.read(JSON.stringify(out.story));assert.equal(kept.held,4);assert.equal(kept.fallen,2);assert.ok(kept.unlocked.includes('line'));
 // What they say: the held world mends a shield, the lost one can be won back, and the line leads to the choice.
 const text=id=>S.CHAPTERS.find(c=>c.id===id).lines.map(l=>l[1]).join(' ');
 assert.match(text('valley'),/Land a shield short and they'll see to it/);assert.match(text('fallen'),/It can be won back/);assert.match(text('line'),/decide what it is to us/);
});

test('every chapter belongs to exactly one act, in the story\'s order, and each act says how far through it the pilot is',()=>{
 const all=S.ACTS.flatMap(a=>a.chapters);
 assert.deepEqual(all,S.CHAPTERS.map(c=>c.id),'the acts, end to end, are the chapters in order');
 assert.deepEqual(S.ACTS.map(a=>a.title),['Act 1: Finding the convoy','Act 2: The Hush arrive','Act 3: The choice about URSA']);
 assert.deepEqual(S.acts(S.fresh()).map(a=>[a.unlocked,a.total,a.done]),[[0,10,false],[0,5,false],[0,4,false]]);
 const some=S.acts({unlocked:['cold','warm','quiet','glass','valley','fallen','line','nonsense']});
 assert.deepEqual(some.map(a=>[a.unlocked,a.done]),[[2,false],[5,true],[0,false]]);
 assert.deepEqual(S.acts(null).map(a=>a.unlocked),[0,0,0]);
});
