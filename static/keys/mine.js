(function(root){
"use strict";
const City=typeof module!=="undefined"?require("./city.js"):root.SebKeysCity;
// Wildwake's first mine (docs/NO_MANS_KEYS.md, "Wildwake, milestone 1: the home sector", "The first mine"): an outpost's
// mine digs its world's own resource while the pilot is away, up to what it can store, and it's collected on landing.
// Pure: each world's resource and the digging; static/keys/home.js keeps each mine and what's been collected.
//
// Resources are worth nothing outside the game: they're never bought, sold or sent anywhere, and they stay on the device.
// A resource is named for its world's city (static/keys/city.js), never its coin's ticker (rule 16), and the market only
// changes how much a mine digs by the size of its coin's move, never its direction.

// Each city's resource, by its style.
const RESOURCES={
 vault:{id:"vault_bronze",name:"vault bronze"},
 lattice:{id:"lattice_glass",name:"lattice glass"},
 rail:{id:"rail_crystal",name:"rail crystal"},
 spires:{id:"spire_stone",name:"spire stone"},
};
// About 1 an hour, up to 24: returning matters, but there's no reason to grind, and nothing is lost by being away longer
// than a day. A severe or tempest world (a storm landing's) digs a little faster, but without a shield dome its bears raid
// the mine while the pilot is away, leaving at most half its store.
const HOUR=3600e3,RATE=1,STORE=24,STORM_RATE=1.5,STORM_LEVEL=3,RAIDED=STORE/2,MOST_HELD=9999;
// What an outpost's mine and its shield dome take from the run's hold, built at its level site once its pad stands: the
// mine first, then the dome that keeps a storm world's bears off it.
const COST={mine:8,dome:6},NEXT=["mine","dome","drill","bay"];
// A deeper drill, fitted to a mine from 12 of that world's own resource (docs/NO_MANS_KEYS.md, "What resources build"):
// it digs half as fast again and holds twice as much.
const DRILL={resource:12},DEEP=1.5,DEEP_STORE=48;
// A repair bay, built last from 10 of that world's own resource: each landing there repairs one of the ship's shields.
const BAY={resource:10};

const resourceOf=sys=>({...RESOURCES[City.styleOf(sys).style]});
const at=v=>{const t=typeof v==="string"?Date.parse(v):NaN;return Number.isFinite(t)?t:null;};
const fresh=(now=Date.now())=>({store:0,checked_at:new Date(now).toISOString()});
// A mine read back made safe: its store within what it holds, and the time it last dug, or none.
function tidy(m){
 const d=m&&typeof m==="object"?m:{},t=at(d.checked_at);
 const store=typeof d.store==="number"&&Number.isFinite(d.store)?Math.min(DEEP_STORE,Math.max(0,d.store)):0;
 return {store,checked_at:t===null?null:new Date(t).toISOString()};
}
// What it holds on this world: all of its store, or half without a dome on a severe or tempest one.
const holds=({level=null,dome=false,deep=false}={})=>(deep?DEEP_STORE:STORE)/(level!==null&&level>=STORM_LEVEL&&!dome?2:1);
const rate=({level=null,deep=false}={})=>(level!==null&&level>=STORM_LEVEL?STORM_RATE:RATE)*(deep?DEEP:1);
// Dug up to now, by the device's clock. The store isn't rounded, so what's dug depends on the time passed, never on
// how often the mine is looked at (Codex on #453). A clock set back takes nothing away and keeps the time it last dug,
// so digging goes on from there; one set forward gives no more than the store holds. A mine with no time it last dug
// starts now.
function dig(m,now=Date.now(),world={}){
 const d=tidy(m);if(!Number.isFinite(now))return d;
 const from=at(d.checked_at);
 if(from===null)return {store:d.store,checked_at:new Date(now).toISOString()};
 if(now<=from)return d;
 const cap=holds(world),dug=Math.min(cap,d.store+(now-from)/HOUR*rate(world));
 return {store:Math.max(Math.min(d.store,cap),dug),checked_at:new Date(now).toISOString()};
}
// Collected on landing: the whole units dug, the rest left digging. A store a hair under a whole unit, from adding up
// fractions of an hour, counts as that unit.
const EPSILON=1e-9;
function collect(m,now=Date.now(),world={}){
 const d=dig(m,now,world),got=Math.floor(d.store+EPSILON);
 return {mine:{...d,store:Math.max(0,d.store-got)},got};
}

const api={COST,NEXT,DRILL,BAY,DEEP,DEEP_STORE,RESOURCES,HOUR,RATE,STORE,STORM_RATE,STORM_LEVEL,RAIDED,MOST_HELD,resourceOf,fresh,tidy,holds,dig,collect};
if(typeof module!=="undefined")module.exports=api;
root.SebKeysMine=api;
})(typeof window!=="undefined"?window:globalThis);
