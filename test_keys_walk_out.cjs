// Walking out of the valley (static/keys/ground.js; docs/WILDWAKE.md, "Wildwake, milestone 2", step 3), without a
// browser: up a pass and out through the city's street into the open country; the city's towers, landmark and pylons
// solid to the pilot and to bears; past the world's edge, round to the other side; bears coming in round a pilot far
// from the valley and following; and lightning falling round the pilot wherever the pilot is.
const test=require('node:test');const assert=require('node:assert/strict');
const World=require('./static/keys/world.js'),Ground=require('./static/keys/ground.js');
const {PROWL,WEATHER,VALLEY}=Ground;
const coin=(id,rank,change,home,extra={})=>({id,name:id,rank,price:1,market_cap:1e12/Math.pow(rank,1.7),change_24h:change,labels:[],home,...extra});
// A labelled, made-up snapshot, as in test_keys_ground.cjs.
const snapshot=()=>({fetched_at:'2026-10-24T12:00:00Z',constellations:[{id:'glass-verge',name:'Glass Verge',supported:true},{id:'starherd-reach',name:'Starherd Reach',supported:true}],
 coins:[coin('corvane',1,7,null),coin('elthera',2,-3,'glass-verge'),coin('harbren',3,.01,'glass-verge',{labels:['Port']}),coin('sunmere',4,-25,'starherd-reach'),
  coin('brindle',5,null,'starherd-reach'),coin('dellin',6,.5,'glass-verge'),coin('orrin',7,15,'glass-verge')]});
const systems=World.build(snapshot(),5).systems;
// A pilot standing here, facing this way (an angle round from the x axis).
const standing=(v,pad,x,z,a)=>({...Ground.walker(pad),x,z,y:Ground.groundAt(v,x,z),yaw:a+Math.PI/2});

