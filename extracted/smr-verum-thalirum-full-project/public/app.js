// Firebase is loaded only when Cloud Sync is explicitly connected.
let initializeApp, getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged;
let getFirestore, collection, doc, setDoc, deleteDoc, onSnapshot;
let firebaseModulesLoaded=false;
async function loadFirebaseModules(){
 if(firebaseModulesLoaded)return;
 const [appMod,authMod,storeMod]=await Promise.all([
  import("https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js"),
  import("https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js"),
  import("https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js")
 ]);
 ({initializeApp}=appMod);
 ({getAuth,createUserWithEmailAndPassword,signInWithEmailAndPassword,signOut,onAuthStateChanged}=authMod);
 ({getFirestore,collection,doc,setDoc,deleteDoc,onSnapshot}=storeMod);
 firebaseModulesLoaded=true;
}

const $=id=>document.getElementById(id);
let people=[], db=null, auth=null, unsubscribe=null, cloud=false, user=null, siblingSelection=[], branchRootId="";
let customEvents=JSON.parse(localStorage.getItem("ourFamilyCustomEvents")||"[]");
let familyAlbum=JSON.parse(localStorage.getItem("ourFamilyAlbum")||"[]");if(!Array.isArray(familyAlbum))familyAlbum=[];
let familyTimeline=JSON.parse(localStorage.getItem("ourFamilyTimeline")||"[]");if(!Array.isArray(familyTimeline))familyTimeline=[];
if(!Array.isArray(customEvents))customEvents=[];
const demo=[{"id":"p1","livingStatus":"Deceased","name":"Shahul Hameed","nickname":"","gender":"Male","father":"02192197-524c-40cb-8bc4-f730696cd47f","mother":"cdda8863-b6e5-440a-b4fa-e40c16b22df5","spouse":"p2","siblings":["852c932a-0216-4eac-b375-c0d81ace52bd"],"weddingDate":"","birth":"","death":"","photo":"","notes":""},{"id":"p2","livingStatus":"Deceased","relationship":"Daughter","name":"Fathima Beevi","nickname":"","gender":"Female","father":"9ba746fa-06a1-4dc5-9da0-693c8278154d","mother":"e941c7b8-7c2f-45a0-8355-776ee0380a37","spouse":"p1","siblings":["p10","p3","3facfc2b-4282-469e-8639-aa18987021fd","b7c656f9-fc37-4bfc-91cf-26e07fdcf4c4","17ab43c8-5284-450d-a37d-eda1f7f3eb9a","1703e849-87b9-44a1-be77-5bc4aafeebe0","c463dbe1-007e-4582-99ae-33ff66685091","04ea1bc2-f718-4a32-8b18-e9afe169a5e9"],"weddingDate":"","birth":"","death":"","photo":"","notes":"Mother"},{"id":"p3","livingStatus":"Living","relationship":"Son","name":"Ismail Rawther","nickname":"","gender":"Male","father":"9ba746fa-06a1-4dc5-9da0-693c8278154d","mother":"e941c7b8-7c2f-45a0-8355-776ee0380a37","spouse":"","siblings":["p2","p10","3facfc2b-4282-469e-8639-aa18987021fd","b7c656f9-fc37-4bfc-91cf-26e07fdcf4c4","17ab43c8-5284-450d-a37d-eda1f7f3eb9a","1703e849-87b9-44a1-be77-5bc4aafeebe0","c463dbe1-007e-4582-99ae-33ff66685091","04ea1bc2-f718-4a32-8b18-e9afe169a5e9"],"weddingDate":"","birth":"","death":"","photo":"","notes":""},{"id":"p4","livingStatus":"Living","relationship":"Son","name":"Abdul Jaleel","nickname":"","gender":"Male","father":"p1","mother":"p2","spouse":"p6","siblings":["p5"],"weddingDate":"","birth":"","death":"","photo":"","notes":""},{"id":"p5","livingStatus":"Living","relationship":"Daughter","name":"Sabira beevi","nickname":"","gender":"Female","father":"p1","mother":"p2","spouse":"e6da39b6-3a4e-40d3-a824-56557f23f6d8","siblings":["p4"],"weddingDate":"","birth":"","death":"","photo":"","notes":""},{"id":"p6","livingStatus":"Living","relationship":"Wife","name":"Jaleela Beevi","nickname":"","gender":"Female","father":"","mother":"","spouse":"p4","siblings":[],"weddingDate":"","birth":"","death":"","photo":"","notes":""},{"id":"p7","livingStatus":"Living","relationship":"Son","name":"Sameer A","nickname":"","gender":"Male","father":"p4","mother":"p6","spouse":"p9","siblings":["p8"],"weddingDate":"","birth":"","death":"","photo":"","notes":"Granddaughter"},{"id":"p8","livingStatus":"Living","relationship":"Daughter","name":"Sajin Beegom A J","nickname":"","gender":"Female","father":"p4","mother":"p6","spouse":"","siblings":["p7"],"weddingDate":"","birth":"","death":"","photo":"","notes":""},{"id":"p9","livingStatus":"Living","relationship":"Wife","name":"Ameena S S","nickname":"","gender":"Female","father":"","mother":"","spouse":"p7","siblings":[],"weddingDate":"","birth":"","death":"","photo":"","notes":""},{"id":"p10","livingStatus":"Living","relationship":"Daughter","name":"Rahuma","nickname":"","gender":"Female","father":"9ba746fa-06a1-4dc5-9da0-693c8278154d","mother":"e941c7b8-7c2f-45a0-8355-776ee0380a37","spouse":"","siblings":["p2","p3","3facfc2b-4282-469e-8639-aa18987021fd","b7c656f9-fc37-4bfc-91cf-26e07fdcf4c4","17ab43c8-5284-450d-a37d-eda1f7f3eb9a","1703e849-87b9-44a1-be77-5bc4aafeebe0","c463dbe1-007e-4582-99ae-33ff66685091","04ea1bc2-f718-4a32-8b18-e9afe169a5e9"],"weddingDate":"","birth":"","death":"","photo":"","notes":""},{"id":"959dbd0d-fa63-47cd-aa94-48f10b645ab7","livingStatus":"Living","relationship":"Daughter","name":"Ayra Ishal S","nickname":"","gender":"Female","father":"p7","mother":"p9","spouse":"","siblings":["1395cc2d-1b07-4622-b954-1f74a249f852"],"weddingDate":"","birth":"","death":"","photo":"","notes":""},{"id":"1395cc2d-1b07-4622-b954-1f74a249f852","livingStatus":"Living","relationship":"Daughter","name":"Nyra Ishal","nickname":"","gender":"Female","father":"p7","mother":"p9","spouse":"","siblings":["959dbd0d-fa63-47cd-aa94-48f10b645ab7"],"weddingDate":"","birth":"","death":"","photo":"","notes":""},{"id":"e6da39b6-3a4e-40d3-a824-56557f23f6d8","livingStatus":"Living","relationship":"Husband","name":"Kais","nickname":"","gender":"Male","father":"","mother":"","spouse":"p5","siblings":[],"weddingDate":"","birth":"","death":"","photo":"","notes":""},{"id":"9ba746fa-06a1-4dc5-9da0-693c8278154d","livingStatus":"Deceased","name":"Father 1","nickname":"","gender":"Male","father":"","mother":"","spouse":"e941c7b8-7c2f-45a0-8355-776ee0380a37","siblings":[],"weddingDate":"","birth":"","death":"","photo":"","notes":""},{"id":"e941c7b8-7c2f-45a0-8355-776ee0380a37","livingStatus":"Deceased","name":"Mother 1","nickname":"","gender":"Female","father":"","mother":"","spouse":"9ba746fa-06a1-4dc5-9da0-693c8278154d","siblings":[],"weddingDate":"","birth":"","death":"","photo":"","notes":""},{"id":"3facfc2b-4282-469e-8639-aa18987021fd","livingStatus":"Deceased","relationship":"Son","name":"Ahammad Khani Rawther","nickname":"","gender":"Male","father":"9ba746fa-06a1-4dc5-9da0-693c8278154d","mother":"e941c7b8-7c2f-45a0-8355-776ee0380a37","spouse":"852c932a-0216-4eac-b375-c0d81ace52bd","siblings":["p3","p2","p10","b7c656f9-fc37-4bfc-91cf-26e07fdcf4c4","17ab43c8-5284-450d-a37d-eda1f7f3eb9a","1703e849-87b9-44a1-be77-5bc4aafeebe0","c463dbe1-007e-4582-99ae-33ff66685091","04ea1bc2-f718-4a32-8b18-e9afe169a5e9"],"weddingDate":"","birth":"","death":"","photo":"","notes":""},{"id":"17ab43c8-5284-450d-a37d-eda1f7f3eb9a","livingStatus":"Deceased","relationship":"Son","name":"Pareeth Rawther","nickname":"","gender":"Male","father":"9ba746fa-06a1-4dc5-9da0-693c8278154d","mother":"e941c7b8-7c2f-45a0-8355-776ee0380a37","spouse":"","siblings":["p2","p3","p10","3facfc2b-4282-469e-8639-aa18987021fd","b7c656f9-fc37-4bfc-91cf-26e07fdcf4c4","1703e849-87b9-44a1-be77-5bc4aafeebe0","c463dbe1-007e-4582-99ae-33ff66685091","04ea1bc2-f718-4a32-8b18-e9afe169a5e9"],"weddingDate":"","birth":"","death":"","photo":"","notes":""},{"id":"b7c656f9-fc37-4bfc-91cf-26e07fdcf4c4","livingStatus":"Living","relationship":"Son","name":"Haneefa Rawther","nickname":"","gender":"Male","father":"9ba746fa-06a1-4dc5-9da0-693c8278154d","mother":"e941c7b8-7c2f-45a0-8355-776ee0380a37","spouse":"","siblings":["p2","p3","p10","3facfc2b-4282-469e-8639-aa18987021fd","17ab43c8-5284-450d-a37d-eda1f7f3eb9a","1703e849-87b9-44a1-be77-5bc4aafeebe0","c463dbe1-007e-4582-99ae-33ff66685091","04ea1bc2-f718-4a32-8b18-e9afe169a5e9"],"weddingDate":"","birth":"","death":"","photo":"","notes":""},{"id":"1703e849-87b9-44a1-be77-5bc4aafeebe0","livingStatus":"Deceased","relationship":"Son","name":"Cycle Nanna","nickname":"","gender":"Male","father":"9ba746fa-06a1-4dc5-9da0-693c8278154d","mother":"e941c7b8-7c2f-45a0-8355-776ee0380a37","spouse":"","siblings":["p2","p3","p10","3facfc2b-4282-469e-8639-aa18987021fd","17ab43c8-5284-450d-a37d-eda1f7f3eb9a","b7c656f9-fc37-4bfc-91cf-26e07fdcf4c4","c463dbe1-007e-4582-99ae-33ff66685091","04ea1bc2-f718-4a32-8b18-e9afe169a5e9"],"weddingDate":"","birth":"","death":"","photo":"","notes":""},{"id":"c463dbe1-007e-4582-99ae-33ff66685091","livingStatus":"Deceased","relationship":"Daughter","name":"Aysha thadikadu","nickname":"","gender":"Female","father":"9ba746fa-06a1-4dc5-9da0-693c8278154d","mother":"e941c7b8-7c2f-45a0-8355-776ee0380a37","spouse":"","siblings":["p2","p3","p10","3facfc2b-4282-469e-8639-aa18987021fd","17ab43c8-5284-450d-a37d-eda1f7f3eb9a","b7c656f9-fc37-4bfc-91cf-26e07fdcf4c4","1703e849-87b9-44a1-be77-5bc4aafeebe0","04ea1bc2-f718-4a32-8b18-e9afe169a5e9"],"weddingDate":"","birth":"","death":"","photo":"","notes":""},{"id":"04ea1bc2-f718-4a32-8b18-e9afe169a5e9","livingStatus":"Deceased","relationship":"Daughter","name":"Mariyam Beevi","nickname":"","gender":"Female","father":"9ba746fa-06a1-4dc5-9da0-693c8278154d","mother":"e941c7b8-7c2f-45a0-8355-776ee0380a37","spouse":"","siblings":["p2","p3","p10","3facfc2b-4282-469e-8639-aa18987021fd","17ab43c8-5284-450d-a37d-eda1f7f3eb9a","b7c656f9-fc37-4bfc-91cf-26e07fdcf4c4","1703e849-87b9-44a1-be77-5bc4aafeebe0","c463dbe1-007e-4582-99ae-33ff66685091"],"weddingDate":"","birth":"","death":"","photo":"","notes":""},{"id":"852c932a-0216-4eac-b375-c0d81ace52bd","livingStatus":"Deceased","name":"Sulaikha Beevi","nickname":"","gender":"Female","father":"02192197-524c-40cb-8bc4-f730696cd47f","mother":"cdda8863-b6e5-440a-b4fa-e40c16b22df5","spouse":"3facfc2b-4282-469e-8639-aa18987021fd","siblings":["p1"],"weddingDate":"","birth":"","death":"","photo":"","notes":""},{"id":"02192197-524c-40cb-8bc4-f730696cd47f","livingStatus":"Deceased","name":"Father 2","nickname":"","gender":"Male","father":"","mother":"","spouse":"cdda8863-b6e5-440a-b4fa-e40c16b22df5","siblings":[],"weddingDate":"","birth":"","death":"","photo":"","notes":""},{"id":"cdda8863-b6e5-440a-b4fa-e40c16b22df5","livingStatus":"Deceased","name":"Mother 2","nickname":"","gender":"Female","father":"","mother":"","spouse":"02192197-524c-40cb-8bc4-f730696cd47f","siblings":[],"weddingDate":"","birth":"","death":"","photo":"","notes":""}];
function localSave(){if(!cloud)localStorage.setItem("ourFamilyMembers",JSON.stringify(people));}
function getById(id){return people.find(p=>p.id===id)}
const memberNameCollator=new Intl.Collator(undefined,{numeric:true,sensitivity:"base"});
function peopleByName(list=people){return [...list].sort((a,b)=>memberNameCollator.compare(String(a.name||""),String(b.name||""))||String(a.id).localeCompare(String(b.id)));}
// Public read-only bridge for add-on tools; always returns the current live member array.
window.FT_getPeople = function(){ return Array.isArray(people) ? people : []; };
function displayDate(value){if(!value)return "";const m=String(value).match(/^(\d{4})-(\d{2})-(\d{2})$/);return m?`${m[3]}-${m[2]}-${m[1]}`:String(value)}
function livingStatus(p){return p?.livingStatus || (p?.death ? "Deceased" : "Living")}

function esc(value){
 return String(value??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
}
function card(p){
 const avatar=p.photo
  ? `<img src="${esc(p.photo)}" alt="" style="width:100%;height:105px;object-fit:cover">`
  : (p.gender==="Female"?"👩":p.gender==="Male"?"👨":"👤");
 const relation=autoRelation(p);
 return `<article class="person${livingStatus(p)==="Deceased"?" deceased":""}" data-person="${esc(p.id)}" >
  ${livingStatus(p)==="Deceased"?`<span class="memorial-mark" title="Deceased" aria-label="Deceased">🕊️</span>`:""}
  <div class="avatar">${avatar}</div>
  <div class="pname">${esc(p.name||"Unnamed")}</div>
  <div class="role">${esc(relation)}</div>
  <div class="status">${esc(livingStatus(p))}</div>
  <div class="pactions">
   <button type="button" class="secondary" data-edit="${esc(p.id)}">Edit</button>
   <button type="button" class="danger" data-del="${esc(p.id)}">Delete</button>
  </div>
 </article>`;
}
// Detect every independent first-generation parent couple from the saved parent links.
function rootCouplePairs(){
 const pairs=new Map();
 for(const child of people){
  const f=child.father,m=child.mother;
  if(!f||!m||!getById(f)||!getById(m))continue;
  const a=getById(f),b=getById(m);
  if(parentIdsOf(a).length||parentIdsOf(b).length)continue;
  const ids=[f,m],key=[...ids].sort().join('|');
  if(!pairs.has(key))pairs.set(key,{ids,first:Math.min(people.indexOf(a),people.indexOf(b)),count:0});
  pairs.get(key).count++;
 }
 const rootCoupleRank=pair=>{
  const names=pair.ids.map(id=>normalizedName(getById(id)?.name||""));
  if(names.some(n=>n.includes("shahulhameedrawther"))&&names.some(n=>n.includes("kadheejabeevi")))return 0;
  if(names.some(n=>n.includes("ebrahimrawther"))&&names.some(n=>n.includes("madharamma")))return 1;
  return 99;
 };
 let result=[...pairs.values()].sort((a,b)=>rootCoupleRank(a)-rootCoupleRank(b)||a.first-b.first);
 if(!result.length){
  const counts=new Map();
  for(const child of people){if(!child.father||!child.mother)continue;const key=[child.father,child.mother].sort().join('|');const x=counts.get(key)||{ids:[child.father,child.mother],first:Math.min(people.indexOf(getById(child.father)),people.indexOf(getById(child.mother))),count:0};x.count++;counts.set(key,x)}
  result=[...counts.values()].sort((a,b)=>rootCoupleRank(a)-rootCoupleRank(b)||b.count-a.count||a.first-b.first).slice(0,2);
 }
 return result.map(x=>x.ids);
}
function rootCoupleIds(){return rootCouplePairs()[0]||[]}
function ancestorDistanceToRoot(person,rootIds){
 if(!person)return null;
 const roots=new Set(rootIds||rootCoupleIds());
 const queue=[{id:person.id,depth:0}],seen=new Set();
 while(queue.length){const cur=queue.shift();if(seen.has(cur.id))continue;seen.add(cur.id);
  if(roots.has(cur.id))return cur.depth;
  const node=getById(cur.id);if(node)for(const parentId of parentIdsOf(node))queue.push({id:parentId,depth:cur.depth+1});
 }
 return null;
}
function rootFamilyIndexes(person){
 if(!person)return [];
 const pairs=rootCouplePairs(),indexes=[];
 pairs.forEach((pair,index)=>{if(pair.includes(person.id)||ancestorDistanceToRoot(person,pair)!==null)indexes.push(index)});
 return indexes;
}
function genderRole(p,male,female,neutral){return p?.gender==="Male"?male:p?.gender==="Female"?female:neutral}
function descendantRole(p,depth){
 if(depth===1)return genderRole(p,"Son","Daughter","Child");
 if(depth===2)return genderRole(p,"Grandson","Granddaughter","Grandchild");
 const prefix="Great-".repeat(Math.max(1,depth-2));
 return prefix+genderRole(p,"Grandson","Granddaughter","Grandchild");
}
function autoRelation(p){
 if(!p)return "Family member";
 const pairs=rootCouplePairs();
 for(const pair of pairs){if(pair.includes(p.id))return p.gender==="Male"?"Father":p.gender==="Female"?"Mother":"Parent"}
 for(const pair of pairs){const depth=ancestorDistanceToRoot(p,pair);if(depth!==null)return descendantRole(p,depth)}
 // A spouse's own family lineage is shown on their card; spouse links visually connect the two branches.
 for(const pair of pairs){
  for(const sid of partnerIds(p)){const spouse=getById(sid),sd=spouse?ancestorDistanceToRoot(spouse,pair):null;if(sd!==null&&sd>0)return sd===1?genderRole(p,"Son-in-law","Daughter-in-law","Child-in-law"):descendantRole(p,sd)+"-in-law";}
 }
 for(const pair of pairs)for(const rid of pair){const root=getById(rid);if(!root)continue;
  if(siblingIdsOf(root).includes(p.id)||shareParent(root,p))return genderRole(p,"Uncle","Aunt","Parent's sibling");
  for(const sid of partnerIds(p)){const sp=getById(sid);if(sp&&(siblingIdsOf(root).includes(sp.id)||shareParent(root,sp)))return genderRole(p,"Uncle-in-law","Aunt-in-law","Relative by marriage");}
 }
 return "Family member";
}
function refreshAutoFields(){const p={gender:$("gender").value,father:$("father").value,mother:$("mother").value,spouse:$("spouse").value,siblings:siblingSelection};$("autoRelation").value=autoRelation(p)}
function syncLivingStatusFromDeathDate(){if($("death").value.trim())$("livingStatus").value="Deceased"}
function renderSiblingChips(){const host=$("siblingChips");if(!host)return;host.innerHTML=siblingSelection.map(id=>{const person=getById(id);return person?`<span style="display:inline-flex;align-items:center;gap:6px;background:#edf3e9;border:1px solid #d5e2cf;border-radius:18px;padding:5px 9px;font-size:13px;color:#243126;font-weight:600">${esc(person.name)} <button type="button" data-remove-sibling="${esc(id)}" aria-label="Remove ${esc(person.name)}" style="border:0;background:transparent;color:#7b4038;padding:0 2px;font-size:17px;line-height:1">×</button></span>`:""}).join("")}
function partnerIds(p){
 const ids=new Set();
 if(p?.spouse)ids.add(p.spouse);
 people.filter(x=>x.spouse===p?.id).forEach(x=>ids.add(x.id));
 return [...ids].filter(id=>id!==p?.id&&getById(id));
}
function childrenOf(id){return people.filter(p=>p.father===id||p.mother===id)}
function parentsOf(p){return [getById(p?.father),getById(p?.mother)].filter(Boolean)}
function siblingIdsOf(p){return Array.isArray(p?.siblings)?p.siblings:[]}
function parentIdsOf(p){return [p?.father,p?.mother].filter(id=>id&&getById(id))}
function shareParent(a,b){const parents=new Set(parentIdsOf(a));return parentIdsOf(b).some(id=>parents.has(id))}
function normalizedName(s){return String(s||'').normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'')}
function normalizeFamilyData(input){
 const source=Array.isArray(input)?input:[];
 const byId=new Map();
 for(const raw of source){if(!raw||typeof raw!=='object'||!raw.id)continue;const id=String(raw.id),old=byId.get(id);if(!old)byId.set(id,{...raw,id});else{
   const merged={...old};for(const [k,v] of Object.entries(raw))if((merged[k]===undefined||merged[k]===''||merged[k]===null)&&v!==undefined&&v!=='')merged[k]=v;
   merged.siblings=[...new Set([...(old.siblings||[]),...(raw.siblings||[])])];byId.set(id,merged);
  }}
 let list=[...byId.values()];
 // Safely merge only clear duplicates: same full name, gender, known DOB and same parents.
 // Names alone are not enough because cousins/siblings can share names.
 const canonical=new Map(),remap=new Map(),kept=[];
 for(const person of list){
  const dob=birthSortValue(person.birth);
  const key=dob? [normalizedName(person.name),String(person.gender||''),dob,String(person.father||''),String(person.mother||'')].join('|'):'';
  const existing=key?canonical.get(key):null;
  if(existing){remap.set(person.id,existing.id);for(const [k,v] of Object.entries(person))if((existing[k]===undefined||existing[k]===''||existing[k]===null)&&v!==undefined&&v!=='')existing[k]=v;existing.siblings=[...new Set([...(existing.siblings||[]),...(person.siblings||[])])];}
  else{kept.push(person);if(key)canonical.set(key,person)}
 }
 for(const p of kept){
  const mapId=id=>id?(remap.get(String(id))||String(id)):'';
  p.father=mapId(p.father);p.mother=mapId(p.mother);p.spouse=mapId(p.spouse);
  p.siblings=[...new Set((p.siblings||[]).map(mapId).filter(id=>id&&id!==p.id))];
  if(p.father===p.id)p.father='';if(p.mother===p.id)p.mother='';
 }
 const valid=new Set(kept.map(p=>p.id));
 kept.forEach(p=>{p.siblings=p.siblings.filter(id=>valid.has(id));if(!valid.has(p.father))p.father='';if(!valid.has(p.mother))p.mother='';if(!valid.has(p.spouse)||p.spouse===p.id)p.spouse=''});
 // Make explicit sibling relationships reciprocal.
 const by= new Map(kept.map(p=>[p.id,p]));
 for(const p of kept)for(const sid of [...p.siblings]){const other=by.get(sid);if(other&&!other.siblings.includes(p.id))other.siblings.push(p.id)}
 // Automatically link siblings when BOTH father and mother IDs match.
 // The relation is reciprocal and is independent of spouse links.
 for(let i=0;i<kept.length;i++)for(let j=i+1;j<kept.length;j++){
  const a=kept[i],b=kept[j];
  if(a.father&&a.mother&&a.father===b.father&&a.mother===b.mother){
   if(!a.siblings.includes(b.id))a.siblings.push(b.id);
   if(!b.siblings.includes(a.id))b.siblings.push(a.id);
  }
 }
 // Make spouse links reciprocal without creating duplicate spouse assignments.
 const spouseMap=new Map();
 for(const p of kept){const q=by.get(p.spouse);if(q&&q.spouse===p.id&&!spouseMap.has(p.id)&&!spouseMap.has(q.id)){spouseMap.set(p.id,q.id);spouseMap.set(q.id,p.id)}}
 for(const p of kept){const q=by.get(p.spouse);if(q&&!spouseMap.has(p.id)&&!spouseMap.has(q.id)){spouseMap.set(p.id,q.id);spouseMap.set(q.id,p.id)}}
 for(const p of kept)p.spouse=spouseMap.get(p.id)||'';
 return kept;
}
function siblingGroup(seedIds,candidates){
 const allowed=new Set(candidates),group=new Set(seedIds.filter(id=>allowed.has(id))),queue=[...group];
 while(queue.length){const id=queue.shift(),p=getById(id);if(!p)continue;
  const linked=siblingIdsOf(p).filter(x=>allowed.has(x));
  const automatic=people.filter(x=>allowed.has(x.id)&&x.id!==id&&shareParent(p,x)).map(x=>x.id);
  for(const x of [...linked,...automatic])if(!group.has(x)){group.add(x);queue.push(x)}
 }
 return [...group];
}
function birthSortValue(value){const s=String(value||'').trim();let m=s.match(/^(\d{4})-(\d{2})-(\d{2})$/);if(m)return s;m=s.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);return m?`${m[3]}-${m[2]}-${m[1]}`:''}
function memberAge(p){
 const birth=birthSortValue(p&&p.birth),end=birthSortValue(p&&p.death)||birthSortValue(p&&p.deathDate);
 if(!birth)return '';
 const b=new Date(birth+'T00:00:00'),e=end?new Date(end+'T00:00:00'):new Date();
 if(!Number.isFinite(b.getTime())||!Number.isFinite(e.getTime())||b>e)return '';
 let age=e.getFullYear()-b.getFullYear();
 if(e.getMonth()<b.getMonth()||(e.getMonth()===b.getMonth()&&e.getDate()<b.getDate()))age--;
 return age>=0?String(age):'';
}
function siblingOrder(group){return [...group].sort((a,b)=>{const da=birthSortValue(getById(a)?.birth),db=birthSortValue(getById(b)?.birth);if(da&&db)return da.localeCompare(db);if(da)return -1;if(db)return 1;return 0})}
function branchPeopleFrom(rootId){
 const by=new Map(people.map(p=>[p.id,p]));if(!by.has(rootId))return people;
 const included=new Set([rootId]),queue=[rootId];
 while(queue.length){const id=queue.shift(),person=by.get(id);if(!person)continue;
  const spouse=by.get(person.spouse);if(spouse&&!included.has(spouse.id)){included.add(spouse.id);queue.push(spouse.id)}
  const parentIds=[id,...(spouse?[spouse.id]:[])];
  for(const child of people){if(included.has(child.id))continue;const parents=parentIdsOf(child);if(parents.some(pid=>parentIds.includes(pid))){included.add(child.id);queue.push(child.id)}}
 }
 return people.filter(p=>included.has(p.id));
}
function refreshBranchSelector(){const sel=$("branchMemberSelect");if(!sel)return;const old=branchRootId;sel.innerHTML='<option value="">Select a member</option>'+peopleByName().map(p=>`<option value="${esc(p.id)}">${esc(p.name)}${p.nickname?` (${esc(p.nickname)})`:''}</option>`).join('');if(people.some(p=>p.id===old))sel.value=old;else if(old)branchRootId="";}

