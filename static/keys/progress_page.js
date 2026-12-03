// The game's progress on the account (docs/NO_MANS_KEYS.md, "Progress on the account"): on the pause card, signed in,
// "Save to your account" copies this device's progress there, and "Bring back from your account" puts the saved copy
// back, after asking on the card itself. Only the seven progress keys go (keys_progress.py on the server); never the
// device's settings, the market snapshot or the account's holdings. Nothing is saved or brought back without a tap,
// nothing is merged, and bringing back loads the page again so every part of the game reads the copy afresh.
export const KEYS=["best","hangar","sidearm","home","carrier","suit","story"];
const PREFIX="seb-keys-";
// Written "pending:<id>" just before a copy is brought back, and "done:<id>" once the copy is written (or this device's
// own progress is all put back). Any other tab of the game open on this device hears it (a storage event), stops keeping
// its progress and loads again (page.js), so an old hangar or home it holds can't be written over the copy. A page that
// loads to find it still pending was left half done: it starts stuck, keeping and saving nothing until the copy is
// brought back again. It stays on the device and is never sent.
export const RESTORED=PREFIX+"restored";
const STUCK="Your progress wasn't all brought back last time. Bring back again to finish.";

// A refusal written for the player: the server's own words, or one of the fixed lines here. A browser's own error (a
// network failure, a body that isn't JSON, storage refusing a write) is never shown.
class Said extends Error{}
const SAVE_FAILED="Your progress couldn't be saved just now.",BACK_FAILED="Your account's copy couldn't be brought back just now.";

