// Wildwake's sky (static/keys/look.js) keeps away from SEB's gain and loss colours (static/tokens.css): its warm cloud
// runs from magenta to sand by way of a muted lavender, never through red, and its cool cloud is a sea-teal well off
// the gain mint. Reads the colours from the shader and walks the blend.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs');
const source=fs.readFileSync('static/keys/look.js','utf8');
const hue=([r,g,b])=>{const max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min;if(!d)return null;
 const h=max===r?((g-b)/d)%6:max===g?(b-r)/d+2:(r-g)/d+4;return (h*60+360)%360;};
const sat=([r,g,b])=>{const max=Math.max(r,g,b);return max?(max-Math.min(r,g,b))/max:0;};
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const tokens=fs.readFileSync('static/tokens.css','utf8');
const token=name=>hex(tokens.match(new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`,'i'))[1]);
const apart=(a,b)=>{const d=Math.abs(a-b)%360;return Math.min(d,360-d);};
const vec=t=>t.split(',').map(Number);

test('the warm cloud\'s blend never passes near the loss colour\'s hue, and neither cloud wears the gain colour\'s',()=>{
 const line=source.match(/vec3 hot=k<\.5\?mix\(vec3\(([^)]*)\),vec3\(([^)]*)\),k\*2\.\):mix\(vec3\(([^)]*)\),vec3\(([^)]*)\)/);
 assert.ok(line,'the warm blend is read from the shader');
 const [magenta,lavender,,sand]=line.slice(1).map(vec);
 const loss=hue(token('loss')),gain=hue(token('gain'));
 for(let i=0;i<=100;i++){
  const k=i/100,[a,b,f]=k<.5?[magenta,lavender,k*2]:[lavender,sand,k*2-1],c=a.map((v,j)=>v+(b[j]-v)*f);
  if(sat(c)<.3)continue;                                     // a muted grey-lavender wears no hue to speak of
  assert.ok(apart(hue(c),loss)>=25,`k=${k}: hue ${hue(c).toFixed(0)} is near the loss colour's ${loss.toFixed(0)}`);
  assert.ok(apart(hue(c),gain)>=25,`k=${k}: near the gain colour`);
 }
 const teal=vec(source.match(/col\+=vec3\(([^)]*)\)\*smoke\*lc/)[1]);
 assert.ok(apart(hue(teal),gain)>=25,`teal hue ${hue(teal).toFixed(0)} is near the gain colour's ${gain.toFixed(0)}`);
});
