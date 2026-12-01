
(()=>{
// Align deletion-only changes, preferring the fewest separate missing runs.
function findGaps(current,target){
 const n=current.length,d=target.length-n;
 if(d<=0)return current===target?[]:null;
 let check=0;
 for(let j=0;j<target.length&&check<n;j++)if(target[j]===current[check])check++;
 if(check!==n)return null;
 const width=d+1,cells=(n+1)*width;
 if(cells>16000000)throw Error("Comparison too large; restore part of the code and try again.");
 const trace=new Uint8Array(cells),INF=1e9;
 let prevM=new Float64Array(width).fill(INF),prevD=new Float64Array(width).fill(INF);
 for(let i=0;i<=n;i++){
   const m=new Float64Array(width).fill(INF),del=new Float64Array(width).fill(INF);
   for(let k=0;k<=d;k++){
     const cell=i*width+k;
     if(i===0&&k===0)m[k]=0;
     if(i>0&&current[i-1]===target[i+k-1]){
       if(prevM[k]<=prevD[k])m[k]=prevM[k];
       else {m[k]=prevD[k];trace[cell]|=1;}
     }
     if(k>0){
       if(del[k-1]<=m[k-1]+1){del[k]=del[k-1];trace[cell]|=2;}
       else del[k]=m[k-1]+1;
     }
   }
   prevM=m;prevD=del;
 }
 let i=n,k=d,state=prevM[d]<=prevD[d]?0:1;
 const deleted=[];
 while(i>0||k>0){
   const bits=trace[i*width+k];
   if(state===0){state=bits&1?1:0;i--;}
   else {deleted.push({offset:i,char:target[i+k-1]});state=bits&2?1:0;k--;}
 }
 deleted.reverse();
 const gaps=[];
 for(const item of deleted){
   const last=gaps[gaps.length-1];
   if(last&&last.offset===item.offset)last.text+=item.char;
   else gaps.push({offset:item.offset,text:item.char});
 }
 return gaps;
}
function findGap(current,target,offset){
 const gaps=findGaps(current,target);
 return gaps?.find(gap=>gap.offset===offset)||null;
}
function nextEnd(text,index,key){
 if(index>=text.length)return index;
 // Every ordinary key advances one saved character, including a space.
 // A newline includes only its indentation; blank lines need another key.
 if(text[index]==="\n"){
   let end=index+1;
   while(end<text.length&&(text[end]===" "||text[end]==="\t"))end++;
   return end;
 }
 return index+(text.codePointAt(index)>65535?2:1);
}
let active=null,busy=false,activationEpoch=0,deletionTimer=null,deletionResume=false,armed=false;
browser.storage.local.set({lastPageLoad:{url:location.href,time:new Date().toISOString(),version:"0.9.5"}}).catch(console.error);
const sessions=new Map();
const slug=()=>location.hostname==="www.programiz.com"?"programiz-python":location.hostname==="sqliteonline.com"?"sqliteonline":location.pathname.match(/^\/problems\/([^/]+)/)?.[1];
function tell(message,details={}){
 browser.storage.local.set({lastActivation:{
   problem:slug()||null,url:location.href,time:new Date().toISOString(),
   message,...details
 }}).catch(console.error);
}
function save(s){sessions.set(s.slug,{text:s.text,index:s.index});browser.storage.local.set({["progress:"+s.slug]:{text:s.text,index:s.index}}).catch(console.error);}
function pause(disarm=true){if(disarm)armed=false;clearTimeout(deletionTimer);deletionTimer=null;deletionResume=false;activationEpoch++;if(active){save(active);active=null;}}
const codeMirrorAdapters=new WeakMap();
function codeMirrorAdapter(cm){
 if(codeMirrorAdapters.has(cm))return codeMirrorAdapters.get(cm);
 const pagePos=p=>cloneInto({line:p.lineNumber-1,ch:p.column-1},window);
 const editorPos=p=>({lineNumber:p.line+1,column:p.ch+1});
 const model={
   getValue:()=>cm.getValue(),
   getOffsetAt:p=>cm.indexFromPos(pagePos(p)),
   getPositionAt:offset=>editorPos(cm.posFromIndex(offset)),
   getVersionId:()=>cm.getDoc().changeGeneration()
 };
 const adapter={
   hasTextFocus:()=>cm.hasFocus(),
   getModel:()=>model,
   getPosition:()=>editorPos(cm.getCursor()),
   getSelection:()=>({isEmpty:()=>!cm.somethingSelected()&&cm.listSelections().length===1}),
   setPosition:p=>cm.setCursor(pagePos(p)),
   executeEdits:(source,edits)=>{
     for(const edit of edits){
       const r=edit.range;
       cm.replaceRange(edit.text,pagePos({lineNumber:r.startLineNumber,column:r.startColumn}),
         pagePos({lineNumber:r.endLineNumber,column:r.endColumn}),source);
     }
     return true;
   }
 };
 codeMirrorAdapters.set(cm,adapter);
 return adapter;
}
const cm6Adapters=new WeakMap();
function cm6Adapter(view){
 if(cm6Adapters.has(view))return cm6Adapters.get(view);
 const offset=p=>view.state.doc.line(p.lineNumber).from+p.column-1;
 const position=o=>{const line=view.state.doc.lineAt(o);return {lineNumber:line.number,column:o-line.from+1};};
 const model={getValue:()=>view.state.doc.toString(),getOffsetAt:offset,getPositionAt:position,getVersionId:()=>view.state.doc};
 const adapter={hasTextFocus:()=>view.hasFocus,getModel:()=>model,
 getPosition:()=>position(view.state.selection.main.head),
 getSelection:()=>({isEmpty:()=>view.state.selection.ranges.length===1&&view.state.selection.main.empty}),
 setPosition:p=>view.dispatch(cloneInto({selection:{anchor:offset(p)}},window)),
 executeEdits:(source,edits)=>{for(const edit of edits){const r=edit.range;
 view.dispatch(cloneInto({changes:{from:offset({lineNumber:r.startLineNumber,column:r.startColumn}),to:offset({lineNumber:r.endLineNumber,column:r.endColumn}),insert:edit.text}},window));}return true;}};
 cm6Adapters.set(view,adapter);return adapter;
}
function editor(){
 const w=window.wrappedJSObject;
 if(location.hostname==="www.programiz.com"){
   for(const element of document.querySelectorAll(".cm-content")){
     const node=element.wrappedJSObject;
     let tile=node.cmTile||node.cmView;
     while(tile?.parent)tile=tile.parent;
     const view=tile?.view;
     if(view?.hasFocus)return cm6Adapter(view);
   }
 }

 if(location.hostname==="sqliteonline.com"){
   for(const element of document.querySelectorAll(".CodeMirror")){
     const cm=element.wrappedJSObject?.CodeMirror;
     if(cm?.hasFocus())return codeMirrorAdapter(cm);
   }
   return;
 }
 let api=w.monaco?.editor;
 if(!api&&typeof w.require==="function"){
   try{api=w.require("vs/editor/editor.main")?.editor;}catch{}
 }
 return Array.from(api?.getEditors?.()||[]).find(e=>e.hasTextFocus()&&e.getModel());
}
async function toggle(reposition=false){
 if(armed&&!reposition){pause();tell("Paused");return;}
 const key=slug();
 if(!key)return;
 if(active){
   const sameProblem=active.slug===key && active.e.hasTextFocus() && active.e.getModel()===active.model;
   pause();
   if(sameProblem){tell("Paused");return;}
 }
 if(busy)return;busy=true;
 const epoch=activationEpoch;
 try{
 const e=editor();if(!e){tell("Editor API unavailable; typing stays normal.");return;}
 const d=await browser.storage.local.get(["snippets","solutions","progress:"+key]);
 if(epoch!==activationEpoch||document.hidden||slug()!==key||!e.hasTextFocus()){
   tell("Activation cancelled: focus or problem changed.");return;
 }
 let text=d.snippets?.[key];
 const model=e.getModel();
 const full=d.solutions?.[key];
 let detected=false;
 if(typeof full==="string"&&full.length){
   const current=model.getValue().replace(/\r\n?/g,"\n"),target=full.replace(/\r\n?/g,"\n");
   const cursor=model.getOffsetAt(e.getPosition());
   let gaps=findGaps(current,target);
   let gap=gaps?.find(item=>item.offset===cursor);
   // Starter templates can differ only in whitespace. Match non-whitespace text
   // on either side of the cursor without replacing any existing editor text.
   if(!gap){
     const left=current.slice(0,cursor),right=current.slice(cursor);
     const compact=t=>t.replace(/\blist(?=\s*\[)/g,"List").replace(/\s/g,"");
     const a=compact(left),b=compact(right),t=compact(target);
     if(t.startsWith(a)&&t.endsWith(b)&&a.length+b.length<t.length){
       let start=0,count=0;
       while(start<target.length&&count<a.length){if(!/\s/.test(target[start]))count++;start++;}
       let end=target.length;count=0;
       while(end>start&&count<b.length){end--;if(!/\s/.test(target[end]))count++;}
       let missing=target.slice(start,end);
       const trailing=left.match(/\s*$/)[0];
       if(trailing&&missing.startsWith(trailing))missing=missing.slice(trailing.length);
       const leading=right.match(/^\s*/)[0];
       if(leading&&missing.endsWith(leading))missing=missing.slice(0,-leading.length);
       if(missing)gap={offset:cursor,text:missing};
     }
   }
   if(!gap){
     const offset=model.getOffsetAt(e.getPosition());
     const size=target.length-current.length;
     const prefixMatches=current.slice(0,offset)===target.slice(0,offset);
     const suffixMatches=size>0&&current.slice(offset)===target.slice(offset+size);
     tell(current===target?"The editor already matches the saved solution.":
       gaps===null?"Editor contains changes other than deletions; restore those edits first.":
       "Place the cursor at a missing section, then activate again.",{
       mode:"complete solution",savedCharacters:target.length,
       editorCharacters:current.length,cursorOffset:offset,prefixMatches,suffixMatches,
       missingSections:gaps?.length||0,missingOffsets:gaps?.map(item=>item.offset)||[]
     });return;
   }
   // The cursor is placed manually: require it at the detected deletion.
   if(model.getOffsetAt(e.getPosition())!==gap.offset)return;
   text=gap.text;detected=true;
 }if(!text){tell("No solution or snippet saved for this problem.",{
   savedProblems:Object.keys(d.solutions||{}),savedSnippets:Object.keys(d.snippets||{})
 });return;}
 if(document.hidden||slug()!==key||!e.hasTextFocus())return;
 if(!e.getSelection().isEmpty()){tell("Place one cursor without selecting text.");return;}
 const old=sessions.get(key)||d["progress:"+key];const index=!detected&&old?.text===text?old.index:0;
 if(index>=text.length){tell("Finished. Control + Option + R resets progress.");return;}
 armed=true;
 active={slug:key,e,model,text,index,offset:model.getOffsetAt(e.getPosition()),version:model.getVersionId()};tell("Ready",{mode:detected?"complete solution":"fixed snippet",charactersRemaining:text.length-index});
 }catch(err){pause();tell(err.message);}finally{busy=false;}
}
function followCursor(){
 if(!armed)return;
 pause(false);
 deletionResume=true;
 deletionTimer=setTimeout(()=>{
   deletionTimer=null;deletionResume=false;
   if(armed&&!document.hidden&&editor())toggle(true);
   else pause();
 },0);
}
window.addEventListener("keydown",ev=>{
 if(!ev.isTrusted)return;
 if(active&&active.slug!==slug())pause();
 if(ev.code==="F8"||(ev.altKey&&ev.shiftKey&&!ev.ctrlKey&&!ev.metaKey&&ev.code==="KeyW")||(ev.ctrlKey&&ev.altKey&&!ev.metaKey&&ev.code==="KeyW")){ev.preventDefault();ev.stopImmediatePropagation();toggle();return;}
 if(ev.ctrlKey&&ev.altKey&&!ev.metaKey&&ev.code==="KeyR"){ev.preventDefault();ev.stopImmediatePropagation();pause();sessions.delete(slug());browser.storage.local.remove("progress:"+slug());tell("Progress reset");return;}
 if(ev.key==="Escape"&&armed){ev.preventDefault();ev.stopImmediatePropagation();pause();return;}
 if(armed&&["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Home","End","PageUp","PageDown"].includes(ev.key)){
   followCursor();return;
 }
 if(["Backspace","Delete"].includes(ev.key)&&armed){
   // Let the editor perform deletion, then compare its new contents at its new cursor.
   followCursor();
   return;
 }
 if(!active)return;
 if(ev.key==="Escape"){ev.preventDefault();ev.stopImmediatePropagation();pause();return;}
 const s=active;
 if(s.slug!==slug()||!s.e.hasTextFocus()||s.e.getModel()!==s.model||s.model.getVersionId()!==s.version||s.model.getOffsetAt(s.e.getPosition())!==s.offset){pause();return;}
 if(ev.ctrlKey||ev.metaKey||ev.altKey){pause();return;}
 if(ev.key==="Shift"||ev.key==="CapsLock")return;
 if(ev.key.length!==1&&!["Enter","Tab"].includes(ev.key)){pause();return;}
 ev.preventDefault();ev.stopImmediatePropagation();
 if(ev.isComposing){pause();return;}
 try{
 const end=nextEnd(s.text,s.index,ev.key);
 if(end===s.index)return;
 const text=s.text.slice(s.index,end),p=s.model.getPositionAt(s.offset);
 const edits=cloneInto([{range:{startLineNumber:p.lineNumber,startColumn:p.column,endLineNumber:p.lineNumber,endColumn:p.column},text,forceMoveMarkers:true}],window);
 if(!s.e.executeEdits("snippet-typer",edits))throw Error("Insertion rejected");
 s.offset+=text.length;s.index=end;
 const pos=s.model.getPositionAt(s.offset);s.e.setPosition(cloneInto({lineNumber:pos.lineNumber,column:pos.column},window));s.version=s.model.getVersionId();save(s);
 if(s.index>=s.text.length){pause(false);tell("Section finished. Replay remains enabled: move to another gap and keep typing.");}
 }catch(err){pause();tell("Paused: "+err.message);}
},true);
window.addEventListener("blur",ev=>{if(ev.target===window)pause();},true);
window.addEventListener("pointerdown",()=>{if(armed)pause(false);},true);
window.addEventListener("pointerup",()=>{if(armed)followCursor();},true);
document.addEventListener("visibilitychange",()=>{if(document.hidden)pause();});
browser.storage.onChanged.addListener((changes,area)=>{if(area!=="local")return;if(changes.snippets||changes.solutions){pause();sessions.clear();}for(const [k,v]of Object.entries(changes)){if(k.startsWith("progress:")&&!v.newValue){if(active?.slug===k.slice(9))active=null;sessions.delete(k.slice(9));}}});
})();
