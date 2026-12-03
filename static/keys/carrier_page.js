// No Man's Keys (docs/NO_MANS_KEYS.md, "Your carrier"): the carrier's sheet, opened from its console on the hangar deck.
// Name it, paint it and build rooms off its deck, paying with what the hangar has banked (static/keys/carrier.js has the
// rules). The carrier is kept on this device under "carrier", and the bank under "hangar", as the hangar keeps it.
//
// Every change starts from what's kept on the device now, so another tab's banking or unlocking is never written over,
// and a change the device won't keep says so and is left undone.
const C=globalThis.SebKeysCarrier,H=globalThis.SebKeysHangar;
const count=(n,one,many)=>n+" "+(n===1?one:many);
const cost=c=>[c.parts?count(c.parts,"part","parts"):null,c.paint?count(c.paint,"paint pot","paint pots"):null].filter(Boolean).join(" and ")||"nothing";

export function createCarrier({kept,keep,pause=()=>{},closed=null,changed=()=>{}}){
 const el=id=>document.getElementById(id),box=el("keys-carrier");
 if(!box||!C||!H)return null;
 let carrier=C.read(kept("carrier","")),opener=null,behind=[];
 const latest=()=>{const text=kept("carrier",null);if(text)carrier=C.read(text);};
 const say=text=>{el("keys-carrier-say").textContent=text||"";};
 // A change that spends from the bank: both kept, or neither changed. The bank is the hangar's own, read afresh.
 function spend(make){
  latest();const hangar=H.read(kept("hangar",""));const r=make(carrier,{parts:hangar.parts,paint:hangar.paint});
  if(r.error)return r;
  const nextHangar={...hangar,parts:r.bank.parts,paint:r.bank.paint};
  if(!keep("hangar",H.write(nextHangar)))return {...r,error:"unkept"};
  if(!keep("carrier",C.write(r.carrier))){keep("hangar",H.write(hangar));return {...r,error:"unkept"};}
  carrier=r.carrier;changed(carrier);return r;
 }
 const why=r=>r.error==="short"?"You need "+cost(r.needs)+" more in the hangar.":r.error==="unkept"?"This device won't keep it, so nothing was spent.":"";
 function render(){
  const hangar=H.read(kept("hangar",""));
  el("keys-carrier-title").textContent=C.title(carrier);
  el("keys-carrier-bank").textContent="In the hangar: "+count(hangar.parts,"part","parts")+" · "+count(hangar.paint,"paint pot","paint pots");
  const name=el("keys-carrier-name");if(document.activeElement!==name)name.value=carrier.name;
  const paints=el("keys-carrier-paints");paints.replaceChildren();
  for(const p of C.PAINTS){
   const b=document.createElement("button");b.type="button";b.className="keys-choice quiet";b.setAttribute("aria-pressed",String(carrier.paint===p.id));
   const owned=carrier.paints.includes(p.id),swatch=document.createElement("span");swatch.className="keys-carrier-swatch";swatch.setAttribute("aria-hidden","true");
   for(const c of [p.hull,p.lamp]){const i=document.createElement("i");i.style.background=c;swatch.append(i);}
   const label=document.createElement("span");label.textContent=p.name;b.append(swatch,label);
   if(!owned){const s=document.createElement("small");s.textContent=cost({paint:p.paint});b.append(s);b.classList.add("is-locked");}
   b.addEventListener("click",()=>{const r=spend((c,bank)=>C.repaint(c,bank,p.id));
    say(r.error?why(r):owned?p.name+" it is.":"Painted "+p.name+", for "+cost({paint:p.paint})+".");render();});
   paints.append(b);
  }
  const rooms=el("keys-carrier-rooms");rooms.replaceChildren();
  for(const room of C.ROOMS){
   const built=carrier.rooms.includes(room.id),b=document.createElement("button");b.type="button";b.className="keys-choice quiet";
   b.setAttribute("aria-pressed",String(built));b.disabled=built;
   const label=document.createElement("span");label.textContent=room.name;const s=document.createElement("small");s.textContent=built?"Built":"Build for "+cost(room);
   b.append(label,s);if(!built)b.classList.add("is-locked");
   b.addEventListener("click",()=>{const r=spend((c,bank)=>C.build(c,bank,room.id));say(r.error?why(r):room.name+" built, off the hangar deck.");render();});
   rooms.append(b);
  }
 }
 el("keys-carrier-naming").addEventListener("submit",e=>{
  e.preventDefault();latest();const next=C.rename(carrier,el("keys-carrier-name").value);
  if(!keep("carrier",C.write(next))){say("This device won't keep it.");return;}
  carrier=next;changed(carrier);el("keys-carrier-name").value=carrier.name;say(carrier.name?"Named the "+carrier.name+".":"It's your carrier again, unnamed.");render();
 });
 function open(){
  opener=document.activeElement;pause();latest();say("");
  behind=[...box.parentElement.children].filter(n=>n!==box&&!n.inert);for(const n of behind)n.inert=true;
  box.hidden=false;render();el("keys-carrier-close").focus({preventScroll:true});
 }
 function close(){for(const n of behind)n.inert=false;behind=[];box.hidden=true;say("");if(opener&&opener.isConnected)opener.focus({preventScroll:true});closed?.();}
 el("keys-carrier-close").addEventListener("click",close);
 box.addEventListener("keydown",e=>{if(e.key==="Escape"){e.preventDefault();close();}});
 // Another tab's change shows here at once while the sheet is open.
 addEventListener("storage",e=>{if(e.key===null||e.key.endsWith("carrier")||e.key.endsWith("hangar")){latest();changed(carrier);if(!box.hidden)render();}});
 return {open,close,isOpen:()=>!box.hidden,view:()=>{latest();return C.tidy(carrier);}};
}
