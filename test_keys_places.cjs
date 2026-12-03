'use strict';
// The places to find on a world (static/keys/places.js; docs/WILDWAKE.md, "Wildwake, milestone 2: a world to walk"),
// and how the home record keeps the ones found (static/keys/home.js). Made-up worlds only.
const test=require('node:test'),assert=require('node:assert/strict');
const P=require('./static/keys/places.js'),G=require('./static/keys/ground.js'),H=require('./static/keys/home.js');
const sys=(id,pattern=0)=>({id,world:{pattern,hue:.4,rings:0,moons:0,clouds:0,tilt:0}});
const valley=(id,pattern)=>G.valleyOf(sys(id,pattern));
const WORLDS=['corvane','elthera','sunmere','dapple','tamsin','harbren','pump-fun','x','a.b_c-d'];
const NOW=Date.parse('2026-11-11T12:00:00Z');
const market={systems:[]},practice={practice:true,systems:[]};

test('a world\'s places come from its coin id alone: the same every time, each kind as often as it should be',()=>{
 for(const id of WORLDS)for(const pattern of [0,1,2,3]){
  const a=P.placesOf(valley(id,pattern)),b=P.placesOf(valley(id,pattern));
  assert.deepEqual(a,b);
  const count=k=>a.filter(p=>p.kind===k).length;
  for(const k of P.KINDS){const [least,most]=P.COUNT[k];assert.ok(count(k)>=least&&count(k)<=most,id+' '+k+' '+count(k));}
  assert.equal(new Set(a.map(p=>p.id)).size,a.length);
  for(const p of a)assert.ok(P.IDS.includes(p.id),p.id);
 }
 // Different worlds, different places.
 const at=id=>P.placesOf(valley(id,0)).find(p=>p.id==='waymark');
 assert.notDeepEqual(at('corvane'),at('sunmere'));
});

test('places lie out in the open country, well apart the shortest way round the wrap, on ground level enough to stand on',()=>{
 for(const id of WORLDS)for(const pattern of [0,1,2,3]){
  const v=valley(id,pattern),list=P.placesOf(v);
  for(const p of list){
   const out=G.apart({x:0,z:0},p);
   // Past the city (it ends at 294 metres) and where the ridges have come down (420), never in the valley.
   assert.ok(out>=P.LIE.near-1e-9&&out<=P.LIE.far+1e-9,id+' '+p.id+' at '+out);
   assert.ok(Math.abs(p.x)<G.OPEN.size/2&&Math.abs(p.z)<G.OPEN.size/2);
   // Level across its footprint, at every point checked (its middle, and 16 ways round at 3 and 6 metres), not only
   // at its middle.
   assert.equal(P.FOOT.length,33);
   for(const [dx,dz] of P.FOOT)assert.ok(G.slope(v,p.x+dx,p.z+dz)<=P.LIE.steep,id+' '+pattern+' '+p.id+' slope '+G.slope(v,p.x+dx,p.z+dz));
   assert.equal(p.y,G.height(v,p.x,p.z));
   for(const q of list)if(q!==p)assert.ok(G.apart(p,q)>=P.LIE.apart,id+' '+p.id+' and '+q.id);
  }
 }
});

test('a place is found close by, the shortest way round the wrap, and only close by',()=>{
 const way={id:'waymark',kind:'waymark',x:1190,y:0,z:0},vein={id:'vein1',kind:'vein',x:-1195,y:0,z:5};
 // Standing just over the world's edge from both: 10 and 6 metres away round the wrap, nearest first.
 assert.deepEqual(P.within([way,vein],{x:-1200,z:0}).map(p=>p.id),['vein1','waymark']);
 assert.deepEqual(P.within([way,vein],{x:1000,z:0}),[]);
 assert.deepEqual(P.within([way],{x:1190,z:P.FIND}).map(p=>p.id),['waymark']);
 assert.deepEqual(P.within([way],{x:1190,z:P.FIND+.01}),[]);
});

