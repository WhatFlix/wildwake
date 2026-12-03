(function(root){
"use strict";
// Times in plain words. A saved moment is said the way a person would say it: "today at 12:52 AM", "yesterday at
// 4:12 PM", "Oct 12 at 4:12 PM", and "Oct 12, 2025" for an earlier year. How long ago ("just now", "12 min ago", "3 h
// ago", "2 days ago") is for places that keep it current. Hours, minutes and month names follow the browser's language;
// the exact time, to the second, is there for a tooltip.
const MINUTE=60000;
function time(value){
 if(value instanceof Date)return value.getTime();
 if(typeof value==="number")return Number.isFinite(value)?value:NaN;
 if(typeof value==="string"&&value.trim())return Date.parse(value);
 return NaN;
}
const valid=value=>Number.isFinite(time(value));
const sameDay=(a,b)=>new Date(a).toDateString()===new Date(b).toDateString();
function shift(ms,days){const date=new Date(ms);date.setDate(date.getDate()+days);return date.getTime();}
// Hours and minutes as the language writes them: "12:52 AM" in American English, "00:52" in British.
const clock=(ms,locale)=>new Intl.DateTimeFormat(locale,{timeStyle:"short"}).format(ms);
const capital=text=>text.charAt(0).toUpperCase()+text.slice(1);
function words(ms,now,locale){
 if(sameDay(ms,now))return "today at "+clock(ms,locale);
 if(sameDay(ms,shift(now,-1)))return "yesterday at "+clock(ms,locale);
 if(sameDay(ms,shift(now,1)))return "tomorrow at "+clock(ms,locale);
 if(new Date(ms).getFullYear()===new Date(now).getFullYear())
  return new Intl.DateTimeFormat(locale,{month:"short",day:"numeric"}).format(ms)+" at "+clock(ms,locale);
 return new Intl.DateTimeFormat(locale,{month:"short",day:"numeric",year:"numeric"}).format(ms);
}
// What is said stays true. "today at 4:12 PM" is only true until midnight, "Oct 12 at 4:12 PM" (a date without its
// year) only until New Year, and "Jan 5, 2027" needs its year only until 2027 comes; a page can stay open past any of
// them. So each phrase said here is remembered with the moment it names, unless that moment is in a past year, whose
// date is said the same way for good. Once the local day has turned (at midnight, when the page comes back into view on
// a later day, or before the next phrase is said) each place that SEB marked as its own says it again: its text, a
// tooltip (a title, a chart point's title) or a label read aloud. A phrase is remembered only while one of those places
// still holds it, so a status said again every few minutes doesn't leave its earlier times behind to be worked out
// every night.
// A script marks the element it writes a time into (SebWhen.mark(element), a data-when attribute); where the line also
// carries words SEB did not write, such as a headline, the time has a span of its own. Only marked elements are said
// again, so the same words from anywhere else (a person's note, a headline) stay exactly as they were. A script that
// keeps such text aside keeps it in an attribute of a marked element, as discreet mode keeps a tooltip's real text, and
// says it again from the "seb:day" event's detail.again.
const settled=(ms,now)=>new Date(ms).getFullYear()<new Date(now).getFullYear();
// A phrase is found whole, never as part of a longer word or number ("2 Oct" in "12 Oct", "Jan 5, 2027" in "Jan 5,
// 20270"), in any script, where the browser can tell letters and digits apart in every script ("١٢ أكتوبر").
const UNICODE=(()=>{try{return new RegExp("\\p{Nd}","u").test("\u0664");}catch(_){return false;}})();
const ATTRIBUTES=["title","aria-label","aria-description","alt"];
let day=new Date().toDateString(),said=new Map(),timer=0;
// Wake just after the coming midnight while there is something to say again. A timer that runs late (a sleeping device)
// still finds the day turned, and one that runs early finds it unchanged and waits again.
function arm(){
 if(timer||!said.size||typeof root.setTimeout!=="function")return;
 const now=new Date(),midnight=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1);
 timer=root.setTimeout(()=>{timer=0;turn();arm();},midnight-now+500);
}
// Moments can read alike now and apart later: two times on one date of a later year ("Jan 5, 2027"), or one time said
// within a line and at the start of one ("Oct 20 at 9:00 AM", which turns into "tomorrow" and "Tomorrow"). So a phrase
// keeps every moment it was said for, each with its language and case.
function keep(into,text,key,moment){const moments=into.get(text)||new Map();moments.set(key,moment);into.set(text,moments);}
function remember(text,ms,locale,upper){
 if(settled(ms,Date.now())||!root.document)return;
 keep(said,text,[ms,locale,upper].join("|"),{ms,locale,upper});arm();
}
// Each text is said again once, even inside nested marked elements, so a fresh "yesterday" is never moved on twice.
function restate(again){
 const doc=root.document;if(!doc||typeof doc.querySelectorAll!=="function")return;
 const marked=[...doc.querySelectorAll("[data-when]")],texts=new Set();
 for(const element of marked){const walker=doc.createTreeWalker(element,4);while(walker.nextNode())texts.add(walker.currentNode);}
 for(const node of texts){
  if(node.parentNode?.closest?.("script,style,textarea,noscript"))continue;
  const text=node.nodeValue,next=again(text);if(next!==text)node.nodeValue=next;
 }
 for(const element of marked)
  for(const name of ATTRIBUTES){const text=element.getAttribute(name);if(!text)continue;const next=again(text);if(next!==text)element.setAttribute(name,next);}
}
// What SEB's marked places hold: their text, and every attribute on them and inside them, a tooltip's real text kept
// aside (as discreet mode keeps it) among them.
function onPage(){
 const doc=root.document;if(!doc||typeof doc.querySelectorAll!=="function")return "";
 const parts=[];
 for(const element of doc.querySelectorAll("[data-when]")){
  parts.push(element.textContent||"");
  for(const node of [element,...element.querySelectorAll("*")])for(const attribute of node.attributes||[])parts.push(attribute.value);
 }
 return parts.join("\n");
}
function turn(){
 const today=new Date().toDateString();if(today===day)return;day=today;
 if(!said.size)return;
 const now=Date.now(),shown=onPage(),changed=new Map(),kept=new Map();
 for(const [text,moments] of said){
  if(!shown.includes(text))continue;
  const read=new Set([...moments.values()].map(({ms,locale,upper})=>upper?capital(words(ms,now,locale)):words(ms,now,locale)));
  // The page can't tell apart the places of moments that now read apart, so their phrase stays as it was. It is still
  // true of each: a date two times share names its year, and one time said two ways reads alike again, with its year,
  // once the year is over.
  const next=read.size===1?[...read][0]:text;
  if(next!==text)changed.set(text,next);
  for(const [key,moment] of moments)if(!settled(moment.ms,now))keep(kept,next,key,moment);
 }
 said=kept;
 if(!changed.size)return;
 // Every phrase is swapped in the same pass, so "today" becoming "yesterday" never meets "yesterday" becoming a date.
 const pattern=new RegExp("(^|[^"+(UNICODE?"\\p{L}\\p{N}":"\\w")+"])("+[...changed.keys()].sort((a,b)=>b.length-a.length).map(text=>text.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("|")+")(?!"+(UNICODE?"[\\p{L}\\p{N}]":"\\w")+")",UNICODE?"gu":"g");
 const again=text=>typeof text==="string"?text.replace(pattern,(found,lead,phrase)=>lead+changed.get(phrase)):text;
 restate(again);
 if(typeof root.CustomEvent==="function")root.dispatchEvent?.(new root.CustomEvent("seb:day",{detail:{again}}));
}
// When something happened (or will): "" for a missing or unreadable time, so the caller says what it doesn't know. A
// phrase seen from a moment of the caller's choosing (options.now) is only returned, never kept true.
function say(value,{now,locale}={},upper){
 const ms=time(value);if(!Number.isFinite(ms))return "";
 if(now!=null)return upper?capital(words(ms,now,locale)):words(ms,now,locale);
 turn();
 const text=upper?capital(words(ms,Date.now(),locale)):words(ms,Date.now(),locale);
 remember(text,ms,locale,upper);
 return text;
}
const at=(value,options)=>say(value,options,false);
// The same, starting a line of its own: "Today at 12:52 AM".
const label=(value,options)=>say(value,options,true);
// How long ago, in whole steps. A time a little ahead of this device's clock counts as just now.
function ago(value,now=Date.now()){
 const ms=time(value);if(!Number.isFinite(ms))return "";
 const minutes=Math.floor(Math.max(0,now-ms)/MINUTE);
 if(minutes<1)return "just now";if(minutes<60)return minutes+" min ago";
 const hours=Math.floor(minutes/60);if(hours<24)return hours+" h ago";
 const days=Math.floor(hours/24);return days===1?"1 day ago":days+" days ago";
}
// The whole moment, for a tooltip: "Sunday, October 18, 2026 at 12:52:47 AM".
function exact(value,locale){const ms=time(value);return Number.isFinite(ms)?new Intl.DateTimeFormat(locale,{dateStyle:"full",timeStyle:"medium"}).format(ms):"";}
// Marks an element as SEB's own words with a time, to be said again when the day turns; returns the element.
function mark(element){if(element&&typeof element.setAttribute==="function")element.setAttribute("data-when","");return element;}
const api={at,label,ago,exact,valid,mark};
if(typeof module!=="undefined")module.exports=api;
root.SebWhen=api;
const doc=root.document;
if(doc&&typeof doc.addEventListener==="function"){
 doc.addEventListener("visibilitychange",()=>{if(doc.visibilityState!=="hidden")turn();});
 root.addEventListener("focus",turn);root.addEventListener("pageshow",turn);
}
})(typeof window!=="undefined"?window:globalThis);
