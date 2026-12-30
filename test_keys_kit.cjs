// Sidearms on foot in Wildwake (static/keys/kit.js), as the armoury is the ship's weapon: every frame and every
// setting fires the same bolts a second, as far, and a bear takes the same hits, so a score is a score whatever the
// pilot carries. A design is made whole whatever it was, travels as a short code, and only the pistol is carried from
// the start: the rest are found on the ground.
const test=require('node:test');const assert=require('node:assert/strict');
const Kit=require('./static/keys/kit.js'),Armoury=require('./static/keys/armoury.js'),World=require('./static/keys/world.js');

test('every frame, at every setting, fires the same bolts a second and reaches as far, and a bear takes the same hits',()=>{
 assert.equal(Kit.RANGE,80);assert.equal(Kit.shots({}).speed*Kit.shots({}).life,80);
 const seen=new Set();
 for(const frame of Kit.ORDER)for(const speed of [28,40,56])for(const spread of [0,1])for(const gap of [.04,.1]){
  const s=Kit.shots({frame,speed,spread,gap}),st=Kit.stats({frame,speed,spread,gap});
  assert.equal(st.perSecond,3.3,frame);assert.equal(st.reach,Kit.RANGE,frame);assert.equal(s.hits,Kit.BASE.hits);
  assert.ok(Math.abs(s.speed*s.life-Kit.RANGE)<1e-9);assert.ok(s.most*s.cooldown>=s.life,frame+': enough bolts in flight');
  seen.add(frame+':'+s.bolts.length);
 }
 // How they differ: one bolt, a fan of three, a burst of three, or one slow heavy bolt.
 assert.deepEqual([...seen],['pistol:1','scatter:3','repeater:3','lance:1']);
 assert.ok(Kit.shots({frame:'repeater'}).bolts.every((b,i)=>b.yaw===0&&Math.abs(b.delay-i*.06)<1e-9));
 assert.ok(Kit.shots({frame:'scatter',spread:1}).bolts[2].yaw>Kit.shots({frame:'scatter',spread:0}).bolts[2].yaw);
 assert.equal(Kit.shots({frame:'lance',speed:40}).speed,20);assert.equal(Kit.shots({frame:'lance'}).size,2);
 // A bear takes two hits at one bolt every 0.3 seconds: 0.6 seconds of steady aim, as the cutter's beam needs.
 assert.equal(Kit.BASE.hits*Kit.BASE.cooldown,.6);
});

test('any design is made whole: a frame from the list, each slider in its range and on its steps, a colour and a safe name',()=>{
 assert.deepEqual(Kit.tidy(null),Kit.DEFAULT);
 const t=Kit.tidy({frame:'cannon',speed:999,spread:-4,gap:NaN,size:'big',colour:'red',name:'<b>Big</b> one!!!'});
 assert.deepEqual(t,{frame:'pistol',speed:56,spread:0,gap:.06,size:1,colour:'#7debe8',name:'bBigb one'});
 assert.equal(Kit.tidy({frame:'lance'}).name,'Lance');
 assert.equal(Kit.tidy({speed:40.4}).speed,40);
});

test('a design travels as a short KIT1 code and back, whatever its case; a mistyped or another kind of code is no sidearm',()=>{
 const w={frame:'scatter',speed:50,spread:.25,gap:.08,size:1.3,colour:'#ff8800',name:'Fan Club'};
 const code=Kit.encode(w);assert.match(code,/^KIT1-[0-9A-HJKMNP-TV-Z]+$/);
 assert.deepEqual(Kit.decode(code),Kit.tidy(w));assert.deepEqual(Kit.decode(code.toLowerCase()),Kit.tidy(w));
 assert.deepEqual(Kit.decode(code.slice(0,8)+' '+code.slice(8)),Kit.tidy(w));
 for(const frame of Kit.ORDER)assert.deepEqual(Kit.decode(Kit.encode({frame})),Kit.tidy({frame}));
 // One character mistyped in the middle (the last carries only spare bits) is caught by the check.
 const at=10,bad=code.slice(0,at)+(code[at]==='0'?'1':'0')+code.slice(at+1);assert.equal(Kit.decode(bad),null);
 assert.equal(Kit.decode(Armoury.encode({frame:'twin'})),null);assert.equal(Kit.decode('KIT1-'),null);assert.equal(Kit.decode(5),null);
});

test('the pistol is carried from the start; the rest are found on the ground, in a valley one landing in two, laid out from the run',()=>{
 assert.deepEqual(Kit.owned([]),['pistol']);assert.deepEqual(Kit.owned(['lance','nonsense','scatter','lance']),['pistol','scatter','lance']);
 assert.deepEqual(Kit.owned(null),['pistol']);assert.deepEqual(Kit.FOUND,['scatter','repeater','lance']);
 const a=World.random(42),b=World.random(42),runs=Array.from({length:400},()=>Kit.crateFrame(a));
 assert.deepEqual(runs,Array.from({length:400},()=>Kit.crateFrame(b)));
 const found=runs.filter(Boolean);assert.ok(found.length>150&&found.length<250,String(found.length));
 assert.ok(found.every(f=>Kit.FOUND.includes(f)));assert.deepEqual(new Set(found),new Set(Kit.FOUND));
});

