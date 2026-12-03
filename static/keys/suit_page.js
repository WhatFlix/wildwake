// No Man's Keys (docs/NO_MANS_KEYS.md, "Your pilot's suit"): the suit chosen in the logbook, beside the pilot's name.
// Its colour, the visor's glow, the helmet and the pack, each a row of buttons, with a drawing of the pilot from behind,
// as they're seen on foot. Every choice is free, kept on this device under "suit", and worn at once
// (static/keys/suit.js has the choices; static/keys/pilot.js draws the figure).
const S=globalThis.SebKeysSuit;
const LEGEND={suit:"Suit",visor:"Visor",helmet:"Helmet",pack:"Pack"};

// The pilot from behind, drawn here so nothing is fetched: the suit, its trim, the helmet and the pack, and the visor's
// glow along the helmet's edge.
export function suitPicture(look,size=96){
 const l=look,horns=l.helmet==="horns"?`<path d="M36 17l-7-9 3 11zM60 17l7-9-3 11z" fill="${l.trim}"/>`:"",
  crest=l.helmet==="crest"?`<rect x="46" y="5" width="4" height="14" rx="2" fill="${l.trim}"/>`:"",
  pack=l.pack==="tanks"?`<rect x="36" y="38" width="10" height="30" rx="5" fill="${l.trim}"/><rect x="50" y="38" width="10" height="30" rx="5" fill="${l.trim}"/><circle cx="41" cy="41" r="2" fill="${l.glow}"/><circle cx="55" cy="41" r="2" fill="${l.glow}"/>`
   :`<rect x="35" y="38" width="26" height="30" rx="4" fill="${l.trim}"/><circle cx="42" cy="46" r="2.4" fill="${l.glow}"/><circle cx="54" cy="46" r="2.4" fill="${l.glow}"/>`
    +(l.pack==="fins"?`<path d="M35 44l-8 14 8-3zM61 44l8 14-8-3z" fill="${l.trim}"/>`:"");
 return `<svg class="keys-suit-picture" viewBox="0 0 96 120" width="${size}" height="${size*1.25}" aria-hidden="true" focusable="false">`+
  `<rect x="38" y="76" width="9" height="38" rx="4.5" fill="${l.suit}"/><rect x="49" y="76" width="9" height="38" rx="4.5" fill="${l.suit}"/>`+
  `<rect x="22" y="36" width="9" height="36" rx="4.5" fill="${l.suit}"/><rect x="65" y="36" width="9" height="36" rx="4.5" fill="${l.suit}"/>`+
  `<rect x="30" y="32" width="36" height="48" rx="16" fill="${l.suit}"/><rect x="30" y="72" width="36" height="5" rx="2" fill="${l.trim}"/>`+
  pack+horns+crest+`<circle cx="48" cy="22" r="13" fill="${l.suit}"/><path d="M35.5 25a13 13 0 0 0 25 0" stroke="${l.glow}" stroke-width="2" fill="none"/></svg>`;
}

export function createSuit({kept,keep,changed=()=>{}}){
 const el=id=>document.getElementById(id),box=el("keys-suit");
 if(!box||!S)return null;
 // What the device kept when this page last read or wrote it: a choice starts from the device's record only when that
 // has changed since (another tab chose), so choices worn but not kept in this visit aren't lost (Codex on #447).
 let seen=kept("suit",null),suit=S.read(seen||"");
 const say=text=>{el("keys-suit-said").textContent=text;};
 function render(){
  el("keys-suit-picture").innerHTML=suitPicture(S.look(suit));
  el("keys-suit-picture").setAttribute("aria-label","Your pilot from behind: "+S.describe(suit)+".");
  const parts=el("keys-suit-parts");parts.replaceChildren();
  for(const [part,list] of Object.entries(S.PARTS)){
   const set=document.createElement("fieldset");set.className="keys-suit-part";
   const legend=document.createElement("legend");legend.textContent=LEGEND[part];set.append(legend);
   const row=document.createElement("div");row.className="keys-choices";
   for(const o of list){
    const b=document.createElement("button");b.type="button";b.className="keys-choice quiet";b.dataset.part=part;b.dataset.choice=o.id;
    b.setAttribute("aria-pressed",String(suit[part]===o.id));
    const colour=o.suit||o.glow;
    if(colour){const sw=document.createElement("span");sw.className="keys-carrier-swatch";sw.setAttribute("aria-hidden","true");
     for(const c of o.suit?[o.suit,o.trim]:[o.glow]){const i=document.createElement("i");i.style.background=c;sw.append(i);}b.append(sw);}
    const label=document.createElement("span");label.textContent=o.name;b.append(label);
    if(o.says)b.title=o.says;
    b.addEventListener("click",()=>pick(part,o.id));
    row.append(b);
   }
   set.append(row);parts.append(set);
  }
 }
 // A choice: worn at once, and kept on the device. One the device won't keep is still worn for this visit, and says so.
 function pick(part,id){
  const latest=kept("suit",null);if(latest&&latest!==seen){suit=S.read(latest);seen=latest;}
  suit=S.choose(suit,part,id);const text=S.write(suit),saved=keep("suit",text);if(saved)seen=text;changed(S.look(suit));render();
  say(saved?S.describe(suit)+".":S.describe(suit)+", for this visit: this device won't keep it.");
  box.querySelector(`[data-part="${part}"][data-choice="${id}"]`)?.focus({preventScroll:true});
 }
 // Another tab's choice is worn here at once.
 addEventListener("storage",e=>{if(e.key===null||e.key.endsWith("suit")){seen=kept("suit",null);suit=S.read(seen||"");changed(S.look(suit));render();}});
 render();changed(S.look(suit));
 return {view:()=>({...suit,look:S.look(suit)}),render};
}
