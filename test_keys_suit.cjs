// Your pilot's suit (docs/NO_MANS_KEYS.md, "Your pilot's suit"): what the pilot wears on foot, chosen in the logbook and
// kept on the device. Pure: static/keys/suit.js. For the eye only, free, and worth nothing.
const test=require('node:test');const assert=require('node:assert/strict');
const S=require('./static/keys/suit.js');

test('a new pilot wears the Starherd\'s pale suit, a cyan visor, a round helmet and a pack with lamps',()=>{
 assert.deepEqual(S.fresh(),{version:1,suit:'starherd',visor:'cyan',helmet:'round',pack:'lamps'});
 assert.deepEqual(S.look(S.fresh()),{suit:'#dfe6ea',trim:'#56606c',glow:'#5fe3f0',helmet:'round',pack:'lamps'});
 assert.equal(S.describe(S.fresh()),'Starherd pale suit, cyan visor, round helmet, lamps pack');
});

test('each part can be changed to any of its choices, freely and back again; anything else changes nothing',()=>{
 let s=S.choose(S.fresh(),'suit','ember');s=S.choose(s,'visor','amber');s=S.choose(s,'helmet','horns');s=S.choose(s,'pack','tanks');
 assert.deepEqual(s,{version:1,suit:'ember',visor:'amber',helmet:'horns',pack:'tanks'});
 assert.equal(S.describe(s),'Ember suit, amber visor, horns helmet, tanks pack');
 assert.equal(S.choose(s,'suit','starherd').suit,'starherd');
 for(const [part,id] of [['suit','gold'],['helmet','crown'],['hat','round'],['__proto__','x'],['constructor','round'],['pack',null],['visor',7]])
  assert.deepEqual(S.choose(s,part,id),s,part+' '+id);
 for(const [part,list] of Object.entries(S.PARTS))for(const o of list)assert.equal(S.choose(S.fresh(),part,o.id)[part],o.id);
});

test('a suit kept on the device is read back safely: unknown choices are the first ones, and a broken one starts afresh',()=>{
 const kept=S.choose(S.choose(S.fresh(),'suit','night'),'pack','fins');
 assert.deepEqual(S.read(S.write(kept)),kept);
 for(const bad of ['','{','null','[]','"x"',undefined,'42'])assert.deepEqual(S.read(bad),S.fresh(),String(bad));
 assert.deepEqual(S.read(JSON.stringify({suit:'ember',visor:'red',helmet:{x:1},pack:'tanks',extra:'<b>'})),{version:1,suit:'ember',visor:'cyan',helmet:'round',pack:'tanks'});
});

test('the colours are well formed and none is a gain or a loss colour; it reads and sends nothing, and nothing in it is money or a coin',()=>{
 for(const c of [...S.SUITS.flatMap(s=>[s.suit,s.trim]),...S.VISORS.map(v=>v.glow)]){
  assert.match(c,/^#[0-9a-f]{6}$/);
  const [r,g,b]=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
  assert.ok(!(g>r+60&&g>b+60),c+' reads as a gain green');assert.ok(!(r>g+90&&r>b+90),c+' reads as a loss red');
 }
 for(const list of Object.values(S.PARTS)){assert.ok(list.length>=3);assert.equal(new Set(list.map(o=>o.id)).size,list.length);}
 const source=require('fs').readFileSync('static/keys/suit.js','utf8');
 for(const call of ['fetch(','XMLHttpRequest','sendBeacon','WebSocket','localStorage','/api/'])assert.ok(!source.includes(call),call);
 assert.ok(!/\$|usd|price|token|reward|btc|eth|\bsol\b/i.test(JSON.stringify(S.PARTS)));
});
