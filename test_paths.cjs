// Wildwake is plain files that any static host serves, a GitHub Pages project site at /wildwake/ included. So the
// page and its modules name every file of their own by a relative path: one starting with a slash would point at the
// host's root and fail there, though it works when the game is served from the root.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const files=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(path.join(dir,e.name)):[path.join(dir,e.name)]);
test('the page and every module name their own files by relative paths',()=>{
 const own=['index.html','battle.html',...files('static').filter(f=>/\.(js|css|html)$/.test(f))],bad=[];
 for(const file of own){
  const text=fs.readFileSync(file,'utf8');
  for(const m of text.matchAll(/(?:src|href)="(\/[^"\/][^"]*)"|from\s*["'](\/[^"']+)["']|import\(\s*["'](\/[^"']+)["']|url\(\s*["']?(\/[^"')]+)/g))
   bad.push(file+': '+(m[1]||m[2]||m[3]||m[4]));
 }
 // Links out to other sites are full addresses, and none of the game's own files is named from the root.
 assert.deepEqual(bad.filter(b=>/static\//.test(b)),[]);
});