function renderTree(){
 const allPeople=people;
 if(branchRootId)people=branchPeopleFrom(branchRootId);
 // A profile is rendered once. A married pair is one visual unit, never two separate units.
 const byId=new Map(people.map(p=>[p.id,p]));
 const spouseMap=new Map();
 // Mutual spouse links first; then valid one-sided links. Each person can occupy one couple unit.
 for(const p of people){const q=byId.get(p.spouse);if(q&&q.spouse===p.id&&!spouseMap.has(p.id)&&!spouseMap.has(q.id)){spouseMap.set(p.id,q.id);spouseMap.set(q.id,p.id)}}
 for(const p of people){const q=byId.get(p.spouse);if(q&&!spouseMap.has(p.id)&&!spouseMap.has(q.id)){spouseMap.set(p.id,q.id);spouseMap.set(q.id,p.id)}}
 const units=[],personToUnit=new Map(),used=new Set(),crossMarriageLinks=[];
 for(const p of people){if(used.has(p.id))continue;const sid=spouseMap.get(p.id),sp=sid?byId.get(sid):null;const ids=sp?[p.id,sp.id]:[p.id];
  const perPersonLineages=ids.map(id=>rootFamilyIndexes(byId.get(id)));
  const isCrossMarriage=!!sp&&perPersonLineages.every(x=>x.length===1)&&new Set(perPersonLineages.map(x=>x[0])).size>1;
  // Special-case only the requested Salmi–Nishad marriage: keep both cards
  // in their own birth-family lanes and draw a spouse connector between them.
  const pairNames=[normalizedName(p.name),normalizedName(sp?.name||"")];
  const isSalmiNishadPair=!!sp&&(
   (pairNames[0].includes("salmi")&&pairNames[1].includes("nishad"))||
   (pairNames[1].includes("salmi")&&pairNames[0].includes("nishad"))
  );
  if(isSalmiNishadPair){
   // Keep Salmi and Nishad as ONE adjacent couple unit in Salmi's birth-family
   // lane (prefer the Bushra–Nazar lane when that is her recorded parent pair).
   // This avoids creating a far-right cross-marriage lane and keeps her siblings
   // and descendants in their existing family branch.
   const parentNamesFor=id=>parentIdsOf(byId.get(id)||{}).map(pid=>normalizedName(byId.get(pid)?.name||""));
   const salmiIndex=pairNames.findIndex(name=>name.includes("salmi"));
   const nishadIndex=salmiIndex===0?1:0;
   const salmiId=ids[salmiIndex],nishadId=ids[nishadIndex];
   const salmiParents=parentNamesFor(salmiId);
   const nishadParents=parentNamesFor(nishadId);
   const isBushraNazar=names=>names.some(name=>name.includes("bushra"))&&names.some(name=>name.includes("nazar"));
   const salmiFamily=perPersonLineages[salmiIndex][0]??999;
   const nishadFamily=perPersonLineages[nishadIndex][0]??999;
   const familyIndex=isBushraNazar(salmiParents)?salmiFamily:
    isBushraNazar(nishadParents)?nishadFamily:
    (salmiFamily<999?salmiFamily:nishadFamily);
   // Anchor the married pair under Salmi's recorded parents. The spouse's
   // separate birth parents must not be treated as a second parent branch.
   const salmi=byId.get(salmiId),nishad=byId.get(nishadId);
   const primary=salmi,partner=nishad;
   const unit={id:primary.id,primary,partner,personIds:ids,familyIndex,fixedFamilyLane:true,anchorPersonId:salmiId};
   units.push(unit);
   ids.forEach(id=>{personToUnit.set(id,unit);used.add(id)});
   continue;
  }
  if(isCrossMarriage){
   // Keep the cross-branch couple in a bridge lane between both birth families.
   // Order the cards by their original family lane: left-side family first.
   const ordered=ids.map((id,i)=>({id,person:byId.get(id),familyIndex:perPersonLineages[i][0]??999}))
    // Keep husband on the left and wife on the right for cross-family marriages.
    // Use birth-family lane only as a fallback when gender is unknown or equal.
    .sort((a,b)=>{
     const ga=a.person?.gender,gb=b.person?.gender;
     const roleA=ga==="Male"?0:ga==="Female"?1:2;
     const roleB=gb==="Male"?0:gb==="Female"?1:2;
     return roleA-roleB||a.familyIndex-b.familyIndex||String(a.id).localeCompare(String(b.id));
    });
   const primary=ordered[0].person,partner=ordered[1].person;
   const pair=ordered.map(x=>x.id);
   // Put the couple in the midpoint lane between their two birth families.
   // This leaves each spouse's siblings in their own family lane and prevents
   // the married pair from being pushed to the far end of the tree.
   const familyIndex=(ordered[0].familyIndex+ordered[1].familyIndex)/2;
   const unit={id:primary.id,primary,partner,personIds:pair,familyIndex,crossMarriage:true};
   units.push(unit);
   pair.forEach(id=>{personToUnit.set(id,unit);used.add(id)});
   crossMarriageLinks.push(pair);
   continue;
  }
  ids.forEach(id=>used.add(id));
  // Prefer the spouse with parent data as the unit anchor, otherwise retain entry order.
  let primary=p,partner=sp;if(sp&&parentIdsOf(sp).length&&!parentIdsOf(p).length){primary=sp;partner=p}
  const lineageIndexes=[...new Set(perPersonLineages.flat())];const familyIndex=lineageIndexes.length>1?998:(lineageIndexes[0]??999);
  const arrangedFamilyIndex=lineageIndexes.length>1
   ?lineageIndexes.reduce((sum,index)=>sum+index,0)/lineageIndexes.length
   :familyIndex;
  const unit={id:primary.id,primary,partner,personIds:ids,familyIndex:arrangedFamilyIndex};units.push(unit);ids.forEach(id=>personToUnit.set(id,unit));
 }
 // Give each cross-marriage couple its own lane after all birth-family lanes.
 // Their children and every later descendant inherit that lane, so adding a
 // child at any generation cannot insert them into another family's branch.
 const crossLaneIds=new Map();let nextCrossLane=100000;
 for(const unit of units.filter(u=>u.crossMarriage))crossLaneIds.set(unit.id,nextCrossLane++);
 const laneMemo=new Map();
 function resolveUnitFamilyLane(unit,trail=new Set()){
  if(laneMemo.has(unit.id))return laneMemo.get(unit.id);
  if(unit.fixedFamilyLane){laneMemo.set(unit.id,unit.familyIndex);return unit.familyIndex;}
  if(crossLaneIds.has(unit.id)){const lane=crossLaneIds.get(unit.id);laneMemo.set(unit.id,lane);return lane;}
  if(trail.has(unit.id))return unit.familyIndex;
  const next=new Set(trail);next.add(unit.id);
  const parentUnits=[...new Set(unit.personIds.flatMap(id=>parentIdsOf(byId.get(id)||{}).map(pid=>personToUnit.get(pid)?.id).filter(pid=>pid&&pid!==unit.id)))];
  if(parentUnits.length){
   const parentLanes=parentUnits.map(pid=>{const parentUnit=units.find(u=>u.id===pid);return parentUnit?resolveUnitFamilyLane(parentUnit,next):null}).filter(Number.isFinite);
   if(parentLanes.length&&parentLanes.every(lane=>lane===parentLanes[0])){laneMemo.set(unit.id,parentLanes[0]);return parentLanes[0];}
  }
  const rootLanes=[...new Set(unit.personIds.flatMap(id=>rootFamilyIndexes(byId.get(id))).filter(Number.isFinite))];
  const lane=rootLanes.length?rootLanes[0]:(Number.isFinite(unit.familyIndex)&&unit.familyIndex<999?unit.familyIndex:999);
  laneMemo.set(unit.id,lane);return lane;
 }
 for(const unit of units)unit.familyIndex=resolveUnitFamilyLane(unit);
 // If a cross-marriage appears in a later generation, keep both ancestral
 // birth-family lanes together on the right as well. The bridge lane and its
 // descendants remain after those ancestral lanes.
 const rightAncestorFamilyIndexes=new Set();
 for(const unit of units.filter(u=>u.crossMarriage)){
  for(const id of unit.personIds)for(const index of rootFamilyIndexes(byId.get(id)))rightAncestorFamilyIndexes.add(index);
 }
 const memo=new Map();
 function generationOfId(id,trail=new Set()){
  if(memo.has(id))return memo.get(id);const p=byId.get(id);if(!p)return 0;if(trail.has(id))return 0;
  const next=new Set(trail);next.add(id);const parents=parentIdsOf(p);
  let gen=0;
  if(parents.length)gen=1+Math.max(...parents.map(pid=>generationOfId(pid,next)));
  else{
   const sid=spouseMap.get(id),sp=sid?byId.get(sid):null;
   if(sp&&parentIdsOf(sp).length)gen=generationOfId(sp.id,next);
   else{
    const sibs=[...siblingIdsOf(p),...people.filter(x=>x.id!==id&&shareParent(p,x)).map(x=>x.id)];
    const known=sibs.map(x=>byId.get(x)).filter(x=>x&&parentIdsOf(x).length);
    if(known.length)gen=generationOfId(known[0].id,next);
   }
  }
  memo.set(id,gen);return gen;
 }
 const generations=new Map();
 for(const unit of units){const levels=unit.personIds.map(id=>generationOfId(id));const g=Math.min(...levels);unit.generation=g;if(!generations.has(g))generations.set(g,[]);generations.get(g).push(unit)}
 function unitsAreSiblings(a,b){
  for(const aid of a.personIds){const ap=byId.get(aid);for(const bid of b.personIds){const bp=byId.get(bid);if(!ap||!bp)continue;if(siblingIdsOf(ap).includes(bid)||siblingIdsOf(bp).includes(aid)||shareParent(ap,bp))return true}}
  return false;
 }
 const generationGroups=new Map();
 const laneOrder=key=>key>=100000?2:(rightAncestorFamilyIndexes.has(key)?1:0);
 const familyNames=rootCouplePairs().map(pair=>pair.map(id=>getById(id)?.name||'').filter(Boolean).join(' & '));
 for(const [g,list] of generations){
  // First cluster sibling units across the entire generation, not inside
  // individual family lanes. Married siblings can otherwise be split into
  // different lanes and unrelated families appear between their cards.
  const siblingPending=new Set(list);
  while(siblingPending.size){
   const first=siblingPending.values().next().value;siblingPending.delete(first);
   const cluster=[first],queue=[first];
   while(queue.length){
    const current=queue.shift();
    for(const candidate of [...siblingPending]){
     if(unitsAreSiblings(current,candidate)){
      siblingPending.delete(candidate);cluster.push(candidate);queue.push(candidate);
     }
    }
   }
   // Keep each unit in its own birth-family lane. Sibling relationships may
   // be recognized across a generation, but must never pull two family lanes
   // together: that caused unrelated branches to mix after cross-marriages.
   // Cross-married couples already receive a midpoint bridge lane above.
  }
  const lanes=new Map();
  for(const unit of list){const key=Number.isFinite(unit.familyIndex)&&unit.familyIndex!==999?unit.familyIndex:999;if(!lanes.has(key))lanes.set(key,[]);lanes.get(key).push(unit)}
  const laneGroups=[];
  for(const [familyIndex,lane] of [...lanes.entries()].sort((x,y)=>laneOrder(x[0])-laneOrder(y[0])||x[0]-y[0])){
   const pending=new Set(lane),groups=[];
   while(pending.size){const first=pending.values().next().value;pending.delete(first);const group=[first],queue=[first];while(queue.length){const u=queue.shift();for(const candidate of [...pending])if(unitsAreSiblings(u,candidate)){pending.delete(candidate);group.push(candidate);queue.push(candidate)}}
    // Preserve the existing family/member order; DOB is not used for layout.
    groups.push(group)
   }
   laneGroups.push({familyIndex,groups});
  }
  generationGroups.set(g,laneGroups);
 }
 // Build a real parent -> child layout for each birth-family lane. Each parent
 // couple owns a horizontal child group; the couple is centered over that group.
 const familyLaneWidths=new Map(),unitX=new Map(),unitWidths=new Map();
 const layoutGap=42;
 // Include generation-unit horizontal padding in measured width, preventing visible card overlap.
 for(const unit of units)unitWidths.set(unit.id,unit.partner?396:192);
 const generationTwoRightToLeft=[
  ["aysha beevi","ayesha beevi","ayisha beevi","aisha beevi"],
  ["shahul hameed"],
  ["ahamad khani rawther","ahammed khani rawther","ahammad khani rawther"],
  ["rahuma"],
  ["mariyam beevi"],
  ["shaik mutheen rawther","shaikh mutheen rawther"],
  ["haneefa rawther"],
  ["pareeth rawther"],
  ["ismail rawther"],
  ["ayisha thadikadu","aysha thadikadu"]
 ];
 const generationTwoUnitRank=unit=>{
  const names=[...(unit.personIds||[]).map(id=>byId.get(id)?.name||""),unit.primary?.name||"",unit.partner?.name||""].map(normalizedName);
  const ids=new Set(unit.personIds||[]);
  // Stable ID fallback for Ahammad Khani Rawther, whose name spelling may vary in older records.
  if(ids.has("3facfc2b-4282-469e-8639-aa18987021fd"))return 2;
  for(let i=0;i<generationTwoRightToLeft.length;i++){
   if(names.some(name=>name&&generationTwoRightToLeft[i].some(alias=>name.includes(normalizedName(alias)))))return i;
  }
  return Number.MAX_SAFE_INTEGER;
 };
 // Rank values run right-to-left; compare safely and keep unrecognized names last.
 const compareGenerationTwoUnits=(a,b)=>{
  const ar=generationTwoUnitRank(a),br=generationTwoUnitRank(b);
  if(ar===Number.MAX_SAFE_INTEGER&&br===Number.MAX_SAFE_INTEGER)return 0;
  if(ar===Number.MAX_SAFE_INTEGER)return 1;
  if(br===Number.MAX_SAFE_INTEGER)return -1;
  return br-ar;
 };
 const familyIndexes=[...new Set(units.map(u=>u.familyIndex))];
 for(const familyIndex of familyIndexes){
  const laneUnits=units.filter(u=>u.familyIndex===familyIndex),laneIds=new Set(laneUnits.map(u=>u.id));
  const childrenByParent=new Map(),hasLaneParent=new Set();
  for(const childUnit of laneUnits){
   const parentSourceIds=childUnit.anchorPersonId?[childUnit.anchorPersonId]:childUnit.personIds;
   const parentUnitIds=[...new Set(parentSourceIds.flatMap(id=>parentIdsOf(byId.get(id)||{}).map(pid=>personToUnit.get(pid)?.id).filter(pid=>pid&&pid!==childUnit.id&&laneIds.has(pid))))];
   if(parentUnitIds.length===1){const pid=parentUnitIds[0];if(!childrenByParent.has(pid))childrenByParent.set(pid,[]);childrenByParent.get(pid).push(childUnit);hasLaneParent.add(childUnit.id)}
  }
  // Cluster siblings by their actual parent/sibling links, preserving the
  // original order inside each sibling group and keeping unrelated branches apart.
  const ayshaAyathilChildOrder=[
    ["shereefaamma","shareefaamma","sharifaamma","sharifa","shereefa","shareefa","nizar"],
    ["noushad","vaheedha","vaheeda","wahida","waheeda"],
    ["akbarsha","akbarshah","akbarbarsha","najna"],
    ["bushra","nasar","nassar"],
    ["rahila","raheela","nadirsha","nadirshah"]
   ];
  // Rank order is stored right-to-left; sortedChildren reverses it
  // for the visible left-to-right tree coordinates.
  const ahamadKhaniChildrenOrder=[
   ["husainrawtherak","sheejak"],
   ["rajilabeevi"],
   ["sabira","kais"],
   ["shyni","baijuak"],
   ["shaji","nisha"]
  ];
  const isAyshaAyathilParent=unit=>{
   const names=[...(unit?.personIds||[]).map(id=>byId.get(id)?.name||""),unit?.primary?.name||"",unit?.partner?.name||""].map(normalizedName);
   return names.some(name=>name.includes("ayathil")||["ayshabeevi","ayeshabeevi","ayishabeevi","aishabeevi"].some(alias=>name.includes(alias)));
  };
  const ayshaAyathilChildRank=unit=>{
   const names=[...(unit?.personIds||[]).map(id=>byId.get(id)?.name||""),unit?.primary?.name||"",unit?.partner?.name||""].map(normalizedName);
   for(let i=0;i<ayshaAyathilChildOrder.length;i++){
    if(names.some(name=>name&&ayshaAyathilChildOrder[i].some(alias=>name.includes(normalizedName(alias)))))return i;
   }
   return Number.MAX_SAFE_INTEGER;
  };
  const isAhamadKhaniParent=unit=>{
   const names=[...(unit?.personIds||[]).map(id=>byId.get(id)?.name||""),unit?.primary?.name||"",unit?.partner?.name||""].map(normalizedName);
   return names.some(name=>name.includes("ahamadkhani")||name.includes("ahammadkhani")||name.includes("ahammedkhani")||name.includes("msulaikhabeevi"));
  };
  const ahamadKhaniChildRank=unit=>{
   const names=[...(unit?.personIds||[]).map(id=>byId.get(id)?.name||""),unit?.primary?.name||"",unit?.partner?.name||""].map(normalizedName);
   for(let i=0;i<ahamadKhaniChildrenOrder.length;i++){
    if(names.some(name=>name&&ahamadKhaniChildrenOrder[i].some(alias=>name.includes(alias))))return i;
   }
   return Number.MAX_SAFE_INTEGER;
  };
  const sortedChildren=(list,parentUnit=null)=>{
   const pending=new Set(list),ordered=[];
   while(pending.size){
    const first=pending.values().next().value;pending.delete(first);
    const group=[first],queue=[first];
    while(queue.length){
     const current=queue.shift();
     for(const candidate of [...pending]){
      if(unitsAreSiblings(current,candidate)){
       pending.delete(candidate);group.push(candidate);queue.push(candidate);
      }
     }
    }
    ordered.push(...group);
   }
    // Reverse the requested right-to-left order for left-to-right coordinates.
    // Descendant branches move with their Generation 2 parent through subtree placement.
    const ayshaTargetCount=ordered.filter(unit=>ayshaAyathilChildRank(unit)!==Number.MAX_SAFE_INTEGER).length;
   if(isAyshaAyathilParent(parentUnit)||ayshaTargetCount>=2){
     ordered.sort((a,b)=>{
      const ar=ayshaAyathilChildRank(a),br=ayshaAyathilChildRank(b);
      if(ar===Number.MAX_SAFE_INTEGER&&br===Number.MAX_SAFE_INTEGER)return 0;
      if(ar===Number.MAX_SAFE_INTEGER)return 1;
      if(br===Number.MAX_SAFE_INTEGER)return -1;
      return br-ar;
     });
    }else if(isAhamadKhaniParent(parentUnit)){
     ordered.sort((a,b)=>ahamadKhaniChildRank(b)-ahamadKhaniChildRank(a));
    }else if(list.length&&list.every(unit=>unit.generation===1)){
     ordered.sort(compareGenerationTwoUnits);
    }
   return ordered;
  };
  // Wider sibling groups need more room. The resulting subtree width propagates
  // upward, so parents and every earlier generation move apart automatically.
  // Reserve a clear gap between sibling units and separate family child groups.
 const gapForChildren=kids=>layoutGap+36+Math.max(0,kids.length-2)*28;
  const subtreeWidth=(unit,trail=new Set())=>{if(trail.has(unit.id))return unitWidths.get(unit.id)||176;const next=new Set(trail);next.add(unit.id);const kids=sortedChildren(childrenByParent.get(unit.id)||[],unit);if(!kids.length)return unitWidths.get(unit.id)||176;const total=kids.reduce((sum,k)=>sum+subtreeWidth(k,next),0)+Math.max(0,kids.length-1)*gapForChildren(kids);return Math.max(unitWidths.get(unit.id)||176,total)};
  // A parent unit owns one contiguous subtree; unrelated family units remain separate roots.
   const roots=sortedChildren(laneUnits.filter(u=>!hasLaneParent.has(u.id)));
  let cursor=0;
  const place=(unit,left,trail=new Set())=>{if(trail.has(unit.id))return;const next=new Set(trail);next.add(unit.id);const w=subtreeWidth(unit),kids=sortedChildren(childrenByParent.get(unit.id)||[],unit);unitX.set(unit.id,left+w/2);if(kids.length){const gap=gapForChildren(kids),total=kids.reduce((sum,k)=>sum+subtreeWidth(k,next),0)+Math.max(0,kids.length-1)*gap;let childLeft=left+(w-total)/2;for(const kid of kids){const kw=subtreeWidth(kid,next);place(kid,childLeft,next);childLeft+=kw+gap}}};
  for(const root of roots){const w=subtreeWidth(root);place(root,cursor);cursor+=w+layoutGap}
  // Keep any disconnected or cross-family member visible without overlapping the main branch.
  for(const unit of laneUnits)if(!unitX.has(unit.id)){const w=subtreeWidth(unit);place(unit,cursor);cursor+=w+layoutGap}
  familyLaneWidths.set(familyIndex,Math.max(360,cursor-layoutGap+24));
 }
 // Keep each main family lane intact, but order the lanes by the requested
 // Generation 2 sequence. Within each lane, sortedChildren applies the same
 // rank, so the ten couples read right-to-left across both family branches.
 const laneGenerationTwoRank=key=>{
  const ranks=units.filter(unit=>unit.familyIndex===key&&unit.generation===1)
   .map(generationTwoUnitRank).filter(rank=>rank!==Number.MAX_SAFE_INTEGER);
  // Highest right-to-left rank is the lane's leftmost requested member.
  return ranks.length?Math.max(...ranks):Number.MAX_SAFE_INTEGER;
 };
 const orderedFamilyIndexes=[...familyLaneWidths.keys()].sort((a,b)=>{
  const ar=laneGenerationTwoRank(a),br=laneGenerationTwoRank(b);
  if(ar!==br)return br-ar;
  return laneOrder(a)-laneOrder(b)||a-b;
 });
 // Some of Aysha Beevi–Ayathil's children are married into other birth-family
 // lanes. Those couple units cannot be sorted by the parent's local child list.
 // Detect their lanes through the actual parent links, then reorder ONLY those
 // lane slots. All other family lanes retain their existing positions/order.
 const ayshaBranchLaneRank=key=>{
  const laneUnits=units.filter(unit=>unit.familyIndex===key&&unit.generation===1);
  const ranks=[];
  for(const childUnit of laneUnits){
   const parentUnitIds=[...new Set(childUnit.personIds.flatMap(id=>
    parentIdsOf(byId.get(id)||{}).map(pid=>personToUnit.get(pid)?.id).filter(Boolean)
   ))];
   const belongsToAyshaBranch=parentUnitIds.some(pid=>{
    const parentUnit=units.find(unit=>unit.id===pid);
    const names=[...(parentUnit?.personIds||[]).map(id=>byId.get(id)?.name||""),parentUnit?.primary?.name||"",parentUnit?.partner?.name||""].map(normalizedName);
    return names.some(name=>name.includes("ayathil")||["ayshabeevi","ayeshabeevi","ayishabeevi","aishabeevi"].some(alias=>name.includes(alias)));
   });
   if(belongsToAyshaBranch)ranks.push(ayshaAyathilChildRank(childUnit));
  }
  const known=ranks.filter(rank=>rank!==Number.MAX_SAFE_INTEGER);
  return known.length?Math.min(...known):Number.MAX_SAFE_INTEGER;
 };
 const ayshaTargetLaneIndexes=orderedFamilyIndexes
  .map((key,index)=>({key,index,rank:ayshaBranchLaneRank(key)}))
  .filter(item=>item.rank!==Number.MAX_SAFE_INTEGER)
  .sort((a,b)=>b.rank-a.rank||a.key-b.key);
 const ayshaTargetSlots=orderedFamilyIndexes
  .map((key,index)=>({key,index}))
  .filter(item=>ayshaBranchLaneRank(item.key)!==Number.MAX_SAFE_INTEGER)
  .map(item=>item.index);
 ayshaTargetSlots.forEach((slot,i)=>{orderedFamilyIndexes[slot]=ayshaTargetLaneIndexes[i].key});
 const maxGen=Math.max(0,...[...generations.keys()]);let out='';
 for(let g=0;g<=maxGen;g++){
  const lanes=generationGroups.get(g)||[];
  const lanesByFamily=new Map(lanes.map(lane=>[lane.familyIndex,lane]));
  // Render every family lane in every generation, including empty placeholders.
  // This keeps all generations on the same horizontal family columns.
  const row=orderedFamilyIndexes.map(familyIndex=>{
   const lane=lanesByFamily.get(familyIndex);
   const laneWidth=familyLaneWidths.get(familyIndex)||360;
   const cards=lane?lane.groups.flat().map(unit=>{
    const couple=`<div class="generation-couple${unit.partner?' has-spouse':''}" data-couple="${esc(unit.id)}">${card(unit.primary)}${unit.partner?card(unit.partner):''}</div>`;
    const unitWidth=unitWidths.get(unit.id)||176,left=(unitX.get(unit.id)??unitWidth/2)-unitWidth/2;
    return `<div class="generation-unit" data-unit="${esc(unit.id)}" data-people="${esc(unit.personIds.join(','))}" style="left:${left}px;width:${unitWidth}px">${couple}</div>`;
   }).join(''):'';
   return `<div class="family-generation-lane" data-family-index="${familyIndex}" style="width:${laneWidth}px;min-width:${laneWidth}px"><div class="family-lane-cards" style="width:${laneWidth-24}px">${cards}</div></div>`;
  }).join('');
  if(row)out+=`<div class="global-generation" data-generation="${g}"><div class="tree-level">Generation ${g+1}</div><div class="global-generation-row">${row}</div></div>`;
 }
 $('tree').innerHTML=people.length?out:`<div class="empty"><strong>Your family story starts here</strong>Add the first family member to begin building your tree.</div>`;
 $('total').textContent=people.length;$('gens').textContent=people.length?maxGen+1:0;
 // Store the exact relationship graph; connectors are drawn after zoom/layout settles.
 treeLinkState={generationGroups,personToUnit,byId,crossMarriageLinks};
 window.treeLinkState=treeLinkState;window.__treeZoom=treeZoom||1;
 
 people=allPeople;
}
function drawTreeLinks(generationGroups,personToUnit,byId,crossMarriageLinks=[]){
 const tree=$('tree');if(!tree)return;
 const old=tree.querySelector('.tree-links');if(old)old.remove();
 const rect=tree.getBoundingClientRect(),scale=treeZoom||1;
 const width=Math.max(tree.scrollWidth,rect.width/scale),height=Math.max(tree.scrollHeight,rect.height/scale);
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
 svg.setAttribute('class','tree-links');svg.setAttribute('width',width);svg.setAttribute('height',height);svg.setAttribute('viewBox',`0 0 ${width} ${height}`);
 svg.style.cssText='position:absolute;left:0;top:0;width:'+width+'px;height:'+height+'px;overflow:visible;pointer-events:none;z-index:0';
 const point=(el,where)=>{const r=el.getBoundingClientRect();return {x:((r.left-rect.left)+r.width/2)/scale,y:((r.top-rect.top)+(where==='bottom'?r.height:0))/scale}};
 const addPath=(d,color='#9fbd91',sw=2.6)=>{const path=document.createElementNS(ns,'path');path.setAttribute('d',d);path.setAttribute('fill','none');path.setAttribute('stroke',color);path.setAttribute('stroke-width',sw);path.setAttribute('stroke-linecap','round');path.setAttribute('stroke-linejoin','round');path.setAttribute('paint-order','stroke');path.setAttribute('stroke-opacity','0.96');svg.appendChild(path)};
 const familyColors=['#2878B5','#C05A8A','#3C9B79','#9A6BC2','#D18A2E','#3D8EAA','#B65B45','#6C8F3D','#7656A8','#C05A4D','#4F7D9A','#A66B3F'];
 const colorForFamily=ids=>{const key=(ids||[]).map(String).sort().join('|');let hash=0;for(let i=0;i<key.length;i++)hash=(hash*31+key.charCodeAt(i))>>>0;return familyColors[hash%familyColors.length]};
 const addHeart=(x,y)=>{const h=document.createElementNS(ns,'text');h.setAttribute('x',x);h.setAttribute('y',y+6);h.setAttribute('text-anchor','middle');h.setAttribute('font-size','16');h.setAttribute('paint-order','stroke');h.setAttribute('stroke','#fffdf4');h.setAttribute('stroke-width','5');h.setAttribute('stroke-linejoin','round');h.textContent='❤️';svg.appendChild(h)};
 const unitElement=id=>tree.querySelector(`[data-unit="${CSS.escape(id)}"]`);
 // Connect each parent couple to their own child's card. This keeps cross-family
 // marriages clear: both families feed into the married pair, but no false shared parent line is drawn.
 const childGroups=new Map();
 // Group children by the complete set of parent couple units, not just the
 // first parent found. This prevents a child branch from being attached to a
 // neighbouring family when parent records are stored in a different order.
 for(const unitEl of tree.querySelectorAll('.generation-unit')){
  const childIds=(unitEl.dataset.people||'').split(',').filter(Boolean);
  for(const childId of childIds){
   const child=byId.get(childId);if(!child)continue;
   const parentIds=parentIdsOf(child);
   if(!parentIds.length)continue;
   const parentUnitIds=[...new Set(parentIds
    .map(id=>personToUnit.get(id)?.id)
    .filter(id=>id&&id!==unitEl.dataset.unit&&unitElement(id)))].sort();
   if(!parentUnitIds.length)continue;
   const key='parents:'+parentUnitIds.join('|');
   if(!childGroups.has(key)){
    childGroups.set(key,{parentIds:[...parentIds],parentUnitIds,children:[]});
   }
   const entry=childGroups.get(key);
   if(!entry.children.some(x=>x.personId===childId)){
    entry.children.push({personId:childId});
   }
  }
 }
 for(const group of childGroups.values()){
  const childPoints=group.children.map(item=>{
   const el=tree.querySelector('.person[data-person="'+CSS.escape(item.personId)+'"]');
   return el?{...point(el,'top'),el}:null;
  }).filter(Boolean);
  if(!childPoints.length)continue;

  let parentPoint;
  // Use the actual biological parent cards when both are present. Averaging
  // every parent avoids anchoring the branch to only the left/right parent.
  const parentCards=group.parentIds
   .map(id=>tree.querySelector('.person[data-person="'+CSS.escape(id)+'"]'))
   .filter(Boolean);
  if(parentCards.length>=2){
   const rects=parentCards.map(el=>el.getBoundingClientRect());
   const xs=rects.map(r=>((r.left-rect.left)+r.width/2)/scale);
   const ys=rects.map(r=>(r.bottom-rect.top)/scale);
   parentPoint={x:xs.reduce((a,b)=>a+b,0)/xs.length,y:Math.max(...ys)+30};
  }else if(group.parentUnitIds.length===1){
   const parentUnit=unitElement(group.parentUnitIds[0]);
   if(!parentUnit)continue;
   const couple=parentUnit.querySelector('.generation-couple')||parentUnit;
   const coupleCards=couple.querySelectorAll('.person[data-person]');
   if(couple.classList.contains('has-spouse')&&coupleCards.length===2){
    const ar=coupleCards[0].getBoundingClientRect(),br=coupleCards[1].getBoundingClientRect();
    const ax=((ar.left-rect.left)+ar.width/2)/scale,bx=((br.left-rect.left)+br.width/2)/scale;
    const ay=(ar.bottom-rect.top)/scale,by=(br.bottom-rect.top)/scale;
    parentPoint={x:(ax+bx)/2,y:Math.max(ay,by)+30};
   }else{
    const r=couple.getBoundingClientRect();
    parentPoint={x:((r.left-rect.left)+r.width/2)/scale,y:(r.bottom-rect.top)/scale};
   }
  }else if(parentCards.length===1){
   const r=parentCards[0].getBoundingClientRect();
   parentPoint={x:((r.left-rect.left)+r.width/2)/scale,y:(r.bottom-rect.top)/scale};
  }
  if(!parentPoint)continue;
  const topChild=Math.min(...childPoints.map(p=>p.y));
  if(topChild<=parentPoint.y)continue;
  let branchY=parentPoint.y+Math.max(26,(topChild-parentPoint.y)*.52);
  // Separate only the two requested sibling connector bars so they do not
  // overlap when the adjacent family branches share the same vertical level.
  const parentNames=group.parentIds.map(id=>normalizedName(byId.get(id)?.name||""));
  const isShereefaNizar=parentNames.some(name=>name.includes("shereefa")||name.includes("shareefa")||name.includes("sharifa"))
   &&parentNames.some(name=>name.includes("nizar"));
  const isNoushadVaheedha=parentNames.some(name=>name.includes("noushad"))
   &&parentNames.some(name=>name.includes("vaheedha")||name.includes("vaheeda")||name.includes("wahida"));
  if(isNoushadVaheedha)branchY=Math.min(topChild-8,branchY+18);
  const minX=Math.min(...childPoints.map(p=>p.x)),maxX=Math.max(...childPoints.map(p=>p.x));
  const busCenter=(minX+maxX)/2;
  const branchColor=colorForFamily(group.parentIds);
  const shoulderY=parentPoint.y+14;
  if(Math.abs(parentPoint.x-busCenter)>2){
   addPath(`M ${parentPoint.x} ${parentPoint.y} L ${parentPoint.x} ${shoulderY} L ${busCenter} ${shoulderY} L ${busCenter} ${branchY}`,branchColor,3.4);
  }else{
   addPath(`M ${busCenter} ${parentPoint.y} L ${busCenter} ${branchY}`,branchColor,3.4);
  }
  addPath(`M ${minX} ${branchY} L ${maxX} ${branchY}`,branchColor,3.4);
  for(const child of childPoints)addPath(`M ${child.x} ${branchY} L ${child.x} ${child.y}`,branchColor,3.4);
 }
 // Draw spouse connectors for every husband-wife pair, including later generations.
 // The line joins card edges (never through a card) and the heart sits at its midpoint.
 const drawnSpousePairs=new Set();
 for(const couple of tree.querySelectorAll('.generation-couple.has-spouse')){
  const cards=couple.querySelectorAll('.person[data-person]');if(cards.length!==2)continue;
  const a=cards[0],b=cards[1],ar=a.getBoundingClientRect(),br=b.getBoundingClientRect();
  // Spouse connector runs BELOW both cards, never through the card centre.
  const ax=((ar.left-rect.left)+ar.width/2)/scale,bx=((br.left-rect.left)+br.width/2)/scale;
  const ay=(ar.bottom-rect.top)/scale,by=(br.bottom-rect.top)/scale;
  if(Math.abs(ay-by)>Math.max(ar.height,br.height)*.65)continue;
  const joinY=Math.max(ay,by)+18,mid=(ax+bx)/2,color=colorForFamily([a.dataset.person,b.dataset.person]);
  const key=[a.dataset.person,b.dataset.person].sort().join('|');drawnSpousePairs.add(key);
  addPath(`M ${ax} ${ay} L ${ax} ${joinY} L ${bx} ${joinY} L ${bx} ${by}`,color,3.4);addHeart(mid,joinY);
 }
 // Cross-family marriages may be displayed in separate birth-family columns; connect them too.
 for(const pair of crossMarriageLinks){
  if(!Array.isArray(pair)||pair.length!==2)continue;
  const key=[pair[0],pair[1]].sort().join('|');if(drawnSpousePairs.has(key))continue;
  const a=tree.querySelector(`.person[data-person="${CSS.escape(pair[0])}"]`),b=tree.querySelector(`.person[data-person="${CSS.escape(pair[1])}"]`);
  if(!a||!b)continue;
  const ar=a.getBoundingClientRect(),br=b.getBoundingClientRect();
  // Cross-family spouse links also travel under the cards, with a heart at the centre.
  const ax=((ar.left-rect.left)+ar.width/2)/scale,bx=((br.left-rect.left)+br.width/2)/scale;
  const ay=(ar.bottom-rect.top)/scale,by=(br.bottom-rect.top)/scale;
  if(Math.abs(ay-by)>Math.max(ar.height,br.height)*.65)continue;
  const joinY=Math.max(ay,by)+18,mid=(ax+bx)/2,color=colorForFamily(pair);
  addPath(`M ${ax} ${ay} L ${ax} ${joinY} L ${bx} ${joinY} L ${bx} ${by}`,color,3.4);addHeart(mid,joinY);
 }
 // Sibling bars are intentionally omitted: the shared parent-to-children branch
 // already shows brothers and sisters as one family group.
 tree.prepend(svg);
}


