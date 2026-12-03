// Your carrier, part 3 (docs/NO_MANS_KEYS.md, "Your carrier"): making it the pilot's own, kept on the device. A name,
// paint schemes bought once with paint pots, and rooms built off the hangar deck with parts and paint, both from what the
// hangar has banked. Pure: static/keys/carrier.js. It's worth nothing outside the game.
const test=require('node:test');const assert=require('node:assert/strict');
const C=require('./static/keys/carrier.js');

test('a new carrier is the Starherd\'s pale scheme, unnamed and bare; anything read back is made safe',()=>{
 assert.deepEqual(C.fresh(),{version:1,name:'',paint:'starherd',paints:['starherd'],rooms:[]});
 assert.equal(C.title(C.fresh()),'Your carrier');
 for(const bad of [null,'x',42,'{"paint":"gold","paints":["gold","ember","ember"],"rooms":["garden","bridge","medbay","garden"],"name":7}'])
  assert.deepEqual(C.read(typeof bad==='string'?bad:JSON.stringify(bad)),typeof bad==='string'&&bad.startsWith('{')?
   {version:1,name:'',paint:'starherd',paints:['starherd','ember'],rooms:['medbay','garden']}:C.fresh());
 // A paint not owned is never the one shown.
 assert.equal(C.read(JSON.stringify({paint:'night',paints:['ember']})).paint,'starherd');
 const kept=C.write({name:'Hope',paint:'ember',paints:['ember'],rooms:['garden']});assert.deepEqual(C.read(kept),{version:1,name:'Hope',paint:'ember',paints:['starherd','ember'],rooms:['garden']});
});

test('a name keeps letters, numbers, spaces, hyphens and apostrophes, closed up and at most 24 long',()=>{
 assert.equal(C.title(C.rename(C.fresh(),'  The   Wren\'s <b>Rest</b>!  ')),"The Wren's bRestb");
 assert.equal(C.rename(C.fresh(),'x'.repeat(40)).name.length,24);
 assert.equal(C.rename(C.fresh(),'Étoile-9').name,'Étoile-9');
 assert.equal(C.title(C.rename(C.fresh(),'   ')),'Your carrier');
});

test('a scheme costs its paint pots once, then is the pilot\'s to switch to freely; short says what\'s still needed',()=>{
 const bank={parts:3,paint:3};
 let r=C.repaint(C.fresh(),bank,'ember');assert.equal(r.error,null);assert.deepEqual(r.bank,{parts:3,paint:1});
 assert.equal(r.carrier.paint,'ember');assert.equal(C.scheme(r.carrier).hull,'#c98a5e');
 r=C.repaint(r.carrier,r.bank,'starherd');assert.deepEqual([r.error,r.carrier.paint,r.bank],[null,'starherd',{parts:3,paint:1}]);
 r=C.repaint(r.carrier,r.bank,'ember');assert.deepEqual([r.error,r.bank],[null,{parts:3,paint:1}]);
 const no=C.repaint(r.carrier,r.bank,'night');assert.deepEqual([no.error,no.needs,no.carrier.paint,no.bank],['short',{parts:0,paint:2},'ember',{parts:3,paint:1}]);
 assert.equal(C.repaint(C.fresh(),bank,'gold').error,'unknown');
});

test('a room is built once, for its parts and paint from the bank, and stays in the deck\'s order',()=>{
 let r=C.build(C.fresh(),{parts:20,paint:5},'garden');assert.deepEqual([r.error,r.carrier.rooms,r.bank],[null,['garden'],{parts:17,paint:2}]);
 r=C.build(r.carrier,r.bank,'medbay');assert.deepEqual([r.error,r.carrier.rooms,r.bank],[null,['medbay','garden'],{parts:13,paint:2}]);
 assert.equal(C.build(r.carrier,r.bank,'medbay').error,'built');
 const no=C.build(r.carrier,{parts:1,paint:0},'quarters');assert.deepEqual([no.error,no.needs],['short',{parts:4,paint:2}]);
 assert.equal(C.build(r.carrier,r.bank,'bridge').error,'unknown');
 // A bank read wrongly is no bank at all, never a debt.
 assert.equal(C.build(C.fresh(),{parts:-5,paint:'lots'},'medbay').error,'short');
});

test('it reads and sends nothing, and nothing in it is money, a price or a coin',()=>{
 const source=require('fs').readFileSync('static/keys/carrier.js','utf8');
 for(const call of ['fetch(','XMLHttpRequest','sendBeacon','WebSocket','localStorage','/api/'])assert.ok(!source.includes(call),call);
 assert.ok(!/\$|usd|price|token|reward/i.test(JSON.stringify([C.PAINTS,C.ROOMS])));
});
