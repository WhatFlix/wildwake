// Wildwake (docs/WILDWAKE.md, "Wildwake, milestone 1: the home sector"): choosing a home world, on a card of its
// own. The first run asks for one; the pause card and the end card can change it, for the next run. Kept on this
// device only (static/keys/home.js holds the record). It keeps the home's freighter too, the Long Haul: each seam a run
// cracks is kept as it opens, so leaving mid-run loses nothing, and the last one keeps the heat shield it frees. So is each
// outpost built on a world, the moment it's built, its mine and shield dome too, and what a mine has dug when the pilot
// lands there (static/keys/mine.js).
const H=globalThis.SebKeysHome,Mine=globalThis.SebKeysMine,Post=globalThis.SebKeysPostcode;
// pilot: the pilot's name from the logbook, which an outpost's code carries.
// slots: how many fitting places the Taurus has now (two with the carrier's workshop built; static/keys/parts.js).
export function createHome({kept,keep,pilot=()=>"",slots=()=>1}){
 const el=id=>document.getElementById(id),card=el("keys-home");
 if(!H||!card)return null;
 let home=H.read(kept("home",""));
 // A fitting chosen that the device refused to keep: it holds for the visit, and is tried again each time the record
 // is read, till it's kept (docs/SHIP_COMPONENTS.md, integration point 2).
 let unsavedFit=null;
 // Another tab may have chosen since this one looked; where nothing can be kept, this page's choice holds for the visit.
 const latest=()=>{const text=kept("home",null);if(text)home=H.read(text);
  if(unsavedFit){home=H.fit(home,unsavedFit);if(keep("home",H.write(home)))unsavedFit=null;}};
 let galaxy=null,then=null,opener=null;
 function close(){card.hidden=true;galaxy=null;const go=then;then=null;opener?.focus?.({preventScroll:true});opener=null;return go;}
 // The card: this galaxy's choices, each a button, the one already home marked as such.
 function open(g,{after=null,first=false}={}){
  latest();galaxy=g;then=after;opener=document.activeElement;
  const list=el("keys-home-list"),now=H.startAt(home,g),here=now.missing?null:now.home;
  el("keys-home-title").textContent=first?"Choose your home":"Change your home";
  el("keys-home-text").textContent=first?"Your home is a calm world among the galaxy's greatest stars. Every run starts there, and it's where your home sector will grow. You can change it later.":
   "A new home is where your next run starts. Anything you've built stays where it is.";
  list.replaceChildren();
  for(const c of H.choices(g)){
   const b=document.createElement("button");b.type="button";b.className="quiet keys-home-pick";b.dataset.home=c.id;
   b.textContent=c.name+(c.core?" · the core":c.port?" · quiet port":"");
   if(here&&here.id===c.id){b.setAttribute("aria-current","true");b.textContent+=" · home now";}
   b.addEventListener("click",()=>{latest();home=H.choose(home,galaxy,c.id);keep("home",H.write(home));const go=close();go?.();});
   list.append(b);
  }
  // What the mines have brought home, from the worlds in this galaxy.
  const mined=Object.entries(home.resources).map(([id,n])=>{const sys=(g.systems||[]).find(s=>s.id===id);
   return sys&&Mine?n+" "+Mine.resourceOf(sys).name+" from "+(sys.coin&&sys.coin.name||id):null;}).filter(Boolean);
  el("keys-home-mined").hidden=!mined.length;el("keys-home-mined").textContent=mined.length?"Your mines have brought home "+mined.join(", ")+". It's kept on this device, and it's worth nothing outside the game.":"";
  friends();
  el("keys-home-skip").textContent=first?"Start at the core this time":"Keep my home";
  card.hidden=false;(list.querySelector("button")||el("keys-home-skip")).focus({preventScroll:true});
 }
 el("keys-home-skip").addEventListener("click",()=>{const go=close();go?.();});
 // Showing a friend (docs/WILDWAKE.md, "Showing a friend"): each of your outposts in this galaxy with its code, and the
 // friends' outposts opened from theirs, each to forget.
 const nameOf=id=>{const s=galaxy&&(galaxy.systems||[]).find(x=>x.id===id);return s&&s.coin&&s.coin.name||id;};
 const say=text=>{el("keys-home-said").textContent=text;};
 function friends(){
  if(!Post||!galaxy)return;
  const share=el("keys-home-share");share.replaceChildren();
  for(const id of H.outpostsFor(home,galaxy)){
   const t=home.outposts[id].tiers,code=Post.encode({world:id,tiers:{mine:!!t.mine,dome:!!t.dome,drill:!!t.drill,bay:!!t.bay},pilot:pilot()});
   const li=document.createElement("li"),name=document.createElement("span"),field=document.createElement("input"),copy=document.createElement("button");
   name.textContent=nameOf(id);field.type="text";field.readOnly=true;field.value=code;field.dataset.share=id;field.setAttribute("aria-label",nameOf(id)+"'s outpost code");
   copy.type="button";copy.className="quiet";copy.textContent="Copy";copy.setAttribute("aria-label","Copy "+nameOf(id)+"'s outpost code");
   copy.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(code);say("Copied the code for your outpost on "+nameOf(id)+". A friend opens it on their home card.");}
    catch(_){field.select();say("Select the code and copy it.");}});
   li.append(name,field,copy);share.append(li);
  }
  el("keys-home-share-none").hidden=share.children.length>0;
  const visits=el("keys-home-visits");visits.replaceChildren();
  for(const [id,v] of Object.entries(home.visits)){
   const li=document.createElement("li"),name=document.createElement("span"),drop=document.createElement("button");
   name.textContent=(v.pilot||"A friend")+"'s outpost on "+nameOf(id);drop.type="button";drop.className="quiet";drop.textContent="Forget";
   drop.setAttribute("aria-label","Forget "+name.textContent);drop.dataset.forget=id;
   drop.addEventListener("click",()=>{latest();home=H.forget(home,id);keep("home",H.write(home));say("Forgotten: "+name.textContent+".");friends();});
   li.append(name,drop);visits.append(li);
  }
 }
 el("keys-home-visit").addEventListener("click",()=>{
  const post=Post?Post.decode(el("keys-home-code").value):null;
  if(!post){say("That isn't an outpost's code. A code starts POST1-.");return;}
  latest();const next=H.visit(home,post,Date.now()),whose=(post.pilot||"a friend")+"'s outpost on "+nameOf(post.world);
  if(!keep("home",H.write(next))){say("This device couldn't keep it, so it isn't opened.");return;}
  home=next;el("keys-home-code").value="";
  const inGalaxy=galaxy&&(galaxy.systems||[]).some(s=>s.id===post.world),yours=!!home.outposts[post.world];
  say("Opened "+whose+". "+(yours?"You have an outpost of your own there, so yours is the one you'll see.":inGalaxy?"Land there from your next run to see it. It's theirs: your visit can't change it.":
   "That world isn't in this galaxy just now: the outpost shows when it is."));
  friends();
 });
 addEventListener("storage",e=>{if(e.key===null||e.key.endsWith("home"))latest();});
 return {
  open,isOpen:()=>!card.hidden,
  prune:g=>{latest();const next=H.prune(home,g),out=H.write(next);if(out!==H.write(home)){home=next;keep("home",out);}},
  needs:g=>{latest();return H.needs(home,g)&&H.choices(g).length>0;},
  startAt:g=>{latest();return H.startAt(home,g);},
  // The freighter for a run in this galaxy (none in a practice galaxy), and what a run says of it.
  haul:g=>{latest();return H.haulFor(home,g);},
  // The worlds with an outpost, for a run in this galaxy (none in a practice galaxy).
  outposts:g=>{latest();return H.outpostsFor(home,g);},
  // Friends' outposts to show in this galaxy's run (static/keys/postcode.js).
  visits:g=>{latest();return H.visitsFor(home,g);},
  // The ruins reached, for the logbook's "Worlds" page.
  ruins:()=>{latest();return H.ruins(home);},
  // The places found on worlds, for a run in this galaxy (a practice galaxy's kept apart): which, and whether each
  // world's waymark has been seen.
  places:g=>{latest();const all=home[g&&g.practice?"practice_places":"places"];
   return Object.fromEntries(Object.entries(all).map(([id,w])=>[id,{found:Object.keys(w.found),seen:!!w.seen,dug:{...w.dug},cut:{...w.cut}}]));},
  // Which of those has its mine and its shield dome.
  // With how much of each world's own resource is banked, which pays for its deeper drill.
  tiers:g=>{latest();return Object.fromEntries(H.outpostsFor(home,g).map(id=>{const t=home.outposts[id].tiers;
   return [id,{mine:!!t.mine,dome:!!t.dome,drill:!!t.drill,bay:!!t.bay,stock:Object.prototype.hasOwnProperty.call(home.resources,id)?home.resources[id]:0}];}));},
  stock:id=>{latest();return Object.prototype.hasOwnProperty.call(home.resources,id)?home.resources[id]:0;},
  // Landing on a world collects what its mine has dug since: what came, its resource's name, and the mine as it's left.
  // None in a practice galaxy, whose worlds are made up.
  collect:(sys,practice=false)=>{latest();if(practice)return null;const out=H.collect(home,sys,Date.now());if(!out.mine)return null;
   home=out.record;const saved=keep("home",H.write(home));return {got:out.got,resource:out.resource,store:out.mine.store,saved};},
  // The sidearm frames found in crates, to carry down (static/keys/kit.js).
  sidearms:()=>{latest();return [...home.sidearms];},
  // The hangar's fitting slot (static/keys/parts.js): the components owned, what's fitted, and a fitting chosen, kept
  // for the next launch. Only what's owned fits.
  components:()=>{latest();return [...home.components];},
  // The rover's fittings built at the fabricator.
  rover:()=>{latest();return H.roverKit(home);},
  // The weapon frames the fabricator has built (static/keys/armoury.js's MADE).
  frames:()=>{latest();return H.frames(home);},
  fitted:()=>{latest();return H.fitted(home,slots());},
  slots:()=>slots(),
  // Says whether it was kept: a refused write holds the fitting for the visit and tries again.
  // What resources build: the recipes, what the mines have dug in all, and a component made. Kept only once the device
  // keeps it; a refused write spends nothing.
  makes:()=>({...H.MAKES}),
  resources:()=>{latest();return H.resourceTotal(home);},
  make:id=>{latest();const out=H.make(home,id);if(out.error)return out;
   if(!keep("home",H.write(out.record)))return {...out,record:home,saved:false};home=out.record;return {...out,saved:true};},
  fit:list=>{latest();home=H.fit(home,list,slots());const saved=keep("home",H.write(home));unsavedFit=saved?null:[...H.fitted(home,slots())];return {fitted:H.fitted(home,slots()),saved};},
  hear(events){
   for(const e of events){
    if(e.kind==="haul"){latest();home=H.crack(home,e.seam);keep("home",H.write(home));}
    if(e.kind==="freed"){latest();home=H.free(home);keep("home",H.write(home));}
    if(e.kind==="built"){latest();home=e.tier?H.buildTier(home,e.world,e.tier,Date.now(),e.level):H.build(home,e.world);keep("home",H.write(home));}
    if(e.kind==="armed"&&e.first){latest();home=H.find(home,e.frame);keep("home",H.write(home));}
    // Places on worlds: a landing, a place found and the waymark seen, kept by world (a practice galaxy's apart).
    if(e.kind==="out"&&e.world){latest();home=H.landOn(home,{practice:!!e.practice},e.world,Date.now(),e.name);keep("home",H.write(home));}
    if(e.kind==="place"){latest();home=H.findPlace(home,{practice:!!e.practice},e.world,e.id,Date.now(),e.name);keep("home",H.write(home));}
    // Someone brought out of a Whale comes home to the carrier.
    if(e.kind==="pod"&&e.item==="people"&&!e.practice){latest();home=H.bringHome(home);keep("home",H.write(home));}
    if(e.kind==="waymark"){latest();home=H.seeWaymark(home,{practice:!!e.practice},e.world);keep("home",H.write(home));}
   }
  },
  // A vein dug or a wreck cut, as it happens in a run: the record, read afresh, decides (another tab may have worked it
  // since the run began) and keeps it. A vein's resource is banked; a wreck keeps when. Says what it gave.
  work:(kind,world,id,practice,load)=>{latest();const g={practice:!!practice};
   if(kind==="load"){const o=H.unloadBed(home,g,world,load);home=o.record;keep("home",H.write(home));return {got:o.got};}
   if(kind==="vein"){const o=H.digVein(home,g,world,id);home=o.record;keep("home",H.write(home));return {got:o.got};}
   if(kind==="wreck"){const o=H.cutWreck(home,g,world,id);home=o.record;keep("home",H.write(home));return {cut:o.cut};}
   return null;},
  // The people brought home in all.
  brought:()=>{latest();return home.brought;},
  view:()=>({fitted:(latest(),H.fitted(home,slots())),unsavedFit:!!unsavedFit,open:!card.hidden,home:home.home,practice:home.practice,freighter:home.freighter,components:home.components,outposts:home.outposts,visits:home.visits,places:home.places,practice_places:home.practice_places,mines:home.mines,resources:home.resources,sidearms:home.sidearms,choices:galaxy?H.choices(galaxy).map(c=>c.id):[]})
 };
}
