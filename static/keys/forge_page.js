// Player-authored fictional sidearms. The preview uses the exact kit.shots() pattern, not a separate preset.
// No providers, account reads or input handlers outside the workbench. The parent owns persistence and draft state.
const K=globalThis.SebKeysKit;
const title=s=>s.charAt(0).toUpperCase()+s.slice(1);
const element=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e;};
export function mountForge(panel,{get,set,still=false}){
 const box=element("section",null,"keys-forge");box.setAttribute("aria-label","Build your sidearm");panel.append(box);
 const change=patch=>{set(K.tidy({...get(),forge:{...get().forge,...patch}}));draw();};
 const intro=element("p","Choose the shape, mix the parts and design each bolt. Every part is available here. Your patterns trade spread and timing for precision; adding bolts spaces volleys further apart.","keys-small");
 box.append(element("h3","Weapon forge"),intro);
 const options=element("div",null,"keys-forge-options");box.append(options);
 for(const [key,list] of Object.entries(K.FORGE_CHOICES)){
  const label=element("label",title(key==="barrel"?"emitter":key)),input=element("select");input.dataset.forgePart=key;
  for(const v of list){const o=element("option",title(v));o.value=v;input.append(o);}input.value=get().forge[key];
  input.addEventListener("change",()=>change({[key]:input.value}));label.append(input);options.append(label);
 }
 for(const [key,[lo,hi,step]] of Object.entries(K.FORGE_RANGES)){
  const label=element("label",title(key)),input=element("input"),out=element("output");input.type="range";input.min=lo;input.max=hi;input.step=step;input.value=get().forge[key];input.dataset.forgePart=key;
  const show=()=>{out.textContent=Math.round(get().forge[key]*100)+"%";};show();
  input.addEventListener("input",()=>{change({[key]:Number(input.value)});show();});label.append(input,out);options.append(label);
 }
 for(const key of ["primary","secondary"]){
  const label=element("label",key==="primary"?"Body colour":"Metal colour"),input=element("input");input.type="color";input.value=get().forge[key];input.dataset.forgePart=key;
  input.addEventListener("input",()=>change({[key]:input.value}));label.append(input);options.append(label);
 }
 const pattern=element("details");pattern.open=true;pattern.append(element("summary","Make your firing pattern"));box.append(pattern);
 pattern.append(element("p","Aim each bolt left/right and up/down, then choose when it leaves. Angles are relative to your crosshair.","keys-small"));
 const rows=element("div",null,"keys-forge-bolts");pattern.append(rows);
 const actions=element("div",null,"keys-over-actions"),add=element("button","Add bolt","quiet"),centre=element("button","Single centred bolt","quiet");
 add.type=centre.type="button";add.dataset.forgeAdd="";centre.dataset.forgeCentre="";
 actions.append(add,centre);pattern.append(actions);
 function drawRows(){
  rows.replaceChildren();const bolts=get().forge.bolts;
  bolts.forEach((b,i)=>{
   const row=element("fieldset",null,"keys-forge-bolt");row.append(element("legend","Bolt "+(i+1)));
   for(const [key,label,min,max,step] of [["yaw","Left / right (°)",-30,30,1],["pitch","Down / up (°)",-20,20,1],["delay","Delay (ms)",0,200,5]]){
    const l=element("label",label),input=element("input");input.type="number";input.min=min;input.max=max;input.step=step;input.value=b[key];input.dataset.forgeBolt=i;input.dataset.forgeAxis=key;
    input.addEventListener("change",()=>{const bs=get().forge.bolts.map(x=>({...x}));bs[i][key]=Number(input.value);change({bolts:bs});input.value=get().forge.bolts[i][key];});l.append(input);row.append(l);
   }
   const remove=element("button","Remove bolt "+(i+1),"quiet");remove.type="button";remove.disabled=bolts.length===1;
   remove.addEventListener("click",()=>{change({bolts:get().forge.bolts.filter((_,j)=>j!==i)});drawRows();add.focus();});row.append(remove);rows.append(row);
  });add.disabled=bolts.length>=K.MAX_BOLTS;
 }
 add.addEventListener("click",()=>{const bs=get().forge.bolts;if(bs.length>=K.MAX_BOLTS)return;change({bolts:[...bs,{yaw:0,pitch:0,delay:0}]});drawRows();rows.lastElementChild.querySelector("input").focus();});
 centre.addEventListener("click",()=>{change({bolts:[{yaw:0,pitch:0,delay:0}]});drawRows();});
 const range=element("section",null,"keys-forge-range"),canvas=element("canvas"),fire=element("button","Test volley"),note=element("p",null,"keys-small");
 canvas.width=600;canvas.height=330;canvas.setAttribute("role","img");canvas.setAttribute("aria-label","Your bolt pattern facing a target ten metres away");
 fire.type="button";fire.dataset.forgeFire="";note.setAttribute("role","status");range.append(element("h4","Test range · 10 metres"),canvas,fire,note);box.append(range);
 const ctx=canvas.getContext("2d");let frame=0,start=null,disposed=false,tested=false;
 function draw(now){
  if(disposed||!ctx)return;
  const shot=K.shots(get()),elapsed=start===null?Infinity:Math.max(0,((now??performance.now())-start)/1000);
  ctx.fillStyle="#0a131b";ctx.fillRect(0,0,600,330);
  ctx.strokeStyle="#223b48";ctx.lineWidth=1;
  for(let x=20;x<600;x+=40){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,330);ctx.stroke();}
  for(let y=5;y<330;y+=40){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(600,y);ctx.stroke();}
  ctx.strokeStyle="#88a5ac";for(const r of [18,38,60]){ctx.beginPath();ctx.arc(300,165,r,0,Math.PI*2);ctx.stroke();}
  const results=[];
  shot.bolts.forEach((b,i)=>{
   const pitch=b.pitch||0,forward=Math.cos(b.yaw)*Math.cos(pitch),arrival=b.delay+10/(shot.speed*forward);
   const x=300+Math.tan(b.yaw)*10*32,y=165-Math.tan(pitch)/Math.cos(b.yaw)*10*32;
   const visible=elapsed>=arrival;
   ctx.strokeStyle=get().colour;ctx.globalAlpha=visible?.7:.18;ctx.beginPath();ctx.moveTo(300,165);ctx.lineTo(x,y);ctx.stroke();
   ctx.fillStyle=get().colour;ctx.globalAlpha=visible?1:.3;ctx.beginPath();ctx.arc(x,y,visible?7:4,0,Math.PI*2);ctx.fill();
   ctx.fillStyle="#eef8ff";ctx.font="14px sans-serif";ctx.fillText(String(i+1),x+9,y-8);ctx.globalAlpha=1;
   results.push("Bolt "+(i+1)+": "+Math.round(arrival*1000)+" ms");
  });
  const progress=start!==null&&elapsed<1;
  note.textContent=tested?(progress?"Firing…":results.join(" · ")+". Pattern preview; terrain and moving targets change hits."):"Test your actual pattern without spending parts or changing a run.";
  if(start!==null&&!progress){start=null;fire.disabled=false;}
 }
 function tick(now){frame=0;if(disposed||!box.isConnected)return;if(document.hidden){start=null;fire.disabled=false;draw();return;}draw(now);if(start!==null)frame=requestAnimationFrame(tick);}
 fire.addEventListener("click",()=>{if(frame)cancelAnimationFrame(frame);tested=true;start=still?null:performance.now();fire.disabled=!still;draw();if(start!==null)frame=requestAnimationFrame(tick);});
 drawRows();draw();
 return ()=>{disposed=true;if(frame)cancelAnimationFrame(frame);frame=0;};
}
