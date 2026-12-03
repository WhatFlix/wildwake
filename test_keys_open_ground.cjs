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
// Each world's valley heights at 48 places inside the walk, read from the ground before the world opened up.
const BEFORE={
 "corvane":[23.07,0,0.2032,-29.46,26.99,1.1107,4.51,-51.38,0.7079,37.13,48.43,0.7299,-68.14,-12.05,-0.1264,64.55,-41.06,0.3828,-21.59,80.31,0.2798,-41.17,-79.28,1.2165,89.33,32.62,0.2879,-92.94,38.36,-0.5728,44.8,-95.74,7.1126,33.11,105.55,0.1695,-99.79,-57.83,-0.6983,117.06,-25.74,0.3238,-71.44,101.62,0.8188,-16.5,-127.36,0.5011,101.32,85.39,1.2992,-136.34,5.64,0.6799,99.45,-98.97,-0.2283,-6.65,143.89,0.2272,-94.63,-113.4,0.0945,149.9,20.17,-0.0793,-127.01,88.37,0.5332,34.71,-154.28,2.9664,80.28,140.09,3.5589,-156.93,-50.06,6.0143,152.44,-70.43,9.559,-66.04,157.8,12.562,-58.94,-163.87,13.7475,156.83,82.43,15.6182,-174.2,45.92,19.798,99.02,-154,24.1125,31.5,183.28,27.928,-149.27,-115.6,29.7212,190.95,-15.82,32.0568,-131.98,142.67,35.6915,0.96,-197.07,38.8927,134.22,147.95,36.4223,-201.54,-18.68,41.7872,163.31,-123.95,41.131,-37.15,204.24,45.6001,-111.92,-177.86,47.3404,205.1,56.21,48.4236,-191.41,98.23,47.4096,75.64,-204.03,47.9383,82.97,203.8,46.9811,-201.01,-95.26,45.8496,214.84,-66.24,49.4041],
 "elthera":[23.07,0,-0.5958,-29.46,26.99,0.6851,4.51,-51.38,0.8747,37.13,48.43,1.0561,-68.14,-12.05,-1.0677,64.55,-41.06,-0.1348,-21.59,80.31,-0.3076,-41.17,-79.28,1.3871,89.33,32.62,-0.9817,-92.94,38.36,0.7133,44.8,-95.74,0.1995,33.11,105.55,0.6945,-99.79,-57.83,-0.4227,117.06,-25.74,1.2897,-71.44,101.62,2.0929,-16.5,-127.36,-0.7218,101.32,85.39,-0.4827,-136.34,5.64,-0.4033,99.45,-98.97,-0.2498,-6.65,143.89,1.3032,-94.63,-113.4,-0.0188,149.9,20.17,-0.549,-127.01,88.37,1.0627,34.71,-154.28,2.9458,80.28,140.09,3.6779,-156.93,-50.06,5.7002,152.44,-70.43,8.5183,-66.04,157.8,11.8107,-58.94,-163.87,13.725,156.83,82.43,17.2573,-174.2,45.92,18.6779,99.02,-154,22.4093,31.5,183.28,25.397,-149.27,-115.6,28.5899,190.95,-15.82,29.3573,-131.98,142.67,38.813,0.96,-197.07,32.2487,134.22,147.95,39.3512,-201.54,-18.68,41.4428,163.31,-123.95,41.7372,-37.15,204.24,39.9687,-111.92,-177.86,45.2143,205.1,56.21,47.6777,-191.41,98.23,42.7634,75.64,-204.03,48.2719,82.97,203.8,48.1783,-201.01,-95.26,47.6775,214.84,-66.24,44.2668],
 "harbren":[23.07,0,-0.5903,-29.46,26.99,-0.4611,4.51,-51.38,-0.9433,37.13,48.43,0.2747,-68.14,-12.05,-0.1698,64.55,-41.06,-0.1611,-21.59,80.31,-0.4497,-41.17,-79.28,-0.2126,89.33,32.62,-0.5209,-92.94,38.36,0.0864,44.8,-95.74,-1.0251,33.11,105.55,-0.7015,-99.79,-57.83,0.3548,117.06,-25.74,1.02,-71.44,101.62,-0.0379,-16.5,-127.36,3.2927,101.32,85.39,0.2502,-136.34,5.64,0.5598,99.45,-98.97,-0.235,-6.65,143.89,-1.1884,-94.63,-113.4,0.3284,149.9,20.17,-0.6217,-127.01,88.37,-0.0606,34.71,-154.28,2.3759,80.28,140.09,3.2678,-156.93,-50.06,5.6392,152.44,-70.43,7.4291,-66.04,157.8,11.3538,-58.94,-163.87,13.1071,156.83,82.43,17.5741,-174.2,45.92,20.4333,99.02,-154,24.8915,31.5,183.28,25.2989,-149.27,-115.6,30.2332,190.95,-15.82,32.4539,-131.98,142.67,37.3187,0.96,-197.07,36.7248,134.22,147.95,40.4721,-201.54,-18.68,39.8961,163.31,-123.95,41.5791,-37.15,204.24,41.87,-111.92,-177.86,47.3823,205.1,56.21,44.1059,-191.41,98.23,51.8618,75.64,-204.03,44.2807,82.97,203.8,43.708,-201.01,-95.26,50.6202,214.84,-66.24,42.1141],
 "sunmere":[23.07,0,-0.3012,-29.46,26.99,-0.3356,4.51,-51.38,-0.2736,37.13,48.43,0.7836,-68.14,-12.05,0.8391,64.55,-41.06,-0.445,-21.59,80.31,0.334,-41.17,-79.28,1.3924,89.33,32.62,0.2021,-92.94,38.36,0.6394,44.8,-95.74,-0.0361,33.11,105.55,-0.0471,-99.79,-57.83,-0.053,117.06,-25.74,1.6501,-71.44,101.62,0.6107,-16.5,-127.36,-0.3175,101.32,85.39,2.3996,-136.34,5.64,-0.0078,99.45,-98.97,0.3033,-6.65,143.89,-0.1761,-94.63,-113.4,-0.1973,149.9,20.17,0.2138,-127.01,88.37,1.2654,34.71,-154.28,1.3167,80.28,140.09,3.2124,-156.93,-50.06,4.9807,152.44,-70.43,9.7907,-66.04,157.8,11.0521,-58.94,-163.87,14.6277,156.83,82.43,17.2335,-174.2,45.92,21.6906,99.02,-154,24.0223,31.5,183.28,27.5645,-149.27,-115.6,30.8319,190.95,-15.82,35.089,-131.98,142.67,32.0289,0.96,-197.07,35.7807,134.22,147.95,38.3947,-201.54,-18.68,40.7115,163.31,-123.95,41.8296,-37.15,204.24,41.5734,-111.92,-177.86,44.1941,205.1,56.21,42.6945,-191.41,98.23,45.9525,75.64,-204.03,46.0524,82.97,203.8,40.047,-201.01,-95.26,43.8351,214.84,-66.24,45.8109],
 "brindle":[23.07,0,3.4106,-29.46,26.99,2.9749,4.51,-51.38,2.5325,37.13,48.43,0.1347,-68.14,-12.05,2.8363,64.55,-41.06,0.7655,-21.59,80.31,1.0418,-41.17,-79.28,2.5314,89.33,32.62,2.2696,-92.94,38.36,3.9446,44.8,-95.74,0.8741,33.11,105.55,1.5047,-99.79,-57.83,2.008,117.06,-25.74,2.9685,-71.44,101.62,3.2914,-16.5,-127.36,2.8236,101.32,85.39,0.3037,-136.34,5.64,3.9513,99.45,-98.97,2.9839,-6.65,143.89,2.8696,-94.63,-113.4,3.2525,149.9,20.17,3.3947,-127.01,88.37,4.041,34.71,-154.28,2.5517,80.28,140.09,6.5391,-156.93,-50.06,7.0301,152.44,-70.43,11.084,-66.04,157.8,14.1706,-58.94,-163.87,15.0575,156.83,82.43,20.8273,-174.2,45.92,22.992,99.02,-154,23.1087,31.5,183.28,29.7649,-149.27,-115.6,33.4634,190.95,-15.82,36.6742,-131.98,142.67,33.4022,0.96,-197.07,34.476,134.22,147.95,43.6934,-201.54,-18.68,43.7535,163.31,-123.95,44.9979,-37.15,204.24,42.9141,-111.92,-177.86,46.1793,205.1,56.21,48.1269,-191.41,98.23,49.5356,75.64,-204.03,42.5139,82.97,203.8,45.0605,-201.01,-95.26,46.2329,214.84,-66.24,47.5606],
 "dellin":[23.07,0,-0.2442,-29.46,26.99,-1.0267,4.51,-51.38,0.5568,37.13,48.43,-0.1849,-68.14,-12.05,-0.648,64.55,-41.06,0.7668,-21.59,80.31,-0.5145,-41.17,-79.28,-0.1074,89.33,32.62,0.3178,-92.94,38.36,0.2786,44.8,-95.74,0.2556,33.11,105.55,0.1919,-99.79,-57.83,0.3487,117.06,-25.74,-0.4287,-71.44,101.62,0.153,-16.5,-127.36,0.8607,101.32,85.39,0.1001,-136.34,5.64,0.5019,99.45,-98.97,-0.2148,-6.65,143.89,0.8761,-94.63,-113.4,0.1361,149.9,20.17,0.4248,-127.01,88.37,1.7732,34.71,-154.28,3.0207,80.28,140.09,4.0862,-156.93,-50.06,6.1446,152.44,-70.43,8.787,-66.04,157.8,12.4731,-58.94,-163.87,15.819,156.83,82.43,16.7021,-174.2,45.92,20.0991,99.02,-154,24.862,31.5,183.28,28.9052,-149.27,-115.6,29.9184,190.95,-15.82,31.5472,-131.98,142.67,32.6423,0.96,-197.07,38.0912,134.22,147.95,38.4114,-201.54,-18.68,39.38,163.31,-123.95,42.3315,-37.15,204.24,45.926,-111.92,-177.86,44.2825,205.1,56.21,47.2976,-191.41,98.23,41.2389,75.64,-204.03,49.952,82.97,203.8,44.0753,-201.01,-95.26,46.4355,214.84,-66.24,47.1612],
 "orrin":[23.07,0,-0.2875,-29.46,26.99,-0.1547,4.51,-51.38,-0.0219,37.13,48.43,-0.3101,-68.14,-12.05,0.2201,64.55,-41.06,-0.8584,-21.59,80.31,-0.4122,-41.17,-79.28,1.0235,89.33,32.62,0.1962,-92.94,38.36,0.152,44.8,-95.74,0.904,33.11,105.55,0.5906,-99.79,-57.83,-0.567,117.06,-25.74,0.033,-71.44,101.62,0.977,-16.5,-127.36,1.1556,101.32,85.39,1.1193,-136.34,5.64,0.1935,99.45,-98.97,1.1952,-6.65,143.89,0.4386,-94.63,-113.4,0.4223,149.9,20.17,-0.4241,-127.01,88.37,1.3016,34.71,-154.28,2.5502,80.28,140.09,4.1756,-156.93,-50.06,6.9403,152.44,-70.43,8.6646,-66.04,157.8,11.0428,-58.94,-163.87,14.5685,156.83,82.43,17.363,-174.2,45.92,22.1665,99.02,-154,23.5202,31.5,183.28,29.618,-149.27,-115.6,29.4811,190.95,-15.82,33.464,-131.98,142.67,31.5329,0.96,-197.07,39.2687,134.22,147.95,44.065,-201.54,-18.68,39.1248,163.31,-123.95,44.0499,-37.15,204.24,49.9056,-111.92,-177.86,45.2445,205.1,56.21,46.5964,-191.41,98.23,43.1798,75.64,-204.03,48.4015,82.97,203.8,44.7922,-201.01,-95.26,42.9567,214.84,-66.24,44.0359]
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