let activeProfileId="";
function profileValue(label,value){
 return `<div style="padding:9px 0;border-bottom:1px solid #e4e9df"><small style="display:block;color:#6b7867;font-weight:700">${esc(label)}</small><div style="font-size:15px;color:#273528;overflow-wrap:anywhere">${value||'<span style="color:#9aa395">Not added</span>'}</div></div>`;
}
function showMemberProfile(id){
 const p=getById(id);if(!p)return;
 activeProfileId=id;
 const rel=(label,personId)=>{const q=getById(personId);return profileValue(label,q?`<button type="button" class="secondary" data-profile-related="${esc(q.id)}" style="padding:4px 8px">${esc(q.name)}${q.nickname?` (${esc(q.nickname)})`:''}</button>`:'')};
 const siblings=siblingIdsOf(p).map(getById).filter(Boolean);
 const children=people.filter(x=>parentIdsOf(x).includes(p.id));
 const photo=p.photo?`<img src="${esc(p.photo)}" alt="${esc(p.name)}" data-profile-photo-open="1" title="View larger photo" style="width:112px;height:112px;object-fit:cover;border-radius:18px;border:2px solid #dce5d5;cursor:zoom-in">`:`<div style="width:112px;height:112px;border-radius:18px;background:#edf3e9;display:grid;place-items:center;font-size:48px">${p.gender==="Female"?"👩":p.gender==="Male"?"👨":"👤"}</div>`;
 const relationButtons=(arr)=>arr.length?arr.map(x=>`<button type="button" class="secondary" data-profile-related="${esc(x.id)}" style="margin:3px;padding:5px 9px">${esc(x.name)}${x.nickname?` (${esc(x.nickname)})`:''}</button>`).join(''):'<span style="color:#9aa395">Not added</span>';
 $("profileContent").innerHTML=`
  <div style="display:flex;gap:14px;align-items:center;margin-bottom:14px">${photo}<div><div style="font-size:20px;font-weight:800;color:var(--green)">${esc(p.name||'Unnamed')}</div>${p.nickname?`<div style="color:#66745f">${esc(p.nickname)}</div>`:''}<div style="margin-top:6px">${esc(autoRelation(p))} · ${esc(livingStatus(p))}</div></div></div>
  ${profileValue('Gender',esc(p.gender||''))}
  ${profileValue('Date of Birth',esc(displayDate(p.birth)))}
  ${profileValue('Date of Death',esc(displayDate(p.death)))}
  ${profileValue('Wedding Date',esc(displayDate(p.weddingDate)))}
  ${rel('Father',p.father)}${rel('Mother',p.mother)}${rel('Spouse',p.spouse)}
  ${profileValue('Brothers / Sisters',relationButtons(siblings))}
  ${profileValue('Children',relationButtons(children))}
  ${(()=>{const photos=familyAlbum.filter(x=>(x.memberIds||[x.memberId]).includes(p.id));return `<div style="margin:12px 0"><strong style="display:block;margin-bottom:8px">Album Photos (${photos.length})</strong>${photos.length?`<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:8px">${photos.map(x=>`<button type="button" data-album-open="${esc(x.id)}" style="border:0;background:transparent;padding:0;text-align:left"><img src="${esc(x.photo)}" alt="${esc(x.title||'Family Photo')}" style="width:100%;height:82px;object-fit:cover;border-radius:8px"><small style="display:block;overflow-wrap:anywhere">${esc(x.title||'Family Photo')}</small></button>`).join('')}</div>`:'<span style="color:#9aa395">No linked album photos</span>'}</div>`})()}
  ${profileValue('Stories',familyStories.filter(x=>x.memberId===p.id).map(x=>esc(x.title||'Family Story')).join(' · '))}
  ${profileValue('Timeline',familyTimeline.filter(x=>(x.memberIds||[x.memberId]).includes(p.id)).map(x=>esc(x.title||'Timeline Event')).join(' · '))}
  ${profileValue('Events',customEvents.filter(x=>(x.memberIds||[x.memberId]).includes(p.id)).map(x=>esc(x.name||'Family Event')).join(' · '))}
  ${profileValue('Notes',esc(p.notes||''))}
 `;
 $("profileModal").classList.add("show");
}
function closeMemberProfile(){$("profileModal").classList.remove("show");activeProfileId=""}
const memberDirFilter={q:"",gender:"all",status:"all"};
function renderMembers(){
 const f=memberDirFilter,q=f.q.trim().toLowerCase();
 const list=peopleByName().filter(p=>{
  if(f.gender!=="all"&&(p.gender||"")!==f.gender)return false;
  const st=livingStatus(p);
  if(f.status!=="all"&&st!==f.status)return false;
  if(q&&![p.name,p.nickname,autoRelation(p),st].join(" ").toLowerCase().includes(q))return false;
  return true;
 });
 const cnt=$("memberDirCount");if(cnt)cnt.textContent=`${list.length} of ${people.length} members`;
 $("memberList").innerHTML=list.map(p=>{
  const status=livingStatus(p),age=memberAge(p);
  const avatar=p.photo?`<img class="mdir-av" src="${esc(p.photo)}" alt="">`:`<span class="mdir-av mdir-ph">${p.gender==="Female"?"👩":p.gender==="Male"?"👨":"👤"}</span>`;
  const genderMark=p.gender==="Male"?`<span class="mdir-gender male" title="Male">♂</span>`:p.gender==="Female"?`<span class="mdir-gender female" title="Female">♀</span>`:"";
  const lifeMark=status==="Deceased"?`<span class="mdir-life deceased" title="Deceased">🕊️</span>`:`<span class="mdir-life living" title="Living">●</span>`;
  return `<div class="member-row mdir-row"><div class="mdir-top" data-prof="${esc(p.id)}" role="button" tabindex="0">${avatar}<div class="mdir-info"><strong>${genderMark}${esc(p.name)}${age!==""?` (${age})`:""} ${lifeMark}</strong><small>${esc(autoRelation(p))}</small></div></div><div class="mdir-card-actions"><button class="secondary" data-edit="${esc(p.id)}">Edit</button><button class="danger" data-del="${esc(p.id)}">Delete</button></div></div>`;
 }).join("")||(people.length?"<p>No members match this search or filter.</p>":"<p>No members yet.</p>");
 const sec=$("membersView");
 if(sec&&!sec._mdirWired){sec._mdirWired=true;
  sec.addEventListener("click",e=>{const t=e.target.closest(".mdir-top[data-prof]");if(t)window.showMemberProfile(t.dataset.prof)});
  $("memberDirSearch").addEventListener("input",e=>{memberDirFilter.q=e.target.value;renderMembers()});
  sec.querySelectorAll(".mdir-chips").forEach(row=>row.addEventListener("click",e=>{
   const b=e.target.closest("button[data-v]");if(!b)return;
   memberDirFilter[row.dataset.mdir]=b.dataset.v;
   row.querySelectorAll("button").forEach(x=>x.classList.toggle("on",x===b));
   renderMembers();
  }));
 }
}
function render(){
 // Keep the member directory usable even if a tree-layout rendering issue occurs.
 renderMembers();
 if($("albumView")&&$("albumView").style.display!=="none")renderAlbum();
 if($("storiesView")&&$("storiesView").style.display!=="none")renderStories();
 if($("timelineView")&&$("timelineView").style.display!=="none")renderTimeline();
 if($("searchView")&&$("searchView").style.display!=="none")renderFamilySearch($("familySearchInput").value);
 refreshBranchSelector();
 try{renderTree()}catch(err){console.error("Family Tree render error:",err);$("tree").innerHTML='<div class="empty"><strong>Family members are saved</strong>The tree view could not be drawn. Please reopen the app or check the family links.</div>'}
 localSave();
 renderTomorrowEventNotice();
 requestAnimationFrame(()=>fitTreeToFrame());
}

