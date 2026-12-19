/* Events category + usable calendar controls. Works with app.js rendered event data. */
(function(){
"use strict";
function start(){
 if(typeof window.renderUpcomingEvents!=="function"||!document.getElementById("upcomingEventList"))return false;
 if(window.__ftEventsUiAddon)return true;
 window.__ftEventsUiAddon=true;
 const host=document.getElementById("upcomingEventList");
 let category="all",mode="list",month=new Date(new Date().getFullYear(),new Date().getMonth(),1),selected="";
 const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const key=d=>{const x=new Date(d);return isNaN(x)?"":x.getFullYear()+"-"+String(x.getMonth()+1).padStart(2,"0")+"-"+String(x.getDate()).padStart(2,"0")};
 function cat(e){
  if(e.source==="member")return "Family";
  if(e.isIslamic)return "Islamic";
  if(e.categoryOther)return e.categoryOther;
  if(e.category)return e.category;
  if(e.source==="custom"&&e.kind!=="celebration")return "Family";
  if(e.source==="celebration"||e.kind==="celebration")return "Festival";
  return "Other";
 }
 function eventSymbol(e){
  const n=String(e.name||"").toLowerCase(),m=String(e.mlTitle||"").toLowerCase(),catName=String(e.categoryOther||e.category||"").toLowerCase();
  if(e.kind==="memorial")return "🕯️";
  if(e.kind==="birthday"||n.includes("birthday"))return "🎂";
  if(e.kind==="wedding"||n.includes("anniversary")||n.includes("wedding"))return "💍";
  if(e.kind==="death"||n.includes("death anniversary"))return "🕯️";
  if(e.isIslamic||/eid|ramadan|bakrid|ബലി പെരുന്നാൾ|ചെറിയ പെരുന്നാൾ/.test(n+" "+m))return "🌙";
  if(/christmas|ക്രിസ്മസ്/.test(n+" "+m))return "🎄";
  if(/onam|ഓണം/.test(n+" "+m))return "🌼";
  if(/vishu|വിഷു/.test(n+" "+m))return "🌸";
  if(/independence|republic|flag day|ഗാന്ധി ജയന്തി|സ്വാതന്ത്ര്യ|റിപ്പബ്ലിക്/.test(n+" "+m))return "🇮🇳";
  if(/sports|കായിക/.test(n+" "+m+" "+catName))return "🏆";
  if(/environment|പരിസ്ഥിതി|earth day/.test(n+" "+m))return "🌍";
  if(/children|കുട്ടികളുടെ/.test(n+" "+m))return "🧒";
  if(/women|വനിത/.test(n+" "+m))return "👩";
  if(/teachers|അധ്യാപക/.test(n+" "+m))return "📚";
  if(/health|ആരോഗ്യ|aids|cancer/.test(n+" "+m))return "❤️";
  if(/festival|celebration|ആഘോഷ/.test(n+" "+m+" "+catName)||e.kind==="celebration")return "🎉";
  if(/awareness|ബോധവൽക്കരണ/.test(n+" "+m+" "+catName))return "💡";
  if(/family/.test(catName)||e.source==="member")return "👨‍👩‍👧‍👦";
  return "📌";
 }
 function events(){return Array.isArray(window.__ftRenderedUpcomingEvents)?window.__ftRenderedUpcomingEvents:[]}
 const panel=document.createElement("section");panel.id="ftEventsCalendarPanel";panel.className="ft-events-calendar";panel.hidden=true;
 const controls=document.createElement("div");controls.className="ft-events-extra";
 controls.innerHTML='<label for="ftEventCategory"><b>Category / വിഭാഗം</b></label><select id="ftEventCategory" aria-label="Filter events by category"><option value="all">All categories / എല്ലാ വിഭാഗങ്ങളും</option></select><button type="button" id="ftEventList" class="active">☷ List View</button><button type="button" id="ftEventCalendar">▦ Calendar View</button><small class="ft-ev-help">Category തിരഞ്ഞെടുക്കുമ്പോൾ ആ വിഭാഗത്തിലെ events മാത്രം കാണാം. Calendar-ൽ ● അടയാളമുള്ള തീയതിയിൽ അമർത്തുക.</small>';
 const search=document.getElementById("eventSearch")?.closest(".field");
 if(search)search.insertAdjacentElement("afterend",controls);else host.parentNode.insertBefore(controls,host);
 controls.insertAdjacentElement("afterend",panel);
 const style=document.createElement("style");style.textContent=`
 #upcomingEventList[hidden],#ftEventsCalendarPanel[hidden]{display:none!important}\n .ft-event-profile-faces{display:flex;align-items:center;gap:5px;flex:0 0 auto;margin-right:8px}
 .ft-event-profile-faces img{width:54px;height:54px;object-fit:cover;border-radius:50%;border:2px solid #c99d43;box-shadow:0 2px 8px #0003}
 .ft-cal-event{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
 .ft-cal-faces{display:flex;gap:5px;align-items:center}
 .ft-cal-faces img{width:42px;height:42px;object-fit:cover;border-radius:50%;border:2px solid #d8b45a}
 .ft-events-extra{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0;padding:10px;border:1px solid #b58a35;border-radius:12px;background:#174d35;color:#f1cf72}
 .ft-events-extra label,.ft-events-extra b{color:#f1cf72}
 .ft-events-extra select,.ft-events-extra button{padding:9px 11px;border:1px solid #c99d43;border-radius:9px;background:#174d35;color:#f1cf72;font:inherit}
 .ft-events-extra button.active{background:#c99d43;color:#173d2b;border-color:#f1cf72;font-weight:700}
 .ft-ev-help{flex-basis:100%;color:#f1cf72;font-size:12px}
 .ft-ev-filters{display:none!important}
 .ft-events-calendar{background:#174d35;border:1px solid #c99d43;border-radius:14px;padding:12px;margin:8px 0 12px;color:#f1cf72}
 .ft-cal-head{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px;color:#f1cf72}
 .ft-cal-head button,.ft-cal-day{border:1px solid #c99d43;border-radius:9px;background:#205b3d;padding:8px;color:#f1cf72}
 .ft-cal-day.selected{outline:2px solid #f1cf72;background:#c99d43;color:#173d2b}
 .ft-cal-day.muted{opacity:.5}
 .ft-cal-week{color:#f1cf72}
 .ft-cal-results{border-top:1px solid #c99d43}
 .ft-cal-event{background:#205b3d;border:1px solid #c99d43;color:#f1cf72}
 .ft-cal-dot{background:#f1cf72}
 .ft-cal-day{display:flex;flex-direction:column;align-items:flex-start;justify-content:flex-start;gap:3px}
 .ft-cal-date{font-weight:700;line-height:1.1}
 .ft-cal-symbols{display:flex;flex-wrap:wrap;gap:2px;align-items:center;max-width:100%;font-style:normal}
 .ft-cal-symbols i{font-style:normal;font-size:13px;line-height:1.15}
 .ft-cal-more{font-size:10px;line-height:1;color:inherit;opacity:.9}
 .ft-cal-day.selected .ft-cal-symbols i{filter:none}

 .ft-cal-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px}
 .ft-cal-week{font-size:12px;text-align:center;font-weight:700;padding:5px 0;color:#667568}
 .ft-cal-day{min-height:54px;text-align:left;position:relative;padding:6px;font-size:13px}
 .ft-cal-day.muted{opacity:.35}.ft-cal-day.selected{outline:2px solid #b78a2e;background:#fff6d9}
 .ft-cal-dot{display:block;width:7px;height:7px;border-radius:50%;background:#26814c;margin:5px auto 0}
 .ft-cal-results{margin-top:12px;border-top:1px solid #e5ebdf;padding-top:10px}
 .ft-cal-event{padding:10px;border-radius:9px;background:#f5f8f1;margin:7px 0;font-size:14px}
 @media(max-width:480px){.ft-cal-day{min-height:45px;padding:4px;font-size:12px}.ft-events-extra>*{max-width:100%}.ft-events-extra select{flex:1;min-width:150px}.ft-cal-grid{gap:3px}}
 /* High-contrast selected-date results */
 .ft-events-calendar .ft-cal-results{background:#123d2b!important;color:#fff4d6!important;border-top:1px solid #d8b45a!important;border-radius:10px;padding:12px;margin-top:12px}
 .ft-events-calendar .ft-cal-results b,.ft-events-calendar .ft-cal-results p{color:#fff4d6!important}
 .ft-events-calendar .ft-cal-event{background:#205b3d!important;border:1px solid #d8b45a!important;color:#fff4d6!important}
 .ft-events-calendar .ft-cal-event b,.ft-events-calendar .ft-cal-event div,.ft-events-calendar .ft-cal-event small{color:#fff4d6!important}
 .ft-events-calendar .ft-cal-day.selected{background:#c99d43!important;color:#173d2b!important;outline:2px solid #fff0bd!important;font-weight:800}

 /* High-contrast event cards: retain green-and-gold theme */
 #upcomingEventList .event-feature-card[hidden]{display:none!important;visibility:hidden!important}
 #upcomingEventList .event-feature-card{
   background:linear-gradient(135deg,#fff9e8,#f2e6c8)!important;
   border:1px solid #c99d43!important;
   color:#203b2b!important;
   box-shadow:0 7px 20px #102b1c22!important;
 }
 #upcomingEventList .event-feature-card strong,
 #upcomingEventList .event-feature-card div,
 #upcomingEventList .event-feature-card p{color:#203b2b!important}
 #upcomingEventList .event-feature-card small,
 #upcomingEventList .event-feature-card small.muted{
   color:#52634f!important;opacity:1!important
 }
 #upcomingEventList .event-feature-card .event-countdown{
   background:#e5d39b!important;border:1px solid #b58a35!important;color:#263d2c!important
 }
 #upcomingEventList .event-feature-card button{
   background:#174d35!important;border:1px solid #c99d43!important;color:#fff4d6!important
 }
 #upcomingEventList .event-feature-card button:hover{background:#246347!important}
 `;document.head.appendChild(style);
 function filteredEvents(list){
  return list.filter(e=>category==="all"||cat(e)===category);
 }
 function update(){
  const list=events(),sel=controls.querySelector("select"),cats=["Family","Festival","Sports","India","Kerala","International","Awareness","Islamic","Other"];
  list.forEach(e=>{const c=cat(e);if(!cats.includes(c))cats.push(c)});
  const prev=category;
  sel.innerHTML='<option value="all">All categories / എല്ലാ വിഭാഗങ്ങളും</option>'+cats.map(c=>'<option value="'+esc(c)+'">'+esc(c)+'</option>').join("");
  category=cats.includes(prev)||prev==="all"?prev:"all";sel.value=category;
  const filtered=filteredEvents(list);
  const cards=[...host.children].filter(card=>card.classList&&card.classList.contains("event-feature-card"));
  cards.forEach((card,i)=>{
   const e=list[i]; if(!e)return;
   const folks=Array.isArray(e.folks)?e.folks.filter(p=>p&&p.photo).slice(0,2):[];
   let face=card.querySelector(".ft-event-profile-faces");
   if(folks.length){
    if(!face){face=document.createElement("div");face.className="ft-event-profile-faces";card.insertBefore(face,card.firstChild);}
    face.innerHTML=folks.map(p=>'<img src="'+esc(p.photo)+'" alt="'+esc(p.name||"Family member")+'" title="'+esc(p.name||"")+'">').join("");
   } else if(face) face.remove();
   card.hidden=!filtered.includes(e);
  });
  controls.querySelector("#ftEventList").classList.toggle("active",mode==="list");
  controls.querySelector("#ftEventCalendar").classList.toggle("active",mode==="calendar");
  host.hidden=mode==="calendar";panel.hidden=mode!=="calendar";
  if(mode==="calendar")draw(filtered);
 }
 function draw(list){
  const by={};list.forEach(e=>{const k=key(e.date);if(k)(by[k]||(by[k]=[])).push(e)});
  const available=Object.keys(by).sort();
  if(!selected||!by[selected])selected=available.find(k=>k.slice(0,7)===key(month).slice(0,7))||key(new Date(month.getFullYear(),month.getMonth(),1));
  if(selected){const d=new Date(selected+"T12:00:00");month=new Date(d.getFullYear(),d.getMonth(),1)}
  const y=month.getFullYear(),m=month.getMonth(),first=new Date(y,m,1),start=first.getDay(),count=new Date(y,m+1,0).getDate(),prevCount=new Date(y,m,0).getDate();
  let html='<div class="ft-cal-head"><button type="button" data-prev aria-label="Previous month">‹ Previous</button><strong>'+month.toLocaleDateString(undefined,{month:"long",year:"numeric"})+'</strong><button type="button" data-next aria-label="Next month">Next ›</button></div><div class="ft-cal-grid">'+["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(d=>'<div class="ft-cal-week">'+d+'</div>').join("");
  for(let i=0;i<42;i++){let n=i-start+1,d,muted=false;if(n<1){d=new Date(y,m-1,prevCount+n);muted=true}else if(n>count){d=new Date(y,m+1,n-count);muted=true}else d=new Date(y,m,n);const k=key(d),dayEvents=by[k]||[],symbols=[...new Set(dayEvents.map(eventSymbol))].slice(0,3);html+='<button type="button" class="ft-cal-day'+(muted?' muted':'')+(selected===k?' selected':'')+'" data-date="'+k+'"><span class="ft-cal-date">'+d.getDate()+'</span>'+(symbols.length?'<span class="ft-cal-symbols">'+symbols.map(s=>'<i>'+s+'</i>').join('')+'</span>':'')+(dayEvents.length>3?'<span class="ft-cal-more">+'+(dayEvents.length-3)+'</span>':'')+'</button>'}
  html+='</div><div class="ft-cal-results"><b>'+new Date(selected+"T12:00:00").toLocaleDateString(undefined,{weekday:"long",day:"numeric",month:"long",year:"numeric"})+'</b>';
  const day=by[selected]||[];
  html+=day.length?day.map(e=>{
   const faces=Array.isArray(e.folks)?e.folks.filter(p=>p&&p.photo).slice(0,2):[];
   const faceHtml=faces.length?'<div class="ft-cal-faces">'+faces.map(p=>'<img src="'+esc(p.photo)+'" alt="'+esc(p.name||"Family member")+'">').join("")+'</div>':'';
   return '<div class="ft-cal-event">'+faceHtml+'<span>'+esc(e.emoji||"📌")+'</span><div><b>'+esc(e.name||"Event")+'</b><div>'+esc(e.member||e.mlTitle||cat(e))+'</div><small>'+esc(cat(e))+'</small></div><button type="button" class="secondary ft-cal-celebrate" data-celebrate-id="'+esc(e.id||"")+'">🎉 Celebrate &amp; Card</button></div>';
  }).join(""):'<p class="hint">ഈ തീയതിയിൽ event ഇല്ല. ● അടയാളമുള്ള തീയതി തിരഞ്ഞെടുക്കുക.</p>';
  html+='</div>';panel.innerHTML=html;
 }
 controls.querySelector("#ftEventCategory").addEventListener("change",e=>{category=e.target.value;selected="";update()});
 controls.querySelector("#ftEventList").onclick=()=>{mode="list";update()};
 controls.querySelector("#ftEventCalendar").onclick=()=>{mode="calendar";selected="";update()};
 panel.addEventListener("click",e=>{const cb=e.target.closest("[data-celebrate-id]");if(cb){const evs=events();const ix=evs.findIndex(x=>String(x.id||"")===cb.dataset.celebrateId);if(ix>=0&&window.FTCelebrate)window.FTCelebrate.open(evs,ix);return;}if(e.target.closest("[data-prev]")){month=new Date(month.getFullYear(),month.getMonth()-1,1);selected="";update()}else if(e.target.closest("[data-next]")){month=new Date(month.getFullYear(),month.getMonth()+1,1);selected="";update()}else{const b=e.target.closest("[data-date]");if(b){selected=b.dataset.date;update()}}});
 window.addEventListener("ft:events-rendered",update);
 const original=window.renderUpcomingEvents;
 window.renderUpcomingEvents=function(){const result=original.apply(this,arguments);update();return result};
 update();return true;
}
let tries=0;const timer=setInterval(()=>{tries++;if(start()||tries>100)clearInterval(timer)},200);
})();