test('up every pass and out along its street, a pilot walks past the ridges\' crest and the city into the open country',()=>{
 for(const s of systems){
  const v=Ground.valleyOf(s),pad=Ground.padOf(v);
  for(const p of v.passes){
   const w=standing(v,pad,Math.cos(p.a)*150,Math.sin(p.a)*150,p.a);
   for(let t=0;t<40;t+=.05)Ground.walk(v,pad,w,{thrust:true},.05);
   assert.ok(Math.hypot(w.x,w.z)>310,s.id+' pass at '+p.a.toFixed(2)+' got to '+Math.hypot(w.x,w.z).toFixed(0));
  }
 }
});
test('the city\'s towers, landmark and pylons are solid: walking into one, the pilot stops at its side',()=>{
 let tried=0;
 for(const s of systems){
  const v=Ground.valleyOf(s),pad=Ground.padOf(v);assert.ok(v.blocks.length>20,s.id);
  for(const b of v.blocks.filter((b,i)=>i%9===0)){
   // From 20 metres out on the valley's side, straight at it.
   const a=Math.atan2(b.z,b.x),d=Math.hypot(b.x,b.z)-20,w=standing(v,pad,Math.cos(a)*d,Math.sin(a)*d,a);
   for(let t=0;t<10;t+=.05){Ground.walk(v,pad,w,{thrust:true},.05);assert.equal(Ground.pushOut(v.blocks,w.x,w.z,Ground.WALK.r*.99),null,s.id+' inside a block');}
   tried++;
  }
 }
 assert.ok(tried>30);
});
test('walking past the world\'s edge comes round to the other side, with the step saying how far',()=>{
 const H=Ground.OPEN.size/2,v=Ground.valleyOf(systems[0]),pad=Ground.padOf(v),w=standing(v,pad,H-1,40,0);let wrapped=null;
 for(let t=0;t<2&&!wrapped;t+=.05)for(const e of Ground.walk(v,pad,w,{thrust:true},.05))if(e.kind==='wrapped')wrapped=e;
 assert.deepEqual(wrapped&&{dx:wrapped.dx,dz:wrapped.dz},{dx:-Ground.OPEN.size,dz:0});
 assert.ok(w.x<-H+2&&w.x>=-H,'pilot '+w.x);
 // Standing still, nothing wraps.
 const still=standing(v,pad,H-20,40,0);for(let t=0;t<1;t+=.05)assert.ok(!Ground.walk(v,pad,still,{},.05).some(e=>e.kind==='wrapped'));
 // The ship is as far either side of the edge, the shortest way round.
 assert.ok(Math.abs(Ground.gapAt(pad,H-.5,0)-Ground.gapAt(pad,-H+.5,0))<1.5);
 assert.ok(Math.abs(Ground.gapAt(pad,H+100,0)-Ground.gapAt(pad,-H+100,0))<1e-6);
});
test('far from the valley, bears come in round the pilot, not on the valley floor, and follow',()=>{
 const v=Ground.valleyOf(systems[0]),pad=Ground.padOf(v),w={x:600,y:Ground.height(v,600,80),z:80};
 const R=World.random(9);
 for(let i=0;i<20;i++){
  const b=Ground.prowler(v,pad,w,R,i),d=Math.hypot(b.x-w.x,b.z-w.z);
  assert.ok(d>=PROWL.near-1e-6&&d<=PROWL.from[1]+1e-6,'bear '+i+' '+d.toFixed(1));
  assert.ok(Math.hypot(b.x,b.z)>VALLEY.edge,'not on the valley floor');
 }
 const b=Ground.prowler(v,pad,w,R,99),start=Math.hypot(b.x-w.x,b.z-w.z);
 for(let t=0;t<4;t+=1/30)Ground.prowl(v,pad,b,w,1/30,PROWL.speed[0]);
 assert.ok(Math.hypot(b.x-w.x,b.z-w.z)<start-5,'it follows');
});
test('lightning falls round the pilot wherever the pilot is, never pulled back to the valley',()=>{
 const v=Ground.valleyOf(systems[0]),S=WEATHER.strike,w={x:700,y:0,z:-300};
 const weather={rand:World.random(5)};
 for(let i=0;i<40;i++){const s=Ground.strikeAt(v,weather,w);assert.ok(Math.hypot(s.x-w.x,s.z-w.z)<=S.far+1e-6,'strike '+i);}
});
test('where the city\'s towers touch or overlap, they\'re solid together: walking about among them, the pilot never ends up inside one, or jumps',()=>{
 // How far inside a block a pilot this big is (0 or less when clear).
 const depth=(b,x,z,r)=>{const dx=x-b.x,dz=z-b.z;if(b.r!==undefined)return b.r+r-Math.hypot(dx,dz);
  const c=Math.cos(b.turn),s=Math.sin(b.turn),lx=dx*c-dz*s,lz=dx*s+dz*c;return Math.min(b.hw+r-Math.abs(lx),b.hd+r-Math.abs(lz));};
 // Sunmere's rail city has towers that overlap; the reviewer's walk there went 5 metres into one.
 const worlds=[...systems,{...systems[0],id:'sunmere',coin:{...systems[0].coin,home:'starherd-reach'}}];
 let worst=0,jump=0,steps=0;
 for(const s of worlds){
  const v=Ground.valleyOf(s),pad=Ground.padOf(v),R=World.random(World.hash('walks:'+s.id));
  const replay=s.id==='sunmere'?[{x:-248,z:-1.5,yaw:-1.27}]:[];
  for(let k=0;k<40;k++){
   const b=v.blocks[Math.floor(R()*v.blocks.length)],a=R()*Math.PI*2,start=replay[k]||{x:b.x+Math.cos(a)*14,z:b.z+Math.sin(a)*14,yaw:R()*Math.PI*2};
   if(Ground.pushOut(v.blocks,start.x,start.z,Ground.WALK.r))continue;
   const w={...Ground.walker(pad),x:start.x,z:start.z,y:Ground.groundAt(v,start.x,start.z),yaw:start.yaw};
   let input={thrust:true};
   for(let t=0;t<4;t+=.05){
    if(R()<.1)input={thrust:R()<.8,left:R()<.3,right:R()<.3,sideLeft:R()<.2,sideRight:R()<.2};
    const was={x:w.x,z:w.z};Ground.walk(v,pad,w,input,.05);steps++;
    jump=Math.max(jump,Math.hypot(w.x-was.x,w.z-was.z));
    for(const o of v.blocks)worst=Math.max(worst,depth(o,w.x,w.z,Ground.WALK.r));
   }
  }
 }
 assert.ok(steps>1000,'steps '+steps);
 assert.ok(worst<.01,'inside a tower by '+worst.toFixed(3));
 assert.ok(jump<Ground.WALK.speed*.05+.6,'jumped '+jump.toFixed(2));
});
