const vm=require('vm'),fs=require('fs'),assert=require('assert');
let value='abc',pos=3,version=1;const events={};const data={solutions:{'sample-problem':'abcdef'}};
const model={getValue:()=>value,getOffsetAt:p=>p.column-1,getPositionAt:o=>({lineNumber:1,column:o+1}),getVersionId:()=>version};
const editor={hasTextFocus:()=>true,getModel:()=>model,getPosition:()=>model.getPositionAt(pos),getSelection:()=>({isEmpty:()=>true}),executeEdits:(source,edits)=>{for(const e of edits){const o=e.range.startColumn-1;value=value.slice(0,o)+e.text+value.slice(o);version++;}return true;},setPosition:p=>pos=p.column-1};
const context={console,setTimeout,clearTimeout,Map,WeakMap,Uint8Array,Float64Array,Date,cloneInto:v=>v,location:{hostname:'leetcode.com',pathname:'/problems/sample-problem/',href:'https://leetcode.com/problems/sample-problem/'},browser:{storage:{local:{get:async()=>data,set:async v=>Object.assign(data,v),remove:async()=>{}},onChanged:{addListener:()=>{}}}},document:{hidden:false,addEventListener:()=>{},querySelectorAll:()=>[]},window:{wrappedJSObject:{monaco:{editor:{getEditors:()=>[editor]}}},addEventListener:(name,fn)=>events[name]=fn}};
vm.createContext(context);vm.runInContext(fs.readFileSync(require('path').join(__dirname,'../extension/content.js'),'utf8'),context);
const key=(key,code=key)=>events.keydown({key,code,isTrusted:true,preventDefault(){},stopImmediatePropagation(){}});
const settle=()=>new Promise(r=>setTimeout(r,10));
(async()=>{key('F8');await settle();key('ArrowLeft');pos=2;await settle();key('Backspace');value='ac';pos=1;version++;await settle();key('x');assert.equal(value,'abc');assert.equal(pos,2);events.pointerdown();pos=3;events.pointerup();await settle();key('x');assert.equal(value,'abcd');key('Escape');key('x');assert.equal(value,'abcd');console.log('Passed: arrow movement, deletion/replay, click reposition, Escape disable.');})().catch(e=>{console.error(e);process.exitCode=1;});

const source=fs.readFileSync(require('path').join(__dirname,'../extension/content.js'),'utf8');
const keys={};vm.createContext(keys);vm.runInContext(source.slice(source.indexOf('function nextEnd'),source.indexOf('let active=')),keys);
assert.equal(keys.nextEnd('a b',1,'x'),2);
assert.equal(keys.nextEnd('a b',2,'x'),3);
assert.equal(keys.nextEnd('a\n    b',1,'x'),6);
assert.equal(keys.nextEnd('a\n\nb',1,'x'),2);
assert.equal(keys.nextEnd('😀',0,'x'),2);
console.log('Passed: one key per space, newline indentation, blank lines and Unicode.');
