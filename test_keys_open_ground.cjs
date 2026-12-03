// The ground everywhere on a world (static/keys/ground.js; docs/WILDWAKE.md, "Wildwake, milestone 2"), without a
// browser: inside the ridges the valley is exactly as it was, but for its passes; each pass is a ramp a pilot can walk up,
// with no solid rock in it and clear of the siege lander; past the city the ground comes down into the open country;
// and the world wraps at its edges, joining up wherever it does, with distances the shortest way round.
const test=require('node:test');const assert=require('node:assert/strict');
const World=require('./static/keys/world.js'),Ground=require('./static/keys/ground.js');
const {OPEN,VALLEY,WALK}=Ground;
const coin=(id,rank,change,home,extra={})=>({id,name:id,rank,price:1,market_cap:1e12/Math.pow(rank,1.7),change_24h:change,labels:[],home,...extra});
// A labelled, made-up snapshot, as in test_keys_ground.cjs.
const snapshot=()=>({fetched_at:'2026-10-24T12:00:00Z',constellations:[{id:'glass-verge',name:'Glass Verge',supported:true},{id:'starherd-reach',name:'Starherd Reach',supported:true}],
 coins:[coin('corvane',1,7,null),coin('elthera',2,-3,'glass-verge'),coin('harbren',3,.01,'glass-verge',{labels:['Port']}),coin('sunmere',4,-25,'starherd-reach'),
  coin('brindle',5,null,'starherd-reach'),coin('dellin',6,.5,'glass-verge'),coin('orrin',7,15,'glass-verge')]});