export function createProgress({root=window,el=id=>document.getElementById(id),reload=()=>root.location.reload(),restoring=()=>{}}={}){
 const box=el("keys-progress"),line=el("keys-progress-line"),save=el("keys-progress-save"),load=el("keys-progress-load"),actions=el("keys-progress-actions"),
  ask=el("keys-progress-ask"),askText=el("keys-progress-ask-text"),yes=el("keys-progress-yes"),no=el("keys-progress-no");
 // asked counts the reads of the account's copy: an answer to one that a later read or a save has overtaken is dropped.
 // stuck: a copy that couldn't be written and a device whose own progress couldn't all be put back. None of its progress
 // is kept or saved, so the mixture can't replace the account's copy; bringing back again finishes it. Settings are
 // still kept (restoring("progress") rather than true), as a pilot signed out can't bring back and would otherwise lose
 // them on every visit.
 let saved=null,busy=false,asked=0,stuck=false;
 const mark=state=>root.localStorage.setItem(RESTORED,state+":"+Date.now()+":"+Math.random().toString(36).slice(2));
 try{stuck=String(root.localStorage.getItem(RESTORED)||"").startsWith("pending:");}catch(_){stuck=false;}
 if(stuck)restoring("progress");
 const when=v=>root.SebWhen?root.SebWhen.at(v):new Date(v).toLocaleString();
 const read=key=>{try{return root.localStorage.getItem(PREFIX+key);}catch(_){return null;}};
 function say(text){line.textContent=text;}
 function draw(){
  load.disabled=busy||!saved;save.disabled=busy||stuck;
  // While it asks, the question takes the buttons' place, so the card is no taller.
  if(actions)actions.hidden=!ask.hidden;
  if(!busy&&ask.hidden)say(stuck?STUCK:saved?"Your progress: saved to your account "+when(saved.saved_at)+".":"Your progress: nothing saved to your account yet.");
 }
 async function token(signIn){
  const r=await root.fetch("/api/csrf",{credentials:"same-origin",headers:{Accept:"application/json"}});
  const body=r.ok?await r.json().catch(()=>null):null;
  if(!body||!body.csrf_token)throw new Said(r.status===401?signIn:SAVE_FAILED);return body.csrf_token;
 }
 // What's on the account now; a signed-out visitor (401) never sees the section.
 async function refresh(){
  const n=++asked;
  try{const r=await root.fetch("/api/keys/progress",{credentials:"same-origin",headers:{Accept:"application/json"}});
   if(n!==asked)return;
   if(r.status===401){box.hidden=true;return;}
   const body=r.ok?await r.json().catch(()=>null):null;if(n!==asked)return;
   if(!body||!body.ok)throw new Error();saved=body.saved||null;
   // Left half done with no copy on the account to finish with: there's no good copy to protect, so this device goes on
   // as it is.
   if(stuck&&!saved){try{mark("done");}catch(_){}stuck=false;restoring(false);}
   box.hidden=false;draw();}
  catch(_){if(n!==asked)return;box.hidden=false;saved=null;draw();say("Your account's copy can't be read just now.");}
 }
 async function doSave(){
  if(busy||stuck)return;const progress={};for(const key of KEYS){const v=read(key);if(typeof v==="string")progress[key]=v;}
  if(!Object.keys(progress).length){say("There's no progress on this device to save yet.");return;}
  busy=true;asked++;draw();say("Saving…");
  try{const r=await root.fetch("/api/keys/progress",{method:"PUT",credentials:"same-origin",
    headers:{"Content-Type":"application/json",Accept:"application/json","X-CSRF-Token":await token("Sign in again to save your progress.")},body:JSON.stringify({progress})});
   const body=await r.json().catch(()=>null);
   if(r.status===401)throw new Said("Sign in again to save your progress.");
   if(!r.ok||!body||!body.ok)throw new Said(body&&typeof body.error==="string"&&body.error?body.error:SAVE_FAILED);
   asked++;saved={...body.saved,progress};busy=false;draw();say("Your progress: saved to your account "+when(saved.saved_at)+".");}
  catch(error){busy=false;draw();say(error instanceof Said?error.message:SAVE_FAILED);}
 }
 // Bring back asks first, on the card, with when the copy was saved.
 function askBack(){
  if(busy||!saved)return;ask.hidden=false;if(actions)actions.hidden=true;
  askText.textContent="Bring back the copy saved "+when(saved.saved_at)+"? It replaces this device's progress, and any other tab with the game open loads again.";yes.focus({preventScroll:true});
 }
 function cancel(){ask.hidden=true;draw();load.focus({preventScroll:true});}
 async function bringBack(){
  if(busy)return;busy=true;asked++;
  // The question closes, so its button can't keep the focus: the line saying what happens has it now.
  ask.hidden=true;draw();say("Bringing it back…");line.focus({preventScroll:true});
  let before=null;
  try{
   // Read it again, so what's written is the account's copy now, not one read before.
   const r=await root.fetch("/api/keys/progress",{credentials:"same-origin",headers:{Accept:"application/json"}});
   if(r.status===401)throw new Said("Sign in again to bring back your progress.");
   const body=r.ok?await r.json().catch(()=>null):null,copy=body&&body.ok&&body.saved&&body.saved.progress;
   if(!body||!body.ok)throw new Said(BACK_FAILED);
   if(!copy||typeof copy!=="object")throw new Said("There's no copy on your account to bring back.");
   // From here nothing else in the game writes its progress (page.js keep() refuses), so nothing can be written over
   // the copy before the page loads again.
   restoring(true);
   // Other tabs stop first: if even that can't be written, nothing is touched.
   try{mark("pending");}
   catch(_){throw new Said("This device couldn't keep the copy, so its own progress stays as it was.");}
   // All or nothing: this device's progress is kept first, and put back if any key can't be written.
   before=KEYS.map(key=>[key,read(key)]);
   try{for(const key of KEYS){if(typeof copy[key]==="string")root.localStorage.setItem(PREFIX+key,copy[key]);else root.localStorage.removeItem(PREFIX+key);}}
   catch(_){
    let back=true;
    for(const [key,value] of before){try{if(value===null)root.localStorage.removeItem(PREFIX+key);else root.localStorage.setItem(PREFIX+key,value);}catch(_){back=false;}}
    if(!back){
     // Neither the copy nor all of this device's own progress: the game keeps none of its progress and Save stays off
     // until it's brought back again, here or after the page loads again.
     stuck=true;restoring("progress");busy=false;draw();
     say("This device couldn't keep the copy or put all of its own progress back. Bring back again to finish.");
     load.focus({preventScroll:true});return;
    }
    // All put back: no longer half done.
    try{mark("done");}catch(_){}
    stuck=false;
    throw new Said("This device couldn't keep the copy, so its own progress stays as it was.");
   }
   // The copy is all written: no longer half done, here or when the page loads again.
   try{mark("done");}catch(_){}
   stuck=false;
   reload();
  }
  catch(error){restoring(stuck?"progress":false);busy=false;draw();say(error instanceof Said?error.message:BACK_FAILED);(saved?load:save).focus({preventScroll:true});}
 }
 save.addEventListener("click",doSave);load.addEventListener("click",askBack);yes.addEventListener("click",bringBack);no.addEventListener("click",cancel);
 // Shown on the pause card for a signed-in pilot; read again each time the card opens.
 function show(signedIn){if(!signedIn){box.hidden=true;return;}ask.hidden=true;refresh();}
 return {show,view:()=>({shown:!box.hidden,saved:saved?{saved_at:saved.saved_at}:null,busy,asking:!ask.hidden})};
}