test('the compass points the way to the ship, the outpost, the nearest place not found and the waymark once seen',()=>{
 const places=[{id:'waymark',kind:'waymark',x:0,z:-900},{id:'vein1',kind:'vein',x:500,z:0},{id:'wreck1',kind:'wreck',x:-700,z:0}];
 const at={x:0,z:0};
 let marks=P.compass({at,yaw:0,places,ship:{x:0,z:100},outpost:{x:30,z:0}});
 const by=kind=>marks.find(m=>m.kind===kind);
 // Facing -z: the ship behind, the outpost and the vein to the right, and the waymark not seen yet.
 assert.deepEqual(marks.map(m=>[m.kind,m.id]),[['ship','ship'],['outpost','outpost'],['next','vein1']]);
 assert.ok(Math.abs(Math.abs(by('ship').way)-Math.PI)<1e-9);
 assert.ok(Math.abs(by('next').way-Math.PI/2)<1e-9);assert.equal(by('next').distance,500);
 // Turned to face the vein (east), with the vein found: the next is the wreck, straight behind.
 marks=P.compass({at,yaw:Math.PI/2,places,ship:{x:0,z:100},found:['vein1']});
 assert.deepEqual(marks.map(m=>[m.kind,m.id]),[['ship','ship'],['next','wreck1']]);
 assert.ok(Math.abs(Math.abs(marks[1].way)-Math.PI)<1e-9);
 // Once seen, the waymark is on it too, as its own mark; with everything found, the waymark is still shown.
 marks=P.compass({at,yaw:0,places,ship:{x:0,z:0},seen:['waymark']});
 assert.deepEqual(marks.map(m=>m.kind),['ship','next','waymark']);
 assert.ok(Math.abs(marks.find(m=>m.kind==='waymark').way)<1e-9);
 marks=P.compass({at,yaw:0,places,found:['vein1','wreck1','waymark']});
 assert.deepEqual(marks.map(m=>m.kind),['waymark']);
 // The way round the wrap: a place 2,300 metres east is 100 metres west.
 marks=P.compass({at:{x:-1150,z:0},yaw:0,places:[{id:'ruin',kind:'ruin',x:1150,z:0}]});
 assert.ok(Math.abs(marks[0].way+Math.PI/2)<1e-9);assert.ok(Math.abs(marks[0].distance-100)<1e-9);
 // The waymark is seen within the haze's reach.
 assert.equal(P.sees({x:0,z:0},{x:0,z:P.SEE}),true);assert.equal(P.sees({x:0,z:0},{x:0,z:P.SEE+1}),false);
});

test('places found are kept by world and place, the first time kept, and the waymark found is seen',()=>{
 let r=H.findPlace(H.fresh(),market,'sunmere','vein1',NOW);
 r=H.findPlace(r,market,'sunmere','vein1',NOW+60e3);
 r=H.findPlace(r,market,'sunmere','waymark',NOW+120e3);
 r=H.read(H.write(r));
 assert.deepEqual(r.places.sunmere,{found:{waymark:'2026-11-11T12:02:00.000Z',vein1:'2026-11-11T12:00:00.000Z'},seen:'2026-11-11T12:02:00.000Z'});
 assert.deepEqual(H.placesOn(r,market,'sunmere'),{found:['waymark','vein1'],seen:['waymark'],dug:{},cut:{}});
 assert.deepEqual(H.placesOn(r,market,'corvane'),{found:[],seen:[],dug:{},cut:{}});
 // Seen from afar, the waymark is kept as seen, not found.
 r=H.seeWaymark(r,market,'corvane',NOW);
 assert.deepEqual(H.placesOn(r,market,'corvane'),{found:[],seen:['waymark'],dug:{},cut:{}});
 // Never a place a world can't have, a world by anything but its id, or a name every object inherits.
 for(const [world,id] of [['sunmere','vein4'],['sunmere','city'],['sunmere','constructor'],['Sunmere!','vein1'],['','vein1'],['constructor','__proto__']]){
  assert.deepEqual(H.findPlace(H.fresh(),market,world,id,NOW).places,{},world+' '+id);
 }
 // A world id that's a name objects inherit is still its own world, kept as one.
 assert.deepEqual(Object.keys(H.findPlace(H.fresh(),market,'constructor','ruin',NOW).places),['constructor']);
 assert.deepEqual(H.placesOn(H.fresh(),market,'constructor'),{found:[],seen:[],dug:{},cut:{}});
});

test('a practice galaxy\'s worlds keep their places apart from the market\'s',()=>{
 let r=H.findPlace(H.fresh(),practice,'sunmere','ruin',NOW);
 assert.deepEqual(r.places,{});assert.deepEqual(Object.keys(r.practice_places),['sunmere']);
 assert.deepEqual(H.placesOn(r,market,'sunmere').found,[]);
 assert.deepEqual(H.placesOn(r,practice,'sunmere').found,['ruin']);
});