function parseEventDate(value){
 const v=String(value||"").trim();let m=v.match(/^(\d{4})-(\d{2})-(\d{2})$/);
 if(m)return new Date(+m[1],+m[2]-1,+m[3],12);
 m=v.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
 if(m)return new Date(+m[3],+m[2]-1,+m[1],12);
 return null;
}
function eventDateForYear(value,year){
 const d=parseEventDate(value);if(!d)return null;
 return new Date(year,d.getMonth(),d.getDate(),12);
}
function daysUntil(date,now){const a=new Date(now.getFullYear(),now.getMonth(),now.getDate());const b=new Date(date.getFullYear(),date.getMonth(),date.getDate());return Math.round((b-a)/86400000)}
function allUpcomingEvents(){
 const now=new Date(),year=now.getFullYear(),items=[];
 for(const p of people){
  const deceased=String(livingStatus(p)||"").toLowerCase()==="deceased";
 for(const [key,label,emoji] of [["birth","Birthday","🎂"],["weddingDate","Wedding Anniversary","💍"],["death","Death Anniversary","🕯️"]]){
   const spouseId=key==="weddingDate"?(partnerIds(p)[0]||""):"";
   const spouse=spouseId?getById(spouseId):null;
   // A married couple is represented by one shared anniversary card, not two duplicates.
   if(key==="weddingDate"&&spouse&&String(p.id)>String(spouse.id))continue;
   const eventValue=key==="weddingDate"?(p[key]||spouse?.weddingDate):p[key];
   if(!eventValue)continue;
   let d=eventDateForYear(eventValue,year);if(!d)continue;if(daysUntil(d,now)<0)d=eventDateForYear(eventValue,year+1);
   const memorial=key==="birth"&&deceased;
   items.push({id:`${p.id}:${key}`,name:memorial?"Birth Remembrance":label,emoji:memorial?"🕯️":emoji,date:d,member:key==="weddingDate"&&spouse?`${p.name} & ${spouse.name}`:p.name,memberId:p.id,folks:key==="weddingDate"&&spouse?[p,spouse]:[p],source:"member",kind:memorial?"memorial":key==="birth"?"birthday":key==="weddingDate"?"wedding":"death",days:daysUntil(d,now)});
  }
 }
 for(const ev of customEvents){
  const original=parseEventDate(ev.date);if(!original)continue;let d=original;
  if(ev.repeat==="yes"){d=eventDateForYear(ev.date,year);if(daysUntil(d,now)<0)d=eventDateForYear(ev.date,year+1)}
  const linkedIds=ev.memberIds||[ev.memberId];const linked=(linkedIds||[]).map(id=>people.find(p=>p.id===id)).filter(Boolean);
  const celMeta=window.FTCelebrations?window.FTCelebrations.inferCelebrationMeta(ev.name,ev.categoryOther||ev.category):{isCelebration:false,emoji:"📅",theme:""};
  const def=celMeta.celebrationDef||null;
  if(daysUntil(d,now)>=0)items.push({
   id:ev.id,name:ev.name,emoji:celMeta.emoji||"📅",date:d,
   member:linked.map(p=>p.name).join(", ")||"Family",memberId:linked[0]?.id||ev.memberId,memberIds:linkedIds,folks:linked.slice(0,2),
   source:"custom",kind:celMeta.isCelebration?"celebration":"custom",days:daysUntil(d,now),
   category:ev.category,categoryOther:ev.categoryOther,place:ev.place,description:ev.description,
   celebrationTheme:celMeta.theme||"",imageUrl:def?.imageUrl||(window.FTEventArtwork&&window.FTEventArtwork.imageFor({id:ev.id,name:ev.name,category:ev.category,theme:celMeta.theme}))||'',mlTitle:def?.mlTitle||"",hijriLabel:def?.hijriLabel||"",
   celebrationGreeting:def?.greeting||"",wishesTemplates:def?.wishesTemplates||null,isIslamic:!!def?.isIslamic
  });
 }
 if(window.FTCelebrations){
  for(const c of window.FTCelebrations.getCommonCelebrationsUpcoming(now,false)){
   items.push({
    id:c.id,celebrationId:c.celebrationId,name:c.name,shortTitle:c.shortTitle,mlTitle:c.mlTitle,
    emoji:c.emoji,date:c.date,days:c.days,member:c.mlTitle||c.shortTitle||c.name,
    memberId:"",folks:[],source:"celebration",kind:"celebration",
    hijriLabel:c.hijriLabel,isIslamic:c.isIslamic,isLunar:c.isLunar,isCustomDate:c.isCustomDate,
    celebrationTheme:c.theme,theme:c.theme,imageUrl:c.imageUrl||(window.FTEventArtwork&&window.FTEventArtwork.imageFor(c))||'',celebrationGreeting:c.greeting,greeting:c.greeting,
    description:c.description,category:c.category||"Festival",wishesTemplates:c.wishesTemplates
   });
  }
 }
 return items.filter(x=>x.days>=0).sort((a,b)=>a.date-b.date||a.name.localeCompare(b.name));
}
function eventKind(e){return e.kind||(e.name==="Birthday"?"birthday":e.name==="Wedding Anniversary"?"wedding":e.name==="Death Anniversary"?"death":e.name==="Birth Remembrance"?"memorial":"custom")}
function eventFaces(e){
 if(e.kind==="celebration")return `<div class="ev-faces celebration"><span class="ev-face ev-ini">${e.emoji||"🎉"}</span><i class="ev-fx a"></i><i class="ev-fx b"></i><i class="ev-fx c"></i></div>`;
 const faces=(e.folks||[]).map(p=>{const ini=esc((String(p.name||"?").trim().split(/\s+/).map(w=>w[0]).join("").slice(0,2)||"?").toUpperCase());return p.photo?`<img class="ev-face" src="${esc(p.photo)}" alt="${esc(p.name)}">`:`<span class="ev-face ev-ini">${ini}</span>`}).join(e.kind==="wedding"?'<span class="ev-heart" aria-hidden="true">♥</span>':"");
 return `<div class="ev-faces ${e.kind}">${faces||`<span class="ev-face ev-ini">${e.emoji}</span>`}<i class="ev-fx a"></i><i class="ev-fx b"></i><i class="ev-fx c"></i></div>`;
}
function renderTomorrowEventNotice(){
 const host=$("tomorrowEventNotice");if(!host)return;
 const all=allUpcomingEvents(),today=all.filter(e=>e.days===0),soon=all.filter(e=>e.days>=1&&e.days<=30).slice(0,8);
 if(!today.length&&!soon.length){host.style.display="none";host.innerHTML="";return;}
 host.style.display="block";window.__bdEvents={t:today,s:soon};
 const fmt=d=>d.toLocaleDateString(undefined,{day:"2-digit",month:"short"});
 const wish={birthday:"Happy Birthday!",wedding:"Happy Anniversary!",death:"In loving memory",memorial:"ജന്മദിന സ്മരണ · In loving memory",custom:"",celebration:""};
 host.innerHTML=(today.length?`<div class="tomorrow-event-title"><span class="tomorrow-spark">✨</span>Today's Family Events · ഇന്നത്തെ വിശേഷങ്ങൾ</div><div class="today-cards">${today.map((e,i)=>{const mainTxt=e.kind==="celebration"?e.name:e.member;const subTxt=e.kind==="celebration"?[e.mlTitle,e.hijriLabel].filter(Boolean).join(" · ")||"Festival Celebration":e.name;return `<div class="today-card ${eventKind(e)}" data-bd="t:${i}" role="button" tabindex="0">${eventFaces(e)}<div class="today-txt"><strong>${esc(mainTxt)}</strong><small>${e.emoji} ${esc(subTxt)}${wish[eventKind(e)]?" · "+wish[eventKind(e)]:""}</small></div></div>`}).join("")}</div>`:"")
 +(soon.length?`<div class="soon-title">Coming up</div><div class="soon-list">${soon.map((e,i)=>{const mainTxt=e.kind==="celebration"?e.name:e.member;const subTxt=e.kind==="celebration"?(e.mlTitle||e.hijriLabel||"Festival"):e.name;return `<div class="soon-item ${eventKind(e)}" data-bd="s:${i}" role="button" tabindex="0">${e.emoji}<span><b>${esc(mainTxt)}</b><small>${esc(subTxt)} · ${e.days===1?"Tomorrow":"in "+e.days+" days"} · ${fmt(e.date)}</small></span></div>`}).join("")}</div>`:"");
}
let eventTypeFilter="all",celSettingsOpen=false;
function ensureEventsControlsHost(listEl){
 let ch=$("ftEventsControlsHost");
 if(!ch&&listEl&&listEl.parentNode){
  ch=document.createElement("div");ch.id="ftEventsControlsHost";
  const anchor=listEl.previousElementSibling&&listEl.previousElementSibling.classList.contains("sm-lf")?listEl.previousElementSibling:listEl;
  listEl.parentNode.insertBefore(ch,anchor);
 }
 return ch;
}
function renderEventsFilterAndSettings(host){
 const ch=ensureEventsControlsHost(host);if(!ch)return;
 const hijriToday=window.FTCelebrations?window.FTCelebrations.getTodayHijriDateLabel(new Date()):"";
 const prefs=window.FTCelebrations?window.FTCelebrations.getPrefs():{disabledIds:[],customDates:{},islamicOffsetDays:0};
 const defs=window.FTCelebrations?window.FTCelebrations.COMMON_CELEBRATIONS:[];
 let panelHtml="";
 if(celSettingsOpen&&window.FTCelebrations){
  panelHtml=`<div class="ft-cel-panel">
   <div class="ft-moon-bar">
    <strong>🌙 Islamic Moon-Sighting Global Offset:</strong>
    <div class="ft-moon-btns">${[-2,-1,0,1,2].map(off=>`<button type="button" class="secondary${prefs.islamicOffsetDays===off?" on":""}" data-moon-offset="${off}" data-ft-write="1">${off===0?"Standard (0)":(off>0?"+"+off+" Day"+(off>1?"s":""):off+" Day"+(off<-1?"s":""))}</button>`).join("")}</div>
   </div>
   <div class="ft-cel-grid">${defs.map(def=>{
    const res=window.FTCelebrations.resolveCelebrationDate(def,prefs,new Date());
    const enabled=!prefs.disabledIds.includes(def.id);
    const iso=window.FTCelebrations.toIsoDateString(res.date);
    return `<div class="ft-cel-row">
     <div class="ft-cel-top">
      <label><input type="checkbox" data-cel-toggle="${esc(def.id)}" data-ft-write="1" ${enabled?"checked":""}><span>${esc(def.emoji)} ${esc(def.title)}</span></label>
      <div>${def.hijriLabel?`<span class="ft-hijri-badge">${esc(def.hijriLabel)}</span>`:""}${res.isCustomDate?'<span class="ft-custom-badge">Custom</span>':""}</div>
     </div>
     <small class="muted">${esc(def.mlTitle)} · Next: ${res.date.toLocaleDateString(undefined,{day:"2-digit",month:"short",year:"numeric"})}</small>
     ${(def.isLunar||def.isIslamic)?`<div class="ft-lunar-ctl">
      <button type="button" class="secondary" data-cel-shift="-1" data-cel-id="${esc(def.id)}" data-ft-write="1">-1d</button>
      <button type="button" class="secondary" data-cel-shift="1" data-cel-id="${esc(def.id)}" data-ft-write="1">+1d</button>
      <input type="date" value="${esc(iso)}" data-cel-date="${esc(def.id)}" data-cal-only="1" data-ft-write="1" title="Custom date">
      ${res.isCustomDate?`<button type="button" class="secondary" data-cel-reset="${esc(def.id)}" data-ft-write="1">Reset</button>`:""}
     </div>`:""}
    </div>`;
   }).join("")}</div>
  </div>`;
 }
 ch.innerHTML=`<div class="ft-ev-bar">
  <div class="ft-ev-filters">
   ${[["all","All Events"],["family","👨‍👩‍👧 Family"],["festivals","🎉 Festivals"],["special","🌍 Special Days"],["islamic","🌙 Islamic"]].map(([k,lbl])=>`<button type="button" class="secondary${eventTypeFilter===k?" on":""}" data-ev-type="${k}">${lbl}</button>`).join("")}
  </div>
  <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">
   ${hijriToday?`<span class="ft-hijri-pill">🌙 Hijri: ${esc(hijriToday)}</span>`:""}
   ${window.FTCelebrations?`<button type="button" class="secondary" id="ftToggleCelSettings" data-ft-read="1">⚙️ Special Days &amp; Festival Dates</button>`:""}
  </div>
 </div>${panelHtml}`;
 ch.querySelectorAll("[data-ev-type]").forEach(b=>b.onclick=()=>{eventTypeFilter=b.dataset.evType;renderUpcomingEvents();});
 const tgl=$("ftToggleCelSettings");if(tgl)tgl.onclick=()=>{celSettingsOpen=!celSettingsOpen;renderUpcomingEvents();};
 ch.querySelectorAll("[data-moon-offset]").forEach(b=>b.onclick=()=>{window.FTCelebrations.setIslamicMoonOffsetDays(Number(b.dataset.moonOffset));renderUpcomingEvents();if(typeof window.ftRefreshTreeBanner==="function")window.ftRefreshTreeBanner();});
 ch.querySelectorAll("[data-cel-toggle]").forEach(inp=>inp.onchange=()=>{window.FTCelebrations.setCelebrationEnabled(inp.dataset.celToggle,inp.checked);renderUpcomingEvents();if(typeof window.ftRefreshTreeBanner==="function")window.ftRefreshTreeBanner();});
 ch.querySelectorAll("[data-cel-shift]").forEach(b=>b.onclick=()=>{window.FTCelebrations.shiftCelebrationDateByDays(b.dataset.celId,Number(b.dataset.celShift));renderUpcomingEvents();if(typeof window.ftRefreshTreeBanner==="function")window.ftRefreshTreeBanner();});
 ch.querySelectorAll("[data-cel-date]").forEach(inp=>inp.onchange=()=>{if(!inp.value)return;window.FTCelebrations.setCelebrationCustomDate(inp.dataset.celDate,inp.value);renderUpcomingEvents();if(typeof window.ftRefreshTreeBanner==="function")window.ftRefreshTreeBanner();});
 ch.querySelectorAll("[data-cel-reset]").forEach(b=>b.onclick=()=>{window.FTCelebrations.setCelebrationCustomDate(b.dataset.celReset,"");renderUpcomingEvents();if(typeof window.ftRefreshTreeBanner==="function")window.ftRefreshTreeBanner();});
}
function renderUpcomingEvents(){
 const host=$("upcomingEventList");if(!host)return;
 renderEventsFilterAndSettings(host);
 const range=$("eventRange")?.value||"30",q=($("eventSearch")?.value||"").trim().toLocaleLowerCase();
 const events=allUpcomingEvents().filter(e=>{
  if(range!=="all"&&e.days>Number(range))return false;
  if(eventTypeFilter==="family"&&!(e.source==="member"||(e.source==="custom"&&e.kind!=="celebration")))return false;
  if(eventTypeFilter==="festivals"&&(!(e.source==="celebration"||e.kind==="celebration")||["International","India","Kerala","Awareness"].includes(e.category)))return false;
  if(eventTypeFilter==="special"&&!["International","India","Kerala","Awareness"].includes(e.category))return false;
  if(eventTypeFilter==="islamic"&&!e.isIslamic)return false;
  if(q&&![e.name,e.shortTitle,e.mlTitle,e.member,e.category,e.categoryOther,e.place,e.description,e.hijriLabel,e.celebrationGreeting].some(v=>String(v||"").toLocaleLowerCase().includes(q)))return false;
  return true;
 });
 window.__ftRenderedUpcomingEvents=events;
 fillMemberSelect("customEventMember");
 renderTomorrowEventNotice();
 host.innerHTML=events.map((e,idx)=>{
  const record=e.source==="custom"?(customEvents.find(v=>v.id===e.id)||{}):{};
  const desc=e.description||record.description||"";
  const lunarInline=(e.source==="celebration"&&(e.isLunar||e.isIslamic)&&window.FTCelebrations)?`<div class="ft-lunar-ctl"><button type="button" class="secondary" data-ev-shift="-1" data-cel-id="${esc(e.celebrationId)}" data-ft-write="1">-1d</button><button type="button" class="secondary" data-ev-shift="1" data-cel-id="${esc(e.celebrationId)}" data-ft-write="1">+1d</button>${e.isCustomDate?`<button type="button" class="secondary" data-ev-reset="${esc(e.celebrationId)}" data-ft-write="1">Reset</button>`:""}</div>`:"";
  return `<article class="event-feature-card ${eventKind(e)}"><div class="event-emoji">${e.emoji}</div><div style="flex:1;min-width:0"><strong>${esc(e.name)}</strong>${e.hijriLabel?`<span class="ft-hijri-badge">${esc(e.hijriLabel)}</span>`:""}${e.isCustomDate?`<span class="ft-custom-badge">Custom</span>`:""}${e.category?`<small class="muted"> · ${esc(e.category)}</small>`:""}<div>${esc(e.member)}</div><small>${e.date.toLocaleDateString(undefined,{day:"2-digit",month:"short",year:"numeric"})}</small>${record.category?`<div><small>Category: ${esc(record.categoryOther||record.category)}</small></div>`:""}${record.place?`<div><small>📍 ${esc(record.place)}</small></div>`:""}${desc?`<p style="margin:6px 0;white-space:pre-wrap">${esc(desc)}</p>`:""}${lunarInline}<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:6px"><span class="event-countdown">${e.days===0?"Today":e.days===1?"Tomorrow":`In ${e.days} days`}</span>${window.FTCelebrate?`<button class="secondary" type="button" data-event-celebrate="${idx}" data-ft-read="1">${e.kind==="memorial"?"🕯️ Open Remembrance Card":"🎉 Celebrate &amp; Card"}</button>`:""}${e.memberId?`<button class="secondary" type="button" data-event-person="${esc(e.memberId)}">Open Member</button>`:""}</div></div>${e.source==="custom"?`${extraRecordActions("event",record)}<button class="danger" data-event-delete="${esc(e.id)}" type="button">Delete</button>`:""}</article>`;
 }).join("")||'<div class="empty"><strong>No upcoming events</strong>ഈ കാലയളവിൽ Upcoming Events ഒന്നുമില്ല.</div>';
}
window.renderUpcomingEvents=renderUpcomingEvents;
window.renderTomorrowEventNotice=renderTomorrowEventNotice;
let eventMemberSelection=[];
function openCustomEventForm(show=true){$("eventFormPanel").style.display=show?"block":"none";if(show){$("customEventName").value="";$("customEventDate").value="";$("customEventRepeat").value="no";$("customEventCategory").value="Birthday";$("customEventOtherCategory").value="";$("customEventOtherCategory").style.display="none";$("customEventPlace").value="";$("customEventDescription").value="";eventMemberSelection=[];fillMemberSelect("customEventMember");attachMemberSearch("customEventMember","പേര് തിരയുക");resetMemberSearch("customEventMember");renderMemberChips("eventMemberChips",eventMemberSelection,"customEventMember");}}
$("customEventCategory").addEventListener("change",()=>{$("customEventOtherCategory").style.display=$("customEventCategory").value==="Others"?"block":"none";});
$("addEventMember").onclick=()=>addSelectedMember("customEventMember","eventMemberChips",eventMemberSelection);
$("eventMemberChips").onclick=e=>removeSelectedMember(e,"eventMemberChips",eventMemberSelection);

