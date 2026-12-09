// Loads shared data from the server, then starts the app. Keeps localStorage in sync with the server.
(function(){
 const PREFIX="ourFamily";
 const store=new Map(); const versions={}; const dirty=new Set(); let timer=null, saving=false, role="";
 const origGet=Storage.prototype.getItem, origSet=Storage.prototype.setItem, origRemove=Storage.prototype.removeItem;
 function isShared(k){return typeof k==="string"&&k.indexOf(PREFIX)===0&&k!=="ourFamilyPhotoOriginals"}
 Storage.prototype.getItem=function(k){ if(this===window.localStorage&&isShared(k)) return store.has(k)?store.get(k):null; return origGet.call(this,k)};
 Storage.prototype.setItem=function(k,v){ if(this===window.localStorage&&isShared(k)){store.set(k,String(v));dirty.add(k);schedule();return} return origSet.call(this,k,v)};
 Storage.prototype.removeItem=function(k){ if(this===window.localStorage&&isShared(k)){store.set(k,"[]");dirty.add(k);schedule();return} return origRemove.call(this,k)};
 function schedule(){setBanner("Saving…");clearTimeout(timer);timer=setTimeout(flush,700)}
 async function flush(){
  if(saving){timer=setTimeout(flush,700);return}
  saving=true;
  try{
   for(const k of Array.from(dirty)){
    const r=await fetch("/api/kv/"+encodeURIComponent(k),{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({value:store.get(k),base:versions[k]||0})});
    if(r.status===401){setBanner("Session ended. Reload and log in again.",true);saving=false;return}
    if(!r.ok){setBanner("Could not save. Will retry.",true);saving=false;timer=setTimeout(flush,5000);return}
    const j=await r.json(); versions[k]=j.version; dirty.delete(k);
    if(j.merged&&j.value!==undefined){store.set(k,j.value);setBanner("Someone else added data too. Tap to reload.",true,true)}
   }
   if(!dirty.size)setBanner("Saved",false);
  }catch(e){setBanner("Offline. Will retry.",true);timer=setTimeout(flush,5000)}
  saving=false;
 }
 window.addEventListener("beforeunload",function(e){if(dirty.size){e.preventDefault();e.returnValue=""}});
 let bar=null;
 function setBanner(t,warn,reload){
  if(!bar){bar=document.createElement("div");bar.style.cssText="position:fixed;left:8px;bottom:92px;z-index:99999;padding:6px 12px;border-radius:14px;font:12px system-ui,sans-serif;background:#174d27;color:#fff;box-shadow:0 2px 8px #0003;opacity:.92";document.body.appendChild(bar)}
  bar.textContent=t;bar.style.background=warn?"#a15a00":"#174d27";bar.style.cursor=reload?"pointer":"default";bar.onclick=reload?function(){location.reload()}:null;
  if(!warn&&t==="Saved"){setTimeout(function(){if(bar&&bar.textContent==="Saved")bar.style.opacity="0"},1500)}else bar.style.opacity=".92";
 }
 async function poll(){
  if(dirty.size||saving||document.hidden)return;
  try{const r=await fetch("/api/versions");if(!r.ok)return;const j=await r.json();
   for(const k in j.versions){ if(isShared(k)&&(versions[k]||0)<j.versions[k]){setBanner("New updates from family. Tap to reload.",true,true);return} }
  }catch(e){console.warn("Update check failed:",e.message)}
 }
 function loginScreen(msg){
  document.body.innerHTML='<div style="min-height:100vh;display:flex;align-items:center;justify-content:center;background:linear-gradient(#f6f1d9,#e3efd5);font-family:system-ui,sans-serif"><form id="ftLogin" style="background:#fff;padding:28px;border-radius:18px;box-shadow:0 8px 30px #0002;width:min(340px,90vw);text-align:center"><div style="display:inline-flex;flex-direction:column;align-items:center;padding:8px 18px;margin-bottom:10px;border:1.5px solid #c9a24b;border-radius:14px;background:linear-gradient(135deg,#0e4634,#17624a);color:#f6dc8a;font-family:Georgia,serif"><b style="font-size:22px;letter-spacing:6px;padding-left:6px">SMR</b></div><h2 style="margin:0 0 4px;color:#174d27;font-family:Noto Serif Malayalam,Noto Sans Malayalam,serif">വേരും തളിരും</h2><p style="margin:0 0 16px;color:#586653;font-size:14px">Your name and the family password</p><input id="ftName" type="text" maxlength="60" autocomplete="name" placeholder="Your name" required style="width:100%;box-sizing:border-box;padding:12px;border:1px solid #b9c7b0;border-radius:10px;font-size:16px;margin-bottom:10px"><input id="ftPw" type="password" autocomplete="current-password" style="width:100%;box-sizing:border-box;padding:12px;border:1px solid #b9c7b0;border-radius:10px;font-size:16px"><button style="margin-top:12px;width:100%;padding:12px;border:0;border-radius:10px;background:#174d27;color:#fff;font-size:16px">Open</button><p id="ftErr" style="color:#a02020;font-size:13px;min-height:18px">'+(msg||"")+'</p></form></div>';
  document.getElementById("ftLogin").onsubmit=async function(e){e.preventDefault();
   const r=await fetch("/api/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:document.getElementById("ftName").value,password:document.getElementById("ftPw").value})});
   if(r.ok)location.reload(); else{const j=await r.json().catch(function(){return{}});document.getElementById("ftErr").textContent=j.error||"Error"}
  };
 }
 async function start(){
  let me; try{me=await (await fetch("/api/me")).json()}catch(e){document.body.textContent="Cannot reach the server. Try again.";return}
  if(!me.role){ // keep the page shell hidden behind the login
   loginScreen();return }
  const r=await fetch("/api/state"); if(!r.ok){loginScreen("Please log in again");return}
  const j=await r.json(); role=j.role;
  for(const k in j.items){store.set(k,j.items[k]);versions[k]=j.versions[k]}
  window.FT_ROLE=role;
  if(role==="admin"){const u=document.createElement("div");u.style.cssText="position:fixed;right:8px;bottom:128px;z-index:99999;padding:4px 10px;border-radius:12px;font:11px system-ui,sans-serif;background:#fff;color:#174d27;border:1px solid #174d27;opacity:.85";u.textContent="Storage …";document.body.appendChild(u);fetch("/api/admin/usage").then(r=>r.json()).then(j=>{const mb=j.usedBytes/1048576,pct=j.usedBytes/j.limitBytes*100;u.textContent="Storage "+mb.toFixed(0)+" MB / 1024 MB ("+pct.toFixed(0)+"%)";if(pct>80){u.style.background="#fde8e8";u.style.color="#a00"}}).catch(()=>u.remove())}

  {const o=document.createElement("button");o.textContent="Log out";o.style.cssText="position:fixed;right:8px;bottom:20px;z-index:99999;padding:6px 12px;border-radius:14px;border:0;font:12px system-ui,sans-serif;background:#8a1f1f;color:#fff;opacity:.85;cursor:pointer";o.onclick=async()=>{try{await fetch("/api/logout",{method:"POST"})}catch(e){console.warn("Logout request failed:",e.message)}location.reload()};document.body.appendChild(o)}

  // Load all layout styles before app.js. The first render measures the tree,
  // so rendering before CSS is ready can hide cards and calculate a wrong zoom.
  const loadStyle=(href)=>new Promise(resolve=>{const link=document.createElement("link");link.rel="stylesheet";link.href=href;link.onload=resolve;link.onerror=()=>{console.warn("Stylesheet failed:",href);resolve()};document.head.appendChild(link)});
  const loadScript=(src)=>new Promise((resolve,reject)=>{const script=document.createElement("script");script.src=src;script.onload=resolve;script.onerror=()=>reject(new Error("Script failed: "+src));document.body.appendChild(script)});
  (async()=>{
   await Promise.all(["smart.css","motion.css","theme.css","luxe.css?v=37","bday.css?v=2"].map(loadStyle));
   try{
    await loadScript("app.js?v=38");
    await loadScript("smart.js?v=24");
    await loadScript("bday.js?v=10");
    await loadScript("whatsapp.js?v=1");
    // Recalculate tree dimensions after the browser has applied styles and fonts.
    if(document.fonts&&document.fonts.ready)await document.fonts.ready;
    requestAnimationFrame(()=>requestAnimationFrame(()=>{if(typeof window.fitTreeToFrame==="function")window.fitTreeToFrame()}));
   }catch(err){console.error("App startup failed:",err);setBanner("App loading failed. Please reload.",true)}
  })();
  const sendPresence=()=>{if(!document.hidden)fetch("/api/presence/heartbeat",{method:"POST"}).catch(()=>{});};
  sendPresence();setInterval(sendPresence,30000);
  setInterval(poll,30000);
  if(role==="admin"){const a=document.createElement("a");a.href="/api/backup";a.textContent="Backup";a.style.cssText="position:fixed;right:8px;bottom:92px;z-index:99999;padding:6px 12px;border-radius:14px;font:12px system-ui,sans-serif;background:#174d27;color:#fff;text-decoration:none;opacity:.8";document.body.appendChild(a)}
  if(role==="admin"){const b=document.createElement("button");b.textContent="Passwords";b.style.cssText="position:fixed;right:8px;bottom:56px;z-index:99999;padding:6px 12px;border-radius:14px;border:0;font:12px system-ui,sans-serif;background:#174d27;color:#fff;opacity:.8;cursor:pointer";b.onclick=()=>{
   const w=document.createElement("div");w.style.cssText="position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;font:14px system-ui,sans-serif";
   w.innerHTML='<form style="background:#fff;color:#222;padding:20px;border-radius:14px;width:min(92vw,340px);display:grid;gap:10px"><b>Change password</b><select name="which" style="padding:8px"><option value="family">Family password</option><option value="admin">Admin password</option></select><input name="pw" type="password" autocomplete="new-password" placeholder="New password (8+ characters)" style="padding:8px"><input name="pw2" type="password" autocomplete="new-password" placeholder="Repeat new password" style="padding:8px"><div class="m" style="color:#a00;min-height:18px"></div><div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" class="c" style="padding:8px 12px">Cancel</button><button style="padding:8px 12px;background:#174d27;color:#fff;border:0;border-radius:6px">Save</button></div></form>';
   document.body.appendChild(w);const f=w.querySelector("form"),m=w.querySelector(".m");
   w.querySelector(".c").onclick=()=>w.remove();
   f.onsubmit=async e=>{e.preventDefault();if(f.pw.value!==f.pw2.value){m.textContent="Passwords do not match";return}
    const r=await fetch("/api/admin/password",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({which:f.which.value,password:f.pw.value})});
    const j=await r.json().catch(()=>({}));if(r.ok){m.style.color="#174d27";m.textContent="Changed. Old password no longer works.";setTimeout(()=>w.remove(),1800)}else m.textContent=j.error||"Failed"}};
   document.body.appendChild(b)}
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start);else start();
})();
