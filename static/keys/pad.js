(function(root){
"use strict";
// No Man's Keys (docs/NO_MANS_KEYS.md, "A controller"): a game controller, read the way the browser reports one with
// the standard layout, as a PS4 controller is over USB or Bluetooth. Pure: what a controller's sticks and buttons are
// doing, what was pressed since the last look, and what that asks of the ship, the pilot on foot or a card. The page
// (static/keys/page.js) looks at the controller each frame. Nothing is installed, and nothing is sent anywhere.
//
// The standard layout's buttons, by the names a PS4 controller gives them: × ○ □ △, L1 R1, L2 R2 (the triggers, which
// press part way), Share, Options, the sticks pressed in, the D-pad, the PS button and the touchpad.
const BUTTONS=["cross","circle","square","triangle","l1","r1","l2","r2","share","options","l3","r3","up","down","left","right","ps","touch"];
// A stick this little way out, or less, does nothing, so a resting thumb or a worn stick doesn't creep; past it, the push
// counts from nothing up to the rim. A trigger counts as held this far down. A stick pushed this far counts as a step on
// a card, as the D-pad does.
const DEAD=.15,TRIGGER=.25,STEP=.6;

const num=v=>typeof v==="number"&&Number.isFinite(v)?Math.max(-1,Math.min(1,v)):0;
// A stick's push, its rest taken out, with up as positive (the browser reports up as negative).
function stick(x,y){
 const ax=num(x),ay=0-num(y),d=Math.hypot(ax,ay);
 if(d<=DEAD)return {x:0,y:0};
 const k=Math.min(1,(d-DEAD)/(1-DEAD))/d;return {x:ax*k+0,y:ay*k+0};
}
// The controller to read: the first connected one with the standard layout, or else the first connected one.
function pick(list){
 const pads=Array.from(list||[]).filter(p=>p&&p.connected!==false&&p.buttons);
 return pads.find(p=>p.mapping==="standard")||pads[0]||null;
}
// What a controller is doing now: each stick, each trigger's travel, and each button held.
function read(pad){
 const axes=pad&&pad.axes||[],buttons=pad&&pad.buttons||[],held={};
 const value=i=>{const b=buttons[i];return b==null?0:typeof b==="number"?num(b):Math.max(num(b.value),b.pressed?1:0);};
 BUTTONS.forEach((name,i)=>{held[name]=value(i)>(name==="l2"||name==="r2"?TRIGGER:.5);});
 return {left:stick(axes[0],axes[1]),right:stick(axes[2],axes[3]),l2:Math.max(0,value(6)),r2:Math.max(0,value(7)),held};
}
// The buttons pressed since the last look, and a step on a card: the D-pad, or a stick pushed past STEP, each counted
// once as it's pressed or pushed.
function pressed(before,now){
 const was=before?before.held:{},out=BUTTONS.filter(n=>now.held[n]&&!was[n]);
 const dir=s=>Math.abs(s.x)>=STEP||Math.abs(s.y)>=STEP?(Math.abs(s.x)>Math.abs(s.y)?(s.x>0?"right":"left"):(s.y>0?"up":"down")):null;
 const then=before?dir(before.left):null,go=dir(now.left);
 if(go&&go!==then&&!out.includes(go))out.push(go);
 return out;
}
// The sticks can be swapped, a choice kept on the device (Seb, 7 November): then the right stick steers in space and
// walks on foot, and the left stick looks about on foot.
// In space: the left stick steers (up climbs) and the right looks about, R2 thrusts, L2 brakes, R1 boosts and × fires.
// The other stick looks about (Seb, 7 November): round the ship from outside, or the pilot's head in the cockpit.
function flight(s,{swap=false}={}){
 const steer=swap?s.right:s.left,look=swap?s.left:s.right;
 return {turn:steer.x,climb:steer.y,look,thrust:s.r2>TRIGGER,brake:s.l2>TRIGGER,boost:s.held.r1,fire:s.held.cross};
}
// Free look in flight: the look stick held fully over turns the view this far (radians) each way, and up or down; the
// view eases there at this rate, and back behind the ship when it's let go. With reduced motion it goes straight there.
const LOOK={yaw:2.6,pitch:.95,ease:9};
function look(v,stick,dt,{still=false}={}){
 const n=x=>typeof x==="number"&&Number.isFinite(x)?x:0,s=stick&&typeof stick==="object"?stick:{};
 const want={yaw:Math.max(-1,Math.min(1,n(s.x)))*LOOK.yaw,pitch:Math.max(-1,Math.min(1,n(s.y)))*LOOK.pitch};
 if(still)return want;
 const k=1-Math.exp(-LOOK.ease*Math.max(0,Math.min(.1,n(dt)))),from={yaw:n(v&&v.yaw),pitch:n(v&&v.pitch)};
 return {yaw:from.yaw+(want.yaw-from.yaw)*k,pitch:from.pitch+(want.pitch-from.pitch)*k};
}
// On foot: the left stick walks, the right stick looks about, × or R2 works the cutter and R1 fires the suit's jets.
function foot(s,{swap=false}={}){
 return {walk:swap?s.right:s.left,look:swap?s.left:s.right,fire:s.held.cross||s.r2>TRIGGER,jets:s.held.r1};
}
// The buttons, said in words for the page: what each does, in space, on foot and on a card.
const HELP={
 space:"Left stick steers and the right stick looks about, R2 thrusts, L2 brakes, R1 boosts and × fires. △ chooses the next system and ○ jumps. □ takes the mission picked on the board, and the D-pad picks it; docked with your carrier, □ climbs out and back aboard. L1 changes the view, the touchpad opens the map and Options pauses.",
 foot:"Left stick walks and the right stick looks about. × or R2 works the cutter on a cache or shoots the sidearm, R1 fires the suit's jets, △ swaps sidearms and □ calls out the rover, gets out of it and back in.",
 card:"On a card, the D-pad or the left stick moves between its buttons, × presses one and ○ goes back."
};

// What's said, for the sticks as they're set.
function help({swap=false}={}){
 if(!swap)return HELP;
 return {...HELP,space:HELP.space.replace(/^Left stick steers and the right stick looks about/,"Right stick steers and the left stick looks about"),foot:HELP.foot.replace(/^Left stick walks and the right stick looks about/,"Right stick walks and the left stick looks about")};
}

const api={BUTTONS,DEAD,TRIGGER,STEP,HELP,LOOK,look,pick,read,pressed,flight,foot,stick,help};
if(typeof module!=="undefined")module.exports=api;
root.SebKeysPad=api;
})(typeof window!=="undefined"?window:globalThis);