test('it reads and sends nothing, and nothing in it is worth money',()=>{
 const src=require('node:fs').readFileSync('static/keys/kit.js','utf8').replace(/\/\/.*$/gm,'');
 assert.doesNotMatch(src,/fetch|XMLHttpRequest|localStorage|price|usd|wallet/i);
});

test('forge designs round trip through KIT2 while all legacy KIT1 codes keep their values',()=>{
 for(const body of Kinds('body'))for(const barrel of Kinds('barrel')){
  const d=Kit.tidy({name:'Night Orchard',speed:56,size:1.4,forge:{body,barrel,stock:'full',optic:'scope',length:1.4,width:.75,
   primary:'#ee33aa',secondary:'#98aa00',bolts:Array.from({length:6},(_,i)=>({yaw:-30+i*12,pitch:-20+i*8,delay:i*40}))}});
  const code=Kit.encode(d);assert.match(code,/^KIT2-/);assert.ok(code.length<=120);assert.deepEqual(Kit.decode(code),d);
  assert.deepEqual(Kit.decode(code.toLowerCase()),d);
  assert.equal(Kit.decode(code.replace('KIT2','KIT1')),null,'version cannot be relabelled');
  assert.equal(Kit.decode(code.slice(0,12)+(code[12]==='0'?'1':'0')+code.slice(13)),null);
 }
 assert.match(Kit.encode(Kit.DEFAULT),/^KIT1-/);assert.deepEqual(Kit.decode(Kit.encode(Kit.DEFAULT)),Kit.DEFAULT);
 function Kinds(k){return Kit.FORGE_CHOICES[k];}
});

test('forge import normalises malformed designs and has a fixed projectile and geometry budget',()=>{
 const input={frame:'lance',name:'<bad>',speed:Infinity,forge:{body:'constructor',barrel:'__proto__',length:Infinity,width:-99,primary:'url(x)',
  bolts:[null,{yaw:Infinity,pitch:-1000,delay:9999},...Array(100).fill({yaw:30,pitch:20,delay:200})]}};
 const before=JSON.stringify(input),d=Kit.tidy(input),s=Kit.shots(d);
 assert.equal(JSON.stringify(input),before);assert.equal(d.frame,'pistol','custom is its own free construction, not an unlocked preset');
 assert.equal(d.forge.body,'compact');assert.equal(d.forge.barrel,'coil');assert.equal(d.forge.length,1);assert.equal(d.forge.width,.75);
 assert.equal(d.forge.bolts.length,6);assert.deepEqual(d.forge.bolts[0],{yaw:0,pitch:0,delay:0});
 assert.deepEqual(d.forge.bolts[1],{yaw:0,pitch:-20,delay:200});assert.equal(s.bolts.length,6);
 assert.equal(Kit.tidy({forge:{bolts:[]}}).forge.bolts.length,1);
 assert.equal(Kit.tidy({forge:[]}).forge,undefined);
});

test('forge timing keeps the same sustained bolt rate, hit count and reach for one through six custom bolts',()=>{
 for(let n=1;n<=6;n++)for(const speed of [28,40,56]){
  const d={speed,forge:{bolts:Array.from({length:n},(_,i)=>({yaw:i*5,pitch:i*3,delay:i*40}))}},s=Kit.shots(d);
  assert.ok(Math.abs(s.bolts.length/s.cooldown-1/Kit.BASE.cooldown)<1e-10);assert.equal(s.hits,2);
  assert.ok(Math.abs(s.life*s.speed-Kit.RANGE)<1e-10);assert.ok(s.bolts.every(b=>b.delay<s.cooldown));
  assert.ok(Math.abs(s.bolts[n-1].pitch-(n-1)*3*Math.PI/180)<1e-10);
 }
 const a=Kit.shots({forge:{body:'compact',barrel:'vent'}}),b=Kit.shots({forge:{body:'arc',barrel:'prism',length:1.4,width:.75}});
 assert.deepEqual(a,b,'cosmetic construction cannot change the authored projectile');
});

test('forge malformed binary records, extra bytes and oversized fields are refused rather than reinterpreted',()=>{
 const base=Kit.toBytes({forge:{bolts:[{yaw:10,pitch:4,delay:40}]}}),offset=10+base[9];
 const seal=b=>{let h=0x811c9dc5;for(const v of b.slice(0,-1)){h^=v;h=Math.imul(h,0x01000193)>>>0;}b[b.length-1]=h&255;return b;};
 for(const [at,value] of [[1,2],[offset,99],[offset+4,255],[offset+12,0],[offset+13,255],[offset+14,255],[offset+15,255]]){
  const bad=base.slice();bad[at]=value;assert.equal(Kit.fromBytes(seal(bad)),null,'byte '+at);
 }
 const extra=base.slice();extra.splice(-1,0,0);assert.equal(Kit.fromBytes(seal(extra)),null);
});
