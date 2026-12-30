// Wildwake (docs/WILDWAKE.md): the glow of re-entry, a bow-shock of plasma round the Taurus's nose and wing edges as it
// dives to a landing. It is brightest at the nose, thins back along the hull and is gone by its open rear edge. The
// scene (static/keys/scene.js) says when it shows and how hot it is; it is for the look alone.
import * as THREE from "../vendor/three.module.min.js";

const VERTEX=`varying vec3 vNorm;varying vec3 vView;varying vec2 vUv;
void main(){vUv=uv;vec4 mv=modelViewMatrix*vec4(position,1.0);vNorm=normalize(normalMatrix*normal);vView=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}`;
// Along the shell vUv.y is 1 at the nose and 0 at the rear edge. The rim, bright where the shell is seen edge on, fades
// back from the nose as well, so the sides never outshine it from behind.
const FRAGMENT=`uniform float uTime;uniform float uHeat;varying vec3 vNorm;varying vec3 vView;varying vec2 vUv;
void main(){
 float nose=smoothstep(0.0,1.0,vUv.y);
 float tail=smoothstep(0.0,0.45,vUv.y);
 float rim=pow(1.0-abs(dot(normalize(vNorm),normalize(vView))),1.65);
 float streak=0.72+0.28*sin(vUv.x*38.0+sin(vUv.y*14.0-uTime*18.0)*2.0);
 float alpha=uHeat*tail*(0.6*nose+rim*(0.2+0.6*nose))*streak;
 vec3 col=mix(vec3(1.15,0.28,0.06),vec3(1.85,0.95,0.42),min(1.0,pow(nose,1.4)+rim*0.45));
 gl_FragColor=vec4(col,clamp(alpha,0.0,0.92));
}`;
export function createReentry(){
 const material=new THREE.ShaderMaterial({uniforms:{uTime:{value:0},uHeat:{value:0}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
  vertexShader:VERTEX,fragmentShader:FRAGMENT});
 // A sphere's cap, its pole turned to the nose (-z), open behind.
 const geometry=new THREE.SphereGeometry(2.85,32,18,0,Math.PI*2,0,Math.PI*.62);
 geometry.rotateX(-Math.PI/2);geometry.scale(1.22,.72,1.55);geometry.translate(0,0,-.4);
 return new THREE.Mesh(geometry,material);
}