const systems=World.build(snapshot(),5).systems;
// Every pattern, on worlds of their own: bands, spots, swirls and continents.
const worlds=()=>[...systems.map(s=>Ground.valleyOf(s)),...[0,1,2,3].map(p=>Ground.valleyOf({...systems[0],id:'open-'+p,world:{...systems[0].world,pattern:p}}))];
// Each world's valley heights at 48 places inside the walk, read from the valley's own shape (valleyHeight) when the
// test worlds took their made-up names: the passes and the open country must leave them as they are.
const BEFORE={
 "corvane":[23.07,0,0.6663,-29.46,26.99,0.6495,4.51,-51.38,0.3158,37.13,48.43,1.3968,-68.14,-12.05,1.4128,64.55,-41.06,-0.1278,-21.59,80.31,-0.5864,-41.17,-79.28,0.0052,89.33,32.62,0.7343,-92.94,38.36,0.4332,44.8,-95.74,1.0092,33.11,105.55,-0.663,-99.79,-57.83,1.1097,117.06,-25.74,0.378,-71.44,101.62,-0.6324,-16.5,-127.36,1.1998,101.32,85.39,1.3902,-136.34,5.64,0.3935,99.45,-98.97,0.5367,-6.65,143.89,0.5656,-94.63,-113.4,0.747,149.9,20.17,-0.8455,-127.01,88.37,0.391,34.71,-154.28,3.3583,80.28,140.09,4.5204,-156.93,-50.06,7.1346,152.44,-70.43,10.3402,-66.04,157.8,13.3134,-58.94,-163.87,15.2251,156.83,82.43,17.4181,-174.2,45.92,22.9404,99.02,-154,24.4663,31.5,183.28,28.646,-149.27,-115.6,27.5893,190.95,-15.82,32.8832,-131.98,142.67,33.7778,0.96,-197.07,40.0369,134.22,147.95,37.3839,-201.54,-18.68,39.6464,163.31,-123.95,43.5677,-37.15,204.24,44.588,-111.92,-177.86,44.9061,205.1,56.21,48.5981,-191.41,98.23,48.3377,75.64,-204.03,49.8223,82.97,203.8,49.6463,-201.01,-95.26,42.6818,214.84,-66.24,46.8496],
 "elthera":[23.07,0,0.5698,-29.46,26.99,1.0893,4.51,-51.38,0.1339,37.13,48.43,1.4113,-68.14,-12.05,-0.3176,64.55,-41.06,1.7498,-21.59,80.31,2.2157,-41.17,-79.28,0.346,89.33,32.62,1.7346,-92.94,38.36,0.3339,44.8,-95.74,1.1282,33.11,105.55,-0.3346,-99.79,-57.83,-0.27,117.06,-25.74,1.6507,-71.44,101.62,-0.3917,-16.5,-127.36,0.8062,101.32,85.39,0.498,-136.34,5.64,0.801,99.45,-98.97,1.0237,-6.65,143.89,0.9471,-94.63,-113.4,-0.1149,149.9,20.17,-0.3869,-127.01,88.37,-0.2433,34.71,-154.28,2.0044,80.28,140.09,4.7342,-156.93,-50.06,7.6767,152.44,-70.43,9.2637,-66.04,157.8,12.1216,-58.94,-163.87,15.9289,156.83,82.43,16.7502,-174.2,45.92,20.3811,99.02,-154,23.1293,31.5,183.28,28.573,-149.27,-115.6,31.2279,190.95,-15.82,30.8919,-131.98,142.67,38.7709,0.96,-197.07,32.4781,134.22,147.95,41.7597,-201.54,-18.68,39.6064,163.31,-123.95,41.0085,-37.15,204.24,41.5941,-111.92,-177.86,49.8629,205.1,56.21,43.2162,-191.41,98.23,41.8247,75.64,-204.03,43.9216,82.97,203.8,40.3734,-201.01,-95.26,44.986,214.84,-66.24,45.9245],
 "harbren":[23.07,0,0.029,-29.46,26.99,-0.3564,4.51,-51.38,-0.9255,37.13,48.43,-0.0454,-68.14,-12.05,-0.1865,64.55,-41.06,-0.3976,-21.59,80.31,0.9538,-41.17,-79.28,1.1768,89.33,32.62,3.6144,-92.94,38.36,-0.4486,44.8,-95.74,-0.2143,33.11,105.55,-0.6217,-99.79,-57.83,-0.1897,117.06,-25.74,-0.5346,-71.44,101.62,-1.0125,-16.5,-127.36,0.5725,101.32,85.39,0.12,-136.34,5.64,0.2615,99.45,-98.97,-0.0456,-6.65,143.89,-0.9142,-94.63,-113.4,-0.0996,149.9,20.17,0.2375,-127.01,88.37,1.041,34.71,-154.28,2.2519,80.28,140.09,3.9744,-156.93,-50.06,6.5492,152.44,-70.43,8.6964,-66.04,157.8,11.338,-58.94,-163.87,16.0735,156.83,82.43,18.8509,-174.2,45.92,21.7665,99.02,-154,23.0889,31.5,183.28,26.1483,-149.27,-115.6,31.9454,190.95,-15.82,32.6121,-131.98,142.67,36.5651,0.96,-197.07,38.9711,134.22,147.95,35.3837,-201.54,-18.68,40.3263,163.31,-123.95,40.4359,-37.15,204.24,45.9606,-111.92,-177.86,49.5523,205.1,56.21,43.1578,-191.41,98.23,47.6621,75.64,-204.03,49.6593,82.97,203.8,50.2118,-201.01,-95.26,44.4389,214.84,-66.24,48.8764],
 "sunmere":[23.07,0,0.1227,-29.46,26.99,-0.6692,4.51,-51.38,0.5904,37.13,48.43,-0.6165,-68.14,-12.05,0.098,64.55,-41.06,2.2808,-21.59,80.31,4.3734,-41.17,-79.28,0.2617,89.33,32.62,0.2938,-92.94,38.36,-0.597,44.8,-95.74,0.8769,33.11,105.55,-0.1849,-99.79,-57.83,-0.4887,117.06,-25.74,-0.2917,-71.44,101.62,-0.4891,-16.5,-127.36,0.0216,101.32,85.39,-0.1868,-136.34,5.64,-0.3755,99.45,-98.97,-0.308,-6.65,143.89,-0.0338,-94.63,-113.4,-0.2927,149.9,20.17,-0.2785,-127.01,88.37,1.7406,34.71,-154.28,2.4425,80.28,140.09,5.6163,-156.93,-50.06,6.2413,152.44,-70.43,7.1654,-66.04,157.8,10.362,-58.94,-163.87,14.8094,156.83,82.43,18.1196,-174.2,45.92,20.0698,99.02,-154,21.6858,31.5,183.28,29.6363,-149.27,-115.6,28.7392,190.95,-15.82,32.7595,-131.98,142.67,32.6762,0.96,-197.07,39.2497,134.22,147.95,35.3878,-201.54,-18.68,42.3495,163.31,-123.95,39.9869,-37.15,204.24,41.8751,-111.92,-177.86,46.9154,205.1,56.21,47.2461,-191.41,98.23,42.9197,75.64,-204.03,42.5864,82.97,203.8,50.1554,-201.01,-95.26,47.3052,214.84,-66.24,50.4156],
 "brindle":[23.07,0,0.1418,-29.46,26.99,0.6373,4.51,-51.38,4.2558,37.13,48.43,-0.842,-68.14,-12.05,-0.9919,64.55,-41.06,0.8699,-21.59,80.31,-0.6949,-41.17,-79.28,0.6162,89.33,32.62,-1.3268,-92.94,38.36,0.1983,44.8,-95.74,3.5329,33.11,105.55,-0.8769,-99.79,-57.83,-0.135,117.06,-25.74,0.8396,-71.44,101.62,0.3993,-16.5,-127.36,-0.1567,101.32,85.39,-0.455,-136.34,5.64,-0.4762,99.45,-98.97,0.7688,-6.65,143.89,-0.996,-94.63,-113.4,-0.5991,149.9,20.17,0.2155,-127.01,88.37,-0.183,34.71,-154.28,2.2389,80.28,140.09,2.8363,-156.93,-50.06,7.186,152.44,-70.43,7.8223,-66.04,157.8,10.7919,-58.94,-163.87,14.6139,156.83,82.43,16.0091,-174.2,45.92,21.8365,99.02,-154,26.3977,31.5,183.28,30.3171,-149.27,-115.6,30.4217,190.95,-15.82,33.4754,-131.98,142.67,36.3293,0.96,-197.07,34.3649,134.22,147.95,42.0648,-201.54,-18.68,41.1838,163.31,-123.95,44.9579,-37.15,204.24,44.0889,-111.92,-177.86,43.5113,205.1,56.21,47.024,-191.41,98.23,49.4718,75.64,-204.03,45.9801,82.97,203.8,48.5186,-201.01,-95.26,41.6249,214.84,-66.24,44.5368],
 "dellin":[23.07,0,2.3951,-29.46,26.99,-0.7821,4.51,-51.38,-0.4205,37.13,48.43,1.6042,-68.14,-12.05,1.7068,64.55,-41.06,0.2238,-21.59,80.31,0.892,-41.17,-79.28,0.1483,89.33,32.62,-0.6193,-92.94,38.36,0.3083,44.8,-95.74,-0.2549,33.11,105.55,1.8639,-99.79,-57.83,1.5141,117.06,-25.74,0.2696,-71.44,101.62,0.6619,-16.5,-127.36,1.1311,101.32,85.39,0.6306,-136.34,5.64,0.9596,99.45,-98.97,1.1872,-6.65,143.89,0.0833,-94.63,-113.4,0.185,149.9,20.17,0.8191,-127.01,88.37,-0.0205,34.71,-154.28,2.7378,80.28,140.09,4.1326,-156.93,-50.06,8.3063,152.44,-70.43,9.4406,-66.04,157.8,11.8651,-58.94,-163.87,15.2713,156.83,82.43,17.3204,-174.2,45.92,20.972,99.02,-154,26.3396,31.5,183.28,25.1801,-149.27,-115.6,29.2924,190.95,-15.82,28.7417,-131.98,142.67,34.8911,0.96,-197.07,35.7738,134.22,147.95,39.134,-201.54,-18.68,37.5665,163.31,-123.95,43.7599,-37.15,204.24,39.8088,-111.92,-177.86,43.633,205.1,56.21,43.9923,-191.41,98.23,45.9123,75.64,-204.03,43.7971,82.97,203.8,42.738,-201.01,-95.26,45.7675,214.84,-66.24,43.9006],
 "orrin":[23.07,0,0.9856,-29.46,26.99,2.1376,4.51,-51.38,2.8085,37.13,48.43,3.8471,-68.14,-12.05,2.7767,64.55,-41.06,0.8392,-21.59,80.31,2.5011,-41.17,-79.28,4.7556,89.33,32.62,2.4324,-92.94,38.36,3.2386,44.8,-95.74,3.0854,33.11,105.55,3.5823,-99.79,-57.83,4.3014,117.06,-25.74,0.6877,-71.44,101.62,3.1809,-16.5,-127.36,4.1799,101.32,85.39,2.3313,-136.34,5.64,1.0538,99.45,-98.97,1.1742,-6.65,143.89,5.6136,-94.63,-113.4,2.8807,149.9,20.17,-0.0793,-127.01,88.37,3.1839,34.71,-154.28,5.8376,80.28,140.09,9.8587,-156.93,-50.06,5.181,152.44,-70.43,10.7036,-66.04,157.8,15.8199,-58.94,-163.87,15.2252,156.83,82.43,19.8316,-174.2,45.92,23.4157,99.02,-154,24.5453,31.5,183.28,27.2821,-149.27,-115.6,30.6088,190.95,-15.82,33.1552,-131.98,142.67,35.5035,0.96,-197.07,37.1111,134.22,147.95,38.2722,-201.54,-18.68,44.8379,163.31,-123.95,44.2708,-37.15,204.24,40.8836,-111.92,-177.86,42.7997,205.1,56.21,46.4843,-191.41,98.23,45.3873,75.64,-204.03,48.1246,82.97,203.8,49.7446,-201.01,-95.26,49.1927,214.84,-66.24,45.9454],
};
test('inside the ridges each valley is exactly as it was, but for its passes',()=>{
 for(const s of systems){
  const v=Ground.valleyOf(s),pts=BEFORE[s.id];let kept=0;
  for(let i=0;i<pts.length;i+=3){
   const x=pts[i],z=pts[i+1],h=pts[i+2];
   assert.ok(Math.abs(Ground.valleyHeight(v,x,z)-h)<1e-3,s.id+' valley at '+x+','+z);
   if(Ground.inPass(v,x,z)===0){assert.equal(Ground.height(v,x,z),Ground.valleyHeight(v,x,z));assert.ok(Math.abs(Ground.height(v,x,z)-h)<1e-3,s.id+' ground at '+x+','+z);kept++;}
  }
  assert.ok(kept>=40,s.id+' kept '+kept);
 }
});
test('each world has two to four passes, its own every time, well apart and clear of the siege lander',()=>{
 for(const v of worlds()){
  const again=Ground.valleyOf(systems.find(s=>s.id===v.id)||{...systems[0],id:v.id,world:{...systems[0].world,pattern:v.pattern}});
  assert.deepEqual(v.passes,again.passes);
  assert.ok(v.passes.length>=OPEN.pass.least&&v.passes.length<=OPEN.pass.most,v.id+' '+v.passes.length);
  const round=(a,b)=>{const d=Math.abs(((a-b)%(2*Math.PI)+2*Math.PI)%(2*Math.PI));return Math.min(d,2*Math.PI-d);};
  const lander=World.random(v.seed^0x3c6ef372)()*2*Math.PI;
  for(const p of v.passes){
   assert.ok(round(p.a,lander)>=OPEN.pass.lander,v.id+' lander');
   for(const q of v.passes)if(q!==p)assert.ok(round(p.a,q.a)>=OPEN.pass.apart,v.id+' apart');
  }
 }
});
test('every pass can be walked up from the valley floor onto the ridges, with the rocks in place, and no solid rock in it',()=>{
 for(const v of worlds())for(const p of v.passes){
  // As the walk sees it: nowhere in the street, whichever way a step goes, is the ground steeper than a pilot walks up.
  const c=Math.cos(p.a),s=Math.sin(p.a);let steepest=0;
  for(let d=OPEN.pass.from;d<300;d+=1)for(let side=-OPEN.pass.half+2;side<=OPEN.pass.half-2;side+=1)
   steepest=Math.max(steepest,Ground.slope(v,c*d-s*side,s*d+c*side));
  assert.ok(steepest<WALK.climb,v.id+' pass at '+p.a.toFixed(2)+' '+steepest.toFixed(2));
  // It reaches the ridges' top.
  assert.ok(Ground.height(v,c*280,s*280)>VALLEY.ridge*.8,v.id+' top');
  // A rock in a pass is a small one, never solid: nothing big stands in the way, or is walked through.
  for(const k of v.rocks)if(Ground.inPass(v,k.x,k.z)>0){assert.ok(k.r<Ground.ROCK.solid,v.id+' rock '+k.r);assert.equal(k.solid,false);}
 }
 // Away from the passes, the ridges are as steep as ever: the jets are still the way over.
 const v=Ground.valleyOf(systems[0]);let steep=0;
 for(let a=0;a<6.28;a+=.05){if(Ground.inPass(v,Math.cos(a)*180,Math.sin(a)*180)>0)continue;
  for(let d=150;d<215;d+=1)steep=Math.max(steep,Ground.slope(v,Math.cos(a)*d,Math.sin(a)*d));}
 assert.ok(steep>WALK.climb,'ridges '+steep);
});
test('past the city the ground comes down into the open country, without a step anywhere on the way',()=>{
 for(const v of worlds()){
  let open=0,n=0,jump=0;
  for(let a=0;a<6.28;a+=.13){
   const c=Math.cos(a),s=Math.sin(a);open+=Ground.height(v,c*600,s*600);n++;
   // Not a break anywhere on the way down: a centimetre further out is never more than a few centimetres higher or
   // lower (a mesa's side in the open country is steep, but it's still a slope).
   for(let d=280;d<460;d+=.5)jump=Math.max(jump,Math.abs(Ground.height(v,c*(d+.01),s*(d+.01))-Ground.height(v,c*d,s*d)));
  }
  assert.ok(open/n<VALLEY.ridge-15,v.id+' open country '+(open/n).toFixed(1));
  assert.ok(jump<.08,v.id+' step '+jump.toFixed(3));
 }
});
test('the world wraps at its edges and joins up across them, whichever its pattern',()=>{
 const H=OPEN.size/2;
 for(const v of worlds()){
  for(let z=-H;z<H;z+=37){
   assert.equal(Ground.height(v,H+10,z),Ground.height(v,-H+10,z));
   assert.equal(Ground.height(v,z,H+90),Ground.height(v,z,-H+90));
   assert.ok(Math.abs(Ground.height(v,H-.05,z)-Ground.height(v,-H+.05,z))<.3,v.id+' seam at '+z);
   assert.ok(Math.abs(Ground.height(v,z,H-.05)-Ground.height(v,z,-H+.05))<.3,v.id+' seam at '+z);
  }
  assert.equal(Ground.height(v,30+OPEN.size*3,-40-OPEN.size),Ground.height(v,30,-40));
 }
});
test('distances across the world are the shortest way round',()=>{
 assert.deepEqual(Ground.toward({x:1100,z:0},{x:-1100,z:0}),{x:200,z:0});
 assert.equal(Ground.apart({x:0,z:-1150},{x:0,z:1150}),100);
 assert.equal(Ground.apart({x:10,z:20},{x:13,z:24}),5);
 assert.equal(Ground.wrap(1250),-1150);assert.equal(Ground.wrap(-1250),1150);
});