let treeZoom=1,treeLinkState=null;
function measureTree(){
 const tree=$("tree");if(!tree)return {w:300,h:260};
 tree.style.transform="none";
 const r=tree.getBoundingClientRect();
 return {w:Math.max(tree.scrollWidth,r.width,300),h:Math.max(tree.scrollHeight,r.height,260)};
}
function applyTreeZoom(){
 const tree=$("tree"),stage=$("treeStage"),viewport=$("treeViewport");
 if(!tree||!stage||!viewport)return;
 const size=measureTree();window.__treeZoom=treeZoom;
 tree.style.transform=`scale(${treeZoom})`;
 tree.style.transformOrigin="top left";
 stage.style.padding="0px";
 stage.style.width=(size.w*treeZoom)+"px";
 stage.style.height=(size.h*treeZoom)+"px";
 stage.classList.toggle("centered",size.w*treeZoom<viewport.clientWidth-36);
 const label=$("zoomLabel");if(label)label.textContent=Math.round(treeZoom*100)+"%";
 if(!document.fullscreenElement){
  const vh=Math.round(Math.min(Math.max(size.h*treeZoom+34,240),window.innerHeight*.72));
  viewport.style.height=vh+"px";
 }
 requestAnimationFrame(()=>{
  if(treeLinkState)drawTreeLinks(treeLinkState.generationGroups,treeLinkState.personToUnit,treeLinkState.byId,treeLinkState.crossMarriageLinks);
 });
}
function fitTreeToFrame(){
 const viewport=$("treeViewport"),tree=$("tree");if(!viewport||!tree)return;
 const size=measureTree();
 const availableW=Math.max(240,viewport.clientWidth-42);
 const availableH=document.fullscreenElement?Math.max(300,window.innerHeight-210):Math.max(280,Math.min(window.innerHeight*.68,680));
 treeZoom=Math.max(.03,Math.min(1,availableW/size.w,availableH/size.h));
 applyTreeZoom();
 viewport.scrollLeft=0;viewport.scrollTop=0;
}
function resetTreeZoom(){
 treeZoom=1;applyTreeZoom();
 const viewport=$("treeViewport");if(viewport){viewport.scrollLeft=0;viewport.scrollTop=0;}
}


function zoomTreeToPerson(id,kind){
 const viewport=$("treeViewport"),tree=$("tree");
 if(!viewport||!tree)return;
 const target=Array.from(tree.querySelectorAll(".person[data-person]")).find(el=>String(el.getAttribute("data-person"))===String(id));
 if(!target)return;
 // Keep the current fitted zoom; only bring the selected card into view.
 viewport.style.scrollBehavior="auto";
 target.scrollIntoView({block:"center",inline:"center",behavior:"auto"});
}
window.zoomTreeToPerson=zoomTreeToPerson;

window.showFamilySearchResult=function(kind,id){
 if(!id)return;

 const nav=document.querySelector('.navbtn[data-page="tree"]');
 if(nav&&!nav.classList.contains("active"))nav.click();

 if(kind==="branch"){
  branchRootId=id;
  const sel=$("branchMemberSelect");
  if(sel)sel.value=id;
 }else{
  branchRootId="";
  const sel=$("branchMemberSelect");
  if(sel)sel.value="";
 }

 render();

 // Run after the render() auto-fit callback has completed.
 setTimeout(()=>{
  requestAnimationFrame(()=>{
   requestAnimationFrame(()=>zoomTreeToPerson(id,kind==="branch"?"branch":"member"));
  });
 },350);
};

async function toggleTreeFullscreen(){
 const target=$("treeViewport");
 try{
  if(document.fullscreenElement){await document.exitFullscreen();}
  else if(target.requestFullscreen){await target.requestFullscreen();}
  else{target.classList.toggle("tree-fullscreen-fallback");}
 }catch(err){target.classList.toggle("tree-fullscreen-fallback");}
}
$("treeFullscreen").onclick=toggleTreeFullscreen;
$("treeFsExit").onclick=()=>{if(document.fullscreenElement)document.exitFullscreen();else $("treeViewport").classList.remove("tree-fullscreen-fallback");};
$("showBranchBtn").onclick=()=>{const id=$("branchMemberSelect").value;if(!id){alert("Please select a family member first.");return}branchRootId=id;render();};
$("fullFamilyBtn").onclick=()=>{branchRootId="";render();};
document.addEventListener("fullscreenchange",()=>{$("treeFullscreen").textContent=document.fullscreenElement?"⤢ Exit Full Screen":"⛶ Full Screen";requestAnimationFrame(()=>fitTreeToFrame());});
$("zoomIn").onclick=()=>{treeZoom=Math.min(2,treeZoom+.1);applyTreeZoom()};
$("zoomOut").onclick=()=>{treeZoom=Math.max(.12,treeZoom-.1);applyTreeZoom()};
$("fitTree").onclick=fitTreeToFrame;
(function(){const vp=$("treeViewport"),tree=$("tree"),stage=$("treeStage");if(!vp)return;
 let size=null;const MINZ=.03,MAXZ=3;
 const fast=()=>{tree.style.transform=`scale(${treeZoom})`;tree.style.transformOrigin="top left";stage.style.width=(size.w*treeZoom)+"px";stage.style.height=(size.h*treeZoom)+"px"};
 const fitZ=()=>{const w=Math.max(240,vp.clientWidth-42),h=Math.max(280,Math.min(innerHeight*.68,680));return Math.max(.03,Math.min(1,w/Math.max(tree.offsetWidth,300),h/Math.max(tree.offsetHeight,260)))};
 const mode=()=>vp.classList.toggle('zoomed',treeZoom>fitZ()*1.08);
const srel=()=>{const s=stage.getBoundingClientRect(),v=vp.getBoundingClientRect();return [s.left-v.left,s.top-v.top]};
 const zoomAt=(nz,fx,fy,final)=>{nz=Math.max(MINZ,Math.min(MAXZ,nz));if(!size)size={w:Math.max(tree.offsetWidth,300),h:Math.max(tree.offsetHeight,260)};const old=treeZoom;
  if(nz===old){if(final){applyTreeZoom();size=null;mode()}return}
  const [sx,sy]=srel(),cpx=(fx-sx)/old,cpy=(fy-sy)/old;treeZoom=nz;fast();if(final){applyTreeZoom()}
  const [nx,ny]=srel();vp.scrollLeft+=nx+cpx*nz-fx;vp.scrollTop+=ny+cpy*nz-fy;if(final){size=null;mode()}};
 const pts=new Map();let pan=null,pinch=null,moved=false,lastTap=0,lastTapXY=null,endT;
 const rel=e=>{const b=vp.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top]};
 vp.addEventListener("pointerdown",e=>{if(e.pointerType==="mouse"&&e.button!==0)return;pts.set(e.pointerId,[e.clientX,e.clientY]);moved=false;size={w:Math.max(tree.offsetWidth,300),h:Math.max(tree.offsetHeight,260)};
  if(pts.size===1&&e.pointerType!=="touch"){pan={x:e.clientX,y:e.clientY,sl:vp.scrollLeft,st:vp.scrollTop}}
  if(pts.size===2){const [p1,p2]=[...pts.values()];pinch={d:Math.hypot(p1[0]-p2[0],p1[1]-p2[1]),z:treeZoom};pan=null;moved=true}});
 vp.addEventListener("pointermove",e=>{if(!pts.has(e.pointerId))return;pts.set(e.pointerId,[e.clientX,e.clientY]);
  if(pinch&&pts.size>=2){const [p1,p2]=[...pts.values()];const d=Math.hypot(p1[0]-p2[0],p1[1]-p2[1]);const b=vp.getBoundingClientRect();const fx=(p1[0]+p2[0])/2-b.left,fy=(p1[1]+p2[1])/2-b.top;zoomAt(pinch.z*d/pinch.d,fx,fy,false);e.preventDefault();return}
  if(pan){const dx=e.clientX-pan.x,dy=e.clientY-pan.y;if(!moved&&Math.hypot(dx,dy)<6)return;if(!moved){moved=true;try{vp.setPointerCapture(e.pointerId)}catch(_){}}vp.scrollLeft=pan.sl-dx;vp.scrollTop=pan.st-dy;vp.classList.add("panning")}});
 const up=e=>{if(!pts.has(e.pointerId))return;pts.delete(e.pointerId);
  if(pinch&&pts.size<2){pinch=null;zoomAt(treeZoom,0,0,true);pan=null;return}
  if(pts.size===0){const wasMoved=moved;pan=null;vp.classList.remove("panning");
   if(!wasMoved&&e.type==="pointerup"){const now=Date.now(),[x,y]=rel(e);if(now-lastTap<320&&lastTapXY&&Math.hypot(x-lastTapXY[0],y-lastTapXY[1])<30){const onCard=e.target.closest&&e.target.closest(".person");if(!onCard){if(vp.classList.contains('zoomed'))fitTreeToFrame();else zoomAt(treeZoom*2.2,x,y,true)}lastTap=0}else{lastTap=now;lastTapXY=[x,y]}}
   else if(wasMoved){vp.dataset.dragged="1";setTimeout(()=>{delete vp.dataset.dragged},60)}}};
 vp.addEventListener("pointerup",up);vp.addEventListener("pointercancel",up);
 vp.addEventListener("click",e=>{if(vp.dataset.dragged){e.stopPropagation();e.preventDefault()}},true);
 vp.addEventListener("wheel",e=>{if(!e.ctrlKey&&!matchMedia("(pointer:fine)").matches)return;e.preventDefault();const [x,y]=rel(e);if(!size)size=measureTree();zoomAt(treeZoom*Math.exp(-e.deltaY*(e.ctrlKey?.01:.0015)),x,y,false);clearTimeout(endT);endT=setTimeout(()=>{zoomAt(treeZoom,0,0,true)},180)},{passive:false});
 const fi=$("fitIcon");if(fi)fi.onclick=()=>{fitTreeToFrame();setTimeout(mode,50)};setTimeout(mode,800);
})();
$("resetTree").onclick=resetTreeZoom;
window.addEventListener("resize",()=>requestAnimationFrame(()=>{if($("treeView").style.display!=="none")applyTreeZoom()}));
function memberOptionLabel(person){const name=String(person.name||"").trim(),nickname=String(person.nickname||"").trim();return nickname?`${name} (${nickname})`:name;}
function memberSearchMatches(option,query){
 if(!query)return true;
 const words=String(option.dataset.searchText||option.textContent||"").toLocaleLowerCase().replace(/[()]/g," ").split(/\s+/).filter(Boolean);
 const terms=query.toLocaleLowerCase().split(/\s+/).filter(Boolean);
 return terms.every(term=>words.some(word=>word.startsWith(term)));
}
function attachMemberSearch(selectId,placeholder){
 const select=$(selectId);if(!select||select.dataset.searchReady)return;
 const wrap=document.createElement("div");wrap.className="member-search-wrap";
 const trigger=document.createElement("button");trigger.type="button";trigger.className="member-search-trigger secondary";
 const menu=document.createElement("div");menu.className="member-search-menu";
 const search=document.createElement("input");search.type="search";search.className="member-search";search.placeholder=placeholder;search.setAttribute("aria-label",placeholder);search.autocomplete="off";
 const results=document.createElement("div");results.className="member-search-results";
 menu.append(search,results);wrap.append(trigger,menu);select.parentNode.insertBefore(wrap,select);select.classList.add("member-select-native");select.dataset.searchReady="1";
 function renderOptions(){
  const q=search.value.trim().toLocaleLowerCase();results.innerHTML="";
  [...select.options].filter(option=>!option.value||memberSearchMatches(option,q)).forEach(option=>{
   const item=document.createElement("button");item.type="button";item.className="member-search-option secondary";item.textContent=option.textContent;
   item.addEventListener("click",()=>{select.value=option.value;select.dispatchEvent(new Event("change",{bubbles:true}));wrap.classList.remove("open");search.value="";updateTrigger();});results.append(item);
  });
  if(!results.children.length){const empty=document.createElement("div");empty.className="member-search-empty";empty.textContent="പേരൊന്നും കണ്ടെത്തിയില്ല";results.append(empty)}
 }
 function updateTrigger(){const selected=select.options[select.selectedIndex];trigger.textContent=selected?selected.textContent:"Not linked";}
 trigger.addEventListener("click",()=>{document.querySelectorAll(".member-search-wrap.open").forEach(w=>{if(w!==wrap)w.classList.remove("open")});wrap.classList.toggle("open");if(wrap.classList.contains("open")){search.value="";renderOptions();search.focus()}});
 search.addEventListener("input",renderOptions);
 select.addEventListener("change",updateTrigger);
 select._memberSearch={search,renderOptions,updateTrigger,wrap};updateTrigger();renderOptions();
}
function resetMemberSearch(selectId){const select=$(selectId);if(!select||!select._memberSearch)return;const ui=select._memberSearch;ui.search.value="";ui.wrap.classList.remove("open");ui.updateTrigger();ui.renderOptions();}
["father","mother","spouse","siblingPicker"].forEach(id=>attachMemberSearch(id,"പേര് തിരയുക (ഉദാ: A, An, Ani)"));
document.addEventListener("click",e=>{if(!e.target.closest(".member-search-wrap"))document.querySelectorAll(".member-search-wrap.open").forEach(w=>w.classList.remove("open"))});

// Automatically format member-entered words as "You Can Do It" (Title Case).
// This changes the actual field value, so saved names/notes are normalized too.
function formatWordsTitleCase(value){
 return String(value||'').replace(/\p{L}[\p{L}\p{M}]*/gu, word => {
  const chars = Array.from(word);
  return chars.length ? chars[0].toLocaleUpperCase() + chars.slice(1).join('').toLocaleLowerCase() : word;
 });
}
['name','nickname','notes'].forEach(id=>{
 const field=$(id);if(!field)return;
 field.addEventListener('input',()=>{
  const start=field.selectionStart,end=field.selectionEnd;
  const before=field.value;
  const after=formatWordsTitleCase(before);
  if(after!==before){
   const newStart=formatWordsTitleCase(before.slice(0,start)).length;
   const newEnd=formatWordsTitleCase(before.slice(0,end)).length;
   field.value=after;
   try{field.setSelectionRange(newStart,newEnd)}catch(_){/* unsupported input type */}
  }
 });
});

function openModal(p=null){
 $("memberForm").reset();$("memberId").value=p?.id||"";$("photoFile").value="";$("photoPreview").dataset.photo="";$("photoPreview").style.display="none";$("modalTitle").textContent=p?"Edit Family Member":"Add Family Member";
 for(let id of ["father","mother","spouse"]){$(id).innerHTML='<option value="">Not linked</option>'+peopleByName(people.filter(x=>x.id!==p?.id)).map(x=>`<option value="${x.id}" data-search-text="${esc(`${x.name||""} ${x.nickname||""}`)}">${esc(memberOptionLabel(x))}</option>`).join("")}
 $("siblingPicker").innerHTML='<option value="">Select sibling</option>'+peopleByName(people.filter(x=>x.id!==p?.id)).map(x=>`<option value="${x.id}" data-search-text="${esc(`${x.name||""} ${x.nickname||""}`)}">${esc(memberOptionLabel(x))}</option>`).join("");
 siblingSelection=p?[...(p.siblings||[])]:[];["father","mother","spouse","siblingPicker"].forEach(id=>{resetMemberSearch(id);const ui=$(id)._memberSearch;if(ui)ui.renderOptions()});renderSiblingChips();
 if(p){$("name").value=p.name||"";$("nickname").value=p.nickname||"";$("gender").value=p.gender||"";$("father").value=p.father||"";$("mother").value=p.mother||"";$("spouse").value=p.spouse||"";$("weddingDate").value=displayDate(p.weddingDate);$("birth").value=displayDate(p.birth);$("death").value=displayDate(p.death);$("livingStatus").value=p.livingStatus||(p.death?"Deceased":"Living");$("notes").value=p.notes||"";if(p.photo){$("photoPreviewImg").src=p.photo;$("photoPreview").style.display="flex"}}
 ["father","mother","spouse","siblingPicker"].forEach(id=>{const ui=$(id)._memberSearch;if(ui)ui.updateTrigger()});
 refreshAutoFields();
 $("memberModal").classList.add("show");
}
function closeModal(){$("memberModal").classList.remove("show")}
async function savePerson(data){
 // Take a stable copy of the selected sibling IDs before any rendering or async work.
 const selectedSiblings=[...new Set((Array.isArray(data.siblings)?data.siblings:[]).map(String).filter(id=>id&&id!==data.id&&getById(id)))];
 data={...data,siblings:selectedSiblings};
 const previous=getById(data.id),updates=new Map();
 updates.set(data.id,{...data,siblings:[...selectedSiblings]});
 const put=item=>{if(item&&item.id)updates.set(item.id,item)};
 // Keep spouse links reciprocal.
 if(previous?.spouse&&previous.spouse!==data.spouse){
  const old=getById(previous.spouse);if(old?.spouse===data.id)put({...old,spouse:''});
 }
 if(data.spouse){
  const partner=getById(data.spouse);
  if(partner){
   if(partner.spouse&&partner.spouse!==data.id){const displaced=getById(partner.spouse);if(displaced?.spouse===partner.id)put({...displaced,spouse:''});}
   put({...partner,spouse:data.id});
  }
 }
 // Keep wedding date identical on both spouse profiles, whichever profile is edited.
 if(data.spouse){
  const partner=getById(data.spouse);
  if(partner){
   const sharedWeddingDate=String(data.weddingDate||"").trim()||String(partner.weddingDate||"").trim();
   // If the user explicitly clears the date on the edited profile, clear it on both.
   const weddingWasEdited=!!previous&&String(previous.weddingDate||"")!==String(data.weddingDate||"");
   const finalDate=weddingWasEdited?String(data.weddingDate||"").trim():sharedWeddingDate;
   data={...data,weddingDate:finalDate};
   put({...partner,weddingDate:finalDate,spouse:data.id});
   updates.set(data.id,{...data,siblings:[...selectedSiblings]});
  }
 }
 // Reconcile both sides of every old/new sibling link. This also handles edits
 // where a sibling is removed and another is added in the same save.
 const affected=new Set([...(previous?.siblings||[]),...selectedSiblings]);
 for(const sid of affected){
  const sib=getById(sid);if(!sib)continue;
  const links=new Set(Array.isArray(sib.siblings)?sib.siblings:[]);
  links.delete(data.id);
  if(selectedSiblings.includes(sid))links.add(data.id);
  put({...sib,siblings:[...links]});
 }
 if(cloud){
  if(!user)throw new Error('Please sign in to the shared family tree before saving.');
  // Include any family members whose sibling list gains an automatic shared-parent link.
  const candidate=new Map(people.map(p=>[p.id,p]));
  for(const item of updates.values())candidate.set(item.id,item);
  const autoLinked=normalizeFamilyData([...candidate.values()]);
  for(const person of autoLinked){
   const before=candidate.get(person.id);
   const oldLinks=[...(before?.siblings||[])].sort().join('|');
   const newLinks=[...(person.siblings||[])].sort().join('|');
   if(oldLinks!==newLinks||updates.has(person.id))updates.set(person.id,person);
  }
  for(const item of updates.values())await setDoc(doc(db,'familyMembers',item.id),item);
 }else{
  const byId=new Map(people.map(p=>[p.id,p]));
  for(const item of updates.values())byId.set(item.id,item);
  people=normalizeFamilyData([...byId.values()]);
  render();
 }
}

async function deletePerson(id){if(!confirm("ഈ കുടുംബാംഗത്തെ Delete ചെയ്യട്ടേ? ഈ വ്യക്തിയുമായുള്ള Family Links-ുകളും നീക്കം ചെയ്യപ്പെടും.\n\nYes അമർത്തിയാൽ മാത്രം Delete ചെയ്യും."))return;
 if(cloud){await deleteDoc(doc(db,"familyMembers",id))}
 else{people=people.filter(p=>p.id!==id);people.forEach(p=>{if(p.father===id)p.father="";if(p.mother===id)p.mother="";if(p.spouse===id)p.spouse="";p.siblings=(p.siblings||[]).filter(x=>x!==id)});render()}}
