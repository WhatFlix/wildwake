// Ship components: one fitting slot, two with the carrier's workshop built, each component with a gain and a cost. Pure
// rules only; docs/SHIP_COMPONENTS.md.
// Load after rules.js in a browser. The caller checks which components are owned, then takes flight(fitted) once
// when launching. Changing a saved fitting later cannot change that frozen launch configuration.
(function(root){
"use strict";
const Rules=typeof module!=="undefined"?require("./rules.js"):root.SebKeysRules;
const BASE=Object.freeze({...Rules.FLY});
// One fitting place; with the carrier's workshop built, two (docs/NO_MANS_KEYS.md, "Building, at the fabricator").
const SLOTS=1,MOST_SLOTS=2;
const slotsOf=n=>n===MOST_SLOTS?MOST_SLOTS:SLOTS;
const PARTS=Object.freeze({
 heat_shield:Object.freeze({
  name:"Heat shield",gain:"Land on severe and tempest worlds",cost:"Turn 15% slower and climb 10% slower",
  multipliers:Object.freeze({turn:.85,climb:.9}),capabilities:Object.freeze(["storm_landing"])
 }),
 trim_vanes:Object.freeze({
  name:"Trim vanes",gain:"Turn 15% faster and climb 10% faster",cost:"Boost top speed is 10% lower",
  multipliers:Object.freeze({turn:1.15,climb:1.1,boostTop:.9}),capabilities:Object.freeze([])
 }),
 // Built at the workshop's fabricator. Each gain and cost is on the ship's own numbers, never the weapon's, so a score
 // is a score. Two gains aren't flight numbers (effects): a tractor beam's own reach for catching salvage pods (not the
 // ship's size, which is also what bears, bolts and rocks hit), and how long the ship is safe after a hit.
 tractor_beam:Object.freeze({
  name:"Tractor beam",gain:"Salvage pods are caught 4 units further off",cost:"Top speed is 5% lower",
  multipliers:Object.freeze({top:.95}),effects:Object.freeze({podReach:4}),capabilities:Object.freeze([])
 }),
 afterburner:Object.freeze({
  name:"Afterburner",gain:"Boost top speed is 15% higher",cost:"Turn 10% slower",
  multipliers:Object.freeze({boostTop:1.15,turn:.9}),capabilities:Object.freeze([])
 }),
 shield_capacitor:Object.freeze({
  name:"Shield capacitor",gain:"After a hit the ship is safe for 3 seconds, not 2",cost:"Climb 10% slower",
  multipliers:Object.freeze({climb:.9}),effects:Object.freeze({safe:3}),capabilities:Object.freeze([])
 }),
 air_brakes:Object.freeze({
  name:"Air brakes",gain:"Braking is 40% stronger",cost:"Thrust is 10% weaker",
  multipliers:Object.freeze({brake:1.4,thrust:.9}),capabilities:Object.freeze([])
 })
});
const known=id=>typeof id==="string"&&Object.prototype.hasOwnProperty.call(PARTS,id);

// Preserve the order of valid choices; only the first unique ids that fit the places there are (slots: 1, or 2 with the
// workshop) fit. Never coerce an edited value to a name. This is structural validation, not an unlock check: the caller
// intersects choices with its owned components first.
function fit(list,slots=SLOTS){
 const fitted=[],most=slotsOf(slots);
 if(!Array.isArray(list))return fitted;
 for(const id of list){
  if(!known(id)||fitted.includes(id))continue;
  fitted.push(id);if(fitted.length===most)break;
 }
 return fitted;
}

// A fresh immutable configuration, with the complete standard flight shape and no reference back to the selection.
function flight(list,slots=SLOTS){
 const fitted=fit(list,slots),fly={...BASE};
 for(const id of fitted)for(const key of Object.keys(BASE)){
  const multiplier=PARTS[id].multipliers[key];
  if(multiplier!==undefined)fly[key]*=multiplier;
 }
 return Object.freeze(fly);
}

function allows(list,capability,slots=SLOTS){
 return typeof capability==="string"&&fit(list,slots).some(id=>PARTS[id].capabilities.includes(capability));
}
// What the fitted components do besides flying: the tractor beam's reach for pods (added to the ship's own, 0 without),
// and the seconds the ship is safe after a hit (null for the ship's own). A fresh object.
function effects(list,slots=SLOTS){
 let podReach=0,safe=null;
 for(const id of fit(list,slots)){const e=PARTS[id].effects;if(!e)continue;if(e.podReach)podReach+=e.podReach;if(e.safe)safe=Math.max(safe||0,e.safe);}
 return {podReach,safe};
}

// Fresh text fields for the fitting view. Unknown ids have no description and must not appear as unlocked options.
function describe(id){
 if(!known(id))return null;
 const {name,gain,cost}=PARTS[id];return {name,gain,cost};
}

const api=Object.freeze({SLOTS,MOST_SLOTS,PARTS,fit,flight,allows,effects,describe});
if(typeof module!=="undefined")module.exports=api;
root.SebKeysParts=api;
})(typeof window!=="undefined"?window:globalThis);