test('the record keeps places for at most 64 worlds, letting the one visited longest ago go first, and cleans what it reads',()=>{
 let r=H.fresh();
 for(let i=0;i<70;i++)r=H.findPlace(r,market,'world-'+i,'vein1',NOW+i*1e3);
 assert.equal(Object.keys(r.places).length,H.MOST_PLACE_WORLDS);
 for(let i=0;i<6;i++)assert.equal(r.places['world-'+i],undefined);
 assert.ok(r.places['world-69']&&r.places['world-6']);
 // A world found again is visited again, so it's kept over one visited since.
 r=H.findPlace(r,market,'world-6','ruin',NOW+100e3);r=H.findPlace(r,market,'new','ruin',NOW+101e3);
 assert.ok(r.places['world-6']);assert.equal(r.places['world-7'],undefined);
 // A landing counts as a visit: the world landed on longest ago goes first, whenever its places were found. A landing
 // on a world with nothing found keeps nothing.
 r=H.landOn(r,market,'world-8',NOW+200e3);r=H.landOn(r,market,'nothing-here',NOW+201e3);
 assert.equal(r.places['world-8'].landed,new Date(NOW+200e3).toISOString());assert.equal(r.places['nothing-here'],undefined);
 for(const w of ['w-a','w-b'])r=H.findPlace(r,market,w,'ruin',NOW+300e3);
 assert.ok(r.places['world-8']);assert.equal(r.places['world-9'],undefined);assert.equal(r.places['world-10'],undefined);
 // A world goes by the latest of its landing and its finds: a landing kept from long ago doesn't send it first.
 r=H.landOn(r,market,'world-13',NOW-1e6);r=H.findPlace(r,market,'w-c','ruin',NOW+300e3);
 assert.equal(r.places['world-11'],undefined);assert.ok(r.places['world-12']&&r.places['world-13']);
 // Every field filled for 64 worlds, in the market's galaxy and a practice one: about 550 bytes a world, about 70 KB
 // in all, well inside what the account keeps (256 KB for the whole save).
 const all={};
 for(let i=0;i<64;i++){const at=new Date(NOW+i).toISOString(),times=ids=>Object.fromEntries(ids.map(x=>[x,at]));
  all['a-world-with-a-longish-coin-id-'+i]={found:times(P.IDS),seen:at,dug:times(['vein1','vein2','vein3']),cut:times(['wreck1','wreck2']),landed:at};}
 const full=H.read(JSON.stringify({places:all,practice_places:all}));
 assert.equal(Object.keys(full.places).length,64);assert.equal(Object.keys(full.practice_places).length,64);
 assert.ok(H.write(full).length<80*1024,'record '+H.write(full).length);
 // An edited record reads as the nearest whole one: only known places, readable times, digs on veins and cuts on wrecks.
 const edited=H.read(JSON.stringify({places:{
  sunmere:{found:{vein1:'2026-11-10T10:00:00Z',vein9:'2026-11-10T10:00:00Z',ruin:'not a time',wreck1:5},seen:'nope',
   dug:{vein1:'2026-11-10T11:00:00Z',wreck1:'2026-11-10T11:00:00Z'},cut:{wreck2:'2026-11-10T12:00:00Z',vein2:'2026-11-10T12:00:00Z'}},
  empty:{found:{}},broken:'yes',list:[1,2],'Bad Id!':{found:{ruin:'2026-11-10T10:00:00Z'}}},practice_places:[]}));
 assert.deepEqual(edited.places,{sunmere:{found:{vein1:'2026-11-10T10:00:00.000Z'},dug:{vein1:'2026-11-10T11:00:00.000Z'},cut:{wreck2:'2026-11-10T12:00:00.000Z'}}});
 assert.deepEqual(edited.practice_places,{});
 // A record from before places were kept reads with none.
 assert.deepEqual(H.read(JSON.stringify({version:1,home:null})).places,{});
});

test('a world landed on last outlasts one landed on before it, whether or not its first landing was kept (review on #488)',()=>{
 const T=NOW,min=60e3;let r=H.fresh();
 for(let i=0;i<62;i++)r=H.findPlace(r,market,'old-'+i,'ruin',T-1e9);
 // World a: found, landed on at T+30 minutes, found again. World b: landed on at T+20 (nothing found yet, so not
 // kept), then found at T+32.
 r=H.findPlace(r,market,'a','ruin',T);r=H.landOn(r,market,'a',T+30*min);r=H.findPlace(r,market,'a','vein1',T+35*min);
 r=H.landOn(r,market,'b',T+20*min);r=H.findPlace(r,market,'b','ruin',T+32*min);
 // 63 more worlds later: the old ones go, then b (latest T+32) before a (latest T+35).
 for(let i=0;i<63;i++)r=H.findPlace(r,market,'new-'+i,'ruin',T+60*min+i);
 assert.ok(r.places.a);assert.equal(r.places.b,undefined);
});
