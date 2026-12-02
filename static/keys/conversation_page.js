// Authored conversations and personal favours. No model, network call or new save key.
import {portrait} from "./story_page.js";
const Crew=globalThis.SebKeysCrew;
export function createConversation({story,progress,near,hold,release}){
 const el=id=>document.getElementById(id),box=el("keys-conversation"),prompt=el("keys-talk"),tracker=el("keys-crew-tracker");
 if(!box||!prompt||!story||!Crew)return null;
 let person=null,answer="",topic="",behind=[],opener=null,lastJobs=0,tracked=null,promptId="";
 const button=(label,id,fn)=>{const b=document.createElement("button");b.type="button";b.className="quiet";b.textContent=label;b.dataset.conversation=id;b.addEventListener("click",fn);return b;};
 function refreshJobs(force=false){
  const now=performance.now();if(!force&&now-lastJobs<1000)return;lastJobs=now;
  tracked=story.jobs().find(j=>j.tracked&&j.state!=="done")||null;
  const text=tracked?(tracked.state==="ready"?"Favour ready · Return to "+Crew.byId(tracked.owner).name:tracked.task.split(", then")[0]+" · "+tracked.progress+" / "+tracked.goal):"";
  tracker.hidden=!text;if(tracker.textContent!==text)tracker.textContent=text;
 }
 function update(){
  const candidate=!person?near():null,id=candidate?.id||"";
  if(id!==promptId){promptId=id;prompt.hidden=!id;prompt.textContent=id?"Talk to "+candidate.name+" · E / ✕":"";}
  refreshJobs();
 }
 function render(focus){
  const p=Crew.byId(person);if(!p)return;
  el("keys-conversation-face").innerHTML=portrait(p.from?person:"folk",64);
  el("keys-conversation-name").textContent=p.name;
  el("keys-conversation-answer").textContent=answer;
  const choices=el("keys-conversation-choices");choices.replaceChildren();
  for(const t of Crew.topics(person)){const b=button(t.label,t.id,()=>{topic=t.id;answer=t.text;render(t.id);});b.setAttribute("aria-pressed",String(topic===t.id));choices.append(b);}
  const j=story.jobs().find(j=>j.owner===person),job=el("keys-conversation-job");job.replaceChildren();
  if(j&&j.state!=="locked"){
   const title=document.createElement("h3"),text=document.createElement("p");title.textContent=j.title;
   text.textContent=j.state==="available"?j.offer+" "+j.task:j.state==="done"?j.thanks:j.task+" "+j.progress+" / "+j.goal+(j.state==="ready"?" · Ready to report.":"");
   job.append(title,text);
   if(j.state==="available")job.append(button("I'll help","accept",()=>act(()=>story.acceptJob(j.id,person),"Accepted. Only missions finished from now on count.","accept")));
   else if(j.state==="ready")job.append(button("Report back","turn-in",()=>act(()=>story.turnInJob(j.id,person),j.thanks,"turn-in")));
   else if(j.state==="active")job.append(button(j.tracked?"Tracking this favour":"Track this favour","track",()=>act(()=>story.trackJob(j.id),"The task is on your flight display.","track")));
   else{const done=document.createElement("p");done.className="keys-favour-complete";done.textContent="Favour complete · recorded in your logbook";job.append(done);}
  }
  if(focus)(box.querySelector('[data-conversation="'+focus+'"]')||el("keys-conversation-close")).focus({preventScroll:true});
 }
 function act(fn,message,focus){
  const result=fn();el("keys-conversation-status").textContent=result.saved?message:"This browser couldn't save the change. Your favour hasn't changed.";
  refreshJobs(true);render(focus);
 }
 function open(id){
  // Every entry path rechecks proximity and the actual roster; callers cannot open somebody across a wall.
  const candidate=near();if(person||!candidate||candidate.id!==id||!Crew.byId(id))return false;
  opener=document.activeElement;person=id;topic="";
  const line=Crew.talk(id,progress(),story.talked(),story.view().pilot);
  answer=line?.text||"Good to see you.";if(line)story.talk(line.key);
  hold();
  behind=[...box.parentElement.children].filter(n=>n!==box&&!n.inert);for(const n of behind)n.inert=true;
  prompt.hidden=true;promptId="";box.hidden=false;el("keys-conversation-status").textContent="";
  render();el("keys-conversation-close").focus({preventScroll:true});return true;
 }
 function close(){
  if(!person)return;person=null;box.hidden=true;
  for(const n of behind)n.inert=false;behind=[];release();
  if(opener?.isConnected&&!opener.hidden)opener.focus({preventScroll:true});else el("keys-canvas").focus({preventScroll:true});
  update();
 }
 prompt.addEventListener("click",()=>{const c=near();if(c)open(c.id);});
 el("keys-conversation-close").addEventListener("click",close);
 box.addEventListener("keydown",e=>{if(e.key==="Escape"){e.preventDefault();e.stopPropagation();close();}});
 addEventListener("storage",e=>{if(e.key===null||e.key?.endsWith("story")){refreshJobs(true);if(person)render();}});
 refreshJobs(true);
 return {open,close,update,isOpen:()=>!!person,view:()=>({person,topic,answer,tracked:tracked?{...tracked}:null})};
}
