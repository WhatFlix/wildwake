// No Man's Keys (docs/NO_MANS_KEYS.md, "The hangar"): the hangar's screen. Design a ship slot by slot (a shape for
// each, tuned by its sliders) and paint it any colour, see it turn in the preview, save it, share it as a code, and
// fly it, in the Weapon tab tune the ship's weapon and fit it, and in the Sidearm tab choose and tune the sidearm carried
// down to a landing. The parts and paint a run brings home are banked
// here, and unlock more shapes, finishes, patterns and weapon frames. The
// design and what's unlocked are kept on this device only (static/keys/hangar.js says how), and nothing here is worth
// money anywhere.
import {createPreview} from "./shipwright.js";
import {createPreview as createKitPreview} from "./kitwright.js";
import {mountForge} from "./forge_page.js";

const H=globalThis.SebKeysHangar,A=globalThis.SebKeysArmoury,Kit=globalThis.SebKeysKit;
const SAY={short:"Not enough in the hangar yet: bring home more from a run.",owned:"That's already yours.",unknown:"That isn't in the hangar."};
const title=s=>s.charAt(0).toUpperCase()+s.slice(1);
const count=(n,one,many)=>n+" "+(n===1?one:many);

// fitting: the home record's fitting slot (static/keys/home_page.js): owned(), fitted() and fit(list).
// sidearms: the sidearm frames the pilot has found on the ground (the home record's list), as only those can be carried.
// frames: the weapon frames built at the carrier's fabricator, none until it builds them.
export function createHangar({scene,still=false,kept,keep,run,pause,fitting=null,sidearms=()=>[],frames=()=>[],closed=null}){
 const builtFrames=()=>{try{const f=frames();return Array.isArray(f)?f:[];}catch(_){return [];}};
 const el=id=>document.getElementById(id),box=el("keys-hangar");
 if(!box||!H)return null;
 let hangar=H.read(kept("hangar","")),draft=H.decode(hangar.flying)||H.tidy(H.TAURUS),arm=H.weapon(hangar),tab="hull",preview=null,since=null,opener=null;
 const save=()=>keep("hangar",H.write(hangar));
 // The sidearm carried down: kept on the device as a KIT1- or custom KIT2- code under "sidearm",
 // only once the device has kept it. kit is the one being tuned in the Sidearm tab.
 const carriedCode=()=>{const k=kept("sidearm",null);return k&&Kit&&Kit.decode(k)?k:null;};
 let kit=Kit?(Kit.decode(carriedCode()||"")||Kit.tidy(null)):null;
 // The Sidearm tab's own preview (static/keys/kitwright.js): the sidearm being tuned, turning, in place of the ship. Made
 // the first time the tab is shown; if the device can't draw it, it stays hidden and the tab works as before.
 // kitDrawn is the code it last drew, so a slider redraws it only when the sidearm has changed.
 let kitPreview=null,kitFailed=false,kitDrawn=null,disposeForge=null;
 function showKit(){
  if(!kitPreview||!Kit)return;const code=Kit.encode(kit);if(code===kitDrawn)return;
  kitDrawn=kitPreview.show(kit)?code:null;
  el("keys-hangar-kit-preview").setAttribute("aria-label","Your sidearm, "+(kit.forge?"“"+kit.name+"”":"the "+Kit.FRAMES[kit.frame].name.toLowerCase())+", turning. Drag it, or use the left and right arrows, to turn it.");
 }
 // Which preview the open hangar shows: the sidearm's on the Sidearm tab, the ship's on every other.
 function showPreviews(){
  const onKit=tab==="sidearm"&&!!Kit;
  el("keys-hangar-name").parentElement.hidden=onKit;el("keys-hangar-flying").hidden=onKit;
  el("keys-hangar-fly").parentElement.hidden=onKit;
  el("keys-hangar-kit-preview").parentElement.classList.toggle("is-sidearm",onKit);
  if(onKit&&!kitPreview&&!kitFailed)try{kitPreview=createKitPreview(el("keys-hangar-kit-preview"),{still});}catch(_){kitPreview=null;kitFailed=true;}
  el("keys-hangar-kit-preview").hidden=!onKit||!kitPreview;
  el("keys-hangar-preview").hidden=onKit||!preview;
  if(box.hidden){preview?.stop();kitPreview?.stop();return;}
  if(onKit){preview?.stop();showKit();kitPreview?.start();}
  else{kitPreview?.stop();preview?.start();}
 }
 const foundFrames=()=>{let f=[];try{f=sidearms()||[];}catch(_){f=[];}return Kit?Kit.owned(f):[];};
 // Another tab may have banked, unlocked or saved since this one last looked, so every change starts from what's kept
 // on the device now, and an idle tab never writes back an old hangar. Where nothing can be kept (the browser's storage
 // is blocked), the hangar this page holds goes on working through the visit.
 const latest=()=>{const text=kept("hangar",null);if(text)hangar=H.read(text);};
 // The ship flown from the start: the one last flown from this hangar.
 scene.setShip(H.decode(hangar.flying)||H.TAURUS);

 // A run's hold banked here: what it has brought home since it was last banked. A new run starts its count afresh.
 function bank(){
  const r=run();if(!r)return;const hold=r.state.salvage,from=since&&since.run===r?since:{run:r,parts:0,paint:0};
  latest();hangar=H.bank(hangar,hold,from);
  // The count moves on only once the hangar is kept, or where nothing kept can be read back, as then the hangar this
  // page holds is the record. A write the device refused leaves the count where it was, so the same hold banks again
  // once the device can keep it, rather than being counted as banked and lost.
  if(save()||kept("hangar",null)===null)since={run:r,parts:hold.parts,paint:hold.paint};
 }
 const status=(text)=>{el("keys-hangar-say").textContent=text||"";};
 const lockedNow=()=>H.locked(hangar,draft);

 function paintHeader(){
  el("keys-hangar-bank").textContent="In the hangar: "+count(hangar.parts,"part","parts")+" · "+count(hangar.paint,"paint pot","paint pots");
  const code=H.encode(draft);el("keys-hangar-code").value=code;
  const locked=lockedNow(),flyButton=el("keys-hangar-fly");
  flyButton.disabled=locked.length>0||code===hangar.flying;
  el("keys-hangar-flying").textContent=code===hangar.flying?"You're flying this ship.":locked.length?"Unlock "+locked.map(c=>c.slot==="finish"||c.slot==="pattern"?"the "+c.shape+" "+c.slot:"the "+c.shape+" "+H.SLOTS[c.slot].label.toLowerCase().replace(/s$/,"")).join(", ")+" to fly it.":"";
  if(preview)preview.show(draft);
 }
 // A choice's button: pressed when it's the design's, and marked locked, with its cost, when it isn't yours yet.
 function choiceButton(c,pressed,pick){
  const b=document.createElement("button");b.type="button";b.className="keys-choice quiet";b.setAttribute("aria-pressed",String(pressed));
  const owned=H.owns(hangar,c.id),cost=c.cost.parts?count(c.cost.parts,"part","parts"):count(c.cost.paint||0,"paint pot","paint pots");
  b.innerHTML="";const name=document.createElement("span");name.textContent=c.name||title(c.shape);b.append(name);
  if(!owned){const lock=document.createElement("small");lock.textContent="Locked · "+cost;b.append(lock);b.classList.add("is-locked");}
  b.addEventListener("click",()=>{pick();status(owned?"":"A preview. Unlock it for "+cost+" to fly it.");render();});
  return b;
 }
 function unlockButton(c){
  const b=document.createElement("button");b.type="button";b.className="keys-unlock";
  const cost=c.cost.parts?count(c.cost.parts,"part","parts"):count(c.cost.paint,"paint pot","paint pots");
  const what=(c.name||c.shape).toLowerCase()+(c.slot==="frame"?" frame":"");
  b.textContent="Unlock the "+what+" for "+cost;
  b.addEventListener("click",()=>{latest();const out=H.unlock(hangar,c.id);hangar=out.hangar;if(!out.error){save();status("Unlocked: the "+what+".");}else status(SAY[out.error]);render();});
  return b;
 }
 function slider(label,value,[lo,hi,,step],set){
  const row=document.createElement("label");row.className="keys-slider";
  const name=document.createElement("span");name.textContent=label;
  const input=document.createElement("input");input.type="range";
  if(step){input.min=String(lo);input.max=String(hi);input.step="1";input.value=String(value);}
  else{input.min="0";input.max="255";input.step="1";input.value=String(Math.round((value-lo)/(hi-lo)*255));}
  const shown=document.createElement("output");shown.textContent=step?String(value):Math.round((value-lo)/(hi-lo)*100)+"%";
  input.addEventListener("input",()=>{const v=step?Number(input.value):lo+Number(input.value)/255*(hi-lo);set(v);shown.textContent=step?String(Math.round(v)):Math.round((v-lo)/(hi-lo)*100)+"%";paintHeader();});
  row.append(name,input,shown);return row;
 }
 // The Weapon tab: a frame, its sliders, a colour and a name, the volley drawn from above, and what every weapon has
 // in common. A weapon is fitted for the next run; the one under way keeps the weapon it started with.
 const WEAPON_SLIDERS={speed:"Bolt speed",spread:"Spread",gap:"Burst gap",size:"Thickness"};
 // How each of the fabricator's frames lays out its bolts, in words.
 const FRAME_SHAPE={cross:"in a plus round the nose",column:"one above another",ring:"in a ring round the nose"};
 const usesSpread=f=>f==="twin"||f==="tri"||f==="quad"||!!(A.FRAMES[f]&&A.FRAMES[f].made),usesGap=f=>f==="burst"||f==="quad";
 function weaponShown(k,v){return k==="speed"?Math.round(v)+" a second":k==="gap"?Math.round(v*1000)+" ms":Math.round(v*100)+"%";}
 function volley(){
  // From above: the nose at the foot, each bolt a streak, a burst's later bolts further back.
  const shots=A.shots(arm),svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
  svg.setAttribute("viewBox","-60 -100 120 110");svg.setAttribute("class","keys-volley");svg.setAttribute("role","img");
  svg.setAttribute("aria-label",shots.bolts.length===1?"One bolt at a time.":shots.bolts.length+" bolts a volley"+(shots.bolts.some(b=>b.delay>0)?", some following the first.":", leaving together."));
  const ns="http://www.w3.org/2000/svg",nose=document.createElementNS(ns,"path");
  nose.setAttribute("d","M-8 10 L0 -4 L8 10 Z");nose.setAttribute("class","keys-volley-nose");svg.append(nose);
  // Bolts above and below the nose (the fabricator's frames) are drawn as seen from behind instead: the nose a ring in
  // the middle, each bolt a dot where it leaves.
  if(shots.bolts.some(b=>b.up)){
   svg.setAttribute("aria-label",shots.bolts.length+" bolts a volley, round the nose, leaving together. Seen from behind.");
   nose.setAttribute("d","M-6 -45 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0");
   for(const b of shots.bolts){const c=document.createElementNS(ns,"circle");c.setAttribute("cx",(b.side*14).toFixed(1));c.setAttribute("cy",(-45-b.up*14).toFixed(1));
    c.setAttribute("r",(2.6*arm.size).toFixed(2));c.setAttribute("fill",arm.colour);svg.append(c);}
   return svg;
  }
  for(const b of shots.bolts){
   const x0=b.side*14,y0=-10+b.delay*600,len=26*shots.speed/260,x1=x0+Math.sin(b.yaw)*len*3,y1=y0-Math.cos(b.yaw)*len*3;
   const line=document.createElementNS(ns,"line");line.setAttribute("x1",x0.toFixed(1));line.setAttribute("y1",(y0-6).toFixed(1));line.setAttribute("x2",x1.toFixed(1));line.setAttribute("y2",(y1-6).toFixed(1));
   line.setAttribute("stroke",arm.colour);line.setAttribute("stroke-width",(2.4*arm.size).toFixed(2));line.setAttribute("stroke-linecap","round");svg.append(line);
  }
  return svg;
 }
 function weaponHeader(){
  const code=A.encode(arm),locked=H.lockedWeapon(hangar,arm),fit=el("keys-hangar-fit"),line=el("keys-hangar-fitted");
  if(fit)fit.disabled=locked.length>0||code===hangar.weapon;
  const made=A.FRAMES[arm.frame].made,later=made&&!builtFrames().includes(arm.frame)?" The "+A.FRAMES[arm.frame].name.toLowerCase()+" frame isn't built yet, so this weapon fires as the single frame for now.":"";
  if(line)line.textContent=((code===hangar.weapon?"This weapon is fitted.":locked.length?"Unlock the "+locked[0].name.toLowerCase()+" frame to fit it.":"")+later).trim();
  const out=el("keys-hangar-weapon-code");if(out)out.value=code;
  const pic=el("keys-hangar-volley");if(pic)pic.replaceChildren(volley());
  const st=A.stats(arm),about=el("keys-hangar-stats");
  if(about)about.textContent="Every weapon fires "+st.perSecond+" bolts a second, reaching "+st.reach+" units, so every score is fair. This one fires "+(st.volley===1?"1 bolt":st.volley+" bolts")+" a volley at "+st.speed+" a second, each lasting "+st.life+" seconds.";
 }
 function weaponPanel(panel){
  const choices=H.choices().filter(c=>c.slot==="frame"),grid=document.createElement("div");
  grid.className="keys-choices";grid.setAttribute("role","group");grid.setAttribute("aria-label","Weapon frames");
  for(const c of choices)grid.append(choiceButton(c,arm.frame===c.shape,()=>{arm=A.tidy({...arm,frame:c.shape});}));
  // The fabricator's frames (static/keys/armoury.js's MADE), each a choice once it's built.
  for(const f of A.MADE.filter(f=>builtFrames().includes(f))){
   const b=document.createElement("button");b.type="button";b.className="keys-choice quiet";b.dataset.frame=f;b.setAttribute("aria-pressed",String(arm.frame===f));
   const name=document.createElement("span");name.textContent=A.FRAMES[f].name;const tag=document.createElement("small");tag.textContent="Built aboard";b.append(name,tag);
   b.addEventListener("click",()=>{arm=A.tidy({...arm,frame:f});status("");render();el("keys-hangar-panel").querySelector('[data-frame="'+f+'"]')?.focus();});
   grid.append(b);
  }
  panel.append(grid);
  // Those not built yet, made here from what the mines and veins have dug, as the Fitting tab makes attachments. Kept
  // only once the device keeps it; otherwise nothing is spent.
  const makes=fitting&&fitting.makes?fitting.makes():{},have=fitting&&fitting.resources?fitting.resources():0;
  for(const f of A.MADE){
   const recipe=makes["frame_"+f];if(!recipe||builtFrames().includes(f))continue;
   const what="the "+A.FRAMES[f].name.toLowerCase()+" frame",row=document.createElement("div");row.className="keys-over-actions";
   const line=document.createElement("p");line.className="keys-small";line.id="keys-hangar-make-frame-"+f+"-says";
   line.textContent=A.FRAMES[f].name+": "+A.FRAMES[f].bolts+" bolts a volley, "+FRAME_SHAPE[f]+". Built at the fabricator from "+recipe.resources+" of what your mines and veins have dug, from any worlds. You have "+have+(have>=recipe.resources?".":": dig a vein with the cutter, or build a mine at an outpost and collect what it digs.");
   const b=document.createElement("button");b.type="button";b.dataset.makeFrame=f;b.textContent="Build "+what;b.disabled=have<recipe.resources;b.setAttribute("aria-describedby",line.id);
   b.addEventListener("click",()=>{const out=fitting.make("frame_"+f);
    if(!out.error&&out.saved!==false)arm=A.tidy({...arm,frame:f});render();
    status(out.error==="short"?"Not enough dug yet.":out.error?"":out.saved===false?"This device couldn't keep it, so nothing was spent.":
     "Built "+what+" from "+recipe.resources+" of what your mines and veins dug. It's chosen here: fit the weapon to fly it from your next run.");
    // Built, focus goes to it; not (too little dug, or the device couldn't keep it), back to its button.
    const panel=el("keys-hangar-panel");(panel.querySelector('[data-frame="'+f+'"]')||panel.querySelector('[data-make-frame="'+f+'"]'))?.focus();});
   row.append(b);panel.append(line,row);
  }
  const chosen=choices.find(c=>c.shape===arm.frame);if(chosen&&!H.owns(hangar,chosen.id))panel.append(unlockButton(chosen));
  const pic=document.createElement("div");pic.id="keys-hangar-volley";pic.className="keys-hangar-volley";panel.append(pic);
  for(const [k,label] of Object.entries(WEAPON_SLIDERS)){
   if(k==="spread"&&!usesSpread(arm.frame)||k==="gap"&&!usesGap(arm.frame))continue;
   const [lo,hi,step]=A.SLIDERS[k],row=document.createElement("label");row.className="keys-slider";
   const name=document.createElement("span");name.textContent=label;
   const input=document.createElement("input");input.type="range";input.min=String(lo);input.max=String(hi);input.step=String(step);input.value=String(arm[k]);
   const shown=document.createElement("output");shown.textContent=weaponShown(k,arm[k]);
   input.addEventListener("input",()=>{arm=A.tidy({...arm,[k]:Number(input.value)});shown.textContent=weaponShown(k,arm[k]);weaponHeader();});
   row.append(name,input,shown);panel.append(row);
  }
  const colour=document.createElement("label");colour.className="keys-colour";const cname=document.createElement("span");cname.textContent="Bolt colour";
  const cin=document.createElement("input");cin.type="color";cin.value=arm.colour;cin.addEventListener("input",()=>{arm=A.tidy({...arm,colour:cin.value});weaponHeader();});
  colour.append(cname,cin);panel.append(colour);
  const nm=document.createElement("label");nm.className="keys-hangar-namefield";nm.append("Weapon name ");
  const nin=document.createElement("input");nin.id="keys-hangar-weapon-name";nin.type="text";nin.maxLength=20;nin.autocomplete="off";nin.spellcheck=false;nin.value=arm.name;
  nin.addEventListener("input",()=>{arm=A.tidy({...arm,name:nin.value});weaponHeader();});nm.append(nin);panel.append(nm);
  const about=document.createElement("p");about.id="keys-hangar-stats";about.className="keys-small";panel.append(about);
  const fitted=document.createElement("p");fitted.id="keys-hangar-fitted";fitted.className="keys-small";panel.append(fitted);
  const row=document.createElement("div");row.className="keys-over-actions";
  const fit=document.createElement("button");fit.id="keys-hangar-fit";fit.type="button";fit.textContent="Fit this weapon";
  fit.addEventListener("click",()=>{latest();const out=H.fit(hangar,arm);if(out.error)return;hangar=out.hangar;save();
   status("Fitted: "+arm.name+". It fires from your next run.");render();});
  const back=document.createElement("button");back.type="button";back.className="quiet";back.id="keys-hangar-weapon-reset";back.textContent="Back to the laser";
  back.addEventListener("click",()=>{arm=A.tidy(A.DEFAULT);status("Back to the Taurus's laser.");render();});
  row.append(fit,back);panel.append(row);
  const codeLabel=document.createElement("label");codeLabel.className="keys-small";codeLabel.htmlFor="keys-hangar-weapon-code";codeLabel.textContent="This weapon's code, to share";
  const codeRow=document.createElement("div");codeRow.className="keys-hangar-row";
  const code=document.createElement("input");code.id="keys-hangar-weapon-code";code.type="text";code.readOnly=true;
  const copy=document.createElement("button");copy.type="button";copy.className="quiet";copy.textContent="Copy";copy.setAttribute("aria-label","Copy the weapon's code");
  copy.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(code.value);status("The weapon's code is copied.");}catch(_){code.select();status("Select the code and copy it.");}});
  codeRow.append(code,copy);panel.append(codeLabel,codeRow);
  weaponHeader();
 }
 // The Sidearm tab: the sidearm carried down to a landing. A frame, chosen from those found on the ground (the pistol is
 // carried from the start); its sliders, a colour and a name; what every sidearm has in common; and its code. A frame not
 // found yet can be looked at but not carried, and a code never makes one the pilot's.
 const KIT_SLIDERS={speed:"Bolt speed",spread:"Fan width",gap:"Burst gap",size:"Bolt size"};
 function kitShown(k,v){return k==="speed"?Math.round(v)+" m/s":k==="gap"?Math.round(v*1000)+" ms":Math.round(v*100)+"%";}
 function sidearmHeader(){
  showKit();
  const code=Kit.encode(kit),have=foundFrames().includes(kit.frame),carried=carriedCode()===code;
  const carry=el("keys-hangar-carry"),line=el("keys-hangar-carried");
  if(carry)carry.disabled=!have||carried;
  if(line)line.textContent=carried?"You carry this sidearm down.":have?"":"Find the "+Kit.FRAMES[kit.frame].name.toLowerCase()+" on a world to carry it.";
  const out=el("keys-hangar-kit-code");if(out)out.value=code;
  const st=Kit.stats(kit),about=el("keys-hangar-kit-stats");
  if(about)about.textContent="Every sidearm fires "+st.perSecond+" bolts a second, reaching "+st.reach+" metres, and a bear takes two hits, so every score is fair. This one fires "+(st.volley===1?"1 bolt":st.volley+" bolts")+" a volley at "+st.speed+" metres a second.";
 }
 function sidearmPanel(panel){
  const build=document.createElement("button");build.type="button";build.className="keys-forge-launch";build.dataset.forgeNew="";
  build.textContent=kit.forge?"Start a new blueprint":"Build a weapon from scratch";
  build.addEventListener("click",()=>{kit=Kit.tidy({name:"My sidearm",forge:{}});status("A blank blueprint. Mix parts, paint it and make its firing pattern.");render();});panel.append(build);
  const have=foundFrames(),grid=document.createElement("div");grid.className="keys-choices";grid.setAttribute("role","group");grid.setAttribute("aria-label","Sidearm frames");
  for(const f of Kit.ORDER){
   const b=document.createElement("button");b.type="button";b.className="keys-choice quiet";b.dataset.kitFrame=f;b.setAttribute("aria-pressed",String(!kit.forge&&kit.frame===f));
   const name=document.createElement("span");name.textContent=Kit.FRAMES[f].name;b.append(name);
   if(!have.includes(f)){const s=document.createElement("small");s.textContent="Found on a world";b.append(s);b.classList.add("is-locked");}
   b.addEventListener("click",()=>{const was=Kit.FRAMES[kit.frame].name;kit=Kit.tidy({...kit,forge:null,frame:f,name:kit.name===was||kit.forge?"":kit.name});
    status(have.includes(f)?"":"A look only: find the "+Kit.FRAMES[f].name.toLowerCase()+" on a world to carry it.");render();});
   grid.append(b);
  }
  panel.append(grid);
  if(kit.forge)disposeForge=mountForge(panel,{get:()=>kit,set:d=>{kit=d;sidearmHeader();},still});
  for(const [k,label] of Object.entries(KIT_SLIDERS)){
   if(k==="spread"&&kit.frame!=="scatter"||k==="gap"&&kit.frame!=="repeater")continue;
   const [lo,hi,step]=Kit.SLIDERS[k],row=document.createElement("label");row.className="keys-slider";
   const name=document.createElement("span");name.textContent=label;
   const input=document.createElement("input");input.type="range";input.min=String(lo);input.max=String(hi);input.step=String(step);input.value=String(kit[k]);input.dataset.kitSlider=k;
   const shown=document.createElement("output");shown.textContent=kitShown(k,kit[k]);
   input.addEventListener("input",()=>{kit=Kit.tidy({...kit,[k]:Number(input.value)});shown.textContent=kitShown(k,kit[k]);sidearmHeader();});
   row.append(name,input,shown);panel.append(row);
  }
  const colour=document.createElement("label");colour.className="keys-colour";const cname=document.createElement("span");cname.textContent="Bolt colour";
  const cin=document.createElement("input");cin.type="color";cin.id="keys-hangar-kit-colour";cin.value=kit.colour;cin.addEventListener("input",()=>{kit=Kit.tidy({...kit,colour:cin.value});sidearmHeader();});
  colour.append(cname,cin);panel.append(colour);
  const nm=document.createElement("label");nm.className="keys-hangar-namefield";nm.append("Sidearm name ");
  const nin=document.createElement("input");nin.id="keys-hangar-kit-name";nin.type="text";nin.maxLength=20;nin.autocomplete="off";nin.spellcheck=false;nin.value=kit.name;
  nin.addEventListener("input",()=>{kit=Kit.tidy({...kit,name:nin.value});sidearmHeader();});nm.append(nin);panel.append(nm);
  const about=document.createElement("p");about.id="keys-hangar-kit-stats";about.className="keys-small";panel.append(about);
  const carriedLine=document.createElement("p");carriedLine.id="keys-hangar-carried";carriedLine.className="keys-small";panel.append(carriedLine);
  const row=document.createElement("div");row.className="keys-over-actions";
  const carry=document.createElement("button");carry.id="keys-hangar-carry";carry.type="button";carry.textContent="Carry this sidearm";
  // Kept only once the device keeps it; if it won't, the sidearm carried stays as it was, and says so.
  carry.addEventListener("click",()=>{if(!foundFrames().includes(kit.frame))return;
   if(keep("sidearm",Kit.encode(kit)))status("Carrying "+kit.name+". It goes down with you from your next run.");
   else status("This device won't keep it, so you carry the sidearm you had.");render();});
  const back=document.createElement("button");back.type="button";back.className="quiet";back.id="keys-hangar-kit-reset";back.textContent="Back to the pistol";
  back.addEventListener("click",()=>{kit=Kit.tidy(null);status("Back to the pistol.");render();});
  row.append(carry,back);panel.append(row);
  const saveKit=document.createElement("button");saveKit.type="button";saveKit.className="quiet";saveKit.dataset.forgeSave="";saveKit.textContent="Save blueprint to armoury";
  saveKit.addEventListener("click",()=>{
   latest();const out=H.keepSidearm(hangar,kit);if(out.error){status("The armoury holds "+H.MOST_SIDEARMS+" blueprints. Remove one before saving another.");return;}
   if(keep("hangar",H.write(out.hangar))){hangar=out.hangar;status("Saved "+kit.name+" in your armoury.");}
   else status("This device couldn't save the blueprint. Your saved armoury is unchanged.");render();
  });panel.append(saveKit);
  const rack=document.createElement("ul");rack.className="keys-forge-rack";rack.setAttribute("aria-label","Saved sidearm blueprints");panel.append(rack);
  for(const saved of hangar.sidearms||[]){
   const d=Kit.decode(saved);if(!d)continue;const li=document.createElement("li"),load=document.createElement("button"),drop=document.createElement("button");
   load.type=drop.type="button";load.className=drop.className="quiet";load.textContent=d.name;load.dataset.forgeLoad=saved;
   drop.textContent="Remove";drop.setAttribute("aria-label","Remove "+d.name+" from saved blueprints");
   load.addEventListener("click",()=>{kit=d;status("Opened "+d.name+". Carry it when you're ready.");render();});
   drop.addEventListener("click",()=>{latest();const next=H.forgetSidearm(hangar,saved);
    if(keep("hangar",H.write(next))){hangar=next;status("Removed "+d.name+" from the rack. Your carried weapon is unchanged.");}
    else status("This device couldn't remove the blueprint.");render();});
   li.append(load,drop);rack.append(li);
  }
  const codeLabel=document.createElement("label");codeLabel.className="keys-small";codeLabel.htmlFor="keys-hangar-kit-code";codeLabel.textContent="This sidearm's code, to share";
  const codeRow=document.createElement("div");codeRow.className="keys-hangar-row";
  const code=document.createElement("input");code.id="keys-hangar-kit-code";code.type="text";code.readOnly=true;
  const copy=document.createElement("button");copy.type="button";copy.className="quiet";copy.textContent="Copy";copy.setAttribute("aria-label","Copy the sidearm's code");
  copy.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(code.value);status("The sidearm's code is copied.");}catch(_){code.select();status("Select the code and copy it.");}});
  codeRow.append(code,copy);panel.append(codeLabel,codeRow);
  sidearmHeader();
 }
 // The Fitting tab: one place (two with the workshop), the standard Taurus or a component the pilot owns, each with what it gives and what it
 // costs. A fitting applies from the next launch; the run under way keeps the flight it launched with.
 function fittingPanel(panel){
  const P=globalThis.SebKeysParts,intro=document.createElement("p");intro.className="keys-small";
  const places=fitting&&fitting.slots?fitting.slots():1;
  intro.textContent=(places>1?"Two fitting places, with your carrier's workshop: fit one or two, and their gains and costs add up. ":"One fitting place. Build your carrier's workshop for a second. ")+
   "A fitting changes how the Taurus flies, with a gain and a cost, and it applies from your next launch. Points are the same whatever is fitted.";
  panel.append(intro);
  if(!P||!fitting)return;
  const owned=fitting.owned(),now=fitting.fitted(),grid=document.createElement("div");grid.className="keys-fittings";grid.setAttribute("role","group");grid.setAttribute("aria-label","Fitting");
  const options=[{id:null,name:"Standard Taurus",gain:"Flies as built",cost:"Nothing"},...Object.keys(P.PARTS).map(id=>({id,...P.describe(id)}))];
  for(const o of options){
   const b=document.createElement("button"),have=o.id===null||owned.includes(o.id),on=o.id===null?!now.length:now.includes(o.id);
   b.type="button";b.className="quiet keys-fitting";b.dataset.fitting=o.id||"standard";b.setAttribute("aria-pressed",String(on));b.disabled=!have;
   const n=document.createElement("strong");n.textContent=o.name;const d=document.createElement("small");
   const recipe=o.id&&fitting.makes?fitting.makes()[o.id]:null;
   d.textContent=have?o.gain+". "+o.cost+".":(o.id==="heat_shield"?"Freed by the Long Haul's last seam.":recipe?o.gain+". "+o.cost+". Made from "+recipe.resources+" of what your mines and veins dig.":"Not found yet.");
   b.append(n,document.createElement("br"),d);
   // With one place, a choice replaces what's fitted. With two, it's added (the earlier one goes if both are full), and a
   // fitted one chosen again comes off.
   b.addEventListener("click",()=>{const was=fitting.fitted(),off=o.id&&places>1&&was.includes(o.id);
    const next=!o.id?[]:places>1?(off?was.filter(x=>x!==o.id):[...was.filter(x=>x!==o.id),o.id].slice(-places)):[o.id];
    // Both places full, the earlier fitting comes off for this one, and the status says which.
    const gone=o.id&&!off?was.filter(x=>!next.includes(x)).map(x=>P.describe(x)?P.describe(x).name.toLowerCase():x):[];
    const out=fitting.fit(next);render();
    status((off?"Taken off: "+o.name:o.id?"Fitted: "+o.name+(gone.length?", in place of "+gone.join(" and "):""):"No fitting: the standard Taurus")+(out&&out.saved===false?". This device couldn't keep it, so it holds for this visit and will be kept when the device allows.":". It applies from your next launch."));
    // The panel is rebuilt, so the keyboard's place goes to the same choice in the new one.
    el("keys-hangar-panel").querySelector('[data-fitting="'+(o.id||"standard")+'"]')?.focus();});
   grid.append(b);
  }
  panel.append(grid);
  // What resources build (docs/NO_MANS_KEYS.md, "What resources build"): a component not owned yet that has a recipe is
  // made here from what the mines have dug, from any worlds. Kept only once the device keeps it; otherwise nothing is
  // spent.
  const makes=fitting.makes?fitting.makes():{},have=fitting.resources?fitting.resources():0;
  for(const [id,recipe] of Object.entries(makes)){
   if(owned.includes(id)||!P.describe(id))continue;
   const name=P.describe(id).name,many=/s$/.test(name),row=document.createElement("div");row.className="keys-over-actions";
   const line=document.createElement("p");line.className="keys-small";line.id="keys-hangar-make-"+id+"-says";
   line.textContent=name+(many?" take ":" takes ")+recipe.resources+" of what your mines and veins have dug, from any worlds. You have "+have+(have>=recipe.resources?".":": dig a vein with the cutter, or build a mine at an outpost and collect what it digs.");
   const b=document.createElement("button");b.type="button";b.dataset.make=id;b.textContent="Make "+name.toLowerCase();b.disabled=have<recipe.resources;
   b.setAttribute("aria-describedby",line.id);
   b.addEventListener("click",()=>{const out=fitting.make(id);render();
    status(out.error==="short"?"Not enough dug yet.":out.error?"":out.saved===false?"This device couldn't keep it, so nothing was spent.":
     "Made "+name.toLowerCase()+" from "+recipe.resources+" of what your mines and veins dug. Fit "+(many?"them":"it")+" here: "+(many?"they apply":"it applies")+" from your next launch.");
    const panel=el("keys-hangar-panel");(panel.querySelector('[data-fitting="'+id+'"]:not([disabled])')||panel.querySelector('[data-make="'+id+'"]'))?.focus();});
   row.append(b);panel.append(line,row);
  }
  // The rover's fittings (static/keys/rover.js, KIT): made here from what the mines and veins dig, each once, and on the
  // rover from the next landing, with no fitting place taken.
  const R=globalThis.SebKeysRover,kit=R&&R.KIT?Object.keys(R.KIT).filter(id=>makes[id]):[];
  if(kit.length){
   const head=document.createElement("h3");head.className="keys-hangar-sub";head.textContent="For the rover";panel.append(head);
   for(const id of kit){
    const k=R.KIT[id],recipe=makes[id],line=document.createElement("p");line.className="keys-small";line.id="keys-hangar-make-"+id+"-says";
    // Built, its line takes the focus the button had, so a keyboard isn't sent back to the top.
    if(owned.includes(id)){line.textContent=k.name+": built. "+k.says;line.tabIndex=-1;panel.append(line);continue;}
    line.textContent=k.name+": "+k.says+" Made from "+recipe.resources+" of what your mines and veins have dug, from any worlds. You have "+have+(have>=recipe.resources?".":": dig a vein with the cutter, or build a mine at an outpost and collect what it digs.");
    const row=document.createElement("div");row.className="keys-over-actions";
    const b=document.createElement("button");b.type="button";b.dataset.make=id;b.textContent="Make the "+k.name.toLowerCase();b.disabled=have<recipe.resources;
    b.setAttribute("aria-describedby",line.id);
    b.addEventListener("click",()=>{const out=fitting.make(id);render();
     status(out.error==="short"?"Not enough dug yet.":out.error?"":out.saved===false?"This device couldn't keep it, so nothing was spent.":
      "Made the "+k.name.toLowerCase()+" from "+recipe.resources+" of what your mines and veins dug. It's on the rover from your next landing.");
     const panel=el("keys-hangar-panel");(panel.querySelector('[data-make="'+id+'"]')||panel.querySelector("#keys-hangar-make-"+id+"-says"))?.focus();});
    row.append(b);panel.append(line,row);
   }
  }
 }
 function render(){
  disposeForge?.();disposeForge=null;
  for(const b of box.querySelectorAll("[data-hangar-tab]")){b.setAttribute("aria-selected",String(b.dataset.hangarTab===tab));b.tabIndex=b.dataset.hangarTab===tab?0:-1;}
  const panel=el("keys-hangar-panel");panel.replaceChildren();panel.setAttribute("aria-labelledby","keys-hangar-tab-"+tab);
  const choices=H.choices();
  if(tab==="weapon")weaponPanel(panel);
  else if(tab==="sidearm"&&Kit)sidearmPanel(panel);
  else if(tab==="fitting")fittingPanel(panel);
  else if(H.SLOTS[tab]){
   const def=H.SLOTS[tab],grid=document.createElement("div");grid.className="keys-choices";grid.setAttribute("role","group");grid.setAttribute("aria-label",def.label+" shapes");
   for(const c of choices.filter(c=>c.slot===tab))grid.append(choiceButton(c,draft[tab].shape===c.shape,()=>{draft={...draft,[tab]:{...draft[tab],shape:c.shape}};}));
   panel.append(grid);
   const chosen=choices.find(c=>c.id===tab+":"+draft[tab].shape);if(!H.owns(hangar,chosen.id))panel.append(unlockButton(chosen));
   if(draft[tab].shape!=="none")for(const [k,range] of Object.entries(def.sliders))panel.append(slider(range[2],draft[tab][k],range,v=>{draft={...draft,[tab]:{...draft[tab],[k]:v}};draft=H.tidy(draft);}));
  }else{
   const colours=document.createElement("div");colours.className="keys-colours";
   for(const [k,label] of Object.entries(H.COLOURS)){
    const row=document.createElement("label");row.className="keys-colour";const name=document.createElement("span");name.textContent=label;
    const input=document.createElement("input");input.type="color";input.value=draft.paint[k];
    input.addEventListener("input",()=>{draft=H.tidy({...draft,paint:{...draft.paint,[k]:input.value}});paintHeader();});
    row.append(name,input);colours.append(row);
   }
   panel.append(colours);
   for(const slot of ["finish","pattern"]){
    const head=document.createElement("p");head.className="keys-small";head.textContent=slot==="finish"?"Finish":"Pattern, in the panels' colour";
    const grid=document.createElement("div");grid.className="keys-choices";grid.setAttribute("role","group");grid.setAttribute("aria-label",slot==="finish"?"Finishes":"Patterns");
    for(const c of choices.filter(c=>c.slot===slot))grid.append(choiceButton(c,draft.paint[slot]===c.shape,()=>{draft=H.tidy({...draft,paint:{...draft.paint,[slot]:c.shape}});}));
    panel.append(head,grid);
    const chosen=choices.find(c=>c.id===slot+":"+draft.paint[slot]);if(!H.owns(hangar,chosen.id))panel.append(unlockButton(chosen));
   }
  }
  showPreviews();
  el("keys-hangar-name").value=draft.name;
  // The designs saved on this device, newest first.
  const list=el("keys-hangar-designs");list.replaceChildren();
  for(const code of hangar.designs){
   const d=H.decode(code),li=document.createElement("li"),name=document.createElement("span"),load=document.createElement("button"),drop=document.createElement("button");
   name.textContent=d.name;load.type=drop.type="button";load.textContent="Open";drop.textContent="Delete";drop.className="quiet";
   load.setAttribute("aria-label","Open "+d.name);drop.setAttribute("aria-label","Delete "+d.name);
   load.addEventListener("click",()=>{draft=d;status("Opened "+d.name+".");render();});
   drop.addEventListener("click",()=>{latest();hangar=H.forget(hangar,code);save();status("Deleted "+d.name+".");render();});
   li.append(name,load,drop);list.append(li);
  }
  el("keys-hangar-none").hidden=hangar.designs.length>0;
  paintHeader();
 }

 // The controls that stay put.
 for(const b of box.querySelectorAll("[data-hangar-tab]")){
  b.addEventListener("click",()=>{tab=b.dataset.hangarTab;render();});
  b.addEventListener("keydown",e=>{
   const tabs=[...box.querySelectorAll("[data-hangar-tab]")],i=tabs.indexOf(b),step=e.key==="ArrowRight"?1:e.key==="ArrowLeft"?-1:0;
   if(!step)return;e.preventDefault();const next=tabs[(i+step+tabs.length)%tabs.length];tab=next.dataset.hangarTab;render();next.focus();
  });
 }
 el("keys-hangar-name").addEventListener("input",e=>{draft=H.tidy({...draft,name:e.target.value});paintHeader();});
 el("keys-hangar-surprise").addEventListener("click",()=>{
  let s=Math.floor(Math.random()*2147483646)+1;const rand=()=>(s=s*16807%2147483647)/2147483647;
  draft=H.surprise(hangar,rand);status("A new ship: "+draft.name+".");render();
 });
 el("keys-hangar-reset").addEventListener("click",()=>{draft=H.tidy(H.TAURUS);status("Back to the Taurus.");render();});
 el("keys-hangar-save").addEventListener("click",()=>{latest();hangar=H.keep(hangar,draft);save();status("Saved "+draft.name+" on this device.");render();});
 el("keys-hangar-fly").addEventListener("click",()=>{
  latest();const out=H.fly(hangar,draft);if(out.error)return;hangar=out.hangar;save();scene.setShip(draft);status("You're flying "+draft.name+".");render();
 });
 el("keys-hangar-copy").addEventListener("click",async()=>{
  const code=el("keys-hangar-code").value;
  try{await navigator.clipboard.writeText(code);status("The code is copied. Anyone can paste it into their hangar to see this ship.");}
  catch(_){el("keys-hangar-code").select();status("Select the code and copy it.");}
 });
 el("keys-hangar-use").addEventListener("click",()=>{
  const text=el("keys-hangar-paste").value,w=A.decode(text);
  // A weapon's code opens in the Weapon tab, and a sidearm's in the Sidearm tab.
  if(w){arm=w;tab="weapon";el("keys-hangar-paste").value="";status("Opened "+w.name+" from its code.");render();return;}
  const k=Kit?Kit.decode(text):null;
  if(k){kit=k;tab="sidearm";el("keys-hangar-paste").value="";
   status("Opened "+k.name+" from its code."+(foundFrames().includes(k.frame)?"":" Find the "+Kit.FRAMES[k.frame].name.toLowerCase()+" on a world to carry it."));render();return;}
  const d=H.decode(text);
  if(!d){status("That isn't a ship's, a weapon's or a sidearm's code. A code starts KEYS1-, ARMS1-, ARMS2-, KIT1- or KIT2-.");return;}
  draft=d;el("keys-hangar-paste").value="";status("Opened "+d.name+" from its code.");render();
 });
 el("keys-hangar-close").addEventListener("click",()=>close());
 box.addEventListener("keydown",e=>{if(e.key==="Escape"){e.preventDefault();close();}});

 // While it's open, nothing behind it can be used: the run waits until it closes.
 let behind=[];
 // at: a tab to open on (the fabricator opens the Fitting tab).
 function open(at){
  if(typeof at==="string"&&box.querySelector('[data-hangar-tab="'+at+'"]'))tab=at;
  opener=document.activeElement;pause();latest();bank();
  behind=[...box.parentElement.children].filter(n=>n!==box&&!n.inert);for(const n of behind)n.inert=true;
  box.hidden=false;draft=H.decode(hangar.flying)||draft;arm=H.weapon(hangar);if(Kit)kit=Kit.decode(carriedCode()||"")||Kit.tidy(null);status("");
  if(!preview)try{preview=createPreview(el("keys-hangar-preview"),{still});}catch(_){preview=null;el("keys-hangar-preview").hidden=true;}
  render();el("keys-hangar-close").focus({preventScroll:true});
 }
 function close(){disposeForge?.();disposeForge=null;for(const n of behind)n.inert=false;behind=[];box.hidden=true;preview?.stop();kitPreview?.stop();status("");if(opener&&opener.isConnected)opener.focus({preventScroll:true});closed?.();}
 // A change in another tab shows here at once while the hangar is open.
 addEventListener("storage",e=>{if(e.key===null||e.key.endsWith("hangar")||e.key.endsWith("sidearm")){latest();if(!box.hidden)render();}});
 // The sidearm carried down: the one kept, or null for the pistol. The run checks it's one the pilot has found.
 const sidearm=()=>{const c=carriedCode();return c?Kit.decode(c):null;};
 return {open,close,bank,isOpen:()=>!box.hidden,weapon:()=>{latest();return H.weapon(hangar);},sidearm,
  view:()=>({open:!box.hidden,tab,parts:hangar.parts,paint:hangar.paint,unlocked:[...hangar.unlocked],designs:hangar.designs.length,
   fitted:fitting?fitting.fitted():[],flying:hangar.flying,draft:H.encode(draft),weapon:hangar.weapon,arm:A.encode(arm),locked:lockedNow().map(c=>c.id),kit:Kit?Kit.encode(kit):null,carried:carriedCode(),preview:!!preview,turning:preview?+preview.yaw.toFixed(3):null,
   kitPreview:kitPreview?{shown:!el("keys-hangar-kit-preview").hidden,drawn:kitDrawn,turning:+kitPreview.yaw.toFixed(3)}:null})};
}
