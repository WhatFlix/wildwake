// Wildwake's cities (static/keys/city.js), without a browser: each world's city from its star's place in the galaxy and
// its sector, never its weather; the same city every time and whichever way the wind blows; standing beyond the ridges'
// crest where the pilot can't walk, so the valley is just as it was; and colours that are the game's own, clear of the
// warning colours.
const test=require('node:test');const assert=require('node:assert/strict');
const C=require('./static/keys/city.js'),G=require('./static/keys/ground.js'),World=require('./static/keys/world.js');
const sys=(id,home=null,extra={})=>({id,coin:{id,name:id,symbol:'',rank:extra.rank??99,home,change:extra.change??1}});
// The three greatest stars, as a galaxy numbers them.
const core=()=>sys('corvane',null,{rank:1}),second=()=>sys('elthera','glass-verge',{rank:2}),third=()=>sys('sunmere','starherd-reach',{rank:3});

test('the three greatest stars each have a city made by hand, by their place in the galaxy',()=>{
 assert.deepEqual(C.styleOf(core()),{style:'vault',grand:true});
 assert.deepEqual(C.styleOf(second()),{style:'lattice',grand:true});
 assert.deepEqual(C.styleOf(third()),{style:'rail',grand:true});
 assert.equal(C.cityOf(core()).landmark.kind,'monolith');
 assert.equal(C.cityOf(second()).landmark.kind,'platforms');
 assert.equal(C.cityOf(third()).landmark.kind,'loop');
 // In the game's own galaxy, whatever the weather: its first three systems, and no others.
 for(const time of [0,5e11,1.8e12]){
  const g=World.build(World.own(time),7);
  assert.deepEqual(g.systems.slice(0,3).map(s=>C.styleOf(s)),[{style:'vault',grand:true},{style:'lattice',grand:true},{style:'rail',grand:true}]);
  assert.ok(g.systems.slice(3).every(s=>!C.styleOf(s).grand));
 }
});

test('every other world has a smaller city in its sector\'s style, never matched by its name',()=>{
 assert.deepEqual(C.styleOf(sys('tamsin','starherd-reach')),{style:'rail',grand:false});
 assert.deepEqual(C.styleOf(sys('pelham','glass-verge')),{style:'lattice',grand:false});
 assert.deepEqual(C.styleOf(sys('kessin','ursine-deep')),{style:'vault',grand:false});
 assert.deepEqual(C.styleOf(sys('aerowen','ember-drift')),{style:'spires',grand:false});
 assert.deepEqual(C.styleOf(sys('dapple')),{style:'vault',grand:false},'no sector: a smaller vault');
 assert.deepEqual(C.styleOf(sys('some-world','far-shoal')),{style:'spires',grand:false},'a sector with no city of its own: the spires');
 // Every sector of the game's own galaxy has a style, and the four between them use all four.
 const g=World.build(World.own(0),3),styles=new Set(g.systems.slice(3).map(s=>C.styleOf(s).style));
 assert.deepEqual([...styles].sort(),['lattice','rail','spires','vault']);
 // A world that shares the core's name, or has no place in the list, isn't the core.
 assert.equal(C.styleOf(sys('corvane',null,{rank:9})).grand,false);
 assert.equal(C.styleOf({id:'corvane'}).grand,false);
 // A town or a grand city has its towers, but for the few left out of its streets.
 for(const [c,n] of [[C.cityOf(sys('tamsin','starherd-reach')),C.COUNT.town],[C.cityOf(core()),C.COUNT.grand]]){
  assert.ok(c.towers.length<=n&&c.towers.length>=n*.75,c.id+' '+c.towers.length);}
});

test('a city is the same every time, and whichever way the wind blows',()=>{
 // The three grand cities, a town in a sector and one with none.
 for(const [id,home,rank] of [['corvane',null,1],['elthera','glass-verge',2],['sunmere','starherd-reach',3],['tamsin','starherd-reach',6],['dapple',null,5]]){
  const up=C.cityOf(sys(id,home,{rank,change:24})),down=C.cityOf(sys(id,home,{rank,change:-24})),none=C.cityOf(sys(id,home,{rank,change:null}));
  assert.deepEqual(up,down,id);assert.deepEqual(up,none,id);
 }
 assert.notDeepEqual(C.cityOf(sys('tamsin','starherd-reach')).towers,C.cityOf(sys('brindle','starherd-reach')).towers,'two coins, two cities');
});

test('a city stands beyond the ridges\' crest, where the pilot can\'t walk, and on the valley\'s ground',()=>{
 for(const s of [core(),second(),third(),sys('tamsin','starherd-reach'),sys('x','far-shoal')]){
  if(s.coin.rank<=3)assert.equal(C.cityOf(s).grand,true,s.id);
  const c=C.cityOf(s),near=[...c.towers.map(t=>Math.hypot(t.x,t.z)-Math.max(t.w,t.depth)*.75),Math.hypot(c.landmark.x,c.landmark.z)-10];
  for(const d of near)assert.ok(d>G.VALLEY.edge,s.id+' '+d.toFixed(1));
  for(const t of c.towers)assert.ok(Math.abs(t.x)<300&&Math.abs(t.z)<300,s.id);
  if(c.landmark.platforms)for(const p of c.landmark.platforms)assert.ok(Math.hypot(p.x,p.z)-p.r>G.VALLEY.edge);
  if(c.landmark.kind==='loop')assert.ok(c.landmark.r>G.VALLEY.edge);
  for(const t of c.towers)assert.ok(t.h>0&&t.w>0&&t.depth>0);
 }
});

