// Wildwake (docs/WILDWAKE.md, "The story"): the logbook and the cast's voices. A chapter unlocked in a run is
// said in a corner of the screen for a moment, by whoever tells it, and kept in the logbook to read in full, from the
// first card or the end card. It never stops the run or covers what the run says. Kept on this device only.
const S=globalThis.SebKeysStory;

// The cast's portraits, drawn here so nothing is fetched: a badge for each, in their own colours.
const FACE={
 signal:`<circle cx="32" cy="32" r="30" fill="#12202b"/><circle cx="32" cy="40" r="4" fill="#ffd27a"/><path d="M32 40V22" stroke="#ffd27a" stroke-width="3" stroke-linecap="round"/><path d="M22 30a14 14 0 0 1 20 0M16 24a22 22 0 0 1 32 0" stroke="#ffd27a" stroke-width="3" fill="none" stroke-linecap="round" opacity=".85"/><path d="M24 50h16" stroke="#9aa7b6" stroke-width="3" stroke-linecap="round"/>`,
 isa:`<circle cx="32" cy="32" r="30" fill="#1d2a3a"/><circle cx="32" cy="34" r="15" fill="#d9b48f"/><path d="M15 33a17 17 0 0 1 34 0v-4a17 17 0 0 0-34 0z" fill="#e9eef5"/><rect x="20" y="29" width="24" height="7" rx="3.5" fill="#6ee6ff" opacity=".9"/><path d="M22 47c3 3 17 3 20 0" stroke="#9aa7b6" stroke-width="3" fill="none" stroke-linecap="round"/>`,
 marlow:`<circle cx="32" cy="32" r="30" fill="#3a2a17"/><path d="M14 22c-6-6-6-12-4-15 2 6 7 9 12 10zM50 22c6-6 6-12 4-15-2 6-7 9-12 10z" fill="#f3ead6"/><ellipse cx="32" cy="35" rx="15" ry="16" fill="#d8bf86"/><rect x="18" y="22" width="28" height="8" rx="4" fill="#2a2e35"/><circle cx="25" cy="26" r="3.2" fill="#6ee6ff"/><circle cx="39" cy="26" r="3.2" fill="#6ee6ff"/><ellipse cx="32" cy="44" rx="9" ry="6" fill="#e6d3a4"/><circle cx="32" cy="49" r="3" fill="none" stroke="#ffd76a" stroke-width="1.6"/>`,
 tam:`<circle cx="32" cy="32" r="30" fill="#2a2633"/><path d="M13 24c-8-4-9-11-7-15 2 6 8 9 13 9zM51 24c8-4 9-11 7-15-2 6-8 9-13 9z" fill="#e8e1cf"/><ellipse cx="32" cy="35" rx="15" ry="16" fill="#b9a57a"/><path d="M26 28h4M34 28h4" stroke="#2b2418" stroke-width="2.4" stroke-linecap="round"/><ellipse cx="32" cy="44" rx="9" ry="6" fill="#d7c9a6"/><path d="M24 50c3 7 13 7 16 0" fill="#ece6d8"/>`,
 wren:`<circle cx="32" cy="32" r="30" fill="#2b2230"/><circle cx="32" cy="35" r="15" fill="#a8714f"/><path d="M16 31c0-12 8-17 16-17s16 5 16 17c-4-6-10-8-16-8s-12 2-16 8z" fill="#3b2a22"/><rect x="19" y="25" width="26" height="6" rx="3" fill="#ffb35c" opacity=".9"/><circle cx="26" cy="37" r="1.8" fill="#1d1410"/><circle cx="38" cy="37" r="1.8" fill="#1d1410"/><path d="M27 44c3 2 7 2 10 0" stroke="#1d1410" stroke-width="2" fill="none" stroke-linecap="round"/>`,
 pip:`<circle cx="32" cy="32" r="30" fill="#173039"/><circle cx="19" cy="20" r="7" fill="#6b4c37"/><circle cx="45" cy="20" r="7" fill="#6b4c37"/><circle cx="32" cy="35" r="16" fill="#7a5a42"/><ellipse cx="32" cy="42" rx="8" ry="6" fill="#c9a585"/><circle cx="32" cy="39" r="2.4" fill="#241914"/><circle cx="25" cy="31" r="3.6" fill="#ffb35c"/><circle cx="39" cy="31" r="3.6" fill="#ffb35c"/><circle cx="32" cy="34" r="22" fill="none" stroke="#d4e4ff" stroke-width="1.5" opacity=".55"/>`,
 folk:`<circle cx="32" cy="32" r="30" fill="#24303a"/><circle cx="32" cy="35" r="15" fill="#b98a68"/><path d="M17 32c0-11 7-16 15-16s15 5 15 16c-4-5-9-7-15-7s-11 2-15 7z" fill="#4a3a2e"/><circle cx="26" cy="37" r="1.8" fill="#1d1410"/><circle cx="38" cy="37" r="1.8" fill="#1d1410"/><path d="M27 44c3 2 7 2 10 0" stroke="#1d1410" stroke-width="2" fill="none" stroke-linecap="round"/>`,
 ursa:`<circle cx="32" cy="32" r="30" fill="#0c1326"/><circle cx="14" cy="14" r="1.4" fill="#fff"/><circle cx="51" cy="12" r="1" fill="#fff"/><circle cx="54" cy="44" r="1.2" fill="#fff"/><circle cx="20" cy="22" r="7" fill="#c8d6f0"/><circle cx="44" cy="22" r="7" fill="#c8d6f0"/><circle cx="32" cy="36" r="17" fill="#e4ecfa"/><path d="M24 33q3 3 6 0M34 33q3 3 6 0" stroke="#5b6c8c" stroke-width="2" fill="none" stroke-linecap="round"/><ellipse cx="32" cy="43" rx="7" ry="5" fill="#cfdaf0"/><circle cx="32" cy="41" r="2" fill="#5b6c8c"/>`,
 hush:`<circle cx="32" cy="32" r="30" fill="#101424"/><polygon points="32,8 48,26 40,54 24,54 16,26" fill="#a8d4ff" opacity=".28"/><polygon points="32,11 45,28 32,53 19,28" fill="#d8eeff" stroke="#e4d6ff" stroke-width="1.6"/><polygon points="32,11 32,53 45,28" fill="#98a8f0" opacity=".55"/><circle cx="32" cy="29" r="4" fill="#ffffff"/>`
};
export function portrait(who,size=56){
 const face=Object.hasOwn(FACE,who)?who:"isa";
 return `<svg class="keys-face" data-face="${face}" viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true" focusable="false">${FACE[face]}</svg>`;
}

