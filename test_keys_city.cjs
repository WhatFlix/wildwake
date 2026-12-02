// No Man's Keys' coin cities (static/keys/city.js), without a browser: each world's city from its coin's exact id and
// home chain, never its ticker or its move; the same city every time and whichever way the coin moved; standing beyond
// the ridges' crest where the pilot can't walk, so the valley is just as it was; and colours that are the game's own,
// clear of each coin's brand and of the gain, loss and warning colours.
const test=require('node:test');const assert=require('node:assert/strict');
const C=require('./static/keys/city.js'),G=require('./static/keys/ground.js');
const sys=(id,home=null,extra={})=>({id,coin:{id,name:id,symbol:extra.symbol||'',home,change:extra.change??1}});

test('Bitcoin, Ethereum and Solana each have a city made by hand, by their exact id',()=>{
 assert.deepEqual(C.styleOf(sys('bitcoin')),{style:'vault',grand:true});
 assert.deepEqual(C.styleOf(sys('ethereum','ethereum')),{style:'lattice',grand:true});
 assert.deepEqual(C.styleOf(sys('solana','solana')),{style:'rail',grand:true});
 assert.equal(C.cityOf(sys('bitcoin')).landmark.kind,'monolith');
 assert.equal(C.cityOf(sys('ethereum','ethereum')).landmark.kind,'platforms');
 assert.equal(C.cityOf(sys('solana','solana')).landmark.kind,'loop');
});

test('every other coin has a smaller city in its home chain\'s style, never matched by its ticker',()=>{
 assert.deepEqual(C.styleOf(sys('jupiter','solana')),{style:'rail',grand:false});
 assert.deepEqual(C.styleOf(sys('pepe','ethereum')),{style:'lattice',grand:false});
 assert.deepEqual(C.styleOf(sys('aerodrome','base')),{style:'lattice',grand:false});
 assert.deepEqual(C.styleOf(sys('dogecoin')),{style:'vault',grand:false},'a chain of its own: a smaller vault');
 assert.deepEqual(C.styleOf(sys('some-token','tron')),{style:'spires',grand:false},'a chain with no city of its own: the spires');
 // A coin that shares a ticker with Bitcoin, or wraps it, isn't Bitcoin.
 assert.equal(C.styleOf(sys('wrapped-bitcoin','ethereum',{symbol:'BTC'})).grand,false);
 assert.equal(C.styleOf(sys('btc',null,{symbol:'BTC'})).grand,false);
 // A town or a grand city has its towers, but for the few left out of its streets.
 for(const [c,n] of [[C.cityOf(sys('jupiter','solana')),C.COUNT.town],[C.cityOf(sys('bitcoin')),C.COUNT.grand]]){
  assert.ok(c.towers.length<=n&&c.towers.length>=n*.75,c.id+' '+c.towers.length);}
});

test('a city is the same every time, and whichever way its coin moved',()=>{
 for(const id of ['bitcoin','ethereum','jupiter','dogecoin']){
  const up=C.cityOf(sys(id,id==='jupiter'?'solana':null,{change:24})),down=C.cityOf(sys(id,id==='jupiter'?'solana':null,{change:-24})),none=C.cityOf(sys(id,id==='jupiter'?'solana':null,{change:null}));
  assert.deepEqual(up,down,id);assert.deepEqual(up,none,id);
 }
 assert.notDeepEqual(C.cityOf(sys('jupiter','solana')).towers,C.cityOf(sys('bonk','solana')).towers,'two coins, two cities');
});