document.addEventListener("click",e=>{
 const profilePhoto=e.target.closest("[data-profile-photo-open]");
 if(profilePhoto){
  let viewer=document.getElementById("profilePhotoViewer");
  if(!viewer){
   viewer=document.createElement("div");viewer.id="profilePhotoViewer";
   viewer.setAttribute("role","dialog");viewer.setAttribute("aria-modal","true");viewer.setAttribute("aria-label","Enlarged profile photo");
   viewer.style.cssText="position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.88);display:flex;align-items:center;justify-content:center;padding:18px;cursor:zoom-out";
   viewer.innerHTML='<button type="button" aria-label="Close enlarged photo" style="position:absolute;top:16px;right:18px;width:42px;height:42px;border:0;border-radius:50%;background:rgba(255,255,255,.18);color:#fff;font-size:28px;cursor:pointer">×</button><img alt="" style="display:block;max-width:96vw;max-height:90vh;width:auto;height:auto;object-fit:contain;border-radius:10px;box-shadow:0 8px 40px rgba(0,0,0,.45);cursor:default">';
   viewer.addEventListener("click",ev=>{if(ev.target===viewer||ev.target.tagName==="BUTTON")viewer.remove()});
   document.body.appendChild(viewer);
  }
  const enlarged=viewer.querySelector("img");enlarged.src=profilePhoto.currentSrc||profilePhoto.src;enlarged.alt=profilePhoto.alt||"Profile photo";
  return;
 }
 const related=e.target.closest("[data-profile-related]");
 if(related){showMemberProfile(related.dataset.profileRelated);return;}
 const personCard=e.target.closest(".person[data-person]");
 if(personCard&&!e.target.closest("button")){showMemberProfile(personCard.dataset.person);return;}
 let edit=e.target.closest("[data-edit]");if(edit)openModal(getById(edit.dataset.edit));
 let del=e.target.closest("[data-del]");if(del)deletePerson(del.dataset.del).catch(err=>alert(err.message));
});
$("addBtn").onclick=$("addBtn2").onclick=()=>openModal();$("cancelModal").onclick=closeModal;
$("closeProfile").onclick=$("profileCloseBottom").onclick=closeMemberProfile;
$("profileEdit").onclick=()=>{const id=activeProfileId;closeMemberProfile();if(id)openModal(getById(id));};
$("profileModal").addEventListener("click",e=>{if(e.target===$("profileModal"))closeMemberProfile()});

["gender","father","mother","spouse"].forEach(id=>$(id).addEventListener("change",refreshAutoFields));
syncLivingStatusFromDeathDate();
$("death").addEventListener("change",syncLivingStatusFromDeathDate);
$("death").addEventListener("input",syncLivingStatusFromDeathDate);
$("addSibling").onclick=()=>{const picker=$("siblingPicker"),id=String(picker.value||"");if(!id)return;if(id!==$("memberId").value&&!siblingSelection.includes(id)){siblingSelection=[...siblingSelection,id];renderSiblingChips();refreshAutoFields()}picker.value="";resetMemberSearch("siblingPicker");};
$("siblingChips").onclick=e=>{const b=e.target.closest("[data-remove-sibling]");if(!b)return;siblingSelection=siblingSelection.filter(id=>id!==b.dataset.removeSibling);renderSiblingChips();refreshAutoFields()};
function compressPhoto(file){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=()=>reject(new Error("Could not read the selected photo."));reader.onload=()=>{const img=new Image();img.onerror=()=>reject(new Error("This image format could not be opened."));img.onload=()=>{const max=900,scale=Math.min(1,max/Math.max(img.width,img.height));const canvas=document.createElement("canvas");canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);resolve(canvas.toDataURL("image/jpeg",.76))};img.src=reader.result};reader.readAsDataURL(file)})}
// Album originals are kept as Blobs in IndexedDB; compression never overwrites them.
const PHOTO_DB_NAME="ourFamilyPhotoOriginals",PHOTO_DB_VERSION=1,PHOTO_STORE="originals";
function openPhotoDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open(PHOTO_DB_NAME,PHOTO_DB_VERSION);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(PHOTO_STORE))req.result.createObjectStore(PHOTO_STORE)};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error||new Error("Photo storage could not be opened."))})}
async function saveOriginalBlob(key,blob){const db=await openPhotoDB();return new Promise((resolve,reject)=>{const tx=db.transaction(PHOTO_STORE,"readwrite");tx.objectStore(PHOTO_STORE).put(blob,key);tx.oncomplete=()=>{db.close();resolve(true)};tx.onerror=()=>{db.close();reject(tx.error||new Error("Original photo could not be saved."))}})}
async function getOriginalBlob(key){if(!key)return null;const db=await openPhotoDB();return new Promise((resolve,reject)=>{const tx=db.transaction(PHOTO_STORE,"readonly"),req=tx.objectStore(PHOTO_STORE).get(key);req.onsuccess=()=>{const v=req.result||null;db.close();resolve(v)};req.onerror=()=>{db.close();reject(req.error)}})}
async function deleteOriginalBlob(key){if(!key)return;const db=await openPhotoDB();return new Promise((resolve,reject)=>{const tx=db.transaction(PHOTO_STORE,"readwrite");tx.objectStore(PHOTO_STORE).delete(key);tx.oncomplete=()=>{db.close();resolve(true)};tx.onerror=()=>{db.close();reject(tx.error)}})}
function fileToDataURL(file){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=()=>reject(new Error("Could not read photo."));r.readAsDataURL(file)})}
async function canvasDataURL(file,maxEdge,quality){const url=await fileToDataURL(file);return new Promise((resolve,reject)=>{const img=new Image();img.onerror=()=>reject(new Error("This image format could not be opened."));img.onload=()=>{const scale=Math.min(1,maxEdge/Math.max(img.width,img.height)),canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);let out=canvas.toDataURL("image/webp",quality);if(!out.startsWith("data:image/webp"))out=canvas.toDataURL("image/jpeg",quality);resolve(out)};img.src=url})}
async function albumImageVariants(file){const [photo,thumbnail]=await Promise.all([canvasDataURL(file,1600,.84),canvasDataURL(file,320,.72)]);let sha256="";if(window.crypto&&crypto.subtle){const digest=await crypto.subtle.digest("SHA-256",await file.arrayBuffer());sha256=[...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,"0")).join("")}return {photo,thumbnail,sha256}}
function dataURLToBlob(data){const parts=String(data||"").split(",",2),mime=(parts[0].match(/data:([^;]+)/)||[])[1]||"application/octet-stream",raw=atob(parts[1]||""),bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);return new Blob([bytes],{type:mime})}
function blobToDataURL(blob){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=()=>reject(r.error);r.readAsDataURL(blob)})}
function downloadDataURL(src,name){const a=document.createElement("a");a.href=src;a.download=safeDownloadName(name||"family-photo");document.body.appendChild(a);a.click();a.remove()}
async function downloadOriginalAlbumPhoto(record){if(!record)return;let blob=null;try{blob=await getOriginalBlob(record.originalKey)}catch(e){console.warn(e)}if(blob){const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=record.originalName||safeDownloadName(record.title||"family-original")+"."+(blob.type.split("/")[1]||"jpg");document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);return}if(record.originalPhotoData){downloadDataURL(record.originalPhotoData,record.originalName||record.title);return}alert("ഈ ഫോട്ടോയുടെ Original ഈ ഉപകരണത്തിൽ ലഭ്യമല്ല. Backup restore ചെയ്തിട്ടുണ്ടോ എന്ന് പരിശോധിക്കുക.")}
async function refreshAlbumStorageUsage(){if(!$("albumPhotoStorageCount"))return;const bytes=familyAlbum.reduce((n,x)=>n+Number(x.compressedBytes||0),0);$("albumPhotoStorageCount").textContent=String(familyAlbum.length);$("albumOriginalCount").textContent=String(familyAlbum.filter(x=>x.originalKey||x.originalPhotoData).length);$("albumCompressedSize").textContent=(bytes/1024).toFixed(1)+" KB";try{const e=await navigator.storage?.estimate?.();$("albumDeviceUsage").textContent=e?.usage!=null?(e.usage/1024/1024).toFixed(1)+" MB"+(e.quota?" / "+(e.quota/1024/1024).toFixed(0)+" MB":""):"Not available"}catch(e){$("albumDeviceUsage").textContent="Not available"}}

$("photoFile").onchange=async()=>{const file=$("photoFile").files[0];if(!file)return;try{const data=await compressPhoto(file);$("photoPreviewImg").src=data;$("photoPreview").style.display="flex";$("photoPreview").dataset.photo=data}catch(err){alert(err.message)}};
$("removePhoto").onclick=()=>{$("photoFile").value="";$("photoPreview").dataset.photo="";$("photoPreview").style.display="none";$("photoPreview").dataset.photo="";$("photoPreviewImg").removeAttribute("src")};
$("memberForm").onsubmit=async e=>{e.preventDefault();let id=$("memberId").value||crypto.randomUUID();let photo=$("photoPreview").dataset.photo||($("photoPreview").style.display!=="none"?$("photoPreviewImg").src:"");if($("photoPreview").style.display==="none"&&$("photoFile").files.length===0)photo="";const prev=getById(id)||{};const readVal=fid=>{const el=$(fid);return el?el.value.trim():undefined};const latS=readVal("smLat"),lngS=readVal("smLng");let data={...prev,id,livingStatus:$("livingStatus").value,name:$("name").value.trim(),nickname:$("nickname").value.trim(),gender:$("gender").value,father:$("father").value,mother:$("mother").value,spouse:$("spouse").value,siblings:siblingSelection,weddingDate:$("weddingDate").value,birth:$("birth").value,death:$("death").value,photo,notes:$("notes").value.trim(),houseName:readVal("smHouseName")??prev.houseName??"",street:readVal("smStreet")??prev.street??"",landmark:readVal("smLandmark")??prev.landmark??"",city:readVal("smCity")??prev.city??"",district:readVal("smDistrict")??prev.district??"",state:readVal("smState")??prev.state??"",pincode:readVal("smPincode")??prev.pincode??"",country:readVal("smCountry")??prev.country??"",placeId:readVal("smPlaceId")??prev.placeId??"",address:readVal("smAddr")??prev.address??"",lat:latS!=null?(latS&&isFinite(Number(latS))?Number(latS):null):(prev.lat??null),lng:lngS!=null?(lngS&&isFinite(Number(lngS))?Number(lngS):null):(prev.lng??null)};if(window.FTAddresses&&!data.address){data.address=window.FTAddresses.composeFullAddress(data)}
 try{await savePerson(data);closeModal()}catch(err){alert("Could not save: "+err.message)}};
