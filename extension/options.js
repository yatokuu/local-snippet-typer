
const $=id=>document.getElementById(id);
const example={};
function validate(v){if(!v||typeof v!=="object"||Array.isArray(v)||Object.entries(v).some(([k,s])=>!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(k)||typeof s!=="string"))throw Error("Use problem slugs as keys and code strings as values.");return v;}
function status(s){$("status").textContent=s;}
async function reset(){const d=await browser.storage.local.get(null);await browser.storage.local.remove(Object.keys(d).filter(k=>k.startsWith("progress:")));}
$("save").onclick=async()=>{try{const snippets=validate(JSON.parse($("data").value));await browser.storage.local.set({snippets});await reset();status("Saved. Progress reset; editor text was not erased.");}catch(e){status(e.message);}};
$("reset").onclick=async()=>{await reset();status("Progress reset. Existing editor text was not erased.");};
$("backup").onclick=async()=>{try{const d={snippets:validate(JSON.parse($("data").value)),solutions:validate((await browser.storage.local.get("solutions")).solutions||{})};const url=URL.createObjectURL(new Blob([JSON.stringify(d,null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="snippets.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch(e){status(e.message);}};
$("import").onchange=async()=>{try{const raw=JSON.parse(await $("import").files[0].text());const snippets=validate(raw.snippets||raw);const solutions=validate(raw.snippets?(raw.solutions||{}):{});await browser.storage.local.set({snippets,solutions});await reset();$("data").value=JSON.stringify(snippets,null,2);status("Backup imported.");}catch(e){status(e.message);}};
(async()=>{const d=await browser.storage.local.get("snippets");if(!d.snippets)await browser.storage.local.set({snippets:example});$("data").value=JSON.stringify(d.snippets||example,null,2);})();

function fullSlug(){const s=$("fullslug").value.trim();const m=s.match(/leetcode\.com\/problems\/([^/?#]+)/);const key=s.includes("programiz.com/python-programming/online-compiler")?"programiz-python":/^https:\/\/sqliteonline\.com(?:[/?#]|$)/.test(s)?"sqliteonline":m?m[1]:s;if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(key))throw Error("Enter a LeetCode URL or slug, a Programiz Python URL, sqliteonline, or programiz-python.");return key;}
$("loadfull").onclick=async()=>{try{const k=fullSlug();const d=await browser.storage.local.get("solutions");$("fullcode").value=d.solutions?.[k]||"";$("fullstatus").textContent=$("fullcode").value?"Loaded.":"No complete solution saved.";}catch(e){$("fullstatus").textContent=e.message;}};
$("savefull").onclick=async()=>{try{const k=fullSlug();if(!$("fullcode").value)throw Error("Paste the entire correct solution first.");const d=await browser.storage.local.get("solutions");const solutions=d.solutions||{};solutions[k]=$("fullcode").value.replace(/\r\n?/g,"\n");await browser.storage.local.set({solutions});await reset();$("fullstatus").textContent="Complete solution saved. Detection enabled for "+k;}catch(e){$("fullstatus").textContent=e.message;}};
$("removefull").onclick=async()=>{try{const k=fullSlug();const d=await browser.storage.local.get("solutions");const solutions=d.solutions||{};delete solutions[k];await browser.storage.local.set({solutions});$("fullstatus").textContent="Removed. Fixed snippet mode restored.";}catch(e){$("fullstatus").textContent=e.message;}};

async function refreshFullList(){
 const d=await browser.storage.local.get("solutions");
 const select=$("savedfull"),previous=select.value;
 select.replaceChildren();
 const first=document.createElement("option");first.value="";first.textContent="Choose a saved problem";select.append(first);
 for(const k of Object.keys(d.solutions||{}).sort()){
   const option=document.createElement("option");option.value=k;option.textContent=k;select.append(option);
 }
 select.value=previous;
}
$("refreshfull").onclick=refreshFullList;
$("savedfull").onchange=()=>{if($("savedfull").value){$("fullslug").value=$("savedfull").value;$("loadfull").click();}};
$("diagnose").onclick=async()=>{
 const d=await browser.storage.local.get(["lastActivation","lastPageLoad","solutions","snippets"]);
 $("diagnostic").textContent=JSON.stringify({
   lastPageLoad:d.lastPageLoad||"No coding page loaded this version yet. Refresh the coding page.",
   savedCompleteSolutions:Object.keys(d.solutions||{}).sort(),
   savedSnippets:Object.keys(d.snippets||{}).sort(),
   lastActivation:d.lastActivation||"No shortcut received yet. Refresh the LeetCode or SQLiteOnline tab after updating."
 },null,2);
};
browser.storage.onChanged.addListener((changes,area)=>{if(area==="local"&&changes.solutions)refreshFullList();});
refreshFullList();