test('the colours are the game\'s own: no brand colours, and no gain, loss or warning colours',()=>{
 const hsl=hex=>{const n=parseInt(hex.slice(1),16),r=(n>>16&255)/255,g=(n>>8&255)/255,b=(n&255)/255,mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,d=mx-mn;
  if(!d)return {h:0,s:0,l};const s=d/(1-Math.abs(2*l-1));let h=mx===r?((g-b)/d)%6:mx===g?(b-r)/d+2:(r-g)/d+4;return {h:(h*60+360)%360,s,l};};
 const brands=['#f7931a','#9945ff','#14f195','#19fb9b','#627eea'];
 for(const [k,st] of Object.entries(C.STYLES))for(const c of [st.body,st.trim,st.light,st.dark].filter(Boolean)){
  assert.ok(!brands.includes(c.toLowerCase()),k+' '+c);
  const {h,s}=hsl(c);
  assert.ok(!(s>.45&&((h>=85&&h<=165)||h<=15||h>=345)),k+' '+c+' reads as gain or loss');
  assert.ok(!(s>.6&&h>=35&&h<=55),k+' '+c+' reads as a warning');
 }
});

test('nothing in a city reads a market, a price or a ticker, and nothing in it is worth money',()=>{
 const text=require('node:fs').readFileSync('static/keys/city.js','utf8').replace(/\/\/.*$/gm,'');
 assert.ok(!/\b(change|price|market_cap|symbol|ticker|usd|buy|sell|token)\b/i.test(text));
});

test('a pass leads out through the city: a street along each of the world\'s passes, with no tower, landmark or pylon in it',()=>{
 const G=require('./static/keys/ground.js'),W=require('./static/keys/world.js');
 const ids=[['corvane',null,1],['elthera','glass-verge',2],['sunmere','starherd-reach',3],['tamsin','starherd-reach'],['pelham','glass-verge'],['dapple',null],['some-token','far-shoal'],
  ...Array.from({length:40},(_,i)=>['coin-'+i,['glass-verge','starherd-reach','ember-drift',null,'far-shoal'][i%5]])];
 // Clear of a street's middle line by this much more than the thing's own size.
 // (sizes are kept to the centimetre, so a centimetre's allowance)
 const clear=(c,x,z,size)=>c.streets.every(s=>x*Math.cos(s.a)+z*Math.sin(s.a)<=0||Math.abs(-x*Math.sin(s.a)+z*Math.cos(s.a))>=C.STREET.clear+size-.01);
 for(const [id,home,rank] of ids){
  const c=C.cityOf(sys(id,home,{rank}));if(rank)assert.equal(c.grand,true,id);
  // The streets are the ground's own passes.
  assert.deepEqual(c.streets.map(s=>s.a),G.passesOf({id,seed:W.hash('valley:'+id)}).map(p=>p.a));
  assert.ok(c.streets.length>=2,id);
  for(const t of c.towers)assert.ok(clear(c,t.x,t.z,Math.hypot(t.w,t.depth)/2),id+' tower');
  if(c.landmark.kind==='monolith'||c.landmark.kind==='spire')assert.ok(clear(c,c.landmark.x,c.landmark.z,9),id+' landmark');
  if(c.landmark.kind==='loop'){assert.ok(c.landmark.posts.length<=c.landmark.pylons,id+' posts');for(const p of c.landmark.posts)assert.ok(clear(c,p.x,p.z,1.2),id+' pylon');}
  // A walk straight out along a street from the crest past the city meets no tower's footprint.
  for(const s of c.streets)for(let d=226;d<=310;d+=2){const x=Math.cos(s.a)*d,z=Math.sin(s.a)*d;
   for(const t of c.towers)assert.ok(Math.hypot(x-t.x,z-t.z)>Math.hypot(t.w,t.depth)/2,id+' walked into a tower');}
 }
});

test('the towers a street leaves standing are exactly where they always were',()=>{
 // Each city's towers as they'd stand with no streets, by the same draws in the same order: [x, z, width, depth,
 // height, lit]. Every one is still there, the same to the last figure, or it stood in a street.
 const TAU=Math.PI*2,before=(id,size)=>{
  const own=World.random(World.hash('city:'+id)),n=C.COUNT[size],[lo,hi]=C.HEIGHT[size],[wlo,whi]=C.WIDTH[size],a0=own()*TAU,out=[];
  for(let i=0;i<n;i++){
   const a=a0+(i+.2+own()*.6)*TAU/n,far=own(),d=C.RING.from+far*(C.RING.to-C.RING.from);
   const w=wlo+own()*(whi-wlo),h=lo+Math.pow(own(),1.4)*(hi-lo)*(1-.35*far),depth=w*(.7+own()*.5),lit=own();
   out.push([Math.cos(a)*d,Math.sin(a)*d,+w.toFixed(2),+depth.toFixed(2),+h.toFixed(2),+lit.toFixed(3)]);
  }
  return out;
 };
 for(const [s,size] of [[core(),'grand'],[sys('pelham','glass-verge'),'town']]){
  const c=C.cityOf(s),id=s.id;let kept=0,gone=0;
  for(const [x,z,w,depth,h,lit] of before(id,size)){
   const now=c.towers.find(t=>t.x===x&&t.z===z);
   if(now){assert.deepEqual([now.w,now.depth,now.h,now.lit],[w,depth,h,lit],id+' tower at '+x+','+z);kept++;}
   else{assert.ok(C.inStreet(c,x,z,Math.hypot(w,depth)/2-.01),id+' tower gone from outside a street');gone++;}
  }
  assert.equal(kept,c.towers.length,id);assert.ok(gone>0,id+' has a street through its towers');assert.ok(kept>=C.COUNT[size]*.75,id+' kept '+kept);
 }
});
