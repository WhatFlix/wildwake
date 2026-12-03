'use strict';
// Ship fittings are pure choices. These tests do not establish handling balance or a working hangar integration.
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const Rules=require('./static/keys/rules.js'),Home=require('./static/keys/home.js');
const P=require('./static/keys/parts.js');
const base={...Rules.FLY};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-12,`${a} != ${b}`);

test('an empty or invalid fitting keeps every standard Taurus flight value',()=>{
 for(const input of [undefined,null,false,0,NaN,Infinity,'heat_shield',{},[],['missing'],[{},NaN,Infinity]]){
  assert.deepEqual(P.fit(input),[]);
  assert.deepEqual(P.flight(input),base);
  assert.equal(P.allows(input,'storm_landing'),false);
 }
 assert.equal(P.SLOTS,1);assert.equal(P.MOST_SLOTS,2);
 assert.notStrictEqual(P.flight([]),Rules.FLY);
});

test('one slot keeps the first known id, ignoring duplicates, unknown ids and non-strings',()=>{
 assert.deepEqual(P.fit(['missing',null,{},'heat_shield','heat_shield','trim_vanes']),['heat_shield']);
 assert.deepEqual(P.fit(['trim_vanes','heat_shield']),['trim_vanes']);
 assert.deepEqual(P.fit(['__proto__','constructor','toString','HEAT_SHIELD',' heat_shield ','heat_shield']),['heat_shield']);
 const input=Object.freeze(['trim_vanes','heat_shield']),out=P.fit(input);
 assert.notStrictEqual(out,input);out.push('heat_shield');
 assert.deepEqual(P.fit(input),['trim_vanes']);assert.deepEqual(input,['trim_vanes','heat_shield']);
});

test('heat shield buys storm landings with slower turning and climbing only',()=>{
 const f=P.flight(['heat_shield']);
 for(const key of Object.keys(base))close(f[key],base[key]*({turn:.85,climb:.9}[key]||1));
 assert.equal(P.allows(['heat_shield'],'storm_landing'),true);
 assert.equal(P.allows(['trim_vanes','heat_shield'],'storm_landing'),false,'discarded part cannot confer an ability');
 assert.equal(P.allows(['heat_shield'],'boost'),false);
});

test('trim vanes trade boost speed for turning and climbing, with no storm permission',()=>{
 const f=P.flight(['trim_vanes']);
 for(const key of Object.keys(base))close(f[key],base[key]*({turn:1.15,climb:1.1,boostTop:.9}[key]||1));
 assert.equal(P.allows(['trim_vanes'],'storm_landing'),false);
 assert.ok(f.boostTop>f.top);
});

test('permissions accept exact strings only, never a prototype name or a coerced object',()=>{
 const tricky={toString(){throw Error('do not coerce');}};
 for(const capability of [undefined,null,0,NaN,{},tricky,'constructor','__proto__','includes','STORM_LANDING'])
  assert.equal(P.allows(['heat_shield'],capability),false);
 assert.deepEqual(P.fit([tricky,'trim_vanes']),['trim_vanes']);
});

test('the table, nested multipliers and capabilities cannot be rewritten',()=>{
 assert.ok(Object.isFrozen(P));assert.ok(Object.isFrozen(P.PARTS));
 for(const part of Object.values(P.PARTS)){
  assert.ok(Object.isFrozen(part));assert.ok(Object.isFrozen(part.multipliers));assert.ok(Object.isFrozen(part.capabilities));
  assert.throws(()=>{part.multipliers.turn=99;},TypeError);
  assert.throws(()=>{part.capabilities.push('invincible');},TypeError);
 }
 assert.throws(()=>{P.PARTS.extra={};},TypeError);
 assert.deepEqual(Rules.FLY,base,'never freeze or rewrite the rules module through an alias');
});

test('a launch configuration stays unchanged when the saved fitting or a later result changes',()=>{
 const input=['heat_shield'],first=P.flight(input);input[0]='trim_vanes';
 const second=P.flight(input);
 assert.ok(Object.isFrozen(first));assert.ok(Object.isFrozen(second));assert.notStrictEqual(first,second);
 close(first.turn,base.turn*.85);close(second.turn,base.turn*1.15);
 assert.throws(()=>{first.turn=base.turn*10;},TypeError);
 assert.deepEqual(P.flight(['heat_shield']),first);
});