// On a phone held upright the screen has no corner to spare while the ship flies: the top row, the next system's line,
// the crosshair and the mission line fill it. There a chapter waits until the run pauses or ends, and is said then.
const NARROW="(max-width:600px)";
// home: the name of the pilot's home world, if one is chosen, for the lines that name it. flags: what's so now, for the
// lines said only then (the Long Haul there to fly, a beacon lit). progress: what the home record keeps (seams opened,
// the freighter freed, outposts built), to catch up a story kept from before the convoy thread.
// heart: told whether the flight to URSA's heart is due whenever the story changes, so a run under way can follow it.
// ruins: the ruins reached on worlds (static/keys/home.js), for Captain Isa's lines on the "Worlds" page.
export function createStory({kept,keep,still=false,flying=()=>false,home=()=>null,flags=()=>({}),progress=()=>null,closed=null,heart=null,ruins=()=>[]}){
 const el=id=>document.getElementById(id),book=el("keys-logbook"),comms=el("keys-comms");
 if(!S||!book||!comms)return null;
 let story=S.read(kept("story","")),open=null,opener=null,hide=0,behind=[],asking=null;const said=[],held=[];
 const narrow=()=>!!globalThis.matchMedia?.(NARROW).matches;
 const dueNow=()=>story.unlocked.includes("argument")&&!S.CHOICES.some(c=>c.id===story.choice);
 const save=()=>{const kept=keep("story",S.write(story));heart?.(dueNow());return kept;};
 // A chapter's lines, naming the pilot and their home world.
 const told=id=>{let f={};try{f=flags()||{};}catch(_){f={};}return S.lines(id,{pilot:story.pilot,home:home(),flags:{...f,built:!!f.built||story.built>0},choice:story.choice});};
 // Another tab may have counted runs or read chapters since this one last looked, so every change starts from what's
 // kept on the device now, and an older tab never writes back an old story. Where nothing can be kept (the browser's
 // storage is blocked), the story this page holds goes on building through the visit.
 const latest=()=>{const text=kept("story",null);if(text)story=S.read(text);catchUp();};
 // The home record's progress counted in, once: what it unlocks is new in the logbook, not said over a run.
 function catchUp(){let p=null;try{p=progress();}catch(_){p=null;}const was=story;story=S.reconcile(story,p);if(story!==was)save();}

 // A chapter unlocked: who tells it says its first line in the corner for a few seconds, and the logbook marks it new.
 function say(id){
  const line=told(id)[0];if(!line)return;
  if(narrow()&&flying()){if(!held.includes(id))held.push(id);badge();return;}
  said.push(id);
  comms.querySelector(".keys-comms-face").innerHTML=portrait(line.who,44);
  comms.querySelector(".keys-comms-name").textContent=line.name+" · "+S.chapter(id).title;
  comms.querySelector(".keys-comms-text").textContent=line.text;
  comms.hidden=false;clearTimeout(hide);hide=setTimeout(()=>{comms.hidden=true;},still?12000:8000);
  badge();
 }
 function badge(){
  const n=S.unread(story).length;
  for(const b of document.querySelectorAll("[data-open-logbook]")){const tag=b.querySelector(".keys-new");if(tag){tag.hidden=!n;tag.textContent=n?n+" new":"";}}
 }
 // What a run did, counted: the chapters it unlocks are said, one after another.
 // Most frames have nothing the story counts, so those cost nothing.
 const COUNTED=new Set(["note","shoaldone","battled","started","defended","done","haul","freed","built"]);
 // With later set, what they say is left for announce: a battle's result is counted while the battle still covers the game.
 const announce=ids=>ids.forEach((id,i)=>setTimeout(()=>say(id),i*(still?0:2500)));
 function hear(events,later=false){
  if(!Array.isArray(events)||!events.some(e=>e&&COUNTED.has(e.kind)))return [];
  latest();const out=S.advance(story,events);
  story=out.story;save();if(!later)announce(out.unlocked);badge();return out.unlocked;
 }
 // The run paused or ended: what waited is said now, one after another.
 function settle(){
  if(!held.length||flying())return;
  held.splice(0).forEach((id,i)=>setTimeout(()=>say(id),i*(still?0:2500)));
 }
 // The run flies again: on a phone held upright a chapter still showing goes away, as there it would cover the
 // controls. It's still new in the logbook.
 function resume(){if(narrow()&&!comms.hidden){comms.hidden=true;clearTimeout(hide);}}
 // The logbook: the cast, and each chapter unlocked, newest last, to read in full.
 function render(){
  const list=el("keys-logbook-chapters");list.replaceChildren();
  // The chapters under their acts, each act with how far through it the pilot is.
  const acts=S.acts(story),first=new Map(acts.map(a=>[a.chapters[0],a]));
  for(const c of S.CHAPTERS){
   const act=first.get(c.id);
   if(act){const h=document.createElement("li"),n=document.createElement("small");h.className="keys-act";h.textContent=act.title+" ";
    n.textContent=act.done?"complete":act.unlocked+" of "+act.total;h.append(n);list.append(h);}
   const li=document.createElement("li"),b=document.createElement("button"),got=story.unlocked.includes(c.id);
   b.type="button";b.className="quiet keys-chapter";b.disabled=!got;
   b.textContent=got?c.title:"Still to come";if(got&&!story.read.includes(c.id)){const n=document.createElement("small");n.textContent="New";b.append(" ",n);}
   b.setAttribute("aria-pressed",String(open===c.id));if(got)b.addEventListener("click",()=>{show(c.id);});
   li.append(b);list.append(li);
  }
  const page=el("keys-logbook-page");page.replaceChildren();
  if(open){
   const h=document.createElement("h3");h.textContent=S.chapter(open).title;h.tabIndex=-1;page.append(h);
   for(const line of told(open)){
    const p=document.createElement("p");p.className="keys-line";p.innerHTML=portrait(line.who,40);
    const say=document.createElement("span"),who=document.createElement("strong");who.textContent=line.name;say.append(who,document.createElement("br"),document.createTextNode(line.text));
    p.append(say);page.append(p);
   }
   if(open==="argument"&&!story.choice)page.append(choosing(render,"keys-logbook-page",out=>{if(out.unlocked.includes("beyond"))show("beyond");else render();}));
  }else{
   const p=document.createElement("p");p.className="keys-small";p.textContent=story.unlocked.length?"Choose a chapter to read it.":"The story starts with your first run.";page.append(p);
  }
  // Worlds: Captain Isa's line about each world whose ruin the pilot reached, the first reached first.
  const worlds=el("keys-logbook-worlds");
  if(worlds){worlds.replaceChildren();let list=[];try{list=ruins()||[];}catch(_){list=[];}
   if(!list.length){const p=document.createElement("p");p.className="keys-small";p.textContent="Out past a world's city, the Starherd's first pilots left a marker. Reach one and Captain Isa will tell you about that world here.";worlds.append(p);}
   for(const x of list){const line=S.ruinLine(x.world,x.name),p=document.createElement("p");p.className="keys-line";p.innerHTML=portrait("isa",40);
    const say=document.createElement("span"),who=document.createElement("strong");who.textContent=line.name;say.append(who,document.createElement("br"),document.createTextNode(line.text));
    p.append(say);worlds.append(p);}}
  // Aboard: what the crew and the people brought home have said on the hangar deck, in the order it was said.
  const aboard=el("keys-logbook-aboard"),Crew=globalThis.SebKeysCrew;
  if(aboard&&Crew){aboard.replaceChildren();const lines=story.talked.map(k=>Crew.said(k,story.pilot)).filter(Boolean);
   if(!lines.length){const p=document.createElement("p");p.className="keys-small";p.textContent="Walk the hangar deck and talk to whoever's aboard. What they say is kept here.";aboard.append(p);}
   for(const line of lines){const p=document.createElement("p");p.className="keys-line";p.innerHTML=portrait(line.folk?"folk":line.who,40);
    const say=document.createElement("span");say.textContent=line.text;p.append(say);aboard.append(p);}}
  const jobs=el("keys-logbook-jobs");
  if(jobs){jobs.replaceChildren();const known=S.JOBS.map(j=>S.job(story,j.id)).filter(j=>["active","ready","done"].includes(j.state));
   if(!known.length){const p=document.createElement("p");p.className="keys-small";p.textContent="Ask someone aboard if they need a hand. Favours count only missions finished after you accept.";jobs.append(p);}
   for(const j of known){const row=document.createElement("li"),text=document.createElement("span"),owner=Crew?.byId(j.owner)?.name||j.owner;
    text.textContent=j.title+" · "+owner+" · "+(j.state==="done"?"Complete":j.state==="ready"?"Ready to report":j.progress+" / "+j.goal)+". "+j.task;row.append(text);
    if(j.state!=="done"){const b=document.createElement("button");b.type="button";b.className="quiet";b.dataset.trackJob=j.id;b.textContent=story.tracked===j.id?"Tracked":"Track";
     b.setAttribute("aria-pressed",String(story.tracked===j.id));b.addEventListener("click",()=>{const result=changeJob(S.trackJob,j.id);render();const status=el("keys-logbook-job-status");if(status)status.textContent=result.saved?"Tracked.":"This browser couldn't save the change.";
      jobs.querySelector('[data-track-job="'+j.id+'"]')?.focus();});row.append(b);}jobs.append(row);}}
  const cast=el("keys-logbook-cast");cast.replaceChildren();
  for(const [who,c] of Object.entries(S.CAST)){
   const met=who==="ursa"?story.unlocked.includes("dream"):who==="wren"?story.unlocked.includes("survivor"):who==="pip"?story.unlocked.includes("ground"):who==="marlow"?story.unlocked.includes("parts"):who==="hush"?story.unlocked.includes("quiet"):story.unlocked.length>0;
   const li=document.createElement("li");li.innerHTML=portrait(met?who:"isa",40);if(!met)li.querySelector("svg").style.filter="grayscale(1) brightness(.4)";
   const t=document.createElement("span"),n=document.createElement("strong");n.textContent=met?c.name:"Not met yet";t.append(n,document.createElement("br"),document.createTextNode(met?c.role+". "+c.about:""));
   li.append(t);cast.append(li);
  }
  // The pilot's name, as kept.
  const field=el("keys-pilot-name");if(field&&document.activeElement!==field)field.value=story.pilot;
  badge();
 }
 // The ending's choice, under the argument until it's made: three buttons, then a second tap to be sure, as it's made
 // once. Made, it unlocks the last chapter, which opens.
 // redraw: draws the place it's in again; root: that place's id, for the focus; chosen: what follows the choice.
 function choosing(redraw,root,chosen){
  const box=document.createElement("div");box.className="keys-ending";box.setAttribute("role","group");box.setAttribute("aria-label","What to do with URSA");
  const pick=S.CHOICES.find(c=>c.id===asking);
  if(pick){
   const q=document.createElement("p");q.className="keys-small";q.textContent=pick.label+"? "+pick.says+" It's how the story ends, and it's made once.";
   const yes=document.createElement("button"),no=document.createElement("button");yes.type=no.type="button";
   yes.className="keys-choice";yes.dataset.ending="yes";yes.textContent="Yes, "+pick.label.replace(/^\w/,c=>c.toLowerCase());
   no.className="keys-choice quiet";no.dataset.ending="no";no.textContent="Not yet";
   yes.addEventListener("click",()=>{latest();const out=S.choose(story,pick.id);asking=null;story=out.story;save();chosen(out);});
   no.addEventListener("click",()=>{asking=null;redraw();el(root).querySelector("[data-ending]")?.focus?.();});
   const row=document.createElement("div");row.className="keys-choices";row.append(yes,no);box.append(q,row);
   return box;
  }
  const row=document.createElement("div");row.className="keys-choices";
  for(const c of S.CHOICES){
   const b=document.createElement("button");b.type="button";b.className="keys-choice quiet";b.dataset.ending=c.id;
   const label=document.createElement("span");label.textContent=c.label;const small=document.createElement("small");small.textContent=c.says;b.append(label,small);
   b.addEventListener("click",()=>{asking=c.id;redraw();el(root).querySelector('[data-ending="yes"]')?.focus?.();});
   row.append(b);
  }
  box.append(row);return box;
 }
 // URSA's heart, on the flight beyond the core: the run waits while URSA and Isa speak and the pilot chooses there, as
 // they would under the argument in the logbook. Chosen, the last chapter is said; or the pilot turns back for now.
 const heartBox=el("keys-heart");let atHeart=null,heartBehind=[];
 const heartDue=()=>{latest();return dueNow();};
 function drawHeart(){
  const body=el("keys-heart-body");body.replaceChildren();
  for(const line of S.heartLines({pilot:story.pilot})){
   const p=document.createElement("p");p.className="keys-line";p.innerHTML=portrait(line.who,40);
   const t=document.createElement("span"),who=document.createElement("strong");who.textContent=line.name;t.append(who,document.createElement("br"),document.createTextNode(line.text));
   p.append(t);body.append(p);
  }
  body.append(choosing(drawHeart,"keys-heart-body",out=>{const then=atHeart;closeHeart();out.unlocked.forEach((id,i)=>setTimeout(()=>say(id),i*(still?0:2500)));badge();then?.chosen();}));
 }
 function openHeart(then){
  if(!heartBox)return then.chosen();
  latest();if(!heartDue())return then.chosen();
  atHeart=then;asking=null;heartBehind=[...heartBox.parentElement.children].filter(n=>n!==heartBox&&!n.inert);for(const n of heartBehind)n.inert=true;
  heartBox.hidden=false;drawHeart();el("keys-heart-back").focus({preventScroll:true});
 }
 function closeHeart(){for(const n of heartBehind)n.inert=false;heartBehind=[];if(heartBox)heartBox.hidden=true;atHeart=null;asking=null;}
 function turnBack(){const then=atHeart;closeHeart();then?.left();}
 el("keys-heart-back")?.addEventListener("click",turnBack);
 heartBox?.addEventListener("keydown",e=>{if(e.key==="Escape"){e.preventDefault();turnBack();}});
 // The pilot's name, saved from the logbook: kept on this device, and said in the lines from then on.
 const form=el("keys-pilot");
 form?.addEventListener("submit",e=>{e.preventDefault();latest();story=S.name(story,el("keys-pilot-name").value);save();
  el("keys-pilot-name").value=story.pilot;el("keys-pilot-said").textContent=story.pilot?"Saved. You're "+story.pilot+".":"Saved. You're Pilot for now.";render();});
 function show(id){open=id;asking=null;latest();story=S.markRead(story,id);save();render();el("keys-logbook-page").querySelector("h3")?.focus?.();}
 function openBook(){opener=document.activeElement;latest();open=S.unread(story)[0]||open||story.unlocked[story.unlocked.length-1]||null;if(open){story=S.markRead(story,open);save();}
  // While it's open, nothing behind it can be used.
  behind=[...book.parentElement.children].filter(n=>n!==book&&!n.inert);for(const n of behind)n.inert=true;
  book.hidden=false;render();el("keys-logbook-close").focus({preventScroll:true});}
 function close(){for(const n of behind)n.inert=false;behind=[];book.hidden=true;if(opener&&opener.isConnected)opener.focus({preventScroll:true});closed?.();}
 for(const b of document.querySelectorAll("[data-open-logbook]"))b.addEventListener("click",openBook);
 el("keys-logbook-close").addEventListener("click",close);
 book.addEventListener("keydown",e=>{if(e.key==="Escape"){e.preventDefault();close();}});
 comms.addEventListener("click",()=>{comms.hidden=true;});
 // A change in another tab shows here at once: the badge, and the logbook if it's open.
 addEventListener("storage",e=>{
  if(e.key!==null&&!e.key.endsWith("story"))return;
  latest();heart?.(dueNow());if(book.hidden){badge();return;}
  // Rebuilt, the logbook keeps the focus it had: on the chapter being read, or on Done.
  const had=book.contains(document.activeElement);render();
  if(had)(el("keys-logbook-page").querySelector("h3")||el("keys-logbook-close")).focus({preventScroll:true});
 });
 catchUp();badge();
 // The crew aboard (static/keys/crew.js): what they've said, and a line said, kept on the device.
 const talked=()=>{latest();return [...story.talked];};
 const talk=key=>{latest();const next=S.talked(story,key);if(next!==story){story=next;save();}};
 // A player's deliberate job choice is committed only if the existing story key can be saved.
 // Starting from latest() prevents an older tab replacing another tab's new progress.
 function changeJob(op,id,owner){
  latest();const next=op(story,id,owner);if(next===story)return {saved:false,changed:false};
  if(!keep("story",S.write(next)))return {saved:false,changed:false};
  story=next;badge();return {saved:true,changed:true};
 }
 const jobs=()=>{latest();return S.JOBS.map(j=>S.job(story,j.id));};
 return {jobs,acceptJob:(id,owner)=>changeJob(S.acceptJob,id,owner),turnInJob:(id,owner)=>changeJob(S.turnInJob,id,owner),trackJob:id=>changeJob(S.trackJob,id),
  talked,talk,unlocked:()=>{latest();return [...story.unlocked];},catchUp:()=>{latest();badge();},hear,announce,settle,resume,open:openBook,close,isOpen:()=>!book.hidden,heartDue,openHeart,heartOpen:()=>!!heartBox&&!heartBox.hidden,
  view:()=>({said:[...said],held:[...held],open:!book.hidden,reading:open,unlocked:[...story.unlocked],read:[...story.read],unread:S.unread(story),comms:comms.hidden?null:comms.querySelector(".keys-comms-text").textContent,counts:{...story},pilot:story.pilot,choice:story.choice})};
}
