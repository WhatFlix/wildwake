// Wildwake (docs/WILDWAKE.md): the sound. Every sound is made on the spot by the Web Audio API
// from waves and noise, so nothing is downloaded or asked for. It starts only after a tap (Start is one), it follows a
// switch the device remembers, and the engine goes quiet while the run waits: paused, the map open, the page hidden or
// the run over. It only follows what happens, and changes nothing in a run.
//
// A shot is a short falling blip; a bull, a bright pair of notes that climbs with the combo, with a high spark for a
// long shot; a hit on the ship, a low thud; a bear reaching the world, a softer one; a wave coming, a rising pair; a
// mission taken, a soft "go"; a gate, a chime, higher for the eye; a rock, or the wreck's hull, a knock; a shot on a
// sealed seam, a clank, and a seam cracking open, a crash of metal; a pod, a sparkle; a bear grabbing one, two low
// notes, and getting away with it, two falling ones; the rare pod running, a rising whistle; a mothership's turret
// firing, a low thump; a shot its core's shield takes, a dull knock; a generator shot out, a crash that winds down, and
// a turret, a crash; its bay shutting, a heavy clunk, opening again, a hiss, and launching bears, a rush; its core going
// down, a deep rumble, and its blast, a boom before the win; going down through a landing's beacon, a long falling
// rush, touching down, a heavy thud and a sigh of air, and the canopy opening, a hiss; a footstep, a soft crunch; the
// suit's jets, a short roar; landing hard, a thump; a cache cut open, a clank and a chime; a ring of lightning
// lighting, a rising crackle, and its strike, a crack and a long rumble; the scanner finding the buried cache, two
// pings, and cutting it free, a clank and three rising chimes; climbing aboard, a clunk,
// and taking off, a rising roar; a mission won, a rising arpeggio, and one lost, two
// falling notes; on foot, a shot is a sharp crack over a low thump, a sidearm bolt on a bear a short tick and thud
// (with a clear note when it turns one), a bolt on a Panda's shield, a bright ring of metal; a bear closing in, a low
// growl; a Grizzly rearing up, a roar that climbs, its charge, a gallop, and dazed, a wobbling fall; a Polar winding up, a
// cold rising whistle, its ice thrown, a whoosh, and landing, a crash of ice; a group turned, three notes; a jump, a rushing sweep, and one that can't be made, a low buzz; arriving,
// a soft chime; the headlights coming on, a click and a rising hum, going off, a lower click, and flashing, a bright
// ping and a hiss; the end of a run, a long fall. The engine hums lower or higher with the ship's speed, and
// brighter under boost. Under it all is an adaptive soundtrack: a soft bed that follows the run's mood (calm, hush,
// combat, battle).

// A note's pitch from its number on a piano keyboard's MIDI scale: 69 is the A at 440 Hz.
const NOTE=n=>440*Math.pow(2,(n-69)/12);
// Which sound each of the run's events makes. Events with no sound (the offers, leaving a mission) aren't listed.
const FOR={fire:"fire",bull:"bull",ring:"ring",shatter:"shatter",hushsplit:"shatter",recombined:"ring",lance:"lance",frost:"frost",note:"win",shoaldone:"win",hit:"hit",landed:"landed",wave:"wave",mission:"mission",gate:"gate",rock:"rock",
 pod:"pod",done:"win",defended:"win",failed:"lose",overrun:"lose",jump:"jump",arrive:"arrive",repaired:"repaired",
 over:"over",target:"target",refused:"refused",bump:"rock",seam:"clank",cracked:"crack",taken:"taken",dropped:"pod",
 lost:"lost",runs:"runs",bolt:"bolt",shielded:"shielded",struck:"clank",generator:"down",turret:"crack",bay:"shut",reopened:"open",
 launched:"launch",breaking:"rumble",landing:"descent",touchdown:"touchdown",out:"open",footstep:"step",jets:"jets",touch:"thump",
 cache:"cache",aboard:"aboard",grounded:"refused",warning:"crackle",strike:"thunder",scanned:"ping",dug:"dug",prowler:"wave",cell:"pod",pulse:"crack",guarded:"shielded",shot:"fire",tagged:"hitmark",armed:"pod",swapped:"target",departed:"lose",docked:"repaired",bayshut:"refused",disembarked:"open",embarked:"aboard",station:"target",
 closing:"growl",rears:"roar",charge:"gallop",dazed:"dizzy",blocked:"glance",winds:"chill",lob:"lob",ice:"icefall",cleared:"group",
 raiders:"wave",rammed:"landed",freighter:"lost",through:"gate",anomaly:"ping"};