test('the module snapshots the trusted baseline rather than sharing a mutable FLY reference',()=>{
 const baseline={...base},context={SebKeysRules:{FLY:baseline}};
 vm.runInNewContext(fs.readFileSync('static/keys/parts.js','utf8'),context);
 baseline.turn=NaN;baseline.extra=Infinity;
 const result=context.SebKeysParts.flight([]);
 assert.deepEqual(JSON.parse(JSON.stringify(result)),base);
});

// Every component, alone: within 0.7 to 1.4 of the standard Taurus (air brakes' 40% stronger braking is the most, from
// docs/NO_MANS_KEYS.md, "Building, at the fabricator"; it was 1.3 before the fabricator's attachments).
test('all legal fittings are finite, keep every flight key and stay within the agreed multiplier bounds',()=>{
 for(const list of [[],...Object.keys(P.PARTS).map(id=>[id])]){
  const f=P.flight(list);
  assert.deepEqual(Object.keys(f).sort(),Object.keys(base).sort());
  for(const key of Object.keys(base)){
   assert.ok(Number.isFinite(f[key])&&f[key]>0);
   assert.ok(f[key]/base[key]>=.7&&f[key]/base[key]<=1.4,list+' '+key);
  }
 }
});

test('malformed mixtures never stack benefits, mutate inputs or produce nonfinite flight stats',()=>{
 const values=[null,undefined,NaN,Infinity,-Infinity,0,true,{},[],new String('heat_shield'),'__proto__','heat_shield','trim_vanes'];
 for(const a of values)for(const b of values)for(const c of ['heat_shield','trim_vanes','bad']){
  const input=[a,b,c],copy=input.slice(),fit=P.fit(input),f=P.flight(input);
  assert.ok(fit.length<=1);assert.deepEqual(input,copy);assert.deepEqual(P.fit(fit),fit);
  assert.deepEqual(f,P.flight(fit));
  for(const key of Object.keys(base))assert.ok(Number.isFinite(f[key])&&f[key]/base[key]>=.7&&f[key]/base[key]<=1.3);
 }
});

test('hangar descriptions include all costs and do not expose mutable state',()=>{
 assert.deepEqual(P.describe('heat_shield'),{name:'Heat shield',gain:'Land on severe and tempest worlds',cost:'Turn 15% slower and climb 10% slower'});
 assert.deepEqual(P.describe('trim_vanes'),{name:'Trim vanes',gain:'Turn 15% faster and climb 10% faster',cost:'Boost top speed is 10% lower'});
 for(const id of [null,undefined,'standard','__proto__','constructor',42,{},[]])assert.equal(P.describe(id),null);
 const d=P.describe('heat_shield');d.name='changed';
 assert.equal(P.describe('heat_shield').name,'Heat shield');
});

test('a shield released by the home freighter is compatible, but fitting does not grant ownership',()=>{
 assert.deepEqual(Home.fresh().components,[]);
 const freed=Home.free(Home.fresh());
 assert.deepEqual(P.fit(freed.components),['heat_shield']);
 assert.equal(P.allows(freed.components,'storm_landing'),true);
 // The integrator must filter fitted ids against owned components; this pure module never changes a save.
 assert.deepEqual(Home.fresh().components,[]);
 assert.deepEqual(P.fit(['trim_vanes']),['trim_vanes']);
});

test('browser and Node exports agree without reading storage, time, random numbers, a network or score',()=>{
 const source=fs.readFileSync('static/keys/parts.js','utf8');
 const forbidden=()=>{throw Error('unexpected side effect');};
 const context={window:{SebKeysRules:{FLY:{...base}}},fetch:forbidden,XMLHttpRequest:forbidden,Date:forbidden,Math:{random:forbidden}};
 Object.defineProperty(context,'localStorage',{get:forbidden});
 Object.defineProperty(context,'document',{get:forbidden});
 vm.runInNewContext(source,context);
 for(const list of [[],['heat_shield'],['trim_vanes']]){
  assert.deepEqual(JSON.parse(JSON.stringify(context.window.SebKeysParts.flight(list))),P.flight(list));
 }
 const code=source.replace(/\/\/.*$/gm,'');
 assert.doesNotMatch(code,/\b(?:fetch|XMLHttpRequest|localStorage|sessionStorage|document|score|holding|wallet|price|Date)\b/);
});
