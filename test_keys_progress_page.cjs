// The pause card's "Your progress" (static/keys/progress_page.js), with a stand-in page, network and storage: only the
// seven keys are sent; refusals are said in plain words, never the browser's; an answer overtaken by a save is dropped;
// and Bring back is all or nothing, stops the game keeping anything from just before it writes until the page loads
// again, and gives the focus back when it can't.
const test=require('node:test');const assert=require('node:assert');

function element(){const on={};return {hidden:false,disabled:false,textContent:'',focused:0,addEventListener:(k,f)=>{on[k]=f;},click(){return on.click&&on.click();},focus(){this.focused++;}};}
function storage(start={},fail=null){const map=new Map(Object.entries(start));let writes=0;
 return {map,getItem:k=>map.has(k)?map.get(k):null,setItem:(k,v)=>{writes++;if(fail&&fail(k,writes))throw new Error('QuotaExceededError');map.set(k,String(v));},removeItem:k=>{map.delete(k);}};}
function setup({start={},server,fail,ls:given}={}){
 const els={};for(const id of ['keys-progress','keys-progress-actions','keys-progress-line','keys-progress-save','keys-progress-load','keys-progress-ask','keys-progress-ask-text','keys-progress-yes','keys-progress-no'])els[id]=element();
 els['keys-progress-ask'].hidden=true;
 const calls=[],order=[],ls=given||storage(start,fail);
 const root={localStorage:ls,location:{},SebWhen:{at:v=>'at '+v},fetch:async(url,opts={})=>{calls.push({url,opts});return server(url,opts,calls.length);}};
 let reloaded=0;const flags=[];
 return {els,calls,ls,root,order,flags,get reloaded(){return reloaded;},
  make:async()=>{const {createProgress}=await import('../static/keys/progress_page.js'.replace('../','./'));
   return createProgress({root,el:id=>els[id],reload:()=>{reloaded++;order.push('reload');},restoring:on=>{flags.push(on);order.push('restoring:'+on);}});}};
}
const json=(status,body)=>({ok:status>=200&&status<300,status,json:async()=>body});
const settle=()=>new Promise(r=>setImmediate(r));
const MARK='seb-keys-restored';
// The device's keys, without the marker that tells other tabs a copy is being brought back.
const keys=ls=>Object.fromEntries([...ls.map].filter(([k])=>k!==MARK));

test('Save sends the seven progress keys with the token, and a refusal is said in plain words',async()=>{
 const s=setup({start:{'seb-keys-best':'42','seb-keys-sound':'off','seb-keys-snapshot':'{}','seb-keys-home':'{"v":1}'},
  server:(url,o)=>url==='/api/csrf'?json(200,{csrf_token:'tok'}):o.method==='PUT'?json(200,{ok:true,saved:{saved_at:'T',size:1}}):json(200,{ok:true,saved:null})});
 const p=await s.make();p.show(true);await settle();
 assert.strictEqual(s.els['keys-progress-line'].textContent,'Your progress: nothing saved to your account yet.');
 await s.els['keys-progress-save'].click();
 const put=s.calls.find(c=>c.opts.method==='PUT');
 assert.deepStrictEqual(JSON.parse(put.opts.body),{progress:{best:'42',home:'{"v":1}'}});
 assert.strictEqual(put.opts.headers['X-CSRF-Token'],'tok');
 assert.strictEqual(s.els['keys-progress-line'].textContent,'Your progress: saved to your account at T.');
});

test('a failed Save never shows the browser\'s own error, a 401 asks to sign in, and the server\'s words are shown',async()=>{
 for(const [server,said] of [
  [(url)=>{if(url==='/api/csrf')return json(200,{csrf_token:'t'});throw new TypeError('Failed to fetch');},"Your progress couldn't be saved just now."],
  [(url,o)=>url==='/api/csrf'?json(200,{csrf_token:'t'}):o.method==='PUT'?{ok:false,status:502,json:async()=>{throw new SyntaxError('Unexpected token <');}}:json(200,{ok:true,saved:null}),"Your progress couldn't be saved just now."],
  [(url)=>url==='/api/csrf'?json(401,{ok:false}):json(200,{ok:true,saved:null}),'Sign in again to save your progress.'],
  [(url,o)=>url==='/api/csrf'?json(200,{csrf_token:'t'}):o.method==='PUT'?json(401,{ok:false,error:'Sign in'}):json(200,{ok:true,saved:null}),'Sign in again to save your progress.'],
  [(url,o)=>url==='/api/csrf'?json(200,{csrf_token:'t'}):o.method==='PUT'?json(429,{ok:false,error:"That's a lot of saves. Try again in a while."}):json(200,{ok:true,saved:null}),"That's a lot of saves. Try again in a while."]]){
  const s=setup({start:{'seb-keys-best':'1'},server});const p=await s.make();
  await s.els['keys-progress-save'].click();
  assert.strictEqual(s.els['keys-progress-line'].textContent,said);
  assert.strictEqual(s.els['keys-progress-save'].disabled,false);
 }
});