// The engine's top speed under boost (static/keys/rules.js), for how loud and bright it hums.
const TOP=200;

export function createSound(){
 const Context=window.AudioContext||window.webkitAudioContext;
 let ctx=null,master=null,noise=null,hum=null,bed=null,on=true,started=false,hidden=false,level=0,musicMood="calm",nextBeat=0,beatStep=0;
 const played={},lastAt={};

 // The mix: everything into one gain, then a gentle compressor so a burst of sounds never clips.
 function make(){
  if(ctx||!Context)return ctx;
  try{ctx=new Context();}catch(_){ctx=null;return null;}
  const press=ctx.createDynamicsCompressor();
  press.threshold.value=-16;press.knee.value=12;press.ratio.value=5;press.attack.value=.003;press.release.value=.25;
  master=ctx.createGain();master.gain.value=.7;master.connect(press);press.connect(ctx.destination);
  // A second of white noise, looped, for knocks, thuds and the jump's rush.
  noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
  const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  hum=engine();
  bed=musicBed();
  return ctx;
 }
 function wake(){if(ctx&&on&&started&&!hidden&&ctx.state!=="running")ctx.resume().catch(()=>{});}
 function sleep(){if(ctx&&ctx.state==="running")ctx.suspend().catch(()=>{});}

 // One note: a wave at a pitch that may slide, shaped by a quick rise and a fall, and softened by a filter if asked.
 function tone(at,{type="sine",f,to,dur,gain,attack=.005,filter}){
  const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.setValueAtTime(f,at);
  if(to)o.frequency.exponentialRampToValueAtTime(to,at+dur);
  g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(gain,at+attack);g.gain.exponentialRampToValueAtTime(.0001,at+dur);
  o.connect(g);let out=g;
  if(filter){const lp=ctx.createBiquadFilter();lp.type="lowpass";lp.frequency.value=filter;g.connect(lp);out=lp;}
  out.connect(master);o.start(at);o.stop(at+dur+.02);
 }
 // A burst of noise through a filter that may sweep, for knocks, thuds and rushes.
 function rush(at,{dur,gain,type="lowpass",f,to,q=.7,attack=.01}){
  const s=ctx.createBufferSource(),fl=ctx.createBiquadFilter(),g=ctx.createGain();s.buffer=noise;s.loop=true;
  fl.type=type;fl.Q.value=q;fl.frequency.setValueAtTime(f,at);if(to)fl.frequency.exponentialRampToValueAtTime(to,at+dur);
  g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(gain,at+attack);g.gain.exponentialRampToValueAtTime(.0001,at+dur);
  s.connect(fl);fl.connect(g);g.connect(master);s.start(at);s.stop(at+dur+.02);
 }
 const SOUNDS={
  fire:(t,e)=>{
   if(e&&e.frame){
    // On-foot sidearm: a sharp powder crack over a body of filtered noise, a low pressure thump under it, a short energy
    // snap and a little tail. Tuned per weapon frame: the scatter is low and heavy, the lance a bright rail, the
    // repeater quick and tight, and the pistol the middle of the three.
    const heavy=e.frame==="scatter",rail=e.frame==="lance",fast=e.frame==="repeater";
    const pitch=rail?1.25:heavy?.78:fast?1.12:1;
    rush(t,{dur:.024,gain:heavy?.28:rail?.26:.24,type:"highpass",f:1550*pitch,to:850*pitch,q:.7,attack:.001});
    rush(t,{dur:heavy?.17:rail?.13:.105,gain:heavy?.3:.22,type:"bandpass",f:(rail?3600:heavy?1050:1750)*pitch,to:(rail?900:heavy?250:520)*pitch,q:.8,attack:.002});
    tone(t,{type:"sine",f:(rail?215:heavy?150:170)*pitch,to:heavy?42:52,dur:heavy?.19:.12,gain:heavy?.4:.33,attack:.002});
    tone(t,{type:rail?"sawtooth":"triangle",f:(rail?1900:fast?980:800)*pitch,to:(rail?260:150)*pitch,dur:rail?.11:.06,gain:rail?.1:.075,attack:.002,filter:3600});
    rush(t+.03,{dur:heavy?.26:.2,gain:rail?.07:.05,type:"bandpass",f:rail?1200:heavy?520:880,to:rail?420:heavy?180:360,q:.6,attack:.018});
    return;
   }
   // Ship laser in space: crisp high-energy pulse with a subtle low punch.
   tone(t,{type:"square",f:1250,to:260,dur:.075,gain:.05,filter:3200});
   tone(t,{type:"sine",f:210,to:85,dur:.06,gain:.05,attack:.002});
  },
  // The Hush's glass: each shard rings at its own note, a pure tone that hangs; shattered, the three notes break
  // upward together; crystal growing over the ship is a low creak.
  ring:(t,e)=>{
   const base=NOTE([81,85,88][e.note%3||0]);
   tone(t,{type:"sine",f:base,dur:.9,gain:.12,attack:.004});tone(t,{type:"sine",f:base*2.01,dur:.5,gain:.04,attack:.004});
  },
  shatter:(t,e)=>{
   const base=NOTE(88+(Math.min(4,e.combo||1)-1)*2);
   for(let i=0;i<4;i++)tone(t+i*.035,{type:"triangle",f:base*(1+i*.5),dur:.14,gain:.09});
   rush(t,{dur:.22,gain:.12,type:"highpass",f:5200,to:2400,q:.7,attack:.002});
  },
  // A prism's light lance: charging, a glassy whine that climbs for as long as it takes to fire; fired, a bright crack.
  lance:(t,e)=>{
   if(e.phase==="fire"){tone(t,{type:"sawtooth",f:2100,to:240,dur:.3,gain:.09,filter:4200});rush(t,{dur:.24,gain:.12,type:"highpass",f:3600,to:1500,attack:.002});}
   else{tone(t,{type:"sine",f:NOTE(76),to:NOTE(100),dur:1.5,gain:.09,attack:.08});tone(t,{type:"triangle",f:NOTE(64),to:NOTE(88),dur:1.5,gain:.04,attack:.08});}
  },
  frost:t=>{tone(t,{type:"sawtooth",f:140,to:70,dur:.5,gain:.08,filter:900});tone(t+.05,{type:"sine",f:1900,to:2600,dur:.3,gain:.03});},
  bull:(t,e)=>{
   const base=NOTE(76+(Math.min(4,e.combo||1)-1)*2);
   tone(t,{type:"triangle",f:base,dur:.16,gain:.15});tone(t+.055,{type:"triangle",f:base*1.5,dur:.22,gain:.11});
   if(e.long)tone(t+.1,{type:"sine",f:base*3,dur:.18,gain:.05});
  },
  hit:t=>{tone(t,{type:"sine",f:140,to:42,dur:.42,gain:.4});rush(t,{dur:.28,gain:.2,f:700,to:180});},
  landed:t=>{tone(t,{type:"sine",f:210,to:80,dur:.3,gain:.18});rush(t,{dur:.18,gain:.07,f:500});},
  wave:t=>{tone(t,{type:"sawtooth",f:NOTE(57),dur:.14,gain:.08,filter:1400});tone(t+.16,{type:"sawtooth",f:NOTE(64),dur:.22,gain:.09,filter:1600});},
  mission:t=>{tone(t,{type:"triangle",f:NOTE(67),dur:.16,gain:.1});tone(t+.12,{type:"triangle",f:NOTE(72),dur:.26,gain:.1});},
  gate:(t,e)=>{const eye=e.gate>=e.gates;tone(t,{f:NOTE(eye?84:79),dur:.5,gain:.12});tone(t,{f:NOTE(eye?91:86),dur:.4,gain:.05});},
  rock:t=>{rush(t,{dur:.16,gain:.24,f:320});tone(t,{f:95,to:60,dur:.18,gain:.2});},
  pod:t=>{tone(t,{type:"triangle",f:NOTE(84),dur:.12,gain:.1});tone(t+.07,{type:"triangle",f:NOTE(91),dur:.2,gain:.08});},
  lamp:t=>{tone(t,{type:"square",f:190,to:120,dur:.05,gain:.05,filter:1800});tone(t+.05,{f:900,to:1350,dur:.28,gain:.022});},
  lampoff:t=>{tone(t,{type:"square",f:160,to:95,dur:.06,gain:.04,filter:1400});},
  flash:t=>{tone(t,{type:"triangle",f:1320,to:1980,dur:.2,gain:.04});rush(t,{dur:.25,gain:.05,f:3400});},
  clank:t=>{tone(t,{type:"square",f:640,to:520,dur:.07,gain:.045,filter:2600});rush(t,{dur:.06,gain:.08,f:2600});},
  // A sidearm bolt finding a bear: a short bright tick and a low thud; the second hit that turns it rings a clear note
  // on top, so a hit and a turn are never mistaken for one another.
  hitmark:(t,e)=>{const turn=e.hits>=e.need;
   tone(t,{type:"triangle",f:turn?225:165,to:turn?120:85,dur:.1,gain:turn?.32:.3,attack:.002});
   rush(t,{dur:.05,gain:.2,type:"bandpass",f:turn?2500:1800,to:turn?1400:1050,q:1.1,attack:.002});
   if(turn){tone(t,{type:"triangle",f:NOTE(84),dur:.2,gain:.09,attack:.003});tone(t+.07,{type:"triangle",f:NOTE(88),dur:.24,gain:.07,attack:.003});}
  },
  // The bears on foot (static/keys/foes.js). Each attack's warning has a shape of its own: a growl stays low, a roar
  // climbs, and a Polar's whistle is high and cold.
  growl:t=>{tone(t,{type:"sawtooth",f:92,to:70,dur:.34,gain:.12,filter:520,attack:.03});rush(t,{dur:.3,gain:.05,f:360,to:200});},
  roar:t=>{tone(t,{type:"sawtooth",f:85,to:210,dur:.7,gain:.17,filter:900,attack:.12});tone(t+.05,{type:"square",f:58,to:120,dur:.65,gain:.06,filter:600,attack:.12});
   rush(t,{dur:.75,gain:.12,type:"bandpass",f:320,to:900,q:.8,attack:.15});},
  gallop:t=>{for(let i=0;i<5;i++)tone(t+i*.13,{f:120,to:52,dur:.11,gain:.2,attack:.003});rush(t,{dur:.7,gain:.08,f:420,to:260,attack:.05});},
  dizzy:t=>{tone(t,{type:"triangle",f:520,to:240,dur:.3,gain:.09});tone(t+.24,{type:"triangle",f:420,to:180,dur:.36,gain:.08});rush(t,{dur:.14,gain:.12,f:400});},
  glance:t=>{tone(t,{type:"triangle",f:1480,to:1430,dur:.3,gain:.12,attack:.002});tone(t,{type:"sine",f:2230,to:2200,dur:.2,gain:.06,attack:.002});rush(t,{dur:.03,gain:.12,type:"highpass",f:4200,attack:.001});},
  chill:t=>{tone(t,{f:760,to:1500,dur:.7,gain:.08,attack:.08});rush(t,{dur:.7,gain:.04,type:"highpass",f:3000,to:6000,attack:.2});},
  lob:t=>rush(t,{dur:.5,gain:.11,type:"bandpass",f:520,to:1500,q:1.1,attack:.05}),
  icefall:t=>{rush(t,{dur:.3,gain:.22,type:"highpass",f:3600,to:1700,attack:.002});tone(t,{f:150,to:60,dur:.25,gain:.22});
   [2300,2900,3500].forEach((f,i)=>tone(t+.03+i*.04,{type:"triangle",f,to:f*.8,dur:.12,gain:.04}));},
  group:t=>[79,83,86].forEach((n,i)=>tone(t+.12+i*.09,{type:"triangle",f:NOTE(n),dur:i===2?.34:.16,gain:.08})),
  crack:t=>{rush(t,{dur:.42,gain:.24,f:1100,to:180});tone(t,{type:"sawtooth",f:130,to:52,dur:.4,gain:.12,filter:900});
   tone(t+.14,{type:"triangle",f:NOTE(81),dur:.16,gain:.06});},
  taken:t=>{tone(t,{type:"triangle",f:NOTE(62),dur:.14,gain:.09});tone(t+.1,{type:"triangle",f:NOTE(58),dur:.22,gain:.08});},
  lost:t=>{tone(t,{f:NOTE(64),dur:.24,gain:.09});tone(t+.2,{f:NOTE(59),dur:.42,gain:.09});},
  runs:t=>tone(t,{f:NOTE(84),to:NOTE(96),dur:.28,gain:.06}),
  bolt:t=>{tone(t,{f:190,to:85,dur:.2,gain:.07});rush(t,{dur:.1,gain:.05,f:900,to:300});},
  shielded:t=>tone(t,{type:"triangle",f:330,to:300,dur:.14,gain:.06,filter:1200}),
  down:t=>{rush(t,{dur:.5,gain:.24,f:1200,to:160});tone(t,{type:"sawtooth",f:420,to:55,dur:.9,gain:.08,filter:1400});},
  shut:t=>{rush(t,{dur:.22,gain:.2,f:420});tone(t,{f:92,to:62,dur:.3,gain:.22});},
  open:t=>rush(t,{dur:.5,gain:.06,type:"highpass",f:1800,to:5000,attack:.1}),
  launch:t=>rush(t,{dur:.6,gain:.08,type:"bandpass",f:300,to:1400,q:1.4,attack:.08}),
  rumble:t=>{rush(t,{dur:2.4,gain:.2,f:240,to:90,attack:.15});tone(t,{type:"sawtooth",f:55,to:38,dur:2.2,gain:.1,filter:300,attack:.1});},
  // A mothership's blast comes before the win.
  win:(t,e)=>{const late=e.mission==="raid"?.45:0;
   if(late){rush(t,{dur:1.6,gain:.34,f:900,to:70,attack:.02});tone(t,{f:120,to:30,dur:1.4,gain:.34});}
   [72,76,79,84].forEach((n,i)=>tone(t+late+i*.11,{type:"triangle",f:NOTE(n),dur:i===3?.6:.22,gain:.12}));},
  lose:t=>{tone(t,{f:NOTE(67),dur:.32,gain:.13});tone(t+.28,{f:NOTE(63),dur:.55,gain:.13});},
  jump:t=>{rush(t,{dur:1.3,gain:.16,type:"bandpass",f:260,to:3200,q:1.2,attack:.45});tone(t,{f:110,to:440,dur:1.2,gain:.06,attack:.4});},
  arrive:t=>{tone(t,{f:NOTE(72),dur:.6,gain:.07});tone(t+.09,{f:NOTE(79),dur:.7,gain:.05});},
  repaired:t=>[72,76,79].forEach((n,i)=>tone(t+i*.09,{f:NOTE(n),dur:.3,gain:.08})),
  over:t=>tone(t,{f:NOTE(64),to:NOTE(40),dur:1.4,gain:.16,attack:.02}),
  target:t=>tone(t,{f:NOTE(88),dur:.05,gain:.04}),
  refused:t=>tone(t,{type:"square",f:110,dur:.14,gain:.035,filter:900}),
  shift:t=>{tone(t,{f:NOTE(76),dur:.9,gain:.07});tone(t+.12,{f:NOTE(83),dur:.9,gain:.05});},
  descent:t=>{rush(t,{dur:2.2,gain:.18,type:"bandpass",f:2400,to:220,q:.9,attack:.3});tone(t,{type:"sawtooth",f:90,to:60,dur:2,gain:.06,filter:500,attack:.3});},
  touchdown:t=>{tone(t,{f:120,to:48,dur:.5,gain:.3});rush(t,{dur:.5,gain:.16,f:900,to:200});rush(t+.25,{dur:.9,gain:.05,type:"highpass",f:2200,attack:.05});},
  step:t=>rush(t,{dur:.07,gain:.05,type:"bandpass",f:850,q:1.1,attack:.004}),
  jets:t=>rush(t,{dur:.6,gain:.1,type:"bandpass",f:900,to:500,q:.8,attack:.04}),
  thump:t=>{tone(t,{f:110,to:55,dur:.2,gain:.16});rush(t,{dur:.12,gain:.08,f:500});},
  cache:t=>{rush(t,{dur:.14,gain:.12,f:1400});tone(t+.05,{type:"triangle",f:NOTE(79),dur:.18,gain:.09});tone(t+.14,{type:"triangle",f:NOTE(86),dur:.3,gain:.08});},
  crackle:t=>rush(t,{dur:1.6,gain:.05,type:"bandpass",f:1800,to:4200,q:3,attack:1.2}),
  thunder:t=>{rush(t,{dur:.18,gain:.22,type:"highpass",f:2500,attack:.002});tone(t,{f:70,to:38,dur:1.6,gain:.22,attack:.01});
   rush(t+.05,{dur:2.4,gain:.14,f:420,to:90,attack:.05});},
  ping:t=>{tone(t,{f:NOTE(91),dur:.16,gain:.06});tone(t+.2,{f:NOTE(91),dur:.3,gain:.05});},
  dug:t=>{rush(t,{dur:.14,gain:.12,f:1400});[79,86,91].forEach((n,i)=>tone(t+.05+i*.1,{type:"triangle",f:NOTE(n),dur:i===2?.4:.18,gain:.09}));},
  aboard:t=>{rush(t,{dur:.16,gain:.14,f:500});tone(t,{f:150,to:90,dur:.2,gain:.12});
   rush(t+1.5,{dur:3,gain:.16,type:"bandpass",f:180,to:1600,q:.9,attack:.8});tone(t+1.5,{type:"sawtooth",f:50,to:110,dur:2.8,gain:.07,filter:600,attack:.6});},
 };
 // A sound plays only with the switch on, after a tap, and while the page is in view. The same sound again within a
 // few hundredths of a second waits its turn a little, so a burst doesn't stack into one loud click.
 function play(name,e={},delay=0){
  if(!on||!started||hidden||!SOUNDS[name]||!make())return false;
  wake();
  const now=ctx.currentTime,at=Math.max(now+delay,(lastAt[name]||0)+.03);lastAt[name]=at;
  try{SOUNDS[name](at,e);}catch(_){return false;}
  played[name]=(played[name]||0)+1;return true;
 }
 // A step's events, each with its sound. Two of the same in one step follow each other closely rather than together,
 // and no more than three of one kind play from a step.
 function hear(events){
  const seen={};
  for(const e of events||[]){
   const name=FOR[e.kind];if(!name)continue;
   const n=seen[name]=(seen[name]||0)+1;if(n>3)continue;
   play(name,e,(n-1)*.06);
  }
 }

 // The engine: two low saw waves a fifth apart through a soft filter, louder and brighter with speed, and higher under
 // boost. Well under every other sound even at full boost, so it never covers a warning. It starts silent and fades out
 // whenever the run waits.
 function engine(){
  const a=ctx.createOscillator(),b=ctx.createOscillator(),fl=ctx.createBiquadFilter(),g=ctx.createGain();
  a.type=b.type="sawtooth";a.frequency.value=46;b.frequency.value=69;b.detune.value=7;
  fl.type="lowpass";fl.frequency.value=180;fl.Q.value=.8;g.gain.value=0;
  a.connect(fl);b.connect(fl);fl.connect(g);g.connect(master);a.start();b.start();
  return {a,b,fl,g,pitch:46,bright:180};
 }
 // Each frame: how fast the ship goes, and whether the run is going. Small changes are let be, so the engine isn't
 // told the same thing sixty times a second.
 function drive(ship,going){
  const s=going&&ship?Math.min(1,(ship.speed||0)/TOP):0,boost=going&&ship&&ship.boosting;
  const next=going&&on&&started?(.002+s*.009)*((ship&&ship.thrusting)||boost?1.25:1):0;
  if(!hum||!ctx){level=next;return;}
  const t=ctx.currentTime,pitch=46*(1+s*.5+(boost?.25:0)),bright=180+s*380+(boost?160:0);
  if(Math.abs(next-level)>.0004){hum.g.gain.setTargetAtTime(next,t,.12);level=next;}
  if(Math.abs(pitch-hum.pitch)>.5){hum.a.frequency.setTargetAtTime(pitch,t,.2);hum.b.frequency.setTargetAtTime(pitch*1.5,t,.2);hum.pitch=pitch;}
  if(Math.abs(bright-hum.bright)>15){hum.fl.frequency.setTargetAtTime(bright,t,.15);hum.bright=bright;}
 }

 // The adaptive soundtrack: a soft bed of three low waves through a filter, with a mood set by what the run is doing.
 // Calm flight is a warm fifth; against the Hush (hush) it thins to a near-silent filter with an occasional high glass
 // note; combat is a quiet pulsing bass, and a battle (battle) is the same, a little firmer. It starts silent, stays well
 // under every other sound, and fades out whenever the run waits, the page is hidden or sound is off.
 function musicBed(){
  const a=ctx.createOscillator(),b=ctx.createOscillator(),c=ctx.createOscillator(),fl=ctx.createBiquadFilter(),g=ctx.createGain();
  a.type="sine";b.type="triangle";c.type="sine";
  a.frequency.value=NOTE(38);b.frequency.value=NOTE(45);b.detune.value=4;c.frequency.value=NOTE(57);c.detune.value=-5;
  fl.type="lowpass";fl.frequency.value=260;fl.Q.value=.6;g.gain.value=0;
  a.connect(fl);b.connect(fl);c.connect(fl);fl.connect(g);g.connect(master);a.start();b.start();c.start();
  return {a,b,c,fl,g,gain:0,bright:260};
 }
 const CALM_NOTES=[69,72,74,76,81,79],WAR_BASS=[38,38,41,38,43,38,41,45];
 function mood(kind,playing){
  musicMood=kind||"calm";
  const want=playing&&on&&started&&!hidden?(musicMood==="hush"?.003:musicMood==="battle"?.024:musicMood==="combat"?.02:.017):0;
  if(!bed||!ctx)return;
  const now=ctx.currentTime,bright=musicMood==="battle"?520:musicMood==="combat"?440:musicMood==="hush"?180:290;
  if(Math.abs(want-bed.gain)>.0006){bed.g.gain.setTargetAtTime(want,now,.6);bed.gain=want;}
  if(Math.abs(bright-bed.bright)>20){bed.fl.frequency.setTargetAtTime(bright,now,.5);bed.bright=bright;}
  if(!playing||!on||!started||hidden||ctx.state!=="running")return;
  if(nextBeat<now-.5)nextBeat=now+.3;
  if(now>=nextBeat){
   const step=beatStep++;
   if(musicMood==="battle"||musicMood==="combat"){
    const n=WAR_BASS[step%WAR_BASS.length];
    tone(now,{type:"triangle",f:NOTE(n),dur:.34,gain:musicMood==="battle"?.042:.03,attack:.015,filter:320});
    if(step%4===0)tone(now,{type:"sine",f:NOTE(n+19),dur:.65,gain:.016,attack:.08,filter:820});
    nextBeat=now+(musicMood==="battle"?.48:.56);
   }else if(musicMood==="hush"){
    tone(now,{type:"sine",f:NOTE(86+(step%3)*5),dur:1.8,gain:.012,attack:.35});
    nextBeat=now+4.4;
   }else{
    const n=CALM_NOTES[(step*2+Math.floor(step/3))%CALM_NOTES.length];
    tone(now,{type:"sine",f:NOTE(n),dur:1.9,gain:.014,attack:.28,filter:1200});
    nextBeat=now+3.2;
   }
  }
 }

 return {
  // The first tap: from here on, sound may play. With the switch off nothing is made until it's turned on.
  start(){started=true;if(on&&make())wake();},
  // The switch.
  set(next){on=!!next;if(!on){level=0;if(hum&&ctx)hum.g.gain.setValueAtTime(0,ctx.currentTime);if(bed&&ctx){bed.g.gain.setValueAtTime(0,ctx.currentTime);bed.gain=0;}sleep();}else if(started&&make())wake();},
  get on(){return on;},
  // The page in view or not: hidden, nothing plays and the audio sleeps.
  hide(h){hidden=!!h;if(hidden)sleep();else wake();},
  // A browser that holds sound back till someone clicks, taps or presses a key: whether it's holding it now, and a nudge
  // from such a click, tap or key, which starts it. A controller's buttons don't count as one.
  waiting(){return !!(ctx&&on&&started&&!hidden&&ctx.state!=="running");},
  nudge:wake,
  play,hear,drive,mood,
  // For the page's tests: whether sound has started, the audio's state, what has played, the engine's level and mood.
  info(){return {on,started,context:ctx?ctx.state:null,played:{...played},engine:+level.toFixed(4),mood:musicMood};},
 };
}
