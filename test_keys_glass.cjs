// The cockpit's canopy glass (static/keys/cockpit.js): its faint scuffs catch a star's light, and they must be soft
// smudges, never a grid of square cells. Square cells lit by the star read as pixelation across the whole view (Seb, 7
// November, from his PC). A source check: the shader's scuffs come from smooth noise, not from a hash of floored cells.
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('fs');
const source=fs.readFileSync('static/keys/cockpit.js','utf8');
const glass=source.slice(source.indexOf('const GLASS_FRAGMENT='),source.indexOf('}`;',source.indexOf('const GLASS_FRAGMENT='))+3);

test('the canopy\'s scuffs are smooth noise, not square cells lit by the star',()=>{
 assert.ok(glass.length>100,'the glass shader is found');
 assert.ok(!/hash\(\s*floor\(/.test(glass),'no hash of floored cells');
 assert.ok(!/floor\(\s*vP/.test(glass),'no cells laid over the glass');
 assert.match(glass,/smoothstep\([^)]*soft\(/,'the scuffs fade in and out of a smooth noise');
});

test('the canopy\'s solar glare fades in from zero across the sunLocal.z = -0.25 edge instead of popping in',()=>{
 assert.match(glass,/uniform\s+vec3\s+sunLocal;/,'reads the star direction in local cockpit space');
 assert.match(glass,/if\(sunLocal\.z<-\.25\)/,'only lights when the star lies ahead of the canopy');
 assert.match(glass,/exp\(-abs\(dd\.y\)\*\d+\.?\)/,'draws a smooth horizontal lens streak with no hard step');
 // Evaluate the actual GLSL glare block across sunLocal.z = -0.25 (at vP = sunLocal, where the streak peaks).
 const start=glass.indexOf('if(sunLocal.z<-.25){'),end=glass.indexOf('}',start);
 assert.ok(start>0&&end>start,'the glare block is found in GLASS_FRAGMENT');
 const block=glass.slice(start,end+1);
 const smoothstep=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
 const glareAt=(z)=>{
  const sunLocal={x:Math.sqrt(Math.max(0,1-z*z)),y:0,z};
  if(!(sunLocal.z<-.25))return 0;
  const norm=v=>{const l=Math.hypot(v.x,v.y,v.z)||1;return {x:v.x/l,y:v.y/l,z:v.z/l};};
  const vl=norm(sunLocal),sl=norm(sunLocal);
  const dot3=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z;
  const aim=smoothstep(.45,.94,Math.max(dot3(vl,sl),0));
  const ddx=vl.x-sl.x,ddy=vl.y-sl.y;
  const streak=Math.exp(-Math.abs(ddy)*48)*Math.exp(-Math.abs(ddx)*3)*aim*.36;
  const g1l=Math.hypot(vl.x+sl.x*.52,vl.y+sl.y*.52);
  const g2l=Math.hypot(vl.x+sl.x*.86,vl.y+sl.y*.86);
  const ghost1=Math.exp(-Math.pow(g1l*8.5,2))*smoothstep(.58,.95,Math.max(dot3(vl,sl),0))*.13;
  const ghost2=Math.exp(-Math.pow(g2l*14,2))*smoothstep(.68,.97,Math.max(dot3(vl,sl),0))*.08;
  const fadeMatch=block.match(/smoothstep\(\s*([0-9.]+)\s*,\s*([0-9.]+)\s*,\s*-s(?:unLocal|l)\.z\s*\)/);
  const fade=fadeMatch?smoothstep(Number(fadeMatch[1]),Number(fadeMatch[2]),-sl.z):1;
  if(fadeMatch)assert.match(block,/\*\s*fade\s*;/,'the glare sum is scaled by fade');
  return (streak+ghost1+ghost2)*fade;
 };
 assert.equal(glareAt(-.249),0,'zero outside the -0.25 edge');
 assert.ok(glareAt(-.251)>0&&glareAt(-.251)<.001,`fades in from zero right inside -0.25 (got ${glareAt(-.251)})`);
 assert.ok(glareAt(-.40)>glareAt(-.251)&&glareAt(-.40)<glareAt(-.70),'grows smoothly as the star moves forward');
 assert.ok(glareAt(-1)>.35,'reaches full strength straight ahead');
});