test('an answer to an older read that comes after a Save is dropped, so the fresh save stays shown',async()=>{
 let release;const slow=new Promise(r=>{release=r;});
 const s=setup({start:{'seb-keys-best':'1'},server:(url,o,n)=>url==='/api/csrf'?json(200,{csrf_token:'t'}):o.method==='PUT'?json(200,{ok:true,saved:{saved_at:'NEW',size:1}}):(n===1?slow:json(200,{ok:true,saved:null}))});
 const p=await s.make();p.show(true);
 await s.els['keys-progress-save'].click();
 release(json(200,{ok:true,saved:null}));await settle();await settle();
 assert.strictEqual(s.els['keys-progress-line'].textContent,'Your progress: saved to your account at NEW.');
 assert.strictEqual(s.els['keys-progress-load'].disabled,false);
});

test('Bring back writes the copy whole only after the game has stopped keeping anything, then loads again',async()=>{
 const s=setup({start:{'seb-keys-best':'10','seb-keys-suit':'{"d":1}','seb-keys-sound':'off'},
  server:()=>json(200,{ok:true,saved:{progress:{best:'9000',story:'{}'},saved_at:'T',size:1}})});
 const p=await s.make();p.show(true);await settle();
 const set=s.ls.setItem;s.ls.setItem=(k,v)=>{s.order.push('write:'+k);return set(k,v);};
 s.els['keys-progress-load'].click();assert.strictEqual(s.els['keys-progress-ask'].hidden,false);
 await s.els['keys-progress-yes'].click();
 assert.strictEqual(s.order[0],'restoring:true');assert.strictEqual(s.order.at(-1),'reload');
 // Other tabs are told before any key is written.
 assert.strictEqual(s.order[1],'write:'+MARK);assert.ok(s.ls.getItem(MARK));
 assert.deepStrictEqual(s.flags,[true]);
 assert.deepStrictEqual(keys(s.ls),{'seb-keys-best':'9000','seb-keys-story':'{}','seb-keys-sound':'off'});
 assert.ok(s.els['keys-progress-line'].focused>0);
});

test('Bring back is all or nothing: a write the device refuses puts this device\'s progress back, and the game keeps again',async()=>{
 const start={'seb-keys-best':'10','seb-keys-home':'{"h":1}','seb-keys-sound':'off'};
 const s=setup({start,server:()=>json(200,{ok:true,saved:{progress:{best:'9000',hangar:'{"x":1}',home:'{"h":2}'},saved_at:'T',size:1}}),
  fail:(()=>{let refused=false;return k=>{if(k==='seb-keys-home'&&!refused){refused=true;return true;}return false;};})()});
 const p=await s.make();p.show(true);await settle();
 s.els['keys-progress-load'].click();await s.els['keys-progress-yes'].click();
 assert.strictEqual(s.reloaded,0);
 assert.deepStrictEqual(keys(s.ls),start);
 assert.deepStrictEqual(s.flags,[true,false]);
 assert.strictEqual(s.els['keys-progress-line'].textContent,"This device couldn't keep the copy, so its own progress stays as it was.");
 assert.ok(s.els['keys-progress-load'].focused>0);
});

test('Bring back signed out asks to sign in again, and a network failure is said in plain words; nothing is written',async()=>{
 for(const [server,said] of [[(u,o,n)=>n===1?json(200,{ok:true,saved:{progress:{best:'1'},saved_at:'T'}}):json(401,{ok:false}),'Sign in again to bring back your progress.'],
  [(u,o,n)=>{if(n===1)return json(200,{ok:true,saved:{progress:{best:'1'},saved_at:'T'}});throw new TypeError('Failed to fetch');},"Your account's copy couldn't be brought back just now."]]){
  const s=setup({start:{'seb-keys-best':'5'},server});const p=await s.make();p.show(true);await settle();
  s.els['keys-progress-load'].click();await s.els['keys-progress-yes'].click();
  assert.strictEqual(s.els['keys-progress-line'].textContent,said);
  assert.strictEqual(s.ls.getItem('seb-keys-best'),'5');assert.strictEqual(s.reloaded,0);
 }
});

test('if other tabs can\'t be told, nothing is written and the game keeps again',async()=>{
 const start={'seb-keys-best':'10'};
 const s=setup({start,server:()=>json(200,{ok:true,saved:{progress:{best:'9000'},saved_at:'T',size:1}}),fail:k=>k===MARK});
 const p=await s.make();p.show(true);await settle();
 s.els['keys-progress-load'].click();await s.els['keys-progress-yes'].click();
 assert.deepStrictEqual(keys(s.ls),start);assert.deepStrictEqual(s.flags,[true,false]);assert.strictEqual(s.reloaded,0);
 assert.strictEqual(s.els['keys-progress-line'].textContent,"This device couldn't keep the copy, so its own progress stays as it was.");
});