// Album, Stories, Timeline and Search pages
function fillMemberSelect(id,placeholder="Select a member"){
 const select=$(id);if(!select)return;const current=select.value;
 select.innerHTML=`<option value="">${esc(placeholder)}</option>`+peopleByName().map(p=>`<option value="${esc(p.id)}">${esc(p.name)}${p.nickname?` (${esc(p.nickname)})`:""}</option>`).join("");
 if(people.some(p=>p.id===current))select.value=current;
}
function renderMemberChips(hostId,ids,kind){const host=$(hostId);if(!host)return;host.innerHTML=ids.map(id=>{const person=getById(id);return person?`<span style="display:inline-flex;align-items:center;gap:6px;background:#edf3e9;border:1px solid #d5e2cf;border-radius:18px;padding:5px 9px;font-size:13px;color:#243126;font-weight:600">${esc(person.name)} <button type="button" data-remove-linked-member="${esc(id)}" data-kind="${kind}" aria-label="Remove ${esc(person.name)}" style="border:0;background:transparent;color:#7b4038;padding:0 2px;font-size:17px;line-height:1">×</button></span>`:""}).join("")}
function addSelectedMember(selectId,hostId,ids){const id=String($(selectId).value||"");if(id&&!ids.includes(id))ids.push(id);$(selectId).value="";resetMemberSearch(selectId);renderMemberChips(hostId,ids,selectId)}
function removeSelectedMember(e,hostId,ids){const b=e.target.closest("[data-remove-linked-member]");if(!b)return;const i=ids.indexOf(b.dataset.removeLinkedMember);if(i>=0)ids.splice(i,1);renderMemberChips(hostId,ids,b.dataset.kind)}
function extraRecordActions(type,item){
 const count=(item.comments||[]).length;
 return `<button type="button" class="secondary" data-extra-action="favorite" data-record-type="${type}" data-record-id="${esc(item.id)}">${item.favorite?'★ Favorite':'☆ Favorite'}</button><button type="button" class="secondary" data-extra-action="comment" data-record-type="${type}" data-record-id="${esc(item.id)}">💬 Comments (${count})</button><button type="button" class="secondary" data-extra-action="share" data-record-type="${type}" data-record-id="${esc(item.id)}">↗ Share</button><button type="button" class="secondary" data-extra-action="edit" data-record-type="${type}" data-record-id="${esc(item.id)}">✏️ Edit</button>`;
}
function getExtraRecord(type,id){return ({album:familyAlbum,story:familyStories,timeline:familyTimeline,event:customEvents}[type]||[]).find(x=>x.id===id)}
function saveExtraRecords(type){const key={album:'ourFamilyAlbum',story:'ourFamilyStories',timeline:'ourFamilyTimeline',event:'ourFamilyCustomEvents'}[type];const arr={album:familyAlbum,story:familyStories,timeline:familyTimeline,event:customEvents}[type];localStorage.setItem(key,JSON.stringify(arr));({album:renderAlbum,story:renderStories,timeline:renderTimeline,event:renderUpcomingEvents}[type])()}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-extra-action]');if(!b)return;
 const type=b.dataset.recordType,id=b.dataset.recordId,action=b.dataset.extraAction,item=getExtraRecord(type,id);if(!item)return;
 if(action==='favorite'){item.favorite=!item.favorite;saveExtraRecords(type);return;}
 if(action==='comment'){const value=prompt('ഈ ഓർമ്മയെക്കുറിച്ച് ഒരു comment എഴുതുക:');if(value&&value.trim()){item.comments=Array.isArray(item.comments)?item.comments:[];item.comments.push({text:value.trim(),at:Date.now()});saveExtraRecords(type);}return;}
 if(action==='share'){
  const textValue=type==='album'?`${item.title||'Family Photo'}\n${item.caption||''}`:type==='story'?`${item.title}\n${item.text}`:type==='timeline'?`${item.title}\n${item.details||''}\n${item.date||''}`:`${item.name}\n${item.date||''}`;
  try{if(navigator.share)await navigator.share({title:item.title||item.name||'വേരും തളിരും',text:textValue});else if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(textValue);alert('Share text copied. Paste it into your preferred app.')}else prompt('Copy this text to share:',textValue);}catch(err){if(err.name!=='AbortError')alert('Share ചെയ്യാൻ കഴിഞ്ഞില്ല.');}return;
 }
 if(action==='edit'){
  if(type==='album'){const title=prompt('Photo title:',item.title||'');if(title===null)return;const caption=prompt('Description:',item.caption||'');if(caption===null)return;const place=prompt('Place:',item.place||'');if(place===null)return;item.title=title.trim();item.caption=caption.trim();item.place=place.trim();}
  else if(type==='story'){const title=prompt('Story title:',item.title||'');if(title===null)return;const body=prompt('Story:',item.text||'');if(body===null)return;item.title=title.trim();item.text=body.trim();}
  else if(type==='timeline'){const title=prompt('Timeline title:',item.title||'');if(title===null)return;const date=prompt('Date (YYYY-MM-DD):',item.date||'');if(date===null)return;const details=prompt('Details:',item.details||'');if(details===null)return;item.title=title.trim();item.date=date.trim();item.details=details.trim();}
  else if(type==='event'){const name=prompt('Event name:',item.name||'');if(name===null)return;const date=prompt('Date (YYYY-MM-DD):',item.date||'');if(date===null)return;const category=prompt('Category:',item.categoryOther||item.category||'');if(category===null)return;const place=prompt('Place:',item.place||'');if(place===null)return;const description=prompt('Description:',item.description||'');if(description===null)return;item.name=name.trim();item.date=date.trim();item.category=category.trim()||'Others';item.categoryOther='';item.place=place.trim();item.description=description.trim();}
  saveExtraRecords(type);
 }
});
const defaultAlbumCategories=["Family Events","Wedding","Reunion","Childhood","Travel","Birthday"];
function albumCategoryList(){
 let saved=[];try{saved=JSON.parse(localStorage.getItem("ourFamilyAlbumCategories")||"[]")}catch(e){console.warn("Album categories could not be read, using defaults:",e.message)}
 return [...new Set([...defaultAlbumCategories,...saved,...familyAlbum.map(x=>String(x.category||"").trim()).filter(Boolean)])];
}
function syncAlbumCategoryOptions(){
 const categories=albumCategoryList(),select=$("albumCategory"),filter=$("albumCategoryFilter");
 const selected=select.value,filtered=filter.value;
 select.innerHTML=categories.filter(c=>c!=="Others").map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join("")+`<option value="__other__">Others</option>`;
 // Keep the explicit Others option as a custom-entry trigger, while retaining any saved category named Others.
 select.value=selected==="__other__"||selected==="Others"?"__other__":(categories.includes(selected)?selected:"Family Events");
 filter.innerHTML='<option value="">All Albums</option>'+categories.map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join("");
 filter.value=categories.includes(filtered)?filtered:"";
}
function selectedAlbumCategory(){
 const chosen=$("albumCategory").value;
 if(chosen!=="__other__")return chosen;
 return $("albumCustomCategory").value.trim();
}
function rememberAlbumCategory(category){
 const value=String(category||"").trim();if(!value)return;
 let saved=[];try{saved=JSON.parse(localStorage.getItem("ourFamilyAlbumCategories")||"[]")}catch(e){console.warn("Album categories could not be read, using defaults:",e.message)}
 if(!saved.some(x=>String(x).toLocaleLowerCase()===value.toLocaleLowerCase()))saved.push(value);
 localStorage.setItem("ourFamilyAlbumCategories",JSON.stringify(saved));
 syncAlbumCategoryOptions();
}
$("albumCategory").addEventListener("change",()=>{
 const custom=$("albumCategory").value==="__other__";
 $("albumCustomCategory").style.display=custom?"block":"none";
 if(custom){$("albumCustomCategory").value="";$("albumCustomCategory").focus()}
});
let albumTrash=[];try{albumTrash=JSON.parse(localStorage.getItem("ourFamilyAlbumTrash")||"[]");if(!Array.isArray(albumTrash))albumTrash=[]}catch(e){albumTrash=[]}
let albumFavoritesOnly=false,albumSlideItems=[],albumSlideIndex=0,albumSlideTimer=null;
function saveAlbumTrash(){localStorage.setItem("ourFamilyAlbumTrash",JSON.stringify(albumTrash))}
function renderAlbumTrash(){const host=$("albumTrashGrid");if(!host)return;$("albumTrashCount").textContent=albumTrash.length?`${albumTrash.length} ഫോട്ടോകൾ`:"";host.innerHTML=albumTrash.map(x=>`<article class="member-row"><img src="${esc(x.photo||"")}" alt="" style="width:100%;height:120px;object-fit:cover;border-radius:8px"><strong>${esc(x.title||"Family Photo")}</strong><small style="display:block">${esc(x.deletedAt?new Date(x.deletedAt).toLocaleDateString():"")}</small><div class="actions" style="margin-top:8px"><button type="button" class="secondary" data-album-restore="${esc(x.id)}">↩ Restore</button><button type="button" class="danger" data-album-purge="${esc(x.id)}">Delete Forever</button></div></article>`).join("")||'<p class="empty">Trash ശൂന്യമാണ്.</p>'}
function renderAlbum(){
 syncAlbumCategoryOptions();
 fillMemberSelect("albumMember");
 const branchSelect=$("albumBranch"),branchFilter=$("albumBranchFilter");
 if(branchSelect){const old=branchSelect.value;branchSelect.innerHTML='<option value="">Select family branch</option>'+peopleByName().map(p=>`<option value="${esc(p.id)}">${esc(p.name)}${p.nickname?` (${esc(p.nickname)})`:""}</option>`).join("");if(people.some(p=>p.id===old))branchSelect.value=old;}
 if(branchFilter){const old=branchFilter.value;branchFilter.innerHTML='<option value="">All Family Branches</option>'+peopleByName().map(p=>`<option value="${esc(p.id)}">${esc(p.name)}</option>`).join("");if(people.some(p=>p.id===old))branchFilter.value=old;}
if($("albumMember")._memberSearch)resetMemberSearch("albumMember");
 const profilePhotos=people.filter(p=>p.photo).map(p=>({id:`profile-${p.id}`,memberId:p.id,photo:p.photo,title:"Profile Photo",category:"Family Events",caption:"Profile photo",source:"profile",createdAt:0}));
 const all=[...profilePhotos,...familyAlbum].sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
 const years=[...new Set(familyAlbum.map(x=>String(x.date||"").slice(0,4)).filter(y=>/^\\d{4}$/.test(y)))].sort((a,b)=>b.localeCompare(a));
 const yearSel=$("albumYearFilter"),memberSel=$("albumMemberFilter");
 if(yearSel){const v=yearSel.value;yearSel.innerHTML='<option value="">All Years</option>'+years.map(y=>`<option value="${y}">${y}</option>`).join("");yearSel.value=years.includes(v)?v:""}
 if(memberSel){const v=memberSel.value;memberSel.innerHTML='<option value="">All Members</option>'+peopleByName().map(p=>`<option value="${esc(p.id)}">${esc(p.name)}</option>`).join("");memberSel.value=people.some(p=>p.id===v)?v:""}
 ["albumBranchFilter","albumMemberFilter","albumBranch"].forEach(id=>{if(!$(id))return;attachMemberSearch(id,"പേര് തിരയുക · Search name");const u=$(id)._memberSearch;if(u){u.updateTrigger();u.renderOptions()}});
 const q=String($("albumSearch")?.value||"").trim().toLocaleLowerCase(),cat=$("albumCategoryFilter")?.value||"",branch=$("albumBranchFilter")?.value||"",year=yearSel?.value||"",member=memberSel?.value||"",place=String($("albumPlaceFilter")?.value||"").trim().toLocaleLowerCase();
 const items=all.filter(x=>{const ids=x.memberIds||[x.memberId].filter(Boolean),linked=ids.map(id=>people.find(p=>p.id===id)).filter(Boolean);const hay=[x.title,x.caption,x.place,x.category,...linked.flatMap(m=>[m.name,m.nickname])].join(" ").toLocaleLowerCase();return (!q||hay.includes(q))&&(!cat||x.category===cat)&&(!branch||x.branchId===branch)&&(!year||String(x.date||"").slice(0,4)===year)&&(!member||ids.includes(member))&&(!place||String(x.place||"").toLocaleLowerCase().includes(place))&&(!albumFavoritesOnly||x.favorite)});
 $("albumCount").textContent=`${items.length} / ${all.length} Photos`;
 $("albumGrid").innerHTML=items.map(x=>{const linked=(x.memberIds||[x.memberId]).map(id=>people.find(p=>p.id===id)).filter(Boolean);const m=linked[0]||people.find(p=>p.id===x.memberId);return `<article class="member-row" style="padding:8px"><button type="button" data-album-open="${esc(x.id)}" style="display:block;width:100%;border:0;background:transparent;padding:0;text-align:left;cursor:zoom-in"><img src="${esc(x.thumbnail||x.photo)}" loading="lazy" alt="${esc(x.title||m?.name||"Family photo")}" style="width:100%;height:190px;object-fit:cover;border-radius:9px;background:#eee"><strong style="display:block;padding:7px 3px 2px">${esc(x.title||x.caption||"Family Photo")}</strong><small>${esc(x.category||"Family Events")} · ${esc(linked.map(p=>p.name).join(", ")||m?.name||"Member not linked")}${x.branchId?` · Branch: ${esc(people.find(p=>p.id===x.branchId)?.name||"")}`:""}</small><small style="display:block">${esc(x.date||"")}${x.place?` · ${esc(x.place)}`:""}</small></button>${x.caption?`<p style="white-space:pre-wrap;margin:7px 3px">${esc(x.caption)}</p>`:""}<div class="actions" style="margin-top:8px;align-items:center"><label style="display:inline-flex;align-items:center;gap:5px;font-size:12px"><input type="checkbox" data-album-select="${esc(x.id)}" style="width:auto"> Select</label><button type="button" class="secondary" data-album-download="${esc(x.id)}">⬇ Download</button>${x.source!=="profile"?`<button type="button" class="secondary" data-album-original="${esc(x.id)}">⬇ Original</button>`:""}${x.source!=="profile"?`${extraRecordActions("album",x)}<button class="danger" type="button" data-album-delete="${esc(x.id)}">Delete</button>`:""}${linked.map(person=>`<button class="secondary" type="button" data-album-member="${esc(person.id)}">${esc(person.name)}</button>`).join("")}</div></article>`}).join("")||'<div class="empty"><strong>No matching photos</strong>ഫോട്ടോ ചേർക്കുക അല്ലെങ്കിൽ തിരച്ചിൽ മാറ്റുക.</div>';
 renderAlbumTrash();
 refreshAlbumStorageUsage();
}
function albumDownloadRecords(){
 const profilePhotos=people.filter(p=>p.photo).map(p=>({id:`profile-${p.id}`,memberId:p.id,photo:p.photo,title:"Profile Photo",source:"profile"}));
 return [...profilePhotos,...familyAlbum];
}
function safeDownloadName(value){return String(value||"family-photo").replace(/[\\/:*?"<>|]+/g,"-").replace(/\s+/g,"-").slice(0,90)||"family-photo"}
function downloadAlbumPhoto(record){
 if(!record||!record.photo){alert("ഈ ഫോട്ടോ ലഭ്യമല്ല.");return false}
 const a=document.createElement("a");a.href=record.photo;
 const ext=(String(record.photo).match(/^data:image\/(png|webp|gif|jpeg)/i)||[])[1]||"jpg";
 a.download=safeDownloadName(record.title||record.caption||"family-photo")+"."+(ext==="jpeg"?"jpg":ext);
 document.body.appendChild(a);a.click();a.remove();return true;
}
function albumCrc32(bytes){let crc=0xffffffff;for(let i=0;i<bytes.length;i++){crc^=bytes[i];for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}return (crc^0xffffffff)>>>0}
async function albumPhotoBytes(record){
 const src=record.photo;if(src.startsWith("data:")){const part=src.split(",",2)[1]||"";const raw=atob(part);const out=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);return out}
 const response=await fetch(src);if(!response.ok)throw new Error("ഫോട്ടോ ലഭ്യമല്ല");return new Uint8Array(await response.arrayBuffer())
}
async function makeAlbumZip(records){
 const enc=new TextEncoder(),local=[],central=[];let offset=0;
 for(let i=0;i<records.length;i++){
  const record=records[i],bytes=await albumPhotoBytes(record),name=enc.encode(safeDownloadName(record.title||record.caption||`family-photo-${i+1}`)+"."+((String(record.photo).match(/^data:image\/(png|webp|gif|jpeg)/i)||[])[1]||"jpg").replace("jpeg","jpg"));
  const crc=albumCrc32(bytes),lh=new Uint8Array(30+name.length),lv=new DataView(lh.buffer);lv.setUint32(0,0x04034b50,true);lv.setUint16(4,20,true);lv.setUint16(6,0,true);lv.setUint16(8,0,true);lv.setUint16(10,0,true);lv.setUint16(12,0,true);lv.setUint32(14,crc,true);lv.setUint32(18,bytes.length,true);lv.setUint32(22,bytes.length,true);lv.setUint16(26,name.length,true);lv.setUint16(28,0,true);lh.set(name,30);local.push(lh,bytes);
  const ch=new Uint8Array(46+name.length),cv=new DataView(ch.buffer);cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(8,0,true);cv.setUint16(10,0,true);cv.setUint16(12,0,true);cv.setUint16(14,0,true);cv.setUint32(16,crc,true);cv.setUint32(20,bytes.length,true);cv.setUint32(24,bytes.length,true);cv.setUint16(28,name.length,true);cv.setUint16(30,0,true);cv.setUint16(32,0,true);cv.setUint16(34,0,true);cv.setUint16(36,0,true);cv.setUint32(38,0,true);cv.setUint32(42,offset,true);ch.set(name,46);central.push(ch);offset+=lh.length+bytes.length;
 }
 const centralSize=central.reduce((n,x)=>n+x.length,0),end=new Uint8Array(22),ev=new DataView(end.buffer);ev.setUint32(0,0x06054b50,true);ev.setUint16(4,0,true);ev.setUint16(6,0,true);ev.setUint16(8,records.length,true);ev.setUint16(10,records.length,true);ev.setUint32(12,centralSize,true);ev.setUint32(16,offset,true);ev.setUint16(20,0,true);
 return new Blob([...local,...central,end],{type:"application/zip"});
}
async function downloadAlbumPhotoBatch(records){
 const valid=records.filter(x=>x&&x.photo);if(!valid.length){alert("ഡൗൺലോഡ് ചെയ്യാൻ ഫോട്ടോകൾ ഇല്ല.");return}
 const hint=$("albumDownloadHint"),buttons=[$("downloadSelectedAlbumPhotos"),$("downloadAllAlbumPhotos")];buttons.forEach(b=>b.disabled=true);if(hint)hint.textContent=`${valid.length} ഫോട്ടോകൾ ZIP ആക്കുന്നു...`;
 try{const blob=await makeAlbumZip(valid),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=`OUR-FAMILY-Photos-${new Date().toISOString().slice(0,10)}.zip`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);if(hint)hint.textContent=`${valid.length} ഫോട്ടോകൾ ZIP ഫയലായി ഡൗൺലോഡ് ചെയ്തു.`}
 catch(err){alert("ZIP തയ്യാറാക്കാൻ കഴിഞ്ഞില്ല: "+err.message)}finally{buttons.forEach(b=>b.disabled=false)}
}
$("refreshAlbumStorage").onclick=refreshAlbumStorageUsage;
$("downloadSelectedAlbumPhotos").onclick=()=>{const ids=[...document.querySelectorAll("[data-album-select]:checked")].map(el=>el.dataset.albumSelect);const records=albumDownloadRecords().filter(x=>ids.includes(x.id));downloadAlbumPhotoBatch(records)};
$("downloadAllAlbumPhotos").onclick=()=>downloadAlbumPhotoBatch(albumDownloadRecords());
$("downloadAlbumLargePhoto").onclick=()=>{const src=$("albumLargePhoto").src;const record=albumDownloadRecords().find(x=>x.id===albumModalPhotoId)||{photo:src,title:$ ("albumLargeTitle").textContent};downloadAlbumPhoto(record)};
$("addAlbumBtn").onclick=()=>{$("albumForm").style.display="block";fillMemberSelect("albumMember")};
let albumMemberSelection=[];
function resetAlbumForm(){["albumTitle","albumPlace","albumCaption","albumDate"].forEach(id=>$(id).value="");$("albumBranch").value="";$("albumCategory").value="Family Events";$("albumCustomCategory").value="";$("albumCustomCategory").style.display="none";$("albumMember").value="";albumMemberSelection=[];renderMemberChips("albumMemberChips",albumMemberSelection,"album");$("albumPhotoFile").value="";$("albumPhotoPreviewWrap").innerHTML="";$("albumPhotoPreviewWrap").style.display="none";$("albumForm").style.display="none"}
$("cancelAlbumPhotoBtn").onclick=resetAlbumForm;
$("albumPhotoFile").onchange=()=>{const files=[...($("albumPhotoFile").files||[])];const host=$("albumPhotoPreviewWrap");host.innerHTML="";if(!files.length){host.style.display="none";return}host.style.display="flex";host.style.flexWrap="wrap";host.style.gap="8px";files.forEach(f=>{const box=document.createElement("div");box.style.cssText="width:90px;font-size:11px;overflow:hidden";const img=document.createElement("img");img.style.cssText="width:86px;height:70px;object-fit:cover;border-radius:8px";const label=document.createElement("div");label.textContent=f.name;label.style.cssText="overflow:hidden;text-overflow:ellipsis;white-space:nowrap";box.append(img,label);host.append(box);const reader=new FileReader();reader.onload=()=>img.src=reader.result;reader.readAsDataURL(f)})};
$("addAlbumBtn").onclick=()=>{$("albumForm").style.display="block";fillMemberSelect("albumMember");attachMemberSearch("albumMember","പേര് തിരയുക");resetMemberSearch("albumMember");};
$("addAlbumMember").onclick=()=>addSelectedMember("albumMember","albumMemberChips",albumMemberSelection);
$("albumMemberChips").onclick=e=>removeSelectedMember(e,"albumMemberChips",albumMemberSelection);
$("saveAlbumPhotoBtn").onclick=async()=>{const files=[...($("albumPhotoFile").files||[])],title=$("albumTitle").value.trim(),category=selectedAlbumCategory();if(!albumMemberSelection.length||!files.length||!title||!category){alert("Photo Name, Category, ഒന്നോ അതിലധികമോ Members, Photos എന്നിവ നൽകുക. Others തിരഞ്ഞെടുത്താൽ പുതിയ category പേരും നൽകണം.");return}if(files.length>20){alert("ഒരു തവണ പരമാവധി 20 ഫോട്ടോകൾ ചേർക്കാം.");return}const btn=$("saveAlbumPhotoBtn");btn.disabled=true;btn.textContent="Compressing & Saving…";try{const records=[];for(let i=0;i<files.length;i++){const file=files[i],variants=await albumImageVariants(file);if(variants.sha256&&familyAlbum.some(x=>x.sha256===variants.sha256)){if(!confirm(`ഇതേ ഫോട്ടോ ഇതിനകം Album-ൽ ഉണ്ട്: ${file.name}\nവീണ്ടും ചേർക്കണോ?`))continue}const id=crypto.randomUUID();await saveOriginalBlob(id,file);records.push({id,originalKey:id,originalName:file.name,originalSize:file.size,compressedBytes:Math.round((variants.photo.length*3)/4),sha256:variants.sha256,memberIds:[...albumMemberSelection],memberId:albumMemberSelection[0],branchId:$("albumBranch").value||"",photo:variants.photo,thumbnail:variants.thumbnail,title:files.length>1?`${title} (${i+1})`:title,category,date:$("albumDate").value,place:$("albumPlace").value.trim(),caption:$("albumCaption").value.trim(),createdAt:Date.now()+i})}if(!records.length){alert("പുതിയ ഫോട്ടോകൾ ചേർത്തിട്ടില്ല.");return}familyAlbum.push(...records);localStorage.setItem("ourFamilyAlbum",JSON.stringify(familyAlbum));rememberAlbumCategory(category);resetAlbumForm();renderAlbum();alert(`${records.length} ഫോട്ടോകൾ ചേർത്തു. Original ഫയലുകൾ ഈ ഉപകരണത്തിൽ വേർതിരിച്ച് സുരക്ഷിതമായി സൂക്ഷിച്ചിട്ടുണ്ട്.`)}catch(e){alert("ഫോട്ടോകൾ സൂക്ഷിക്കാൻ കഴിഞ്ഞില്ല: "+e.message)}finally{btn.disabled=false;btn.textContent="Save Photo"}};
$("albumSearch").addEventListener("input",renderAlbum);
$("albumBranchFilter").addEventListener("change",renderAlbum);$("albumCategoryFilter").addEventListener("change",renderAlbum);
["albumYearFilter","albumMemberFilter"].forEach(id=>$(id).addEventListener("change",renderAlbum));
$("albumPlaceFilter").addEventListener("input",renderAlbum);
$("albumFavoritesToggle").onclick=()=>{albumFavoritesOnly=!albumFavoritesOnly;$("albumFavoritesToggle").textContent=albumFavoritesOnly?"⭐ All Photos":"⭐ Favorites മാത്രം";renderAlbum()};
$("albumTrashToggle").onclick=()=>{const p=$("albumTrashPanel");p.style.display=p.style.display==="none"?"block":"none";renderAlbumTrash()};
$("albumTrashGrid").addEventListener("click",e=>{const restore=e.target.closest("[data-album-restore]");if(restore){const item=albumTrash.find(x=>x.id===restore.dataset.albumRestore);if(item){const {deletedAt,...photo}=item;familyAlbum.push(photo);localStorage.setItem("ourFamilyAlbum",JSON.stringify(familyAlbum));albumTrash=albumTrash.filter(x=>x.id!==item.id);saveAlbumTrash();renderAlbum()}return}const purge=e.target.closest("[data-album-purge]");if(purge&&confirm("ഈ ഫോട്ടോ എന്നെന്നേക്കുമായി Delete ചെയ്യട്ടേ?")){const old=albumTrash.find(x=>x.id===purge.dataset.albumPurge);if(old?.originalKey)deleteOriginalBlob(old.originalKey).catch(console.warn);albumTrash=albumTrash.filter(x=>x.id!==purge.dataset.albumPurge);saveAlbumTrash();renderAlbumTrash()}});
$("albumSlideshowBtn").onclick=()=>{albumSlideItems=albumDownloadRecords().filter(x=>x.photo);if(!albumSlideItems.length){alert("Slideshow-ൽ കാണിക്കാൻ ഫോട്ടോകൾ ഇല്ല.");return}albumSlideIndex=0;const show=()=>{const x=albumSlideItems[albumSlideIndex%albumSlideItems.length];const linked=(x.memberIds||[x.memberId]).map(id=>people.find(p=>p.id===id)).filter(Boolean);albumModalMemberId=linked[0]?.id||x.memberId||"";albumModalPhotoId=x.id;$("albumLargePhoto").src=x.photo;$("albumLargeTitle").textContent=x.title||x.caption||"Family Photo";$("albumLargeInfo").textContent=[x.category,x.date,x.place,linked.map(p=>p.name).join(", "),x.caption].filter(Boolean).join(" · ");$("albumPhotoModal").classList.add("show");albumSlideIndex++};show();if(albumSlideTimer)window.clearInterval(albumSlideTimer);albumSlideTimer=setInterval(show,3500)};

let albumModalMemberId="",albumModalPhotoId="";
function closeAlbumPhotoModal(){if(albumSlideTimer){window.clearInterval(albumSlideTimer);albumSlideTimer=null}$("albumPhotoModal").classList.remove("show");albumModalMemberId="";albumModalPhotoId=""}
$("closeAlbumPhoto").onclick=closeAlbumPhotoModal;
$("albumPhotoModal").addEventListener("click",e=>{if(e.target.id==="albumPhotoModal")closeAlbumPhotoModal()});
$("albumLargeMember").onclick=()=>{const id=albumModalMemberId;closeAlbumPhotoModal();if(id)showMemberProfile(id)};
$("albumGrid").addEventListener("click",e=>{
 const original=e.target.closest("[data-album-original]");if(original){const record=familyAlbum.find(x=>x.id===original.dataset.albumOriginal);downloadOriginalAlbumPhoto(record);return}
 const download=e.target.closest("[data-album-download]");if(download){const record=albumDownloadRecords().find(x=>x.id===download.dataset.albumDownload);downloadAlbumPhoto(record);return}
 const del=e.target.closest("[data-album-delete]");if(del){if(!confirm("ഈ ഫോട്ടോ Recently Deleted-ലേക്ക് മാറ്റട്ടേ?"))return;const record=familyAlbum.find(x=>x.id===del.dataset.albumDelete);if(record){albumTrash.unshift({...record,deletedAt:Date.now()});saveAlbumTrash()}familyAlbum=familyAlbum.filter(x=>x.id!==del.dataset.albumDelete);localStorage.setItem("ourFamilyAlbum",JSON.stringify(familyAlbum));renderAlbum();return}
 const member=e.target.closest("[data-album-member]");if(member){if(member.dataset.albumMember)showMemberProfile(member.dataset.albumMember);return}
 const open=e.target.closest("[data-album-open]");if(open){const x=familyAlbum.find(a=>a.id===open.dataset.albumOpen)||people.map(p=>({id:`profile-${p.id}`,memberId:p.id,photo:p.photo,title:"Profile Photo",category:"Family Events",caption:"Profile photo"})).find(a=>a.id===open.dataset.albumOpen);if(!x)return;const m=people.find(p=>p.id===x.memberId);albumModalMemberId=x.memberId||"";albumModalPhotoId=x.id;$("albumLargePhoto").src=x.photo;$("albumLargeTitle").textContent=x.title||x.caption||"Family Photo";$("albumLargeInfo").textContent=[x.category,x.date,x.place,m?.name,x.caption].filter(Boolean).join(" · ");$("albumPhotoModal").classList.add("show")}
});
let familyStories=[];try{familyStories=JSON.parse(localStorage.getItem("ourFamilyStories")||"[]");if(!Array.isArray(familyStories))familyStories=[]}catch(e){familyStories=[]}
let storyMemberSelection=[];
function renderStories(){
 fillMemberSelect("storyMember");attachMemberSearch("storyMember","പേര് തിരയുക");
 const q=($("storySearch")?.value||"").trim().toLocaleLowerCase();
 const visible=familyStories.slice().sort((a,b)=>(b.createdAt||0)-(a.createdAt||0)).filter(st=>{const linked=(st.memberIds||[st.memberId]).map(id=>people.find(p=>p.id===id)).filter(Boolean);return !q||[st.title,st.text,st.category,st.place,...linked.map(p=>p.name)].some(v=>String(v||"").toLocaleLowerCase().includes(q))});
 $("storyList").innerHTML=visible.map(st=>{const linked=(st.memberIds||[st.memberId]).map(id=>people.find(p=>p.id===id)).filter(Boolean);const ids=(st.memberIds||[st.memberId]).filter(Boolean);return `<article class="member-row"><small>${new Date(st.createdAt||Date.now()).toLocaleDateString()} · ${esc(st.category||"Family Memory")}${st.date?` · ${esc(st.date)}`:""}${st.place?` · ${esc(st.place)}`:""}</small><h3 style="margin:6px 0;color:#285b31">${esc(st.title)}</h3><small>${esc(linked.map(p=>p.name).join(", ")||"Member not linked")}</small><p style="white-space:pre-wrap;margin:8px 0 0">${esc(st.text)}</p><div class="actions" style="margin-top:10px">${extraRecordActions("story",st)}${ids.map(id=>{const person=people.find(p=>p.id===id);return person?`<button type="button" class="secondary" data-story-person="${esc(id)}">${esc(person.name)}</button>`:""}).join("")}<button class="danger" data-delete-story="${esc(st.id)}">Delete</button></div></article>`}).join("")||'<div class="empty"><strong>No matching family stories</strong>＋ Add Story അമർത്തി അംഗങ്ങളുമായി ബന്ധിപ്പിച്ച് ഓർമ്മ ചേർക്കാം.</div>';
}
function resetStoryForm(){["storyTitle","storyText","storyDate","storyPlace"].forEach(id=>$(id).value="");$("storyCategory").value="Family Memory";$("storyMember").value="";storyMemberSelection=[];renderMemberChips("storyMemberChips",storyMemberSelection,"storyMember");$("storyForm").style.display="none"}
$("addStoryBtn").onclick=()=>{$("storyForm").style.display="block";fillMemberSelect("storyMember");attachMemberSearch("storyMember","പേര് തിരയുക");resetMemberSearch("storyMember")};
$("addStoryMember").onclick=()=>addSelectedMember("storyMember","storyMemberChips",storyMemberSelection);
$("storyMemberChips").onclick=e=>removeSelectedMember(e,"storyMemberChips",storyMemberSelection);
$("cancelStoryBtn").onclick=resetStoryForm;
$("saveStoryBtn").onclick=()=>{const title=$("storyTitle").value.trim(),textValue=$("storyText").value.trim();const pend=String($("storyMember").value||"");if(pend&&!storyMemberSelection.includes(pend))storyMemberSelection.push(pend);if(!title||!textValue){alert("Please enter a title and the story.");return}familyStories.push({id:crypto.randomUUID(),title,text:textValue,memberIds:[...storyMemberSelection],memberId:storyMemberSelection[0],category:$("storyCategory").value,date:$("storyDate").value,place:$("storyPlace").value.trim(),createdAt:Date.now()});localStorage.setItem("ourFamilyStories",JSON.stringify(familyStories));resetStoryForm();renderStories()};
$("storySearch").addEventListener("input",renderStories);
$("storyList").addEventListener("click",e=>{const open=e.target.closest("[data-story-person]");if(open){if(open.dataset.storyPerson)showMemberProfile(open.dataset.storyPerson);return}const b=e.target.closest("[data-delete-story]");if(!b)return;if(!confirm("ഈ Story Delete ചെയ്യട്ടേ?\n\nYes അമർത്തിയാൽ മാത്രം Delete ചെയ്യും."))return;familyStories=familyStories.filter(x=>x.id!==b.dataset.deleteStory);localStorage.setItem("ourFamilyStories",JSON.stringify(familyStories));renderStories()});
let timelineMemberSelection=[];
function renderTimeline(){
 fillMemberSelect("timelineMember");attachMemberSearch("timelineMember","പേര് തിരയുക");resetMemberSearch("timelineMember");
 const items=[];for(const p of people){for(const [key,label,emoji] of [["birth","Born","🎂"],["weddingDate","Wedding","💍"],["death","Passed away","🕊️"]]){const d=parseEventDate(p[key]);if(d)items.push({date:d,name:label,memberName:p.name,label,emoji,id:p.id,kind:"profile"})}}
 for(const x of familyTimeline){const d=parseEventDate(x.date);if(d){const linked=(x.memberIds||[x.memberId]).map(id=>people.find(p=>p.id===id)).filter(Boolean);items.push({date:d,name:x.title,memberName:linked.map(p=>p.name).join(", ")||"Member not linked",label:x.details||"Family timeline",emoji:"📌",id:linked[0]?.id||x.memberId,kind:"custom",recordId:x.id})}}
 items.sort((a,b)=>a.date-b.date||a.memberName.localeCompare(b.memberName));
 const tq=($("timelineSearch")?.value||"").trim().toLocaleLowerCase();const filtered=items.filter(x=>!tq||[x.name,x.memberName,x.label].some(v=>String(v||"").toLocaleLowerCase().includes(tq)));
 $("timelineList").innerHTML=filtered.map(x=>`<article class="member-row" style="display:flex;gap:10px;align-items:center"><span style="font-size:28px">${x.emoji}</span><div style="flex:1;min-width:0;cursor:pointer" data-timeline-person="${esc(x.id)}"><strong>${esc(x.name)}</strong><small>${esc(x.memberName)} · ${x.date.toLocaleDateString(undefined,{day:"2-digit",month:"short",year:"numeric"})}${x.label?` · ${esc(x.label)}`:""}</small></div>${x.kind==="custom"?`${extraRecordActions("timeline",familyTimeline.find(t=>t.id===x.recordId)||{})}<button class="danger" type="button" data-timeline-delete="${esc(x.recordId)}">Delete</button>`:""}</article>`).join("")||'<div class="empty"><strong>No timeline events yet</strong>Member-ന്റെ dates-നൊപ്പം പുതിയ Timeline Event-ുകളും ഇവിടെ ചേർക്കാം.</div>';
}
$("timelineSearch").addEventListener("input",renderTimeline);
$("addTimelineBtn").onclick=()=>{$("timelineForm").style.display="block";fillMemberSelect("timelineMember");attachMemberSearch("timelineMember","പേര് തിരയുക");resetMemberSearch("timelineMember")};
$("addTimelineMember").onclick=()=>addSelectedMember("timelineMember","timelineMemberChips",timelineMemberSelection);
$("timelineMemberChips").onclick=e=>removeSelectedMember(e,"timelineMemberChips",timelineMemberSelection);
$("cancelTimelineBtn").onclick=()=>{$("timelineForm").style.display="none"};
$("saveTimelineBtn").onclick=()=>{const title=$("timelineTitle").value.trim(),date=$("timelineDate").value;if(!title||!timelineMemberSelection.length||!date){alert("Title, ഒന്നോ അതിലധികമോ Members, Date എന്നിവ നൽകുക.");return}familyTimeline.push({id:crypto.randomUUID(),title,memberIds:[...timelineMemberSelection],memberId:timelineMemberSelection[0],date,details:$("timelineDetails").value.trim(),createdAt:Date.now()});localStorage.setItem("ourFamilyTimeline",JSON.stringify(familyTimeline));$("timelineTitle").value="";$("timelineMember").value="";timelineMemberSelection=[];renderMemberChips("timelineMemberChips",timelineMemberSelection,"timelineMember");$("timelineDate").value="";$("timelineDetails").value="";$("timelineForm").style.display="none";renderTimeline()};
$("timelineList").addEventListener("click",e=>{const del=e.target.closest("[data-timeline-delete]");if(del){if(!confirm("ഈ Timeline Event Delete ചെയ്യട്ടേ?\n\nYes അമർത്തിയാൽ മാത്രം Delete ചെയ്യും."))return;familyTimeline=familyTimeline.filter(x=>x.id!==del.dataset.timelineDelete);localStorage.setItem("ourFamilyTimeline",JSON.stringify(familyTimeline));renderTimeline();return}const card=e.target.closest("[data-timeline-person]");if(card&&card.dataset.timelinePerson)showMemberProfile(card.dataset.timelinePerson)});
function renderFamilySearch(q=""){
 const query=String(q||"").trim().toLocaleLowerCase();const matches=peopleByName().filter(p=>!query||[p.name,p.nickname,autoRelation(p),p.notes].some(v=>String(v||"").toLocaleLowerCase().includes(query)));
 $("familySearchResults").innerHTML=matches.map(p=>`<div class="member-row" style="cursor:pointer" data-search-person="${esc(p.id)}"><strong>${esc(p.name)}${p.nickname?` (${esc(p.nickname)})`:""}</strong><small>${esc(autoRelation(p))} · ${esc(livingStatus(p))}</small></div>`).join("")||'<div class="empty"><strong>No matching members</strong>മറ്റൊരു പേര് നൽകി തിരയൂ.</div>';
}
$("familySearchInput").addEventListener("input",e=>renderFamilySearch(e.target.value));
$("familySearchResults").addEventListener("click",e=>{const card=e.target.closest("[data-search-person]");if(card)showMemberProfile(card.dataset.searchPerson)});

let navigationHistory=[];let skipNavigationHistory=false;
document.querySelectorAll(".navbtn[data-page]").forEach(b=>b.onclick=()=>{
 const activeNav=document.querySelector(".navbtn.active[data-page]");
 if(!skipNavigationHistory&&activeNav&&activeNav.dataset.page!==b.dataset.page)navigationHistory.push(activeNav.dataset.page);
 const pageTitle=b.querySelector("span")?.textContent||"വേരും തളിരും";document.querySelector(".head-title").textContent=pageTitle;
 document.querySelectorAll(".navbtn").forEach(x=>x.classList.remove("active"));b.classList.add("active");
 ["treeView","membersView","albumView","storiesView","timelineView","searchView","settingsView","helpView","eventsView"].forEach(id=>$(id).style.display="none");
 let page=b.dataset.page;
 if(page==="tree"||page==="branches"){$("treeView").style.display="block";const isBranches=page==="branches";$("branchTools").style.display="flex";$("treeView").querySelector("h2").textContent="കുടുംബവൃക്ഷം";if(!isBranches&&branchRootId){branchRootId="";render()}requestAnimationFrame(()=>fitTreeToFrame())}
 else if(page==="members")$("membersView").style.display="block";
 else if(page==="album"){$("albumView").style.display="block";renderAlbum()}
 else if(page==="stories"){$("storiesView").style.display="block";renderStories()}
 else if(page==="timeline"){$("timelineView").style.display="block";renderTimeline()}
 else if(page==="search"){$("searchView").style.display="block";renderFamilySearch($("familySearchInput").value)}
 else if(page==="settings")$("settingsView").style.display="block";
 else if(page==="backup")$("settingsView").style.display="block";
 else if(page==="events"){$("eventsView").style.display="block";renderUpcomingEvents()}
});
$("backNavBtn").onclick=()=>{
 const previous=navigationHistory.pop()||"tree";
 const target=document.querySelector(`.navbtn[data-page="${previous}"]`)||document.querySelector('.navbtn[data-page="tree"]');
 if(target){skipNavigationHistory=true;target.click();skipNavigationHistory=false;}
};
$("addEventBtn").onclick=()=>openCustomEventForm(true);
$("cancelCustomEvent").onclick=()=>openCustomEventForm(false);
$("eventRange").onchange=renderUpcomingEvents;$("eventSearch").addEventListener("input",renderUpcomingEvents);
$("saveCustomEvent").onclick=()=>{
 const name=$("customEventName").value.trim(),date=$("customEventDate").value;
 if(!name||!date||!eventMemberSelection.length){alert("Event name, ഒന്നോ അതിലധികമോ Members, Date എന്നിവ നൽകുക.");return}
 const category=$("customEventCategory").value,categoryOther=$("customEventOtherCategory").value.trim();
 if(category==="Others"&&!categoryOther){alert("Others തിരഞ്ഞെടുത്താൽ category പേര് നൽകുക.");return}
 customEvents.push({id:crypto.randomUUID(),name,date,category,categoryOther:category==="Others"?categoryOther:"",place:$("customEventPlace").value.trim(),description:$("customEventDescription").value.trim(),memberIds:[...eventMemberSelection],memberId:eventMemberSelection[0],repeat:$("customEventRepeat").value});
 localStorage.setItem("ourFamilyCustomEvents",JSON.stringify(customEvents));openCustomEventForm(false);renderUpcomingEvents();
};
$("upcomingEventList").addEventListener("click",e=>{
 const celBtn=e.target.closest("[data-event-celebrate]");if(celBtn){const evs=window.__ftRenderedUpcomingEvents||[];const i=Number(celBtn.dataset.eventCelebrate)||0;if(evs.length&&window.FTCelebrate)window.FTCelebrate.open(evs,i);return;}
 const sh=e.target.closest("[data-ev-shift]");if(sh&&window.FTCelebrations){window.FTCelebrations.shiftCelebrationDateByDays(sh.dataset.celId,Number(sh.dataset.evShift));renderUpcomingEvents();if(typeof window.ftRefreshTreeBanner==="function")window.ftRefreshTreeBanner();return;}
 const rs=e.target.closest("[data-ev-reset]");if(rs&&window.FTCelebrations){window.FTCelebrations.setCelebrationCustomDate(rs.dataset.evReset,"");renderUpcomingEvents();if(typeof window.ftRefreshTreeBanner==="function")window.ftRefreshTreeBanner();return;}
 const profile=e.target.closest("[data-event-person]");if(profile){if(profile.dataset.eventPerson)showMemberProfile(profile.dataset.eventPerson);return;}
 const btn=e.target.closest("[data-event-delete]");if(!btn)return;
 if(!confirm("ഈ Event Delete ചെയ്യട്ടേ?\n\nYes അമർത്തിയാൽ മാത്രം Delete ചെയ്യും."))return;
 customEvents=customEvents.filter(x=>x.id!==btn.dataset.eventDelete);
 localStorage.setItem("ourFamilyCustomEvents",JSON.stringify(customEvents));renderUpcomingEvents();
});
async function downloadFamilyBackup(){
 try{
  const includeOriginals=async list=>Promise.all(list.map(async x=>{const copy={...x};if(x.originalKey){const blob=await getOriginalBlob(x.originalKey);if(blob)copy.originalPhotoData=await blobToDataURL(blob)}return copy}));
  const albumWithOriginals=await includeOriginals(familyAlbum),trashWithOriginals=await includeOriginals(albumTrash);
  const data={app:"OUR FAMILY",formatVersion:3,exportedAt:new Date().toISOString(),members:people,album:albumWithOriginals,stories:familyStories,timeline:familyTimeline,events:customEvents,albumTrash:trashWithOriginals,celebrationPrefs:window.FTCelebrations?window.FTCelebrations.getPrefs():undefined};
  const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json;charset=utf-8"});
  const url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download=`our-family-backup-${new Date().toISOString().slice(0,10)}.json`;
  a.style.display="none";document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),5000);
  $("backupMessage").textContent=`Backup file prepared · ${people.length} family members`;
 }catch(err){$("backupMessage").textContent="Backup failed: "+(err?.message||String(err));}
}
function readBackupFile(file){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result||""));reader.onerror=()=>reject(new Error("ഫയൽ വായിക്കാൻ കഴിഞ്ഞില്ല. വീണ്ടും ഫയൽ തിരഞ്ഞെടുക്കുക."));reader.onabort=()=>reject(new Error("ഫയൽ വായിക്കുന്നത് റദ്ദാക്കി."));reader.readAsText(file,"UTF-8")})}
function validateBackup(parsed){
 const arr=Array.isArray(parsed)?parsed:(parsed&&Array.isArray(parsed.members)?parsed.members:(parsed&&Array.isArray(parsed.people)?parsed.people:null));
 if(!arr)throw new Error("ഇത് OUR FAMILY backup JSON ഫയൽ അല്ല. ശരിയായ .json backup തിരഞ്ഞെടുക്കുക.");
 if(arr.some(p=>!p||typeof p!=="object"||Array.isArray(p)||!p.id||typeof p.name!=="string"||!p.name.trim()))throw new Error("Backup-ലുള്ള ചില അംഗങ്ങളുടെ ID അല്ലെങ്കിൽ പേര് ശരിയല്ല.");
 const ids=new Set();for(const p of arr){const id=String(p.id);if(ids.has(id))throw new Error("Backup-ൽ ഒരേ ID ഒന്നിലധികം തവണയുണ്ട്: "+id);ids.add(id)}
 return arr.map(p=>({...p,id:String(p.id)}));
}
async function restoreBackupFile(file){
 if(!file)throw new Error("ആദ്യം backup JSON ഫയൽ തിരഞ്ഞെടുക്കുക.");
 if(file.size>300*1024*1024)throw new Error("Backup ഫയൽ 300 MB-ൽ കൂടുതലാണ്. ചെറിയ ഫയൽ തിരഞ്ഞെടുക്കുക.");
 const parsed=JSON.parse(await readBackupFile(file));
 const arr=validateBackup(parsed),normalized=normalizeFamilyData(arr);
 const extra={album:Array.isArray(parsed.album)?parsed.album:familyAlbum,stories:Array.isArray(parsed.stories)?parsed.stories:familyStories,timeline:Array.isArray(parsed.timeline)?parsed.timeline:familyTimeline,events:Array.isArray(parsed.events)?parsed.events:customEvents,albumTrash:Array.isArray(parsed.albumTrash)?parsed.albumTrash:albumTrash};
 if(cloud&&!user)throw new Error("Cloud restore ചെയ്യാൻ ആദ്യം family account-ൽ Sign in ചെയ്യണം.");
 if(!confirm(`${normalized.length} കുടുംബാംഗങ്ങളെ Restore ചെയ്യട്ടേ? നിലവിലെ ${cloud?"Cloud":"ഈ ഫോണിലെ"} വിവരങ്ങൾ മാറ്റിസ്ഥാപിക്കും.`))return false;
 for(const item of [...extra.album,...extra.albumTrash]){if(item?.originalPhotoData){const blob=dataURLToBlob(item.originalPhotoData);await saveOriginalBlob(item.originalKey||item.id,blob);item.originalKey=item.originalKey||item.id;delete item.originalPhotoData}}
 if(cloud){
  const fs=await import("https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js");
  const snap=await fs.getDocs(collection(db,"familyMembers"));
  // ആദ്യം backup records save ചെയ്യുക; വിജയിച്ചശേഷം മാത്രം പഴയ അധിക records നീക്കുക.
  for(const member of normalized)await setDoc(doc(db,"familyMembers",member.id),member);
  const keep=new Set(normalized.map(p=>p.id));
  for(const oldDoc of snap.docs)if(!keep.has(oldDoc.id))await deleteDoc(doc(db,"familyMembers",oldDoc.id));
  people=normalized;
 }else{
  const serialized=JSON.stringify(normalized);
  localStorage.setItem("ourFamilyMembers",serialized);
  people=normalized;
 }
 localStorage.setItem("ourFamilyAlbum",JSON.stringify(extra.album));localStorage.setItem("ourFamilyStories",JSON.stringify(extra.stories));localStorage.setItem("ourFamilyTimeline",JSON.stringify(extra.timeline));localStorage.setItem("ourFamilyCustomEvents",JSON.stringify(extra.events));localStorage.setItem("ourFamilyAlbumTrash",JSON.stringify(extra.albumTrash));albumTrash=extra.albumTrash;
 if(parsed.celebrationPrefs&&window.FTCelebrations){window.FTCelebrations.applyPrefs(parsed.celebrationPrefs);window.FTCelebrations.saveToServer();}
 familyAlbum=extra.album;familyStories=extra.stories;familyTimeline=extra.timeline;customEvents=extra.events;
 render();renderAlbum();renderStories();renderTimeline();renderUpcomingEvents();applyTreeZoom();
 if(typeof window.ftRefreshTreeBanner==="function")window.ftRefreshTreeBanner();
 return true;
}
$("createBackupBtn").onclick=downloadFamilyBackup;
$("restoreBackupFile").onchange=()=>{const f=$("restoreBackupFile").files?.[0];$("backupMessage").textContent=f?`തിരഞ്ഞെടുത്ത ഫയൽ: ${f.name}`:""};
$("restoreBackupBtn").onclick=async()=>{
 const btn=$("restoreBackupBtn");btn.disabled=true;btn.textContent="Restoring…";
 try{const done=await restoreBackupFile($("restoreBackupFile").files?.[0]);if(done){$("backupMessage").textContent=`Restore വിജയിച്ചു · ${people.length} കുടുംബാംഗങ്ങൾ ലഭിച്ചു.`;$("restoreBackupFile").value=""}}
 catch(err){$("backupMessage").textContent="Restore പരാജയപ്പെട്ടു: "+(err?.message||String(err))}
 finally{btn.disabled=false;btn.textContent="Restore Selected Backup"}
};

