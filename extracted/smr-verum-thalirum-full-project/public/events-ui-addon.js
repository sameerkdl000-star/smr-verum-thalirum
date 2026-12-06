(function(){
"use strict";
function start(){
 if(!window.renderUpcomingEvents||!document.getElementById("upcomingEventList"))return false;
 if(window.__ftEventsUiAddon)return true;window.__ftEventsUiAddon=true;
 const host=document.getElementById("upcomingEventList");
 let category="all",mode="list",month=new Date(new Date().getFullYear(),new Date().getMonth(),1),selected="";
 const esc=s=>String(s||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const dateKey=d=>{const x=new Date(d);return isNaN(x)? "":x.getFullYear()+"-"+String(x.getMonth()+1).padStart(2,"0")+"-"+String(x.getDate()).padStart(2,"0")};
 const panel=document.createElement("div");panel.id="ftEventsCalendar";panel.className="ft-events-calendar";panel.hidden=true;
 host.parentNode.insertBefore(panel,host);
 const style=document.createElement("style");style.textContent=`
 .ft-events-extra{display:flex;flex-wrap:wrap;gap:9px;align-items:center;margin:10px 0}
 .ft-events-extra select,.ft-events-extra button{padding:9px 12px;border:1px solid #cbd5c3;border-radius:9px;background:#fff;color:#244b31;font:inherit}
 .ft-events-extra button.active{background:#174d35;color:#fff;border-color:#174d35}
 .ft-events-calendar{background:#fff;border:1px solid #dce6d6;border-radius:14px;padding:12px;margin:12px 0;color:#244b31}
 .ft-cal-head{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px}
 .ft-cal-head button,.ft-cal-day{border:1px solid #dce6d6;border-radius:9px;background:#f8fbf5;padding:8px;color:#244b31}
 .ft-cal-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px}
 .ft-cal-week{font-size:12px;text-align:center;font-weight:700;padding:5px 0;color:#667568}
 .ft-cal-day{min-height:55px;text-align:left;position:relative;padding:6px;font-size:13px}
 .ft-cal-day.muted{opacity:.35}.ft-cal-day.selected{outline:2px solid #b78a2e;background:#fff6d9}
 .ft-cal-dot{display:block;width:6px;height:6px;border-radius:50%;background:#26814c;margin-top:5px}
 .ft-cal-results{margin-top:12px;border-top:1px solid #e5ebdf;padding-top:10px}
 .ft-cal-event{padding:9px;border-radius:9px;background:#f5f8f1;margin:6px 0;font-size:14px}
 @media(max-width:480px){.ft-cal-day{min-height:45px;padding:4px;font-size:12px}.ft-events-extra>*{flex:1}.ft-cal-grid{gap:3px}}
 `;document.head.appendChild(style);
 const controls=document.createElement("div");controls.className="ft-events-extra";controls.innerHTML='<label for="ftEventCategory"><b>Category:</b></label><select id="ftEventCategory"><option value="all">All categories</option></select><button type="button" id="ftEventList" class="active">☷ List</button><button type="button" id="ftEventCalendar">▦ Calendar</button>';
 const searchField=document.getElementById("eventSearch")?.closest(".field");
 if(searchField)searchField.insertAdjacentElement("afterend",controls);
 else host.parentNode.insertBefore(controls,host);
 function getEvents(){return Array.isArray(window.__ftRenderedUpcomingEvents)?window.__ftRenderedUpcomingEvents:[]}
 function update(){
  const events=getEvents(),sel=controls.querySelector("select"),cats=[...new Set(events.map(e=>String(e.category||e.categoryOther|| (e.source==="member"?"Family":"Other")).trim()).filter(Boolean))].sort();
  const old=category;sel.innerHTML='<option value="all">All categories</option>'+cats.map(c=>'<option value="'+esc(c)+'">'+esc(c)+'</option>').join("");
  if(cats.includes(old)){sel.value=old}else{category="all";sel.value="all"}
  const cards=[...host.querySelectorAll(".event-feature-card")];
  cards.forEach((card,i)=>{const e=events[i],cat=String(e&&(e.category||e.categoryOther||(e.source==="member"?"Family":"Other"))||"");card.style.display=category==="all"||cat===category?"":"none"});
  controls.querySelector("#ftEventList").classList.toggle("active",mode==="list");
  controls.querySelector("#ftEventCalendar").classList.toggle("active",mode==="calendar");
  host.hidden=mode==="calendar";panel.hidden=mode!=="calendar";
  if(mode==="calendar")drawCalendar(events.filter(e=>category==="all"||String(e.category||e.categoryOther||(e.source==="member"?"Family":"Other"))===category));
 }
 function drawCalendar(events){
  const y=month.getFullYear(),m=month.getMonth(),first=new Date(y,m,1),startDay=first.getDay(),days=new Date(y,m+1,0).getDate(),prevDays=new Date(y,m,0).getDate();
  const byDate={};events.forEach(e=>{const k=dateKey(e.date);if(k)(byDate[k]||(byDate[k]=[])).push(e)});
  let html='<div class="ft-cal-head"><button type="button" data-cal-prev aria-label="Previous month">‹</button><strong>'+month.toLocaleDateString(undefined,{month:"long",year:"numeric"})+'</strong><button type="button" data-cal-next aria-label="Next month">›</button></div><div class="ft-cal-grid">'+["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(d=>'<div class="ft-cal-week">'+d+'</div>').join("");
  for(let i=0;i<42;i++){let n=i-startDay+1,dt,muted=false;if(n<1){dt=new Date(y,m-1,prevDays+n);muted=true}else if(n>days){dt=new Date(y,m+1,n-days);muted=true}else dt=new Date(y,m,n);const k=dateKey(dt),has=!!byDate[k];html+='<button type="button" class="ft-cal-day'+(muted?' muted':'')+(selected===k?' selected':'')+'" data-cal-date="'+k+'">'+dt.getDate()+(has?'<span class="ft-cal-dot"></span>':'')+'</button>'}
  html+='</div><div class="ft-cal-results"><b>'+ (selected||dateKey(new Date())) +'</b>';
  const list=byDate[selected||dateKey(new Date())]||[];
  html+=list.length?list.map(e=>'<div class="ft-cal-event">'+esc(e.emoji||"📌")+' <b>'+esc(e.name)+'</b><br><small>'+esc(e.member||e.category||"")+'</small></div>').join(""):'<p class="hint">ഈ തീയതിയിൽ event ഇല്ല.</p>';
  html+='</div>';panel.innerHTML=html;
 }
 controls.querySelector("#ftEventCategory").onchange=e=>{category=e.target.value;update()};
 controls.querySelector("#ftEventList").onclick=()=>{mode="list";update()};
 controls.querySelector("#ftEventCalendar").onclick=()=>{mode="calendar";if(!selected)selected=dateKey(new Date());update()};
 panel.addEventListener("click",e=>{if(e.target.closest("[data-cal-prev]")){month=new Date(month.getFullYear(),month.getMonth()-1,1);selected="";update()}else if(e.target.closest("[data-cal-next]")){month=new Date(month.getFullYear(),month.getMonth()+1,1);selected="";update()}else{const d=e.target.closest("[data-cal-date]");if(d){selected=d.dataset.calDate;update()}}});
 const original=window.renderUpcomingEvents;
 window.renderUpcomingEvents=function(){const r=original.apply(this,arguments);update();return r};
 window.addEventListener("resize",()=>{if(mode==="calendar")update()});
 update();return true;
}
let tries=0;const timer=setInterval(()=>{tries++;if(start()||tries>80)clearInterval(timer)},250);
})();