test('when even putting this device\'s progress back fails, the game keeps nothing and Save stays off until it\'s brought back again',async()=>{
 let refused=0;
 const s=setup({start:{'seb-keys-best':'10','seb-keys-home':'{"h":1}'},server:()=>json(200,{ok:true,saved:{progress:{best:'9000',home:'{"h":2}'},saved_at:'T',size:1}}),
  fail:k=>k==='seb-keys-home'&&refused++<2});
 const p=await s.make();p.show(true);await settle();
 s.els['keys-progress-load'].click();await s.els['keys-progress-yes'].click();
 assert.deepStrictEqual(s.flags,[true,'progress']);assert.strictEqual(s.reloaded,0);
 assert.strictEqual(s.els['keys-progress-save'].disabled,true);assert.strictEqual(s.els['keys-progress-load'].disabled,false);
 assert.strictEqual(s.els['keys-progress-line'].textContent,"This device couldn't keep the copy or put all of its own progress back. Bring back again to finish.");
 // Save does nothing from here.
 await s.els['keys-progress-save'].click();assert.ok(!s.calls.some(c=>c.opts.method==='PUT'));
 // Bringing back again, with the device keeping now, finishes it.
 s.els['keys-progress-load'].click();await s.els['keys-progress-yes'].click();
 assert.strictEqual(s.reloaded,1);assert.deepStrictEqual(keys(s.ls),{'seb-keys-best':'9000','seb-keys-home':'{"h":2}'});
});

test('a restore left half done is remembered: a page loading again starts stuck, keeping and saving nothing until it\'s brought back',async()=>{
 let refused=0;const server=()=>json(200,{ok:true,saved:{progress:{best:'9000',home:'{"h":2}'},saved_at:'T',size:1}});
 const s=setup({start:{'seb-keys-best':'10','seb-keys-home':'{"h":1}'},server,fail:k=>k==='seb-keys-home'&&refused++<2});
 const p=await s.make();p.show(true);await settle();
 s.els['keys-progress-load'].click();await s.els['keys-progress-yes'].click();
 assert.ok(s.ls.getItem(MARK).startsWith('pending:'));
 // The page loads again over the same storage.
 const again=setup({ls:s.ls,server});const q=await again.make();
 // Its progress isn't kept, though its settings still are.
 assert.deepStrictEqual(again.flags,['progress']);
 q.show(true);await settle();
 assert.strictEqual(again.els['keys-progress-save'].disabled,true);
 assert.strictEqual(again.els['keys-progress-line'].textContent,"Your progress wasn't all brought back last time. Bring back again to finish.");
 await again.els['keys-progress-save'].click();assert.ok(!again.calls.some(c=>c.opts.method==='PUT'));
 // Bringing back again finishes it, and a page loading after that isn't stuck.
 again.els['keys-progress-load'].click();await again.els['keys-progress-yes'].click();
 assert.strictEqual(again.reloaded,1);assert.ok(again.ls.getItem(MARK).startsWith('done:'));
 const after=setup({ls:s.ls,server});await after.make();assert.deepStrictEqual(after.flags,[]);
});

test('a restore that couldn\'t be done but put everything back isn\'t remembered as half done',async()=>{
 let refused=false;const server=()=>json(200,{ok:true,saved:{progress:{best:'9000',home:'{"h":2}'},saved_at:'T',size:1}});
 const s=setup({start:{'seb-keys-best':'10','seb-keys-home':'{"h":1}'},server,fail:k=>{if(k==='seb-keys-home'&&!refused){refused=true;return true;}return false;}});
 const p=await s.make();p.show(true);await settle();
 s.els['keys-progress-load'].click();await s.els['keys-progress-yes'].click();
 assert.ok(s.ls.getItem(MARK).startsWith('done:'));
 const again=setup({ls:s.ls,server});await again.make();assert.deepStrictEqual(again.flags,[]);
});

test('left half done with no copy on the account to finish with, the device goes on as it is',async()=>{
 const ls=storage({'seb-keys-best':'10',[MARK]:'pending:1:x'});
 const s=setup({ls,server:()=>json(200,{ok:true,saved:null})});const p=await s.make();
 assert.deepStrictEqual(s.flags,['progress']);
 p.show(true);await settle();
 assert.deepStrictEqual(s.flags,['progress',false]);assert.ok(ls.getItem(MARK).startsWith('done:'));
 assert.strictEqual(s.els['keys-progress-save'].disabled,false);
 assert.strictEqual(s.els['keys-progress-line'].textContent,'Your progress: nothing saved to your account yet.');
});
