// The glow of re-entry on a landing dive (static/keys/reentry.js), without a browser: the glow's own shader is worked out
// in Node at every corner of its own shell, seen from several sides, so what's checked is the light it gives and not how
// it's written. It is brightest at the nose and gone at the open rear edge.
const test=require('node:test');const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
async function glow(){
 const source=fs.readFileSync(path.join(__dirname,'static/keys/reentry.js'),'utf8')
  .replace('"../vendor/three.module.min.js"',JSON.stringify(pathToFileURL(path.join(__dirname,'static/vendor/three.module.min.js')).href));
 return (await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))).createReentry();
}
// The few GLSL functions the shader uses, with a vector as an array.
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0);
const GLSL={clamp,dot,smoothstep:(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);},pow:Math.pow,abs:Math.abs,sin:Math.sin,min:Math.min,max:Math.max,
 normalize:a=>a.map(v=>v/Math.sqrt(dot(a,a))),vec3:(...v)=>v,vec4:(v,a)=>[...v,a],mix:(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)};
// The fragment shader as a function of what it's given: its body is plain sums, which read the same in JavaScript.
function shade(material){
 const body=material.fragmentShader.match(/void main\(\)\{([\s\S]*)\}/)[1].replace(/\b(?:float|vec3) (\w+)=/g,'const $1=').replace('gl_FragColor=','return ');
 return new Function(...Object.keys(GLSL),'uTime','uHeat','vNorm','vView','vUv',body).bind(null,...Object.values(GLSL));
}
// The light each ring of the shell adds, from the nose back, seen from a place: the mean over the ring and a few moments.
function rings(mesh,eye){
 const run=shade(mesh.material),{position:p,normal:n,uv}=mesh.geometry.attributes,{widthSegments:w,heightSegments:h}=mesh.geometry.parameters,out=[];
 for(let row=0;row<=h;row++){
  let light=0,z=0,count=0;
  for(let i=row*(w+1);i<(row+1)*(w+1);i++)for(const time of [0,.1,.23,.37]){
   const at=[p.getX(i),p.getY(i),p.getZ(i)];
   const [r,g,b,a]=run(time,.95,[n.getX(i),n.getY(i),n.getZ(i)],GLSL.normalize(eye.map((v,k)=>v-at[k])),{x:uv.getX(i),y:uv.getY(i)});
   light+=(r+g+b)*a;z+=at[2];count++;
  }
  out.push({light:light/count,z:z/count});
 }
 return out;
}
test('the re-entry glow is brightest at the nose, fades back along the hull and is gone at its open rear edge, from any side',async()=>{
 const mesh=await glow();
 // The chase camera behind and a little above, the side, above, and ahead.
 for(const [name,eye] of Object.entries({behind:[0,6,16],side:[18,1,-2],above:[0,18,-1],ahead:[3,3,-18]})){
  const all=rings(mesh,eye),nose=all[0],rear=all.at(-1),best=all.reduce((a,b)=>b.light>a.light?b:a),length=rear.z-nose.z;
  assert.ok(length>0,'the first ring is the nose, furthest forward (-z)');
  assert.ok(nose.light>.5,name+': the nose glows: '+nose.light);
  assert.ok(best.z<nose.z+length*.25,name+': brightest in the front quarter, not '+((best.z-nose.z)/length).toFixed(2)+' of the way back');
  assert.ok(rear.light<1e-9,name+': nothing left at the rear edge: '+rear.light);
  const half=all.slice(Math.floor(all.length/2));
  assert.ok(half.every((r,i)=>!i||r.light<=half[i-1].light+1e-9),name+': it only fades from halfway back');
  assert.ok(half[0].light<nose.light,name+': the middle is dimmer than the nose');
 }
});
