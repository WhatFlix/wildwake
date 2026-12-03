// A controller in No Man's Keys (static/keys/pad.js): read as the browser reports a PS4 controller with the standard
// layout. Its sticks rest without creeping, its triggers count part way down, a press counts once, and each part of the
// game asks the right buttons.
const test=require('node:test');const assert=require('node:assert/strict');
const Pad=require('./static/keys/pad.js');
// A made-up controller with the standard layout: its sticks and its buttons, by name.
function pad({axes=[0,0,0,0],down=[],r2=0,l2=0,mapping='standard',connected=true}={}){
 const buttons=Pad.BUTTONS.map(n=>({pressed:down.includes(n),value:down.includes(n)?1:0}));
 buttons[6]={pressed:l2>.5,value:l2};buttons[7]={pressed:r2>.5,value:r2};
 return {id:'Wireless Controller (STANDARD GAMEPAD)',mapping,connected,axes,buttons};
}

test('the standard layout\'s buttons, in the order the browser reports them',()=>{
 assert.deepEqual(Pad.BUTTONS.slice(0,4),['cross','circle','square','triangle']);
 assert.equal(Pad.BUTTONS[9],'options');assert.deepEqual(Pad.BUTTONS.slice(12,16),['up','down','left','right']);assert.equal(Pad.BUTTONS[17],'touch');
});

test('a stick at rest, or barely pushed, does nothing; past that it counts from nothing to the rim, with up as up',()=>{
 assert.deepEqual(Pad.read(pad({axes:[.1,-.1,0,0]})).left,{x:0,y:0});
 const full=Pad.read(pad({axes:[0,-1,1,0]}));assert.deepEqual(full.left,{x:0,y:1});assert.deepEqual(full.right,{x:1,y:0});
 const half=Pad.read(pad({axes:[.575,0,0,0]})).left.x;assert.ok(Math.abs(half-.5)<1e-9,String(half));
 // Past the rim, or a broken reading, stays in bounds.
 assert.deepEqual(Pad.read(pad({axes:[3,NaN,0,0]})).left,{x:1,y:0});
 assert.deepEqual(Pad.read({axes:[],buttons:[]}).left,{x:0,y:0});
});

test('a trigger counts as held a quarter of the way down; the buttons as pressed',()=>{
 assert.equal(Pad.flight(Pad.read(pad({r2:.2}))).thrust,false);
 assert.equal(Pad.flight(Pad.read(pad({r2:.3}))).thrust,true);
 const s=Pad.read(pad({down:['cross','r1'],l2:1}));
 assert.deepEqual(Pad.flight(s),{turn:0,climb:0,look:{x:0,y:0},thrust:false,brake:true,boost:true,fire:true});
 // On foot, R2 works the cutter too, and R1 fires the jets.
 assert.deepEqual(Pad.foot(Pad.read(pad({r2:1,down:['r1'],axes:[0,-1,-1,0]}))),{walk:{x:0,y:1},look:{x:-1,y:0},fire:true,jets:true});
});

test('a press counts once, as it\'s pressed; a stick pushed well over counts as a step on a card, once',()=>{
 const a=Pad.read(pad()),b=Pad.read(pad({down:['cross','up']})),c=Pad.read(pad({down:['cross','up']}));
 assert.deepEqual(Pad.pressed(a,b),['cross','up']);assert.deepEqual(Pad.pressed(b,c),[]);
 assert.deepEqual(Pad.pressed(null,b),['cross','up']);
 const push=Pad.read(pad({axes:[0,1,0,0]})),again=Pad.read(pad({axes:[0,.9,0,0]})),side=Pad.read(pad({axes:[-1,0,0,0]}));
 assert.deepEqual(Pad.pressed(a,push),['down']);assert.deepEqual(Pad.pressed(push,again),[]);assert.deepEqual(Pad.pressed(again,side),['left']);
 // A small push isn't a step.
 assert.deepEqual(Pad.pressed(a,Pad.read(pad({axes:[0,.4,0,0]}))),[]);
});

