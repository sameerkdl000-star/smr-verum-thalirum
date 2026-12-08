/* Wait for the page assets, then keep the intro visible until the complete tree reveal finishes. */
(function(){
 function init(){
  var splash=document.getElementById('lvSplash'); if(!splash)return;
  var reduced=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var started=false, finished=false;
  function reveal(){
   if(started)return; started=true;
   var duration=reduced?1500:10000;
   window.setTimeout(function(){
    if(finished)return; finished=true;
    splash.classList.add('out');
    window.setTimeout(function(){if(splash.parentNode)splash.parentNode.removeChild(splash);},1000);
   },duration);
  }
  if(document.readyState==='complete') reveal();
  else window.addEventListener('load',reveal,{once:true});
  /* A slow network must not leave the site permanently covered. */
  window.setTimeout(reveal,20000);
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true}); else init();
})();