function config(){return {apiKey:$("apiKey").value.trim(),authDomain:$("authDomain").value.trim(),projectId:$("projectId").value.trim(),appId:$("appId").value.trim(),storageBucket:$("storageBucket").value.trim(),messagingSenderId:$("messagingSenderId").value.trim()}}
function msg(s){$("cloudMessage").textContent=s}
$("connectBtn").onclick=async()=>{let c=config();if(!c.apiKey||!c.projectId||!c.appId||!c.authDomain){msg("Please fill API Key, Auth Domain, Project ID and App ID.");return}
 try{msg("Connecting to Firebase…");await loadFirebaseModules();let app=initializeApp(c,"our-family-"+Date.now());auth=getAuth(app);db=getFirestore(app);cloud=true;msg("Cloud connected. Sign in or create a family member account.");$("status").textContent="● Cloud configured · Sign in required";onAuthStateChanged(auth,async u=>{user=u;if(u){msg("Signed in as "+u.email+". Loading shared family tree...");if(unsubscribe)unsubscribe();unsubscribe=onSnapshot(collection(db,"familyMembers"),snap=>{people=normalizeFamilyData(snap.docs.map(d=>d.data()));render();$("status").textContent="● Live sync · "+(user.email||"Family member")},err=>msg("Sync error: "+err.message));}else{if(unsubscribe)unsubscribe();msg("Not signed in. Sign in with your family account.");$("status").textContent="● Cloud configured · Signed out"}})}catch(err){cloud=false;msg("Connection failed: "+err.message)}};
$("signInBtn").onclick=async()=>{if(!auth){msg("Connect Firebase first.");return}try{await signInWithEmailAndPassword(auth,$("email").value,$("password").value);msg("Signed in.")}catch(e){msg(e.message)}};
$("signUpBtn").onclick=async()=>{if(!auth){msg("Connect Firebase first.");return}try{await createUserWithEmailAndPassword(auth,$("email").value,$("password").value);msg("Account created. You can now use the shared family tree.")}catch(e){msg(e.message)}};
$("signOutBtn").onclick=async()=>{if(auth)await signOut(auth);};
$("disconnectBtn").onclick=()=>{if(unsubscribe)unsubscribe();cloud=false;db=null;auth=null;user=null;people=normalizeFamilyData(JSON.parse(localStorage.getItem("ourFamilyMembers")||"null")||demo);render();applyTreeZoom();$("status").textContent="● Shared with family";msg("Cloud disconnected. Local mode active.")};
people=normalizeFamilyData(JSON.parse(localStorage.getItem("ourFamilyMembers")||"null")||demo);render();applyTreeZoom();

// Unified date field: type manually in one field, or tap the calendar icon.
(function setupUnifiedDateFields(){
 const dateIds=['albumDate','timelineDate','customEventDate','weddingDate','birth','death'];
 function toISO(v){
  if(!v)return '';
  v=String(v).trim();
  let m=v.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if(m){const d=Number(m[1]),mo=Number(m[2]),y=Number(m[3]);const dt=new Date(y,mo-1,d);if(dt.getFullYear()===y&&dt.getMonth()===mo-1&&dt.getDate()===d)return `${y}-${String(mo).padStart(2,'0')}-${String(d).padStart(2,'0')}`;return null;}
  m=v.match(/^(\d{4})-(\d{2})-(\d{2})$/);return m?v:'';
 }
 function toDMY(iso){if(!iso)return '';const m=String(iso).match(/^(\d{4})-(\d{2})-(\d{2})$/);return m?`${m[3]}-${m[2]}-${m[1]}`:iso;}
 dateIds.forEach(id=>{
  const original=document.getElementById(id);if(!original||original.dataset.unifiedDate==='1')return;
  original.dataset.unifiedDate='1';
  const wasDate=original.type==='date';
  const initial=wasDate?toDMY(original.value):original.value;
  original.type='text';original.inputMode='numeric';original.placeholder='DD-MM-YYYY';original.value=initial||'';
  original.setAttribute('autocomplete','off');original.style.width='100%';original.style.maxWidth='100%';original.style.boxSizing='border-box';original.style.paddingRight='48px';
  const wrap=document.createElement('div');wrap.style.cssText='position:relative;width:100%;';
  original.parentNode.insertBefore(wrap,original);wrap.appendChild(original);
  const cal=document.createElement('input');cal.type='date';cal.setAttribute('aria-label','Choose date from calendar');cal.dataset.calOnly='1';cal.className='dmy-cal';cal.style.cssText='position:absolute;right:0;top:0;width:44px;height:100%;opacity:0;cursor:pointer;z-index:2;margin:0;padding:0;border:0';
  const icon=document.createElement('span');icon.textContent='📅';icon.setAttribute('aria-hidden','true');icon.style.cssText='position:absolute;right:12px;top:50%;transform:translateY(-50%);pointer-events:none;font-size:19px;z-index:1';
  wrap.append(icon,cal);
  const initialISO=toISO(initial);if(initialISO)cal.value=initialISO;
  original.addEventListener('input',()=>{const iso=toISO(original.value);if(iso!==null)cal.value=iso;});
  cal.addEventListener('change',()=>{original.value=toDMY(cal.value);original.dispatchEvent(new Event('input',{bubbles:true}));original.dispatchEvent(new Event('change',{bubbles:true}));});
  // Keep date-based features that expect ISO values compatible at save time.
  if(wasDate){original.dataset.dateStorage='iso';}
 });
 // Normalize dates stored by album, timeline and custom-event forms to ISO.
 ['albumDate','timelineDate','customEventDate'].forEach(id=>{
  const el=document.getElementById(id);if(!el)return;
  const form=el.closest('form');
  const normalize=()=>{const iso=toISO(el.value);if(iso)el.value=iso;};
  el.addEventListener('blur',()=>{const iso=toISO(el.value);if(iso)el.dataset.normalizedDate=iso;});
  // Existing save handlers read the field value; convert valid DD-MM-YYYY before submit/click.
  const saveIds={albumDate:'saveAlbumPhotoBtn',timelineDate:'saveTimelineBtn',customEventDate:'saveCustomEvent'};
  const btn=document.getElementById(saveIds[id]);if(btn)btn.addEventListener('click',()=>{const iso=toISO(el.value);if(iso)el.value=iso;},true);
 });
})();

