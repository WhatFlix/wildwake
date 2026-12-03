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