test('a city stands beyond the ridges\' crest, where the pilot can\'t walk, and on the valley\'s ground',()=>{
 for(const s of [sys('bitcoin'),sys('ethereum','ethereum'),sys('solana','solana'),sys('jupiter','solana'),sys('x','tron')]){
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

test('nothing in a city reads the market, a price or a ticker, and nothing in it is worth money',()=>{
 const text=require('node:fs').readFileSync('static/keys/city.js','utf8').replace(/\/\/.*$/gm,'');
 assert.ok(!/\b(change|price|market_cap|symbol|ticker|usd|buy|sell|token)\b/i.test(text));
});

test('a pass leads out through the city: a street along each of the world\'s passes, with no tower, landmark or pylon in it',()=>{
 const G=require('./static/keys/ground.js'),W=require('./static/keys/world.js');
 const ids=[['bitcoin',null],['ethereum',null],['solana',null],['jupiter','solana'],['pepe','ethereum'],['dogecoin',null],['some-token','tron'],
  ...Array.from({length:40},(_,i)=>['coin-'+i,['ethereum','solana','base',null,'tron'][i%5]])];
 // Clear of a street's middle line by this much more than the thing's own size.
 // (sizes are kept to the centimetre, so a centimetre's allowance)
 const clear=(c,x,z,size)=>c.streets.every(s=>x*Math.cos(s.a)+z*Math.sin(s.a)<=0||Math.abs(-x*Math.sin(s.a)+z*Math.cos(s.a))>=C.STREET.clear+size-.01);
 for(const [id,home] of ids){
  const c=C.cityOf(sys(id,home));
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
 // Each city's first twelve towers as they were before the streets, read from the ground before the world opened up:
 // [x, z, width, depth, height, lit]. Every one is still there, the same to the last figure, or it stood in a street.
 const BEFORE={"bitcoin":[[-187.25983410684748,-176.86375139441384,18.01,20.04,37.86,0.385],[-177.2781336792856,-199.50182268532424,17,15.02,71.79,0.648],[-164.8766446410562,-226.2942498370683,19.69,18.31,32.6,0.484],[-139.57266773634856,-241.30500328430273,24.24,20.23,48.68,0.562],[-117.71219050151478,-249.29084527767236,20.22,19.88,48.75,0.514],[-90.58131024699453,-255.87944735317762,19.08,13.48,55.02,0.154],[-64.72867437600031,-254.49236027831918,21.02,19.97,33.88,0.319],[-49.94369811661113,-286.8971046828282,24.93,20.19,32.6,0.578],[-27.98023054357117,-249.67042017850892,16.41,15.85,35.2,0.915],[-8.682766656926535,-255.76146946007833,16.86,14.2,30.44,0.24],[21.523895255008348,-252.10744681408482,23.53,19.26,51.12,0.376],[42.29997906694137,-280.00388067208263,14.94,14.5,28.74,0.486]],"pepe":[[-248.60886657240295,-125.9302847444404,13.81,14.17,28.32,0.246],[-204.94431883684214,-155.58027304022198,16.78,19.04,43.81,0.195],[-191.65635345322121,-191.90907009635416,11.92,13.67,33.16,0.713],[-143.9764189513689,-220.32769205861823,15.08,15.82,41.85,0.067],[-99.80428358396651,-239.91421619433768,15.58,16.98,19.01,0.416],[-68.5325260270671,-248.6781679129451,17.49,16.5,22.74,0.673],[-28.297315353703304,-288.14465749208176,15.86,14.32,25.61,0.673],[8.717147883241125,-253.3969109887093,12.68,8.98,55.91,0.959],[59.71830021767599,-282.216011399799,16.94,17.98,21.01,0.717],[87.92531802578408,-265.79870410118536,16.61,15.56,27.88,0.985],[132.57175481276488,-256.0759890405623,15.16,14.71,41.6,0.789],[163.38995643169707,-222.33342548099043,14.58,15.6,47.66,0.378]]};
 for(const [id,home] of [['bitcoin',null],['pepe','ethereum']]){
  const c=C.cityOf(sys(id,home));let kept=0;
  for(const [x,z,w,depth,h,lit] of BEFORE[id]){
   const now=c.towers.find(t=>t.x===x&&t.z===z);
   if(now){assert.deepEqual([now.w,now.depth,now.h,now.lit],[w,depth,h,lit],id+' tower at '+x+','+z);kept++;}
   else assert.ok(C.inStreet(c,x,z,Math.hypot(w,depth)/2-.01),id+' tower gone from outside a street');
  }
  assert.ok(kept>=8,id+' kept '+kept);
 }
});