test('the controller read is the first connected one with the standard layout, or else the first connected one',()=>{
 const odd=pad({mapping:''}),std=pad(),gone=pad({connected:false});
 assert.equal(Pad.pick([null,gone,odd,std]),std);assert.equal(Pad.pick([null,odd]),odd);assert.equal(Pad.pick([null,null]),null);assert.equal(Pad.pick(undefined),null);
});

test('it reads and sends nothing else, and says what each button does',()=>{
 const src=require('node:fs').readFileSync('static/keys/pad.js','utf8').replace(/\/\/.*$/gm,'');
 assert.doesNotMatch(src,/fetch|XMLHttpRequest|localStorage|navigator/);
 for(const k of ['space','foot','card'])assert.ok(Pad.HELP[k].length>20);
});

// Seb, 7 November: "switch the left stick's controls over to the right stick… the left stick for looking around and the
// right stick for steering the ship". With the sticks swapped, the right stick steers in space and walks on foot, and the
// left stick looks about on foot. Kept as a choice on the device; standard is the left stick.
test('with the sticks swapped, the right stick steers and walks and the left stick looks about; standard is as before',()=>{
 const s=Pad.read({axes:[.9,0,0,-.9],buttons:[]});
 assert.deepEqual([Pad.flight(s).turn,Pad.flight(s).climb],[s.left.x,s.left.y]);
 assert.deepEqual([Pad.flight(s,{swap:true}).turn,Pad.flight(s,{swap:true}).climb],[s.right.x,s.right.y]);
 assert.deepEqual(Pad.foot(s).walk,s.left);assert.deepEqual(Pad.foot(s).look,s.right);
 assert.deepEqual(Pad.foot(s,{swap:true}).walk,s.right);assert.deepEqual(Pad.foot(s,{swap:true}).look,s.left);
 // What's said follows the choice.
 assert.match(Pad.help({swap:true}).space,/^Right stick steers/);assert.match(Pad.help({swap:true}).foot,/^Right stick walks and the left stick looks about/);
 assert.deepEqual(Pad.help({}),Pad.HELP);
});

// Free look in flight (Seb, 7 November: "the left stick should be for looking around"): the stick that isn't steering
// looks about, round the ship from outside or the pilot's head in the cockpit. Held over, the view turns that far; let
// go, it eases back behind the ship. Pure: how far the view turns, and the easing.
test('in flight the stick that doesn\'t steer looks about, and the view eases to where it\'s held and back',()=>{
 const s=Pad.read({axes:[.2,0,-1,1],buttons:[]});
 assert.deepEqual(Pad.flight(s).look,s.right);assert.deepEqual(Pad.flight(s,{swap:true}).look,s.left);
 assert.match(Pad.HELP.space,/^Left stick steers and the right stick looks about/);
 assert.match(Pad.help({swap:true}).space,/^Right stick steers and the left stick looks about/);
 // Held fully left and down: the view turns as far as it goes, eased there over a few frames; let go, it comes back.
 let v={yaw:0,pitch:0};for(let i=0;i<120;i++)v=Pad.look(v,{x:-1,y:-1},1/60);
 assert.ok(Math.abs(v.yaw+Pad.LOOK.yaw)<1e-3&&Math.abs(v.pitch+Pad.LOOK.pitch)<1e-3,JSON.stringify(v));
 const one=Pad.look({yaw:0,pitch:0},{x:1,y:0},1/60);assert.ok(one.yaw>0&&one.yaw<Pad.LOOK.yaw*.5,'eased, not at once');
 for(let i=0;i<120;i++)v=Pad.look(v,{x:0,y:0},1/60);assert.ok(Math.abs(v.yaw)<1e-3&&Math.abs(v.pitch)<1e-3);
 // With reduced motion it goes straight there; nothing broken moves it.
 assert.deepEqual(Pad.look({yaw:0,pitch:0},{x:.5,y:0},1/60,{still:true}),{yaw:Pad.LOOK.yaw*.5,pitch:0});
 assert.deepEqual(Pad.look({yaw:NaN,pitch:'x'},{x:NaN},NaN),{yaw:0,pitch:0});
});
